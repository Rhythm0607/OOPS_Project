import { Router } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { otpService } from '../services/otpService.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import fetch from 'node-fetch';
import { database } from '../store/database.js';

export const router = Router();

// Log all requests to auth routes for debugging
router.use((req, res, next) => {
	if (req.path.includes('forgot-password') || req.path.includes('reset-password')) {
		console.log('[AUTH ROUTER] Request received:', req.method, req.path, 'Body:', JSON.stringify(req.body));
	}
	next();
});

const registerSchema = z.object({
	role: z.enum(['customer', 'retailer', 'wholesaler']),
	name: z.string().min(1),
	email: z.string().email().optional(),
	phone: z.string().min(8).optional(),
	password: z.string().min(6),
}).refine((d)=>!!d.email || !!d.phone, { message: 'email or phone required' });

router.post('/register', async (req, res) => {
	const parsed = registerSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	const { role, name, email, phone, password } = parsed.data;
	const destination = email || phone!;
	try {
		// Prevent duplicate registrations
		if (email) {
			const existingEmail = await database.users.findOne({ email });
			if (existingEmail) return res.status(409).json({ error: 'Email already registered' });
		}
		if (phone) {
			const existingPhone = await database.users.findOne({ phone });
			if (existingPhone) return res.status(409).json({ error: 'Phone already registered' });
		}

		console.log('[AUTH] Register request for', { role, name, email, phone });
		
		// Generate a single OTP code that works for both email and phone
		const primaryDestination = email || phone!;
		
		// Send OTP to both email and phone if both are provided
		const destinations: string[] = [];
		const channels: Array<'email' | 'sms'> = [];
		
		if (email && phone) {
			// If both are provided, generate one code and send to both
			// First, send to email which will generate and store the code
			await otpService.sendOtp({ channel: 'email', destination: email });
			const otpCode = otpService.peek(email);
			if (otpCode) {
				// Store the same code for phone
				(otpService as any).store.set(phone, otpCode);
				// Send SMS directly using the service with the same code
				const { smsService } = await import('../services/smsService.js');
				await smsService.sendOtp(phone, otpCode);
				// Ensure the code is still stored for verification
				(otpService as any).store.set(phone, otpCode);
				destinations.push(email, phone);
				channels.push('email', 'sms');
				console.log('[AUTH] OTP sent to email and phone:', email, phone);
			}
		} else if (email) {
			await otpService.sendOtp({ channel: 'email', destination: email });
			destinations.push(email);
			channels.push('email');
			console.log('[AUTH] OTP sent to email:', email);
		} else if (phone) {
			await otpService.sendOtp({ channel: 'sms', destination: phone });
			destinations.push(phone);
			channels.push('sms');
			console.log('[AUTH] OTP sent to phone:', phone);
		}
		
		// save pending registration to finalize on verify
		// Store registration under both email and phone if both provided
		// This allows verification with either email or phone
		if (email) {
			database.pendingRegistrations[email] = { role, name, email, phone, password };
		}
		if (phone) {
			database.pendingRegistrations[phone] = { role, name, email, phone, password };
		}
		
		return res.json({ 
			message: `OTP sent to ${channels.join(' and ')}`, 
			role, 
			name, 
			destinations, 
			channels
		});
	} catch (e: any) {
		console.error('[AUTH] Failed to send OTP', e?.message || e);
		return res.status(500).json({ error: 'Failed to send OTP' });
	}
});

const verifySchema = z.object({ destination: z.string(), code: z.string().min(4) });

