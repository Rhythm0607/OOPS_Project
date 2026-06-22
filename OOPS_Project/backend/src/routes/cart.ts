import { Router } from 'express';
import { z } from 'zod';
import { database } from '../store/database.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import type { MemoryItem } from '../store/memory.js';

export const router = Router();

// All cart routes require authentication
router.use(requireAuth);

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

async function getUserCart(userId: string) {
	return database.carts.get(userId);
}

async function getItem(itemId: string, cache: Map<string, MemoryItem | null>) {
	if (!cache.has(itemId)) {
		const item = await database.items.findById(itemId);
		cache.set(itemId, item ?? null);
	}
	return cache.get(itemId);
}

router.get('/', async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	try {
		const cart = await getUserCart(user.uid);
		const itemCache = new Map<string, MemoryItem | null>();
		const detailed = await Promise.all(cart.lines.map(async (l, idx) => {
			const item = await getItem(l.itemId, itemCache);
			if (!item) {
				return { index: idx, itemId: l.itemId, title: 'Item not found', price: 0, qty: l.qty, ownerId: null };
			}
			
			// Calculate price based on bulk discounts if applicable
			let price = item.discountPrice || item.price;
			if (item.bulkDiscounts && item.bulkDiscounts.length > 0) {
				price = calculatePrice(item, l.qty);
			}
			
			return { 
				index: idx, 
				itemId: l.itemId, 
				title: item.title,
				ownerId: item.ownerId,
				price, 
				originalPrice: item.price, 
				discountPrice: item.discountPrice, 
				moq: item.moq,
				isWholesale: item.isWholesale,
				qty: l.qty 
			};
		}));
		
		// Group by seller (owner) for display - fetch seller info
		const sellerMap = new Map<string, typeof detailed>();
		const sellerInfoMap = new Map<string, { name: string; role: string; isWholesale: boolean }>();
		
		for (const detail of detailed) {
			if (!detail || !detail.ownerId) continue;
			if (!sellerMap.has(detail.ownerId)) {
				sellerMap.set(detail.ownerId, []);
				// Fetch seller info if not already cached
				if (!sellerInfoMap.has(detail.ownerId)) {
					try {
						const seller = await database.users.findById(detail.ownerId);
						if (seller) {
							sellerInfoMap.set(detail.ownerId, {
								name: seller.name,
								role: seller.role,
								isWholesale: detail.isWholesale || false
							});
						}
					} catch (e) {
						console.error(`[CART] Failed to fetch seller info for ${detail.ownerId}`, e);
						sellerInfoMap.set(detail.ownerId, {
							name: 'Unknown Seller',
							role: 'unknown',
							isWholesale: detail.isWholesale || false
						});
					}
				}
			}
			sellerMap.get(detail.ownerId)!.push(detail);
		}
		
		const sellerGroups = Array.from(sellerMap.entries()).map(([ownerId, items]) => {
			const sellerInfo = sellerInfoMap.get(ownerId) || { name: 'Unknown Seller', role: 'unknown', isWholesale: items[0]?.isWholesale || false };
			return {
				sellerId: ownerId,
				sellerName: sellerInfo.name,
				sellerRole: sellerInfo.role,
				isWholesale: sellerInfo.isWholesale,
				items,
			};
		});
		
		res.json({ lines: detailed, groupedBySeller: sellerGroups, groupedByWholesaler: sellerGroups }); // Keep backward compatibility
	} catch (error) {
		console.error('[CART] Failed to fetch cart', error);
		res.status(500).json({ error: 'Failed to fetch cart' });
	}
});

