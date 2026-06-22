import mongoose, { Schema, Document } from 'mongoose';

export interface IFeedback extends Document {
	_id: string;
	userId: string; // Customer who left the feedback
	itemId: string; // Product being reviewed
	orderId?: string; // Optional: link to the order
	rating: number; // 1-5 stars
	comment?: string; // Review text
	createdAt: Date;
	updatedAt: Date;
}

const FeedbackSchema = new Schema<IFeedback>(
	{
		userId: { type: String, required: true, index: true },
		itemId: { type: String, required: true, index: true },
		orderId: { type: String, index: true },
		rating: { type: Number, required: true, min: 1, max: 5, index: true },
		comment: { type: String, maxlength: 1000 },
	},
	{
		timestamps: true,
	}
);

// Create indexes for efficient queries
FeedbackSchema.index({ itemId: 1, createdAt: -1 }); // Get feedback for an item, newest first
FeedbackSchema.index({ userId: 1, itemId: 1 }); // Check if user already reviewed an item
FeedbackSchema.index({ orderId: 1 }); // Get feedback by order

export const Feedback = mongoose.model<IFeedback>('Feedback', FeedbackSchema);

