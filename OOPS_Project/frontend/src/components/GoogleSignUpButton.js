import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
export function GoogleSignUpButton({ onSuccess, onError }) {
    const [clientId, setClientId] = useState(null);
    const [error, setError] = useState(null);
    const navigate = useNavigate();
    useEffect(() => {
        // Get client ID from environment or window
        const envClientId = import.meta.env?.VITE_GOOGLE_CLIENT_ID;
        const windowClientId = window.GOOGLE_CLIENT_ID;
        const id = envClientId || windowClientId;
        if (!id || id === 'YOUR_GOOGLE_CLIENT_ID') {
            setError('Google Client ID not configured');
            if (onError)
                onError('Google sign-up is not configured. Please set VITE_GOOGLE_CLIENT_ID in your .env file.');
            return;
        }
        setClientId(id);
        // Load Google Identity Services script (check if already loaded)
        const scriptId = 'google-identity';
        if (!document.getElementById(scriptId)) {
            const s = document.createElement('script');
            s.src = 'https://accounts.google.com/gsi/client';
            s.async = true;
            s.defer = true;
            s.id = scriptId;
            s.onerror = () => {
                setError('Failed to load Google Identity Services');
                if (onError)
                    onError('Failed to load Google sign-up script');
            };
            document.head.appendChild(s);
        }
        let initialized = false;
        const interval = setInterval(() => {
            if (window.google?.accounts?.id && clientId && !initialized) {
                try {
                    initialized = true;
                    window.google.accounts.id.initialize({
                        client_id: clientId,
                        callback: async (response) => {
                            try {
                                if (!response.credential) {
                                    throw new Error('No credential received from Google');
                                }
                                // Store credential in localStorage and navigate to role selection page
                                localStorage.setItem('google-signup-credential', response.credential);
                                navigate('/google-role-selection');
                            }
                            catch (e) {
                                const errMsg = e?.response?.data?.error || e?.message || 'Google sign-up failed';
                                setError(errMsg);
                                if (onError)
                                    onError(errMsg);
                                console.error('Google sign-up failed', e);
                            }
                        },
                    });
                    // Render button - try multiple times to ensure it renders
                    const renderButton = () => {
                        const buttonRoot = document.getElementById('google-signup-btn-root');
                        if (buttonRoot && buttonRoot.children.length === 0) {
                            try {
                                window.google.accounts.id.renderButton(buttonRoot, {
                                    theme: 'outline',
                                    size: 'large',
                                    shape: 'pill',
                                    type: 'standard',
                                    text: 'signup_with',
                                });
                                return true;
                            }
                            catch (e) {
                                console.error('Failed to render button', e);
                                return false;
                            }
                        }
                        return buttonRoot && buttonRoot.children.length > 0;
                    };
                    // Try immediately
                    if (!renderButton()) {
                        // Retry after a delay
                        setTimeout(() => {
                            if (!renderButton()) {
                                // One more retry
                                setTimeout(renderButton, 200);
                            }
                        }, 100);
                    }
                    clearInterval(interval);
                }
                catch (e) {
                    initialized = false;
                    setError('Failed to initialize Google sign-up');
                    if (onError)
                        onError('Failed to initialize Google sign-up');
                    console.error('Google initialization failed', e);
                }
            }
        }, 200);
        return () => clearInterval(interval);
    }, [clientId, navigate]);
    if (error) {
        return (_jsxs("div", { style: { padding: 8, background: '#fee', borderRadius: 4, fontSize: '0.9em' }, children: ["Google sign-up unavailable: ", error] }));
    }
    if (!clientId) {
        return null;
    }
    return _jsx("div", { id: "google-signup-btn-root" });
}
