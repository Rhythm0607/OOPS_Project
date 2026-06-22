# SMTP Email Configuration Guide

This guide will help you configure SMTP settings to enable email sending for delivery confirmations and other notifications.

## Step 1: Locate or Create the .env File

The `.env` file should be in the `backend` directory:
- Path: `OOPS_Project/backend/.env`

If the file doesn't exist, create it by copying the example:
```bash
# On Windows (PowerShell)
cd OOPS_Project/backend
Copy-Item ..\docs\env.example.txt .env

# Or manually create a new file named .env in the backend folder
```

## Step 2: Choose Your Email Provider

You have several options. Choose the one that works best for you:

### Option A: Gmail (Recommended for Development/Testing)

**Pros:** Free, easy to set up, widely used  
**Cons:** Requires 2-factor authentication and app password

#### Setup Steps:

1. **Enable 2-Factor Authentication on your Google Account**
   - Go to: https://myaccount.google.com/security
   - Under "Signing in to Google", click "2-Step Verification"
   - Follow the prompts to enable it

2. **Generate an App Password**
   - Go to: https://myaccount.google.com/apppasswords
   - Select "Mail" as the app
   - Select "Other (Custom name)" as the device
   - Enter a name like "OOPS Platform"
   - Click "Generate"
   - **Copy the 16-character password** (you'll need this!)

3. **Add to .env file:**
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-16-character-app-password
   SMTP_FROM=your-email@gmail.com
   ```

   **Example:**
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=john.doe@gmail.com
   SMTP_PASS=abcd efgh ijkl mnop
   SMTP_FROM=john.doe@gmail.com
   ```

---

### Option B: Outlook/Hotmail

**Pros:** Free, works with Microsoft accounts  
**Cons:** May have sending limits

#### Setup Steps:

1. Use your regular Outlook/Hotmail email and password
2. **Add to .env file:**
   ```env
   SMTP_HOST=smtp-mail.outlook.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your-email@outlook.com
   SMTP_PASS=your-outlook-password
   SMTP_FROM=your-email@outlook.com
   ```

   **Example:**
   ```env
   SMTP_HOST=smtp-mail.outlook.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=john.doe@outlook.com
   SMTP_PASS=MySecurePassword123
   SMTP_FROM=john.doe@outlook.com
   ```

---

### Option C: SendGrid (Recommended for Production)

**Pros:** Professional, reliable, good for production  
**Cons:** Requires account setup, free tier has limits

#### Setup Steps:

1. **Create a SendGrid Account**
   - Go to: https://sendgrid.com/
   - Sign up for a free account (100 emails/day free)

2. **Create an API Key**
   - Go to Settings → API Keys
   - Click "Create API Key"
   - Give it a name (e.g., "OOPS Platform")
   - Select "Full Access" or "Mail Send" permissions
   - **Copy the API key** (you'll only see it once!)

3. **Add to .env file:**
   ```env
   SMTP_HOST=smtp.sendgrid.net
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=apikey
   SMTP_PASS=your-sendgrid-api-key-here
   SMTP_FROM=noreply@yourdomain.com
   ```

   **Example:**
   ```env
   SMTP_HOST=smtp.sendgrid.net
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=apikey
   SMTP_PASS=SG.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   SMTP_FROM=noreply@oops-platform.com
   ```

---

## Step 3: Complete .env File Example

Here's a complete `.env` file example with SMTP configured (using Gmail):

```env
PORT=4000
MONGODB_URI=mongodb://localhost:27017/oops_platform
JWT_SECRET=your-secret-key-here

# Email Configuration (SMTP) - For delivery confirmations and notifications
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM=your-email@gmail.com

# SMS Configuration (Twilio) - Optional
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=

# Google Maps API Key - Optional
GOOGLE_MAPS_API_KEY=

# Public base URL
PUBLIC_BASE_URL=http://localhost:4000
```

## Step 4: Restart Your Backend Server

After updating the `.env` file, restart your backend server:

```bash
# Stop the current server (Ctrl+C)
# Then start it again
cd OOPS_Project/backend
npm run dev
```

## Step 5: Test the Configuration

1. **Check the console logs** when the server starts:
   - You should see: `[EMAIL] SMTP transporter configured`
   - If you see: `[EMAIL] SMTP not configured`, check your .env file

2. **Test by marking an order as delivered:**
   - Place a test order
   - Update the order status to "delivered"
   - Check the customer's email inbox for the delivery confirmation

## Troubleshooting

### ❌ "SMTP not configured" in logs
- **Check:** Make sure all SMTP variables are filled in the .env file
- **Check:** No extra spaces around the `=` sign
- **Check:** The .env file is in the `backend` directory

### ❌ "Authentication failed" error
- **Gmail:** Make sure you're using an App Password, not your regular password
- **Gmail:** Make sure 2-factor authentication is enabled
- **Outlook:** Try using your full email address as the username
- **SendGrid:** Make sure you copied the entire API key correctly

### ❌ "Connection timeout" error
- **Check:** Your firewall isn't blocking SMTP connections
- **Check:** SMTP_PORT is correct (587 for most providers)
- **Check:** SMTP_HOST is correct for your provider

### ❌ Emails not being received
- **Check:** Spam/junk folder
- **Check:** Backend console logs for error messages
- **Check:** SMTP_FROM address is valid
- **Gmail:** Check if "Less secure app access" is enabled (if not using app password)

## Development Mode (No SMTP)

If you don't want to configure SMTP right now, the system will:
- ✅ Still work normally
- ✅ Log email content to the console
- ✅ Allow you to test the application

You'll see emails in the backend console like:
```
[EMAIL] to=customer@example.com subject=Order #123 Delivered body=...
```

## Security Notes

⚠️ **Important:**
- Never commit your `.env` file to Git
- The `.env` file should be in `.gitignore`
- Keep your SMTP passwords secure
- Use App Passwords for Gmail (not your main password)
- For production, use a professional email service like SendGrid

## Need Help?

If you're still having issues:
1. Check the backend console logs for detailed error messages
2. Verify your email provider's SMTP settings documentation
3. Test your SMTP credentials using an email client first

