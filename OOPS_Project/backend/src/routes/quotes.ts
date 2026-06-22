import { Router } from 'express';
import { z } from 'zod';
import { database } from '../store/database.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const router = Router();

// Retailers can request quotes
const createQuoteSchema = z.object({
	wholesalerId: z.string(),
	itemId: z.string(),
	requestedQty: z.number().int().positive(),
	requestedPrice: z.number().nonnegative().optional(),
	message: z.string().optional(),
});

// Create quote request (retailer only)
router.post('/', requireAuth, requireRole(['retailer']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	const parsed = createQuoteSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	try {
		// Validate item exists
		const item = await database.items.findById(parsed.data.itemId);
		if (!item) return res.status(404).json({ error: 'Item not found' });
		
		// Validate wholesaler exists
		const wholesaler = await database.users.findById(parsed.data.wholesalerId);
		if (!wholesaler || wholesaler.role !== 'wholesaler') return res.status(404).json({ error: 'Wholesaler not found' });
		
		// Validate item belongs to wholesaler
		if (item.ownerId !== parsed.data.wholesalerId) {
			return res.status(400).json({ error: 'Item does not belong to this wholesaler' });
		}
		
		const quote = await database.quoteRequests.create({
			retailerId: user.uid,
			wholesalerId: parsed.data.wholesalerId,
			itemId: parsed.data.itemId,
			requestedQty: parsed.data.requestedQty,
			requestedPrice: parsed.data.requestedPrice,
			message: parsed.data.message,
			status: 'pending',
		});
		
		res.status(201).json(quote);
	} catch (error) {
		console.error('[QUOTES] Failed to create quote', error);
		res.status(500).json({ error: 'Failed to create quote' });
	}
});

// Get quote requests (retailers see their own, wholesalers see requests to them)
router.get('/', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	try {
		let quotes;
		if (user.role === 'retailer') {
			quotes = await database.quoteRequests.find({ retailerId: user.uid });
		} else if (user.role === 'wholesaler') {
			quotes = await database.quoteRequests.find({ wholesalerId: user.uid });
		} else {
			return res.status(403).json({ error: 'Access denied' });
		}
		
		res.json({ quotes });
	} catch (error) {
		console.error('[QUOTES] Failed to list quotes', error);
		res.status(500).json({ error: 'Failed to fetch quotes' });
	}
});

// Get single quote request
router.get('/:id', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	try {
		const quote = await database.quoteRequests.findById(req.params.id);
		if (!quote) return res.status(404).json({ error: 'Quote request not found' });
		
		// Only retailer or wholesaler involved can view
		if (quote.retailerId !== user.uid && quote.wholesalerId !== user.uid) {
			return res.status(403).json({ error: 'Access denied' });
		}
		
		res.json(quote);
	} catch (error) {
		console.error('[QUOTES] Failed to fetch quote', error);
		res.status(500).json({ error: 'Failed to fetch quote' });
	}
});

// Wholesaler can respond to quote (accept, reject, or counter)
const respondQuoteSchema = z.object({
	status: z.enum(['accepted', 'rejected', 'countered']),
	counterPrice: z.number().nonnegative().optional(),
	counterQty: z.number().int().positive().optional(),
	message: z.string().optional(),
});

router.patch('/:id/respond', requireAuth, requireRole(['wholesaler']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	const parsed = respondQuoteSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	try {
		const quote = await database.quoteRequests.findById(req.params.id);
		if (!quote) return res.status(404).json({ error: 'Quote request not found' });
		
		if (quote.wholesalerId !== user.uid) {
			return res.status(403).json({ error: 'Only the wholesaler can respond to this quote' });
		}
		
		if (quote.status !== 'pending') {
			return res.status(400).json({ error: 'Quote has already been responded to' });
		}
		
		if (parsed.data.status === 'countered') {
			if (!parsed.data.counterPrice && !parsed.data.counterQty) {
				return res.status(400).json({ error: 'Counter offer must include counterPrice or counterQty' });
			}
		}
		
		const updated = await database.quoteRequests.update(req.params.id, {
			status: parsed.data.status,
			counterPrice: parsed.data.counterPrice,
			counterQty: parsed.data.counterQty,
			updatedAt: new Date().toISOString(),
		});
		if (!updated) return res.status(404).json({ error: 'Quote request not found' });
		
		res.json(updated);
	} catch (error) {
		console.error('[QUOTES] Failed to respond to quote', error);
		res.status(500).json({ error: 'Failed to update quote' });
	}
});

