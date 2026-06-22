import { useState } from 'react';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useNavigate } from 'react-router-dom';
import { GoogleSignUpButton } from '../components/GoogleSignUpButton';

export function Register() {
	const [role, setRole] = useState<'customer'|'retailer'|'wholesaler'>('customer');
	const [name, setName] = useState('');
	const [email, setEmail] = useState('');
	const [phone, setPhone] = useState('');
	const [password, setPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [otp, setOtp] = useState('');
	const [phase, setPhase] = useState<'register'|'verify'>('register');
	const [message, setMessage] = useState<string | undefined>();
	const navigate = useNavigate();

	const register = async () => {
		if (!password || password.length < 6) {
			setMessage('Password is required and must be at least 6 characters');
			return;
		}
		if (password !== confirmPassword) {
			setMessage('Passwords do not match');
			return;
		}
		if (!email && !phone) {
			setMessage('Please provide either email or phone number');
			return;
		}
		try {
			const res = await api.post('/auth/register', { role, name, email: email || undefined, phone: phone || undefined, password });
			const channels = res.data?.channels || [];
			const destinations = res.data?.destinations || [];
			let messageText = 'OTP sent';
			if (channels.length > 0) {
				const channelText = channels.map((ch: string, i: number) => {
					const dest = destinations[i] || '';
					if (ch === 'email') return `email (${dest})`;
					if (ch === 'sms') return `phone (${dest})`;
					return dest;
				}).join(' and ');
				messageText = `OTP sent to ${channelText}. Please check your ${channels.join(' and ')}.`;
			} else {
				messageText = 'OTP sent. Please check your email or phone.';
			}
			setMessage(messageText);
			setPhase('verify');
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed');
		}
	};

	const verify = async () => {
		try {
			const destination = email || phone;
			if (!destination) {
				setMessage('Email or phone is required. Please register again.');
				setPhase('register');
				return;
			}
			if (!otp || otp.length < 4) {
				setMessage('Please enter a valid OTP code');
				return;
			}
			const res = await api.post('/auth/otp/verify', { destination, code: otp });
			localStorage.setItem('token', res.data.token);
			setMessage('Verified! Redirecting to login...');
			setTimeout(() => navigate('/login'), 700);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to verify');
		}
	};

	return (
		<div className="grid" style={{ gap: 16 }}>
			<h1 style={{ margin: 0 }}>Register</h1>
			<Card>
				<div className="grid" style={{ gap: 12 }}>
					{phase === 'register' ? (
						<>
							<div className="row">
								<label className="field" style={{ minWidth: 160 }}>
									<span className="label">Role</span>
									<select className="input" value={role} onChange={(e) => setRole(e.target.value as any)}>
										<option value="customer">Customer</option>
										<option value="retailer">Retailer</option>
										<option value="wholesaler">Wholesaler</option>
									</select>
								</label>
								<Input label="Name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
							</div>
							<div className="row">
								<Input label="Email (optional)" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
								<Input label="Phone (Required)" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
							</div>
							<div className="row">
								<Input label="Password *" type={showPassword ? 'text' : 'password'} placeholder="At least 6 characters" value={password} required onChange={(e) => setPassword(e.target.value)} />
								<Input label="Confirm Password *" type={showPassword ? 'text' : 'password'} placeholder="Re-enter password" value={confirmPassword} required onChange={(e) => setConfirmPassword(e.target.value)} />
							</div>
							<div className="row">
								<label className="field" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
									<input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
									<span className="label">Show password</span>
								</label>
							</div>
							<Button onClick={register} disabled={!password || password.length < 6 || password !== confirmPassword}>Send OTP</Button>
						</>
					) : (
						<div className="row">
							<Input label="Enter OTP" placeholder="123456" value={otp} onChange={(e) => setOtp(e.target.value)} style={{ maxWidth: 220 }} />
							<Button onClick={verify}>Verify</Button>
						</div>
					)}
					{message && <span className="subtitle">{message}</span>}
					<div className="row" style={{ alignItems: 'center', gap: 8, marginTop: 8 }}>
						<span className="label">Or sign up with</span>
						<GoogleSignUpButton 
							onError={(error) => {
								setMessage(error);
							}}
						/>
					</div>
				</div>
			</Card>
		</div>
	);
}
