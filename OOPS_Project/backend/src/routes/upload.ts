import { Router } from 'express';
import type { Request } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth, requireRole } from '../middleware/auth.js';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const router = Router();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
	fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer storage
const storage = multer.diskStorage({
	destination: (_req, _file, cb) => {
		cb(null, uploadsDir);
	},
	filename: (_req, file, cb) => {
		// Generate unique filename: timestamp-random-originalname
		const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
		const ext = path.extname(file.originalname);
		const name = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9]/g, '-');
		cb(null, `${name}-${uniqueSuffix}${ext}`);
	}
});

// File filter: only allow images
const fileFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
	if (file.mimetype.startsWith('image/')) {
		cb(null, true);
	} else {
		cb(new Error('Only image files are allowed'));
	}
};

const upload = multer({
	storage,
	fileFilter,
	limits: {
		fileSize: 5 * 1024 * 1024 // 5MB limit
	}
});

const publicBaseUrl = process.env.PUBLIC_BASE_URL?.replace(/\/$/, '');

function buildAssetUrl(req: Request, relativePath: string) {
	const normalizedPath = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
	if (publicBaseUrl) {
		return `${publicBaseUrl}${normalizedPath}`;
	}
	const host = req.get('host');
	if (!host) return normalizedPath;
	return `${req.protocol}://${host}${normalizedPath}`;
}

// Upload single image
router.post('/image', requireAuth, requireRole(['retailer', 'wholesaler']), upload.single('image'), (req, res) => {
	try {
		if (!req.file) {
			return res.status(400).json({ error: 'No image file provided' });
		}

		const relativePath = `/uploads/${req.file.filename}`;
		const imageUrl = buildAssetUrl(req, relativePath);
		res.json({ url: imageUrl, path: relativePath });
	} catch (error: any) {
		console.error('[UPLOAD] Failed to upload image:', error);
		res.status(500).json({ error: 'Failed to upload image' });
	}
});

// Upload multiple images
router.post('/images', requireAuth, requireRole(['retailer', 'wholesaler']), upload.array('images', 10), (req, res) => {
	try {
		if (!req.files || (Array.isArray(req.files) && req.files.length === 0)) {
			return res.status(400).json({ error: 'No image files provided' });
		}

		const files = Array.isArray(req.files) ? req.files : [req.files];
		const urls = files.map(file => {
			const relativePath = `/uploads/${file.filename}`;
			return buildAssetUrl(req, relativePath);
		});
		res.json({ urls });
	} catch (error: any) {
		console.error('[UPLOAD] Failed to upload images:', error);
		res.status(500).json({ error: 'Failed to upload images' });
	}
});

