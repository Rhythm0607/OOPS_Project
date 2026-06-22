import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';

export function GoogleRoleSelection() {
	const [selectedRole, setSelectedRole] = useState<'customer' | 'retailer' | 'wholesaler'>('customer');
	const [password, setPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [passwordError, setPasswordError] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [googleCredential, setGoogleCredential] = useState<string | null>(null);
	const navigate = useNavigate();

	useEffect(() => {
		// Get credential from localStorage
		const credential = localStorage.getItem('google-signup-credential');
		if (!credential) {
			// No credential, redirect back to register
			navigate('/register');
			return;
		}
		setGoogleCredential(credential);
	}, [navigate]);

	const handleCompleteSignUp = async () => {
		if (!googleCredential) {
			setError('No Google credential found. Please try signing up again.');
			return;
		}

		// Validate password - now mandatory
		if (!password || password.length < 6) {
			setPasswordError('Password is required and must be at least 6 characters');
			return;
		}
		if (password !== confirmPassword) {
			setPasswordError('Passwords do not match');
			return;
		}
		setPasswordError(null);
		setError(null);
		setIsLoading(true);

		try {
			const r = await api.post('/auth/google/signup', {
				credential: googleCredential,
				role: selectedRole,
				password: password // Password is now required
			});
			localStorage.setItem('token', r.data.token);
			// Clear the credential
			localStorage.removeItem('google-signup-credential');
			// Redirect to appropriate dashboard
			const dashboardPath = selectedRole === 'customer' ? '/customer' : selectedRole === 'retailer' ? '/retailer' : '/wholesaler';
			navigate(dashboardPath);
		} catch (e: any) {
			const errMsg = e?.response?.data?.error || e?.message || 'Google sign-up failed';
			setError(errMsg);
			console.error('Google sign-up failed', e);
		} finally {
			setIsLoading(false);
		}
	};

	const handleCancel = () => {
		localStorage.removeItem('google-signup-credential');
		navigate('/register');
	};

	if (!googleCredential) {
		return null; // Will redirect
	}

	return (
		<div className="grid" style={{ gap: 16 }}>
			<h1 style={{ margin: 0 }}>Complete Your Registration</h1>
			<Card>
				<div className="grid" style={{ gap: 12 }}>
					<p className="subtitle">
						Select your role and set a password to log in on other devices:
					</p>

					<div style={{ marginBottom: 20 }}>
						<label style={{ display: 'block', marginBottom: 12, fontWeight: 500 }}>Select Your Role</label>
						<label style={{ display: 'flex', alignItems: 'center', marginBottom: 12, cursor: 'pointer', padding: '8px 12px', borderRadius: 8, background: selectedRole === 'customer' ? 'rgba(255, 107, 53, 0.1)' : 'transparent', border: selectedRole === 'customer' ? '1px solid var(--primary)' : '1px solid transparent' }}>
							<input
								type="radio"
								name="role"
								value="customer"
								checked={selectedRole === 'customer'}
								onChange={(e) => setSelectedRole(e.target.value as any)}
								style={{ marginRight: 12, cursor: 'pointer' }}
							/>
							<span>Customer</span>
						</label>
						<label style={{ display: 'flex', alignItems: 'center', marginBottom: 12, cursor: 'pointer', padding: '8px 12px', borderRadius: 8, background: selectedRole === 'retailer' ? 'rgba(255, 107, 53, 0.1)' : 'transparent', border: selectedRole === 'retailer' ? '1px solid var(--primary)' : '1px solid transparent' }}>
							<input
								type="radio"
								name="role"
								value="retailer"
								checked={selectedRole === 'retailer'}
								onChange={(e) => setSelectedRole(e.target.value as any)}
								style={{ marginRight: 12, cursor: 'pointer' }}
							/>
							<span>Retailer</span>
						</label>
						<label style={{ display: 'flex', alignItems: 'center', marginBottom: 12, cursor: 'pointer', padding: '8px 12px', borderRadius: 8, background: selectedRole === 'wholesaler' ? 'rgba(255, 107, 53, 0.1)' : 'transparent', border: selectedRole === 'wholesaler' ? '1px solid var(--primary)' : '1px solid transparent' }}>
							<input
								type="radio"
								name="role"
								value="wholesaler"
								checked={selectedRole === 'wholesaler'}
								onChange={(e) => setSelectedRole(e.target.value as any)}
								style={{ marginRight: 12, cursor: 'pointer' }}
							/>
							<span>Wholesaler</span>
						</label>
					</div>

					<div style={{ marginBottom: 20 }}>
						<label style={{ display: 'block', marginBottom: 12, fontWeight: 500 }}>Set Password <span style={{ color: 'var(--error)' }}>*</span></label>
						<p style={{ marginBottom: 12, fontSize: '0.9em', color: 'var(--muted)' }}>
							Create a password to log in on other devices:
						</p>
						<Input
							label="Password"
							type={showPassword ? 'text' : 'password'}
							placeholder="At least 6 characters"
							value={password}
							required
							onChange={(e) => {
								setPassword(e.target.value);
								setPasswordError(null);
							}}
						/>
						<Input
							label="Confirm Password"
							type={showPassword ? 'text' : 'password'}
							placeholder="Re-enter password"
							value={confirmPassword}
							onChange={(e) => {
								setConfirmPassword(e.target.value);
								setPasswordError(null);
							}}
						/>
						<label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
							<input
								type="checkbox"
								checked={showPassword}
								onChange={(e) => setShowPassword(e.target.checked)}
							/>
							<span className="label">Show password</span>
						</label>
						{passwordError && (
							<div style={{ marginTop: 8, padding: 8, background: '#fee', borderRadius: 4, fontSize: '0.9em', color: '#c33' }}>
								{passwordError}
							</div>
						)}
					</div>

					{error && (
						<div style={{ padding: 8, background: '#fee', borderRadius: 4, fontSize: '0.9em', color: '#c33' }}>
							{error}
							{error.includes('already exists') && (
								<div style={{ marginTop: 4, fontSize: '0.85em' }}>
									Please use the Sign In button instead.
								</div>
							)}
						</div>
					)}

					<div style={{ display: 'flex', gap: 8 }}>
						<Button
							onClick={handleCompleteSignUp}
							disabled={isLoading || !password || password.length < 6 || password !== confirmPassword}
							style={{ flex: 1 }}
						>
							{isLoading ? 'Signing Up...' : 'Complete Sign Up'}
						</Button>
						<Button
							onClick={handleCancel}
							disabled={isLoading}
							style={{ background: 'transparent', color: 'var(--text)', border: '1px solid var(--border)' }}
						>
							Cancel
						</Button>
					</div>
				</div>
			</Card>
		</div>
	);
}

