import { Router } from 'express';
import { maybeAuth } from '../middleware/auth.js';
import { database } from '../store/database.js';
import { locationService, Coordinates } from '../services/locationService.js';

export const router = Router();

router.get('/nearby', maybeAuth, async (req, res) => {
	const lat = req.query.lat ? Number(req.query.lat) : undefined;
	const lng = req.query.lng ? Number(req.query.lng) : undefined;
	const radiusKm = req.query.radius ? Number(req.query.radius) : 10;
	const role = req.query.role ? String(req.query.role) : undefined;

	if (lat === undefined || lng === undefined || Number.isNaN(lat) || Number.isNaN(lng)) {
		return res.status(400).json({ error: 'lat and lng query parameters are required' });
	}

	const reference: Coordinates = { lat, lng };

	try {
		const users = await database.users.find();

		const shops = users
			.filter((user) => {
				if (role && user.role !== role) return false;
				if (user.role !== 'retailer' && user.role !== 'wholesaler') return false;
				return Boolean(user.location?.coordinates);
			})
			.map((user) => {
				const coordinates = user.location!.coordinates;
				const distance = locationService.distanceKm(reference, coordinates);
				return {
					id: user.id,
					name: user.name,
					role: user.role,
					email: user.email,
					phone: user.phone,
					location: coordinates,
					distanceKm: Math.round(distance * 10) / 10,
				};
			})
			.filter((shop) => shop.distanceKm <= radiusKm)
			.sort((a, b) => a.distanceKm - b.distanceKm);

		res.json({
			shops,
			count: shops.length,
			reference: reference,
			radiusKm,
			role: role ?? 'all',
		});
	} catch (error) {
		console.error('[SHOPS] Failed to fetch nearby shops', error);
		res.status(500).json({ error: 'Failed to fetch nearby shops' });
	}
});

router.get('/', maybeAuth, async (req, res) => {
	const lat = req.query.lat ? Number(req.query.lat) : undefined;
	const lng = req.query.lng ? Number(req.query.lng) : undefined;
	const role = req.query.role ? String(req.query.role) : undefined;

	let reference: Coordinates | undefined;
	if (lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng)) {
		reference = { lat, lng };
	}

	try {
		const users = await database.users.find();

		const shops = users
			.filter((user) => {
				if (role && user.role !== role) return false;
				return user.role === 'retailer' || user.role === 'wholesaler';
			})
			.map((user) => {
				const base: any = {
					id: user.id,
					name: user.name,
					role: user.role,
					email: user.email,
					phone: user.phone,
					location: user.location?.coordinates,
				};

				if (reference && user.location?.coordinates) {
					base.distanceKm = Math.round(locationService.distanceKm(reference, user.location.coordinates) * 10) / 10;
				}

				return base;
			});

		if (reference) {
			shops.sort((a, b) => {
				const distA = a.distanceKm ?? Number.POSITIVE_INFINITY;
				const distB = b.distanceKm ?? Number.POSITIVE_INFINITY;
				return distA - distB;
			});
		}

		res.json({
			shops,
			count: shops.length,
			role: role ?? 'all',
		});
	} catch (error) {
		console.error('[SHOPS] Failed to list shops', error);
		res.status(500).json({ error: 'Failed to fetch shops' });
	}
});
