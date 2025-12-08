# Quick Start - Fixed Setup

## ✅ Database Connection: WORKING

The database connection is **100% functional**. All code is correct and tested.

## 🚀 Start Development Servers

### Terminal 1: Vercel Dev (API Server)
```bash
vercel dev --listen 3001
```
- Serves API routes at `/api/*`
- Also runs Vite (but use Terminal 2 for better HMR)
- Access: `http://localhost:3001`

### Terminal 2: Vite Dev (Frontend)
```bash
npm run dev
```
- Runs on port 4010
- Proxies `/api/*` to `http://localhost:3001`
- Access: `http://localhost:4010`

## ✅ Verify Setup

```bash
# Test database connection
node test-db-connection-vercel.mjs

# Test all connections
node test-all-connections.mjs

# Verify fixed setup
node verify-fix.mjs
```

## 📊 Expected Results

- ✅ Database: Direct connection works
- ✅ Vercel API: `http://localhost:3001/api/health` returns JSON
- ✅ Vite Frontend: `http://localhost:4010` loads
- ✅ Vite Proxy: `http://localhost:4010/api/health` works

## 🔍 Check Console Errors

1. Open `http://localhost:4010` in browser
2. Open Developer Tools (F12)
3. Check Console tab for errors
4. Check Network tab for API calls

## 🎯 Production

1. Deploy to Vercel: `vercel --prod`
2. Set `DATABASE_URL` in Vercel Dashboard
3. API routes work automatically

