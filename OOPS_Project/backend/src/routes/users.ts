import { Router } from 'express';
import { z } from 'zod';
import { database } from '../store/database.js';
import { requireAuth } from '../middleware/auth.js';

export const router = Router();

router.get('/', async (_req, res) => {
	try {
		const users = await database.users.find();
		const safe = users.map(u => ({ id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role }));
		res.json({ users: safe });
	} catch (error) {
		console.error('[USERS] Failed to list users', error);
		res.status(500).json({ error: 'Failed to fetch users' });
	}
});

const createSchema = z.object({ name: z.string().min(1), phone: z.string().min(8).optional(), email: z.string().email().optional(), role: z.enum(['customer','retailer','wholesaler']).default('customer') });
router.post('/', async (req, res) => {
	const parsed = createSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	const { name, phone, email, role } = parsed.data;
	try {
		const created = await database.users.create({ name, phone, email, role });
		res.status(201).json(created);
	} catch (error) {
		console.error('[USERS] Failed to create user', error);
		res.status(500).json({ error: 'Failed to create user' });
	}
});

// Account endpoints - require authentication
router.get('/me', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	try {
		const dbUser = await database.users.findById(user.uid);
		if (!dbUser) return res.status(404).json({ error: 'User not found' });
		// Return safe user info (no password)
		res.json({
			id: dbUser.id,
			name: dbUser.name,
			phone: dbUser.phone,
			email: dbUser.email,
			role: dbUser.role,
			location: dbUser.location,
			address: dbUser.address,
			savedAddresses: dbUser.savedAddresses || [],
			shopAddress: dbUser.shopAddress,
		});
	} catch (error) {
		console.error('[USERS] Failed to fetch current user', error);
		res.status(500).json({ error: 'Failed to fetch user' });
	}
});

const updateProfileSchema = z.object({
	name: z.string().min(1).optional(),
	phone: z.string().min(8).optional(),
	email: z.string().email().optional(),
	address: z.object({
		street: z.string().optional(),
		city: z.string().optional(),
		state: z.string().optional(),
		zipCode: z.string().optional(),
		country: z.string().optional(),
	}).optional(),
	savedAddresses: z.array(z.object({
		id: z.string(),
		street: z.string(),
		city: z.string(),
		state: z.string(),
		zipCode: z.string(),
		country: z.string().optional(),
		label: z.string().optional(),
	})).optional(),
	shopAddress: z.object({
		street: z.string(),
		city: z.string(),
		state: z.string(),
		zipCode: z.string(),
		country: z.string().optional(),
	}).optional(),
});

router.patch('/me', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	const parsed = updateProfileSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	try {
		const updated = await database.users.update(user.uid, parsed.data);
		if (!updated) return res.status(404).json({ error: 'User not found' });
		res.json({
			id: updated.id,
			name: updated.name,
			phone: updated.phone,
			email: updated.email,
			role: updated.role,
			location: updated.location,
			address: updated.address,
			savedAddresses: updated.savedAddresses || [],
			shopAddress: updated.shopAddress,
		});
	} catch (error) {
		console.error('[USERS] Failed to update profile', error);
		res.status(500).json({ error: 'Failed to update profile' });
	}
});

const updateLocationSchema = z.object({
	lat: z.number().min(-90).max(90),
	lng: z.number().min(-180).max(180),
});

router.patch('/me/location', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	const parsed = updateLocationSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

	// Convert to GeoJSON format: { type: "Point", coordinates: [lng, lat] }
	// Note: GeoJSON uses [longitude, latitude] order, not [lat, lng]
	const updatePayload = {
		location: {
			type: 'Point',
			coordinates: [parsed.data.lng, parsed.data.lat], // [longitude, latitude]
		},
	};

	try {
		const updated = await database.users.update(user.uid, updatePayload);
		if (!updated) return res.status(404).json({ error: 'User not found' });
		
		// Convert GeoJSON format back to { coordinates: { lat, lng } } for frontend
		const locationResponse = updated.location
			? {
					coordinates: {
						lat: updated.location.coordinates.lat,
						lng: updated.location.coordinates.lng,
					},
			  }
			: undefined;
		
		res.json({
			id: updated.id,
			role: updated.role,
			location: locationResponse,
		});
	} catch (error) {
		console.error('[USERS] Failed to update location', error);
		res.status(500).json({ error: 'Failed to update location' });
	}
});
