/**
 * Database service layer to replace memory store
 * This provides the same interface as memory.ts but uses MongoDB
 */
import { User, Item, Order, Cart, QuoteRequest, ContactMessage } from '../db/models/index.js';
import { Feedback } from '../db/models/Feedback.js';
import type { IUser, IItem, IOrder, ICart, IQuoteRequest, IContactMessage } from '../db/models/index.js';
import type { IFeedback } from '../db/models/Feedback.js';
import type { MemoryUser, MemoryItem, MemoryOrder, MemoryCartLine, MemoryQuoteRequest, MemoryContactMessage, MemoryFeedback } from './memory.js';

// Helper to convert MongoDB _id to string id
function toId(doc: { _id: any }): string {
	return doc._id.toString();
}

// Helper to convert MongoDB document to memory format
function userToMemory(user: IUser): MemoryUser {
	return {
		id: toId(user),
		name: user.name,
		phone: user.phone,
		email: user.email,
		role: user.role,
		passwordHash: user.passwordHash,
		passwordSalt: user.passwordSalt,
		googleId: user.googleId,
		address: user.address,
		savedAddresses: user.savedAddresses || [],
		shopAddress: user.shopAddress,
		location: user.location && user.location.coordinates && Array.isArray(user.location.coordinates) && user.location.coordinates.length === 2
			? {
					coordinates: {
						// Convert GeoJSON [lng, lat] to { lat, lng }
						lng: user.location.coordinates[0], // longitude is first in GeoJSON
						lat: user.location.coordinates[1], // latitude is second in GeoJSON
					},
			  }
			: undefined,
	};
}

function itemToMemory(item: IItem): MemoryItem {
	return {
		id: toId(item),
		ownerId: item.ownerId,
		title: item.title,
		description: item.description,
		category: item.category,
		price: item.price,
		discountPrice: item.discountPrice,
		moq: item.moq,
		bulkDiscounts: item.bulkDiscounts,
		stockQty: item.stockQty,
		isWholesale: item.isWholesale,
		images: item.images,
	};
}

function orderToMemory(order: IOrder): MemoryOrder {
	return {
		id: toId(order),
		userId: order.userId,
		status: order.status,
		createdAt: order.createdAt.toISOString(),
		lines: order.lines.map(line => ({
			itemId: line.itemId,
			qty: line.qty,
			unitPrice: line.unitPrice,
			sellerId: line.sellerId,
		})),
		payment: {
			method: order.payment.method,
			status: order.payment.status,
			transactionId: order.payment.transactionId,
			paymentDate: order.payment.paymentDate?.toISOString(),
		},
		delivery: order.delivery ? {
			addressId: order.delivery.addressId,
			address: order.delivery.address,
			eta: order.delivery.eta?.toISOString(),
			trackingNumber: order.delivery.trackingNumber,
			carrier: order.delivery.carrier,
			isPickup: (order.delivery as any).isPickup || false,
		} : undefined,
		history: order.history?.map(h => ({
			status: h.status,
			timestamp: h.timestamp.toISOString(),
			note: h.note,
			updatedBy: h.updatedBy,
		})),
		scheduledDate: order.scheduledDate?.toISOString(),
		reminderSent: order.reminderSent,
		replacementRequest: (order as any).replacementRequest ? {
			requestedAt: (order as any).replacementRequest.requestedAt,
			requestedBy: (order as any).replacementRequest.requestedBy,
			reason: (order as any).replacementRequest.reason,
			items: (order as any).replacementRequest.items,
			status: (order as any).replacementRequest.status,
			replacementOrderId: (order as any).replacementRequest.replacementOrderId,
			note: (order as any).replacementRequest.note,
			processedAt: (order as any).replacementRequest.processedAt,
			processedBy: (order as any).replacementRequest.processedBy,
		} : undefined,
		isReplacement: (order as any).isReplacement,
		originalOrderId: (order as any).originalOrderId,
	};
}

function cartToMemory(cart: ICart): { lines: MemoryCartLine[] } {
	return {
		lines: cart.lines.map(line => ({
			itemId: line.itemId,
			qty: line.qty,
		})),
	};
}

