# Production Fix Plan - Prioritized Action Items

This document outlines the step-by-step plan to make the application production-ready.

---

## 🔴 Phase 1: Critical Security Fixes (Week 1) - **MUST DO FIRST**

### 1.1 Implement Authentication System
**Priority:** P0 - Blocking  
**Effort:** 2-3 days  
**Files to Modify:**
- Create `utils/auth.ts` - Authentication utilities
- Create `api/auth.ts` - Auth API endpoint
- Modify `App.tsx` - Use real auth
- Modify `api/woocommerce-proxy.ts` - Add auth middleware
- Modify `api/send-email.ts` - Add auth middleware
- Modify `backend/server.js` - Add auth middleware

**Implementation:**
```typescript
// utils/auth.ts
import { sign, verify } from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE_THIS_IN_PRODUCTION';

export interface AuthToken {
  userId: string;
  email: string;
  role: string;
  exp: number;
}

export function generateToken(user: { id: string; email: string; role: string }): string {
  return sign(
    { userId: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

export function verifyToken(token: string): AuthToken | null {
  try {
    return verify(token, JWT_SECRET) as AuthToken;
  } catch {
    return null;
  }
}

// Middleware for API routes
export function requireAuth(req: VercelRequest): AuthToken | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  return verifyToken(token);
}
```

**Tasks:**
- [ ] Set up JWT authentication
- [ ] Create login endpoint
- [ ] Create user registration (if needed)
- [ ] Add auth middleware to all API endpoints
- [ ] Update frontend to use JWT tokens
- [ ] Store tokens in HTTP-only cookies (not localStorage)
- [ ] Implement token refresh mechanism

---

### 1.2 Remove Credentials from localStorage
**Priority:** P0 - Blocking  
**Effort:** 1 day  
**Files to Modify:**
- `components/DataContext.tsx` - Move credentials to server-side
- `components/Settings.tsx` - API to save settings server-side
- Create `api/settings.ts` - Settings API endpoint
- `utils/storage.ts` - Remove credential storage

**Implementation:**
```typescript
// api/settings.ts - Store settings server-side only
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const auth = requireAuth(req);
  if (!auth) return res.status(401).json({ error: 'Unauthorized' });
  
  if (req.method === 'GET') {
    // Fetch settings from database for authenticated user
    const settings = await getSettingsFromDB(auth.userId);
    // Return only non-sensitive settings
    return res.json({
      general: settings.general,
      woocommerce: { storeUrl: settings.woocommerce?.storeUrl }, // Don't return keys
      email: { provider: settings.email?.provider } // Don't return credentials
    });
  }
  
  if (req.method === 'POST') {
    // Store sensitive credentials in database (encrypted)
    await saveSettingsToDB(auth.userId, req.body);
    return res.json({ success: true });
  }
}
```

**Tasks:**
- [ ] Create server-side settings storage API
- [ ] Encrypt sensitive credentials in database
- [ ] Remove credentials from client-side storage
- [ ] Update all components to use settings API
- [ ] Use HTTP-only cookies for session

---

### 1.3 Add Rate Limiting
**Priority:** P0 - Blocking  
**Effort:** 1 day  
**Files to Modify:**
- `api/woocommerce-proxy.ts`
- `api/send-email.ts`
- `backend/server.js`

**Implementation:**
```typescript
// Use Vercel's rate limiting or add custom implementation
import { rateLimit } from './middleware/rateLimit';

// In each API endpoint
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  keyGenerator: (req) => {
    const auth = requireAuth(req);
    return auth?.userId || req.headers['x-forwarded-for'] || 'unknown';
  }
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Apply rate limiting
  await limiter(req, res);
  
  // ... rest of handler
}
```

**Tasks:**
- [ ] Add rate limiting middleware
- [ ] Configure per-endpoint limits
- [ ] Add rate limit headers to responses
- [ ] Set up rate limit error handling
- [ ] Test rate limiting behavior

---

