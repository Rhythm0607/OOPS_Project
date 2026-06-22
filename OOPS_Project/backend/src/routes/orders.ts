import { Router } from 'express';
import { z } from 'zod';
import { database } from '../store/database.js';
import { requireAuth } from '../middleware/auth.js';
import type { MemoryItem, MemoryOrder } from '../store/memory.js';
import { paymentGateway } from '../services/paymentGateway.js';
import { calendarService } from '../services/calendarService.js';
import { notificationService } from '../services/notificationService.js';
import { emailService } from '../services/emailService.js';

export const router = Router();

// Helper function to auto-deliver pickup orders on scheduled date
async function autoDeliverPickupOrders() {
	try {
		const allOrders = await database.orders.find();
		const now = new Date();
		
		for (const order of allOrders) {
			// Check if it's a pickup order that hasn't been delivered or cancelled
			const isPickup = order.delivery?.isPickup === true;
			if (!isPickup) continue;
			
			if (order.status === 'delivered' || order.status === 'cancelled') continue;
			if (!order.scheduledDate) continue;
			
			// Check if scheduled date has passed (compare dates, ignoring time)
			const scheduledDate = new Date(order.scheduledDate);
			const scheduledDateOnly = new Date(scheduledDate.getFullYear(), scheduledDate.getMonth(), scheduledDate.getDate());
			const todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
			
			// If scheduled date is today or in the past, mark as delivered
			if (scheduledDateOnly <= todayOnly) {
				const historyEntry = {
					status: 'delivered',
					timestamp: new Date(),
					note: 'Order automatically marked as delivered on scheduled pickup date',
					updatedBy: 'system',
				};
				
				// If payment is COD and status is pending, mark as paid
				const paymentUpdate: any = {};
				if (order.payment?.method === 'cod' && order.payment?.status === 'pending') {
					paymentUpdate.payment = {
						...order.payment,
						status: 'paid',
					};
				}
				
				await database.orders.update(order.id, {
					status: 'delivered',
					history: [...(order.history || []), historyEntry],
					...paymentUpdate,
				});
				
				// Send delivery confirmation email
				try {
					const orderUser = await database.users.findById(order.userId);
					if (orderUser?.email) {
						// Fetch item details for the email
						const itemsWithDetails = await Promise.all(
							order.lines.map(async (line) => {
								const item = await database.items.findById(line.itemId);
								return {
									title: item?.title || 'Unknown Item',
									qty: line.qty,
									unitPrice: line.unitPrice,
								};
							})
						);

						// Calculate total
						const total = order.lines.reduce((sum, line) => sum + (line.qty * line.unitPrice), 0);

						// Send delivery confirmation email
						await emailService.sendDeliveryConfirmation(
							orderUser.email,
							order.id,
							{
								items: itemsWithDetails,
								total: total,
								deliveryAddress: order.delivery?.address,
								trackingNumber: order.delivery?.trackingNumber,
								carrier: order.delivery?.carrier,
								isPickup: true,
							}
						);
					}
				} catch (error) {
					console.error('[ORDERS] Failed to send delivery confirmation email', error);
					// Fallback to simple notification
					try {
						const orderUser = await database.users.findById(order.userId);
						if (orderUser?.email) {
							await notificationService.send('email', orderUser.email,
								`Order #${order.id} Delivered`,
								`Your pickup order #${order.id} has been automatically marked as delivered. Please leave a review for the products you received.`
							);
						}
					} catch (notifError) {
						console.error('[ORDERS] Failed to send delivery notification', notifError);
					}
				}
			}
		}
	} catch (error) {
		console.error('[ORDERS] Failed to auto-deliver pickup orders', error);
	}
}

// GET /orders - list orders (filtered by userId for customers, all for retailers/admins)
router.get('/', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	try {
		// Auto-deliver pickup orders that are past their scheduled date
		await autoDeliverPickupOrders();
		
		const orders = await database.orders.find();
		let relevantOrders: MemoryOrder[] = [];

		if (user?.role === 'retailer') {
			const sellerOrders = orders.filter(o => Array.isArray(o.lines) && o.lines.some(l => l.sellerId === user.uid));
			const buyerOrders = orders.filter(o => o.userId === user.uid);
			const orderMap = new Map<string, MemoryOrder>();
			for (const order of [...sellerOrders, ...buyerOrders]) {
				orderMap.set(order.id, order);
			}
			relevantOrders = Array.from(orderMap.values());
		} else if (user?.role === 'wholesaler') {
			relevantOrders = orders.filter(o => Array.isArray(o.lines) && o.lines.some(l => l.sellerId === user.uid));
		} else {
			// Customers only see their own orders
			relevantOrders = orders.filter(o => o.userId === user.uid);
		}

		// For pickup orders, fetch current shop address from seller
		const enrichedOrders = await Promise.all(relevantOrders.map(async (order) => {
			// Only update pickup orders
			if (order.delivery?.isPickup || order.deliveryType === 'pickup') {
				// Get seller ID from first line
				if (order.lines && order.lines.length > 0) {
					const sellerId = order.lines[0].sellerId;
					if (sellerId) {
						try {
							const seller = await database.users.findById(sellerId);
							if (seller?.shopAddress) {
								// Update the delivery address with current shop address
								return {
									...order,
									delivery: {
										...order.delivery,
										address: seller.shopAddress,
										currentShopAddress: seller.shopAddress, // Also include as separate field for clarity
									}
								};
							}
						} catch (e) {
							console.warn(`[ORDERS] Failed to fetch current shop address for seller ${sellerId}`, e);
						}
					}
				}
			}
			return order;
		}));

		res.json({ orders: enrichedOrders });
	} catch (error) {
		console.error('[ORDERS] Failed to list orders', error);
		res.status(500).json({ error: 'Failed to fetch orders' });
	}
});

