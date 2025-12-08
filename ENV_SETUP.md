# Environment Variables Setup Guide

## ✅ Database Connection Configuration

The database connection string works for **both localhost and production** since it connects to the same Neon PostgreSQL database.

## 📋 Localhost Development Setup

### Step 1: Create `.env.local` File

The `.env.local` file has been created with your database credentials. This file is gitignored and only used for local development.

**Location**: `/Users/workstationa/Library/CloudStorage/OneDrive-Personal/Cursor/woo-inventory/.env.local`

**Contents**:
```bash
# Neon Auth environment variables for React (Vite)
VITE_STACK_PROJECT_ID='ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5'
VITE_STACK_PUBLISHABLE_CLIENT_KEY='REDACTED_STACK_PUBLISHABLE_KEY'
STACK_SECRET_SERVER_KEY='REDACTED_STACK_SECRET_KEY'

# Database connection string (works for both localhost and production)
DATABASE_URL='postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require'
```

### Step 2: Start Development Servers

**Terminal 1 - Vite Frontend**:
```bash
npm run dev
```
Runs on: `http://localhost:5173`

**Terminal 2 - Vercel API Server**:
```bash
npm run dev:vercel
# or
vercel dev
```
Runs on: `http://localhost:3000`

The Vite dev server automatically proxies `/api/*` requests to the Vercel dev server.

### How It Works Locally

1. **Frontend (Vite)**: Reads `VITE_*` variables from `.env.local` and exposes them via `import.meta.env`
2. **Backend (Vercel Dev)**: Reads `DATABASE_URL` and `STACK_SECRET_SERVER_KEY` from `.env.local` via `process.env`
3. **Database**: Same Neon database connection for both localhost and production

## 🚀 Production Setup (Vercel)

### Environment Variables in Vercel Dashboard

Go to: **Vercel Dashboard → Your Project → Settings → Environment Variables**

Add these variables for **all environments** (Production, Preview, Development):

| Variable | Value | Environments |
|----------|-------|--------------|
| `DATABASE_URL` | `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require` | ✅ All |
| `VITE_STACK_PROJECT_ID` | `ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5` | ✅ All |
| `VITE_STACK_PUBLISHABLE_CLIENT_KEY` | `REDACTED_STACK_PUBLISHABLE_KEY` | ✅ All |
| `STACK_SECRET_SERVER_KEY` | `REDACTED_STACK_SECRET_KEY` | ✅ All |

**Important Notes**:
- Variables with `VITE_` prefix are exposed to the browser (client-side)
- Variables without `VITE_` prefix are server-side only (API routes)
- `STACK_SECRET_SERVER_KEY` should **NEVER** have `VITE_` prefix (security)

### After Adding Variables

1. **Redeploy** your application:
   ```bash
   vercel --prod
   ```
   Or trigger a redeploy from the Vercel dashboard.

2. **Verify** the connection:
   - Visit: `https://your-domain.vercel.app/api/health`
   - Should return: `{"status":"ok","checks":{"database":{"status":"ok",...}}}`

## 🔍 How Database Connection Works

### Architecture

```
┌─────────────────┐         ┌──────────────────┐         ┌──────────────┐
│   Frontend       │         │   Vercel API     │         │   Neon DB    │
│   (Vite/React)   │────────▶│   (Serverless)   │────────▶│  (PostgreSQL) │
│   localhost:5173 │         │   localhost:3000 │         │              │
└─────────────────┘         └──────────────────┘         └──────────────┘
     │                              │
     │ Reads VITE_* vars            │ Reads DATABASE_URL
     │ from .env.local              │ from .env.local
     │                              │
     └──────────────────────────────┘
```

### Connection Flow

1. **Localhost**:
   - Frontend: Vite reads `VITE_*` from `.env.local`
   - Backend: `vercel dev` reads `DATABASE_URL` from `.env.local`
   - Both connect to the same Neon database

2. **Production**:
   - Frontend: Vite build injects `VITE_*` from Vercel env vars
   - Backend: Vercel serverless functions read `DATABASE_URL` from Vercel env vars
   - Both connect to the same Neon database

### Why Same Database Works for Both

The Neon database connection string is **environment-agnostic**. It connects to:
- **Host**: `ep-solitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech`
- **Database**: `neondb`
- **SSL**: Required (`sslmode=require`)

This works from:
- ✅ Your local machine (localhost)
- ✅ Vercel serverless functions (production)
- ✅ Any environment with internet access

## ✅ Verification Steps

### Test Localhost Connection

1. Start both servers:
   ```bash
   # Terminal 1
   npm run dev
   
   # Terminal 2
   vercel dev
   ```

2. Check health endpoint:
   ```bash
   curl http://localhost:3000/api/health
   ```

3. Expected response:
   ```json
   {
     "status": "ok",
     "checks": {
       "database": {
         "status": "ok",
         "message": "Database connected and all tables exist"
       }
     }
   }
   ```

### Test Production Connection

1. Visit: `https://your-domain.vercel.app/api/health`
2. Should return the same health check response

## 🔒 Security Notes

1. **`.env.local`** is gitignored - never commit it
2. **`STACK_SECRET_SERVER_KEY`** is server-side only (no `VITE_` prefix)
3. **`DATABASE_URL`** contains credentials - keep it secure
4. **Vercel environment variables** are encrypted at rest

## 🐛 Troubleshooting

### Database Connection Fails Locally

1. **Check `.env.local` exists**:
   ```bash
   ls -la .env.local
   ```

2. **Verify `vercel dev` is running**:
   ```bash
   # Should see: "Ready! Available at http://localhost:3000"
   vercel dev
   ```

3. **Check DATABASE_URL format**:
   ```bash
   # Should start with: postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requirese Connection Fails in Production

1. **Verify Vercel environment variables**:
   - Go to Vercel Dashboard → Settings → Environment Variables
   - Ensure `DATABASE_URL` is set for all environments

2. **Check Vercel logs**:
   ```bash
   vercel logs
   ```

3. **Redeploy after adding variables**:
   ```bash
   vercel --prod
   ```

## 📚 Related Files

- `.env.local` - Local development environment variables (gitignored)
- `api/data/index.ts` - Reads `DATABASE_URL` from `process.env`
- `api/health.ts` - Health check endpoint that verifies database connection
- `vite.config.ts` - Vite configuration with API proxy setup