router.post('/otp/verify', async (req, res) => {
	try {
		const parsed = verifySchema.safeParse(req.body);
		if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
		const ok = await otpService.verifyOtp(parsed.data);
		if (!ok) return res.status(401).json({ error: 'Invalid OTP' });
		
		// finalize registration into users DB
		const reg = database.pendingRegistrations[parsed.data.destination];
		if (!reg) {
			console.error('[AUTH] OTP verified but no pending registration found for', parsed.data.destination);
			return res.status(400).json({ error: 'Registration session expired. Please register again.' });
		}
		
		// Clean up OTP codes for both email and phone (if both were used)
		if (reg.email && reg.email !== parsed.data.destination) {
			(otpService as any).store.delete(reg.email);
		}
		if (reg.phone && reg.phone !== parsed.data.destination) {
			(otpService as any).store.delete(reg.phone);
		}
		
		let exists = undefined;
		if (reg.phone) {
			exists = await database.users.findOne({ phone: reg.phone });
		}
		if (!exists && reg.email) {
			exists = await database.users.findOne({ email: reg.email });
		}
		
		let finalUser;
		if (!exists) {
			let passwordHash: string | undefined;
			let passwordSalt: string | undefined;
			if (reg.password) {
				const h = await hashPassword(reg.password);
				passwordHash = h.hash;
				passwordSalt = h.salt;
			}
			finalUser = await database.users.create({ name: reg.name, phone: reg.phone, email: reg.email, role: reg.role, passwordHash, passwordSalt });
			console.log('[AUTH] User created', { id: finalUser.id, name: finalUser.name, role: finalUser.role });
		} else {
			const updateData: any = { name: reg.name, role: reg.role };
			if (reg.password) {
				const h = await hashPassword(reg.password);
				updateData.passwordHash = h.hash;
				updateData.passwordSalt = h.salt;
			}
			finalUser = await database.users.update(exists.id, updateData);
			if (!finalUser) {
				console.error('[AUTH] Failed to update user', exists.id);
				return res.status(500).json({ error: 'Failed to update user' });
			}
			console.log('[AUTH] User updated', { id: finalUser.id, name: finalUser.name, role: finalUser.role });
		}
		
		// Clean up pending registrations for both email and phone
		if (reg.email) {
			delete database.pendingRegistrations[reg.email];
		}
		if (reg.phone && reg.phone !== reg.email) {
			delete database.pendingRegistrations[reg.phone];
		}
		
		if (!finalUser) {
			console.error('[AUTH] User not found after creation/update');
			return res.status(500).json({ error: 'User registration failed' });
		}
		
		// Include user info in token
		const token = jwt.sign({ 
			sub: parsed.data.destination, 
			uid: finalUser.id, 
			role: finalUser.role, 
			name: finalUser.name 
		}, process.env.JWT_SECRET || 'dev', { expiresIn: '1h' });
		
		return res.json({ token });
	} catch (e: any) {
		console.error('[AUTH] OTP verification failed', e?.message || e);
		return res.status(500).json({ error: 'OTP verification failed: ' + (e?.message || 'Unknown error') });
	}
});

// Login with phone or email and password
const loginSchema = z.object({ destination: z.string(), password: z.string().min(6) });
router.post('/login', async (req, res) => {
	try {
		const parsed = loginSchema.safeParse(req.body);
		if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
		const dest = parsed.data.destination;
		let user = await database.users.findOne({ phone: dest });
		if (!user) {
			user = await database.users.findOne({ email: dest });
		}
		if (!user || !user.passwordHash || !user.passwordSalt) return res.status(401).json({ error: 'Invalid credentials' });
		const ok = await verifyPassword(parsed.data.password, user.passwordHash, user.passwordSalt);
		if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
		const token = jwt.sign({ sub: dest, role: user.role, name: user.name, uid: user.id }, process.env.JWT_SECRET || 'dev', { expiresIn: '1h' });
		return res.json({ token });
	} catch (error) {
		console.error('[AUTH] Login failed', error);
		return res.status(500).json({ error: 'Login failed' });
	}
});

