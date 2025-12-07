# Localhost 500 Error Fix

## Problem

You're seeing this error:
```
GET http://localhost:5173/api/data?type=users 500 (Internal Server Error)
❌ Database availability check failed: Error: Internal Server Error
⚠️ Database not available in development, using localStorage
```

## Root Cause

The API endpoints are **Vercel serverless functions** that need to be served by `vercel dev`. The Vite dev server (port 5173) proxies API requests to `localhost:3000`, but:

1. **`vercel dev` is not running** - The proxy fails because there's no server on port 3000
2. **`DATABASE_URL` is not set** - Even if `vercel dev` is running, the API returns 500 because it can't connect to the database

## Solution

### Option 1: Use the Startup Script (Easiest) ⭐

**Single Command:**
```bash
./start-dev.sh
```

This script will:
- ✅ Check if `.env.local` exists
- ✅ Verify `DATABASE_URL` is set
- ✅ Start `vercel dev` on port 3000 (API server)
- ✅ Start `npm run dev` on port 5173 (Frontend)
- ✅ Show you both URLs and log locations

**First Time Setup:**
1. Create `.env.local` with your `DATABASE_URL`:
   ```bash
   echo 'DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require' > .env.local
   ```
2. Run the script:
   ```bash
   ./start-dev.sh
   ```

### Option 2: Run Both Servers Manually

**Terminal 1: Start Vercel Dev Server (API)**
```bash
# Install Vercel CLI if not already installed
npm install -g vercel

# Start the API server
npm run dev:vercel
# OR
vercel dev
```

**Terminal 2: Start Vite Dev Server (Frontend)**
```bash
npm run dev
```

**Terminal 3: Create `.env.local` file**
```bash
# Create .env.local in project root
cat > .env.local << EOF
DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@host.neon.tech/dbname?sslmode=require
EOF
```

Replace the connection string with your actual Neon database URL from:
- https://console.neon.tech → Your Project → Connection Details

### Option 2: Use Vercel Dev Only (Simpler)

**Single Terminal:**
```bash
# Install Vercel CLI if needed
npm install -g vercel

# Create .env.local with DATABASE_URL
echo 'DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=require' > .env.local

# Start Vercel dev (serves both frontend and API)
vercel dev
```

This will serve everything on `http://localhost:3000` (both frontend and API).

### Option 3: Development Without Database (Fallback)

If you don't have a database set up yet, the app will automatically fall back to `localStorage`. This is fine for development, but you'll see the warning messages.

## Verify It's Working

1. **Check API is running:**
   ```bash
   curl http://localhost:3000/api/health
   ```
   Should return: `{"status":"ok",...}`

2. **Check frontend:**
   - Open `http://localhost:5173` (if using Option 1)
   - OR `http://localhost:3000` (if using Option 2)
   - The 500 errors should be gone

3. **Check browser console:**
   - Should see: `✅ Database connection verified`
   - Should NOT see: `❌ Database availability check failed`

## Environment Variables

Create `.env.local` in the project root:

```bash
# Required for API to work
DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@host.neon.tech/dbname?sslmode=require

# Optional: Override API URL
# VITE_API_URL=/api

# Optional: CORS origins
# ALLOWED_ORIGINS=http://localhost:5173,http://localhost:4173
```

**Important:** 
- `.env.local` is gitignored (won't be committed)
- Never commit database credentials to git
- For production, set these in Vercel Dashboard → Settings → Environment Variables

## Troubleshooting

### Still Getting 500 Errors?

1. **Check `vercel dev` is running:**
   ```bash
   # Should see output like:
   # > Ready! Available at http://localhost:3000
   ```

2. **Check DATABASE_URL is set:**
   ```bash
   # In the vercel dev terminal, you should see:
   # ✅ DATABASE_URL configured
   ```

3. **Test database connection:**
   ```bash
   curl http://localhost:3000/api/health
   ```

4. **Check browser console:**
   - Look for specific error messages
   - Check Network tab → see the actual API response

### Connection Refused Errors?

- Make sure `vercel dev` is running on port 3000
- Check no other process is using port 3000: `lsof -i :3000`

### Database Connection Errors?

- Verify your Neon database is active (not paused)
- Check the connection string format
- Ensure `?sslmode=require` is at the end
- Test connection: `psql "your-connection-string"`

## Summary

**Quick Fix:**
1. Create `.env.local` with `DATABASE_URL`
2. Run `vercel dev` in one terminal
3. Run `npm run dev` in another terminal
4. Open `http://localhost:5173`

The app will now connect to your database instead of showing 500 errors! 🎉

