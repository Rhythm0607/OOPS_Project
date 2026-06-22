import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
export function GoogleRoleSelection() {
    const [selectedRole, setSelectedRole] = useState('customer');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [passwordError, setPasswordError] = useState(null);
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [googleCredential, setGoogleCredential] = useState(null);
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
        }
        catch (e) {
            const errMsg = e?.response?.data?.error || e?.message || 'Google sign-up failed';
            setError(errMsg);
            console.error('Google sign-up failed', e);
        }
        finally {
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
    return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: "Complete Your Registration" }), _jsx(Card, { children: _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsx("p", { className: "subtitle", children: "Select your role and set a password to log in on other devices:" }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("label", { style: { display: 'block', marginBottom: 12, fontWeight: 500 }, children: "Select Your Role" }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', marginBottom: 12, cursor: 'pointer', padding: '8px 12px', borderRadius: 8, background: selectedRole === 'customer' ? 'rgba(255, 107, 53, 0.1)' : 'transparent', border: selectedRole === 'customer' ? '1px solid var(--primary)' : '1px solid transparent' }, children: [_jsx("input", { type: "radio", name: "role", value: "customer", checked: selectedRole === 'customer', onChange: (e) => setSelectedRole(e.target.value), style: { marginRight: 12, cursor: 'pointer' } }), _jsx("span", { children: "Customer" })] }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', marginBottom: 12, cursor: 'pointer', padding: '8px 12px', borderRadius: 8, background: selectedRole === 'retailer' ? 'rgba(255, 107, 53, 0.1)' : 'transparent', border: selectedRole === 'retailer' ? '1px solid var(--primary)' : '1px solid transparent' }, children: [_jsx("input", { type: "radio", name: "role", value: "retailer", checked: selectedRole === 'retailer', onChange: (e) => setSelectedRole(e.target.value), style: { marginRight: 12, cursor: 'pointer' } }), _jsx("span", { children: "Retailer" })] }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', marginBottom: 12, cursor: 'pointer', padding: '8px 12px', borderRadius: 8, background: selectedRole === 'wholesaler' ? 'rgba(255, 107, 53, 0.1)' : 'transparent', border: selectedRole === 'wholesaler' ? '1px solid var(--primary)' : '1px solid transparent' }, children: [_jsx("input", { type: "radio", name: "role", value: "wholesaler", checked: selectedRole === 'wholesaler', onChange: (e) => setSelectedRole(e.target.value), style: { marginRight: 12, cursor: 'pointer' } }), _jsx("span", { children: "Wholesaler" })] })] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("label", { style: { display: 'block', marginBottom: 12, fontWeight: 500 }, children: ["Set Password ", _jsx("span", { style: { color: 'var(--error)' }, children: "*" })] }), _jsx("p", { style: { marginBottom: 12, fontSize: '0.9em', color: 'var(--muted)' }, children: "Create a password to log in on other devices:" }), _jsx(Input, { label: "Password", type: showPassword ? 'text' : 'password', placeholder: "At least 6 characters", value: password, required: true, onChange: (e) => {
                                        setPassword(e.target.value);
                                        setPasswordError(null);
                                    } }), _jsx(Input, { label: "Confirm Password", type: showPassword ? 'text' : 'password', placeholder: "Re-enter password", value: confirmPassword, onChange: (e) => {
                                        setConfirmPassword(e.target.value);
                                        setPasswordError(null);
                                    } }), _jsxs("label", { className: "field", style: { display: 'flex', alignItems: 'center', gap: 8, margin: 0 }, children: [_jsx("input", { type: "checkbox", checked: showPassword, onChange: (e) => setShowPassword(e.target.checked) }), _jsx("span", { className: "label", children: "Show password" })] }), passwordError && (_jsx("div", { style: { marginTop: 8, padding: 8, background: '#fee', borderRadius: 4, fontSize: '0.9em', color: '#c33' }, children: passwordError }))] }), error && (_jsxs("div", { style: { padding: 8, background: '#fee', borderRadius: 4, fontSize: '0.9em', color: '#c33' }, children: [error, error.includes('already exists') && (_jsx("div", { style: { marginTop: 4, fontSize: '0.85em' }, children: "Please use the Sign In button instead." }))] })), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx(Button, { onClick: handleCompleteSignUp, disabled: isLoading || !password || password.length < 6 || password !== confirmPassword, style: { flex: 1 }, children: isLoading ? 'Signing Up...' : 'Complete Sign Up' }), _jsx(Button, { onClick: handleCancel, disabled: isLoading, style: { background: 'transparent', color: 'var(--text)', border: '1px solid var(--border)' }, children: "Cancel" })] })] }) })] }));
}
