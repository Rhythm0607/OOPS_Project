## Overview
A multi-tenant commerce platform connecting Customers, Retailers, and Wholesalers for discovery, ordering, payments, and fulfillment. Web is the primary client; Android app can be delivered via React Native with shared API.

### Roles
- Customers: browse/search/filter, cart, orders, payments, feedback
- Retailers: manage inventory, pricing, view customer history, order from wholesalers, handle payments/queries
- Wholesalers: manage bulk inventory/pricing for retailers, track retailer transactions, update stock post-orders

## High-Level Architecture
- Client(s):
  - Web: React (Next.js or Vite) consuming REST APIs
  - Android: React Native consuming the same APIs (future)
- Backend API: Node.js + TypeScript + Express
  - AuthN/AuthZ: JWT-based sessions; role-based access control (RBAC)
  - OTP provider: pluggable interface (SMS/e-mail)
  - Social login: Google/Facebook OAuth (future)
  - Location: Google Maps/Places API integration (geocoding, distance)
- Database: MongoDB
  - Collections: users, items, inventories, carts, orders, feedback, sessions, otp_codes
  - Secondary indexes for search (text), price, stock, geo (2dsphere)
- Messaging/Realtime (later): WebSockets for live order status updates

## Data Model (MongoDB)
- users: { _id, role: 'customer'|'retailer'|'wholesaler', name, email, phone, hashedPassword?, oauthProvider?, addresses[], location{coordinates}, createdAt }
- items: { _id, ownerId (retailer|wholesaler), title, description, category, images[], price, isWholesale, createdAt }
- inventories: { _id, ownerId, itemId, stockQty, availableOn, regionTags[], proxyOfWholesalerId? }
- carts: { _id, userId, lines:[{ itemId, qty, priceSnapshot }], updatedAt }
- orders: { _id, createdByUserId, retailerId?, wholesalerId?, lines:[{ itemId, qty, unitPrice }], status:'placed'|'confirmed'|'shipped'|'delivered'|'cancelled', payment:{ method, status }, delivery:{ addressId?, eta, tracking }, history[], createdAt }
- feedback: { _id, userId, itemId, rating, comment, createdAt }
- otp_codes: { _id, userId? phone?, codeHash, channel:'sms'|'email', expiresAt, consumedAt }

## Core Modules
1) Registration & Sign-In
- Multi-role sign-up with OTP; optional social OAuth
- JWT issuance on successful verification; refresh tokens

2) Dashboards
- Customer: categories, personalized list; item detail (price, stock, availability)
- Retailer: inventory CRUD; proxy items (from wholesaler); customer history
- Wholesaler: inventory & pricing; retailer purchase history

3) Search & Navigation
- Smart filters: by cost, quantity, stock availability
- Location-based listings using geo queries and distance filters

4) Orders & Payments
- Online: integrate payment gateway (stub now)
- Offline: calendar reminders (stub now)
- Real-time status, notifications; automatic stock decrement on success

5) Feedback & Notifications
- Product-specific feedback rendered on item page
- Order updates via e-mail/SMS; delivery confirmation

## API Surface (v1, illustrative)
- POST /auth/register, POST /auth/login, POST /auth/otp/verify
- GET /items, GET /items/:id, POST /items (retailer/wholesaler), PATCH /items/:id
- GET /search?query=&minPrice=&maxPrice=&inStock=&near=lat,lng&radius=
- GET /shops/nearby?lat=&lng=&radius=
- GET /cart, POST /cart/lines, PATCH /cart/lines/:id, DELETE /cart/lines/:id
- POST /orders, GET /orders/:id, GET /orders, PATCH /orders/:id/status
- POST /feedback, GET /items/:id/feedback

## Security & RBAC
- JWT in Authorization header; short-lived access + refresh
- Role middleware enforces access to routes
- Input validation and rate-limiting for OTP endpoints

## Extensibility
- Service interfaces for OTP, notifications, and payments allow swapping providers
- Location abstraction for Google or other providers

## Deployment Notes
- .env configuration for DB URI, JWT secrets, OTP/SMTP, Google API keys
- Containerization later; CI for lint/test/build

## MVP Scope (Phase 1)
- Email/phone OTP sign-up, role choose
- Basic item listing and search with filters
- Retailer inventory CRUD; wholesaler proxy visibility
- Cart + order placement (cash on delivery or offline)
- Order tracking statuses; basic notifications (e-mail console)
- Feedback posting and display
