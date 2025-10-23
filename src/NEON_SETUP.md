# Neon PostgreSQL Setup Guide

This guide will help you set up Neon PostgreSQL database for your Woo Inventory app.

## 🎯 Why Neon?

- ✅ **$0/month** - Generous free tier (vs Supabase $10/month)
- ✅ **20 projects** on free tier
- ✅ **100 compute hours/month** per project
- ✅ **0.5 GB storage** per project
- ✅ **Autoscaling** - Scale to 2 vCPU, 8GB RAM
- ✅ **Built-in high availability**
- ✅ **PostgreSQL 15+** - Full PostgreSQL compatibility
- ✅ **Serverless** - Pay only for what you use

## 📦 Step 1: Create Neon Account

1. Go to [https://neon.tech](https://neon.tech)
2. Sign up with GitHub, Google, or Email
3. Verify your email (if using email signup)

## 🗄️ Step 2: Create Database

1. Click **"Create Project"**
2. Fill in project details:
   - **Project Name**: `woo-inventory` (or your choice)
   - **PostgreSQL Version**: 15 or later
   - **Region**: Choose closest to your users
     - US East (Ohio) - `us-east-2`
     - US West (Oregon) - `us-west-2`
     - Europe (Frankfurt) - `eu-central-1`
     - Asia Pacific (Singapore) - `ap-southeast-1`
3. Click **"Create Project"**

## 🔌 Step 3: Get Connection String

1. In your Neon project dashboard, click **"Connection Details"**
2. Copy the **connection string** (starts with `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=require)
   ```
   postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@host.neon.tech/dbname?sslmode=require
   ```
3. **Important**: Save this securely - you'll need it for Vercel

### Connection String Format:
```
postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresslmode=require
```

Example:
```
postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresmith:abc123xyz@ep-cool-sound-123456.us-east-2.aws.neon.tech/woo_inventory?sslmode=require
```

## 📝 Step 4: Run Database Schema

### Option A: Using Neon SQL Editor (Recommended)

1. In Neon dashboard, click **"SQL Editor"**
2. Copy the contents of `/database/schema.sql`
3. Paste into the SQL Editor
4. Click **"Run"** to execute the schema
5. Verify tables were created:
   ```sql
   SELECT table_name FROM information_schema.tables 
   WHERE table_schema = 'public';
   ```

### Option B: Using psql Command Line

```bash
# Install PostgreSQL client if needed
# macOS: brew install postgresql
# Ubuntu: sudo apt-get install postgresql-client
# Windows: Download from postgresql.org

# Connect to Neon database
psql "postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@host.neon.tech/dbname?sslmode=require"

# Run schema file
\i database/schema.sql

# Verify tables
\dt

# Exit
\q
```

### Option C: Using Database Client (DBeaver, TablePlus, etc.)

1. Open your database client
2. Create new PostgreSQL connection
3. Use connection details from Neon dashboard:
   - **Host**: `ep-cool-sound-123456.us-east-2.aws.neon.tech`
   - **Port**: `5432`
   - **Database**: `woo_inventory`
   - **User**: From connection string
   - **Password**: From connection string
   - **SSL**: Required
4. Connect and run `/database/schema.sql`

## 🚀 Step 5: Configure Vercel

### Add Environment Variables in Vercel

1. Go to your Vercel project
2. Click **"Settings"** → **"Environment Variables"**
3. Add the following:

| Name | Value | Environments |
|------|-------|-------------|
| `VITE_DATABASE_URL` | `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require` | Production, Preview, Development |
| `VITE_API_URL` | `/api` (for production) or `http://localhost:3000/api` (for dev) | Production, Preview, Development |

4. Click **"Save"**
5. Redeploy your application

### Create `.env.local` for Local Development

Create a `.env.local` file in your project root:

```bash
# Neon Database
VITE_DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@host.neon.tech/dbname?sslmode=require

# API URL (for local dev, Vercel functions run on port 3000)
VITE_API_URL=http://localhost:3000/api

# Optional: WooCommerce credentials (for testing)
VITE_WOO_URL=https://yourstore.com
VITE_WOO_KEY=ck_xxxxx
VITE_WOO_SECRET=cs_xxxxx
```

**Important**: Add `.env.local` to your `.gitignore`!

```bash
echo ".env.local" >> .gitignore
```

## 🧪 Step 6: Test Connection

### Test Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Test database connection:
   ```bash
   # Create a test script
   node -e "
   const { neon } = require('@neondatabase/serverless');
   const sql = neon(process.env.VITE_DATABASE_URL);
   sql('SELECT NOW()').then(r => console.log('✅ Connected:', r));
   "
   ```

3. Start dev server:
   ```bash
   npm run dev
   ```

4. Test API health:
   ```bash
   curl http://localhost:3000/api/health
   ```

### Test in Production

After deploying to Vercel:

1. Visit your app URL
2. Check health endpoint:
   ```
   https://your-app.vercel.app/api/health
   ```
3. Should return:
   ```json
   {
     "status": "ok",
     "message": "WooCommerce Proxy API is running",
     "timestamp": "2025-10-22T...",
     "platform": "Vercel Serverless",
     "database": "Neon PostgreSQL"
   }
   ```

## 🔐 Security Best Practices

### 1. **Never Commit Secrets**
```bash
# Always use .gitignore
echo ".env.local" >> .gitignore
echo ".env" >> .gitignore
```

### 2. **Use Environment Variables**
```typescript
// ❌ DON'T hardcode
const db = neon('postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@...');

// ✅ DO use env vars
const db = neon(import.meta.env.VITE_DATABASE_URL);
```

### 3. **Rotate Credentials Regularly**
- Go to Neon dashboard
- Click "Settings" → "Reset Password"
- Update Vercel environment variables

### 4. **Use Connection Pooling**
Neon automatically handles connection pooling - no action needed!

### 5. **Enable IP Whitelist (Optional)**
For extra security:
1. Go to Neon project settings
2. Click "IP Allow"
3. Add Vercel's IP ranges (if using static IPs)

## 📊 Monitoring & Limits

### Free Tier Limits

| Resource | Free Tier | What Happens When Exceeded |
|----------|-----------|---------------------------|
| Storage | 0.5 GB per project | Must upgrade to Pro |
| Compute Hours | 100 hrs/month per project | Database pauses until next month |
| Projects | 20 projects | Must delete old projects |
| Branches | 10 per project | Must delete unused branches |

### Monitor Usage

1. Go to Neon dashboard
2. Click your project
3. View **"Usage"** tab
4. Check:
   - Storage used
   - Compute hours consumed
   - Active connections
   - Query performance

### Optimize for Free Tier

1. **Use Autoscaling**: Database scales down when idle
2. **Enable Auto-suspend**: Pause compute after 5 minutes of inactivity
3. **Delete Unused Data**: Keep database under 0.5 GB
4. **Use Efficient Queries**: Indexed queries are faster and cheaper

## 🔄 Migration from Supabase

If you're migrating from Supabase:

### 1. Export Supabase Data

```bash
# Using Supabase CLI
supabase db dump > supabase_dump.sql

# Or using pg_dump
pg_dump "postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requirestgres:[password]@db.[project].supabase.co:5432/postgres" > supabase_dump.sql
```

### 2. Import to Neon

```bash
# Connect to Neon and import
psql "postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require" < supabase_dump.sql
```

### 3. Update Auth

Supabase has built-in auth. For Neon, you have options:

**Option A**: Keep using Supabase Auth (recommended)
- Free tier available
- Just use for auth, not database
- Update connection to point to Neon for data

**Option B**: Use Clerk/Auth0/NextAuth
- Modern auth solutions
- Easy integration
- Generous free tiers

**Option C**: Roll your own (not recommended for production)
- Use `/database/schema.sql` users table
- Hash passwords with bcrypt
- Manage sessions with JWT

## 🆘 Troubleshooting

### Error: "Connection Refused"
```
❌ Error: connect ECONNREFUSED
```

**Solution**: Check your connection string format:
```bash
# Must include sslmode=require
postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require
```

### Error: "Password authentication failed"
```
❌ Error: password authentication failed for user "..."
```

**Solution**: 
1. Go to Neon dashboard
2. Click "Reset Password"
3. Update your `.env.local` and Vercel env vars

### Error: "Database does not exist"
```
❌ Error: database "..." does not exist
```

**Solution**:
1. Check database name in connection string
2. Verify it matches Neon dashboard
3. Database name is case-sensitive!

### Error: "SSL connection required"
```
❌ Error: no pg_hba.conf entry for host
```

**Solution**: Add `?sslmode=require` to connection string

### Connection Slow or Timing Out

**Solution**:
1. Check your region - use closest to your app
2. Enable connection pooling (auto-enabled in Neon)
3. Use Vercel's Edge Functions (closer to database)

### Free Tier Compute Hours Exhausted

**Solution**:
1. Wait until next month (resets automatically)
2. Upgrade to Pro ($19/month for unlimited)
3. Optimize queries to use less compute
4. Enable auto-suspend for idle periods

## 📚 Additional Resources

- [Neon Documentation](https://neon.tech/docs)
- [Neon Vercel Integration](https://neon.tech/docs/guides/vercel)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Vercel Environment Variables](https://vercel.com/docs/environment-variables)

## ✅ Setup Checklist

- [ ] Created Neon account
- [ ] Created new project in Neon
- [ ] Copied connection string
- [ ] Ran `/database/schema.sql` in Neon SQL Editor
- [ ] Added `VITE_DATABASE_URL` to Vercel environment variables
- [ ] Created `.env.local` for local development
- [ ] Added `.env.local` to `.gitignore`
- [ ] Tested connection locally
- [ ] Deployed to Vercel
- [ ] Tested `/api/health` endpoint
- [ ] App is working! 🎉

## 🎉 You're Done!

Your Woo Inventory app is now running on:
- ✅ **Neon PostgreSQL** (Free database)
- ✅ **Vercel Hosting** (Free hosting)
- ✅ **Vercel Serverless Functions** (Free API)

**Total Monthly Cost: $0** 🎊

Need help? Check [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) or open an issue.
