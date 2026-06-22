import { useState } from 'react';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { api } from '../shared/api';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { useNavigate, Link } from 'react-router-dom';

export function Login() {
	const [destination, setDestination] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [message, setMessage] = useState<string | undefined>();
	const [masterRole, setMasterRole] = useState<'wholesaler' | 'retailer' | 'customer'>('wholesaler');
	const navigate = useNavigate();

	async function login() {
		try {
			// Master login bypass
			if (destination === '123456' && password === '123456') {
				localStorage.setItem('token', 'MASTER');
				localStorage.setItem('masterRole', masterRole);
				setMessage('Master login successful! Redirecting...');
				const dashboardPath = masterRole === 'customer' ? '/customer' : masterRole === 'retailer' ? '/retailer' : '/wholesaler';
				setTimeout(() => navigate(dashboardPath), 700);
				return;
			}

			const r = await api.post('/auth/login', { destination, password });
			localStorage.setItem('token', r.data.token);
			// Fetch user info to get role
			const userRes = await api.get('/users/me');
			const role = userRes.data.role;
			setMessage('Logged in! Redirecting...');
			// Redirect to role-specific dashboard
			const dashboardPath = role === 'customer' ? '/customer' : role === 'retailer' ? '/retailer' : '/wholesaler';
			setTimeout(() => navigate(dashboardPath), 700);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Login failed');
		}
	}

	return (
		<div className="grid" style={{ gap: 16 }}>
			<h1 style={{ margin: 0 }}>Login</h1>
			<Card>
				<div className="grid" style={{ gap: 12 }}>
					<Input label="Phone or Email" placeholder="Enter phone or email" value={destination} onChange={(e) => setDestination(e.target.value)} />
					<Input label="Password" type={showPassword ? 'text' : 'password'} placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} />
					<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
						<label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
							<input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
							<span className="label">Show password</span>
						</label>
						<Link to="/forgot-password" style={{ fontSize: '0.9rem', color: 'var(--primary)', textDecoration: 'none' }}>
							Forgot Password?
						</Link>
					</div>
					{destination === '123456' && password === '123456' && (
						<label className="field">
							<span className="label">Master role</span>
							<select value={masterRole} onChange={(e) => setMasterRole(e.target.value as any)}>
								<option value="wholesaler">Wholesaler</option>
								<option value="retailer">Retailer</option>
								<option value="customer">Customer</option>
							</select>
						</label>
					)}
					<Button onClick={login}>Login</Button>
					<div className="row" style={{ alignItems: 'center', gap: 8 }}>
						<span className="subtitle">or</span>
						<GoogleSignInButton 
							onSuccess={async () => {
								try {
									const userRes = await api.get('/users/me');
									const role = userRes.data.role;
									const dashboardPath = role === 'customer' ? '/customer' : role === 'retailer' ? '/retailer' : '/wholesaler';
									setMessage('Google login successful! Redirecting...');
									setTimeout(() => navigate(dashboardPath), 700);
								} catch (e: any) {
									setMessage('Failed to get user info after Google login');
								}
							}}
							onError={(error) => {
								if (error.includes('User not found') || error.includes('register first')) {
									setMessage('Account not found. Please register first with a role selection, then you can use Google Sign-In.');
								} else {
									setMessage(error);
								}
							}}
						/>
					</div>
					{message && <span className="subtitle">{message}</span>}
				</div>
			</Card>
		</div>
	);
}
