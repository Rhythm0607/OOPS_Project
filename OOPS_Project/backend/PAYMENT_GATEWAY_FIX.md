# Payment Gateway Fallback Mode

## Overview
The payment gateway has been updated with fallback mode to ensure online orders can still be processed even when the gateway is unavailable.

## Features

### 1. Automatic Fallback Mode
- **Enabled by default**: Fallback mode is automatically enabled to prevent order failures
- **Auto-approval**: When gateway is down, payments are automatically approved in fallback mode
- **Order continuity**: Orders can still be placed and processed

### 2. Gateway Status Control
You can control the gateway status via API endpoints:

**Get Gateway Status:**
```
GET /api/payment/admin/gateway-status
```

**Update Gateway Status:**
```
POST /api/payment/admin/gateway-status
Body: {
  "available": true/false,      // Set gateway availability
  "fallbackMode": true/false     // Enable/disable fallback mode
}
```

### 3. Environment Variable
You can also control fallback mode via environment variable:
- `PAYMENT_GATEWAY_FALLBACK=true` - Enable fallback mode (default)
- `PAYMENT_GATEWAY_FALLBACK=false` - Disable fallback mode

## How It Works

### Normal Operation
1. User selects online payment
2. Payment gateway initiates payment
3. User completes payment on payment page
4. Payment is processed and order is confirmed

### Fallback Mode (Gateway Down)
1. User selects online payment
2. Gateway detects unavailability
3. **Fallback mode activates automatically**
4. Payment is auto-approved with status "paid"
5. Order proceeds normally
6. Transaction ID is marked with "fallback" prefix

### Error Handling
- If gateway fails and fallback is disabled: Order is rejected with error message
- If gateway fails and fallback is enabled: Order proceeds with auto-approved payment
- Users are informed via appropriate messages

## Testing

To test gateway failure:
1. Set gateway to unavailable:
   ```bash
   POST /api/payment/admin/gateway-status
   { "available": false }
   ```

2. Try placing an order with online payment
3. Order should proceed successfully in fallback mode

To restore normal operation:
```bash
POST /api/payment/admin/gateway-status
{ "available": true }
```

## Notes
- Fallback mode ensures business continuity
- Payments in fallback mode can be manually verified later
- Transaction IDs in fallback mode are prefixed with "fallback_" for identification
- All payment attempts are logged for audit purposes

