# 🚀 Database Environment Setup - Quick Start

## ✅ Status: Configured for Localhost & Production

Your database connection is now configured to work in **both localhost and production** using the same Neon PostgreSQL database.

## 📁 Files Created

1. **`.env.local`** - Local development environment variables (gitignored)
2. **`.env.example`** - Template for other developers
3. **`ENV_SETUP.md`** - Comprehensive setup guide

## 🏃 Quick Start

### For Localhost Development

1. **Start Vite frontend** (Terminal 1):
   ```bash
   npm run dev
   ```
   → Runs on `http://localhost:5173`

2. **Start Vercel API server** (Terminal 2):
   ```bash
   npm run dev:vercel
   ```
   → Runs on `http://localhost:3000`

3. **Verify connection**:
   ```bash
   curl http://localhost:3000/api/health
   ```
   → Should return: `{"status":"ok","checks":{"database":{"status":"ok"...}}}`

### For Production (Vercel)

1. **Add environment variables** in Vercel Dashboard:
   - Go to: **Settings → Environment Variables**
   - Add all variables from `.env.local` (see `ENV_SETUP.md` for details)

2. **Redeploy**:
   ```bash
   vercel --prod
   ```

## 🔑 Environment Variables

### Required Variables

| Variable | Purpose | Where Used |
|----------|---------|------------|
| `DATABASE_URL` | Neon PostgreSQL connection | Backend API (`api/*`) |
| `VITE_STACK_PROJECT_ID` | Stack Auth project ID | Frontend (React) |
| `VITE_STACK_PUBLISHABLE_CLIENT_KEY` | Stack Auth client key | Frontend (React) |
| `STACK_SECRET_SERVER_KEY` | Stack Auth server key | Backend API (if using Stack Auth) |

### Current Values

All values are configured in `.env.local` and ready to use:

- ✅ `DATABASE_URL` - Neon database connection string
- ✅ `VITE_STACK_PROJECT_ID` - Stack Auth project ID
- ✅ `VITE_STACK_PUBLISHABLE_CLIENT_KEY` - Stack Auth publishable key
- ✅ `STACK_SECRET_SERVER_KEY` - Stack Auth secret key

## 🔍 How It Works

### Localhost Flow

```
┌─────────────┐         ┌──────────────┐         ┌──────────┐
│   Vite     │         │  Vercel Dev │         │   Neon   │
│  :5173     │────────▶│    :3000    │────────▶│   DB     │
└─────────────┘         └──────────────┘         └──────────┘
     │                        │
     │ Reads .env.local       │ Reads .env.local
     │ VITE_* vars            │ DATABASE_URL
```

### Production Flow

```
┌─────────────┐         ┌──────────────┐         ┌──────────┐
│   Vercel    │         │  Vercel API   │         │   Neon   │
│   Frontend  │────────▶│  (Serverless)│────────▶│   DB     │
└─────────────┘         └──────────────┘         └──────────┘
     │                        │
     │ Vercel env vars        │ Vercel env vars
     │ VITE_* (build-time)   │ DATABASE_URL (runtime)
```

## ✅ Verification Checklist

### Localhost
- [ ] `.env.local` file exists
- [ ] `npm run dev` starts Vite on port 5173
- [ ] `vercel dev` starts API on port 3000
- [ ] `/api/health` returns `{"status":"ok"}`
- [ ] Frontend can make API calls successfully

### Production
- [ ] All environment variables added to Vercel
- [ ] Variables set for all environments (Production, Preview, Development)
- [ ] Application redeployed after adding variables
- [ ] `/api/health` endpoint returns `{"status":"ok"}`
- [ ] Database operations work in production

## 🐛 Troubleshooting

### "DATABASE_URL not configured" Error

**Localhost**:
- Check `.env.local` exists: `ls -la .env.local`
- Verify `vercel dev` is running
- Restart `vercel dev` after creating `.env.local`

**Production**:
- Check Vercel Dashboard → Environment Variables
- Ensure `DATABASE_URL` is set for all environments
- Redeploy: `vercel --prod`

### Connection Timeout

- Verify Neon database is active (check Neon dashboard)
- Check connection string format (should start with `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=require)
- Ensure SSL is enabled (`sslmode=require`)

## 📚 More Information

- **Full Setup Guide**: See `ENV_SETUP.md`
- **Stack Auth Setup**: See `STACK_AUTH_SETUP.md`
- **Database Schema**: See `database/schema.sql`

## 🎯 Next Steps

1. ✅ Environment variables configured
2. ⏭️ Test database connection locally
3. ⏭️ Deploy to production with Vercel env vars
4. ⏭️ Verify production database connection

---

**Last Updated**: Environment variables configured for both localhost and production
**Database**: Neon PostgreSQL (same connection for both environments)

