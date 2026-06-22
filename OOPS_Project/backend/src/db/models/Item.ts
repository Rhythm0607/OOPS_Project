import mongoose, { Schema, Document } from 'mongoose';

export interface IBulkDiscountTier {
	minQty: number;
	pricePerUnit: number;
}

export interface IItem extends Document {
	_id: string;
	ownerId: string; // wholesaler/retailer ID
	title: string;
	description?: string;
	category: string;
	images?: string[];
	price: number; // base price per unit
	discountPrice?: number; // optional discount price for retailers
	moq: number; // minimum order quantity
	bulkDiscounts?: IBulkDiscountTier[];
	stockQty: number;
	isWholesale?: boolean;
	createdAt: Date;
	updatedAt: Date;
}

const BulkDiscountTierSchema = new Schema<IBulkDiscountTier>({
	minQty: { type: Number, required: true },
	pricePerUnit: { type: Number, required: true },
}, { _id: false });

const ItemSchema = new Schema<IItem>(
	{
		ownerId: { type: String, required: true, index: true },
		title: { type: String, required: true },
		description: { type: String },
		category: { type: String, required: true, index: true },
		images: [{ type: String }],
		price: { type: Number, required: true, min: 0 },
		discountPrice: { type: Number, min: 0 },
		moq: { type: Number, required: true, min: 1, default: 1 },
		bulkDiscounts: [BulkDiscountTierSchema],
		stockQty: { type: Number, required: true, min: 0, default: 0 },
		isWholesale: { type: Boolean, default: false, index: true },
	},
	{
		timestamps: true,
	}
);

// Create indexes
ItemSchema.index({ ownerId: 1, isWholesale: 1 });
ItemSchema.index({ category: 1, isWholesale: 1 });

export const Item = mongoose.model<IItem>('Item', ItemSchema);

