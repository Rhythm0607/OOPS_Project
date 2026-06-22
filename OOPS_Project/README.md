# OOPS Platform (Customers, Retailers, Wholesalers)

## Getting Started (Backend)
1. Ensure MongoDB is running locally
2. Copy `docs/env.example.txt` values into your shell or a local `.env`
3. Install deps and run:

```bash
cd backend
npm install
npm run dev
```

- Health check: `GET http://localhost:4000/health`
- API base: `http://localhost:4000/api`
- API Docs (Swagger UI): `http://localhost:4000/docs`
- Backend Admin UI: `http://localhost:4000/admin.html` (or `http://localhost:4000/admin.html` under static public)

## Getting Started (Frontend)
```bash
cd frontend
npm install
npm run dev
```

- Open `http://localhost:5173`
- API requests to `/api` are proxied to `http://localhost:4000`

## Endpoints (MVP)
- POST `/api/auth/register` → sends OTP (sms/email)
- POST `/api/auth/otp/verify` → returns JWT
- GET `/api/items` → list items
- POST `/api/items` → create item (retailer/wholesaler)
- GET `/api/items/:id` → item details
- POST `/api/orders` → create order
- GET `/api/orders/:id` → order details
- PATCH `/api/orders/:id/status` → update order status

## Structure
- `backend/` Node.js + TypeScript + Express
- `frontend/` Vite + React + TypeScript + React Router
- `docs/` architecture, environment examples

## Next Steps
- Connect items/orders to MongoDB collections
- Add role-based guards and user accounts
- Implement location-based search and shop distance filters
- Wire real OTP/email providers and Google Maps API
- Add payment flow scaffolding (COD now, online later)
