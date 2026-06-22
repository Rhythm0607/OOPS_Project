import mongoose, { Schema, Document } from 'mongoose';

export interface IContactMessage extends Document {
	_id: string;
	fromUserId: string;
	toUserId: string;
	orderId?: string;
	subject: string;
	message: string;
	read: boolean;
	createdAt: Date;
	updatedAt: Date;
}

const ContactMessageSchema = new Schema<IContactMessage>(
	{
		fromUserId: { type: String, required: true, index: true },
		toUserId: { type: String, required: true, index: true },
		orderId: { type: String, index: true },
		subject: { type: String, required: true },
		message: { type: String, required: true },
		read: { type: Boolean, default: false, index: true },
	},
	{
		timestamps: true,
	}
);

// Create indexes
ContactMessageSchema.index({ toUserId: 1, read: 1 });
ContactMessageSchema.index({ fromUserId: 1 });

export const ContactMessage = mongoose.model<IContactMessage>('ContactMessage', ContactMessageSchema);

