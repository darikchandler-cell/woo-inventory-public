# API Routing Fix - Summary

## Issue
Production API routes return 404 even though:
- ✅ API functions are being built correctly (confirmed via `vercel inspect`)
- ✅ Rewrite pattern excludes `/api/*` routes: `/((?!api/).*)`
- ✅ API files have correct structure with `export default async function handler`

## Configuration Applied

### vercel.json
```json
{
  "version": 2,
  "devCommand": null,
  "builds": [
    {
      "src": "package.json",
      "use": "@vercel/static-build",
      "config": {
        "distDir": "dist"
      }
    },
    {
      "src": "api/**/*.ts",
      "use": "@vercel/node"
    }
  ],
  "rewrites": [
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ],
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [
        { "key": "Access-Control-Allow-Credentials", "value": "true" },
        { "key": "Access-Control-Allow-Origin", "value": "https://inv.backyardlandscapesupply.com" },
        { "key": "Access-Control-Allow-Methods", "value": "GET,POST,PUT,DELETE,OPTIONS" },
        { "key": "Access-Control-Allow-Headers", "value": "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, X-User-Email, Authorization" }
      ]
    }
  ]
}
```

## Current Status

- ✅ Rewrite pattern correctly excludes `/api/*` (returns 404 instead of HTML)
- ✅ API functions built successfully
- ❌ API routes still return 404 (routing issue, not rewrite issue)

## Next Steps

The rewrite configuration is correct per Vercel documentation. The remaining issue appears to be with how Vercel routes API functions when using explicit `builds` configuration. This may require:

1. Checking Vercel project settings for routing configuration
2. Verifying API file structure matches Vercel's expectations exactly
3. Testing if removing explicit builds and using auto-detection works better
4. Checking Vercel deployment logs for routing errors

## Testing

- Production: `curl https://woo-inventory-qhea1q0ye-makersdarik.vercel.app/api/health` → Returns 404
- Localhost: `vercel dev` runs Vite instead of serving API (expected, handled by proxy)

