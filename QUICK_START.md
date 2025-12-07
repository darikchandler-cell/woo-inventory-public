# Quick Start Guide

## 🚀 Localhost Development

### Step 1: Create `.env.local`

```bash
# Create .env.local file
cat > .env.local << 'EOF'
DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@host.neon.tech/dbname?sslmode=require
EOF
```

**Get your connection string from:**
- https://console.neon.tech → Your Project → Connection Details

### Step 2: Start Development Servers

**Option A: Use the startup script (Recommended)**
```bash
./start-dev.sh
```

**Option B: Manual start (2 terminals)**

Terminal 1:
```bash
npm run dev:vercel
# OR: vercel dev
```

Terminal 2:
```bash
npm run dev
```

### Step 3: Open Browser

- Frontend: http://localhost:5173
- API: http://localhost:3000

### ✅ Verify It's Working

1. Open http://localhost:5173
2. Open browser DevTools (F12) → Console
3. Should see: `✅ Database connection verified`
4. Should NOT see: `❌ Database availability check failed` or `500 Internal Server Error`

---

## 🌐 Production Deployment

### Pre-Deployment Checklist

1. **Set Environment Variables in Vercel:**
   - Go to: Vercel Dashboard → Your Project → Settings → Environment Variables
   - Add: `DATABASE_URL` = your Neon connection string
   - Enable for: Production, Preview, Development

2. **Verify Database Schema:**
   - Run `database/schema.sql` in your Neon database
   - Verify all tables exist

3. **Deploy:**
   ```bash
   vercel --prod
   ```

### Post-Deployment Verification

1. **Test Health Endpoint:**
   ```bash
   curl https://your-app.vercel.app/api/health
   ```
   Should return: `{"status":"ok",...}`

2. **Check Browser Console:**
   - Open production URL
   - Open DevTools (F12) → Console
   - Should NOT see any 500 errors
   - Should NOT see "Database not configured"

3. **Check Vercel Logs:**
   - Vercel Dashboard → Your Project → Functions → Logs
   - Look for any errors

### 📋 Full Production Checklist

See `PRODUCTION_CHECK.md` for detailed verification steps.

---

## 🐛 Troubleshooting

### Localhost: Still Getting 500 Errors?

1. **Check `vercel dev` is running:**
   ```bash
   curl http://localhost:3000/api/health
   ```
   Should return JSON, not "Connection refused"

2. **Check `.env.local` exists:**
   ```bash
   cat .env.local
   ```
   Should show your `DATABASE_URL`

3. **Check DATABASE_URL format:**
   - Must end with `?sslmode=require`
   - Must be valid PostgreSQL connection string

### Production: Getting 500 Errors?

1. **Check Vercel Environment Variables:**
   - Vercel Dashboard → Settings → Environment Variables
   - Verify `DATABASE_URL` is set for Production

2. **Check Vercel Function Logs:**
   - Vercel Dashboard → Functions → Logs
   - Look for "DATABASE_URL not configured" or connection errors

3. **Test Database Connection:**
   ```bash
   psql "your-connection-string" -c "SELECT 1;"
   ```

4. **Verify Database is Active:**
   - Neon Dashboard → Check database status
   - Free tier databases may be paused

### Still Having Issues?

- See `LOCALHOST_FIX.md` for detailed localhost troubleshooting
- See `PRODUCTION_CHECK.md` for detailed production troubleshooting

---

## 📚 Additional Resources

- `LOCALHOST_FIX.md` - Detailed localhost setup and troubleshooting
- `PRODUCTION_CHECK.md` - Production deployment verification
- `README.md` - Full project documentation