const addSchema = z.object({ itemId: z.string(), qty: z.number().int().positive().default(1) });
router.post('/lines', async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	const parsed = addSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	try {
		const item = await database.items.findById(parsed.data.itemId);
		if (!item) return res.status(404).json({ error: 'Item not found' });
		
		const cart = await getUserCart(user.uid);
		const existing = cart.lines.find(l => l.itemId === parsed.data.itemId);
		const newQty = existing ? existing.qty + parsed.data.qty : parsed.data.qty;
		
		// Enforce MOQ: total quantity must meet minimum order quantity
		if (item.moq && newQty < item.moq) {
			return res.status(400).json({ 
				error: `Minimum order quantity (MOQ) is ${item.moq} units. Current quantity: ${newQty}`,
				moq: item.moq,
				currentQty: newQty
			});
		}
		
		// Check stock
		if (item.stockQty < newQty) {
			return res.status(400).json({ error: `Insufficient stock. Available: ${item.stockQty}, Requested: ${newQty}` });
		}
		
		if (existing) {
			existing.qty = newQty;
		} else {
			cart.lines.push({ itemId: parsed.data.itemId, qty: parsed.data.qty });
		}
		
		const updatedCart = await database.carts.set(user.uid, cart);
		res.status(201).json({ ok: true, cart: updatedCart });
	} catch (error) {
		console.error('[CART] Failed to add line', error);
		res.status(500).json({ error: 'Failed to update cart' });
	}
});

const updateSchema = z.object({ qty: z.number().int().positive() });
router.patch('/lines/:index', async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	const cart = await getUserCart(user.uid);
	const idx = Number(req.params.index);
	if (!Number.isInteger(idx) || idx < 0 || idx >= cart.lines.length) return res.status(404).json({ error: 'Line not found' });
	
	const parsed = updateSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	const line = cart.lines[idx];
	const item = await database.items.findById(line.itemId);
	if (!item) return res.status(404).json({ error: 'Item not found' });
	
	// Enforce MOQ
	if (item.moq && parsed.data.qty < item.moq) {
		return res.status(400).json({ 
			error: `Minimum order quantity (MOQ) is ${item.moq} units`,
			moq: item.moq,
			requestedQty: parsed.data.qty
		});
	}
	
	// Check stock
	if (item.stockQty < parsed.data.qty) {
		return res.status(400).json({ error: `Insufficient stock. Available: ${item.stockQty}` });
	}
	
	cart.lines[idx].qty = parsed.data.qty;
	const updatedCart = await database.carts.set(user.uid, cart);
	res.json({ ok: true, cart: updatedCart });
});

router.delete('/lines/:index', async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	const cart = await getUserCart(user.uid);
	const idx = Number(req.params.index);
	if (!Number.isInteger(idx) || idx < 0 || idx >= cart.lines.length) return res.status(404).json({ error: 'Line not found' });
	cart.lines.splice(idx, 1);
	const updatedCart = await database.carts.set(user.uid, cart);
	res.json({ ok: true, cart: updatedCart });
});

