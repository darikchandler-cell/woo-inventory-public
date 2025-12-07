# Stack Auth Integration Guide

## Current Status

✅ **Stack Auth Project Configured**:
- Project ID: `ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5`
- Project Name: `crimson-hat-56079696`
- JWKS Endpoint: [https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json](https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json)

⚠️ **Current Authentication**: Using `X-User-Email` header (temporary solution)

## Integration Options

### Option 1: Keep Current Auth (Quick Start)
- ✅ Already working
- ✅ No changes needed
- ⚠️ Less secure (email-based, no JWT verification)

### Option 2: Integrate Stack Auth (Recommended for Production)
- ✅ Proper JWT-based authentication
- ✅ Better security
- ✅ User management handled by Stack Auth
- ⚠️ Requires code changes

## Stack Auth Integration Steps (If Desired)

### 1. Install Stack Auth SDK

```bash
npm install @stackframejs/stack
```

### 2. Update Environment Variables

Add to Vercel:
- `STACK_AUTH_PROJECT_ID`: `ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5`
- `STACK_AUTH_JWKS_URL`: `https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json`

### 3. Update API Authentication

Replace `api/auth.ts` to verify JWT tokens from Stack Auth:

```typescript
import { createRemoteJWKSet, jwtVerify } from 'jose';

const JWKS_URL = process.env.STACK_AUTH_JWKS_URL || 
  'https://api.stack-auth.com/api/v1/projects/ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5/.well-known/jwks.json';

const JWKS = createRemoteJWKSet(new URL(JWKS_URL));

export async function verifyStackAuthToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, JWKS);
    return {
      userId: payload.sub as string,
      email: payload.email as string,
      // Add other claims as needed
    };
  } catch (error) {
    return null;
  }
}
```

### 4. Update Frontend

Replace current login with Stack Auth:

```typescript
import { StackProvider } from '@stackframejs/stack';

// In App.tsx
<StackProvider projectId="ba8c8e6f-7a25-4cbb-ae22-147ea427a0f5">
  {/* Your app */}
</StackProvider>
```

## Current Setup (No Changes Needed)

The app currently works with:
- ✅ Database: Neon (already configured)
- ✅ Auth: `X-User-Email` header (working)
- ✅ Stack Auth: Available for future integration

**Recommendation**: Deploy with current auth, integrate Stack Auth later if needed.

