export type UserRole = 'customer' | 'retailer' | 'wholesaler';

export interface User {
	_id: string;
	role: UserRole;
	name: string;
	email?: string;
	phone?: string;
	location?: {
		coordinates: {
			lat: number;
			lng: number;
		};
	};
	createdAt: string;
}

// Bulk discount tier: price per unit at specific quantity threshold
export interface BulkDiscountTier {
	minQty: number; // minimum quantity for this tier
	pricePerUnit: number; // price per unit at this tier
}

export interface Item {
	_id: string;
	ownerId: string; // wholesaler who owns this product
	title: string;
	description?: string;
	category: string;
	images?: string[];
	price: number; // base price per unit
	discountPrice?: number; // optional discount price for retailers (B2C use case)
	moq: number; // minimum order quantity (required for wholesale items)
	bulkDiscounts?: BulkDiscountTier[]; // tiered pricing for bulk orders
	stockQty: number;
	isWholesale?: boolean; // true if this is a wholesale product
	createdAt: string;
}

export interface Inventory {
	_id: string;
	ownerId: string; // retailer/wholesaler
	itemId: string;
	stockQty: number;
	availableOn?: string;
	regionTags?: string[];
	proxyOfWholesalerId?: string;
}

export interface OrderLine { itemId: string; qty: number; unitPrice: number }

export interface Order {
	_id: string;
	createdByUserId: string;
	retailerId?: string;
	wholesalerId?: string;
	lines: OrderLine[];
	status: 'placed'|'confirmed'|'shipped'|'delivered'|'cancelled';
	payment: { method: 'cod'|'online'; status: 'pending'|'paid' };
	createdAt: string;
}

export interface Feedback {
	_id: string;
	userId: string;
	itemId: string;
	rating: number;
	comment?: string;
	createdAt: string;
}

// Quote/Negotiation request from retailer to wholesaler
export interface QuoteRequest {
	_id: string;
	retailerId: string; // retailer requesting quote
	wholesalerId: string; // wholesaler being requested
	itemId: string;
	requestedQty: number;
	requestedPrice?: number; // optional: retailer's proposed price
	message?: string;
	status: 'pending' | 'accepted' | 'rejected' | 'countered';
	counterPrice?: number; // wholesaler's counter offer
	counterQty?: number;
	createdAt: string;
	updatedAt: string;
}

// Contact/message between retailer and wholesaler
export interface ContactMessage {
	_id: string;
	fromUserId: string;
	toUserId: string;
	orderId?: string; // optional: related to specific order
	subject: string;
	message: string;
	read: boolean;
	createdAt: string;
}
