# Vercel Serverless Functions for Woo Inventory

This directory contains Vercel serverless functions that handle server-side processing for the Woo Inventory app.

## ✅ Implemented Functions

### 1. **WooCommerce Proxy** (`/api/woocommerce-proxy.ts`)

Proxies WooCommerce API requests to bypass CORS restrictions.

**Usage:**
```typescript
const response = await fetch('/api/woocommerce-proxy', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    storeUrl: 'https://yourstore.com',
    consumerKey: 'ck_...',
    consumerSecret: 'cs_...',
    endpoint: '/products',
    method: 'GET'
  })
});
```

### 2. **WooCommerce Test** (`/api/woocommerce-test.ts`)

Tests WooCommerce credentials without fetching products.

**Usage:**
```typescript
const response = await fetch('/api/woocommerce-test', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    storeUrl: 'https://yourstore.com',
    consumerKey: 'ck_...',
    consumerSecret: 'cs_...'
  })
});
```

### 3. **Health Check** (`/api/health.ts`)

Simple health check endpoint to verify API is running.

**Usage:**
```typescript
const response = await fetch('/api/health');
// Returns: { status: 'ok', timestamp: '...', platform: 'Vercel Serverless' }
```

## Setup Instructions

### Step 1: Create Function Files

Functions go in `/api` directory with `.ts` extension.

### Step 2: Install Dependencies

```bash
npm install @vercel/node
npm install nodemailer  # For email
npm install axios       # For HTTP requests
```

### Step 3: Add Environment Variables

In Vercel dashboard, add:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `SETTINGS_ENCRYPTION_KEY` (32-byte key for encrypting WooCommerce + email secrets)

To generate a key:

```bash
openssl rand -base64 32
```

### Step 4: Deploy

Push to Git and Vercel will automatically deploy functions.

## Example Function

Create `/api/send-email.ts`:

```typescript
import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from 'nodemailer';
import { sql } from '../lib/neon';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { to, subject, html, userId } = req.body;

    // Get user's SMTP settings from Neon database
    const settings = await sql`
      SELECT smtp_host, smtp_port, smtp_user, smtp_password
      FROM user_settings
      WHERE user_id = ${userId}
      LIMIT 1
    `;

    if (!settings || settings.length === 0) {
      return res.status(400).json({ error: 'SMTP not configured' });
    }

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: settings[0].smtp_host,
      port: settings[0].smtp_port,
      secure: settings[0].smtp_port === 465,
      auth: {
        user: settings[0].smtp_user,
        pass: settings[0].smtp_password
      }
    });

    // Send email
    await transporter.sendMail({
      from: settings.smtp_user,
      to,
      subject,
      html
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Email send error:', error);
    return res.status(500).json({ error: 'Failed to send email' });
  }
}
```

## Security Best Practices

1. **Validate User ID**: Always verify the user making the request
2. **Use Authentication**: Check authentication tokens (JWT, sessions, etc.)
3. **Rate Limiting**: Prevent abuse (Vercel has built-in DDoS protection)
4. **Input Validation**: Sanitize all inputs
5. **Error Handling**: Don't expose sensitive info

## Testing Locally

Use Vercel CLI to test functions locally:

```bash
# Install Vercel CLI
npm install -g vercel

# Run dev server
vercel dev

# Test function
curl -X POST http://localhost:3000/api/send-email \
  -H "Content-Type: application/json" \
  -d '{"to":"test@example.com","subject":"Test","html":"<p>Test</p>","userId":"user-123"}'
```

## Migration from Express Backend

If migrating from the `/backend` folder:

1. **Email endpoint**: Move to `/api/send-email.ts`
2. **WooCommerce proxy**: Move to `/api/woocommerce.ts`
3. **Update frontend**: Change fetch URLs from `http://localhost:3001` to `/api/endpoint`

## Optional: Keep Express Backend

You can keep the Express backend for local development:

1. Use Express backend locally
2. Use serverless functions in production
3. Abstract API calls behind a service layer

Example service layer:

```typescript
// /utils/api.ts
const API_BASE = import.meta.env.VITE_APP_ENV === 'production' 
  ? '/api'  // Vercel serverless
  : 'http://localhost:3001';  // Express backend

export async function sendEmail(data: EmailData) {
  const response = await fetch(`${API_BASE}/send-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return response.json();
}
```

## Cost Considerations

**Vercel Free Tier:**
- 100GB bandwidth
- 100GB-hours function execution
- 1000 invocations per day

**Vercel Pro ($20/month):**
- Unlimited bandwidth
- 1000GB-hours function execution
- Unlimited invocations

Most small businesses will fit in the free tier.

## Monitoring

View function logs in Vercel dashboard:
1. Go to your project
2. Click "Deployments"
3. Select a deployment
4. Click "Functions" tab
5. View logs and metrics

## Alternative: Supabase Edge Functions

Instead of Vercel functions, you can use Supabase Edge Functions:

1. Deploy to Supabase
2. Write functions in Deno (TypeScript)
3. Integrated with Supabase Auth
4. Also has generous free tier

See: https://supabase.com/docs/guides/functions

## Need Help?

- Vercel Functions Docs: https://vercel.com/docs/functions
- Nodemailer Docs: https://nodemailer.com
- WooCommerce API Docs: https://woocommerce.github.io/woocommerce-rest-api-docs/

## 🚀 Current Stack

The app now uses:
- ✅ **Neon PostgreSQL** - Free serverless database
- ✅ **Vercel Serverless Functions** - API endpoints deployed automatically
- ✅ **Vercel Hosting** - Frontend React app hosting

## 📦 Migration from Supabase

This app was migrated from Supabase to Neon + Vercel:
- **Before**: Supabase ($10/month) + Vercel (free)
- **After**: Neon (free) + Vercel (free) = **$0/month**

### Key Changes:
1. Replaced `@supabase/supabase-js` with `@neondatabase/serverless`
2. Converted Express backend to Vercel serverless functions
3. Updated `/lib/supabase.ts` → `/lib/neon.ts`
4. Database schema remains compatible (PostgreSQL)