const addressSchema = z.object({
	street: z.string().optional(),
	city: z.string().optional(),
	state: z.string().optional(),
	zipCode: z.string().optional(),
	country: z.string().optional(),
}).optional();

const createOrderSchema = z.object({
	lines: z.array(z.object({ itemId: z.string(), qty: z.number().int().positive(), unitPrice: z.number().nonnegative() })).min(1),
	payment: z.object({ method: z.enum(['cod', 'online']), status: z.enum(['pending', 'paid']).default('pending') }),
	deliveryType: z.enum(['home', 'pickup']).optional().default('home'),
	delivery: z.object({
		addressId: z.string().optional(),
		address: addressSchema,
		isPickup: z.boolean().optional(),
		eta: z.string().datetime().optional(), // ISO date string
	}).optional(),
	scheduledDate: z.string().datetime().optional(), // For offline orders - ISO date string
	pickupDate: z.string().optional(), // Pickup date string
});

router.post('/', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	const parsed = createOrderSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

	try {
		// Load and validate items
		const itemRecords = await Promise.all(parsed.data.lines.map(async (line) => {
			const item = await database.items.findById(line.itemId);
			return { line, item };
		}));

		for (const { line, item } of itemRecords) {
			if (!item) return res.status(400).json({ error: `Item ${line.itemId} not found` });
			if (item.stockQty < line.qty) return res.status(400).json({ error: `Insufficient stock for item ${item.title}` });
		}

		// For customers and retailers, handle delivery based on type
		const deliveryType = parsed.data.deliveryType || 'home';
		if (user.role === 'customer' || user.role === 'retailer') {
			if (deliveryType === 'home') {
				// For home delivery, require complete delivery address
				const deliveryAddress = parsed.data.delivery?.address;
				if (!deliveryAddress || !deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode) {
					return res.status(400).json({ 
						error: 'Delivery address is required for home delivery. Please provide street, city, state, and zip code.' 
					});
				}
			} else if (deliveryType === 'pickup') {
				// For pickup, use retailer's shop address if available
				// Try to get the retailer's shop address from the first item's seller
				let pickupAddress = parsed.data.delivery?.address;
				
				if (!pickupAddress && itemRecords.length > 0) {
					// Get the seller ID from the first item (assuming all items are from the same seller for pickup)
					const sellerId = itemRecords[0].item.ownerId || itemRecords[0].line.sellerId;
					if (sellerId) {
						try {
							const retailerInfo = await database.users.findById(sellerId);
							if (retailerInfo?.shopAddress) {
								pickupAddress = retailerInfo.shopAddress;
								console.log('[ORDERS] Using retailer shop address:', pickupAddress);
							} else {
								console.warn('[ORDERS] Retailer has no shop address set, sellerId:', sellerId);
							}
						} catch (e) {
							console.warn('[ORDERS] Failed to load retailer shop address, using default', e);
						}
					}
				}
				
				// If still no address, use default
				if (!pickupAddress) {
					pickupAddress = {
						street: 'Pickup Location',
						city: 'Store Location',
						state: 'N/A',
						zipCode: 'N/A',
						country: 'India'
					};
					console.warn('[ORDERS] No pickup address found, using default');
				}
				
				parsed.data.delivery = {
					...parsed.data.delivery,
					address: pickupAddress,
					isPickup: true
				};
				console.log('[ORDERS] Pickup order delivery set:', parsed.data.delivery);
			}
			
			// Save address to savedAddresses array for future use (only for home delivery)
			if (deliveryType === 'home') {
				const deliveryAddress = parsed.data.delivery?.address;
				if (deliveryAddress) {
					try {
						const userInfo = await database.users.findById(user.uid);
						if (userInfo) {
							const savedAddresses = userInfo.savedAddresses || [];
							// Check if address already exists (by comparing street, city, state, zipCode)
							const addressExists = savedAddresses.some(addr => 
								addr.street === deliveryAddress.street &&
								addr.city === deliveryAddress.city &&
								addr.state === deliveryAddress.state &&
								addr.zipCode === deliveryAddress.zipCode
							);
							
							if (!addressExists) {
								// Add new address with unique ID
								const newAddress = {
									id: `addr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
									street: deliveryAddress.street,
									city: deliveryAddress.city,
									state: deliveryAddress.state,
									zipCode: deliveryAddress.zipCode,
									country: deliveryAddress.country || 'India',
									label: deliveryAddress.label,
								};
								savedAddresses.push(newAddress);
								await database.users.update(user.uid, {
									savedAddresses,
									address: {
										street: deliveryAddress.street,
										city: deliveryAddress.city,
										state: deliveryAddress.state,
										zipCode: deliveryAddress.zipCode,
										country: deliveryAddress.country || 'India',
									}
								});
							} else {
								// Update the address field even if it exists in savedAddresses
								await database.users.update(user.uid, {
									address: {
										street: deliveryAddress.street,
										city: deliveryAddress.city,
										state: deliveryAddress.state,
										zipCode: deliveryAddress.zipCode,
										country: deliveryAddress.country || 'India',
									}
								});
							}
						}
					} catch (error) {
						console.error('[ORDERS] Failed to save address to user profile', error);
						// Don't fail order creation if address save fails
					}
				}
			}
		}

		// Decrement stock
		for (const { line, item } of itemRecords) {
			const updatedStock = (item as MemoryItem).stockQty - line.qty;
			await database.items.update(line.itemId, { stockQty: updatedStock });
		}

		// Calculate total amount
		const totalAmount = parsed.data.lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);

		// Handle online payment
		let paymentStatus = parsed.data.payment.status;
		let transactionId: string | undefined;
		let paymentDate: Date | undefined;

		if (parsed.data.payment.method === 'online') {
			// Initiate payment gateway
			try {
				const userInfo = await database.users.findById(user.uid);
				const paymentResponse = await paymentGateway.initiatePayment({
					amount: totalAmount,
					currency: 'INR',
					orderId: 'temp', // Will be updated after order creation
					userId: user.uid,
					description: `Order for ${parsed.data.lines.length} item(s)`,
					customerEmail: userInfo?.email,
					customerPhone: userInfo?.phone,
				});

				if (!paymentResponse.success) {
					return res.status(400).json({ error: 'Payment initiation failed', details: paymentResponse.message });
				}

				transactionId = paymentResponse.transactionId;
				// If payment is already paid (fallback mode), set status accordingly
				if (paymentResponse.status === 'paid') {
					paymentStatus = 'paid';
					paymentDate = new Date();
				} else {
					// For demo: auto-approve payment. In production, wait for webhook/callback
					// For now, set as pending - will be updated via payment verification endpoint
					paymentStatus = 'pending';
				}
			} catch (error: any) {
				console.error('[ORDERS] Payment gateway error:', error);
				// If fallback mode is enabled, allow order to proceed with pending payment
				const fallbackMode = process.env.PAYMENT_GATEWAY_FALLBACK === 'true';
				if (fallbackMode) {
					console.warn('[ORDERS] Payment gateway down, allowing order with pending payment status');
					paymentStatus = 'pending';
					transactionId = `txn_fallback_${Date.now()}`;
				} else {
					return res.status(503).json({ 
						error: 'Payment gateway is currently unavailable', 
						details: 'Please try again later or use Cash on Delivery',
						fallback: false
					});
				}
			}
		}

		// Attach sellerId to each line so retailers can see their orders
		const linesWithSeller = itemRecords.map(({ line, item }) => ({
			itemId: line.itemId,
			qty: line.qty,
			unitPrice: line.unitPrice,
			sellerId: (item as MemoryItem).ownerId,
		}));

		// Prepare delivery info
		const delivery = parsed.data.delivery ? {
			addressId: parsed.data.delivery.addressId,
			address: parsed.data.delivery.address,
			isPickup: deliveryType === 'pickup' || parsed.data.delivery.isPickup || false,
			eta: parsed.data.delivery.eta ? new Date(parsed.data.delivery.eta) : undefined,
		} : (deliveryType === 'pickup' ? {
			address: {
				street: 'Pickup Location',
				city: 'Store Location',
				state: 'N/A',
				zipCode: 'N/A',
				country: 'India'
			},
			isPickup: true
		} : undefined);

		// Create order with history
		const orderData: any = {
			userId: user.uid,
			status: 'placed',
			createdAt: new Date().toISOString(),
			lines: linesWithSeller,
			payment: {
				method: parsed.data.payment.method,
				status: paymentStatus,
				transactionId,
				paymentDate,
			},
			deliveryType: deliveryType,
			delivery,
			history: [{
				status: 'placed',
				timestamp: new Date(),
				note: 'Order placed',
				updatedBy: user.uid,
			}],
			scheduledDate: parsed.data.scheduledDate ? new Date(parsed.data.scheduledDate) : undefined,
			reminderSent: false,
		};

		const order = await database.orders.create(orderData);

		// Update payment with actual order ID
		if (transactionId && parsed.data.payment.method === 'online') {
			// In production, update payment gateway with order ID
			console.log('[ORDERS] Payment initiated for order', order.id, 'transaction:', transactionId);
		}

		// Create calendar event for offline orders
		if (parsed.data.scheduledDate && parsed.data.payment.method === 'cod') {
			try {
				const userInfo = await database.users.findById(user.uid);
				const eventDate = new Date(parsed.data.scheduledDate);
				await calendarService.createEvent({
					title: `Order #${order.id} - Pickup/Delivery`,
					description: `Order scheduled for ${eventDate.toLocaleString()}. Total: $${totalAmount.toFixed(2)}`,
					startDate: eventDate,
					location: delivery?.address ? 
						`${delivery.address.street || ''}, ${delivery.address.city || ''}, ${delivery.address.state || ''}`.trim() :
						undefined,
					reminderMinutes: [60, 15], // Remind 1 hour and 15 minutes before
				});

				// Schedule reminder
				await calendarService.scheduleReminder(order.id, eventDate, 60);
			} catch (error) {
				console.error('[ORDERS] Failed to create calendar event', error);
				// Don't fail order creation if calendar fails
			}
		}

		// Send notification
		try {
			const userInfo = await database.users.findById(user.uid);
			if (userInfo?.email) {
				await notificationService.send('email', userInfo.email, 
					`Order #${order.id} Placed`,
					`Your order has been placed successfully. Total: $${totalAmount.toFixed(2)}. Status: ${order.status}`
				);
			}
		} catch (error) {
			console.error('[ORDERS] Failed to send notification', error);
		}

		res.status(201).json(order);
	} catch (error) {
		console.error('[ORDERS] Failed to create order', error);
		res.status(500).json({ error: 'Failed to create order' });
	}
});

router.get('/:id', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	try {
		// Auto-deliver pickup orders that are past their scheduled date
		await autoDeliverPickupOrders();
		
		const order = await database.orders.findById(req.params.id);
		if (!order) return res.status(404).json({ error: 'Order not found' });
		// Customers can only see their own orders, retailers/wholesalers can see all
		if (user?.role !== 'retailer' && user?.role !== 'wholesaler' && order.userId !== user?.uid) {
			return res.status(403).json({ error: 'Forbidden' });
		}
		
		// For pickup orders, fetch current shop address from seller
		let enrichedOrder = order;
		if (order.delivery?.isPickup || order.deliveryType === 'pickup') {
			// Get seller ID from first line
			if (order.lines && order.lines.length > 0) {
				const sellerId = order.lines[0].sellerId;
				if (sellerId) {
					try {
						const seller = await database.users.findById(sellerId);
						if (seller?.shopAddress) {
							// Update the delivery address with current shop address
							enrichedOrder = {
								...order,
								delivery: {
									...order.delivery,
									address: seller.shopAddress,
									currentShopAddress: seller.shopAddress, // Also include as separate field for clarity
								}
							};
						}
					} catch (e) {
						console.warn(`[ORDERS] Failed to fetch current shop address for seller ${sellerId}`, e);
					}
				}
			}
		}
		
		res.json(enrichedOrder);
	} catch (error) {
		console.error('[ORDERS] Failed to fetch order', error);
		res.status(500).json({ error: 'Failed to fetch order' });
	}
});

router.patch('/:id/status', requireAuth, async (req, res) => {
	const user = (req as any).user;
	const next = req.body?.status;
	if (!['confirmed', 'shipped', 'delivered', 'cancelled'].includes(next)) return res.status(400).json({ error: 'Invalid status' });

	try {
		const existingOrder = await database.orders.findById(req.params.id);
		if (!existingOrder) return res.status(404).json({ error: 'Order not found' });

		// For pickup orders, prevent manual status updates to shipped or delivered
		// They will be automatically marked as delivered on the scheduled pickup date
		// Check multiple indicators: delivery.isPickup, deliveryType, or presence of scheduledDate
		const isPickup = existingOrder.delivery?.isPickup === true 
			|| existingOrder.deliveryType === 'pickup' 
			|| (existingOrder.scheduledDate && existingOrder.delivery?.isPickup !== false);
		
		// STRICT VALIDATION: For retailers/wholesalers, only allow "confirmed" and "cancelled" for pickup orders
		// This must be checked BEFORE permission checks to prevent any bypass
		if (isPickup && (user?.role === 'retailer' || user?.role === 'wholesaler')) {
			if (next !== 'confirmed' && next !== 'cancelled') {
				return res.status(400).json({ 
					error: 'Pickup orders can only be confirmed or cancelled by retailers. Status changes to shipped or delivered are not allowed and will happen automatically on the scheduled pickup date.' 
				});
			}
		}
		
		// Also prevent any status update attempts if order is already delivered (for pickup orders)
		if (isPickup && existingOrder.status === 'delivered' && next !== 'delivered') {
			return res.status(400).json({ 
				error: 'This pickup order has already been automatically marked as delivered and cannot be changed.' 
			});
		}

		// Check permissions
		// Retailers/wholesalers can update status for any order
		// Customers can only cancel their own orders (and only if not delivered)
		if (user?.role === 'customer') {
			if (existingOrder.userId !== user.uid) {
				return res.status(403).json({ error: 'You can only cancel your own orders' });
			}
			if (next !== 'cancelled') {
				return res.status(403).json({ error: 'Customers can only cancel orders' });
			}
			if (existingOrder.status === 'delivered') {
				return res.status(400).json({ error: 'Cannot cancel an order that has been delivered' });
			}
			if (existingOrder.status === 'cancelled') {
				return res.status(400).json({ error: 'Order is already cancelled' });
			}
		} else if (user?.role !== 'retailer' && user?.role !== 'wholesaler') {
			return res.status(403).json({ error: 'Forbidden' });
		}

		// Add to history
		const historyEntry = {
			status: next,
			timestamp: new Date(),
			note: req.body.note || (next === 'cancelled' && user?.role === 'customer' ? 'Order cancelled by customer' : `Order status updated to ${next}`),
			updatedBy: user.uid,
		};

		const updateData: any = {
			status: next,
			history: [...(existingOrder.history || []), historyEntry],
		};

		// If order is being marked as delivered and payment is COD with pending status, mark payment as paid
		if (next === 'delivered' && existingOrder.payment?.method === 'cod' && existingOrder.payment?.status === 'pending') {
			updateData.payment = {
				...existingOrder.payment,
				status: 'paid',
			};
		}

		// Handle cancellation - restore stock
		if (next === 'cancelled' && existingOrder.status !== 'cancelled') {
			for (const line of existingOrder.lines) {
				const item = await database.items.findById(line.itemId);
				if (item) {
					await database.items.update(line.itemId, { stockQty: item.stockQty + line.qty });
				}
			}
		}

		const order = await database.orders.update(req.params.id, updateData);
		if (!order) return res.status(404).json({ error: 'Order not found' });

		// Send notification
		try {
			const orderUser = await database.users.findById(order.userId);
			if (orderUser?.email) {
				// If order is delivered, send detailed delivery confirmation email
				if (next === 'delivered') {
					try {
						// Fetch item details for the email
						const itemsWithDetails = await Promise.all(
							order.lines.map(async (line) => {
								const item = await database.items.findById(line.itemId);
								return {
									title: item?.title || 'Unknown Item',
									qty: line.qty,
									unitPrice: line.unitPrice,
								};
							})
						);

						// Calculate total
						const total = order.lines.reduce((sum, line) => sum + (line.qty * line.unitPrice), 0);

						// Send delivery confirmation email
						await emailService.sendDeliveryConfirmation(
							orderUser.email,
							order.id,
							{
								items: itemsWithDetails,
								total: total,
								deliveryAddress: order.delivery?.address,
								trackingNumber: order.delivery?.trackingNumber,
								carrier: order.delivery?.carrier,
								isPickup: order.delivery?.isPickup || false,
							}
						);
					} catch (emailError) {
						console.error('[ORDERS] Failed to send delivery confirmation email', emailError);
						// Fallback to simple notification
						await notificationService.send('email', orderUser.email,
							`Order #${order.id} Delivered`,
							`Your order #${order.id} has been delivered! Please leave a review for the products you received.`
						);
					}
				} else {
					// For other status updates, send simple notification
					let notificationBody = `Your order status has been updated to: ${next}`;
					if (next === 'cancelled') {
						notificationBody += '\n\nYour order has been cancelled. If you paid online, a refund will be processed.';
					}
					await notificationService.send('email', orderUser.email,
						`Order #${order.id} Status Updated`,
						notificationBody
					);
				}
			}
		} catch (error) {
			console.error('[ORDERS] Failed to send notification', error);
		}

		res.json(order);
	} catch (error) {
		console.error('[ORDERS] Failed to update status', error);
		res.status(500).json({ error: 'Failed to update order' });
	}
});

// Update delivery information (tracking, ETA, etc.)
const updateDeliverySchema = z.object({
	trackingNumber: z.string().optional(),
	carrier: z.string().optional(),
	eta: z.string().datetime().optional(),
	address: z.object({
		street: z.string().optional(),
		city: z.string().optional(),
		state: z.string().optional(),
		zipCode: z.string().optional(),
		country: z.string().optional(),
	}).optional(),
});

router.patch('/:id/delivery', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (user?.role !== 'retailer' && user?.role !== 'wholesaler') {
		return res.status(403).json({ error: 'Forbidden' });
	}

	const parsed = updateDeliverySchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

	try {
		const existingOrder = await database.orders.findById(req.params.id);
		if (!existingOrder) return res.status(404).json({ error: 'Order not found' });

		const deliveryUpdate: any = {
			...(existingOrder.delivery || {}),
			...(parsed.data.trackingNumber && { trackingNumber: parsed.data.trackingNumber }),
			...(parsed.data.carrier && { carrier: parsed.data.carrier }),
			...(parsed.data.eta && { eta: new Date(parsed.data.eta) }),
			...(parsed.data.address && { address: parsed.data.address }),
		};

		const order = await database.orders.update(req.params.id, { delivery: deliveryUpdate });
		if (!order) return res.status(404).json({ error: 'Order not found' });

		// Send notification with tracking info
		try {
			const orderUser = await database.users.findById(order.userId);
			if (orderUser?.email && parsed.data.trackingNumber) {
				await notificationService.send('email', orderUser.email,
					`Order #${order.id} Tracking Update`,
					`Your order has been shipped! Tracking Number: ${parsed.data.trackingNumber}`
				);
			}
		} catch (error) {
			console.error('[ORDERS] Failed to send notification', error);
		}

		res.json(order);
	} catch (error) {
		console.error('[ORDERS] Failed to update delivery', error);
		res.status(500).json({ error: 'Failed to update delivery information' });
	}
});

