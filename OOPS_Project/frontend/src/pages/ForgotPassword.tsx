import { useState } from 'react';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { api } from '../shared/api';
import { useNavigate } from 'react-router-dom';

export function ForgotPassword() {
	const [destination, setDestination] = useState('');
	const [code, setCode] = useState('');
	const [newPassword, setNewPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [step, setStep] = useState<'request' | 'verify'>('request');
	const [message, setMessage] = useState<string | undefined>();
	const [loading, setLoading] = useState(false);
	const navigate = useNavigate();

	async function requestReset() {
		if (!destination || destination.trim().length === 0) {
			setMessage('Please enter an email or phone number');
			return;
		}
		
		setLoading(true);
		setMessage(undefined);
		const trimmedDestination = destination.trim();
		console.log('[FORGOT PASSWORD] Sending request for destination:', trimmedDestination);
		console.log('[FORGOT PASSWORD] Request URL will be: /api/auth/forgot-password');
		console.log('[FORGOT PASSWORD] Request payload:', { destination: trimmedDestination });
		
		try {
			const r = await api.post('/auth/forgot-password', { destination: trimmedDestination });
			console.log('[FORGOT PASSWORD] Response received:', r.data);
			// Use the actual destination returned from backend (in case it was normalized)
			if (r.data.destination) {
				setDestination(r.data.destination);
			}
			setMessage(r.data.message || 'Password reset code sent!');
			setStep('verify');
		} catch (e: any) {
			console.error('[FORGOT PASSWORD] Error:', e);
			console.error('[FORGOT PASSWORD] Error response:', e?.response?.data);
			console.error('[FORGOT PASSWORD] Error message:', e?.message);
			console.error('[FORGOT PASSWORD] Error status:', e?.response?.status);
			setMessage(e?.response?.data?.error || e?.message || 'Failed to send reset code');
		} finally {
			setLoading(false);
		}
	}

	async function resetPassword() {
		if (newPassword !== confirmPassword) {
			setMessage('Passwords do not match');
			return;
		}
		if (newPassword.length < 6) {
			setMessage('Password must be at least 6 characters');
			return;
		}

		setLoading(true);
		setMessage(undefined);
		try {
			await api.post('/auth/reset-password', { destination, code, newPassword });
			setMessage('Password reset successful! Redirecting to login...');
			setTimeout(() => navigate('/login'), 2000);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to reset password');
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="grid" style={{ gap: 16 }}>
			<h1 style={{ margin: 0 }}>Forgot Password</h1>
			<Card>
				<div className="grid" style={{ gap: 12 }}>
					{step === 'request' ? (
						<>
							<p className="subtitle">Enter your email or phone number to receive a password reset code.</p>
							<Input 
								label="Email or Phone" 
								placeholder="Enter your email or phone" 
								value={destination} 
								onChange={(e) => setDestination(e.target.value)} 
							/>
							<Button onClick={requestReset} disabled={loading || !destination}>
								{loading ? 'Sending...' : 'Send Reset Code'}
							</Button>
							<Button 
								onClick={() => navigate('/login')} 
								style={{ background: 'transparent', color: 'var(--text)', border: '1px solid var(--border)' }}
							>
								Back to Login
							</Button>
						</>
					) : (
						<>
							<p className="subtitle">Enter the verification code sent to your email/phone and your new password.</p>
							<Input 
								label="Verification Code" 
								placeholder="Enter the 6-digit code" 
								value={code} 
								onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} 
							/>
							<Input 
								label="New Password" 
								type={showPassword ? 'text' : 'password'} 
								placeholder="Enter new password" 
								value={newPassword} 
								onChange={(e) => setNewPassword(e.target.value)} 
							/>
							<Input 
								label="Confirm New Password" 
								type={showPassword ? 'text' : 'password'} 
								placeholder="Confirm new password" 
								value={confirmPassword} 
								onChange={(e) => setConfirmPassword(e.target.value)} 
							/>
							<label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
								<input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
								<span className="label">Show password</span>
							</label>
							<Button 
								onClick={resetPassword} 
								disabled={loading || !code || !newPassword || !confirmPassword}
							>
								{loading ? 'Resetting...' : 'Reset Password'}
							</Button>
							<Button 
								onClick={() => {
									setStep('request');
									setCode('');
									setNewPassword('');
									setConfirmPassword('');
									setMessage(undefined);
								}} 
								style={{ background: 'transparent', color: 'var(--text)', border: '1px solid var(--border)' }}
							>
								Back
							</Button>
						</>
					)}
					{message && (
						<span className="subtitle" style={{ color: message.includes('successful') ? 'green' : message.includes('error') || message.includes('Failed') || message.includes('Invalid') ? 'red' : undefined }}>
							{message}
						</span>
					)}
				</div>
			</Card>
		</div>
	);
}

