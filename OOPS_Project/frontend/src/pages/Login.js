import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
    const [message, setMessage] = useState();
    const [masterRole, setMasterRole] = useState('wholesaler');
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
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Login failed');
        }
    }
    return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: "Login" }), _jsx(Card, { children: _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsx(Input, { label: "Phone or Email", placeholder: "Enter phone or email", value: destination, onChange: (e) => setDestination(e.target.value) }), _jsx(Input, { label: "Password", type: showPassword ? 'text' : 'password', placeholder: "Your password", value: password, onChange: (e) => setPassword(e.target.value) }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsxs("label", { className: "field", style: { display: 'flex', alignItems: 'center', gap: 8, margin: 0 }, children: [_jsx("input", { type: "checkbox", checked: showPassword, onChange: (e) => setShowPassword(e.target.checked) }), _jsx("span", { className: "label", children: "Show password" })] }), _jsx(Link, { to: "/forgot-password", style: { fontSize: '0.9rem', color: 'var(--primary)', textDecoration: 'none' }, children: "Forgot Password?" })] }), destination === '123456' && password === '123456' && (_jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Master role" }), _jsxs("select", { value: masterRole, onChange: (e) => setMasterRole(e.target.value), children: [_jsx("option", { value: "wholesaler", children: "Wholesaler" }), _jsx("option", { value: "retailer", children: "Retailer" }), _jsx("option", { value: "customer", children: "Customer" })] })] })), _jsx(Button, { onClick: login, children: "Login" }), _jsxs("div", { className: "row", style: { alignItems: 'center', gap: 8 }, children: [_jsx("span", { className: "subtitle", children: "or" }), _jsx(GoogleSignInButton, { onSuccess: async () => {
                                        try {
                                            const userRes = await api.get('/users/me');
                                            const role = userRes.data.role;
                                            const dashboardPath = role === 'customer' ? '/customer' : role === 'retailer' ? '/retailer' : '/wholesaler';
                                            setMessage('Google login successful! Redirecting...');
                                            setTimeout(() => navigate(dashboardPath), 700);
                                        }
                                        catch (e) {
                                            setMessage('Failed to get user info after Google login');
                                        }
                                    }, onError: (error) => {
                                        if (error.includes('User not found') || error.includes('register first')) {
                                            setMessage('Account not found. Please register first with a role selection, then you can use Google Sign-In.');
                                        }
                                        else {
                                            setMessage(error);
                                        }
                                    } })] }), message && _jsx("span", { className: "subtitle", children: message })] }) })] }));
}