// Payment completion callback (called after payment is processed)
router.post('/:id/payment/complete', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	try {
		const order = await database.orders.findById(req.params.id);
		if (!order) return res.status(404).json({ error: 'Order not found' });
		if (order.userId !== user.uid) return res.status(403).json({ error: 'Forbidden' });
		if (order.payment.method !== 'online') return res.status(400).json({ error: 'Order is not an online payment order' });

		const transactionId = req.body.transactionId || order.payment.transactionId;
		if (!transactionId) return res.status(400).json({ error: 'Transaction ID required' });

		// Verify payment with gateway
		const verification = await paymentGateway.verifyPayment({
			transactionId,
			paymentId: req.body.paymentId,
		});

		if (verification.success && verification.status === 'paid') {
			// Update order payment status
			const updatedOrder = await database.orders.update(req.params.id, {
				'payment.status': 'paid',
				'payment.transactionId': verification.transactionId,
				'payment.paymentDate': new Date(),
			});

			// Add to history
			if (updatedOrder) {
				const historyEntry = {
					status: order.status,
					timestamp: new Date(),
					note: 'Payment completed',
					updatedBy: user.uid,
				};
				await database.orders.update(req.params.id, {
					history: [...(updatedOrder.history || []), historyEntry],
				});
			}

			// Send notification
			try {
				const orderUser = await database.users.findById(order.userId);
				if (orderUser?.email) {
					await notificationService.send('email', orderUser.email,
						`Payment Confirmed - Order #${order.id}`,
						`Your payment for order #${order.id} has been confirmed.`
					);
				}
			} catch (error) {
				console.error('[ORDERS] Failed to send notification', error);
			}

			return res.json({ success: true, order: updatedOrder });
		} else {
			return res.status(400).json({ error: 'Payment not completed', details: verification.message });
		}
	} catch (error) {
		console.error('[ORDERS] Failed to complete payment', error);
		res.status(500).json({ error: 'Failed to complete payment' });
	}
});

