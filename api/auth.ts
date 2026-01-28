/**
 * Authentication Helper for API Endpoints
 * Validates user authentication via X-User-Email header
 */

import type { VercelRequest } from '@vercel/node';
import { neon } from '@neondatabase/serverless';

// Trim any whitespace/newlines that might cause connection issues
const rawDatabaseUrl = (process.env.DATABASE_URL || '').trim();
const legacyDatabaseUrl = (process.env.VITE_DATABASE_URL || '').trim();
const connectionString = rawDatabaseUrl;
if (!connectionString && legacyDatabaseUrl) {
  console.warn('VITE_DATABASE_URL is set but ignored by the API. Set DATABASE_URL for serverless functions.');
}
if (connectionString && legacyDatabaseUrl && connectionString !== legacyDatabaseUrl) {
  console.warn('DATABASE_URL and VITE_DATABASE_URL differ. Use the same DB for local/prod logins.');
}
let sql: any = null;
if (connectionString) {
  try {
    sql = neon(connectionString);
  } catch (error) {
    console.error('Failed to initialize Neon client for auth:', error);
  }
}

/**
 * Get user email from request headers or body
 */
export function getUserEmail(req: VercelRequest): string | null {
  const email = req.headers['x-user-email'] as string || req.body?.userEmail || req.query?.userEmail;
  return email || null;
}

/**
 * Verify user exists in database and return user ID
 */
export async function verifyUser(email: string): Promise<string | null> {
  if (!sql || !email) {
    return null;
  }

  try {
    const normalizedEmail = email.toLowerCase().trim();
    const userResult = await sql`
      SELECT id FROM users WHERE LOWER(email) = ${normalizedEmail} LIMIT 1
    `;
    
    if (userResult.length > 0) {
      return userResult[0].id;
    }
    
    // User doesn't exist - this is acceptable for some endpoints (they create users)
    return null;
  } catch (error) {
    console.error('Auth verification error:', error);
    return null;
  }
}

/**
 * Authenticate request - returns user email if valid, null otherwise
 */
export async function authenticateRequest(req: VercelRequest): Promise<{ email: string; userId: string | null } | null> {
  const email = getUserEmail(req);
  
  if (!email) {
    return null;
  }

  // Basic email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return null;
  }

  // Try to verify user exists (optional - some endpoints create users)
  const userId = await verifyUser(email);
  
  return { email, userId };
}

/**
 * Rate limiting store (in-memory, resets on serverless function restart)
 * For production, use Redis or Vercel's rate limiting
 */
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

/**
 * Simple rate limiting per IP/email
 */
export function checkRateLimit(identifier: string, maxRequests: number = 100, windowMs: number = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const record = rateLimitStore.get(identifier);

  if (!record || now > record.resetTime) {
    rateLimitStore.set(identifier, { count: 1, resetTime: now + windowMs });
    return true;
  }

  if (record.count >= maxRequests) {
    return false;
  }

  record.count++;
  return true;
}

/**
 * Get rate limit identifier from request
 */
export function getRateLimitId(req: VercelRequest): string {
  const email = getUserEmail(req);
  const ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
  return email ? `email:${email}` : `ip:${ip}`;
}

