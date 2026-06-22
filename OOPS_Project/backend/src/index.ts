import { createApp } from './app.js';
import { connectDatabase } from './db/connection.js';

const port = process.env.PORT ? Number(process.env.PORT) : 4000;

async function start() {
	try {
		// Connect to MongoDB
		await connectDatabase();

		// Create and start the Express app
		const app = createApp();

		app.listen(port, () => {
			console.log(`✅ API listening on http://localhost:${port}`);
		});
	} catch (error) {
		console.error('❌ Failed to start server:', error);
		process.exit(1);
	}
}

start().catch((e) => {
	console.error(e);
	process.exit(1);
});
