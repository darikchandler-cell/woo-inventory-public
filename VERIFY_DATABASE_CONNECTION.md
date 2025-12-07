# Database Connection Verification Guide

## Quick Verification Steps

### 1. Check Environment Variable (Local)

```bash
# Check if DATABASE_URL is set locally
echo $DATABASE_URL

# Or check .env.local file
cat .env.local | grep DATABASE_URL
```

### 2. Test Database Connection via API

After deployment, test the health endpoint:

```bash
# Replace with your Vercel URL
curl https://your-app.vercel.app/api/health
```

Expected response:
```json
{
  "status": "ok",
  "database": "connected",
  "timestamp": "2025-01-XX..."
}
```

### 3. Verify in Neon Dashboard

1. Go to [Neon Dashboard](https://console.neon.tech)
2. Select your project
3. Go to **SQL Editor**
4. Run:
   ```sql
   SELECT table_name FROM information_schema.tables 
   WHERE table_schema = 'public' 
   ORDER BY table_name;
   ```
5. Should show 8 tables:
   - `users`
   - `products`
   - `purchase_orders`
   - `vendors`
   - `warehouses`
   - `inventory_adjustments`
   - `sales_data`
   - `user_settings`

### 4. Check Migration Applied

Run in Neon SQL Editor:
```sql
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'purchase_orders' 
AND column_name IN ('received_by', 'received_at');
```

Should return 2 rows (received_by and received_at).

---

## Verification Script

I've created a verification script. To use it:

### Option 1: Run Locally (if you have DATABASE_URL in .env.local)

```bash
# Make sure you have DATABASE_URL in .env.local
node verify-db-connection.js
```

### Option 2: Test via Vercel Health Endpoint

After deployment:
1. Visit: `https://your-app.vercel.app/api/health`
2. Should show `"database": "connected"`

### Option 3: Test via App

1. Deploy app to Vercel
2. Login to app
3. Try creating a product
4. If it saves, database is connected ✅

---

## Common Issues

### Issue: "DATABASE_URL not configured"

**Fix**: 
1. Go to Vercel Dashboard → Your Project → Settings → Environment Variables
2. Verify `DATABASE_URL` exists
3. Value should be: `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require`
4. Ensure it's enabled for Production, Preview, and Development
5. Redeploy after adding/updating

### Issue: "Database table does not exist"

**Fix**:
1. Go to Neon Dashboard → SQL Editor
2. Run `/database/schema.sql`
3. Verify tables were created

### Issue: "Database connection failed"

**Fix**:
1. Check Neon database is active (not paused)
2. Verify connection string is correct
3. Check network connectivity
4. Verify SSL mode is set: `?sslmode=require`

---

## Current Setup Status

✅ **Database**: Neon (already configured)  
✅ **Connection**: Should be working if DATABASE_URL is set in Vercel  
✅ **Tables**: Verify all 8 tables exist  
✅ **Migration**: Verify `purchase_orders` has `received_by` and `received_at` columns  

---

## Next Steps

1. ✅ Verify `DATABASE_URL` is set in Vercel
2. ✅ Check database tables exist in Neon
3. ✅ Test `/api/health` endpoint after deployment
4. ✅ Test creating a product in the app
5. ✅ Verify data persists after page refresh

If all checks pass, your database is properly connected! 🎉

