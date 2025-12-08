# Fix Backend-Frontend Connection

## Current Issue
Vercel dev server is returning 500 errors, likely because it's not reading `.env.local` properly.

## Quick Fix

### Step 1: Stop Current Vercel Dev Server
```bash
# Find and kill the Vercel dev process
pkill -f "vercel dev"
```

### Step 2: Pull Environment Variables from Vercel
```bash
# This creates/updates .env.local with variables from Vercel
vercel env pull .env.local
```

### Step 3: Restart Vercel Dev Server
```bash
# Start Vercel dev on port 3001
vercel dev --listen 3001
```

### Step 4: In Another Terminal, Start Vite
```bash
npm run dev
```

### Step 5: Test the Connection
```bash
# Test health endpoint
curl http://localhost:3001/api/health

# Test via Vite proxy
curl http://localhost:4010/api/health
```

## Alternative: Use Combined Script

If you prefer, use the combined script (it will start Vercel on 3001):

```bash
npm run dev:all
```

## Configuration Summary

- **Frontend (Vite)**: Port 4010
- **Backend (Vercel Dev)**: Port 3001
- **Vite Proxy**: `/api/*` → `http://localhost:3001`
- **Environment**: `.env.local` (auto-loaded by Vercel dev)

## Troubleshooting

### Issue: Still getting 500 errors

1. **Check DATABASE_URL is set**:
   ```bash
   grep DATABASE_URL .env.local
   ```

2. **Verify Vercel can read it**:
   ```bash
   vercel env pull .env.local
   ```

3. **Check Vercel dev logs** for specific error messages

### Issue: Connection refused

Make sure Vercel dev is running:
```bash
lsof -ti:3001 && echo "Vercel is running" || echo "Vercel is NOT running"
```

### Issue: Port already in use

Kill the process:
```bash
kill -9 $(lsof -ti:3001)
```