// Google Sign-In using Identity Services id_token (for existing users)
const googleSchema = z.object({ credential: z.string().min(10) });
router.post('/google', async (req, res) => {
  const parsed = googleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  try {
    const idToken = parsed.data.credential;
    // Verify with Google tokeninfo endpoint
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!resp.ok) return res.status(401).json({ error: 'Invalid Google token' });
    const info: any = await resp.json();
    const audOk = process.env.GOOGLE_CLIENT_ID ? info.aud === process.env.GOOGLE_CLIENT_ID : true;
    if (!audOk) return res.status(401).json({ error: 'Google client mismatch' });
    const email: string | undefined = info.email;
    const name: string | undefined = info.name || info.given_name || 'User';
    if (!email) return res.status(400).json({ error: 'Email not present in Google token' });
    // Check if user exists - don't auto-create users with Google Sign-In
    const user = await database.users.findOne({ email });
    if (!user) {
      console.log('[AUTH] Google sign-in attempted for non-existent user', { email });
      return res.status(404).json({ error: 'User not found. Please register first with a role selection.' });
    }
    const token = jwt.sign({ sub: email, uid: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET || 'dev', { expiresIn: '1h' });
    return res.json({ token });
  } catch (e: any) {
    console.error('[AUTH] Google login failed', e?.message || e);
    return res.status(500).json({ error: 'Google login failed' });
  }
});

