import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
	_id: string;
	name: string;
	email?: string;
	phone?: string;
	role: 'customer' | 'retailer' | 'wholesaler';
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
		label?: string; // Optional label like "Home", "Work", etc.
	}>;
	shopAddress?: {
		street: string;
		city: string;
		state: string;
		zipCode: string;
		country?: string;
	}; // Shop address for retailers/wholesalers (for pickup orders)
	location?: {
		type: 'Point';
		coordinates: [number, number]; // [longitude, latitude] - GeoJSON format
	};
	createdAt: Date;
	updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
	{
		name: { type: String, required: true },
		email: { type: String, sparse: true, unique: true },
		phone: { type: String, sparse: true, unique: true },
		role: { type: String, enum: ['customer', 'retailer', 'wholesaler'], required: true, default: 'customer' },
		passwordHash: { type: String },
		passwordSalt: { type: String },
		googleId: { type: String, sparse: true, unique: true },
		address: {
			street: String,
			city: String,
			state: String,
			zipCode: String,
			country: String,
		},
		savedAddresses: [{
			id: String,
			street: { type: String, required: true },
			city: { type: String, required: true },
			state: { type: String, required: true },
			zipCode: { type: String, required: true },
			country: String,
			label: String,
		}],
		shopAddress: {
			street: String,
			city: String,
			state: String,
			zipCode: String,
			country: String,
		},
		location: {
			type: {
				type: String,
				enum: ['Point'],
				required: false,
			},
			coordinates: {
				type: [Number],
				required: false,
			},
		},
	},
	{
		timestamps: true,
	}
);

// Create indexes for faster lookups
UserSchema.index({ email: 1 });
UserSchema.index({ phone: 1 });
UserSchema.index({ googleId: 1 });
UserSchema.index({ role: 1 });
// Geospatial index for location-based queries (GeoJSON format)
UserSchema.index({ location: '2dsphere' });

export const User = mongoose.model<IUser>('User', UserSchema);