// Get calendar event for order (download .ics file)
router.get('/:id/calendar', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });

	try {
		const order = await database.orders.findById(req.params.id);
		if (!order) return res.status(404).json({ error: 'Order not found' });
		if (order.userId !== user.uid) return res.status(403).json({ error: 'Forbidden' });
		if (!order.scheduledDate) return res.status(400).json({ error: 'Order does not have a scheduled date' });

		const total = order.lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
		const orderUser = await database.users.findById(order.userId);

		const calendarData = await calendarService.getCalendarDownload({
			title: `Order #${order.id} - Pickup/Delivery`,
			description: `Order scheduled for ${new Date(order.scheduledDate).toLocaleString()}. Total: $${total.toFixed(2)}. Payment: ${order.payment.method.toUpperCase()}`,
			startDate: new Date(order.scheduledDate),
			location: order.delivery?.address ? 
				`${order.delivery.address.street || ''}, ${order.delivery.address.city || ''}, ${order.delivery.address.state || ''}`.trim() :
				undefined,
			reminderMinutes: [60, 15],
		});

		// Set proper headers for Outlook compatibility
		res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
		res.setHeader('Content-Disposition', `attachment; filename="${calendarData.filename}"`);
		res.setHeader('Content-Transfer-Encoding', 'binary');
		res.send(Buffer.from(calendarData.data, 'utf-8'));
	} catch (error) {
		console.error('[ORDERS] Failed to generate calendar', error);
		res.status(500).json({ error: 'Failed to generate calendar file' });
	}
});

