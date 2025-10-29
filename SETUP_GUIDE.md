# Woo Inventory - Complete Setup Guide

## 🚀 Quick Start

This guide will help you set up Woo Inventory locally and deploy to Vercel with Neon PostgreSQL.

## Prerequisites

- Node.js 18+ installed
- Git installed
- A Neon account (free at https://neon.tech)
- A Vercel account (free at https://vercel.com)

## 📋 Step 1: Environment Setup

### Create `.env.local` file

Create a `.env.local` file in the project root with:

```bash
# Neon Database Connection (get from neon.tech dashboard)
VITE_DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@ep-xxx.region.aws.neon.tech/dbname?sslmode=require

# Local API URL (points to Express backend on port 3001)
VITE_API_URL=http://localhost:3001/api

# Optional: WooCommerce Credentials for testing
# VITE_WOO_URL=https://yourstore.com
# VITE_WOO_KEY=ck_xxxxxxxxxxxxx
# VITE_WOO_SECRET=cs_xxxxxxxxxxxxx
```

**Important**: Replace the `VITE_DATABASE_URL` with your actual Neon connection string.

## 🗄️ Step 2: Neon Database Setup

### 2.1 Create Neon Account & Project

1. Go to [https://neon.tech](https://neon.tech)
2. Sign up with GitHub, Google, or Email
3. Click **"Create Project"**
4. Fill in:
   - **Project Name**: `woo-inventory`
   - **PostgreSQL Version**: 15 or later
   - **Region**: Choose closest to your users
5. Click **"Create Project"**

### 2.2 Get Connection String

1. In your Neon dashboard, click **"Connection Details"**
2. Copy the **connection string** (starts with `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=require)
3. Update your `.env.local` file with this connection string

### 2.3 Run Database Schema

1. In Neon dashboard, click **"SQL Editor"**
2. Copy the contents of `/src/database/schema.sql`
3. Paste into the SQL Editor
4. Click **"Run"** to execute the schema
5. Verify tables were created:

```sql
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';
```

You should see these tables:
- users
- products
- purchase_orders
- vendors
- warehouses
- inventory_adjustments
- sales_data
- user_settings

## 🏃‍♂️ Step 3: Start Local Development

### Option A: Using Convenience Scripts

**macOS/Linux:**
```bash
./src/start-all.sh
```

**Windows:**
```cmd
src\start-all.bat
```

### Option B: Manual Start

**Terminal 1: Backend Proxy**
```bash
cd src/backend
npm start
# Runs on http://localhost:3001
```

**Terminal 2: Frontend**
```bash
npm run dev
# Runs on http://localhost:3000
```

## 🧪 Step 4: Test Locally

1. Visit http://localhost:3000
2. Login with demo credentials:
   - Email: `admin@wooinventory.com`
   - Password: `Demo123!`
3. Test all features:
   - ✅ Dashboard loads with demo data
   - ✅ Add/edit/delete products
   - ✅ Create purchase orders
   - ✅ Manage vendors
   - ✅ Export reports (PDF)
   - ✅ Settings (WooCommerce config)
   - ✅ Mobile responsiveness

## ☁️ Step 5: Deploy to Vercel

### 5.1 Prepare for Deployment

The project is already configured with:
- ✅ `vercel.json` - Deployment configuration
- ✅ Serverless functions in `/src/api/`
- ✅ Environment variable templates

### 5.2 Deploy via Vercel Dashboard

1. Go to [https://vercel.com](https://vercel.com)
2. Sign up and connect your Git provider
3. Click **"New Project"**
4. Import your repository
5. Configure:
   - **Framework**: Vite
   - **Build Command**: `cd src && npm run build`
   - **Output Directory**: `src/dist`
   - **Install Command**: `npm install && cd src && npm install`
6. Add environment variables:
   - `VITE_DATABASE_URL`: Your Neon connection string
   - `VITE_API_URL`: `/api`
7. Click **"Deploy"**

### 5.3 Deploy via Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel

# Production deploy
vercel --prod
```

## 🧪 Step 6: Test Production

### Test API Endpoints

```bash
# Health check
curl https://your-app.vercel.app/api/health

# Should return:
# {
#   "status": "ok",
#   "message": "WooCommerce Proxy API is running",
#   "platform": "Vercel Serverless",
#   "database": "Neon PostgreSQL"
# }
```

### Test App Features

1. Visit your Vercel app URL
2. Login with demo credentials
3. Verify all features work:
   - ✅ Dashboard loads
   - ✅ Products management
   - ✅ Purchase orders
   - ✅ Vendors management
   - ✅ Reports export
   - ✅ Settings configuration
   - ✅ Mobile responsiveness

## 🔧 Troubleshooting

### Issue: Build fails on Vercel
**Solution**: Check that paths in `vercel.json` are correct. The build command should be `cd src && npm run build`.

### Issue: API calls fail in production
**Solution**: Verify `VITE_API_URL` is set to `/api` and serverless functions are in `/src/api/` directory.

### Issue: Database connection fails
**Solution**: 
- Verify `VITE_DATABASE_URL` includes `?sslmode=require`
- Check Neon project is not paused (free tier auto-suspends)
- Test connection in Neon SQL Editor

### Issue: WooCommerce sync not working
**Solution**: 
- Verify backend is running (local) or serverless functions deployed (production)
- Check CORS configuration
- Verify WooCommerce REST API is enabled
- Test credentials with `/api/woocommerce-test` endpoint

## 💰 Cost Breakdown

| Service | Tier | Cost |
|---------|------|------|
| Vercel Hosting | Free (Hobby) | $0/month |
| Vercel Serverless Functions | Free (100GB-hrs) | $0/month |
| Neon PostgreSQL | Free (0.5GB, 100 compute hrs) | $0/month |
| **Total** | | **$0/month** |

## 🎉 You're Done!

Your Woo Inventory app is now running on:
- ✅ **Frontend**: Vercel (Free)
- ✅ **API**: Vercel Serverless Functions (Free)
- ✅ **Database**: Neon PostgreSQL (Free)

**Total Monthly Cost: $0** 🎊

## 📚 Next Steps

- Set up continuous deployment (auto-deploy on Git push)
- Configure staging environment
- Set up automated testing
- Implement user authentication
- Add more features based on feedback

## 📞 Support

If you run into issues:
1. Check the troubleshooting section above
2. Review `/src/TROUBLESHOOTING.md`
3. Check Vercel deployment logs
4. Review Neon database logs

Enjoy your new inventory management system! 🚀