### 1.4 Add Input Validation
**Priority:** P0 - Blocking  
**Effort:** 1 day  
**Files to Modify:**
- `api/woocommerce-proxy.ts`
- `api/send-email.ts`
- `backend/server.js`

**Implementation:**
```bash
npm install zod
```

```typescript
// utils/validation.ts
import { z } from 'zod';

export const WooCommerceProxySchema = z.object({
  storeUrl: z.string()
    .url('Invalid store URL')
    .refine(url => url.startsWith('https://'), 'Store URL must use HTTPS'),
  consumerKey: z.string()
    .min(10, 'Consumer key too short')
    .max(100, 'Consumer key too long')
    .regex(/^ck_[a-z0-9]+$/i, 'Invalid consumer key format'),
  consumerSecret: z.string()
    .min(10, 'Consumer secret too short')
    .max(100, 'Consumer secret too long')
    .regex(/^cs_[a-z0-9]+$/i, 'Invalid consumer secret format'),
  endpoint: z.string()
    .startsWith('/', 'Endpoint must start with /')
    .regex(/^\/[a-z0-9\/\-_]*$/i, 'Invalid endpoint format')
    .refine(endpoint => !endpoint.includes('..'), 'Path traversal not allowed'),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']).optional(),
  data: z.any().optional()
});

// Usage in API handler
const validation = WooCommerceProxySchema.safeParse(req.body);
if (!validation.success) {
  return res.status(400).json({
    error: 'Validation failed',
    details: validation.error.errors
  });
}
```

**Tasks:**
- [ ] Install validation library (Zod)
- [ ] Create schemas for all API inputs
- [ ] Add validation to all endpoints
- [ ] Sanitize inputs (prevent XSS, SQL injection)
- [ ] Add validation error responses

---

### 1.5 Fix CORS Configuration
**Priority:** P0 - Blocking  
**Effort:** 0.5 day  
**Files to Modify:**
- `backend/server.js`
- `vercel.json`

**Implementation:**
```javascript
// backend/server.js
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.) in development only
    if (!origin && process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }
    
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400 // 24 hours
}));
```

**Tasks:**
- [ ] Configure CORS properly
- [ ] Use environment variables for allowed origins
- [ ] Test CORS in production
- [ ] Update vercel.json if needed

---

### 1.6 Remove Hardcoded Credentials
**Priority:** P0 - Blocking  
**Effort:** 0.5 day  
**Files to Modify:**
- `App.tsx:278`

**Implementation:**
```typescript
// ❌ Remove this:
const isAdminLogin = email === 'admin@wooinventory.com' && password === 'Demo123!';

// ✅ Replace with API call:
const loginResponse = await fetch('/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password })
});

if (loginResponse.ok) {
  const { token } = await loginResponse.json();
  // Store token in HTTP-only cookie via API
  await fetch('/api/auth/set-cookie', {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ token })
  });
}
```

**Tasks:**
- [ ] Remove hardcoded credentials
- [ ] Create proper login API endpoint
- [ ] Implement password hashing (bcrypt)
- [ ] Use environment variables for any test accounts

---

## 🟠 Phase 2: Infrastructure (Week 2)

### 2.1 Implement Database Integration
**Priority:** P0 - Blocking  
**Effort:** 3-4 days  
**Files to Create/Modify:**
- Create `utils/db/products.ts` - Product database operations
- Create `utils/db/purchaseOrders.ts` - PO database operations
- Create `utils/db/vendors.ts` - Vendor database operations
- Modify `components/DataContext.tsx` - Use database instead of localStorage
- Modify `lib/neon.ts` - Add connection pooling

**Implementation:**
```typescript
// utils/db/products.ts
import { sql } from '@/lib/neon';
import type { Product } from '@/components/DataContext';

export async function getProducts(userId: string): Promise<Product[]> {
  const rows = await sql`
    SELECT * FROM products 
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;
  return rows.map(mapRowToProduct);
}

