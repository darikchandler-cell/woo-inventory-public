# Database Setup Instructions

## ✅ Connection Test: SUCCESS
- Database connection verified
- All 8 required tables exist
- Ready for production use

## 🔧 Set Environment Variable in Vercel

### Step 1: Add DATABASE_URL to Vercel

1. Go to: https://vercel.com/makersdarik/woo-inventory/settings/environment-variables
2. Click **"Add New"**
3. Add:
   - **Key**: `DATABASE_URL`
   - **Value**: `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require`
   - **Environments**: ✅ Production ✅ Preview ✅ Development
4. Click **"Save"**

### Step 2: Redeploy

After adding the environment variable, redeploy:
```bash
vercel --prod
```

Or trigger a redeploy from Vercel dashboard.

## 📊 Database Status

✅ All tables exist:
- users
- products
- purchase_orders
- vendors
- warehouses
- inventory_adjustments
- sales_data
- user_settings

## 🚀 Next: Update DataContext

The DataContext still uses localStorage. It needs to be updated to use the `/api/data` endpoints.