// Checkout: converts cart to order, validates stock, MOQ, and enforces single-wholesaler rule
router.post('/checkout', requireRole(['retailer', 'customer']), async (req, res) => {
	const user = (req as any).user;
	if (!user?.uid) return res.status(401).json({ error: 'User ID not found' });
	const cart = await getUserCart(user.uid);
	if (cart.lines.length === 0) return res.status(400).json({ error: 'Cart is empty' });
	
	try {
		const itemCache = new Map<string, MemoryItem | null>();

		// Validate MOQ and stock for all items
		const sellerGroups = new Map<string, { isWholesale: boolean; items: Array<{ itemId: string; title: string }> }>();
		
		for (const l of cart.lines) {
			const item = await getItem(l.itemId, itemCache);
			if (!item) return res.status(400).json({ error: `Item ${l.itemId} not found` });
			
			// Enforce MOQ
			if (item.moq && l.qty < item.moq) {
				return res.status(400).json({ 
					error: `Item "${item.title}" requires minimum order quantity (MOQ) of ${item.moq} units. Current: ${l.qty}`,
					itemId: item.id,
					itemTitle: item.title,
					moq: item.moq,
					currentQty: l.qty
				});
			}
			
			// Check stock
			if (item.stockQty < l.qty) {
				return res.status(400).json({ error: `Insufficient stock for item ${item.title}. Available: ${item.stockQty}, Requested: ${l.qty}` });
			}
			
			// Group by seller
			if (!sellerGroups.has(item.ownerId)) {
				sellerGroups.set(item.ownerId, { isWholesale: item.isWholesale, items: [] });
			}
			sellerGroups.get(item.ownerId)!.items.push({ itemId: item.id, title: item.title });
		}
		
		// Allow multiple retailers, but only one wholesaler per order
		// If there are multiple wholesalers, require separate checkout
		const wholesalerSellers = Array.from(sellerGroups.entries()).filter(([_, info]) => info.isWholesale);
		if (wholesalerSellers.length > 1) {
			return res.status(400).json({ 
				error: 'Cannot checkout items from multiple wholesalers in one order. Please checkout each wholesaler separately.',
				wholesalerCount: wholesalerSellers.length,
				wholesalerIds: wholesalerSellers.map(([id]) => id)
			});
		}

		// Group cart lines by seller
		const linesBySeller = new Map<string, Array<{ itemId: string; qty: number; item: MemoryItem }>>();
		
		for (const l of cart.lines) {
			const item = await getItem(l.itemId, itemCache);
			if (!item) continue;
			
			if (!linesBySeller.has(item.ownerId)) {
				linesBySeller.set(item.ownerId, []);
			}
			linesBySeller.get(item.ownerId)!.push({ itemId: l.itemId, qty: l.qty, item });
		}
		
		// Get payment method and delivery type from request body
		const paymentMethod = req.body?.paymentMethod || 'cod';
		const deliveryType = req.body?.deliveryType || 'home';
		
		// Declare deliveryAddress outside the if block so it can be used later
		let deliveryAddress = req.body?.delivery?.address;
		
		// For customers and retailers, handle delivery based on type
		if (user.role === 'customer' || user.role === 'retailer') {
			
			if (deliveryType === 'home') {
				// For home delivery, require delivery address
				if (!deliveryAddress || !deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode) {
					return res.status(400).json({ 
						error: 'Delivery address is required for home delivery. Please provide street, city, state, and zip code.' 
					});
				}
			} else if (deliveryType === 'pickup') {
				// For pickup, try to use seller's shop address (use first seller if multiple)
				// For multiple sellers, we'll use the first one's address or a generic pickup location
				const firstSellerId = Array.from(sellerGroups.keys())[0];
				if (firstSellerId) {
					try {
						const sellerInfo = await database.users.findById(firstSellerId);
						if (sellerInfo?.shopAddress) {
							deliveryAddress = sellerInfo.shopAddress;
						} else {
							// Use default pickup address if seller shop address not available
							deliveryAddress = {
								street: 'Pickup Location',
								city: 'Store Location',
								state: '',
								zipCode: '',
								country: 'India'
							};
						}
					} catch (e) {
						console.warn('[CART] Failed to load seller shop address, using default pickup location', e);
						// Use default pickup address if loading fails
						deliveryAddress = {
							street: 'Pickup Location',
							city: 'Store Location',
							state: '',
							zipCode: '',
							country: 'India'
						};
					}
				} else {
					// No wholesaler ID, use default pickup address
					deliveryAddress = {
						street: 'Pickup Location',
						city: 'Store Location',
						state: '',
						zipCode: '',
						country: 'India'
					};
				}
			}
			
			// Save address to savedAddresses array for future use (only for home delivery)
			if (deliveryType === 'home' && deliveryAddress) {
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
					console.error('[CART] Failed to save address to user profile', error);
					// Don't fail checkout if address save fails
				}
			}
		}
		
		// Create separate orders for each seller
		const createdOrders = [];
		
		for (const [sellerId, sellerLines] of linesBySeller.entries()) {
			// Calculate prices with bulk discounts for this seller's items
			const orderLines = await Promise.all(sellerLines.map(async ({ itemId, qty, item }) => {
				let unitPrice = item.discountPrice || item.price;
				if (item.bulkDiscounts && item.bulkDiscounts.length > 0) {
					unitPrice = calculatePrice(item, qty);
				}
				return { itemId, qty, unitPrice, sellerId: item.ownerId };
			}));
			
			// Decrement stock for this seller's items
			for (const { itemId, qty, item } of sellerLines) {
				await database.items.update(itemId, { stockQty: item.stockQty - qty });
			}
			
			// Calculate order total
			const orderTotal = orderLines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
			
			// For pickup orders, get seller's shop address
			let orderDeliveryAddress = deliveryAddress;
			if (deliveryType === 'pickup') {
				try {
					const sellerInfo = await database.users.findById(sellerId);
					if (sellerInfo?.shopAddress) {
						orderDeliveryAddress = sellerInfo.shopAddress;
					}
				} catch (e) {
					console.warn(`[CART] Failed to load seller shop address for ${sellerId}`, e);
				}
			}
			
			// Handle online payment if selected (for each order separately)
			let paymentStatus = 'pending';
			let transactionId: string | undefined;
			
			if (paymentMethod === 'online') {
				try {
					const { paymentGateway } = await import('../services/paymentGateway.js');
					const userInfo = await database.users.findById(user.uid);
					const paymentResponse = await paymentGateway.initiatePayment({
						amount: orderTotal,
						currency: 'INR',
						orderId: `temp_${sellerId}_${Date.now()}`,
						userId: user.uid,
						description: `Order from seller ${sellerId} - ${orderLines.length} item(s)`,
						customerEmail: userInfo?.email,
						customerPhone: userInfo?.phone,
					});
					
					if (!paymentResponse.success) {
						// If payment fails for one order, continue with others but mark this one as failed
						console.error(`[CART] Payment initiation failed for seller ${sellerId}`, paymentResponse.message);
						paymentStatus = 'pending';
					} else {
						transactionId = paymentResponse.transactionId;
						if (paymentResponse.status === 'paid') {
							paymentStatus = 'paid';
						}
					}
				} catch (error: any) {
					console.error(`[CART] Payment gateway error for seller ${sellerId}:`, error);
					const fallbackMode = process.env.PAYMENT_GATEWAY_FALLBACK === 'true';
					if (fallbackMode) {
						paymentStatus = 'pending';
						transactionId = `txn_fallback_${sellerId}_${Date.now()}`;
					}
				}
			}
			
			// Create order for this seller
			const order = await database.orders.create({ 
				userId: user.uid, 
				status: 'placed', 
				createdAt: new Date().toISOString(), 
				lines: orderLines, 
				payment: { 
					method: paymentMethod as 'cod' | 'online', 
					status: paymentStatus as 'pending' | 'paid',
					transactionId,
				},
				deliveryType: deliveryType,
				history: [{
					status: 'placed',
					timestamp: new Date().toISOString(),
					note: `Order placed from cart (seller: ${sellerId})`,
					updatedBy: user.uid,
				}],
				delivery: orderDeliveryAddress ? { address: orderDeliveryAddress, isPickup: deliveryType === 'pickup' } : undefined,
				scheduledDate: req.body?.scheduledDate ? new Date(req.body.scheduledDate).toISOString() : undefined,
				reminderSent: false,
			});
			
			createdOrders.push(order);
		}
		
		// Clear cart after all orders are created
		await database.carts.set(user.uid, { lines: [] });
		
		// Send notification for all orders
		try {
			const { notificationService } = await import('../services/notificationService.js');
			const userInfo = await database.users.findById(user.uid);
			if (userInfo?.email) {
				const orderIds = createdOrders.map(o => `#${o.id}`).join(', ');
				const totalAmount = createdOrders.reduce((sum, o) => {
					const orderTotal = o.lines.reduce((s: number, l: any) => s + (l.qty * l.unitPrice), 0);
					return sum + orderTotal;
				}, 0);
				await notificationService.send('email', userInfo.email,
					`${createdOrders.length} Order(s) Placed`,
					`Your ${createdOrders.length} order(s) (${orderIds}) have been placed successfully. Total: ₹${totalAmount.toFixed(2)}. Payment: ${paymentMethod.toUpperCase()}`
				);
			}
		} catch (error) {
			console.error('[CART] Failed to send notification', error);
		}
		
		// Return array of orders (or single order if only one)
		if (createdOrders.length === 1) {
			res.status(201).json(createdOrders[0]);
		} else {
			res.status(201).json({ orders: createdOrders, count: createdOrders.length });
		}
	} catch (error) {
		console.error('[CART] Checkout failed', error);
		res.status(500).json({ error: 'Checkout failed' });
	}
});
