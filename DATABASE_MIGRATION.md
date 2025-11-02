# Database Migration: localStorage → Neon PostgreSQL

## 🎯 Goal
Migrate all data from browser localStorage to Neon PostgreSQL database so data is accessible from anywhere.

## ✅ Status: API Endpoints Created

I've created the unified data API endpoint at `/api/data/index.ts` that handles:
- ✅ Products (GET, POST, PUT, DELETE)
- ✅ Purchase Orders (GET, POST, PUT, DELETE)
- ✅ Vendors (GET, POST, PUT, DELETE)
- ✅ Warehouses (GET, POST, PUT, DELETE)
- ✅ Users (GET, POST, PUT, DELETE)
- ✅ Settings (GET, PUT)
- ✅ Inventory Adjustments (GET, POST)

## 📋 Next Steps

### 1. Set Up Neon Database Connection String

You need to get your Neon connection string from the Neon dashboard:

1. Go to https://console.neon.tech
2. Select your project
3. Click **"Connection Details"**
4. Copy the connection string (format: `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require`)

### 2. Set Environment Variable in Vercel

1. Go to your Vercel project: https://vercel.com/makersdarik/woo-inventory
2. Click **Settings** → **Environment Variables**
3. Add:
   - **Name**: `DATABASE_URL`
   - **Value**: `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:password@host.neon.tech/dbname?sslmode=require`
   - **Environments**: Production, Preview, Development
4. Click **Save**

### 3. Run Database Schema

The schema is in `/database/schema.sql`. Run it in Neon SQL Editor:

1. Go to Neon dashboard → Your project
2. Click **"SQL Editor"**
3. Copy contents of `/database/schema.sql`
4. Paste and click **"Run"**

### 4. Update DataContext

The `DataContext.tsx` still uses localStorage. It needs to be updated to:
- Check if `DATABASE_URL` is available
- Use API endpoints (`/api/data?type=products`) if database is available
- Fall back to localStorage if not

### 5. Create Migration Utility

Create a utility to migrate existing localStorage data to Neon:
- Read from localStorage
- Send to `/api/data` endpoints
- Clear localStorage after successful migration

## 🔧 Current API Structure

```
GET    /api/data?type=products
POST   /api/data?type=products        (body: product data)
PUT    /api/data?type=products        (body: { id, ...updates })
DELETE /api/data?type=products        (body: { id })

Same for: purchase-orders, vendors, warehouses, users, settings, adjustments
```

## 🔐 Authentication

Currently uses `X-User-Email` header to identify users. This is temporary.
For production, should integrate with Stack Auth or proper authentication.

## 📝 Example Usage

```typescript
// Get products
const response = await fetch('/api/data?type=products', {
  headers: {
    'X-User-Email': 'user@example.com'
  }
});
const products = await response.json();

// Create product
await fetch('/api/data?type=products', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-User-Email': 'user@example.com'
  },
  body: JSON.stringify({
    name: 'Product Name',
    sku: 'SKU123',
    buyPrice: 10.00,
    salePrice: 20.00,
    // ... other fields
  })
});
```

## ⚠️ Important Notes

1. **Connection String Required**: The API will fail without `DATABASE_URL`
2. **User Authentication**: Currently uses email header - needs proper auth
3. **Migration**: Existing localStorage data needs to be migrated
4. **Fallback**: Should maintain localStorage fallback for development

