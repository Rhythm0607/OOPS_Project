import { Router } from 'express';
import { z } from 'zod';
import { paymentGateway } from '../services/paymentGateway.js';

export const router = Router();

// Get payment session details
router.get('/:transactionId', async (req, res) => {
	try {
		const { transactionId } = req.params;
		const session = paymentGateway.getPaymentSession(transactionId);
		
		if (!session) {
			return res.status(404).json({ error: 'Payment session not found' });
		}

		// Return only safe data (no card details)
		res.json({
			transactionId: session.transactionId,
			orderId: session.orderId,
			amount: session.amount,
			status: session.status,
			createdAt: session.createdAt,
		});
	} catch (error) {
		console.error('[PAYMENT] Failed to get payment session', error);
		res.status(500).json({ error: 'Failed to get payment session' });
	}
});

// Process payment
const processPaymentSchema = z.object({
	cardNumber: z.string().min(13).max(19),
	cardHolder: z.string().min(2),
	expiryDate: z.string().regex(/^\d{2}\/\d{2}$/),
	cvv: z.string().regex(/^\d{3,4}$/),
});

router.post('/:transactionId/process', async (req, res) => {
	try {
		const { transactionId } = req.params;
		const parsed = processPaymentSchema.safeParse(req.body);
		
		if (!parsed.success) {
			return res.status(400).json({ error: parsed.error.flatten() });
		}

		const result = await paymentGateway.processPayment(transactionId, parsed.data);
		
		if (result.success) {
			res.json(result);
		} else {
			res.status(400).json(result);
		}
	} catch (error: any) {
		console.error('[PAYMENT] Failed to process payment', error);
		// Check if fallback mode should be used
		const fallbackMode = process.env.PAYMENT_GATEWAY_FALLBACK === 'true';
		if (fallbackMode) {
			// In fallback mode, try to auto-approve
			const session = paymentGateway.getPaymentSession(transactionId);
			if (session && session.status === 'pending') {
				return res.json({
					success: true,
					transactionId,
					status: 'paid',
					message: 'Payment processed (fallback mode - gateway unavailable)',
				});
			}
		}
		res.status(500).json({ 
			error: 'Failed to process payment',
			message: fallbackMode ? 'Gateway unavailable. Payment will be processed manually.' : 'Payment gateway error. Please try again or use Cash on Delivery.'
		});
	}
});

// Admin endpoint to control gateway status (for testing/maintenance)
router.post('/admin/gateway-status', async (req, res) => {
	try {
		const { available, fallbackMode } = req.body;
		
		if (typeof available === 'boolean') {
			paymentGateway.setGatewayAvailable(available);
		}
		
		if (typeof fallbackMode === 'boolean') {
			paymentGateway.setFallbackMode(fallbackMode);
		}
		
		res.json({
			available: paymentGateway.isGatewayAvailable(),
			fallbackMode: process.env.PAYMENT_GATEWAY_FALLBACK === 'true',
			message: 'Gateway status updated',
		});
	} catch (error) {
		console.error('[PAYMENT] Failed to update gateway status', error);
		res.status(500).json({ error: 'Failed to update gateway status' });
	}
});

// Get gateway status
router.get('/admin/gateway-status', async (req, res) => {
	try {
		res.json({
			available: paymentGateway.isGatewayAvailable(),
			fallbackMode: process.env.PAYMENT_GATEWAY_FALLBACK === 'true',
		});
	} catch (error) {
		console.error('[PAYMENT] Failed to get gateway status', error);
		res.status(500).json({ error: 'Failed to get gateway status' });
	}
});

