# Database Connection Status Check

## Current Status

Based on the code review, here's how to check if your app is connected to the database:

## How the App Checks Connection

The app checks database connection via:
1. **Health Endpoint**: `/api/health` - Checks if database is available
2. **On App Load**: Automatically checks when the app starts
3. **Error Handling**: Shows toast error if database is unavailable

## To Check Connection Status

### Option 1: Check Browser Console
1. Open your app in browser (localhost:5173)
2. Open Developer Tools (F12)
3. Look for:
   - ✅ `✅ Database available, loading from Neon...` = **CONNECTED**
   - ❌ `Database connection required` toast = **NOT CONNECTED**

### Option 2: Test Health Endpoint

**If Vercel Dev is Running:**
```bash
curl http://localhost:3000/api/health
```

**Expected Success Response:**
```json
{
  "status": "ok",
  "checks": {
    "database": {
      "status": "ok",
      "message": "Database connected and all tables exist"
    }
  }
}
```

**If DATABASE_URL Not Set:**
```json
{
  "status": "error",
  "checks": {
    "database": {
      "status": "error",
      "message": "DATABASE_URL not configured"
    }
  }
}
```

### Option 3: Check in App UI
- Look for error toast on app load
- Try creating a product - if it saves, database is connected
- Check browser console for connection messages

## Requirements for Database Connection

### In Localhost (Development):
1. **Run Vercel Dev Server:**
   ```bash
   vercel dev
   ```
   This starts the API server on port 3000 that handles `/api/*` routes

2. **Set DATABASE_URL:**
   - Create `.env.local` file in project root
   - Add: `DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require`
   - Or use Vercel's environment variables (if running `vercel dev`)

### In Production (Vercel):
- `DATABASE_URL` must be set in Vercel Dashboard → Settings → Environment Variables
- Should be set for: Production, Preview, Development environments

## Current Issue

Based on the test, the health endpoint is returning HTML instead of JSON, which means:

**Problem**: Vercel dev server is not running

**Solution**: 
1. Open a new terminal
2. Run: `vercel dev`
3. This will start the API server on port 3000
4. The Vite dev server (port 5173) will proxy `/api/*` requests to it

## Quick Test

Run this to check if database is connected:

```bash
# Terminal 1: Start Vercel dev (if not running)
vercel dev

# Terminal 2: Test health endpoint
curl http://localhost:3000/api/health | jq
```

Or check the browser console when the app loads - it will show connection status.

## Connection Status Indicators

### ✅ Connected:
- Console shows: `✅ Database available, loading from Neon...`
- Health endpoint returns: `"database": { "status": "ok" }`
- Products can be created and saved
- No error toasts on app load

### ❌ Not Connected:
- Console shows: `Database connection required` toast
- Health endpoint returns: `"database": { "status": "error" }`
- Error message: `DATABASE_URL not configured` or `Unable to connect to database`
- Cannot create/save products

## Next Steps

1. **If in localhost**: Run `vercel dev` in a separate terminal
2. **Check DATABASE_URL**: Ensure it's set in `.env.local` or Vercel
3. **Test health endpoint**: `curl http://localhost:3000/api/health`
4. **Check browser console**: Look for connection status messages

