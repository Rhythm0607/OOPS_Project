import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { database } from '../store/database.js';

export interface AuthUser { sub: string; role?: 'customer'|'retailer'|'wholesaler'; uid?: string; name?: string }

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
	const header = req.headers.authorization;
	if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
	try {
		const token = header.slice('Bearer '.length);
		// Master token bypass: trust role from header and synthesize user
		if (token === 'MASTER') {
			const masterRole = (req.headers['x-master-role'] as string | undefined) as AuthUser['role'] | undefined;
			const role: AuthUser['role'] = (masterRole === 'customer' || masterRole === 'retailer' || masterRole === 'wholesaler') ? masterRole : 'wholesaler';
			(req as any).user = { sub: 'master', uid: 'master', name: 'Master', role } as AuthUser;
			return next();
		}
		const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev') as any;
		// Use uid from token if present, otherwise look up user from DB
		if (decoded.uid) {
			(req as any).user = decoded as AuthUser;
		} else {
			let user = await database.users.findOne({ phone: decoded.sub });
			if (!user && decoded.sub) {
				user = await database.users.findOne({ email: decoded.sub });
			}
			if (user) {
				(req as any).user = { ...decoded, uid: user.id, name: user.name, role: user.role } as AuthUser;
			} else {
				(req as any).user = decoded as AuthUser;
			}
		}
		next();
	} catch {
		return res.status(401).json({ error: 'Invalid token' });
	}
}

export async function maybeAuth(req: Request, _res: Response, next: NextFunction) {
	const header = req.headers.authorization;
	if (!header?.startsWith('Bearer ')) return next();
	try {
		const token = header.slice('Bearer '.length);
		if (token === 'MASTER') {
			const masterRole = (req.headers['x-master-role'] as string | undefined) as AuthUser['role'] | undefined;
			const role: AuthUser['role'] = (masterRole === 'customer' || masterRole === 'retailer' || masterRole === 'wholesaler') ? masterRole : 'wholesaler';
			(req as any).user = { sub: 'master', uid: 'master', name: 'Master', role } as AuthUser;
			return next();
		}
		const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev') as any;
		if (decoded.uid) {
			(req as any).user = decoded as AuthUser;
		} else {
			let user = await database.users.findOne({ phone: decoded.sub });
			if (!user && decoded.sub) {
				user = await database.users.findOne({ email: decoded.sub });
			}
			if (user) {
				(req as any).user = { ...decoded, uid: user.id, name: user.name, role: user.role } as AuthUser;
			} else {
				(req as any).user = decoded as AuthUser;
			}
		}
	} catch {
		// ignore invalid tokens for public routes
	}
	return next();
}

export function requireRole(roles: Array<AuthUser['role']>) {
	return (req: Request, res: Response, next: NextFunction) => {
		const user = (req as any).user as AuthUser | undefined;
		if (!user) {
			return res.status(403).json({ error: 'Forbidden: User not authenticated' });
		}
		if (!user.role) {
			return res.status(403).json({ error: 'Forbidden: User role not found in token. Please log in again.' });
		}
		if (!roles.includes(user.role)) {
			return res.status(403).json({ error: `Forbidden: This action requires one of these roles: ${roles.join(', ')}, but you have role: ${user.role}` });
		}
		next();
	};
}
