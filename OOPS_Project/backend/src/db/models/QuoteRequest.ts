import mongoose, { Schema, Document } from 'mongoose';

export interface IQuoteRequest extends Document {
	_id: string;
	retailerId: string;
	wholesalerId: string;
	itemId: string;
	requestedQty: number;
	requestedPrice?: number;
	message?: string;
	status: 'pending' | 'accepted' | 'rejected' | 'countered';
	counterPrice?: number;
	counterQty?: number;
	createdAt: Date;
	updatedAt: Date;
}

const QuoteRequestSchema = new Schema<IQuoteRequest>(
	{
		retailerId: { type: String, required: true, index: true },
		wholesalerId: { type: String, required: true, index: true },
		itemId: { type: String, required: true, index: true },
		requestedQty: { type: Number, required: true, min: 1 },
		requestedPrice: { type: Number, min: 0 },
		message: { type: String },
		status: {
			type: String,
			enum: ['pending', 'accepted', 'rejected', 'countered'],
			default: 'pending',
			index: true,
		},
		counterPrice: { type: Number, min: 0 },
		counterQty: { type: Number, min: 1 },
	},
	{
		timestamps: true,
	}
);

// Create indexes
QuoteRequestSchema.index({ retailerId: 1, status: 1 });
QuoteRequestSchema.index({ wholesalerId: 1, status: 1 });

export const QuoteRequest = mongoose.model<IQuoteRequest>('QuoteRequest', QuoteRequestSchema);

