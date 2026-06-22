# OTP Setup Guide

This guide explains how to configure OTP sending via Email and SMS for user registration.

## Features

✅ **Email OTP**: Sends OTP codes via email using SMTP  
✅ **SMS OTP**: Sends OTP codes via SMS using Twilio  
✅ **Both Channels**: When both email and phone are provided, the same OTP code is sent to both  
✅ **Fallback**: If email/SMS services are not configured, OTP codes are logged to console (development mode)

## Setup Instructions

### 1. Email Configuration (SMTP)

#### Option A: Gmail (Recommended for Development)

1. **Enable 2-Factor Authentication** on your Google account
2. **Generate an App Password**:
   - Go to: https://myaccount.google.com/apppasswords
   - Select "Mail" and "Other (Custom name)"
   - Generate and copy the 16-character password
3. **Configure in `.env`**:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-16-char-app-password
   SMTP_FROM=your-email@gmail.com  # Optional
   ```

#### Option B: Outlook/Hotmail

```env
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@outlook.com
SMTP_PASS=your-password
SMTP_FROM=your-email@outlook.com
```

#### Option C: SendGrid

1. Create account at: https://sendgrid.com/
2. Create an API key
3. Configure:
   ```env
   SMTP_HOST=smtp.sendgrid.net
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=apikey
   SMTP_PASS=your-sendgrid-api-key
   SMTP_FROM=noreply@yourdomain.com
   ```

### 2. SMS Configuration (Twilio)

1. **Sign up for Twilio** (Free trial available):
   - Go to: https://www.twilio.com/try-twilio
   - Create an account and verify your phone number

2. **Get your credentials**:
   - Account SID: Found in Twilio Console Dashboard
   - Auth Token: Found in Twilio Console Dashboard (click to reveal)
   - Phone Number: Get a trial phone number from Twilio Console

3. **Configure in `.env`**:
   ```env
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=your_auth_token_here
   TWILIO_PHONE_NUMBER=+1234567890  # Format: +countrycode+number
   ```

### 3. Development Mode (No Configuration)

If you don't configure SMTP or Twilio, the system will:
- Log OTP codes to the backend console
- Still store codes in memory for verification
- Allow you to test the registration flow

**To view OTP codes in development**:
- Check the backend console output
- Or use the debug endpoint: `GET /api/auth/otp/debug?destination=email@example.com`

## How It Works

### Registration Flow

1. User provides email and/or phone during registration
2. System generates a 6-digit OTP code
3. If email is provided:
   - OTP is sent via email (if SMTP configured) or logged to console
4. If phone is provided:
   - OTP is sent via SMS (if Twilio configured) or logged to console
5. If both are provided:
   - **Same OTP code is sent to both** email and phone
   - User can verify using either code

### Verification

- User enters the OTP code received via email or SMS
- System verifies the code matches what was sent
- If correct, user account is created and they receive an authentication token

## Testing

### Test Email OTP:
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "role": "customer",
    "name": "Test User",
    "email": "test@example.com",
    "password": "test123"
  }'
```

### Test SMS OTP:
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "role": "customer",
    "name": "Test User",
    "phone": "+1234567890",
    "password": "test123"
  }'
```

### Test Both:
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "role": "customer",
    "name": "Test User",
    "email": "test@example.com",
    "phone": "+1234567890",
    "password": "test123"
  }'
```

## Troubleshooting

### Email not sending:
- Check SMTP credentials are correct
- For Gmail: Ensure you're using an App Password, not your regular password
- Check firewall/network allows SMTP connections
- Verify SMTP_HOST and SMTP_PORT are correct for your provider

### SMS not sending:
- Verify Twilio credentials are correct
- **For Indian numbers (+91)**: The system automatically formats phone numbers. You can enter:
  - 10-digit number: `9123456789` → automatically formatted to `+919123456789`
  - With leading 0: `09123456789` → automatically formatted to `+919123456789`
  - With country code: `919123456789` → automatically formatted to `+919123456789`
  - Already formatted: `+919123456789` → used as is
- For other countries: Ensure phone number format includes country code (e.g., +1234567890)
- Check Twilio account has credits (free trial includes credits)
- Verify TWILIO_PHONE_NUMBER is correct format
- Check backend console logs for detailed error messages and phone number formatting

### OTP codes in console:
- This is normal if email/SMS services are not configured
- Use the debug endpoint to view codes: `/api/auth/otp/debug?destination=email@example.com`
- Or check backend console logs for `[OTP -> email]` or `[OTP -> sms]` messages

## Files Modified

- `backend/src/services/otpService.ts` - Uses emailService and smsService
- `backend/src/services/emailService.ts` - Handles email sending via SMTP
- `backend/src/services/smsService.ts` - Handles SMS sending via Twilio
- `backend/src/routes/auth.ts` - Registration route that sends OTP to email/phone
- `docs/env.example.txt` - Environment variable documentation
