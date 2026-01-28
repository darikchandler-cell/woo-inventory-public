/**
 * Products API - Vercel Serverless Function
 * Handles all product-related database operations
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';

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

// Get database URL from environment variables (server-only)
// Trim any whitespace/newlines that might cause connection issues
const rawDatabaseUrl = (process.env.DATABASE_URL || '').trim();
const legacyDatabaseUrl = (process.env.VITE_DATABASE_URL || '').trim();
const connectionString = rawDatabaseUrl;

// Helper to conditionally log (only in development)
const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development';
const devError = (...args: any[]) => {
  if (isDev) console.error(...args);
};

if (!connectionString) {
  devError('DATABASE_URL environment variable is not set');
}
if (!connectionString && legacyDatabaseUrl) {
  devError('VITE_DATABASE_URL is set but ignored by the API. Set DATABASE_URL for serverless functions.');
}
if (connectionString && legacyDatabaseUrl && connectionString !== legacyDatabaseUrl) {
  devError('DATABASE_URL and VITE_DATABASE_URL differ. Use the same DB for local/prod logins.');
}

let sql: any = null;
try {
  sql = connectionString ? neon(connectionString) : null;
} catch (error) {
  devError('Failed to initialize Neon client:', error);
  sql = null;
}

// Helper to get user_id from request
// For now, using email from headers (will need proper auth later)
function _getUserId(req: VercelRequest): string | null {
  const email = req.headers['x-user-email'] as string;
  if (!email) return null;
  
  // Get or create user by email
  // TODO: Implement proper user authentication
  return email; // Temporary: using email as identifier
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers dynamically based on origin
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const userEmail = req.headers['x-user-email'] as string;
  if (!userEmail) {
    return res.status(401).json({ error: 'User email required in X-User-Email header' });
  }

  if (!sql) {
    return res.status(500).json({ 
      error: 'Database not configured',
      message: 'DATABASE_URL environment variable is not set'
    });
  }

  try {
    // Get or create user
    let userResult = await sql`
      SELECT id FROM users WHERE email = ${userEmail} LIMIT 1
    `;
    
    let userId: string;
    if (userResult.length === 0) {
      // Create new user (temporary - should use proper auth)
      const newUser = await sql`
        INSERT INTO users (email, password_hash, name, role)
        VALUES (${userEmail}, 'temp_hash', ${userEmail}, 'user')
        RETURNING id
      `;
      userId = newUser[0].id;
    } else {
      userId = userResult[0].id;
    }

    switch (req.method) {
      case 'GET':
        return handleGet(res, userId);
      case 'POST':
        return handlePost(req, res, userId);
      case 'PUT':
        return handlePut(req, res, userId);
      case 'DELETE':
        return handleDelete(req, res, userId);
      default:
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error: any) {
    devError('Products API error:', error);
    return res.status(500).json({ 
      error: 'Database error', 
      message: error.message 
    });
  }
}

async function handleGet(res: VercelResponse, userId: string) {
  const products = await sql`
    SELECT 
      id,
      name,
      sku,
      buy_price as "buyPrice",
      sale_price as "salePrice",
      vendor,
      reorder_level as "reorderLevel",
      low_stock_threshold as "lowStockThreshold",
      warehouses,
      track_inventory as "trackInventory",
      product_type as "productType",
      linked_to_sku as "linkedToSku",
      bundle_components as "bundleComponents"
    FROM products
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;

  // Convert to app format
  const formattedProducts = products.map(p => ({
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
  }));

  return res.json(formattedProducts);
}

async function handlePost(req: VercelRequest, res: VercelResponse, userId: string) {
  const product = req.body;

  // Check for duplicate SKU
  const existing = await sql`
    SELECT id FROM products 
    WHERE user_id = ${userId} AND sku = ${product.sku} 
    LIMIT 1
  `;

  if (existing.length > 0) {
    return res.status(409).json({ error: 'Product with this SKU already exists' });
  }

  const result = await sql`
    INSERT INTO products (
      name, sku, buy_price, sale_price, vendor, 
      reorder_level, low_stock_threshold, warehouses,
      track_inventory, product_type, linked_to_sku, bundle_components, user_id
    )
    VALUES (
      ${product.name},
      ${product.sku},
      ${product.buyPrice || 0},
      ${product.salePrice || 0},
      ${product.vendor || ''},
      ${product.reorderLevel || 0},
      ${product.lowStockThreshold || 5},
      ${JSON.stringify(product.warehouses || {})}::jsonb,
      ${product.trackInventory !== false},
      ${product.productType || 'simple'},
      ${product.linkedToSku || null},
      ${product.bundleComponents ? JSON.stringify(product.bundleComponents) : null}::jsonb,
      ${userId}
    )
    RETURNING id
  `;

  return res.json({ id: result[0].id, ...product });
}

async function handlePut(req: VercelRequest, res: VercelResponse, userId: string) {
  const { id, ...updates } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'Product ID required' });
  }

  // Build dynamic update query
  const updateFields: string[] = [];
  const updateValues: any[] = [];

  if (updates.name !== undefined) {
    updateFields.push('name = $' + (updateValues.length + 1));
    updateValues.push(updates.name);
  }
  if (updates.sku !== undefined) {
    updateFields.push('sku = $' + (updateValues.length + 1));
    updateValues.push(updates.sku);
  }
  if (updates.buyPrice !== undefined) {
    updateFields.push('buy_price = $' + (updateValues.length + 1));
    updateValues.push(updates.buyPrice);
  }
  if (updates.salePrice !== undefined) {
    updateFields.push('sale_price = $' + (updateValues.length + 1));
    updateValues.push(updates.salePrice);
  }
  if (updates.vendor !== undefined) {
    updateFields.push('vendor = $' + (updateValues.length + 1));
    updateValues.push(updates.vendor);
  }
  if (updates.warehouses !== undefined) {
    updateFields.push('warehouses = $' + (updateValues.length + 1));
    updateValues.push(JSON.stringify(updates.warehouses));
  }
  if (updates.trackInventory !== undefined) {
    updateFields.push('track_inventory = $' + (updateValues.length + 1));
    updateValues.push(updates.trackInventory);
  }
  if (updates.productType !== undefined) {
    updateFields.push('product_type = $' + (updateValues.length + 1));
    updateValues.push(updates.productType);
  }

  if (updateFields.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  updateValues.push(id, userId);

  const query = `
    UPDATE products 
    SET ${updateFields.join(', ')}, updated_at = NOW()
    WHERE id = $${updateValues.length - 1} AND user_id = $${updateValues.length}
    RETURNING id
  `;

  const result = await sql(query, updateValues);

  if (result.length === 0) {
    return res.status(404).json({ error: 'Product not found' });
  }

  return res.json({ success: true, id });
}

async function handleDelete(req: VercelRequest, res: VercelResponse, userId: string) {
  const { id } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'Product ID required' });
  }

  const result = await sql`
    DELETE FROM products 
    WHERE id = ${id} AND user_id = ${userId}
    RETURNING id
  `;

  if (result.length === 0) {
    return res.status(404).json({ error: 'Product not found' });
  }

  return res.json({ success: true, id });
}