export async function createProduct(userId: string, product: Omit<Product, 'id'>): Promise<Product> {
  const [row] = await sql`
    INSERT INTO products (
      user_id, name, sku, buy_price, sale_price, vendor,
      reorder_level, low_stock_threshold, warehouses,
      track_inventory, product_type
    )
    VALUES (
      ${userId}, ${product.name}, ${product.sku}, ${product.buyPrice},
      ${product.salePrice}, ${product.vendor}, ${product.reorderLevel},
      ${product.lowStockThreshold}, ${JSON.stringify(product.warehouses)},
      ${product.trackInventory}, ${product.productType || 'simple'}
    )
    RETURNING *
  `;
  return mapRowToProduct(row);
}
```

**Tasks:**
- [ ] Create database utility functions for each entity
- [ ] Implement CRUD operations
- [ ] Add database migrations
- [ ] Add connection pooling
- [ ] Migrate existing localStorage data (if any)
- [ ] Update DataContext to use database
- [ ] Add database error handling
- [ ] Add database transaction support

---

### 2.2 Add Database Connection Validation
**Priority:** P1  
**Effort:** 0.5 day  
**Files to Modify:**
- `lib/neon.ts`

**Implementation:**
```typescript
// lib/neon.ts
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await sql`SELECT 1 as health_check`;
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

// Call on app initialization
export async function initializeDatabase(): Promise<void> {
  const isConnected = await checkDatabaseConnection();
  if (!isConnected) {
    throw new Error('Cannot connect to database. Please check VITE_DATABASE_URL environment variable.');
  }
  console.log('✅ Database connection established');
}
```

---

### 2.3 Set Up Error Logging
**Priority:** P1  
**Effort:** 1 day  
**Files to Modify:**
- Install Sentry
- Modify `components/ErrorBoundary.tsx`
- Create `utils/logger.ts`

**Implementation:**
```bash
npm install @sentry/react @sentry/tracing
```

```typescript
// main.tsx
import * as Sentry from '@sentry/react';

if (import.meta.env.PROD) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    integrations: [new Sentry.BrowserTracing()],
    tracesSampleRate: 0.1, // 10% of transactions
  });
}
```

**Tasks:**
- [ ] Install Sentry
- [ ] Configure Sentry
- [ ] Add error boundaries
- [ ] Add error logging to API endpoints
- [ ] Set up alerts in Sentry
- [ ] Test error reporting

---

### 2.4 Enhance Health Checks
**Priority:** P1  
**Effort:** 0.5 day  
**Files to Modify:**
- `api/health.ts`

**Implementation:**
```typescript
// api/health.ts
import { checkDatabaseConnection } from '@/lib/neon';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const checks = {
    database: await checkDatabase(),
    timestamp: new Date().toISOString()
  };
  
  const allHealthy = checks.database.status === 'ok';
  
  return res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'healthy' : 'degraded',
    checks,
    version: process.env.npm_package_version || 'unknown'
  });
}
```

---

## 🟡 Phase 3: Testing & Quality (Week 3)

### 3.1 Set Up Testing Framework
**Priority:** P1  
**Effort:** 1 day  
**Install:**
```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

**Create `vitest.config.ts`:**
```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.ts'
  }
});
```

**Tasks:**
- [ ] Install testing dependencies
- [ ] Configure Vitest
- [ ] Set up test utilities
- [ ] Create test helpers
- [ ] Add test scripts to package.json

---

### 3.2 Write Critical Tests
**Priority:** P1  
**Effort:** 2-3 days  

**Test Categories:**
1. **Unit Tests:**
   - `utils/woocommerce.ts` - API functions
   - `utils/validation.ts` - Input validation
   - `utils/formatting.ts` - Formatting utilities

2. **Integration Tests:**
   - API endpoints (`api/*.ts`)
   - Database operations
   - Authentication flow

3. **Component Tests:**
   - Critical components (Login, Products, Dashboard)
   - Form validation
   - User interactions