// Request order replacement (customer only, within 7 days of delivery)
const replacementRequestSchema = z.object({
	reason: z.string().min(1, 'Reason is required'),
	items: z.array(z.object({
		lineIndex: z.number().int().nonnegative(),
		qty: z.number().int().positive(),
	})).min(1, 'At least one item must be selected for replacement'),
});

router.post('/:id/replacement', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	if (user?.role !== 'customer') return res.status(403).json({ error: 'Only customers can request replacements' });

	const parsed = replacementRequestSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

	try {
		const order = await database.orders.findById(req.params.id);
		if (!order) return res.status(404).json({ error: 'Order not found' });
		if (order.userId !== user.uid) return res.status(403).json({ error: 'You can only request replacement for your own orders' });
		if (order.status !== 'delivered') return res.status(400).json({ error: 'Order must be delivered to request replacement' });

		// Find when order was delivered
		const deliveredHistory = order.history?.find(h => h.status === 'delivered');
		if (!deliveredHistory) return res.status(400).json({ error: 'Order delivery date not found' });

		const deliveredDate = new Date(deliveredHistory.timestamp);
		const daysSinceDelivery = (Date.now() - deliveredDate.getTime()) / (1000 * 60 * 60 * 24);
		
		if (daysSinceDelivery > 7) {
			return res.status(400).json({ error: 'Replacement can only be requested within 7 days of delivery' });
		}

		// Check if replacement already exists
		if (order.replacementRequest) {
			return res.status(400).json({ error: 'A replacement request already exists for this order' });
		}

		// Validate line indices
		for (const item of parsed.data.items) {
			if (item.lineIndex >= (order.lines?.length || 0)) {
				return res.status(400).json({ error: `Invalid line index: ${item.lineIndex}` });
			}
			const line = order.lines[item.lineIndex];
			if (item.qty > line.qty) {
				return res.status(400).json({ error: `Replacement quantity (${item.qty}) cannot exceed original quantity (${line.qty})` });
			}
		}

		// Create replacement request
		const replacementRequest = {
			requestedAt: new Date(),
			requestedBy: user.uid,
			reason: parsed.data.reason,
			items: parsed.data.items,
			status: 'pending', // pending, approved, rejected, dispatched, completed
			replacementOrderId: null as string | null,
		};

		// Update order with replacement request
		const updatedOrder = await database.orders.update(req.params.id, {
			replacementRequest,
		});

		// Notify retailer(s)
		try {
			const sellerIds = new Set<string>();
			for (const item of parsed.data.items) {
				const line = order.lines[item.lineIndex];
				if (line.sellerId) {
					sellerIds.add(line.sellerId);
				}
			}

			for (const sellerId of sellerIds) {
				const seller = await database.users.findById(sellerId);
				if (seller?.email) {
					await notificationService.send('email', seller.email,
						`Replacement Request - Order #${order.id}`,
						`Customer has requested a replacement for Order #${order.id}.\n\nReason: ${parsed.data.reason}\n\nPlease review and process the replacement request.`
					);
				}
			}
		} catch (error) {
			console.error('[ORDERS] Failed to send replacement notification', error);
		}

		res.json({ success: true, order: updatedOrder });
	} catch (error) {
		console.error('[ORDERS] Failed to create replacement request', error);
		res.status(500).json({ error: 'Failed to create replacement request' });
	}
});

