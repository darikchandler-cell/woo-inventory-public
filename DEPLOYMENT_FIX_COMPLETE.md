# Production Deployment Fix - Complete

## ✅ Changes Made

### 1. Created Email Serverless Function
- **File**: `/api/send-email.ts` (NEW)
- Handles AWS SES email sending server-side
- Accepts email config and data via POST
- Returns success/error responses

### 2. Updated Email Utility
- **File**: `utils/email.ts`
- Removed direct AWS SDK import (security violation)
- Now calls `/api/send-email` serverless function
- Added environment detection for API URL

### 3. Fixed WooCommerce Proxy URLs
- **File**: `utils/woocommerce.ts`
- Replaced hardcoded `localhost:3001` with environment detection
- Uses `/api/woocommerce-proxy` in production, `localhost:3001` in development
- Updated error messages to be environment-aware

### 4. Updated Vercel Configuration
- **File**: `vercel.json`
- Changed CORS origin from `*` to `https://inv.backyardlandscapesupply.com`
- Maintains security while allowing your domain

### 5. Fixed Build Configuration
- **File**: `vite.config.ts`
- Added stable chunk naming to prevent module 404 errors
- Configured `chunkFileNames`, `entryFileNames`, `assetFileNames`

## 🚀 Next Steps

### Deploy to Vercel
1. **Commit changes**:
   ```bash
   git add .
   git commit -m "fix: resolve production deployment issues

   - Create serverless email API endpoint
   - Fix hardcoded localhost references
   - Update CORS configuration for production domain
   - Fix build chunk naming for stable deployments"
   ```

2. **Push to trigger deployment**:
   ```bash
   git push origin main
   ```

3. **Set Environment Variables in Vercel Dashboard**:
   - Go to your Vercel project settings
   - Add these environment variables:
     ```
     VITE_API_URL=/api
     AWS_SES_ACCESS_KEY_ID=your_aws_access_key
     AWS_SES_SECRET_ACCESS_KEY=your_aws_secret_key
     AWS_SES_REGION=us-east-1
     ```

### Test After Deployment
1. **Check WooCommerce Integration**:
   - Go to Settings → WooCommerce
   - Test connection with your store credentials
   - Should now use `/api/woocommerce-proxy` instead of localhost

2. **Test Email Integration**:
   - Go to Settings → Email Configuration
   - Configure AWS SES credentials
   - Send test email
   - Should now use `/api/send-email` serverless function

3. **Verify No Console Errors**:
   - Open browser dev tools
   - Check for any remaining localhost references
   - Verify no module import 404 errors

## 🔧 Troubleshooting

### If WooCommerce Still Fails
- Check Vercel function logs: `vercel logs`
- Verify `/api/woocommerce-proxy` is deployed
- Test endpoint directly: `https://your-domain.vercel.app/api/woocommerce-proxy`

### If Email Still Fails
- Check Vercel function logs: `vercel logs`
- Verify `/api/send-email` is deployed
- Test endpoint directly: `https://your-domain.vercel.app/api/send-email`
- Verify AWS SES credentials are set in Vercel environment variables

### If Module Import Errors Persist
- Clear Vercel build cache in dashboard
- Redeploy with `vercel --prod`
- Check that chunk names are stable in build output

## 📋 Rollback Plan

If issues persist:
```bash
git revert HEAD
git push origin main
```

Or use Vercel dashboard to rollback to previous deployment.
