# Migration Guide: Memory Store to Database

This guide shows how to migrate routes from the in-memory store to MongoDB.

## Quick Start

### Step 1: Set up MongoDB
1. Install MongoDB locally or use MongoDB Atlas (cloud)
2. Update `.env` with your MongoDB connection string:
   ```env
   MONGODB_URI=mongodb://localhost:27017/oops_platform
   ```

### Step 2: Start MongoDB
```bash
# Windows
mongod

# macOS/Linux
brew services start mongodb-community
# or
sudo systemctl start mongodb
```

### Step 3: Test Connection
```bash
cd backend
npm run dev
```

You should see: `✅ Connected to MongoDB`

## Migration Pattern

### Before (Memory Store):
```typescript
import { memory } from '../store/memory.js';

// Synchronous operations
const user = memory.users.find(u => u.id === userId);
const items = memory.items.filter(i => i.ownerId === ownerId);
memory.users.push(newUser);
```

### After (Database):
```typescript
import { database as memory } from '../store/database.js';

// Async operations
const user = await memory.users.findById(userId);
const items = await memory.items.find({ ownerId });
const newUser = await memory.users.create(userData);
```

## Example: Migrating a Route

### Example: Users Route

**Before:**
```typescript
router.get('/', (_req, res) => {
	const safe = memory.users.map(u => ({ 
		id: u.id, 
		name: u.name, 
		phone: u.phone, 
		email: u.email, 
		role: u.role 
	}));
	res.json({ users: safe });
});

router.post('/', (req, res) => {
	const parsed = createSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	const user = { 
		id: String(memory.users.length + 1), 
		...parsed.data 
	};
	memory.users.push(user);
	res.status(201).json(user);
});
```

**After:**
```typescript
router.get('/', async (_req, res) => {
	try {
		const users = await memory.users.find();
		const safe = users.map(u => ({ 
			id: u.id, 
			name: u.name, 
			phone: u.phone, 
			email: u.email, 
			role: u.role 
		}));
		res.json({ users: safe });
	} catch (error) {
		res.status(500).json({ error: 'Failed to fetch users' });
	}
});

router.post('/', async (req, res) => {
	const parsed = createSchema.safeParse(req.body);
	if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
	
	try {
		const user = await memory.users.create(parsed.data);
		res.status(201).json(user);
	} catch (error) {
		res.status(500).json({ error: 'Failed to create user' });
	}
});
```

## Key Changes

### 1. Import Change
```typescript
// Change from:
import { memory } from '../store/memory.js';

// To:
import { database as memory } from '../store/database.js';
```

### 2. Make Route Handlers Async
```typescript
// Before:
router.get('/', (req, res) => { ... });

// After:
router.get('/', async (req, res) => { ... });
```

### 3. Update Array Operations

**Finding:**
```typescript
// Before:
const user = memory.users.find(u => u.id === id);

// After:
const user = await memory.users.findById(id);
// or
const user = await memory.users.findOne({ id });
```

**Filtering:**
```typescript
// Before:
const items = memory.items.filter(i => i.ownerId === userId);

// After:
const items = await memory.items.find({ ownerId: userId });
```

**Finding with multiple conditions:**
```typescript
// Before:
const items = memory.items.filter(i => 
	i.ownerId === userId && i.isWholesale === true
);

// After:
const items = await memory.items.find({ 
	ownerId: userId, 
	isWholesale: true 
});
```

### 4. Update Create Operations

```typescript
// Before:
const item = { id: String(memory.items.length + 1), ...data };
memory.items.push(item);

// After:
const item = await memory.items.create(data);
```

### 5. Update Update Operations

```typescript
// Before:
const item = memory.items.find(i => i.id === id);
if (item) {
	Object.assign(item, updateData);
}

// After:
const item = await memory.items.update(id, updateData);
```

### 6. Update Delete Operations

```typescript
// Before:
const index = memory.items.findIndex(i => i.id === id);
if (index !== -1) {
	memory.items.splice(index, 1);
}

// After:
await memory.items.delete(id);
```

### 7. Update Cart Operations

```typescript
// Before:
const cart = memory.carts.get(userId) || { lines: [] };
cart.lines.push(newLine);
memory.carts.set(userId, cart);

// After:
const cart = await memory.carts.get(userId);
cart.lines.push(newLine);
await memory.carts.set(userId, cart);
```

## Route-by-Route Migration Checklist

- [ ] `src/routes/users.ts`
- [ ] `src/routes/items.ts`
- [ ] `src/routes/orders.ts`
- [ ] `src/routes/cart.ts`
- [ ] `src/routes/quotes.ts`
- [ ] `src/routes/contacts.ts`
- [ ] `src/routes/auth.ts`
- [ ] `src/middleware/auth.ts`

## Testing After Migration

1. **Test CRUD Operations:**
   - Create new records
   - Read/fetch records
   - Update existing records
   - Delete records

2. **Test Relationships:**
   - User → Items (ownerId)
   - User → Orders (userId)
   - Order → Items (lines.itemId)

3. **Test Filters:**
   - Filter by role
   - Filter by owner
   - Filter by status

4. **Test Edge Cases:**
   - Non-existent IDs
   - Duplicate emails/phones
   - Empty results

## Common Issues

### Issue: "Cannot read property of undefined"
**Solution:** Add null checks after async operations:
```typescript
const user = await memory.users.findById(id);
if (!user) return res.status(404).json({ error: 'User not found' });
```

### Issue: "MongoDB connection error"
**Solution:** 
- Ensure MongoDB is running
- Check connection string in `.env`
- Verify network/firewall settings

### Issue: "Duplicate key error"
**Solution:** 
- Check unique indexes in models
- Handle duplicate errors gracefully
- Use `findOneAndUpdate` with `upsert` for unique fields

## Performance Tips

1. **Use Indexes:** Already added to models for common queries
2. **Limit Results:** Use pagination for large datasets
3. **Select Fields:** Use projection to fetch only needed fields
4. **Batch Operations:** Use `insertMany` for bulk inserts

## Rollback Plan

If you need to rollback:
1. Change imports back to `memory` from `memory.ts`
2. Remove `async/await` from route handlers
3. Revert to synchronous operations

The memory store will still work, but data won't persist between server restarts.

