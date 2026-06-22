export type BulkDiscountTier = { minQty: number; pricePerUnit: number };
export type MemoryItem = { 
	id: string; 
	ownerId: string; // wholesaler ID
	title: string; 
	description?: string; 
	category: string; 
	price: number; 
	discountPrice?: number; 
	moq: number; // minimum order quantity
	bulkDiscounts?: BulkDiscountTier[];
	stockQty: number; 
	isWholesale?: boolean; 
	images?: string[]; // Array of image URLs
};
export type MemoryOrderHistory = { status: string; timestamp: string; note?: string; updatedBy?: string };
export type MemoryOrderDelivery = { addressId?: string; address?: { street?: string; city?: string; state?: string; zipCode?: string; country?: string }; eta?: string; trackingNumber?: string; carrier?: string };
export type MemoryOrder = { 
	id: string; 
	userId: string; 
	wholesalerId?: string; 
	status: string; 
	createdAt: string; 
	lines: Array<{ itemId: string; qty: number; unitPrice: number; sellerId?: string }>; 
	payment: { method: 'cod'|'online'; status: 'pending'|'paid'; transactionId?: string; paymentDate?: string }; 
	delivery?: MemoryOrderDelivery;
	history?: MemoryOrderHistory[];
	scheduledDate?: string;
	reminderSent?: boolean;
	replacementRequest?: {
		requestedAt: string;
		requestedBy: string;
		reason: string;
		items: Array<{ lineIndex: number; qty: number }>;
		status: 'pending' | 'approved' | 'rejected' | 'dispatched' | 'completed';
		replacementOrderId?: string | null;
		note?: string;
		processedAt?: string;
		processedBy?: string;
	};
	isReplacement?: boolean;
	originalOrderId?: string;
};
export type MemoryCartLine = { itemId: string; qty: number };
export type MemoryUser = {
	id: string;
	name: string;
	phone?: string;
	email?: string;
	role: 'customer'|'retailer'|'wholesaler';
	passwordHash?: string;
	passwordSalt?: string;
	googleId?: string;
	address?: {
		street?: string;
		city?: string;
		state?: string;
		zipCode?: string;
		country?: string;
	};
	savedAddresses?: Array<{
		id: string;
		street: string;
		city: string;
		state: string;
		zipCode: string;
		country?: string;
		label?: string;
	}>;
	shopAddress?: {
		street: string;
		city: string;
		state: string;
		zipCode: string;
		country?: string;
	};
	location?: {
		coordinates: {
			lat: number;
			lng: number;
		};
	};
};
export type MemoryQuoteRequest = {
	id: string;
	retailerId: string;
	wholesalerId: string;
	itemId: string;
	requestedQty: number;
	requestedPrice?: number;
	message?: string;
	status: 'pending' | 'accepted' | 'rejected' | 'countered';
	counterPrice?: number;
	counterQty?: number;
	createdAt: string;
	updatedAt: string;
};
export type MemoryContactMessage = {
	id: string;
	fromUserId: string;
	toUserId: string;
	orderId?: string;
	subject: string;
	message: string;
	read: boolean;
	createdAt: string;
};
export type MemoryFeedback = {
	id: string;
	userId: string;
	itemId: string;
	orderId?: string;
	rating: number;
	comment?: string;
	createdAt: string;
};

export const memory = {
	items: [] as MemoryItem[],
	orders: [] as MemoryOrder[],
	carts: new Map<string, { lines: MemoryCartLine[] }>(), // keyed by userId
	users: [] as MemoryUser[],
	quoteRequests: [] as MemoryQuoteRequest[],
	contactMessages: [] as MemoryContactMessage[],
	pendingRegistrations: {} as Record<string, { role: MemoryUser['role']; name: string; phone?: string; email?: string; password?: string }>,
};
