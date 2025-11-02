# Vercel Environment Variable Setup

## Current Status

✅ You're on the **`main`** branch  
✅ Neon CLI is installed (v2.15.1)  
✅ `DATABASE_URL` already exists in Vercel (but may need updating)

## Database Connection String

```
postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

## Option 1: Update via Vercel Dashboard (Recommended)

1. Go to: https://vercel.com/makersdarik/woo-inventory/settings/environment-variables
2. Find `DATABASE_URL` for Production
3. Click **"..."** → **"Edit"** or **"Remove"** then **"Add New"**
4. Set value to the connection string above
5. Ensure it's enabled for: Production, Preview, Development
6. Click **"Save"**
7. Redeploy: Go to Deployments → Click **"..."** → **"Redeploy"**

## Option 2: Update via Vercel CLI

Since `DATABASE_URL` already exists, you need to:

1. **Remove existing** (if you want to update it):
   ```bash
   vercel env rm DATABASE_URL production
   vercel env rm DATABASE_URL preview  
   vercel env rm DATABASE_URL development
   ```

2. **Add new value**:
   ```bash
   echo "postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require" | vercel env add DATABASE_URL production
   
   echo "postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require" | vercel env add DATABASE_URL preview
   
   echo "postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require" | vercel env add DATABASE_URL development
   ```

3. **Redeploy**:
   ```bash
   vercel --prod
   ```

## Option 3: Using Neon CLI (Get Connection String)

If you want to get the connection string from Neon:

```bash
# List your Neon projects
neon projects list

# Get connection string for a specific project
neon connection-string --project-id <your-project-id>
```

## Verify Setup

After setting the environment variable:

1. **Check it exists**:
   ```bash
   vercel env ls | grep DATABASE_URL
   ```

2. **Test the API** after redeploy:
   ```bash
   curl https://inv.backyardlandscapesupply.com/api/data?type=products \
     -H "X-User-Email: test@example.com"
   ```

3. **Check logs**:
   ```bash
   vercel logs
   ```

## Current Environment Variables in Vercel

From `vercel env ls`:
- ✅ `VITE_DATABASE_URL` - Development, Preview, Production
- ✅ `DATABASE_URL` - Development, Production
- ✅ `DATABASE_URL_UNPOOLED` - Development, Production

**Note**: The API uses `DATABASE_URL` (not `VITE_DATABASE_URL`). Make sure `DATABASE_URL` has the correct connection string for Production.

## Branch Information

- **Current Branch**: `main`
- **Other branches available**:
  - `2025-10-31-e3km-1cZWZ`
  - `2025-10-31-pbth-cUvyt`
  - `2025-11-02-gt57-XuK5a`
  - `2025-11-02-ye0x-G5MPu`

**Recommendation**: Use `main` branch for production deployments.
