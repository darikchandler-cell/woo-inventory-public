# Localhost & Production Fix - Complete

## ✅ Issues Fixed

### 1. **Hardcoded CORS Headers in vercel.json**
**Problem**: CORS headers only allowed production domain, blocking localhost requests.

**Fix**: Removed hardcoded `Access-Control-Allow-Origin` from `vercel.json`. CORS is now handled dynamically in API functions.

### 2. **Inconsistent CORS Handling Across API Files**
**Problem**: Each API file had different CORS logic with hardcoded origins.

**Fix**: Created `utils/env.ts` with centralized CORS handling via `setCorsHeaders()` function. All API files now use this utility.

### 3. **Port Mismatch in Vite Proxy**
**Problem**: Vite proxy targeted port 3001, but `vercel dev` defaults to 3000.

**Fix**: Updated `vite.config.ts` proxy target to `http://localhost:3000`.

### 4. **Inconsistent Environment Detection**
**Problem**: Multiple places detected localhost/production differently.

**Fix**: Created `utils/env.ts` with `isDevelopment()`, `isProduction()`, and `getAllowedOrigins()` functions for consistent detection.

## 📝 Files Changed

### Configuration Files
- ✅ `vercel.json` - Removed hardcoded CORS headers
- ✅ `vite.config.ts` - Fixed proxy port (3001 → 3000)

### New Files
- ✅ `utils/env.ts` - Environment detection and CORS utilities

### API Files Updated
- ✅ `api/health.ts` - Uses `setCorsHeaders()`
- ✅ `api/data/index.ts` - Uses `setCorsHeaders()`
- ✅ `api/data/products.ts` - Uses `setCorsHeaders()`
- ✅ `api/send-email.ts` - Uses `setCorsHeaders()`
- ✅ `api/woocommerce-proxy.ts` - Uses `setCorsHeaders()`
- ✅ `api/woocommerce-test.ts` - Uses `setCorsHeaders()`

## 🚀 How It Works Now

### Localhost Development
1. **Start Vercel Dev Server**: `vercel dev` (runs on port 3000)
2. **Start Vite Dev Server**: `npm run dev` (runs on port 4010)
3. **Vite Proxy**: Automatically proxies `/api/*` requests to `http://localhost:3000`
4. **CORS**: Dynamically allows requests from `http://localhost:4010` and other localhost ports

### Production
1. **Deploy**: `vercel --prod`
2. **API Routes**: Handled by Vercel serverless functions
3. **CORS**: Dynamically allows requests from production domain and any origins in `ALLOWED_ORIGINS` env variable

## 🧪 Testing

### Test Localhost
```bash
# Terminal 1: Start Vercel dev server
vercel dev

# Terminal 2: Start Vite dev server
npm run dev

# Terminal 3: Test health endpoint
curl http://localhost:4010/api/health
```

**Expected**: JSON response with database status (not HTML, not CORS error)

### Test Production
```bash
# Deploy to production
vercel --prod

# Test health endpoint
curl https://your-app.vercel.app/api/health
```

**Expected**: JSON response with database status

## 🔧 Environment Variables

### Optional: Custom Allowed Origins
Set `ALLOWED_ORIGINS` environment variable in Vercel Dashboard:
```
ALLOWED_ORIGINS=https://inv.backyardlandscapesupply.com,https://another-domain.com
```

### Default Allowed Origins
If `ALLOWED_ORIGINS` is not set, these origins are allowed:
- `https://inv.backyardlandscapesupply.com` (production)
- `http://localhost:4010` (Vite dev)
- `http://localhost:5173` (Vite legacy)
- `http://localhost:4173` (Vite preview)
- `http://localhost:3000` (Vercel dev)
- `http://localhost:3001` (Vercel dev alt)
- `http://127.0.0.1:*` (localhost variants)

## ✅ Verification Checklist

- [x] Removed hardcoded CORS from vercel.json
- [x] Created centralized CORS utility
- [x] Updated all API files to use dynamic CORS
- [x] Fixed Vite proxy port mismatch
- [x] Added consistent environment detection
- [x] No linting errors
- [ ] Tested localhost (run `vercel dev` + `npm run dev`)
- [ ] Tested production (deploy and verify)

## 🎯 Key Improvements

1. **Dynamic CORS**: Works for both localhost and production without code changes
2. **Centralized Logic**: All CORS handling in one place (`utils/env.ts`)
3. **Environment Detection**: Consistent detection across the app
4. **Port Alignment**: Vite proxy matches Vercel dev default port
5. **Flexible Origins**: Easy to add new allowed origins via environment variable

## 📚 Next Steps

1. **Test Locally**: Run both servers and verify API calls work
2. **Deploy to Production**: `vercel --prod` and test production endpoints
3. **Monitor**: Check browser console for any CORS errors
4. **Custom Origins**: Add any additional domains to `ALLOWED_ORIGINS` if needed

## 🔍 Troubleshooting

### If localhost still has CORS errors:
1. Ensure `vercel dev` is running on port 3000
2. Check browser console for exact error message
3. Verify `utils/env.ts` is being imported correctly

### If production has CORS errors:
1. Check `ALLOWED_ORIGINS` environment variable in Vercel Dashboard
2. Verify the origin matches exactly (including protocol and port)
3. Check browser console for exact error message

### If API returns HTML instead of JSON:
1. Check `vercel.json` rewrite rules (should exclude `/api/*`)
2. Verify API files are in `api/` directory
3. Check Vercel deployment logs for routing errors

