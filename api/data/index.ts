/**
 * Unified Data API - Vercel Serverless Function
 * Handles all database operations for products, purchase orders, vendors, warehouses, etc.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';
import { setCorsHeaders } from '../utils/env.js';

// Get database URL from environment variables
// Vercel uses DATABASE_URL, but we also check VITE_DATABASE_URL for compatibility
// Trim any whitespace/newlines that might cause connection issues
const connectionString = (process.env.DATABASE_URL || process.env.VITE_DATABASE_URL || '').trim();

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

  const userEmail = req.headers['x-user-email'] as string || req.body?.userEmail;
  
  if (!userEmail) {
    return res.status(401).json({ error: 'User email required' });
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
      
      // Determine email provider based on stored settings
      // If SMTP host is set, assume Zoho; otherwise default to SES
      const hasSmtpConfig = s.smtp_host && s.smtp_user;
      
      return res.json({
        general: {
          companyName: '',
          companyLogo: '',
          websiteUrl: ''
        },
        woocommerce: {
          storeUrl: s.woocommerce_url || '',
          consumerKey: s.woocommerce_key || '',
          consumerSecret: s.woocommerce_secret || '',
          autoSync: s.auto_sync_enabled,
          syncInterval: 'daily'
        },
        email: {
          provider: hasSmtpConfig ? 'zoho' : 'ses',
          // For Zoho, the username IS the fromEmail (Zoho requires this)
          fromEmail: s.smtp_user || '',
          fromName: 'Woo Inventory',
          // Zoho SMTP settings
          zohoSmtpHost: s.smtp_host || 'smtp.zoho.com',
          zohoSmtpPort: s.smtp_port || 587,
          zohoUsername: s.smtp_user || '',
          zohoPassword: s.smtp_password || '',
          // SES settings - these are stored client-side in localStorage
          // since they contain sensitive AWS credentials
          // The API uses them directly from the request, not from DB
          sesRegion: '',
          sesAccessKeyId: '',
          sesSecretAccessKey: ''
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
  
  const data = req.body;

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

  if (!id) {
    return res.status(400).json({ error: 'ID required for update' });
  }

  try {
    switch (type) {
      case 'products': {
        const result = await sqlClient`
          UPDATE products
          SET name = ${updates.name || null},
              sku = ${updates.sku || null},
              buy_price = ${updates.buyPrice !== undefined ? updates.buyPrice : null},
              sale_price = ${updates.salePrice !== undefined ? updates.salePrice : null},
              vendor = ${updates.vendor || null},
              warehouses = ${updates.warehouses ? JSON.stringify(updates.warehouses) : null}::jsonb,
              track_inventory = ${updates.trackInventory !== undefined ? updates.trackInventory : null},
              product_type = ${updates.productType || null},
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
        await sqlClient`
          INSERT INTO user_settings (
            user_id, woocommerce_url, woocommerce_key, woocommerce_secret,
            smtp_host, smtp_port, smtp_user, smtp_password,
            auto_sync_enabled, voice_feedback_enabled
          )
          VALUES (
            ${userId},
            ${updates.woocommerce?.storeUrl || null},
            ${updates.woocommerce?.consumerKey || null},
            ${updates.woocommerce?.consumerSecret || null},
            ${updates.email?.zohoSmtpHost || null},
            ${updates.email?.zohoSmtpPort || null},
            ${updates.email?.zohoUsername || null},
            ${updates.email?.zohoPassword || null},
            ${updates.woocommerce?.autoSync || false},
            true
          )
          ON CONFLICT (user_id) DO UPDATE SET
            woocommerce_url = EXCLUDED.woocommerce_url,
            woocommerce_key = EXCLUDED.woocommerce_key,
            woocommerce_secret = EXCLUDED.woocommerce_secret,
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
