/**
 * Unified Data API - Vercel Serverless Function
 * Handles all database operations for products, purchase orders, vendors, warehouses, etc.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { decryptSecret, encryptSecret } from '../utils/crypto';

// Inline CORS headers function to avoid module resolution issues
function setCorsHeaders(
  req: { headers: { origin?: string } },
  res: { setHeader: (key: string, value: string) => void }
): void {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'https://inv.backyardlandscapesupply.com',
    'http://localhost:4010', 'http://localhost:5173', 'http://localhost:4173',
    'http://localhost:3000', 'http://localhost:3001',
    'http://127.0.0.1:4010', 'http://127.0.0.1:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:3001'
  ];
  const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development' || process.env.VERCEL_ENV === 'preview';
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else if (!origin && isDev) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (isDev) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Email, X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Date, X-Api-Version, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
}

// Get database URL from environment variables
// Vercel uses DATABASE_URL (server-only). Do not rely on VITE_DATABASE_URL here.
// Trim any whitespace/newlines that might cause connection issues.
const rawDatabaseUrl = (process.env.DATABASE_URL || '').trim();
const legacyDatabaseUrl = (process.env.VITE_DATABASE_URL || '').trim();
const connectionString = rawDatabaseUrl;

// Helper to conditionally log (only in development)
const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development';
const devLog = (...args: any[]) => {
  if (isDev) console.log(...args);
};
const devError = (...args: any[]) => {
  if (isDev) console.error(...args);
};

if (!connectionString) {
  devError('⚠️ DATABASE_URL environment variable is not set');
  devError('⚠️ Please set DATABASE_URL in Vercel project settings');
  devError('⚠️ Format: postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:password@host.neon.tech/dbname?sslmode=require');
}
if (!connectionString && legacyDatabaseUrl) {
  devError('⚠️ VITE_DATABASE_URL is set but ignored by the API. Set DATABASE_URL for serverless functions.');
}
if (connectionString && legacyDatabaseUrl && connectionString !== legacyDatabaseUrl) {
  devError('⚠️ DATABASE_URL and VITE_DATABASE_URL differ. Use the same DB for local/prod logins.');
}

// Lazy initialization of database client (prevents FUNCTION_INVOCATION_FAILED)
let sql: any = null;
function getSqlClient() {
  if (!connectionString) {
    return null;
  }
  if (!sql) {
    try {
      sql = neon(connectionString);
    } catch (error) {
      devError('❌ Failed to initialize Neon client:', error);
      return null;
    }
  }
  return sql;
}

// Helper to get or create user by email (case-insensitive)
async function getOrCreateUser(email: string): Promise<string> {
  const sqlClient = getSqlClient();
  if (!sqlClient) {
    throw new Error('Database client not initialized. DATABASE_URL is not configured.');
  }
  
  // Normalize email to lowercase for consistent matching
  const normalizedEmail = email.toLowerCase().trim();
  
  // Use case-insensitive matching
  // Cast parameter to text to help PostgreSQL determine the type
  let userResult = await sqlClient`
    SELECT id FROM users WHERE LOWER(email) = ${normalizedEmail}::text LIMIT 1
  `;
  
  if (userResult.length === 0) {
    devLog(`🆕 Creating new user in database: ${normalizedEmail}`);
    const userName = normalizedEmail.split('@')[0];
    const tempHash = `temp_hash_${Date.now()}`;
    const newUser = await sqlClient`
      INSERT INTO users (email, password_hash, name, role)
      VALUES (${normalizedEmail}::text, ${tempHash}::text, ${userName}::text, 'user'::text)
      RETURNING id
    `;
    devLog(`✅ User created with ID: ${newUser[0].id}`);
    return newUser[0].id;
  }
  
  devLog(`✅ User found in database: ${normalizedEmail}, ID: ${userResult[0].id}`);
  return userResult[0].id;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers dynamically based on origin
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  
  // Log all incoming requests for debugging - EXTENSIVE LOGGING
  const relevantHeaders = Object.keys(req.headers).filter(h => 
    h.toLowerCase().includes('user') || 
    h.toLowerCase().includes('content') ||
    h.toLowerCase().includes('x-')
  );
  console.log('[API] ========== REQUEST RECEIVED ==========');
  console.log('[API] Method:', req.method);
  console.log('[API] URL:', req.url);
  console.log('[API] Query:', JSON.stringify(req.query));
  console.log('[API] Has Body:', !!req.body);
  console.log('[API] Body Type:', typeof req.body);
  console.log('[API] Body Preview:', typeof req.body === 'string' 
    ? req.body.substring(0, 500) 
    : JSON.stringify(req.body || {}).substring(0, 500));
  console.log('[API] Relevant Headers:', relevantHeaders);
  console.log('[API] X-User-Email (lower):', req.headers['x-user-email']);
  console.log('[API] X-User-Email (upper):', req.headers['X-User-Email']);
  console.log('[API] Content-Type:', req.headers['content-type']);
  console.log('[API] All Headers:', JSON.stringify(req.headers, null, 2).substring(0, 1000));
  console.log('[API] ======================================');

  // CRITICAL: Parse request body if it's a string (Vercel may send body as string)
  console.log('[API] ========== BODY PARSING ==========');
  console.log('[API] Raw req.body type:', typeof req.body);
  console.log('[API] Raw req.body value:', req.body);
  console.log('[API] Raw req.body stringified:', JSON.stringify(req.body));
  console.log('[API] Raw req.body length:', typeof req.body === 'string' ? req.body.length : 'N/A');
  
  let parsedBody = req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      parsedBody = JSON.parse(req.body);
      console.log('[API] ✅ Parsed body from string successfully');
      console.log('[API] Parsed body:', JSON.stringify(parsedBody, null, 2));
      console.log('[API] Has email:', !!parsedBody?.email);
      console.log('[API] Has userEmail:', !!parsedBody?.userEmail);
      devLog('📦 Parsed body from string:', { hasEmail: !!parsedBody?.email, email: parsedBody?.email });
    } catch (e) {
      devError('Failed to parse request body:', e);
      console.error('[API ERROR] Body parse failed:', { error: String(e), bodyPreview: req.body.substring(0, 200) });
    }
  } else if (req.body && typeof req.body === 'object') {
    // Body is already an object
    parsedBody = req.body;
    console.log('[API] ✅ Body is already object');
    console.log('[API] Parsed body:', JSON.stringify(parsedBody, null, 2));
    console.log('[API] Has email:', !!parsedBody?.email);
    console.log('[API] Has userEmail:', !!parsedBody?.userEmail);
    devLog('📦 Body is already object:', { hasEmail: !!parsedBody?.email, email: parsedBody?.email });
  } else {
    // Body might be undefined or null
    parsedBody = req.body || {};
    console.log('[API] ⚠️ Body was empty/null, using empty object');
    console.log('[API] Final parsedBody:', JSON.stringify(parsedBody, null, 2));
    devLog('📦 Body was empty/null, using empty object');
  }
  console.log('[API] ===================================');
  
  // SPECIAL HANDLING: For user creation (POST /users), extract email from body FIRST
  // This allows us to use the email for authentication even though user doesn't exist yet
  const isUserCreationPost = req.method === 'POST' && req.query.type === 'users';
  let userCreationEmail: string | null = null;
  if (isUserCreationPost) {
    // DIRECT FIX: Extract email using the most aggressive method possible
    // Try parsedBody first (most reliable)
    if (parsedBody && typeof parsedBody === 'object') {
      userCreationEmail = parsedBody.email || parsedBody.userEmail || parsedBody.Email || parsedBody.UserEmail || null;
    }
    
    // If not found, try parsing raw body string
    if (!userCreationEmail && typeof req.body === 'string' && req.body.trim()) {
      try {
        const directParse = JSON.parse(req.body);
        userCreationEmail = directParse.email || directParse.userEmail || directParse.Email || directParse.UserEmail || null;
      } catch (e) {
        // If JSON parse fails, try regex extraction from string
        const emailRegex = /"email"\s*:\s*"([^"]+@[^"]+)"/i;
        const match = req.body.match(emailRegex);
        if (match && match[1]) {
          userCreationEmail = match[1];
        } else {
          // Try userEmail field
          const userEmailRegex = /"userEmail"\s*:\s*"([^"]+@[^"]+)"/i;
          const userEmailMatch = req.body.match(userEmailRegex);
          if (userEmailMatch && userEmailMatch[1]) {
            userCreationEmail = userEmailMatch[1];
          }
        }
      }
    }
    
    // If still not found, try req.body as object (Vercel might have parsed it differently)
    if (!userCreationEmail && req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      userCreationEmail = (req.body as any).email || (req.body as any).userEmail || null;
    }
    
    if (userCreationEmail) {
      userCreationEmail = String(userCreationEmail).toLowerCase().trim();
      console.log('[API] ✅ User creation email extracted:', userCreationEmail);
    } else {
      console.error('[API] ❌ User creation: NO EMAIL FOUND', {
        parsedBodyType: typeof parsedBody,
        parsedBodyKeys: parsedBody ? Object.keys(parsedBody) : [],
        rawBodyType: typeof req.body,
        rawBodyPreview: typeof req.body === 'string' ? req.body.substring(0, 500) : JSON.stringify(req.body || {}).substring(0, 500)
      });
    }
  }

  // Check headers in multiple ways - Vercel may normalize headers differently
  const headerKeys = Object.keys(req.headers);
  const xUserEmailLower = req.headers['x-user-email'] as string;
  const xUserEmailUpper = req.headers['X-User-Email'] as string;
  const xUserEmailAnyCase = headerKeys.find(k => k.toLowerCase() === 'x-user-email') 
    ? (req.headers[headerKeys.find(k => k.toLowerCase() === 'x-user-email')!] as string)
    : null;
  
  // Also check parsed body for userEmail (fallback if headers are stripped by proxy/CDN)
  const bodyUserEmail = parsedBody?.userEmail || parsedBody?.email;
  
  // Also check query parameter as additional fallback
  const queryUserEmail = req.query?.userEmail as string;
  
  // Try all methods to get email
  // For user creation, prioritize the email from the user data being created
  let userEmail = userCreationEmail || xUserEmailLower || xUserEmailUpper || xUserEmailAnyCase || bodyUserEmail || queryUserEmail;
  
  // CRITICAL: If user creation and still no email, try one more time with fresh parse
  if (!userEmail && isUserCreationPost) {
    console.log('[API] User creation - last resort email extraction attempt');
    // Try to get email from any possible source - be very aggressive
    let lastResortEmail: string | null = null;
    
    // Try parsedBody first
    if (parsedBody?.email) lastResortEmail = parsedBody.email;
    else if (parsedBody?.userEmail) lastResortEmail = parsedBody.userEmail;
    
    // Try raw body string parse
    if (!lastResortEmail && typeof req.body === 'string' && req.body.trim()) {
      try {
        const directParse = JSON.parse(req.body);
        lastResortEmail = directParse.email || directParse.userEmail || null;
      } catch (e) {
        // Try regex extraction as absolute last resort
        const emailMatch = req.body.match(/"email"\s*:\s*"([^"]+)"/i) || req.body.match(/"userEmail"\s*:\s*"([^"]+)"/i);
        if (emailMatch && emailMatch[1]) {
          lastResortEmail = emailMatch[1];
          console.log('[API] Extracted email via regex from body string:', lastResortEmail);
        }
      }
    }
    
    // Try req.body directly if it's an object
    if (!lastResortEmail && req.body && typeof req.body === 'object') {
      lastResortEmail = (req.body as any).email || (req.body as any).userEmail || null;
    }
    
    if (lastResortEmail) {
      userEmail = String(lastResortEmail).toLowerCase().trim();
      console.log('[API SUCCESS] Last resort email extraction worked:', userEmail);
    } else {
      console.error('[API ERROR] Last resort failed - no email found anywhere:', {
        parsedBody,
        parsedBodyKeys: parsedBody ? Object.keys(parsedBody) : [],
        reqBodyType: typeof req.body,
        reqBody: typeof req.body === 'string' ? req.body.substring(0, 1000) : JSON.stringify(req.body || {}).substring(0, 1000),
        url: req.url,
        query: req.query
      });
    }
  }
  
  // LAST RESORT: Try to extract from URL if it's in the query string but not parsed correctly
  if (!userEmail && req.url) {
    const urlMatch = req.url.match(/[?&]userEmail=([^&]+)/i);
    if (urlMatch) {
      userEmail = decodeURIComponent(urlMatch[1]);
      devLog('🔍 Extracted email from URL:', userEmail);
    }
  }
  
  // Note: Special case for user creation is handled AFTER logging, before final error check
  
  // #region agent log
  devLog('🔍 API: Checking user email header', {
    hasXUserEmailLower: !!xUserEmailLower,
    xUserEmailLower,
    hasXUserEmailUpper: !!xUserEmailUpper,
    xUserEmailUpper,
    xUserEmailAnyCase,
    bodyType: typeof req.body,
    bodyIsString: typeof req.body === 'string',
    parsedBodyType: typeof parsedBody,
    hasBodyUserEmail: !!parsedBody?.userEmail,
    bodyUserEmail: parsedBody?.userEmail,
    bodyEmail: parsedBody?.email,
    hasQueryUserEmail: !!queryUserEmail,
    queryUserEmail,
    userEmail,
    method: req.method,
    type: req.query.type,
    allHeaderKeys: headerKeys,
    sampleHeaders: Object.fromEntries(Object.entries(req.headers).slice(0, 10)),
    bodyPreview: typeof req.body === 'string' ? req.body.substring(0, 200) : JSON.stringify(req.body).substring(0, 200),
    queryParams: req.query
  });
  // #endregion
  
  // CRITICAL SPECIAL CASE: For user creation (POST /users), use the email from the user data being created
  // This is necessary because during initial user creation, there's no session/auth yet
  const isUserCreation = req.method === 'POST' && req.query.type === 'users';
  if (!userEmail && isUserCreation) {
    devLog('🔍 Checking special case for user creation...', {
      hasParsedBody: !!parsedBody,
      parsedBodyType: typeof parsedBody,
      parsedBodyEmail: parsedBody?.email,
      parsedBodyUserEmail: parsedBody?.userEmail,
      rawBodyType: typeof req.body,
      rawBodyPreview: typeof req.body === 'string' ? req.body.substring(0, 300) : JSON.stringify(req.body || {}).substring(0, 300)
    });
    console.log('[API DEBUG] User creation special case check:', {
      method: req.method,
      type: req.query.type,
      isUserCreation,
      hasParsedBody: !!parsedBody,
      parsedBodyKeys: parsedBody ? Object.keys(parsedBody) : [],
      parsedBodyEmail: parsedBody?.email,
      parsedBodyUserEmail: parsedBody?.userEmail,
      rawBodyType: typeof req.body
    });
    
    // Try parsedBody first
    if (parsedBody?.email) {
      userEmail = String(parsedBody.email).toLowerCase().trim();
      devLog('✅ SPECIAL CASE: Using email from parsedBody.email:', userEmail);
      console.log('[API SUCCESS] Special case worked - using email from parsedBody:', userEmail);
    }
    else if (parsedBody?.userEmail) {
      userEmail = String(parsedBody.userEmail).toLowerCase().trim();
      devLog('✅ SPECIAL CASE: Using email from parsedBody.userEmail:', userEmail);
      console.log('[API SUCCESS] Special case worked - using userEmail from parsedBody:', userEmail);
    }
    // LAST RESORT: Try to parse raw body directly if parsedBody didn't work
    else if (typeof req.body === 'string' && req.body.trim()) {
      try {
        const directParse = JSON.parse(req.body);
        if (directParse.email) {
          userEmail = String(directParse.email).toLowerCase().trim();
          devLog('✅ SPECIAL CASE: Using email from directly parsed body.email:', userEmail);
          console.log('[API SUCCESS] Special case worked - direct parse found email:', userEmail);
        } else if (directParse.userEmail) {
          userEmail = String(directParse.userEmail).toLowerCase().trim();
          devLog('✅ SPECIAL CASE: Using email from directly parsed body.userEmail:', userEmail);
          console.log('[API SUCCESS] Special case worked - direct parse found userEmail:', userEmail);
        }
      } catch (e) {
        // Ignore parse errors
      }
    }
    
    // If still no email, log detailed error
    if (!userEmail) {
      devError('❌ SPECIAL CASE FAILED: No email found anywhere for user creation', {
        parsedBody,
        parsedBodyKeys: parsedBody ? Object.keys(parsedBody) : [],
        rawBodyType: typeof req.body,
        rawBody: typeof req.body === 'string' ? req.body.substring(0, 1000) : JSON.stringify(req.body || {}).substring(0, 1000),
        url: req.url,
        queryParams: req.query
      });
      console.error('[API ERROR] Special case completely failed:', {
        parsedBody,
        rawBody: typeof req.body === 'string' ? req.body.substring(0, 1000) : JSON.stringify(req.body || {}).substring(0, 1000),
        url: req.url
      });
    }
  }
  
  // FINAL FALLBACK: For user creation, if we still can't find email but body has data, try to extract it one more time
  if (!userEmail && isUserCreationPost && parsedBody && (parsedBody.email || parsedBody.userEmail || parsedBody.name)) {
    // If body has any user data, try to get email one final time
    const finalEmail = parsedBody.email || parsedBody.userEmail;
    if (finalEmail) {
      userEmail = String(finalEmail).toLowerCase().trim();
      console.log('[API] FINAL FALLBACK: Using email from parsedBody for user creation:', userEmail);
    }
  }
  
  // ABSOLUTE LAST RESORT: For user creation POST, if body exists at all, try regex extraction
  if (!userEmail && isUserCreationPost && typeof req.body === 'string' && req.body.includes('@')) {
    const emailRegex = /["']?email["']?\s*:\s*["']([^"']+@[^"']+)["']/i;
    const match = req.body.match(emailRegex);
    if (match && match[1]) {
      userEmail = match[1].toLowerCase().trim();
      console.log('[API] ABSOLUTE LAST RESORT: Extracted email via regex:', userEmail);
    }
  }
  
  // CRITICAL FIX: For user creation, if body has ANY user data, extract email from it directly
  // This handles cases where body parsing might have failed
  if (!userEmail && isUserCreationPost) {
    // Try to get email from the user data being created - this is the email they're trying to create
    if (parsedBody && typeof parsedBody === 'object') {
      // Check all possible email fields
      const possibleEmail = parsedBody.email || parsedBody.userEmail || parsedBody.Email || parsedBody.UserEmail;
      if (possibleEmail && typeof possibleEmail === 'string' && possibleEmail.includes('@')) {
        userEmail = String(possibleEmail).toLowerCase().trim();
        console.log('[API] CRITICAL FIX: Found email in user creation body:', userEmail);
      }
    }
    
    // If still no email, try to extract from the user data object that will be created
    // The email MUST be in the body for user creation - it's the user's own email
    if (!userEmail && parsedBody && typeof parsedBody === 'object' && Object.keys(parsedBody).length > 0) {
      // Last resort: use the email from the user object being created
      // This is safe because we're creating a user with their own email
      const bodyStr = JSON.stringify(parsedBody);
      const emailMatch = bodyStr.match(/"email"\s*:\s*"([^"]+)"/i) || bodyStr.match(/"userEmail"\s*:\s*"([^"]+)"/i);
      if (emailMatch && emailMatch[1]) {
        userEmail = emailMatch[1].toLowerCase().trim();
        console.log('[API] CRITICAL FIX: Extracted email from user object:', userEmail);
      }
    }
  }
  
  if (!userEmail) {
    // #region agent log
    const errorDetails = {
      headers: headerKeys,
      xUserEmailLower,
      xUserEmailUpper,
      xUserEmailAnyCase,
      bodyType: typeof req.body,
      bodyIsString: typeof req.body === 'string',
      parsedBodyType: typeof parsedBody,
      bodyUserEmail: parsedBody?.userEmail,
      bodyEmail: parsedBody?.email,
      queryUserEmail,
      userCreationEmail,
      method: req.method,
      type: req.query.type,
      isUserCreationPost,
      allHeaders: Object.fromEntries(Object.entries(req.headers).slice(0, 30)),
      rawBody: typeof req.body === 'string' ? req.body.substring(0, 1000) : JSON.stringify(req.body || {}).substring(0, 1000),
      queryParams: req.query,
      url: req.url
    };
    devError('❌ API: 401 Unauthorized - no user email', errorDetails);
    console.error('[API ERROR] 401 - No user email found:', JSON.stringify(errorDetails, null, 2));
    // #endregion
    
    // SPECIAL CASE: For user creation, if body exists but email extraction failed, provide more helpful error
    if (isUserCreationPost) {
      return res.status(401).json({ 
        error: 'User email required',
        message: 'Authentication failed: Could not extract email from user creation request. Please ensure the request body contains an "email" field.',
        debug: isDev ? {
          ...errorDetails,
          hint: 'For user creation, the email should be in the POST body as "email" or "userEmail" field'
        } : {
          hint: 'Check that the request body contains an "email" field'
        }
      });
    }
    
    return res.status(401).json({ 
      error: 'User email required',
      message: 'Authentication failed: User email not found in headers, body, or query parameters',
      debug: isDev ? errorDetails : {
        hint: 'Check that X-User-Email header, userEmail in body, or userEmail query parameter is provided'
      }
    });
  }

  // Check if database is configured
  const sqlClient = getSqlClient();
  if (!connectionString || !sqlClient) {
    devError('❌ DATABASE_URL not configured');
    return res.status(500).json({ 
      error: 'Database not configured',
      message: 'DATABASE_URL environment variable is not set. Please configure it in Vercel project settings.',
      details: process.env.NODE_ENV === 'development' ? 'Set DATABASE_URL in .env.local or Vercel environment variables' : undefined
    });
  }

  try {
    const userId = await getOrCreateUser(userEmail);
    const dataType = req.query.type as string;

    // Update req.body with parsed body for handlers to use
    req.body = parsedBody;

    switch (req.method) {
      case 'GET':
        return handleGet(req, res, userId, dataType);
      case 'POST':
        return handlePost(req, res, userId, dataType);
      case 'PUT':
        return handlePut(req, res, userId, dataType);
      case 'DELETE':
        return handleDelete(req, res, userId, dataType);
      default:
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error: any) {
    devError('Data API error:', error);
    devError('Error stack:', error.stack);
    devError('User email:', userEmail);
    devError('Request type:', req.query.type);
    devError('Request method:', req.method);
    
    // Provide more detailed error messages
    let errorMessage = 'Database error';
    if (error.message?.includes('connection') || error.message?.includes('connect')) {
      errorMessage = 'Database connection failed. Please check your DATABASE_URL and ensure Neon database is active.';
    } else if (error.message?.includes('relation') || error.message?.includes('does not exist')) {
      errorMessage = 'Database table does not exist. Please run the schema.sql migration in Neon.';
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return res.status(500).json({ 
      error: 'Database error', 
      message: errorMessage,
      details: isDev ? error.stack : undefined
    });
  }
}

async function handleGet(req: VercelRequest, res: VercelResponse, userId: string, type: string) {
  const sqlClient = getSqlClient();
  if (!sqlClient) {
    throw new Error('Database client not initialized');
  }
  
  switch (type) {
    case 'products': {
      const products = await sqlClient`
        SELECT id, name, sku, buy_price as "buyPrice", sale_price as "salePrice",
               vendor, reorder_level as "reorderLevel", 
               low_stock_threshold as "lowStockThreshold", warehouses,
               track_inventory as "trackInventory", product_type as "productType",
               linked_to_sku as "linkedToSku", bundle_components as "bundleComponents"
        FROM products WHERE user_id = ${userId} ORDER BY created_at DESC
      `;
      return res.json(products.map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        buyPrice: Number(p.buyPrice),
        salePrice: Number(p.salePrice),
        vendor: p.vendor,
        reorderLevel: Number(p.reorderLevel),
        lowStockThreshold: Number(p.lowStockThreshold),
        warehouses: p.warehouses || {},
        trackInventory: p.trackInventory,
        productType: p.productType || 'simple',
        linkedToSku: p.linkedToSku || undefined,
        bundleComponents: p.bundleComponents || undefined
      })));
    }

    case 'purchase-orders': {
      const pos = await sqlClient`
        SELECT id, po_number as "poNumber", vendor, date, items,
               payment_terms as "paymentTerms", warehouse, status, paid,
               subtotal, tax, total, notes, received_by as "receivedBy",
               received_at as "receivedAt", created_at as "createdAt",
               updated_at as "updatedAt"
        FROM purchase_orders WHERE user_id = ${userId} ORDER BY created_at DESC
      `;
      return res.json(pos.map(po => ({
        id: po.id,
        poNumber: po.poNumber,
        vendor: po.vendor,
        date: po.date,
        items: po.items || [],
        paymentTerms: po.paymentTerms,
        warehouse: po.warehouse,
        status: po.status,
        paid: po.paid,
        subtotal: Number(po.subtotal),
        tax: Number(po.tax),
        total: Number(po.total),
        notes: po.notes || undefined,
        receivedBy: po.receivedBy || undefined,
        receivedAt: po.receivedAt || undefined
      })));
    }

    case 'vendors': {
      const vendors = await sqlClient`
        SELECT id, name, email, phone, address, total_spent as "totalSpent",
               active_pos as "activePOs"
        FROM vendors WHERE user_id = ${userId} ORDER BY created_at DESC
      `;
      return res.json(vendors.map(v => ({
        id: v.id,
        name: v.name,
        email: v.email,
        phone: v.phone || '',
        address: v.address || '',
        totalSpent: Number(v.totalSpent),
        activePOs: Number(v.activePOs)
      })));
    }

    case 'warehouses': {
      const warehouses = await sqlClient`
        SELECT id, name, location
        FROM warehouses WHERE user_id = ${userId} ORDER BY created_at DESC
      `;
      // Parse location JSON or use as-is
      return res.json(warehouses.map(w => {
        let location;
        try {
          location = typeof w.location === 'string' ? JSON.parse(w.location) : w.location;
        } catch {
          location = { address: '', city: '', state: '', zip: '', country: 'USA' };
        }
        return {
          id: w.id,
          name: w.name,
          address: location.address || '',
          city: location.city || '',
          state: location.state || '',
          zip: location.zip || '',
          country: location.country || 'USA'
        };
      }));
    }

      case 'users': {
        // Return all users - frontend will filter by current user if needed
        // For admin users, show all users; for regular users, show themselves
        const currentUserRole = await sqlClient`
          SELECT role FROM users WHERE id = ${userId} LIMIT 1
        `;
        const isAdmin = currentUserRole.length > 0 && (currentUserRole[0].role === 'admin' || currentUserRole[0].role === 'Administrator');
        
        let users;
        if (isAdmin) {
          // Admin can see all users
          users = await sqlClient`
            SELECT id, name, email, role, status, created_at
            FROM users
            ORDER BY created_at DESC
          `;
        } else {
          // Regular users see themselves and any admin users
          users = await sqlClient`
            SELECT id, name, email, role, status, created_at
            FROM users WHERE id = ${userId} OR role = 'admin' OR role = 'Administrator'
            ORDER BY created_at DESC
          `;
        }
        
        devLog(`📋 Fetching users: Found ${users.length} users (isAdmin: ${isAdmin})`);
        
        return res.json(users.map(u => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          status: u.status,
          createdAt: u.created_at
        })));
      }

    case 'settings': {
      const settings = await sqlClient`
        SELECT * FROM user_settings WHERE user_id = ${userId} LIMIT 1
      `;
      if (settings.length === 0) {
        return res.json(null);
      }
      const s = settings[0];
      let generalSettings: any = {};
      try {
        const rawGeneral = (s as any).general_settings;
        if (rawGeneral) {
          generalSettings = typeof rawGeneral === 'string' ? JSON.parse(rawGeneral) : rawGeneral;
        }
      } catch (error) {
        devError('Failed to parse general settings JSON:', error);
        generalSettings = {};
      }

      let decryptedWooKey = '';
      let decryptedWooSecret = '';
      let decryptedSmtpPassword = '';
      let decryptedSesAccessKeyId = '';
      let decryptedSesSecretAccessKey = '';

      try {
        decryptedWooKey = decryptSecret(s.woocommerce_key) || '';
        decryptedWooSecret = decryptSecret(s.woocommerce_secret) || '';
        decryptedSmtpPassword = decryptSecret(s.smtp_password) || '';
        decryptedSesAccessKeyId = decryptSecret(s.ses_access_key_id) || '';
        decryptedSesSecretAccessKey = decryptSecret(s.ses_secret_access_key) || '';
      } catch (error: any) {
        return res.status(500).json({
          error: 'Settings decryption failed',
          message: error.message || 'Unable to decrypt settings. Check SETTINGS_ENCRYPTION_KEY.'
        });
      }

      const hasSmtpConfig = s.smtp_host && s.smtp_user;
      const emailProvider = s.email_provider || (hasSmtpConfig ? 'zoho' : 'ses');
      const fromEmail = s.from_email || s.smtp_user || '';
      const fromName = s.from_name || 'Woo Inventory';
      
      return res.json({
        general: {
          companyName: generalSettings.companyName || '',
          companyLogo: generalSettings.companyLogo || '',
          websiteUrl: generalSettings.websiteUrl || '',
          companyAddress: generalSettings.companyAddress || '',
          companyCity: generalSettings.companyCity || '',
          companyState: generalSettings.companyState || '',
          companyZip: generalSettings.companyZip || '',
          companyCountry: generalSettings.companyCountry || '',
          companyTaxId: generalSettings.companyTaxId || '',
          companyEmail: generalSettings.companyEmail || s.from_email || '',
          notificationRecipients: generalSettings.notificationRecipients || '',
          defaultLowStockThreshold: generalSettings.defaultLowStockThreshold || '',
          defaultReorderLevel: generalSettings.defaultReorderLevel || '',
          deliverToName: generalSettings.deliverToName || '',
          deliverToAddress: generalSettings.deliverToAddress || '',
          deliverToCity: generalSettings.deliverToCity || '',
          deliverToState: generalSettings.deliverToState || '',
          deliverToZip: generalSettings.deliverToZip || '',
          deliverToCountry: generalSettings.deliverToCountry || '',
          deliverToTaxId: generalSettings.deliverToTaxId || '',
          deliverToCompany: generalSettings.deliverToCompany || ''
        },
        woocommerce: {
          storeUrl: s.woocommerce_url || '',
          consumerKey: decryptedWooKey,
          consumerSecret: decryptedWooSecret,
          autoSync: s.auto_sync_enabled,
          syncInterval: 'daily'
        },
        email: {
          provider: emailProvider,
          fromEmail,
          fromName,
          // AWS SES settings
          sesRegion: s.ses_region || '',
          sesAccessKeyId: decryptedSesAccessKeyId,
          sesSecretAccessKey: decryptedSesSecretAccessKey,
          // Zoho SMTP settings
          zohoSmtpHost: s.smtp_host || 'smtp.zoho.com',
          zohoSmtpPort: s.smtp_port || 587,
          zohoUsername: s.smtp_user || '',
          zohoPassword: decryptedSmtpPassword
        }
      });
    }

    case 'adjustments': {
      const adjustments = await sqlClient`
        SELECT id, product_id as "productId", sku, product_name as "productName",
               warehouse_id as "warehouseId", warehouse_name as "warehouseName",
               old_qty as "oldQty", new_qty as "newQty", adjustment, reason,
               date, user_email as "userEmail"
        FROM inventory_adjustments WHERE user_id = ${userId}
        ORDER BY created_at DESC
      `;
      return res.json(adjustments.map(a => ({
        id: a.id,
        productId: a.productId,
        sku: a.sku,
        productName: a.productName,
        warehouseId: a.warehouseId,
        warehouseName: a.warehouseName,
        oldQty: Number(a.oldQty),
        newQty: Number(a.newQty),
        adjustment: Number(a.adjustment),
        reason: a.reason,
        date: a.date,
        user: a.userEmail,
        userEmail: a.userEmail
      })));
    }

    case 'sales': {
      const sales = await sqlClient`
        SELECT id, sku, product_name as "productName", quantity, amount, date
        FROM sales_data WHERE user_id = ${userId}
        ORDER BY date DESC
      `;
      return res.json(sales.map(s => ({
        id: s.id,
        sku: s.sku,
        productName: s.productName,
        quantity: Number(s.quantity),
        amount: Number(s.amount),
        date: s.date
      })));
    }

    default:
      return res.status(400).json({ error: `Unknown data type: ${type}` });
  }
}

async function handlePost(req: VercelRequest, res: VercelResponse, userId: string, type: string) {
  const sqlClient = getSqlClient();
  if (!sqlClient) {
    throw new Error('Database client not initialized');
  }
  
  // Parse body if it's a string (Vercel may send body as string)
  let data = req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      data = JSON.parse(req.body);
      devLog('📦 Parsed POST body from string:', { hasEmail: !!data.email, hasUserEmail: !!data.userEmail, email: data.email });
    } catch (e) {
      devError('Failed to parse POST body:', e);
      return res.status(400).json({ error: 'Invalid JSON in request body' });
    }
  } else {
    devLog('📦 POST body type:', typeof req.body, { hasEmail: !!data?.email, hasUserEmail: !!data?.userEmail, email: data?.email });
  }

  try {
    switch (type) {
      case 'products': {
        // Check for duplicate SKU
        const existing = await sqlClient`
          SELECT id FROM products WHERE user_id = ${userId} AND sku = ${data.sku} LIMIT 1
        `;
        if (existing.length > 0) {
          return res.status(409).json({ error: 'Product with this SKU already exists' });
        }

        const result = await sqlClient`
          INSERT INTO products (
            name, sku, buy_price, sale_price, vendor, reorder_level,
            low_stock_threshold, warehouses, track_inventory, product_type,
            linked_to_sku, bundle_components, user_id
          )
          VALUES (
            ${data.name}, ${data.sku}, ${data.buyPrice || 0}, ${data.salePrice || 0},
            ${data.vendor || ''}, ${data.reorderLevel || 0}, ${data.lowStockThreshold || 5},
            ${JSON.stringify(data.warehouses || {})}::jsonb,
            ${data.trackInventory !== false}, ${data.productType || 'simple'},
            ${data.linkedToSku || null},
            ${data.bundleComponents ? JSON.stringify(data.bundleComponents) : null}::jsonb,
            ${userId}
          )
          RETURNING id
        `;
        return res.json({ id: result[0].id, ...data });
      }

      case 'purchase-orders': {
        const result = await sqlClient`
          INSERT INTO purchase_orders (
            po_number, vendor, date, items, payment_terms, warehouse,
            status, paid, subtotal, tax, total, notes, user_id
          )
          VALUES (
            ${data.poNumber}, ${data.vendor}, ${data.date},
            ${JSON.stringify(data.items || [])}::jsonb, ${data.paymentTerms || 'Net 30'},
            ${data.warehouse}, ${data.status || 'Pending'}, ${data.paid || false},
            ${data.subtotal || 0}, ${data.tax || 0}, ${data.total || 0},
            ${data.notes || null}, ${userId}
          )
          RETURNING id
        `;
        return res.json({ id: result[0].id, ...data });
      }

      case 'vendors': {
        const result = await sqlClient`
          INSERT INTO vendors (name, email, phone, address, user_id)
          VALUES (${data.name}, ${data.email}, ${data.phone || ''}, ${data.address || ''}, ${userId})
          RETURNING id
        `;
        return res.json({ id: result[0].id, ...data });
      }

      case 'warehouses': {
        const location = JSON.stringify({
          address: data.address || '',
          city: data.city || '',
          state: data.state || '',
          zip: data.zip || '',
          country: data.country || 'USA'
        });
        const result = await sqlClient`
          INSERT INTO warehouses (name, location, user_id)
          VALUES (${data.name}, ${location}, ${userId})
          RETURNING id
        `;
        return res.json({ id: result[0].id, ...data });
      }

      case 'adjustments': {
        const result = await sqlClient`
          INSERT INTO inventory_adjustments (
            product_id, sku, product_name, warehouse_id, warehouse_name,
            old_qty, new_qty, adjustment, reason, user_email, user_id
          )
          VALUES (
            ${data.productId}, ${data.sku}, ${data.productName},
            ${data.warehouseId}, ${data.warehouseName},
            ${data.oldQty}, ${data.newQty}, ${data.adjustment}, ${data.reason},
            ${data.userEmail || ''}, ${userId}
          )
          RETURNING id
        `;
        return res.json({ id: result[0].id, ...data });
      }

      case 'sales': {
        // Insert sales data (deduplicate by sku + date if needed)
        const result = await sqlClient`
          INSERT INTO sales_data (sku, product_name, quantity, amount, date, user_id)
          VALUES (
            ${data.sku}, ${data.productName || ''}, ${data.quantity || 0},
            ${data.amount || 0}, ${data.date}, ${userId}
          )
          RETURNING id
        `;
        return res.json({ id: result[0].id, ...data });
      }

      case 'users': {
        // Normalize email to lowercase for consistent matching
        const normalizedEmail = (data.email || '').toLowerCase().trim();
        
        if (!normalizedEmail) {
          return res.status(400).json({ error: 'Email is required' });
        }
        
        devLog(`📝 Creating user via POST: ${normalizedEmail}`);
        
        // Check if user already exists by email (case-insensitive)
        const existing = await sqlClient`
          SELECT id, name, email, role, status FROM users WHERE LOWER(email) = ${normalizedEmail}::text LIMIT 1
        `;
        if (existing.length > 0) {
          devLog(`✅ User already exists: ${normalizedEmail}, ID: ${existing[0].id}`);
          // Return existing user, but update with provided data if needed
          const updatedUser = {
            id: existing[0].id,
            name: data.name || existing[0].name,
            email: existing[0].email, // Keep existing email (case from DB)
            role: data.role || existing[0].role,
            status: data.status || existing[0].status
          };
          return res.json(updatedUser);
        }
        
        // Create new user (getOrCreateUser already handles this, but explicit creation for consistency)
        const userName = data.name || normalizedEmail.split('@')[0] || 'user';
        const userRole = data.role || 'user';
        const userStatus = data.status || 'active';
        const tempHash = `temp_hash_${Date.now().toString()}`;
        
        devLog(`🆕 Inserting new user: ${normalizedEmail}`);
        const result = await sqlClient`
          INSERT INTO users (email, password_hash, name, role, status)
          VALUES (${normalizedEmail}::text, ${tempHash}::text, ${userName}::text, ${userRole}::text, ${userStatus}::text)
          RETURNING id, name, email, role, status
        `;
        
        devLog(`✅ User created successfully: ${normalizedEmail}, ID: ${result[0].id}`);
        return res.json({
          id: result[0].id,
          name: result[0].name,
          email: result[0].email,
          role: result[0].role,
          status: result[0].status
        });
      }

      default:
        return res.status(400).json({ error: `Cannot create ${type}` });
    }
  } catch (error: any) {
    devError(`Error creating ${type}:`, error);
    return res.status(500).json({ error: error.message });
  }
}

async function handlePut(req: VercelRequest, res: VercelResponse, userId: string, type: string) {
  const sqlClient = getSqlClient();
  if (!sqlClient) {
    throw new Error('Database client not initialized');
  }
  
  const { id, ...updates } = req.body;

  if (!id && type !== 'settings') {
    return res.status(400).json({ error: 'ID required for update' });
  }

  try {
    switch (type) {
      case 'products': {
        const hasWarehousesUpdate = Object.prototype.hasOwnProperty.call(updates, 'warehouses');
        const hasLinkedToSkuUpdate = Object.prototype.hasOwnProperty.call(updates, 'linkedToSku');
        const hasBundleComponentsUpdate = Object.prototype.hasOwnProperty.call(updates, 'bundleComponents');
        const shouldClearLinkedToSku = updates.productType && updates.productType !== 'linked';
        const shouldClearBundleComponents = updates.productType && updates.productType !== 'bundle';
        const warehousesValue = hasWarehousesUpdate
          ? (updates.warehouses === null ? null : JSON.stringify(updates.warehouses))
          : null;
        const bundleComponentsValue = hasBundleComponentsUpdate
          ? (updates.bundleComponents === null ? null : JSON.stringify(updates.bundleComponents))
          : null;

        const result = await sqlClient`
          UPDATE products
          SET name = COALESCE(${updates.name !== undefined ? updates.name : null}, name),
              sku = COALESCE(${updates.sku !== undefined ? updates.sku : null}, sku),
              buy_price = COALESCE(${updates.buyPrice !== undefined ? updates.buyPrice : null}, buy_price),
              sale_price = COALESCE(${updates.salePrice !== undefined ? updates.salePrice : null}, sale_price),
              vendor = COALESCE(${updates.vendor !== undefined ? updates.vendor : null}, vendor),
              reorder_level = COALESCE(${updates.reorderLevel !== undefined ? updates.reorderLevel : null}, reorder_level),
              low_stock_threshold = COALESCE(${updates.lowStockThreshold !== undefined ? updates.lowStockThreshold : null}, low_stock_threshold),
              warehouses = CASE
                WHEN ${hasWarehousesUpdate} THEN ${warehousesValue}::jsonb
                ELSE warehouses
              END,
              track_inventory = COALESCE(${updates.trackInventory !== undefined ? updates.trackInventory : null}, track_inventory),
              product_type = COALESCE(${updates.productType !== undefined ? updates.productType : null}, product_type),
              linked_to_sku = CASE
                WHEN ${shouldClearLinkedToSku} THEN NULL
                WHEN ${hasLinkedToSkuUpdate} THEN ${updates.linkedToSku ?? null}
                ELSE linked_to_sku
              END,
              bundle_components = CASE
                WHEN ${shouldClearBundleComponents} THEN NULL
                WHEN ${hasBundleComponentsUpdate} THEN ${bundleComponentsValue}::jsonb
                ELSE bundle_components
              END,
              updated_at = NOW()
          WHERE id = ${id} AND user_id = ${userId}
          RETURNING id
        `;
        if (result.length === 0) return res.status(404).json({ error: 'Not found' });
        return res.json({ success: true, id });
      }

      case 'purchase-orders': {
        const result = await sqlClient`
          UPDATE purchase_orders
          SET po_number = ${updates.poNumber || null},
              vendor = ${updates.vendor || null},
              items = ${updates.items ? JSON.stringify(updates.items) : null}::jsonb,
              status = ${updates.status || null},
              paid = ${updates.paid !== undefined ? updates.paid : null},
              notes = ${updates.notes || null},
              received_by = ${updates.receivedBy || null},
              received_at = ${updates.receivedAt || null},
              updated_at = NOW()
          WHERE id = ${id} AND user_id = ${userId}
          RETURNING id
        `;
        if (result.length === 0) return res.status(404).json({ error: 'Not found' });
        return res.json({ success: true, id });
      }

      case 'settings': {
        let encryptedWooKey: string | null = null;
        let encryptedWooSecret: string | null = null;
        let encryptedSmtpPassword: string | null = null;
        let encryptedSesAccessKeyId: string | null = null;
        let encryptedSesSecretAccessKey: string | null = null;

        try {
          encryptedWooKey = encryptSecret(updates.woocommerce?.consumerKey || null);
          encryptedWooSecret = encryptSecret(updates.woocommerce?.consumerSecret || null);
          encryptedSmtpPassword = encryptSecret(updates.email?.zohoPassword || null);
          encryptedSesAccessKeyId = encryptSecret(updates.email?.sesAccessKeyId || null);
          encryptedSesSecretAccessKey = encryptSecret(updates.email?.sesSecretAccessKey || null);
        } catch (error: any) {
          return res.status(500).json({
            error: 'Settings encryption failed',
            message: error.message || 'Unable to encrypt settings. Check SETTINGS_ENCRYPTION_KEY.'
          });
        }

        const generalSettings = JSON.stringify(updates.general || {});
        const emailProvider = updates.email?.provider || null;
        const fromEmail = updates.email?.fromEmail || null;
        const fromName = updates.email?.fromName || null;
        const sesRegion = updates.email?.sesRegion || null;
        const smtpHost = updates.email?.zohoSmtpHost || null;
        const smtpPort = updates.email?.zohoSmtpPort || null;
        const smtpUser = updates.email?.zohoUsername || null;

        await sqlClient`
          INSERT INTO user_settings (
            user_id, general_settings, woocommerce_url, woocommerce_key, woocommerce_secret,
            email_provider, from_email, from_name,
            ses_region, ses_access_key_id, ses_secret_access_key,
            smtp_host, smtp_port, smtp_user, smtp_password,
            auto_sync_enabled, voice_feedback_enabled
          )
          VALUES (
            ${userId},
            ${generalSettings}::jsonb,
            ${updates.woocommerce?.storeUrl || null},
            ${encryptedWooKey},
            ${encryptedWooSecret},
            ${emailProvider},
            ${fromEmail},
            ${fromName},
            ${sesRegion},
            ${encryptedSesAccessKeyId},
            ${encryptedSesSecretAccessKey},
            ${smtpHost},
            ${smtpPort},
            ${smtpUser},
            ${encryptedSmtpPassword},
            ${updates.woocommerce?.autoSync || false},
            true
          )
          ON CONFLICT (user_id) DO UPDATE SET
            general_settings = EXCLUDED.general_settings,
            woocommerce_url = EXCLUDED.woocommerce_url,
            woocommerce_key = EXCLUDED.woocommerce_key,
            woocommerce_secret = EXCLUDED.woocommerce_secret,
            email_provider = EXCLUDED.email_provider,
            from_email = EXCLUDED.from_email,
            from_name = EXCLUDED.from_name,
            ses_region = EXCLUDED.ses_region,
            ses_access_key_id = EXCLUDED.ses_access_key_id,
            ses_secret_access_key = EXCLUDED.ses_secret_access_key,
            smtp_host = EXCLUDED.smtp_host,
            smtp_port = EXCLUDED.smtp_port,
            smtp_user = EXCLUDED.smtp_user,
            smtp_password = EXCLUDED.smtp_password,
            auto_sync_enabled = EXCLUDED.auto_sync_enabled,
            updated_at = NOW()
        `;
        return res.json({ success: true });
      }

      case 'users': {
        // Only allow updating name, role, and status (not email to prevent security issues)
        const result = await sqlClient`
          UPDATE users
          SET name = COALESCE(${updates.name || null}, name),
              role = COALESCE(${updates.role || null}, role),
              status = COALESCE(${updates.status || null}, status),
              updated_at = NOW()
          WHERE id = ${id}
          RETURNING id, name, email, role, status
        `;
        if (result.length === 0) return res.status(404).json({ error: 'User not found' });
        return res.json({ success: true, user: result[0] });
      }

      default:
        return res.status(400).json({ error: `Cannot update ${type}` });
    }
  } catch (error: any) {
    devError(`Error updating ${type}:`, error);
    return res.status(500).json({ error: error.message });
  }
}

async function handleDelete(req: VercelRequest, res: VercelResponse, userId: string, type: string) {
  const sqlClient = getSqlClient();
  if (!sqlClient) {
    throw new Error('Database client not initialized');
  }
  
  const { id } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'ID required for deletion' });
  }

  try {
    switch (type) {
      case 'products': {
        const result = await sqlClient`
          DELETE FROM products WHERE id = ${id} AND user_id = ${userId} RETURNING id
        `;
        if (result.length === 0) return res.status(404).json({ error: 'Not found' });
        return res.json({ success: true, id });
      }

      case 'purchase-orders': {
        const result = await sqlClient`
          DELETE FROM purchase_orders WHERE id = ${id} AND user_id = ${userId} RETURNING id
        `;
        if (result.length === 0) return res.status(404).json({ error: 'Not found' });
        return res.json({ success: true, id });
      }

      case 'vendors': {
        const result = await sqlClient`
          DELETE FROM vendors WHERE id = ${id} AND user_id = ${userId} RETURNING id
        `;
        if (result.length === 0) return res.status(404).json({ error: 'Not found' });
        return res.json({ success: true, id });
      }

      case 'warehouses': {
        const result = await sqlClient`
          DELETE FROM warehouses WHERE id = ${id} AND user_id = ${userId} RETURNING id
        `;
        if (result.length === 0) return res.status(404).json({ error: 'Not found' });
        return res.json({ success: true, id });
      }

      case 'users': {
        // Check if user is trying to delete themselves or an admin
        const targetUser = await sqlClient`
          SELECT id, role FROM users WHERE id = ${id} LIMIT 1
        `;
        if (targetUser.length === 0) {
          return res.status(404).json({ error: 'User not found' });
        }
        
        // Prevent deleting admin users
        if (targetUser[0].role === 'admin' || targetUser[0].role === 'Administrator') {
          return res.status(403).json({ error: 'Cannot delete administrator users' });
        }
        
        // Prevent users from deleting themselves
        if (targetUser[0].id === userId) {
          return res.status(403).json({ error: 'Cannot delete your own account' });
        }
        
        const result = await sqlClient`
          DELETE FROM users WHERE id = ${id} RETURNING id
        `;
        if (result.length === 0) return res.status(404).json({ error: 'User not found' });
        return res.json({ success: true, id });
      }

      default:
        return res.status(400).json({ error: `Cannot delete ${type}` });
    }
  } catch (error: any) {
    devError(`Error deleting ${type}:`, error);
    return res.status(500).json({ error: error.message });
  }
}
