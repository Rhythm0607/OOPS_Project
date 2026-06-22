import { jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api } from '../shared/api';
export function ProtectedRoute({ children, allowedRoles }) {
    const [user, setUser] = useState(null);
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
    if (loading)
        return _jsx("div", { children: "Loading..." });
    if (!user) {
        return _jsx(Navigate, { to: "/login", replace: true });
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
        // Redirect to role-specific dashboard
        if (user.role === 'customer')
            return _jsx(Navigate, { to: "/customer", replace: true });
        if (user.role === 'retailer')
            return _jsx(Navigate, { to: "/retailer", replace: true });
        if (user.role === 'wholesaler')
            return _jsx(Navigate, { to: "/wholesaler", replace: true });
        return _jsx(Navigate, { to: "/login", replace: true });
    }
    return _jsx(_Fragment, { children: children });
}
