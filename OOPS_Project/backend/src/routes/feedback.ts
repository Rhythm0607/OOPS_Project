import { Router } from 'express';
import { z } from 'zod';
import { database } from '../store/database.js';
import { requireAuth } from '../middleware/auth.js';

export const router = Router();

// Create feedback (only for customers who have received the item)
const createFeedbackSchema = z.object({
	itemId: z.string().min(1),
	orderId: z.string().optional(),
	rating: z.number().int().min(1).max(5),
	comment: z.string().max(1000).optional(),
});

router.post('/', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	// Only customers can leave feedback
	if (user.role !== 'customer') {
		return res.status(403).json({ error: 'Only customers can leave feedback' });
	}

	const parsed = createFeedbackSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

	try {
		// Verify that the user has received this item (order must be delivered)
		if (parsed.data.orderId) {
			const order = await database.orders.findById(parsed.data.orderId);
			if (!order) {
				return res.status(404).json({ error: 'Order not found' });
			}
			if (order.userId !== user.uid) {
				return res.status(403).json({ error: 'You can only leave feedback for your own orders' });
			}
			if (order.status !== 'delivered') {
				return res.status(400).json({ error: 'You can only leave feedback for delivered orders' });
			}
			// Verify the item is in the order
			const itemInOrder = order.lines.some(line => line.itemId === parsed.data.itemId);
			if (!itemInOrder) {
				return res.status(400).json({ error: 'Item not found in this order' });
			}
		}

		// Check if user already left feedback for this item (from this order if orderId provided)
		const existingFilter: any = { userId: user.uid, itemId: parsed.data.itemId };
		if (parsed.data.orderId) {
			existingFilter.orderId = parsed.data.orderId;
		}
		const existing = await database.feedback.findOne(existingFilter);
		if (existing) {
			return res.status(400).json({ error: 'You have already left feedback for this item' });
		}

		// Create feedback
		const feedback = await database.feedback.create({
			userId: user.uid,
			itemId: parsed.data.itemId,
			orderId: parsed.data.orderId,
			rating: parsed.data.rating,
			comment: parsed.data.comment,
		});

		res.status(201).json(feedback);
	} catch (error) {
		console.error('[FEEDBACK] Failed to create feedback', error);
		res.status(500).json({ error: 'Failed to create feedback' });
	}
});

// Get feedback for a specific item
router.get('/item/:itemId', async (req, res) => {
	try {
		const { itemId } = req.params;
		const feedbacks = await database.feedback.find({ itemId });
		
		// Get user names for feedbacks
		const userIds = [...new Set(feedbacks.map(f => f.userId))];
		const users = await Promise.all(userIds.map(id => database.users.findById(id)));
		const userMap = new Map(users.filter(u => u).map(u => [u!.id, u!]));

		const feedbacksWithUsers = feedbacks.map(f => ({
			...f,
			userName: userMap.get(f.userId)?.name || 'Anonymous',
		}));

		// Calculate average rating
		const avgRating = feedbacks.length > 0
			? feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length
			: 0;

		res.json({
			feedbacks: feedbacksWithUsers,
			averageRating: Math.round(avgRating * 10) / 10,
			totalReviews: feedbacks.length,
		});
	} catch (error) {
		console.error('[FEEDBACK] Failed to get feedback', error);
		res.status(500).json({ error: 'Failed to get feedback' });
	}
});

// Get feedback for a specific order
router.get('/order/:orderId', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	try {
		const { orderId } = req.params;
		const order = await database.orders.findById(orderId);
		
		if (!order) {
			return res.status(404).json({ error: 'Order not found' });
		}

		// Users can only see feedback for their own orders
		if (order.userId !== user.uid && user.role !== 'retailer' && user.role !== 'wholesaler') {
			return res.status(403).json({ error: 'Forbidden' });
		}

		const feedbacks = await database.feedback.find({ orderId });
		res.json({ feedbacks });
	} catch (error) {
		console.error('[FEEDBACK] Failed to get order feedback', error);
		res.status(500).json({ error: 'Failed to get feedback' });
	}
});

// Update feedback (only by the user who created it)
router.patch('/:id', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	const updateSchema = z.object({
		rating: z.number().int().min(1).max(5).optional(),
		comment: z.string().max(1000).optional(),
	});

	const parsed = updateSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

	try {
		const feedback = await database.feedback.findById(req.params.id);
		if (!feedback) {
			return res.status(404).json({ error: 'Feedback not found' });
		}

		if (feedback.userId !== user.uid) {
			return res.status(403).json({ error: 'You can only update your own feedback' });
		}

		const updated = await database.feedback.update(req.params.id, parsed.data);
		if (!updated) {
			return res.status(404).json({ error: 'Feedback not found' });
		}

		res.json(updated);
	} catch (error) {
		console.error('[FEEDBACK] Failed to update feedback', error);
		res.status(500).json({ error: 'Failed to update feedback' });
	}
});

// Delete feedback (only by the user who created it)
router.delete('/:id', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	try {
		const feedback = await database.feedback.findById(req.params.id);
		if (!feedback) {
			return res.status(404).json({ error: 'Feedback not found' });
		}

		if (feedback.userId !== user.uid) {
			return res.status(403).json({ error: 'You can only delete your own feedback' });
		}

		await database.feedback.delete(req.params.id);
		res.json({ success: true });
	} catch (error) {
		console.error('[FEEDBACK] Failed to delete feedback', error);
		res.status(500).json({ error: 'Failed to delete feedback' });
	}
});

