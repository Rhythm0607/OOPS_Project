/**
 * Payment Gateway Service
 * Handles online payment processing
 * Can be extended to integrate with real payment gateways (Stripe, Razorpay, PayPal, etc.)
 */

export interface PaymentRequest {
	amount: number;
	currency?: string;
	orderId: string;
	userId: string;
	description?: string;
	customerEmail?: string;
	customerPhone?: string;
}

export interface PaymentResponse {
	success: boolean;
	transactionId?: string;
	paymentId?: string;
	status: 'pending' | 'paid' | 'failed';
	message?: string;
	redirectUrl?: string; // For payment gateway redirect
}

export interface PaymentVerification {
	transactionId: string;
	paymentId?: string;
}

// In-memory storage for payment sessions (in production, use database)
const paymentSessions = new Map<string, {
	transactionId: string;
	orderId: string;
	amount: number;
	status: 'pending' | 'paid' | 'failed';
	createdAt: Date;
	paymentDetails?: {
		cardNumber?: string;
		cardHolder?: string;
		expiryDate?: string;
		cvv?: string;
	};
}>();

class PaymentGatewayService {
	// In production, this would integrate with a real payment gateway
	// For now, this simulates a real payment gateway with a payment form
	
	// Gateway health status
	private gatewayAvailable: boolean = true;
	// Enable fallback mode by default to allow orders even when gateway is down
	private fallbackMode: boolean = process.env.PAYMENT_GATEWAY_FALLBACK !== 'false';
	
	/**
	 * Check if gateway is available
	 */
	isGatewayAvailable(): boolean {
		return this.gatewayAvailable;
	}
	
	/**
	 * Set gateway availability (for testing/manual control)
	 */
	setGatewayAvailable(available: boolean) {
		this.gatewayAvailable = available;
	}
	
	/**
	 * Enable/disable fallback mode
	 */
	setFallbackMode(enabled: boolean) {
		this.fallbackMode = enabled;
	}
	