function quoteRequestToMemory(quote: IQuoteRequest): MemoryQuoteRequest {
	return {
		id: toId(quote),
		retailerId: quote.retailerId,
		wholesalerId: quote.wholesalerId,
		itemId: quote.itemId,
		requestedQty: quote.requestedQty,
		requestedPrice: quote.requestedPrice,
		message: quote.message,
		status: quote.status,
		counterPrice: quote.counterPrice,
		counterQty: quote.counterQty,
		createdAt: quote.createdAt.toISOString(),
		updatedAt: quote.updatedAt.toISOString(),
	};
}

function contactMessageToMemory(msg: IContactMessage): MemoryContactMessage {
	return {
		id: toId(msg),
		fromUserId: msg.fromUserId,
		toUserId: msg.toUserId,
		orderId: msg.orderId,
		subject: msg.subject,
		message: msg.message,
		read: msg.read,
		createdAt: msg.createdAt.toISOString(),
	};
}

function feedbackToMemory(feedback: IFeedback): MemoryFeedback {
	return {
		id: toId(feedback),
		userId: feedback.userId,
		itemId: feedback.itemId,
		orderId: feedback.orderId,
		rating: feedback.rating,
		comment: feedback.comment,
		createdAt: feedback.createdAt.toISOString(),
	};
}

/**
 * Database store - provides same interface as memory store
 */
