# Stack Auth Setup Guide

## ✅ Your Stack Auth Configuration

**Project ID**: `ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5`  
**Project Name**: `crimson-hat-56079696`  
**JWKS URL**: https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json

## Environment Variables Setup

### For Local Development (.env.local)

Create a `.env.local` file in the project root with:

```bash
# Database
DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require

# Stack Auth (Vite requires VITE_ prefix for client-side)
VITE_STACK_PROJECT_ID=ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5
VITE_STACK_PUBLISHABLE_CLIENT_KEY=REDACTED_STACK_PUBLISHABLE_KEY

# Stack Auth Server Key (server-side only, no VITE_ prefix)
STACK_SECRET_SERVER_KEY=REDACTED_STACK_SECRET_KEY

# Stack Auth JWKS URL (for JWT verification)
STACK_AUTH_JWKS_URL=https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json
```

### For Vercel Production

Go to **Vercel Dashboard → Settings → Environment Variables** and add:

| Variable | Value | Environments |
|----------|-------|--------------|
| `DATABASE_URL` | `postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require` | ✅ All |
| `VITE_STACK_PROJECT_ID` | `ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5` | ✅ All |
| `VITE_STACK_PUBLISHABLE_CLIENT_KEY` | `REDACTED_STACK_PUBLISHABLE_KEY` | ✅ All |
| `STACK_SECRET_SERVER_KEY` | `REDACTED_STACK_SECRET_KEY` | ✅ All |
| `STACK_AUTH_JWKS_URL` | `https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json` | ✅ All |

**Important**: 
- Variables starting with `VITE_` are exposed to the browser (client-side)
- Variables without `VITE_` are server-side only (API routes)
- `STACK_SECRET_SERVER_KEY` should NEVER have `VITE_` prefix (security)

## Current Status

✅ **Database**: Connected (DATABASE_URL configured)  
⚠️ **Stack Auth**: Configured but not yet integrated into the app  
✅ **Current Auth**: Using `X-User-Email` header (working, but less secure)

## Next Steps

### Option 1: Keep Current Auth (Quick)
- ✅ Already working
- ✅ No code changes needed
- ⚠️ Less secure (email-based header)

### Option 2: Integrate Stack Auth (Recommended)
- ✅ Proper JWT authentication
- ✅ Better security
- ⚠️ Requires code changes

If you want to integrate Stack Auth, I can help you:
1. Install `@stackframe/stack` package
2. Update authentication flow
3. Replace `X-User-Email` header with JWT tokens
4. Update API endpoints to verify JWT tokens

## Verification

To verify your Stack Auth setup:

1. **Check JWKS endpoint**:
   ```bash
   curl https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json
   ```
   Should return JSON with keys (already verified ✅)

2. **Check environment variables**:
   - Local: Check `.env.local` file exists
   - Production: Check Vercel Dashboard → Environment Variables

3. **Test database connection**:
   ```bash
   curl http://localhost:3000/api/health
   ```
   Should show database status

## Database Connection Status

Your `DATABASE_URL` is configured. To check if it's connected:

1. **In Browser Console**: Look for `✅ Database available, loading from Neon...`
2. **Test Health Endpoint**: `curl http://localhost:3000/api/health`
3. **Try Creating a Product**: If it saves, database is connected ✅

