import { useEffect, useState } from 'react';
import { api } from '../shared/api';

declare global {
  interface Window { google: any }
}

interface Props {
  onSuccess?: () => void
  onError?: (error: string) => void
}

export function GoogleSignInButton({ onSuccess, onError }: Props) {
  const [clientId, setClientId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Get client ID from environment or window
    const envClientId = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID;
    const windowClientId = (window as any).GOOGLE_CLIENT_ID;
    const id = envClientId || windowClientId;
    
    if (!id || id === 'YOUR_GOOGLE_CLIENT_ID') {
      setError('Google Client ID not configured');
      if (onError) onError('Google sign-in is not configured. Please set VITE_GOOGLE_CLIENT_ID in your .env file.');
      return;
    }
    
    setClientId(id);

    // Load Google Identity Services script
    const scriptId = 'google-identity';
    if (!document.getElementById(scriptId)) {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.id = scriptId;
      s.onerror = () => {
        setError('Failed to load Google Identity Services');
        if (onError) onError('Failed to load Google sign-in script');
      };
      document.head.appendChild(s);
    }

    const interval = setInterval(() => {
      if (window.google?.accounts?.id && clientId) {
        try {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: async (response: any) => {
              try {
                if (!response.credential) {
                  throw new Error('No credential received from Google');
                }
                const r = await api.post('/auth/google', { credential: response.credential });
                localStorage.setItem('token', r.data.token);
                onSuccess && onSuccess();
              } catch (e: any) {
                const errMsg = e?.response?.data?.error || e?.message || 'Google login failed';
                setError(errMsg);
                if (onError) onError(errMsg);
                console.error('Google login failed', e);
              }
            },
          });
          
          const buttonRoot = document.getElementById('google-btn-root');
          if (buttonRoot) {
            window.google.accounts.id.renderButton(buttonRoot, {
              theme: 'outline',
              size: 'large',
              shape: 'pill',
              type: 'standard',
            });
          }
          clearInterval(interval);
        } catch (e: any) {
          setError('Failed to initialize Google sign-in');
          if (onError) onError('Failed to initialize Google sign-in');
          console.error('Google initialization failed', e);
          clearInterval(interval);
        }
      }
    }, 200);

    return () => clearInterval(interval);
  }, [clientId, onSuccess, onError]);

  if (error) {
    return (
      <div style={{ padding: 8, background: '#fee', borderRadius: 4, fontSize: '0.9em' }}>
        Google sign-in unavailable: {error}
      </div>
    );
  }

  if (!clientId) {
    return null;
  }

  return <div id="google-btn-root" />;
}