// Google Sign-Up using Identity Services id_token (for new users with role selection)
const googleSignUpSchema = z.object({ 
  credential: z.string().min(10),
  role: z.enum(['customer', 'retailer', 'wholesaler']),
  password: z.string().min(6) // Required password for login on other devices
});
router.post('/google/signup', async (req, res) => {
  const parsed = googleSignUpSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  try {
    const idToken = parsed.data.credential;
    const role = parsed.data.role;
    const password = parsed.data.password;
    // Verify with Google tokeninfo endpoint
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!resp.ok) return res.status(401).json({ error: 'Invalid Google token' });
    const info: any = await resp.json();
    const audOk = process.env.GOOGLE_CLIENT_ID ? info.aud === process.env.GOOGLE_CLIENT_ID : true;
    if (!audOk) return res.status(401).json({ error: 'Google client mismatch' });
    const email: string | undefined = info.email;
    const name: string | undefined = info.name || info.given_name || 'User';
    if (!email) return res.status(400).json({ error: 'Email not present in Google token' });
    
    // Check if user already exists
    let user = await database.users.findOne({ email });
    if (user) {
      console.log('[AUTH] Google sign-up attempted for existing user', { email });
      return res.status(409).json({ error: 'User already exists. Please use Sign In instead.' });
    }
    
    // Hash password (now required)
    const h = await hashPassword(password);
    const passwordHash = h.hash;
    const passwordSalt = h.salt;
    
    // Create new user with selected role and password
    user = await database.users.create({ 
      name, 
      email, 
      role: role as 'customer' | 'retailer' | 'wholesaler',
      googleId: info.sub, // Store Google ID for reference
      passwordHash,
      passwordSalt
    });
    console.log('[AUTH] Google user created via sign-up', { id: user.id, email: user.email, role: user.role, hasPassword: !!passwordHash });
    
    const token = jwt.sign({ sub: email, uid: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET || 'dev', { expiresIn: '1h' });
    return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (e: any) {
    console.error('[AUTH] Google sign-up failed', e?.message || e);
    return res.status(500).json({ error: 'Google sign-up failed' });
  }
});

// Forgot password - send OTP
const forgotPasswordSchema = z.object({ destination: z.string().min(1) });
router.post('/forgot-password', async (req, res) => {
	// Log immediately when request is received
	console.log('[AUTH] ===== FORGOT PASSWORD REQUEST RECEIVED =====');
	console.log('[AUTH] Request body:', JSON.stringify(req.body));
	console.log('[AUTH] Request headers:', JSON.stringify(req.headers));
	console.log('[AUTH] Request IP:', req.ip || req.socket.remoteAddress);
	
	try {
		const parsed = forgotPasswordSchema.safeParse(req.body);
		if (!parsed.success) {
			console.error('[AUTH] Validation failed:', parsed.error.flatten());
			return res.status(400).json({ error: parsed.error.flatten() });
		}
		
		const dest = parsed.data.destination.trim();
		console.log('[AUTH] Processing forgot password for destination:', dest);
		
		// Find user by phone first
		console.log('[AUTH] Searching for user by phone:', dest);
		let user = await database.users.findOne({ phone: dest });
		console.log('[AUTH] User found by phone:', user ? 'YES' : 'NO');
		
		// If not found by phone, try to find by email
		if (!user) {
			// Try exact email match first
			console.log('[AUTH] Searching for user by exact email:', dest);
			user = await database.users.findOne({ email: dest });
			console.log('[AUTH] User found by exact email:', user ? 'YES' : 'NO');
			
			// If exact match fails, try case-insensitive email search
			if (!user && dest.includes('@')) {
				try {
					console.log('[AUTH] Searching for user by case-insensitive email');
					const normalizedDest = dest.toLowerCase();
					const allUsers = await database.users.find({});
					console.log('[AUTH] Total users in database:', allUsers.length);
					user = allUsers.find(u => u.email && u.email.toLowerCase() === normalizedDest) || undefined;
					console.log('[AUTH] User found by case-insensitive email:', user ? 'YES' : 'NO');
					if (user) {
						console.log('[AUTH] Found user email in database:', user.email);
					}
				} catch (searchError: any) {
					console.warn('[AUTH] Error in case-insensitive email search:', searchError?.message || searchError);
					// Continue with user as undefined if search fails
				}
			}
		}
		
		// Don't reveal if user exists or not for security
		if (!user) {
			console.log('[AUTH] User not found in database for:', dest);
			return res.json({ message: 'If an account exists with this email/phone, a password reset code has been sent.' });
		}
		
		console.log('[AUTH] User found! ID:', user.id, 'Email:', user.email || 'N/A', 'Phone:', user.phone || 'N/A');
		console.log('[AUTH] User has passwordHash:', !!user.passwordHash, 'passwordSalt:', !!user.passwordSalt);
		
		// Allow password reset even for Google-only accounts (they can set their first password)
		// We only need to check if user exists and has an email/phone to send OTP to
		if (!user.email && !user.phone) {
			console.log('[AUTH] User found but has no email or phone to send OTP to');
			return res.json({ message: 'If an account exists with this email/phone, a password reset code has been sent.' });
		}
		
		console.log('[AUTH] Proceeding with password reset (user may or may not have existing password)');
		
		// Determine channel (email or SMS) - check if input looks like an email
		const isEmailInput = dest.includes('@');
		let channel: 'email' | 'sms';
		let destination: string;
		
		// Always use the email/phone from the database, not the input
		if (isEmailInput && user.email) {
			// User entered email and account has email - use email from database
			channel = 'email';
			destination = user.email; // Use the exact email from database
		} else if (user.phone && (!isEmailInput || !user.email)) {
			// User entered phone or account doesn't have email - use phone from database
			channel = 'sms';
			destination = user.phone; // Use the exact phone from database
		} else if (user.email) {
			// Fallback to email if available
			channel = 'email';
			destination = user.email; // Use the exact email from database
		} else {
			// Last resort - use phone
			channel = 'sms';
			destination = user.phone!; // Use the exact phone from database
		}
		
		// Send OTP for password reset
		console.log('[AUTH] Password reset requested for:', dest);
		console.log('[AUTH] User found in database - email:', user.email || 'N/A', 'phone:', user.phone || 'N/A');
		console.log('[AUTH] Using channel:', channel, 'destination:', destination);
		
		// Double-check we're using the correct email from database
		if (channel === 'email') {
			if (!user.email) {
				console.error('[AUTH] Channel is email but user.email is missing!');
				return res.status(500).json({ error: 'Email not available for this account' });
			}
			if (destination !== user.email) {
				console.error('[AUTH] CRITICAL: Destination mismatch! Expected:', user.email, 'Got:', destination);
				destination = user.email; // Force use of database email
			}
			console.log('[AUTH] Confirmed sending to email from database:', destination);
		}
		
		try {
			if (channel === 'email') {
				// Generate and store OTP code
				const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
				(otpService as any).store.set(destination, otpCode);
				
				// Send password reset email directly (not the generic OTP email)
				const { emailService } = await import('../services/emailService.js');
				console.log('[AUTH] Sending password reset email to:', destination, 'with code:', otpCode);
				const emailSent = await emailService.sendPasswordResetOtp(destination, otpCode);
				if (!emailSent) {
					console.warn('[AUTH] Email service returned false, but OTP code is stored:', otpCode);
					// Still log the code for debugging
					console.log(`[Password Reset OTP -> email] ${destination}: ${otpCode}`);
				} else {
					console.log('[AUTH] Password reset email sent successfully to:', destination);
				}
			} else {
				await otpService.sendOtp({ channel: 'sms', destination });
			}
			
			const otpCode = otpService.peek(destination);
			const debugCode = process.env.NODE_ENV === 'production' ? undefined : otpCode;
			
			console.log('[AUTH] Password reset OTP sent to', channel, destination, 'Code:', otpCode || 'NOT FOUND');
			console.log('[AUTH] Sending response to client');
			const response = res.json({ 
				message: `If an account exists with this ${channel === 'email' ? 'email' : 'phone'}, a password reset code has been sent.`,
				destination, // Return the actual destination used for OTP
				debugCode 
			});
			console.log('[AUTH] Response sent successfully');
			return response;
		} catch (sendError: any) {
			console.error('[AUTH] Error sending OTP:', sendError?.message || sendError);
			console.error('[AUTH] Error stack:', sendError?.stack);
			// Still return success message to prevent user enumeration, but log the error
			const debugCode = process.env.NODE_ENV === 'production' ? undefined : otpService.peek(destination);
			console.log('[AUTH] Sending error response to client (still success message)');
			return res.json({ 
				message: `If an account exists with this ${channel === 'email' ? 'email' : 'phone'}, a password reset code has been sent.`,
				destination,
				debugCode
			});
		}
	} catch (e: any) {
		console.error('[AUTH] Outer catch - Failed to send password reset OTP', e?.message || e);
		console.error('[AUTH] Outer catch - Error stack:', e?.stack);
		// Return success message even on error to prevent user enumeration
		// But include debug code if available for development
		const debugCode = process.env.NODE_ENV === 'production' ? undefined : (await otpService.peek(dest) || undefined);
		console.log('[AUTH] Sending outer catch response to client');
		return res.json({ 
			message: 'If an account exists with this email/phone, a password reset code has been sent.',
			destination: dest,
			debugCode
		});
	}
});

// Reset password with OTP verification
const resetPasswordSchema = z.object({
	destination: z.string().min(1),
	code: z.string().min(4),
	newPassword: z.string().min(6)
});
router.post('/reset-password', async (req, res) => {
	try {
		const parsed = resetPasswordSchema.safeParse(req.body);
		if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
		
		const { destination, code, newPassword } = parsed.data;
		
		// Verify OTP
		const ok = await otpService.verifyOtp({ destination, code });
		if (!ok) return res.status(401).json({ error: 'Invalid or expired verification code' });
		
		// Find user
		let user = await database.users.findOne({ phone: destination });
		if (!user) {
			user = await database.users.findOne({ email: destination });
		}
		
		if (!user) {
			return res.status(404).json({ error: 'User not found' });
		}
		
		// Hash new password
		const { hash, salt } = await hashPassword(newPassword);
		
		// Update user password
		const updatedUser = await database.users.update(user.id, {
			passwordHash: hash,
			passwordSalt: salt
		});
		
		if (!updatedUser) {
			return res.status(500).json({ error: 'Failed to update password' });
		}
		
		console.log('[AUTH] Password reset successful for user', user.id);
		return res.json({ message: 'Password reset successful. You can now login with your new password.' });
	} catch (e: any) {
		console.error('[AUTH] Password reset failed', e?.message || e);
		return res.status(500).json({ error: 'Password reset failed: ' + (e?.message || 'Unknown error') });
	}
});

// Dev-only: fetch current OTP for a destination
router.get('/otp/debug', (req, res) => {
	if (process.env.NODE_ENV === 'production') return res.status(403).json({ error: 'Disabled in production' });
	const destination = String(req.query.destination || '');
	if (!destination) return res.status(400).json({ error: 'destination is required' });
	const code = otpService.peek(destination);
	if (!code) return res.status(404).json({ error: 'No OTP found' });
	return res.json({ destination, code });
});