// Get replacement requests for retailer/wholesaler
router.get('/replacements', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	if (user?.role !== 'retailer' && user?.role !== 'wholesaler') {
		return res.status(403).json({ error: 'Only retailers and wholesalers can view replacement requests' });
	}

	try {
		const orders = await database.orders.find();
		const items = await database.items.find();
		
		const replacementOrders = orders.filter(order => {
			if (!order.replacementRequest) return false;
			// Check if any replacement item belongs to this seller
			return order.replacementRequest.items.some((item: any) => {
				const line = order.lines[item.lineIndex];
				// For retailers, check sellerId; for wholesalers, check item ownerId
				if (user.role === 'retailer') {
					return line.sellerId === user.uid;
				} else if (user.role === 'wholesaler') {
					const itemData = items.find(i => i.id === line.itemId);
					return itemData && itemData.ownerId === user.uid;
				}
				return false;
			});
		});

		res.json({ orders: replacementOrders });
	} catch (error) {
		console.error('[ORDERS] Failed to fetch replacement requests', error);
		res.status(500).json({ error: 'Failed to fetch replacement requests' });
	}
});

// Update replacement status (retailer/wholesaler)
const updateReplacementSchema = z.object({
	status: z.enum(['approved', 'rejected', 'dispatched', 'completed']),
	replacementOrderId: z.string().optional(),
	note: z.string().optional(),
});

