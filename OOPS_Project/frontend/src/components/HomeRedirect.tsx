import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../shared/api';

export function HomeRedirect() {
	const [redirectTo, setRedirectTo] = useState<string | null>(null);

	useEffect(() => {
		const token = localStorage.getItem('token');
		if (!token) {
			setRedirectTo('/customer');
			return;
		}
		if (token === 'MASTER') {
			const role = localStorage.getItem('masterRole') || 'wholesaler';
			const path = role === 'customer' ? '/customer' : role === 'retailer' ? '/retailer' : '/wholesaler';
			setRedirectTo(path);
			return;
		}
		api.get('/users/me')
			.then((r) => {
				const role = r.data.role;
				const path = role === 'customer' ? '/customer' : role === 'retailer' ? '/retailer' : '/wholesaler';
				setRedirectTo(path);
			})
			.catch(() => setRedirectTo('/customer'));
	}, []);

	if (!redirectTo) return <div>Loading...</div>;
	return <Navigate to={redirectTo} replace />;
}
