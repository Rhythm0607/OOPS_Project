import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/oops_platform';

export async function connectDatabase() {
	try {
		await mongoose.connect(MONGODB_URI);
		console.log('✅ Connected to MongoDB');
	} catch (error) {
		console.error('❌ MongoDB connection error:', error);
		throw error;
	}
}

export async function disconnectDatabase() {
	try {
		await mongoose.disconnect();
		console.log('✅ Disconnected from MongoDB');
	} catch (error) {
		console.error('❌ MongoDB disconnection error:', error);
		throw error;
	}
}

