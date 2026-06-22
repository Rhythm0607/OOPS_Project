# How to Add Shops to the System

This guide explains how to add shops (retailers and wholesalers) with location data so they appear in location-based searches.

## Method 1: Through the Web UI (Recommended)

### Step 1: Register as a Retailer or Wholesaler

1. Go to the **Register** page (`/register`)
2. Select role: **Retailer** or **Wholesaler**
3. Fill in your details:
   - Name
   - Email or Phone
   - Password
4. Complete OTP verification
5. You'll be logged in automatically

### Step 2: Add Shop Location

1. Navigate to **Account** page (`/account`)
2. Scroll to the **"Shop Location"** section
3. Click **"Add Location"** or **"Update Location"**
4. You have two options:
   - **Use My Location**: Click the button to automatically detect your current location (requires browser permission)
   - **Manual Entry**: Enter latitude and longitude manually
     - Find coordinates on Google Maps: Right-click a location → Copy coordinates
     - Example: Mumbai, India = `19.0760, 72.8777`
5. Click **"Save Location"**

That's it! Your shop will now appear in:
- `/shops/nearby` searches
- `/search` with location filters
- Customer dashboard when they enable location-based filtering

---

## Method 2: Using the API Directly

### Step 1: Register a Shop User

```bash
POST /auth/register
Content-Type: application/json

{
  "role": "retailer",  // or "wholesaler"
  "name": "My Shop Name",
  "email": "shop@example.com",
  "phone": "+1234567890",  // optional if email provided
  "password": "securepassword123"
}
```

Then verify OTP:
```bash
POST /auth/otp/verify
Content-Type: application/json

{
  "destination": "shop@example.com",  // or phone number
  "code": "1234"  // OTP code
}
```

### Step 2: Add Location (After Login)

```bash
PATCH /users/me/location
Authorization: Bearer <your-token>
Content-Type: application/json

{
  "lat": 19.0760,
  "lng": 72.8777
}
```

---

## Method 3: Create Shop via Admin API (No Auth Required)

```bash
POST /users
Content-Type: application/json

{
  "name": "Shop Name",
  "email": "shop@example.com",
  "phone": "+1234567890",
  "role": "retailer"  // or "wholesaler"
}
```

Then update location (requires authentication):
```bash
PATCH /users/me/location
Authorization: Bearer <token>
Content-Type: application/json

{
  "lat": 19.0760,
  "lng": 72.8777
}
```

---

## Finding Coordinates

### Option 1: Google Maps
1. Open [Google Maps](https://www.google.com/maps)
2. Right-click on your shop location
3. Click the coordinates that appear at the top
4. Copy the latitude and longitude

### Option 2: Browser Geolocation
- Use the **"Use My Location"** button in the Account page
- Browser will ask for permission to access your location
- Coordinates will be automatically filled in

### Option 3: Online Tools
- Use websites like [LatLong.net](https://www.latlong.net/) or [GPS Coordinates](https://www.gps-coordinates.net/)

---

## Testing Your Shop

After adding a location, test it:

1. **Check nearby shops**:
   ```bash
   GET /shops/nearby?lat=19.0760&lng=72.8777&radius=10
   ```

2. **Search items with location filter**:
   ```bash
   GET /search?near=19.0760,72.8777&radius=10
   ```

3. **View all shops**:
   ```bash
   GET /shops
   ```

---

## Important Notes

- **Location is optional**: Shops can exist without location, but they won't appear in location-based searches
- **Only retailers and wholesalers** can add locations (customers don't need this)
- **Coordinates format**: 
  - Latitude: -90 to 90
  - Longitude: -180 to 180
- **Distance calculation**: Uses Haversine formula (free, no external APIs)
- **Updates**: You can update your location anytime from the Account page

---

## Example: Complete Shop Setup

```bash
# 1. Register
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "role": "retailer",
    "name": "Best Electronics",
    "email": "best@electronics.com",
    "password": "password123"
  }'

# 2. Verify OTP (check backend console for debug code in dev mode)
curl -X POST http://localhost:4000/auth/otp/verify \
  -H "Content-Type: application/json" \
  -d '{
    "destination": "best@electronics.com",
    "code": "1234"
  }'
# Response: { "token": "..." }

# 3. Add location
curl -X PATCH http://localhost:4000/users/me/location \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token-from-step-2>" \
  -d '{
    "lat": 19.0760,
    "lng": 72.8777
  }'

# 4. Verify it works
curl http://localhost:4000/shops/nearby?lat=19.0760&lng=72.8777&radius=10
```

---

## Troubleshooting

**Shop not appearing in nearby searches?**
- Check that location coordinates are correct
- Verify the shop has role "retailer" or "wholesaler"
- Ensure the search radius is large enough
- Check that the reference location (lat/lng) is within reasonable distance

**Can't save location?**
- Ensure you're logged in as a retailer or wholesaler
- Check coordinate ranges (lat: -90 to 90, lng: -180 to 180)
- Verify the API endpoint is accessible: `PATCH /users/me/location`

**Location not updating?**
- Try refreshing the Account page
- Check browser console for errors
- Verify the API response shows success