router.patch('/:id/replacement', requireAuth, async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	if (user?.role !== 'retailer' && user?.role !== 'wholesaler') {
		return res.status(403).json({ error: 'Only retailers and wholesalers can update replacement status' });
	}

	const parsed = updateReplacementSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

	try {
		const order = await database.orders.findById(req.params.id);
		if (!order) return res.status(404).json({ error: 'Order not found' });
		if (!order.replacementRequest) return res.status(400).json({ error: 'No replacement request found for this order' });

		// Verify seller owns at least one item in replacement
		const hasOwnership = order.replacementRequest.items.some((item: any) => {
			const line = order.lines[item.lineIndex];
			return line.sellerId === user.uid;
		});

		if (!hasOwnership) {
			return res.status(403).json({ error: 'You can only process replacements for your own products' });
		}

		// Update replacement request
		const updatedReplacement = {
			...order.replacementRequest,
			status: parsed.data.status,
			...(parsed.data.replacementOrderId && { replacementOrderId: parsed.data.replacementOrderId }),
			...(parsed.data.note && { note: parsed.data.note }),
			processedAt: parsed.data.status !== 'pending' ? new Date() : order.replacementRequest.processedAt,
			processedBy: parsed.data.status !== 'pending' ? user.uid : order.replacementRequest.processedBy,
		};

		// If approved, create replacement order
		if (parsed.data.status === 'approved' && !order.replacementRequest.replacementOrderId) {
			// Create a new order for replacement
			const replacementLines = order.replacementRequest.items.map((item: any) => {
				const originalLine = order.lines[item.lineIndex];
				return {
					itemId: originalLine.itemId,
					qty: item.qty,
					unitPrice: originalLine.unitPrice,
					sellerId: originalLine.sellerId,
				};
			});

			const replacementOrder = await database.orders.create({
				userId: order.userId,
				status: 'placed',
				createdAt: new Date().toISOString(),
				lines: replacementLines,
				payment: {
					method: 'cod', // Replacements are typically free
					status: 'paid',
				},
				delivery: order.delivery, // Use same delivery address
				history: [{
					status: 'placed',
					timestamp: new Date(),
					note: `Replacement order for Order #${order.id}`,
					updatedBy: user.uid,
				}],
				isReplacement: true,
				originalOrderId: order.id,
			});

			updatedReplacement.replacementOrderId = replacementOrder.id;
		}

		const updatedOrder = await database.orders.update(req.params.id, {
			replacementRequest: updatedReplacement,
		});

		// Notify customer
		try {
			const customer = await database.users.findById(order.userId);
			if (customer?.email) {
				let message = `Your replacement request for Order #${order.id} has been ${parsed.data.status}.`;
				if (parsed.data.note) {
					message += `\n\nNote: ${parsed.data.note}`;
				}
				if (parsed.data.status === 'approved' && updatedReplacement.replacementOrderId) {
					message += `\n\nReplacement Order #${updatedReplacement.replacementOrderId} has been created and will be dispatched soon.`;
				}
				await notificationService.send('email', customer.email,
					`Replacement Request ${parsed.data.status.charAt(0).toUpperCase() + parsed.data.status.slice(1)} - Order #${order.id}`,
					message
				);
			}
		} catch (error) {
			console.error('[ORDERS] Failed to send replacement notification', error);
		}

		res.json({ success: true, order: updatedOrder });
	} catch (error) {
		console.error('[ORDERS] Failed to update replacement request', error);
		res.status(500).json({ error: 'Failed to update replacement request' });
	}
});

