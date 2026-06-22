import { Router } from 'express';
import { maybeAuth } from '../middleware/auth.js';
import { database } from '../store/database.js';
import { locationService, Coordinates } from '../services/locationService.js';

export const router = Router();

router.get('/', maybeAuth, async (req, res) => {
	const user = (req as any).user;
	const userRole = user?.role;
	const userId = user?.uid;

	const query = req.query.query || req.query.search;
	const search = query ? String(query).toLowerCase() : undefined;
	const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
	const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
	const inStock = req.query.inStock === 'true' ? true : req.query.inStock === 'false' ? false : undefined;
	const category = req.query.category ? String(req.query.category).toLowerCase() : undefined;
	const minQty = req.query.minQty ? Number(req.query.minQty) : undefined;
	const minStock = req.query.minStock ? Number(req.query.minStock) : undefined;

	const near = req.query.near ? String(req.query.near) : undefined;
	const radiusKm = req.query.radius ? Number(req.query.radius) : undefined;

	let referenceLocation: Coordinates | undefined;
	if (near) {
		const [latRaw, lngRaw] = near.split(',');
		const lat = Number(latRaw);
		const lng = Number(lngRaw);
		if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
			referenceLocation = { lat, lng };
		}
	}

	try {
		const [items, users] = await Promise.all([
			database.items.find(),
			database.users.find(),
		]);

		const ownerLocationMap = new Map<string, Coordinates>();
		for (const owner of users) {
			if (owner.location?.coordinates) {
				ownerLocationMap.set(owner.id, owner.location.coordinates);
			}
		}

		const filtered = items.filter((item) => {
			if (search) {
				const matchesTitle = item.title?.toLowerCase().includes(search);
				const matchesDescription = item.description?.toLowerCase().includes(search);
				const matchesCategory = item.category?.toLowerCase().includes(search);
				if (!matchesTitle && !matchesDescription && !matchesCategory) return false;
			}

			if (minPrice !== undefined || maxPrice !== undefined) {
				const price = item.discountPrice ?? item.price;
				if (price !== null && price !== undefined) {
					if (minPrice !== undefined && price < minPrice) return false;
					if (maxPrice !== undefined && price > maxPrice) return false;
				} else if (minPrice !== undefined || maxPrice !== undefined) {
					return false;
				}
			}

			if (minStock !== undefined && item.stockQty < minStock) return false;

			if (inStock === true && item.stockQty === 0) return false;
			if (inStock === false && item.stockQty > 0) return false;

			if (category && item.category?.toLowerCase() !== category) return false;

			if (minQty !== undefined && item.moq > minQty) return false;

			if (referenceLocation && typeof radiusKm === 'number') {
				const ownerLocation = ownerLocationMap.get(item.ownerId);
				if (!ownerLocation) return false;
				const distance = locationService.distanceKm(referenceLocation, ownerLocation);
				if (distance > radiusKm) return false;
			}

			return true;
		});

		const itemsWithMeta = filtered.map((item) => {
			const payload: any = {
				id: item.id,
				ownerId: item.ownerId,
				title: item.title,
				description: item.description,
				category: item.category,
				stockQty: item.stockQty,
				moq: item.moq,
				isWholesale: item.isWholesale,
				images: item.images || [],
			};

			if (item.isWholesale) {
				// Allow all users (including customers) to see wholesale prices
				payload.price = item.price;
				payload.bulkDiscounts = item.bulkDiscounts;
			} else {
				payload.price = item.price;
				payload.discountPrice = item.discountPrice;
			}

			if (referenceLocation) {
				const ownerLocation = ownerLocationMap.get(item.ownerId);
				if (ownerLocation) {
					payload.distanceKm = Math.round(locationService.distanceKm(referenceLocation, ownerLocation) * 10) / 10;
				}
			}

			return payload;
		});

		if (referenceLocation) {
			itemsWithMeta.sort((a, b) => {
				const distA = a.distanceKm ?? Number.POSITIVE_INFINITY;
				const distB = b.distanceKm ?? Number.POSITIVE_INFINITY;
				return distA - distB;
			});
		}

		res.json({
			items: itemsWithMeta,
			count: itemsWithMeta.length,
			appliedFilters: {
				search,
				minPrice,
				maxPrice,
				inStock,
				category,
				minQty,
				minStock,
				near: referenceLocation,
				radiusKm,
			},
		});
	} catch (error) {
		console.error('[SEARCH] Failed to execute search', error);
		res.status(500).json({ error: 'Failed to search items' });
	}
});