export const database = {
	// Users
	users: {
		async find(filter: Partial<MemoryUser> = {}) {
			const users = await User.find(filter);
			return users.map(userToMemory);
		},
		async findOne(filter: Partial<MemoryUser>) {
			const user = await User.findOne(filter);
			return user ? userToMemory(user) : undefined;
		},
		async findById(id: string) {
			const user = await User.findById(id);
			return user ? userToMemory(user) : undefined;
		},
		async create(data: Omit<MemoryUser, 'id'>) {
			const user = new User(data);
			await user.save();
			return userToMemory(user);
		},
		async update(id: string, data: Partial<Omit<MemoryUser, 'id'>>) {
			const user = await User.findByIdAndUpdate(id, data, { new: true });
			return user ? userToMemory(user) : undefined;
		},
		async delete(id: string) {
			await User.findByIdAndDelete(id);
		},
	},

	// Items
	items: {
		async find(filter: Partial<MemoryItem> = {}) {
			const items = await Item.find(filter);
			return items.map(itemToMemory);
		},
		async findOne(filter: Partial<MemoryItem>) {
			const item = await Item.findOne(filter);
			return item ? itemToMemory(item) : undefined;
		},
		async findById(id: string) {
			const item = await Item.findById(id);
			return item ? itemToMemory(item) : undefined;
		},
		async create(data: Omit<MemoryItem, 'id'>) {
			const item = new Item(data);
			await item.save();
			return itemToMemory(item);
		},
		async update(id: string, data: Partial<Omit<MemoryItem, 'id'>>) {
			const item = await Item.findByIdAndUpdate(id, data, { new: true });
			return item ? itemToMemory(item) : undefined;
		},
		async delete(id: string) {
			await Item.findByIdAndDelete(id);
		},
	},

	// Orders
	orders: {
		async find(filter: Partial<MemoryOrder> = {}) {
			const orders = await Order.find(filter);
			return orders.map(orderToMemory);
		},
		async findOne(filter: Partial<MemoryOrder>) {
			const order = await Order.findOne(filter);
			return order ? orderToMemory(order) : undefined;
		},
		async findById(id: string) {
			const order = await Order.findById(id);
			return order ? orderToMemory(order) : undefined;
		},
		async create(data: Omit<MemoryOrder, 'id'>) {
			const order = new Order(data);
			await order.save();
			return orderToMemory(order);
		},
		async update(id: string, data: Partial<Omit<MemoryOrder, 'id'>>) {
			const order = await Order.findByIdAndUpdate(id, data, { new: true });
			return order ? orderToMemory(order) : undefined;
		},
		async delete(id: string) {
			await Order.findByIdAndDelete(id);
		},
	},

	// Carts
	carts: {
		async get(userId: string) {
			const cart = await Cart.findOne({ userId });
			return cart ? cartToMemory(cart) : { lines: [] };
		},
		async set(userId: string, data: { lines: MemoryCartLine[] }) {
			const cart = await Cart.findOneAndUpdate(
				{ userId },
				{ userId, lines: data.lines },
				{ upsert: true, new: true }
			);
			return cartToMemory(cart);
		},
		async delete(userId: string) {
			await Cart.findOneAndDelete({ userId });
		},
	},

	// Quote Requests
	quoteRequests: {
		async find(filter: Partial<MemoryQuoteRequest> = {}) {
			const quotes = await QuoteRequest.find(filter);
			return quotes.map(quoteRequestToMemory);
		},
		async findOne(filter: Partial<MemoryQuoteRequest>) {
			const quote = await QuoteRequest.findOne(filter);
			return quote ? quoteRequestToMemory(quote) : undefined;
		},
		async findById(id: string) {
			const quote = await QuoteRequest.findById(id);
			return quote ? quoteRequestToMemory(quote) : undefined;
		},
		async create(data: Omit<MemoryQuoteRequest, 'id' | 'createdAt' | 'updatedAt'>) {
			const quote = new QuoteRequest(data);
			await quote.save();
			return quoteRequestToMemory(quote);
		},
		async update(id: string, data: Partial<Omit<MemoryQuoteRequest, 'id' | 'createdAt' | 'updatedAt'>>) {
			const quote = await QuoteRequest.findByIdAndUpdate(id, data, { new: true });
			return quote ? quoteRequestToMemory(quote) : undefined;
		},
		async delete(id: string) {
			await QuoteRequest.findByIdAndDelete(id);
		},
	},

	// Contact Messages
	contactMessages: {
		async find(filter: Partial<MemoryContactMessage> = {}) {
			const messages = await ContactMessage.find(filter);
			return messages.map(contactMessageToMemory);
		},
		async findOne(filter: Partial<MemoryContactMessage>) {
			const msg = await ContactMessage.findOne(filter);
			return msg ? contactMessageToMemory(msg) : undefined;
		},
		async findById(id: string) {
			const msg = await ContactMessage.findById(id);
			return msg ? contactMessageToMemory(msg) : undefined;
		},
		async create(data: Omit<MemoryContactMessage, 'id' | 'createdAt'>) {
			const msg = new ContactMessage(data);
			await msg.save();
			return contactMessageToMemory(msg);
		},
		async update(id: string, data: Partial<Omit<MemoryContactMessage, 'id' | 'createdAt'>>) {
			const msg = await ContactMessage.findByIdAndUpdate(id, data, { new: true });
			return msg ? contactMessageToMemory(msg) : undefined;
		},
		async delete(id: string) {
			await ContactMessage.findByIdAndDelete(id);
		},
	},

	// Feedback
	feedback: {
		async find(filter: Partial<MemoryFeedback> = {}) {
			const feedbacks = await Feedback.find(filter);
			return feedbacks.map(feedbackToMemory);
		},
		async findOne(filter: Partial<MemoryFeedback>) {
			const feedback = await Feedback.findOne(filter);
			return feedback ? feedbackToMemory(feedback) : undefined;
		},
		async findById(id: string) {
			const feedback = await Feedback.findById(id);
			return feedback ? feedbackToMemory(feedback) : undefined;
		},
		async create(data: Omit<MemoryFeedback, 'id' | 'createdAt'>) {
			const feedback = new Feedback(data);
			await feedback.save();
			return feedbackToMemory(feedback);
		},
		async update(id: string, data: Partial<Omit<MemoryFeedback, 'id' | 'createdAt'>>) {
			const feedback = await Feedback.findByIdAndUpdate(id, data, { new: true });
			return feedback ? feedbackToMemory(feedback) : undefined;
		},
		async delete(id: string) {
			await Feedback.findByIdAndDelete(id);
		},
	},

	// Pending registrations (still in-memory for OTP, can be moved to Redis later)
	pendingRegistrations: {} as Record<string, { role: MemoryUser['role']; name: string; phone?: string; email?: string; password?: string }>,
};

