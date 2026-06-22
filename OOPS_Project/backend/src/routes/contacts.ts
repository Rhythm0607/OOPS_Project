import { Router } from 'express';
import { z } from 'zod';
import { database } from '../store/database.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const router = Router();

// All routes require authentication
router.use(requireAuth);

const createMessageSchema = z.object({
	toUserId: z.string(),
	orderId: z.string().optional(),
	subject: z.string().min(1),
	message: z.string().min(1),
});

// Send message (retailer to wholesaler or vice versa)
router.post('/', requireRole(['retailer', 'wholesaler']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	const parsed = createMessageSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	try {
		// Validate recipient exists and has opposite role
		const recipient = await database.users.findById(parsed.data.toUserId);
		if (!recipient) return res.status(404).json({ error: 'Recipient not found' });
		
		// Retailers can message wholesalers and vice versa
		if (user.role === recipient.role) {
			return res.status(400).json({ error: 'Can only message users with opposite role (retailer <-> wholesaler)' });
		}
		
		// Validate orderId if provided
		if (parsed.data.orderId) {
			const order = await database.orders.findById(parsed.data.orderId);
			if (!order) return res.status(404).json({ error: 'Order not found' });
			// Verify user is involved in the order
			if (order.userId !== user.uid && order.wholesalerId !== user.uid && order.wholesalerId !== parsed.data.toUserId) {
				return res.status(403).json({ error: 'You are not authorized to reference this order' });
			}
		}
		
		const message = await database.contactMessages.create({
			fromUserId: user.uid,
			toUserId: parsed.data.toUserId,
			orderId: parsed.data.orderId,
			subject: parsed.data.subject,
			message: parsed.data.message,
			read: false,
		});
		
		res.status(201).json(message);
	} catch (error) {
		console.error('[CONTACTS] Failed to send message', error);
		res.status(500).json({ error: 'Failed to send message' });
	}
});

// Get messages (sent and received)
router.get('/', async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	try {
		const messages = await database.contactMessages.find({ $or: [{ fromUserId: user.uid }, { toUserId: user.uid }] } as any);
		const userCache = new Map<string, string | undefined>();

		const getUserName = async (userId: string) => {
			if (!userCache.has(userId)) {
				const u = await database.users.findById(userId);
				userCache.set(userId, u?.name);
			}
			return userCache.get(userId);
		};

		const enriched = await Promise.all(messages.map(async (m) => {
			const fromUserName = await getUserName(m.fromUserId);
			const toUserName = await getUserName(m.toUserId);
			return {
				...m,
				fromUserName,
				toUserName,
			};
		}));
		
		res.json({ messages: enriched });
	} catch (error) {
		console.error('[CONTACTS] Failed to list messages', error);
		res.status(500).json({ error: 'Failed to fetch messages' });
	}
});

// Get single message
router.get('/:id', async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	try {
		const message = await database.contactMessages.findById(req.params.id);
		if (!message) return res.status(404).json({ error: 'Message not found' });
		
		if (message.fromUserId !== user.uid && message.toUserId !== user.uid) {
			return res.status(403).json({ error: 'Access denied' });
		}
		
		let updatedMessage = message;
		// Mark as read if recipient is viewing
		if (message.toUserId === user.uid && !message.read) {
			updatedMessage = await database.contactMessages.update(req.params.id, { read: true }) ?? message;
		}
		
		const fromUser = await database.users.findById(updatedMessage.fromUserId);
		const toUser = await database.users.findById(updatedMessage.toUserId);
		
		res.json({
			...updatedMessage,
			fromUserName: fromUser?.name,
			toUserName: toUser?.name,
		});
	} catch (error) {
		console.error('[CONTACTS] Failed to fetch message', error);
		res.status(500).json({ error: 'Failed to fetch message' });
	}
});

// Mark message as read
router.patch('/:id/read', async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	
	try {
		const message = await database.contactMessages.findById(req.params.id);
		if (!message) return res.status(404).json({ error: 'Message not found' });
		
		if (message.toUserId !== user.uid) {
			return res.status(403).json({ error: 'Only recipient can mark message as read' });
		}
		
		const updated = await database.contactMessages.update(req.params.id, { read: true });
		res.json(updated);
	} catch (error) {
		console.error('[CONTACTS] Failed to mark message as read', error);
		res.status(500).json({ error: 'Failed to update message' });
	}
});