// Payment webhook (for payment gateway callbacks)
router.post('/payment/webhook', async (req, res) => {
	try {
		// In production, verify webhook signature from payment gateway
		const paymentResult = await paymentGateway.handleWebhook(req.body);

		if (paymentResult.success && paymentResult.transactionId) {
			// Find order by transaction ID
			const orders = await database.orders.find();
			const order = orders.find(o => o.payment.transactionId === paymentResult.transactionId);

			if (order) {
				await database.orders.update(order.id, {
					'payment.status': paymentResult.status === 'paid' ? 'paid' : 'pending',
					'payment.paymentDate': paymentResult.status === 'paid' ? new Date() : undefined,
				});

				// Send notification
				const orderUser = await database.users.findById(order.userId);
				if (orderUser?.email) {
					await notificationService.send('email', orderUser.email,
						`Payment ${paymentResult.status === 'paid' ? 'Confirmed' : 'Failed'} - Order #${order.id}`,
						`Your payment for order #${order.id} has been ${paymentResult.status === 'paid' ? 'confirmed' : 'failed'}.`
					);
				}
			}
		}

		res.json({ received: true });
	} catch (error) {
		console.error('[ORDERS] Webhook processing failed', error);
		res.status(500).json({ error: 'Webhook processing failed' });
	}
});
