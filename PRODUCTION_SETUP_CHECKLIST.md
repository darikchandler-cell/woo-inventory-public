# Production Setup Checklist

## ✅ Required Configuration

### 1. Database Setup (REQUIRED)

✅ **You already have a Neon database** - Skip to Step 2

#### Step 1: Verify Database Schema
Since you already have a database, verify all tables exist:
1. In Neon dashboard, open **SQL Editor**
2. Run this query:
   ```sql
   SELECT table_name FROM information_schema.tables 
   WHERE table_schema = 'public'
   ORDER BY table_name;
   ```
3. Should show these 8 tables:
   - `users`
   - `products`
   - `purchase_orders`
   - `vendors`
   - `warehouses`
   - `inventory_adjustments`
   - `sales_data`
   - `user_settings`

#### Step 2: Run Migration (if not already done)
If `purchase_orders` table doesn't have `received_by` and `received_at` columns:
1. Open Neon SQL Editor
2. Copy contents of `/database/migration_001_add_po_received_fields.sql`
3. Paste and click **"Run"**
4. Verify columns exist:
   ```sql
   SELECT column_name FROM information_schema.columns 
   WHERE table_name = 'purchase_orders' 
   AND column_name IN ('received_by', 'received_at');
   ```

---

### 2. Vercel Environment Variables (REQUIRED)

Go to: **Vercel Dashboard → Your Project → Settings → Environment Variables**

#### Required Variables:

| Variable | Value | Environments | Description |
|----------|-------|--------------|-------------|
| `DATABASE_URL` | `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require` | ✅ Production<br>✅ Preview<br>✅ Development | Neon database connection string |

#### Optional Variables (Recommended):

| Variable | Value | Environments | Description |
|----------|-------|--------------|-------------|
| `ALLOWED_ORIGINS` | `https://yourdomain.com,https://www.yourdomain.com` | ✅ Production<br>✅ Preview<br>✅ Development | Comma-separated list of allowed origins for CORS |
| `STACK_AUTH_PROJECT_ID` | `ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5` | ✅ Production<br>✅ Preview<br>✅ Development | Stack Auth project ID (for future auth integration) |
| `STACK_AUTH_JWKS_URL` | `https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json` | ✅ Production<br>✅ Preview<br>✅ Development | Stack Auth JWKS endpoint (for JWT verification) |

**Example `ALLOWED_ORIGINS`**:
```
https://inv.backyardlandscapesupply.com,https://www.inv.backyardlandscapesupply.com
```

**Note**: If `ALLOWED_ORIGINS` is not set, defaults to:
- `https://inv.backyardlandscapesupply.com`
- `http://localhost:5173`
- `http://localhost:4173`

**Stack Auth Integration**:
- Project ID: `ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5`
- Project Name: `crimson-hat-56079696`
- JWKS URL: [https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json](https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json)
- **Note**: Currently using `X-User-Email` header for auth. Stack Auth integration can be added later for proper JWT-based authentication.

---

### 3. App Configuration (In-App Settings)

These are configured **inside the app** after deployment, NOT in environment variables:

#### Email Configuration (Optional but Recommended)
1. Deploy app to Vercel
2. Go to **Settings → Email** tab
3. Choose provider:
   - **AWS SES**: Enter Access Key ID, Secret Access Key, Region
   - **Zoho Mail**: Enter SMTP host, port, username, password
4. Click **"Test Email"** to verify

#### WooCommerce Configuration (Optional)
1. Go to **Settings → WooCommerce** tab
2. Enter:
   - **Store URL**: Your WooCommerce store URL
   - **Consumer Key**: From WooCommerce → Settings → Advanced → REST API
   - **Consumer Secret**: From WooCommerce → Settings → Advanced → REST API
3. Click **"Test Connection"** to verify

---

## 🚀 Deployment Steps

### Step 1: Set Environment Variables
1. Go to Vercel Dashboard → Your Project → Settings → Environment Variables
2. Add `DATABASE_URL` with your Neon connection string
3. (Optional) Add `ALLOWED_ORIGINS` with your production domain(s)
4. Ensure they're enabled for **Production**, **Preview**, and **Development**

### Step 2: Deploy to Vercel
```bash
# If using Git (recommended)
git push origin main

# Or deploy directly
vercel --prod
```

### Step 3: Verify Database Connection
1. After deployment, visit: `https://your-app.vercel.app/api/health`
2. Should return:
   ```json
   {
     "status": "ok",
     "database": "connected",
     "timestamp": "..."
   }
   ```

### Step 4: Configure App Settings
1. Login to your app
2. Go to **Settings → Email** and configure email
3. Go to **Settings → WooCommerce** and configure WooCommerce (if needed)

---

## ✅ Post-Deployment Verification

### 1. Database Connection
- [ ] Visit `/api/health` - should show `"database": "connected"`
- [ ] Try creating a product - should save to database
- [ ] Check Neon dashboard - should see data in tables

### 2. Email Functionality
- [ ] Go to Settings → Email
- [ ] Configure email provider (AWS SES or Zoho)
- [ ] Click "Test Email" - should receive test email
- [ ] Try sending a PO email - should work

