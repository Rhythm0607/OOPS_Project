import mongoose, { Schema, Document } from 'mongoose';

export interface ICartLine {
	itemId: string;
	qty: number;
}

export interface ICart extends Document {
	_id: string;
	userId: string;
	lines: ICartLine[];
	updatedAt: Date;
}

const CartLineSchema = new Schema<ICartLine>({
	itemId: { type: String, required: true },
	qty: { type: Number, required: true, min: 1 },
}, { _id: false });

const CartSchema = new Schema<ICart>(
	{
		userId: { type: String, required: true, unique: true, index: true },
		lines: [CartLineSchema],
	},
	{
		timestamps: { createdAt: false, updatedAt: true },
	}
);

export const Cart = mongoose.model<ICart>('Cart', CartSchema);

