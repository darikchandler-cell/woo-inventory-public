# Fix Vercel Dev Server Issue

## Problem

`vercel dev` is running Vite (the `dev` script) instead of just serving API routes. This causes:
- Port 3000 serves HTML (Vite) instead of JSON (API)
- Vite proxy fails because it can't reach the API
- Console errors in the browser

## Root Cause

Vercel dev automatically runs the `dev` script from `package.json` when it detects a static build setup. The `devCommand: null` in `vercel.json` isn't preventing this.

## Solutions

### Solution 1: Use Different Ports (Recommended)

Run Vercel dev on a different port that won't conflict:

```bash
# Terminal 1: Vercel dev on port 3001 (API only)
vercel dev --listen 3001

# Terminal 2: Vite on port 4010 (Frontend)
npm run dev
```

Then update `vite.config.ts` proxy to point to port 3001:
```typescript
proxy: {
  '/api': {
    target: 'http://localhost:3001',  // Changed from 3000
    // ...
  }
}
```

### Solution 2: Remove devCommand and Use API-Only Mode

Try removing the static build configuration for dev mode:

1. Create `.vercelignore` or modify `vercel.json` to skip static build in dev
2. Or use a separate `vercel.dev.json` for development

### Solution 3: Use Separate API Server Script

Create a script that only serves API routes without running Vite:

```json
{
  "scripts": {
    "dev:api": "vercel dev --listen 3000 --no-build"
  }
}
```

### Solution 4: Check .vercel Directory

The `.vercel` directory might have configuration that overrides `vercel.json`. Check:
- `.vercel/project.json`
- `.vercel/dev.json` (if exists)

## Current Test Results

From `test-all-connections.mjs`:
- ✅ Database: Working
- ✅ Environment: All variables set
- ✅ Vite: Running on 4010
- ❌ Vercel Dev: Running Vite instead of API
- ❌ Proxy: Failing because API isn't available

## Quick Fix to Test

1. **Stop Vercel dev:**
   ```bash
   pkill -f "vercel dev"
   ```

2. **Start on different port:**
   ```bash
   vercel dev --listen 3001
   ```

3. **Update vite.config.ts proxy target to 3001**

4. **Test:**
   ```bash
   curl http://localhost:3001/api/health
   ```

## Verification

After applying a fix, run the test again:
```bash
node test-all-connections.mjs
```

All 6 tests should pass.

