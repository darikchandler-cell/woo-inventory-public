# Production Database Connection Fix

## Issues Found

### 1. Production API Routes Returning HTML
- **Problem**: `/api/health` returns HTML instead of JSON
- **Cause**: Rewrite rule in `vercel.json` was catching all routes, including `/api/*`
- **Fix**: Added explicit rewrite for `/api/*` routes before the catch-all

### 2. Database Connection
- ✅ **Database is working** - Direct connection test successful
- ✅ **Environment variables set** - DATABASE_URL is configured in Vercel
- ❌ **API routes not accessible** - Being served as static HTML

## Fixes Applied

### 1. Updated `vercel.json`
Added explicit rewrite for API routes:
```json
"rewrites": [
  {
    "source": "/api/(.*)",
    "destination": "/api/$1"
  },
  {
    "source": "/(.*)",
    "destination": "/index.html"
  }
]
```

This ensures:
- `/api/*` routes are handled by serverless functions
- All other routes go to `/index.html` (SPA routing)

### 2. Database Connection Verification
- ✅ Direct connection test: Working
- ✅ All 8 required tables exist
- ✅ Connection string is valid

## Next Steps

1. **Redeploy to Production:**
   ```bash
   vercel --prod
   ```

2. **Verify API Endpoints:**
   ```bash
   curl https://woo-inventory-pneieknbe-makersdarik.vercel.app/api/health
   ```
   Should return JSON, not HTML

3. **Check Browser Console:**
   - Open production URL
   - Check for database connection errors
   - Should see successful health check

## Testing

### Test Database Connection
```bash
node test-db-direct.mjs
```

### Test Production Health
```bash
curl https://woo-inventory-pneieknbe-makersdarik.vercel.app/api/health | jq .
```

Expected response:
```json
{
  "status": "ok",
  "checks": {
    "api": { "status": "ok" },
    "database": { "status": "ok" }
  }
}
```

## Current Status

- ✅ Database: Working perfectly
- ✅ Environment Variables: Set in Vercel
- ✅ Connection String: Valid and tested
- ⚠️ API Routes: Need redeploy to fix rewrite issue

