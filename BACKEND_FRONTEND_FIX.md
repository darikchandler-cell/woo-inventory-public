# Backend-Frontend Communication Fix

## Issues Fixed

### 1. ✅ Port Configuration Mismatch
**Problem**: `vite.config.ts` was proxying to port 3001, but Vercel dev runs on port 3000.

**Fixed**: Updated `vite.config.ts` to proxy `/api/*` requests to `http://localhost:3000`.

**Files Changed**:
- `vite.config.ts`: Changed proxy target from `3001` → `3000`
- Updated error messages to reference correct port

### 2. ✅ Vercel Configuration
**Problem**: `vercel.json` was missing API routes build configuration.

**Fixed**: Added API routes build configuration to `vercel.json`.

**Files Changed**:
- `vercel.json`: Added `api/**/*.ts` build configuration

### 3. ✅ Environment Variables
**Status**: Verified
- ✅ `.env.local` exists and contains `DATABASE_URL`
- ✅ `.env.local` is in `.gitignore` (not committed to Git)

### 4. ✅ WooCommerce Proxy
**Status**: Correctly configured
- Development: Uses `http://localhost:3002` (backend Express server)
- Production: Uses `/api/woocommerce-proxy` (Vercel serverless function)

### 5. ✅ Email API
**Status**: Correctly configured
- Development: Uses `http://localhost:3000/api/send-email` (Vercel dev)
- Production: Uses `/api/send-email` (Vercel serverless function)
- Fallback: `http://localhost:3002/api/send-email` (backend Express server)

## Architecture Overview

### Development Setup

1. **Vercel Dev Server (port 3000)**
   - Handles API routes: `/api/health`, `/api/data/*`, `/api/send-email`, `/api/auth`
   - Reads `DATABASE_URL` from `.env.local`
   - Connects to Neon PostgreSQL database

2. **Vite Dev Server (port 4010)**
   - Serves React frontend
   - Proxies `/api/*` requests to `http://localhost:3000`
   - Hot Module Replacement (HMR) for development

3. **Backend Express Server (port 3002)** - Optional
   - WooCommerce proxy: `/api/woocommerce-proxy`
   - Email sending: `/api/send-email`
   - Can be used as alternative to Vercel API routes

### Production Setup

1. **Vercel Serverless Functions**
   - All `/api/*` routes handled by serverless functions
   - Reads `DATABASE_URL` from Vercel environment variables
   - Connects to Neon PostgreSQL database

2. **Vercel Static Hosting**
   - Serves built React frontend from `dist/` directory
   - Routes all non-API requests to `index.html` (SPA routing)

## How to Start Development

### Option 1: Use Combined Script (Recommended)
```bash
npm run dev:all
```

This starts both servers:
- Vercel dev on port 3000 (API)
- Vite dev on port 4010 (Frontend)

### Option 2: Start Separately
```bash
# Terminal 1: Vercel dev server
vercel dev --listen 3000

# Terminal 2: Vite dev server
npm run dev
```

### Option 3: Backend Express Server (Optional)
```bash
# Terminal 3: Backend Express server (for WooCommerce/email)
cd backend
npm start
# Runs on port 3002
```

## Testing the Connection

### 1. Test Health Endpoint
```bash
# Direct to Vercel dev
curl http://localhost:3000/api/health

# Via Vite proxy
curl http://localhost:4010/api/health
```

**Expected Response**:
```json
{
  "status": "ok",
  "timestamp": "2024-...",
  "platform": "Vercel Serverless",
  "checks": {
    "api": { "status": "ok", "message": "API is running" },
    "database": { "status": "ok", "message": "Database connected and all tables exist" }
  }
}
```

### 2. Test from Browser
1. Open `http://localhost:4010` in browser
2. Open browser DevTools → Console
3. Should see: `✅ Database available, loading from Neon...`
4. No connection errors

### 3. Test API Calls
```bash
# Test data endpoint
curl -H "X-User-Email: test@example.com" http://localhost:4010/api/data?type=products
```

## Troubleshooting

### Issue: "API server unavailable" error
**Solution**: Make sure Vercel dev server is running on port 3000
```bash
vercel dev --listen 3000
```

### Issue: "DATABASE_URL not configured" error
**Solution**: Check `.env.local` file exists and contains `DATABASE_URL`
```bash
# Check if DATABASE_URL is set
grep DATABASE_URL .env.local

# If missing, pull from Vercel
vercel env pull .env.local
```

### Issue: Port 3000 already in use
**Solution**: Kill the process using port 3000
```bash
# Find process
lsof -ti:3000

# Kill process
kill -9 $(lsof -ti:3000)
```

### Issue: CORS errors
**Solution**: Vercel API routes should handle CORS automatically. If issues persist:
1. Check `vercel.json` headers configuration
2. Verify `ALLOWED_ORIGINS` environment variable (if set)

## Files Modified

1. ✅ `vite.config.ts` - Fixed proxy target port
2. ✅ `vercel.json` - Added API routes build configuration
3. ✅ `.gitignore` - Verified `.env.local` is ignored
4. ✅ `.env.local` - Verified `DATABASE_URL` is set

## Next Steps

1. **Start development servers**:
   ```bash
   npm run dev:all
   ```

2. **Test the connection**:
   - Open `http://localhost:4010`
   - Check browser console for errors
   - Verify API calls work

3. **Verify Vercel environment variables** (for production):
   - Go to Vercel Dashboard → Settings → Environment Variables
   - Ensure `DATABASE_URL` is set for Production, Preview, and Development

## Summary

All port mismatches have been fixed. The frontend (Vite on 4010) now correctly proxies API requests to the backend (Vercel dev on 3000). The backend Express server on 3002 is available for WooCommerce proxy and email sending as an alternative to Vercel API routes.