**Example Test:**
```typescript
// tests/utils/woocommerce.test.ts
import { describe, it, expect, vi } from 'vitest';
import { validateWooConfig } from '@/utils/woocommerce';

describe('validateWooConfig', () => {
  it('should validate correct configuration', () => {
    const result = validateWooConfig({
      storeUrl: 'https://example.com',
      consumerKey: 'ck_test123',
      consumerSecret: 'cs_test123'
    });
    expect(result.valid).toBe(true);
  });
  
  it('should reject invalid URLs', () => {
    const result = validateWooConfig({
      storeUrl: 'not-a-url',
      consumerKey: 'ck_test',
      consumerSecret: 'cs_test'
    });
    expect(result.valid).toBe(false);
    expect(result.error).toContain('URL');
  });
});
```

**Target Coverage:** 70% minimum

---

### 3.3 Enable TypeScript Strict Mode
**Priority:** P2  
**Effort:** 1 day  
**Files to Modify:**
- `tsconfig.json`

**Implementation:**
```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "strictBindCallApply": true,
    "strictPropertyInitialization": true,
    "noImplicitThis": true,
    "alwaysStrict": true
  }
}
```

**Tasks:**
- [ ] Enable strict mode
- [ ] Fix all TypeScript errors
- [ ] Add type assertions where needed
- [ ] Update type definitions

---

## 🔵 Phase 4: Monitoring & Operations (Week 4)

### 4.1 Set Up CI/CD Pipeline
**Priority:** P1  
**Effort:** 1 day  
**Create `.github/workflows/ci.yml`:**
```yaml
name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check
      - run: npm run test
      - run: npm run build
```

**Tasks:**
- [ ] Create GitHub Actions workflow
- [ ] Add linting step
- [ ] Add type checking step
- [ ] Add testing step
- [ ] Add build step
- [ ] Configure deployment

---

### 4.2 Document Deployment Process
**Priority:** P2  
**Effort:** 0.5 day  
**Create `DEPLOYMENT.md`:**
- Step-by-step deployment instructions
- Environment variable checklist
- Rollback procedures
- Post-deployment verification

---

### 4.3 Add Security Headers
**Priority:** P1  
**Effort:** 0.5 day  
**Files to Modify:**
- `vercel.json`

**Implementation:**
```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-XSS-Protection",
          "value": "1; mode=block"
        },
        {
          "key": "Strict-Transport-Security",
          "value": "max-age=31536000; includeSubDomains"
        },
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';"
        }
      ]
    }
  ]
}
```

---

## 📅 Timeline Summary

| Phase | Duration | Critical Path |
|-------|----------|---------------|
| Phase 1: Security | 1 week | ✅ YES |
| Phase 2: Infrastructure | 1 week | ✅ YES |
| Phase 3: Testing | 1 week | ⚠️ Recommended |
| Phase 4: Operations | 1 week | ⚠️ Recommended |
| **Total** | **4 weeks** | |

---

## 🚨 Blockers

**DO NOT DEPLOY** until these are complete:
1. ✅ Authentication implemented
2. ✅ Credentials removed from localStorage
3. ✅ Rate limiting added
4. ✅ Input validation added
5. ✅ Database integration complete

---

## 📝 Progress Tracking

Use this to track your progress:

### Phase 1: Security
- [ ] 1.1 Authentication System
- [ ] 1.2 Remove Credentials from localStorage
- [ ] 1.3 Rate Limiting
- [ ] 1.4 Input Validation
- [ ] 1.5 CORS Configuration
- [ ] 1.6 Remove Hardcoded Credentials

### Phase 2: Infrastructure
- [ ] 2.1 Database Integration
- [ ] 2.2 Database Connection Validation
- [ ] 2.3 Error Logging
- [ ] 2.4 Health Checks

### Phase 3: Testing
- [ ] 3.1 Testing Framework
- [ ] 3.2 Write Tests (70% coverage)
- [ ] 3.3 TypeScript Strict Mode

### Phase 4: Operations
- [ ] 4.1 CI/CD Pipeline
- [ ] 4.2 Deployment Documentation
- [ ] 4.3 Security Headers

---

**Status:** 🔴 Not Started  
**Next Action:** Begin Phase 1.1 - Implement Authentication System

