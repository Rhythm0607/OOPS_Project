import mongoose, { Schema, Document } from 'mongoose';

export interface IOrderLine {
	itemId: string;
	qty: number;
	unitPrice: number;
	sellerId?: string;
}

export interface IOrderHistory {
	status: string;
	timestamp: Date;
	note?: string;
	updatedBy?: string;
}

export interface IOrderDelivery {
	addressId?: string;
	address?: {
		street?: string;
		city?: string;
		state?: string;
		zipCode?: string;
		country?: string;
	};
	eta?: Date; // Estimated time of arrival
	trackingNumber?: string;
	carrier?: string;
	isPickup?: boolean; // Flag to indicate if this is a pickup order
}

export interface IOrderReplacementRequest {
	requestedAt: Date;
	requestedBy: string;
	reason: string;
	items: Array<{ lineIndex: number; qty: number }>;
	status: 'pending' | 'approved' | 'rejected' | 'dispatched' | 'completed';
	replacementOrderId?: string | null;
	note?: string;
	processedAt?: Date;
	processedBy?: string;
}

export interface IOrder extends Document {
	_id: string;
	userId: string; // customer/retailer who placed the order
	status: 'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
	lines: IOrderLine[];
	payment: {
		method: 'cod' | 'online';
		status: 'pending' | 'paid';
		transactionId?: string;
		paymentDate?: Date;
	};
	delivery?: IOrderDelivery;
	history?: IOrderHistory[];
	scheduledDate?: Date; // For offline orders - when customer wants to pick up/receive
	reminderSent?: boolean; // For calendar reminders
	replacementRequest?: IOrderReplacementRequest;
	isReplacement?: boolean;
	originalOrderId?: string;
	createdAt: Date;
	updatedAt: Date;
}

const OrderLineSchema = new Schema<IOrderLine>({
	itemId: { type: String, required: true },
	qty: { type: Number, required: true, min: 1 },
	unitPrice: { type: Number, required: true, min: 0 },
	sellerId: { type: String },
}, { _id: false });

const OrderHistorySchema = new Schema<IOrderHistory>({
	status: { type: String, required: true },
	timestamp: { type: Date, default: Date.now },
	note: String,
	updatedBy: String,
}, { _id: false });

const OrderDeliverySchema = new Schema<IOrderDelivery>({
	addressId: String,
	address: {
		street: String,
		city: String,
		state: String,
		zipCode: String,
		country: String,
	},
	eta: Date,
	trackingNumber: String,
	carrier: String,
	isPickup: { type: Boolean, default: false },
}, { _id: false });

const OrderReplacementRequestSchema = new Schema<IOrderReplacementRequest>({
	requestedAt: { type: Date, default: Date.now },
	requestedBy: String,
	reason: String,
	items: [{
		lineIndex: Number,
		qty: Number,
	}],
	status: { type: String, enum: ['pending', 'approved', 'rejected', 'dispatched', 'completed'], default: 'pending' },
	replacementOrderId: String,
	note: String,
	processedAt: Date,
	processedBy: String,
}, { _id: false });

const OrderSchema = new Schema<IOrder>(
	{
		userId: { type: String, required: true, index: true },
		status: {
			type: String,
			enum: ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'],
			default: 'placed',
			index: true,
		},
		lines: [OrderLineSchema],
		payment: {
			method: { type: String, enum: ['cod', 'online'], required: true },
			status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
			transactionId: String,
			paymentDate: Date,
		},
		delivery: OrderDeliverySchema,
		history: [OrderHistorySchema],
		scheduledDate: Date, // For offline orders
		reminderSent: { type: Boolean, default: false },
		replacementRequest: OrderReplacementRequestSchema,
		isReplacement: { type: Boolean, default: false },
		originalOrderId: String,
	},
	{
		timestamps: true,
	}
);

// Create indexes
OrderSchema.index({ userId: 1, status: 1 });
OrderSchema.index({ 'lines.sellerId': 1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);

