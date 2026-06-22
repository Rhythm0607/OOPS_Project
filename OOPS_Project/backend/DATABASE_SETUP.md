# Database Setup Guide

This guide will help you set up MongoDB for the OOPS Platform.

## Prerequisites

1. **MongoDB Installation**
   - Option 1: Install MongoDB locally
     - Download from: https://www.mongodb.com/try/download/community
     - Follow installation instructions for your OS
   - Option 2: Use MongoDB Atlas (Cloud - Recommended for production)
     - Sign up at: https://www.mongodb.com/cloud/atlas
     - Create a free cluster
     - Get your connection string

2. **Node.js and npm** (already installed)

## Step 1: Install MongoDB (if using local)

### Windows:
1. Download MongoDB Community Server from the official website
2. Run the installer
3. MongoDB will be installed to `C:\Program Files\MongoDB\Server\<version>\bin`
4. Add MongoDB to your PATH environment variable
5. Create data directory: `C:\data\db` (or configure a custom path)

### macOS:
```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

### Linux (Ubuntu/Debian):
```bash
sudo apt-get install -y mongodb
sudo systemctl start mongodb
sudo systemctl enable mongodb
```

## Step 2: Configure Environment Variables

Create or update `.env` file in the `backend` directory:

```env
# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/oops_platform

# For MongoDB Atlas (cloud), use:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/oops_platform?retryWrites=true&w=majority

# Server Port
PORT=4000

# JWT Secret (for authentication)
JWT_SECRET=your-secret-key-here
```

## Step 3: Start MongoDB

### Local MongoDB:
```bash
# Windows
mongod

# macOS/Linux
brew services start mongodb-community
# or
sudo systemctl start mongodb
```

### MongoDB Atlas:
- No local setup needed, just use the connection string from Atlas dashboard

## Step 4: Verify Installation

1. Start your backend server:
```bash
cd backend
npm run dev
```

2. You should see:
```
✅ Connected to MongoDB
✅ API listening on http://localhost:4000
```

## Step 5: Migration from Memory Store

The database service layer (`src/store/database.ts`) provides the same interface as the memory store, so routes can be gradually migrated.

### Current Status:
- ✅ Database models created
- ✅ Database service layer created
- ⏳ Routes need to be updated to use `database` instead of `memory`

### To Migrate Routes:

1. **Update imports** in route files:
   ```typescript
   // Change from:
   import { memory } from '../store/memory.js';
   
   // To:
   import { database as memory } from '../store/database.js';
   ```

2. **Update synchronous operations to async**:
   ```typescript
   // Before (synchronous):
   const user = memory.users.find(u => u.id === id);
   
   // After (async):
   const user = await memory.users.findById(id);
   ```

3. **Update array operations**:
   ```typescript
   // Before:
   const items = memory.items.filter(i => i.ownerId === userId);
   
   // After:
   const items = await memory.items.find({ ownerId: userId });
   ```

## Database Schema

### Collections:

1. **users** - User accounts with roles (customer, retailer, wholesaler)
   - Includes address information
   - Supports email/phone authentication
   - Google OAuth support

2. **items** - Products (both retail and wholesale)
   - Owner information
   - Pricing and bulk discounts
   - Stock management

3. **orders** - Customer orders
   - Order lines with items
   - Payment information
   - Status tracking

4. **carts** - Shopping carts
   - User-specific carts
   - Cart items

5. **quoterequests** - Quote requests from retailers to wholesalers
   - Status tracking
   - Counter offers

6. **contactmessages** - Messages between users
   - Read/unread status
   - Order associations

## Troubleshooting

### Connection Issues:
- Ensure MongoDB is running: `mongod` or check service status
- Verify connection string in `.env`
- Check firewall settings
- For Atlas: Ensure IP whitelist includes your IP

### Data Not Persisting:
- Check MongoDB logs
- Verify write permissions
- Check database connection status

### Migration Issues:
- Ensure all async operations use `await`
- Check error handling in route handlers
- Verify model schemas match data structure

## Next Steps

1. Test the database connection
2. Gradually migrate routes from memory to database
3. Test all CRUD operations
4. Add database indexes for performance
5. Consider adding database migrations for schema changes

## Support

For issues:
1. Check MongoDB logs
2. Check application console for errors
3. Verify environment variables
4. Test MongoDB connection independently

