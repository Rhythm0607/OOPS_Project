import { Router } from 'express';
import { z } from 'zod';
import { database } from '../store/database.js';
import { requireAuth, requireRole, maybeAuth } from '../middleware/auth.js';
import type { MemoryItem } from '../store/memory.js';

export const router = Router();

// Helper: Calculate price per unit based on quantity and bulk discounts
function calculatePrice(item: MemoryItem, qty: number): number {
	if (!item.bulkDiscounts || item.bulkDiscounts.length === 0) {
		return item.price;
	}
	// Sort tiers by minQty descending to find the highest applicable tier
	const sortedTiers = [...item.bulkDiscounts].sort((a, b) => b.minQty - a.minQty);
	for (const tier of sortedTiers) {
		if (qty >= tier.minQty) {
			return tier.pricePerUnit;
		}
	}
	return item.price; // fallback to base price
}

// Public: List items with price visibility based on role
router.get('/', maybeAuth, async (req, res) => {
	const user = (req as any).user;
	const userRole = user?.role;
	const userId = user?.uid;

	try {
		const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
		const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
		const minStock = req.query.minStock ? Number(req.query.minStock) : undefined;
		const inStock = req.query.inStock === 'true' ? true : req.query.inStock === 'false' ? false : undefined;
		const category = req.query.category ? String(req.query.category).toLowerCase() : undefined;
		const search = req.query.search ? String(req.query.search).toLowerCase() : undefined;
		const minQty = req.query.minQty ? Number(req.query.minQty) : undefined;

		const items = (await database.items.find()).filter((item) => {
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

			if (search) {
				const matchesTitle = item.title?.toLowerCase().includes(search);
				const matchesDescription = item.description?.toLowerCase().includes(search);
				const matchesCategory = item.category?.toLowerCase().includes(search);
				if (!matchesTitle && !matchesDescription && !matchesCategory) return false;
			}

			if (minQty !== undefined && item.moq > minQty) return false;

			return true;
		});

		const result = items.map((item) => {
			const output: any = {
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
			
			// Price visibility: customers can now see and buy wholesale products
			// Wholesalers can always see prices of their own items
			if (item.isWholesale) {
				// Allow all users (including customers) to see wholesale prices
				output.price = item.price;
				output.discountPrice = item.discountPrice; // Include discount price for wholesale items
				output.bulkDiscounts = item.bulkDiscounts;
			} else {
				// Regular products visible to all
				output.price = item.price;
				output.discountPrice = item.discountPrice;
			}
			
			return output;
		});
	
		res.json({ items: result });
	} catch (error) {
		console.error('[ITEMS] Failed to list items', error);
		res.status(500).json({ error: 'Failed to fetch items' });
	}
});

const bulkDiscountTierSchema = z.object({
	minQty: z.number().int().positive(),
	pricePerUnit: z.number().nonnegative(),
});

const createSchema = z.object({
	title: z.string().min(1),
	description: z.string().optional(),
	category: z.string().min(1),
	price: z.number().nonnegative(),
	discountPrice: z.number().nonnegative().optional(),
	moq: z.number().int().positive().default(1), // minimum order quantity
	bulkDiscounts: z.array(bulkDiscountTierSchema).optional(),
	stockQty: z.number().int().nonnegative(),
	isWholesale: z.boolean().optional().default(false),
	images: z.array(z.string().min(1)).optional(), // Array of image URLs or paths (e.g., /uploads/filename.jpg or https://example.com/image.jpg)
});

// Retailers and wholesalers can create items
router.post('/', requireAuth, requireRole(['retailer','wholesaler']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	const parsed = createSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	// Validate bulk discounts: tiers must be in ascending order and prices should decrease
	if (parsed.data.bulkDiscounts && parsed.data.bulkDiscounts.length > 0) {
		const sortedTiers = [...parsed.data.bulkDiscounts].sort((a, b) => a.minQty - b.minQty);
		for (let i = 0; i < sortedTiers.length; i++) {
			if (i > 0 && sortedTiers[i].minQty <= sortedTiers[i-1].minQty) {
				return res.status(400).json({ error: 'Bulk discount tiers must have increasing minQty' });
			}
		}
	}
	
	try {
		const item = await database.items.create({ 
			ownerId: user.uid,
			...parsed.data,
			bulkDiscounts: parsed.data.bulkDiscounts ? parsed.data.bulkDiscounts.sort((a, b) => a.minQty - b.minQty) : undefined,
		});
		res.status(201).json(item);
	} catch (error) {
		console.error('[ITEMS] Failed to create item', error);
		res.status(500).json({ error: 'Failed to create item' });
	}
});

// Get item details with price visibility and calculated price based on quantity
router.get('/:id', maybeAuth, async (req, res) => {
	const user = (req as any).user;
	const userRole = user?.role;
	const qty = req.query.qty ? Number(req.query.qty) : undefined;

	try {
		const item = await database.items.findById(req.params.id);
	if (!item) return res.status(404).json({ error: 'Item not found' });
	
	const result: any = {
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
	
	// Price visibility and calculation
	if (item.isWholesale) {
		// Allow all users (including customers) to see wholesale prices
		if (qty) {
			result.calculatedPrice = calculatePrice(item, qty);
			result.pricePerUnit = calculatePrice(item, qty);
		}
		result.price = item.price;
		result.discountPrice = item.discountPrice; // Include discount price for wholesale items
		result.basePrice = item.price;
		result.bulkDiscounts = item.bulkDiscounts;
	} else {
		result.price = item.price;
		result.discountPrice = item.discountPrice;
		if (qty && item.bulkDiscounts) {
			result.calculatedPrice = calculatePrice(item, qty);
		}
	}
	
	res.json(result);
	} catch (error) {
		console.error('[ITEMS] Failed to fetch item', error);
		res.status(500).json({ error: 'Failed to fetch item' });
	}
});

const updateSchema = z.object({
	title: z.string().min(1).optional(),
	description: z.string().optional(),
	category: z.string().min(1).optional(),
	price: z.number().nonnegative().optional(),
	discountPrice: z.number().nonnegative().nullable().optional(), // Allow null to remove discount
	moq: z.number().int().positive().optional(),
	bulkDiscounts: z.array(bulkDiscountTierSchema).optional(),
	stockQty: z.number().int().nonnegative().optional(),
	isWholesale: z.boolean().optional(),
	images: z.array(z.string().min(1)).optional(), // Array of image URLs or paths (e.g., /uploads/filename.jpg or https://example.com/image.jpg)
});

// Only item owner (retailer or wholesaler) can update
router.patch('/:id', requireAuth, requireRole(['retailer','wholesaler']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	try {
		const item = await database.items.findById(req.params.id);
	if (!item) return res.status(404).json({ error: 'Item not found' });
	
	// Only owner can update
	if (item.ownerId !== user.uid) {
		return res.status(403).json({ error: 'Only the owner can update this item' });
	}
	
	// Handle discount price removal before validation - convert null to undefined
	const bodyForValidation = { ...req.body };
	if ('discountPrice' in bodyForValidation && (bodyForValidation.discountPrice === null || bodyForValidation.discountPrice === '')) {
		bodyForValidation.discountPrice = undefined;
	}
	
	const parsed = updateSchema.safeParse(bodyForValidation);
	if (!parsed.success) {
		console.error('[ITEMS] Validation error:', parsed.error.flatten());
		console.error('[ITEMS] Request body:', req.body);
		console.error('[ITEMS] Body for validation:', bodyForValidation);
		return res.status(400).json({ error: parsed.error.flatten() });
	}
	
	// Validate bulk discounts if provided
	if (parsed.data.bulkDiscounts && parsed.data.bulkDiscounts.length > 0) {
		const sortedTiers = [...parsed.data.bulkDiscounts].sort((a, b) => a.minQty - b.minQty);
		for (let i = 0; i < sortedTiers.length; i++) {
			if (i > 0 && sortedTiers[i].minQty <= sortedTiers[i-1].minQty) {
				return res.status(400).json({ error: 'Bulk discount tiers must have increasing minQty' });
			}
		}
	}
	
	// Handle discount price removal - ensure null becomes undefined
	if (parsed.data.discountPrice === null) {
		parsed.data.discountPrice = undefined;
	}
	
	const updateData = { ...parsed.data } as any;
	if (parsed.data.discountPrice === undefined && 'discountPrice' in req.body) {
		updateData.discountPrice = undefined;
	}
	if (parsed.data.bulkDiscounts !== undefined) {
		updateData.bulkDiscounts = parsed.data.bulkDiscounts.sort((a, b) => a.minQty - b.minQty);
	}

	const updated = await database.items.update(req.params.id, updateData);
	if (!updated) return res.status(404).json({ error: 'Item not found' });
	res.json(updated);
	} catch (error) {
		console.error('[ITEMS] Failed to update item', error);
		res.status(500).json({ error: 'Failed to update item' });
	}
});

// Restock item - add quantity to existing stock
const restockSchema = z.object({
	quantity: z.number().int().positive(),
});

router.post('/:id/restock', requireAuth, requireRole(['retailer', 'wholesaler']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	try {
		const item = await database.items.findById(req.params.id);
		if (!item) return res.status(404).json({ error: 'Item not found' });
		
		// Only owner can restock
		if (item.ownerId !== user.uid) {
			return res.status(403).json({ error: 'Only the owner can restock this item' });
		}
		
		const parsed = restockSchema.safeParse(req.body);
		if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
		
		const newStockQty = (item.stockQty || 0) + parsed.data.quantity;
		const updated = await database.items.update(req.params.id, { stockQty: newStockQty });
		
		if (!updated) return res.status(404).json({ error: 'Item not found' });
		res.json(updated);
	} catch (error) {
		console.error('[ITEMS] Failed to restock item', error);
		res.status(500).json({ error: 'Failed to restock item' });
	}
});

// Only item owner (retailer or wholesaler) can delete
router.delete('/:id', requireAuth, requireRole(['retailer','wholesaler']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	try {
		const item = await database.items.findById(req.params.id);
		if (!item) return res.status(404).json({ error: 'Item not found' });
		
		if (item.ownerId !== user.uid) {
			return res.status(403).json({ error: 'Only the owner can delete this item' });
		}
		
		await database.items.delete(req.params.id);
		res.json({ deleted: item });
	} catch (error) {
		console.error('[ITEMS] Failed to delete item', error);
		res.status(500).json({ error: 'Failed to delete item' });
	}
});