### 3. WooCommerce Integration (if using)
- [ ] Go to Settings → WooCommerce
- [ ] Enter credentials and test connection
- [ ] Go to Products → Click "Sync" - should fetch products
- [ ] Go to Dashboard → Click sales sync - should sync orders

### 4. Purchase Orders
- [ ] Create a new PO
- [ ] Receive the PO
- [ ] Verify inventory updated
- [ ] Check database - PO status should be "Delivered"

### 5. Inventory Tracking
- [ ] Create a product
- [ ] Adjust inventory
- [ ] Receive a PO
- [ ] Sync WooCommerce sales
- [ ] Verify all changes persist to database

---

## 🔧 Troubleshooting

### Database Connection Issues

**Error**: `DATABASE_URL not configured`
- **Fix**: Add `DATABASE_URL` environment variable in Vercel
- **Verify**: Check Vercel Dashboard → Settings → Environment Variables

**Error**: `Database table does not exist`
- **Fix**: Run `/database/schema.sql` in Neon SQL Editor
- **Verify**: Check Neon dashboard → SQL Editor → Run:
  ```sql
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema = 'public';
  ```

**Error**: `Database connection failed`
- **Fix**: Verify connection string is correct
- **Check**: Connection string format: `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require`
- **Verify**: Neon database is active (not paused)

### Email Issues

**Error**: `Unauthorized` or `401`
- **Fix**: Make sure you're logged in (email API requires authentication)
- **Check**: Browser console for errors

**Error**: `Email was rejected` (AWS SES)
- **Fix**: Verify sender email in AWS SES console
- **Check**: AWS SES → Verified identities

**Error**: `SMTP connection failed` (Zoho)
- **Fix**: Verify SMTP host, port, username, password
- **Check**: Zoho requires "From" email to match username

### CORS Issues

**Error**: `CORS policy blocked`
- **Fix**: Add your domain to `ALLOWED_ORIGINS` environment variable
- **Format**: `https://yourdomain.com,https://www.yourdomain.com`
- **Note**: No spaces, comma-separated

---

## 📋 Quick Reference

### Environment Variables Summary

**Required**:
- `DATABASE_URL` - Neon PostgreSQL connection string

**Optional**:
- `ALLOWED_ORIGINS` - Comma-separated list of allowed origins

**NOT Required** (configured in-app):
- Email credentials (AWS SES or Zoho)
- WooCommerce credentials

### Database Tables Required

1. `users` - User accounts
2. `products` - Product catalog
3. `purchase_orders` - Purchase orders
4. `vendors` - Vendor list
5. `warehouses` - Warehouse locations
6. `inventory_adjustments` - Inventory change logs
7. `sales_data` - WooCommerce sales data
8. `user_settings` - User preferences and credentials

### API Endpoints

- `/api/health` - Health check (verifies database connection)
- `/api/data` - All data operations (products, POs, vendors, etc.)
- `/api/send-email` - Email sending
- `/api/woocommerce-proxy` - WooCommerce API proxy

---

## 🎯 Minimum Setup for Production

**Since you already have a database**:

**Absolute minimum to get running**:
1. ✅ Verify `DATABASE_URL` is set in Vercel (should already be set)
2. ✅ Verify database schema is complete (check tables exist)
3. ✅ Run migration if `purchase_orders` missing `received_by`/`received_at` columns
4. ✅ Deploy to Vercel

**Recommended additions**:
5. ✅ Set `ALLOWED_ORIGINS` in Vercel (for CORS)
6. ✅ Configure email in app settings (after deployment)
7. ✅ Configure WooCommerce in app settings (if using)
8. ⚠️ (Optional) Integrate Stack Auth for proper JWT authentication (see `STACK_AUTH_INTEGRATION.md`)

---

## 📞 Support

If you encounter issues:
1. Check Vercel function logs: Vercel Dashboard → Your Project → Functions
2. Check Neon database logs: Neon Dashboard → Your Project → Logs
3. Check browser console for client-side errors
4. Verify all environment variables are set correctly

---

## ✅ Final Checklist

Before going live:
- [x] Database exists (Neon - already configured)
- [ ] `DATABASE_URL` verified in Vercel (should already be set)
- [ ] Database schema verified (all 8 tables exist)
- [ ] Migration run (if `purchase_orders` missing `received_by`/`received_at`)
- [ ] `ALLOWED_ORIGINS` set in Vercel (recommended)
- [ ] App deployed to Vercel
- [ ] `/api/health` returns `"database": "connected"`
- [ ] Email configured and tested (in app settings)
- [ ] WooCommerce configured (if using, in app settings)
- [ ] Test creating a product
- [ ] Test creating a PO
- [ ] Test receiving a PO
- [ ] Test inventory adjustment
- [ ] Verify data persists after page refresh
- [ ] (Optional) Stack Auth integration (see `STACK_AUTH_INTEGRATION.md`)

**Status**: ✅ Ready for production once all items checked!

**Note**: Stack Auth is configured but not yet integrated. Current `X-User-Email` header auth works for production. Stack Auth integration can be added later if needed.

