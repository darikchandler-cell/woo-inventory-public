# Localhost Troubleshooting Guide

## Common Issue: 500 Error on `/api/health`

### Problem
```
GET http://localhost:4010/api/health 500 (Internal Server Error)
```

### Root Cause
The Vercel dev server is not running. The Vite dev server (port 4010) tries to proxy `/api/*` requests to `http://localhost:3000`, but if the Vercel dev server isn't running, the proxy fails.

### Solution

**Start the Vercel dev server:**

```bash
# In a separate terminal
vercel dev
```

This will:
- Start the API server on `http://localhost:3000`
- Handle all `/api/*` routes
- Read `DATABASE_URL` from `.env.local`

### Verification

1. **Check if Vercel dev is running:**
   ```bash
   curl http://localhost:3000/api/health
   ```
   
   Should return JSON (not connection refused)

2. **Check Vite dev server:**
   ```bash
   curl http://localhost:4010/api/health
   ```
   
   Should proxy to Vercel dev and return JSON

### Expected Behavior

**When Vercel dev is NOT running:**
- Health check will fail (connection refused)
- App will fall back to localStorage in development
- No error toasts shown (expected behavior)

**When Vercel dev IS running:**
- Health check will succeed
- App will use database
- Data loads from Neon PostgreSQL

### Quick Start Commands

```bash
# Terminal 1: Start Vite frontend
npm run dev

# Terminal 2: Start Vercel API server
vercel dev
```

### Health Endpoint Response

The health endpoint now always returns `200 OK` with status in JSON:

**Success:**
```json
{
  "status": "ok",
  "checks": {
    "api": { "status": "ok" },
    "database": { "status": "ok" }
  }
}
```

**Error (but still 200 OK):**
```json
{
  "status": "error",
  "checks": {
    "api": { "status": "ok" },
    "database": { "status": "error", "message": "DATABASE_URL not configured" }
  }
}
```

This prevents 500 errors and allows the frontend to gracefully handle database unavailability.

