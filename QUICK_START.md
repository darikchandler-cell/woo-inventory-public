# Quick Start Guide

## 🚀 Start Development Servers

### Option 1: Start Both Servers Automatically (Recommended)

```bash
npm run dev:all
```

This will:
- ✅ Start Vercel dev server on port 3001 (API)
- ✅ Start Vite dev server on port 4010 (Frontend)
- ✅ Show unified output from both servers
- ✅ Stop both servers when you press Ctrl+C

### Option 2: Start Servers Separately

**Terminal 1 - Frontend:**
```bash
npm run dev
```
Runs on: `http://localhost:4010`

**Terminal 2 - Backend:**
```bash
npm run dev:vercel
```
Runs on: `http://localhost:3001`

## ✅ Verify Everything is Working

1. **Check Frontend**: Open `http://localhost:4010` in your browser
2. **Check API Health**: 
   ```bash
   curl http://localhost:3001/api/health
   ```
   Should return JSON with database status

3. **Check Proxy**: 
   ```bash
   curl http://localhost:4010/api/health
   ```
   Should proxy to Vercel dev and return JSON

## 🔧 Troubleshooting

### Issue: 500 Error on `/api/health`

**Problem**: Vercel dev server is not running

**Solution**: 
```bash
# Start Vercel dev server
npm run dev:vercel

# Or use the combined command
npm run dev:all
```

### Issue: Connection Refused

**Problem**: Port 3001 is already in use

**Solution**:
```bash
# Find what's using port 3001
lsof -ti:3001

# Kill the process if needed
kill -9 $(lsof -ti:3001)
```

### Issue: Database Connection Fails

**Problem**: `DATABASE_URL` not set

**Solution**:
1. Check `.env.local` file exists
2. Verify `DATABASE_URL` is set:
   ```bash
   grep DATABASE_URL .env.local
   ```
3. Pull from Vercel if needed:
   ```bash
   vercel env pull .env.local
   ```

## 📝 Environment Variables

Make sure `.env.local` contains:
```bash
DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requires

- **Vite (port 4010)**: Frontend React app, serves static files, proxies `/api/*` to Vercel
- **Vercel Dev (port 3001)**: API server, handles all `/api/*` routes, connects to Neon database

## ⚠️ Important Notes

- Both servers must be running for the app to work properly
- The Vite proxy will return a 503 error if Vercel dev isn't running
- Database connection requires `DATABASE_URL` to be set
- All API calls go through the Vite proxy to Vercel dev