	/**
	 * Initiate payment for an order
	 */
	async initiatePayment(request: PaymentRequest): Promise<PaymentResponse> {
		console.log('[PAYMENT] Initiating payment', {
			orderId: request.orderId,
			amount: request.amount,
			userId: request.userId,
		});

		// Check if gateway is down and fallback mode is enabled
		if (!this.gatewayAvailable && this.fallbackMode) {
			console.warn('[PAYMENT] Gateway unavailable, using fallback mode');
			const transactionId = `txn_fallback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
			const paymentId = `pay_${transactionId}`;
			
			// Store payment session with auto-approved status
			paymentSessions.set(transactionId, {
				transactionId,
				orderId: request.orderId,
				amount: request.amount,
				status: 'paid', // Auto-approve in fallback mode
				createdAt: new Date(),
			});
			
			return {
				success: true,
				transactionId,
				paymentId,
				status: 'paid',
				message: 'Payment processed (fallback mode - gateway unavailable)',
				redirectUrl: undefined, // No redirect needed in fallback mode
			};
		}

		// Simulate gateway failure (for testing)
		if (!this.gatewayAvailable && !this.fallbackMode) {
			throw new Error('Payment gateway is currently unavailable. Please try again later or use Cash on Delivery.');
		}

		try {
			const transactionId = `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
			const paymentId = `pay_${transactionId}`;
			
			// Store payment session
			paymentSessions.set(transactionId, {
				transactionId,
				orderId: request.orderId,
				amount: request.amount,
				status: 'pending',
				createdAt: new Date(),
			});
			
			// Return payment URL for frontend to redirect to
			return {
				success: true,
				transactionId,
				paymentId,
				status: 'pending',
				message: 'Payment initiated. Redirecting to payment gateway...',
				redirectUrl: `/payment/${transactionId}`, // Frontend route
			};
		} catch (error: any) {
			console.error('[PAYMENT] Gateway error:', error);
			// If fallback mode is enabled, return a fallback response
			if (this.fallbackMode) {
				const transactionId = `txn_fallback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
				const paymentId = `pay_${transactionId}`;
				
				paymentSessions.set(transactionId, {
					transactionId,
					orderId: request.orderId,
					amount: request.amount,
					status: 'paid',
					createdAt: new Date(),
				});
				
				return {
					success: true,
					transactionId,
					paymentId,
					status: 'paid',
					message: 'Payment processed (fallback mode)',
					redirectUrl: undefined,
				};
			}
			
			throw error;
		}
	}

	/**
	 * Get payment session details
	 */
	getPaymentSession(transactionId: string) {
		return paymentSessions.get(transactionId);
	}

	/**
	 * Process payment with card details
	 */
	async processPayment(transactionId: string, paymentDetails: {
		cardNumber: string;
		cardHolder: string;
		expiryDate: string;
		cvv: string;
	}): Promise<PaymentResponse> {
		const session = paymentSessions.get(transactionId);
		if (!session) {
			return {
				success: false,
				status: 'failed',
				message: 'Payment session not found',
			};
		}

		if (session.status !== 'pending') {
			return {
				success: false,
				status: session.status,
				message: `Payment already ${session.status}`,
			};
		}

		// Validate card details (basic validation)
		const cardNumber = paymentDetails.cardNumber.replace(/\s/g, '');
		if (cardNumber.length < 13 || cardNumber.length > 19) {
			return {
				success: false,
				status: 'failed',
				message: 'Invalid card number',
			};
		}

		if (!/^\d{3,4}$/.test(paymentDetails.cvv)) {
			return {
				success: false,
				status: 'failed',
				message: 'Invalid CVV',
			};
		}

		// Check if gateway is down and fallback mode is enabled
		if (!this.gatewayAvailable && this.fallbackMode) {
			console.warn('[PAYMENT] Gateway unavailable, auto-approving payment in fallback mode');
			session.status = 'paid';
			session.paymentDetails = paymentDetails;
			paymentSessions.set(transactionId, session);
			
			return {
				success: true,
				transactionId,
				paymentId: `pay_${transactionId}`,
				status: 'paid',
				message: 'Payment successful (fallback mode - gateway unavailable)',
			};
		}

		// Simulate payment processing (in production, call actual gateway)
		// For demo: simulate 90% success rate
		try {
			const success = Math.random() > 0.1;

			if (success) {
				session.status = 'paid';
				session.paymentDetails = paymentDetails;
				paymentSessions.set(transactionId, session);
				
				return {
					success: true,
					transactionId,
					paymentId: `pay_${transactionId}`,
					status: 'paid',
					message: 'Payment successful',
				};
			} else {
				session.status = 'failed';
				paymentSessions.set(transactionId, session);
				
				return {
					success: false,
					transactionId,
					status: 'failed',
					message: 'Payment failed. Please try again.',
				};
			}
		} catch (error: any) {
			console.error('[PAYMENT] Processing error:', error);
			// If fallback mode is enabled, auto-approve
			if (this.fallbackMode) {
				session.status = 'paid';
				session.paymentDetails = paymentDetails;
				paymentSessions.set(transactionId, session);
				
				return {
					success: true,
					transactionId,
					paymentId: `pay_${transactionId}`,
					status: 'paid',
					message: 'Payment successful (fallback mode)',
				};
			}
			
			session.status = 'failed';
			paymentSessions.set(transactionId, session);
			
			return {
				success: false,
				transactionId,
				status: 'failed',
				message: 'Payment gateway error. Please try again or use Cash on Delivery.',
			};
		}
	}

	/**
	 * Verify payment status
	 */
	async verifyPayment(verification: PaymentVerification): Promise<PaymentResponse> {
		console.log('[PAYMENT] Verifying payment', verification);

		const session = paymentSessions.get(verification.transactionId);
		if (!session) {
			return {
				success: false,
				status: 'failed',
				message: 'Payment session not found',
			};
		}

		return {
			success: session.status === 'paid',
			transactionId: session.transactionId,
			paymentId: verification.paymentId,
			status: session.status,
			message: session.status === 'paid' ? 'Payment verified successfully' : `Payment is ${session.status}`,
		};
	}

	/**
	 * Process payment callback/webhook
	 * This would be called by the payment gateway after payment completion
	 */
	async handleWebhook(payload: any): Promise<PaymentResponse> {
		console.log('[PAYMENT] Webhook received', payload);

		// In production, this would:
		// 1. Verify webhook signature from payment gateway
		// 2. Extract payment status from payload
		// 3. Update order payment status in database
		// 4. Send notifications

		// Mock webhook processing
		const transactionId = payload.transactionId || payload.id;
		const status = payload.status === 'success' || payload.status === 'paid' ? 'paid' : 'failed';

		return {
			success: status === 'paid',
			transactionId,
			paymentId: payload.paymentId,
			status: status === 'paid' ? 'paid' : 'failed',
			message: status === 'paid' ? 'Payment successful' : 'Payment failed',
		};
	}

	/**
	 * Refund payment
	 */
	async refundPayment(transactionId: string, amount?: number): Promise<PaymentResponse> {
		console.log('[PAYMENT] Processing refund', { transactionId, amount });

		// In production, this would call the payment gateway's refund API
		return {
			success: true,
			transactionId: `refund_${transactionId}`,
			status: 'paid',
			message: 'Refund processed successfully',
		};
	}
}

export const paymentGateway = new PaymentGatewayService();

