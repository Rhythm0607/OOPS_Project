# How to Restart Servers to Apply Changes

## Issue
If changes are not reflected in the application, you need to restart both the backend and frontend servers.

## Steps to Restart

### 1. Backend Server
1. Find the terminal/command prompt where the backend server is running
2. Press `Ctrl+C` to stop the server
3. Navigate to the backend directory:
   ```powershell
   cd backend
   ```
4. Start the server again:
   ```powershell
   npm run dev
   ```

### 2. Frontend Server
1. Find the terminal/command prompt where the frontend server is running
2. Press `Ctrl+C` to stop the server
3. Navigate to the frontend directory:
   ```powershell
   cd frontend
   ```
4. Start the server again:
   ```powershell
   npm run dev
   ```

### 3. Clear Browser Cache (Optional)
If changes still don't appear:
1. Open your browser's Developer Tools (F12)
2. Right-click on the refresh button
3. Select "Empty Cache and Hard Reload"

## Quick Restart Script (PowerShell)

You can also use this PowerShell script to restart both servers:

```powershell
# Stop all Node processes (be careful - this stops ALL Node processes)
# Get-Process -Name node | Stop-Process -Force

# Or manually restart each server in separate terminals
```

## Verify Changes Are Applied

After restarting, check:
1. Backend console shows no errors
2. Frontend console shows no errors
3. New API endpoints are accessible (e.g., `/orders/:id/calendar`)
4. Frontend shows new UI elements (Order Timeline, Delivery Information, etc.)

## Common Issues

1. **Port already in use**: If you see "EADDRINUSE" error, another process is using the port. Kill it or change the port in `.env`
2. **Module not found**: Make sure all new files are saved and the server has been restarted
3. **TypeScript errors**: Check the console for compilation errors

## New Features to Test

After restarting, you should see:
- Order Timeline in order details
- Delivery Information section
- Payment verification button for online orders
- "Add to Calendar" button for offline orders
- Enhanced order status updates

