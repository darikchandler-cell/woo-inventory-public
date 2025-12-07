# Production Error Check & Verification

## ✅ Pre-Deployment Checklist

Before deploying to production, verify these items:

### 1. Environment Variables in Vercel

Go to: **Vercel Dashboard → Your Project → Settings → Environment Variables**

**Required Variables:**
- ✅ `DATABASE_URL` - Your Neon PostgreSQL connection string
  - Format: `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require`
  - Must be set for: Production, Preview, Development

**Optional Variables:**
- `ALLOWED_ORIGINS` - Comma-separated list of allowed origins
  - Default: `https://inv.backyardlandscapesupply.com,http://localhost:5173,http://localhost:4173`

### 2. Database Connection

**Verify Database is Active:**
```bash
# Test connection (replace with your connection string)
psql "postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require" -c "SELECT 1;"
```

**Check Tables Exist:**
```sql
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
```

Should see:
- users
- products
- purchase_orders
- vendors
- warehouses
- inventory_adjustments
- sales_data
- user_settings

### 3. API Endpoints Test

After deployment, test these endpoints:

```bash
# Replace YOUR_APP_URL with your actual Vercel URL
APP_URL="https://your-app.vercel.app"

# Health check
curl "$APP_URL/api/health"

# Should return:
# {
#   "status": "ok",
#   "message": "WooCommerce Proxy API is running",
#   "platform": "Vercel Serverless",
#   "database": "Neon PostgreSQL"
# }

# Test data endpoint (requires X-User-Email header)
curl -H "X-User-Email: test@example.com" "$APP_URL/api/data?type=users"

# Should return JSON array of users or empty array []
```

### 4. Browser Console Check

**In Production:**
1. Open your production URL
2. Open browser DevTools (F12)
3. Check Console tab
4. **Should NOT see:**
   - ❌ `500 (Internal Server Error)`
   - ❌ `Database not configured`
   - ❌ `Connection refused`
   - ❌ `Failed to fetch`

5. **Should see:**
   - ✅ `✅ Database connection verified` (if database is available)
   - ✅ `⚠️ Database not available in development, using localStorage` (only in dev, not production)

### 5. Network Tab Check

1. Open browser DevTools → Network tab
2. Filter by "Fetch/XHR"
3. Look for requests to `/api/data`, `/api/health`, etc.
4. **Check Status Codes:**
   - ✅ 200 OK - Good
   - ✅ 401 Unauthorized - Expected if no user email (will fall back to localStorage)
   - ❌ 500 Internal Server Error - **PROBLEM** - Check Vercel logs
   - ❌ 404 Not Found - **PROBLEM** - API route not deployed

### 6. Vercel Function Logs

**Check for Errors:**
1. Go to: **Vercel Dashboard → Your Project → Functions**
2. Click on any function (e.g., `/api/data`)
3. Check "Logs" tab
4. Look for:
   - ❌ `DATABASE_URL not configured`
   - ❌ `Database connection failed`
   - ❌ `relation "users" does not exist` (schema not deployed)

## 🔍 Common Production Errors & Fixes

### Error: `500 Internal Server Error` on `/api/data`

**Possible Causes:**
1. **DATABASE_URL not set in Vercel**
   - Fix: Set `DATABASE_URL` in Vercel Dashboard → Settings → Environment Variables
   - Redeploy after setting

2. **Database connection string invalid**
   - Fix: Verify connection string format
   - Must include `?sslmode=require` at the end
   - Test connection: `psql "your-connection-string"`

3. **Database tables don't exist**
   - Fix: Run `database/schema.sql` in your Neon database
   - Verify tables exist (see step 2 above)

4. **Database is paused (Neon free tier)**
   - Fix: Go to Neon Dashboard → Resume database
   - Or upgrade to paid plan

**How to Debug:**
```bash
# Check Vercel function logs
vercel logs --follow

# Or in Vercel Dashboard:
# Project → Functions → /api/data → Logs
```

### Error: `401 Unauthorized` on `/api/data`

**Cause:** Missing `X-User-Email` header

**This is OK in development** - app will fall back to localStorage

**In production:** User should be logged in, which sets the header automatically

### Error: `CORS error` or `Access-Control-Allow-Origin`

**Cause:** Origin not in allowed list

**Fix:** 
1. Check `vercel.json` CORS headers
2. Add your domain to `ALLOWED_ORIGINS` in Vercel environment variables
3. Or update `vercel.json` headers section

### Error: `404 Not Found` on `/api/*`

**Cause:** API functions not deployed

**Fix:**
1. Verify `api/` directory exists with `.ts` files
2. Check `vercel.json` has correct build configuration
3. Redeploy: `vercel --prod`

## 🧪 Production Testing Script

Create a test script to verify production:

```bash
#!/bin/bash
# test-production.sh

APP_URL="https://your-app.vercel.app"

echo "🧪 Testing Production Deployment..."
echo ""

# Test 1: Health endpoint
echo "1. Testing /api/health..."
HEALTH=$(curl -s "$APP_URL/api/health")
if echo "$HEALTH" | grep -q "ok"; then
    echo "   ✅ Health check passed"
else
    echo "   ❌ Health check failed"
    echo "   Response: $HEALTH"
fi

# Test 2: Data endpoint (should return 401 or 200, not 500)
echo ""
echo "2. Testing /api/data?type=users..."
DATA=$(curl -s -w "\n%{http_code}" -H "X-User-Email: test@example.com" "$APP_URL/api/data?type=users")
HTTP_CODE=$(echo "$DATA" | tail -1)
if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "401" ]; then
    echo "   ✅ Data endpoint responding correctly (HTTP $HTTP_CODE)"
else
    echo "   ❌ Data endpoint error (HTTP $HTTP_CODE)"
    echo "   Response: $(echo "$DATA" | head -n -1)"
fi

# Test 3: Frontend loads
echo ""
echo "3. Testing frontend..."
FRONTEND=$(curl -s -o /dev/null -w "%{http_code}" "$APP_URL")
if [ "$FRONTEND" = "200" ]; then
    echo "   ✅ Frontend loads (HTTP 200)"
else
    echo "   ❌ Frontend error (HTTP $FRONTEND)"
fi

echo ""
echo "✅ Production tests complete!"
```

## 📊 Production Status Indicators

### ✅ Healthy Production
- Health endpoint returns 200 OK
- Data endpoints return 200 or 401 (not 500)
- Frontend loads without console errors
- No 500 errors in browser console
- Database queries succeed

### ⚠️ Warning Signs
- Health endpoint works but data endpoints return 500
- Intermittent 500 errors
- Database connection timeouts

### ❌ Critical Issues
- All API endpoints return 500
- Frontend shows "Database not configured" errors
- Database connection completely fails
- CORS errors blocking all requests

## 🚀 Quick Production Fix Commands

```bash
# 1. Check current deployment
vercel ls

# 2. View logs
vercel logs --follow

# 3. Redeploy with latest code
vercel --prod

# 4. Check environment variables
vercel env ls

# 5. Test health endpoint
curl https://your-app.vercel.app/api/health
```

## 📝 Post-Deployment Verification

After deploying, verify:

1. ✅ Open production URL in browser
2. ✅ Open DevTools Console
3. ✅ Check for any red errors
4. ✅ Test login/authentication
5. ✅ Test data loading (products, users, etc.)
6. ✅ Check Network tab for failed requests
7. ✅ Verify Vercel function logs show no errors

If all checks pass, production is healthy! 🎉

