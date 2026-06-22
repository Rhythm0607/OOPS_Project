import { Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api } from '../shared/api';

interface ProtectedRouteProps {
	children: React.ReactNode;
	allowedRoles?: Array<'customer' | 'retailer' | 'wholesaler'>;
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
	const [user, setUser] = useState<{ role: string } | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const token = localStorage.getItem('token');
		if (!token) {
			setLoading(false);
			return;
		}
		// Master token short-circuit
		if (token === 'MASTER') {
			const role = localStorage.getItem('masterRole') || 'wholesaler';
			setUser({ role });
			setLoading(false);
			return;
		}
		api.get('/users/me')
			.then((r) => setUser(r.data))
			.catch(() => setUser(null))
			.finally(() => setLoading(false));
	}, []);

	if (loading) return <div>Loading...</div>;

	if (!user) {
		return <Navigate to="/login" replace />;
	}

	if (allowedRoles && !allowedRoles.includes(user.role as any)) {
		// Redirect to role-specific dashboard
		if (user.role === 'customer') return <Navigate to="/customer" replace />;
		if (user.role === 'retailer') return <Navigate to="/retailer" replace />;
		if (user.role === 'wholesaler') return <Navigate to="/wholesaler" replace />;
		return <Navigate to="/login" replace />;
	}

	return <>{children}</>;
}
