/**
 * Environment Detection Utilities
 * Provides consistent environment detection across the application
 */

/**
 * Check if running in development environment
 */
export function isDevelopment(): boolean {
  // Server-side: always check Node environment first
  // This prevents issues with window reference in serverless environments
  if (typeof window === 'undefined' || typeof process !== 'undefined') {
    // Server-side: check Node environment
    return process.env.NODE_ENV === 'development' || 
           process.env.VERCEL_ENV === 'development' ||
           process.env.VERCEL_ENV === 'preview';
  }
  
  // Client-side: check hostname with safety checks
  try {
    const hostname = window?.location?.hostname;
    if (!hostname) return false;
    return hostname === 'localhost' || 
           hostname === '127.0.0.1' || 
           hostname.startsWith('192.168.') ||
           hostname.startsWith('10.') ||
           hostname.endsWith('.local');
  } catch {
    return false;
  }
}

/**
 * Check if running in production environment
 */
export function isProduction(): boolean {
  return !isDevelopment();
}

/**
 * Get API base URL
 * Always uses relative path - works for both localhost (via proxy) and production
 * Note: This function is primarily for client-side use. Server-side should use '/api' directly.
 */
export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') return '/api';
  
  // Always use relative path - works for both localhost and production
  // Vite proxy handles localhost, Vercel handles production
  // Client-side code can access VITE_API_URL via import.meta.env if needed
  // For now, always use relative path which works in both environments
  return '/api';
}

/**
 * Get allowed CORS origins based on environment
 */
export function getAllowedOrigins(): string[] {
  const envOrigins = process.env.ALLOWED_ORIGINS?.split(',').map(o => o.trim()) || [];
  
  const defaultOrigins = [
    'https://inv.backyardlandscapesupply.com',
    'http://localhost:4010',
    'http://localhost:5173',
    'http://localhost:4173',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:4010',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001'
  ];
  
  // Merge environment origins with defaults, removing duplicates
  const allOriginsSet = new Set([...defaultOrigins, ...envOrigins]);
  return Array.from(allOriginsSet);
}

/**
 * Set CORS headers on response based on request origin
 */
export function setCorsHeaders(
  req: { headers: { origin?: string } },
  res: { setHeader: (key: string, value: string) => void }
): void {
  const origin = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();
  const isDev = isDevelopment();
  
  // Allow requests from allowed origins
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else if (!origin) {
    // Same-origin request (no origin header) - allow in development
    if (isDev) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
  } else if (isDev) {
    // In development, be more permissive
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Email, X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Date, X-Api-Version, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
}

