import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { router as rootRouter } from './routes/index.js';
import swaggerUi from 'swagger-ui-express';
import { openapiSpec } from './docs/openapi.js';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
	const app = express();

	// Respect X-Forwarded-* headers when deployed behind a proxy/load balancer
	app.set('trust proxy', true);

	app.use(cors());
	app.use(express.json({ limit: '1mb' }));

	app.get('/health', (_req, res) => {
		res.json({ ok: true, service: 'oops-backend', env: process.env.NODE_ENV || 'development' });
	});

	// API docs
	app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec as any));

	// Static admin UI
	app.use(express.static(path.join(__dirname, '../public')));
	
	// Serve uploaded images
	app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

	// Explicit routes for admin pages
	app.get('/admin', (_req, res) => {
		res.sendFile(path.join(__dirname, '../public/admin/index.html'));
	});

	app.get('/admin/', (_req, res) => {
		res.sendFile(path.join(__dirname, '../public/admin/index.html'));
	});

	app.use('/api', rootRouter);

	// 404
	app.use((_req, res) => {
		res.status(404).json({ error: 'Not Found' });
	});

	return app;
}
