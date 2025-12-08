/**
 * Health Check - Vercel Serverless Function
 * 
 * Comprehensive health check endpoint that verifies:
 * - API is running
 * - Database connection is working
 * - All critical dependencies are available
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { neon } from '@neondatabase/serverless';

// Get database URL from environment variables
const connectionString = process.env.DATABASE_URL || process.env.VITE_DATABASE_URL || '';

// Helper to conditionally log (only in development)
const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development';
const devError = (...args: any[]) => {
  if (isDev) console.error(...args);
};

// Initialize database client if connection string is available
let sql: any = null;
if (connectionString) {
  try {
    sql = neon(connectionString);
  } catch (error) {
    devError('Failed to initialize database client:', error);
  }
}

// Check database connection
async function checkDatabase(): Promise<{ status: string; message: string; details?: any }> {
  if (!connectionString) {
    return {
      status: 'error',
      message: 'DATABASE_URL not configured'
    };
  }

  if (!sql) {
    return {
      status: 'error',
      message: 'Database client not initialized'
    };
  }

  try {
    // Simple query to verify connection
    const result = await sql`SELECT NOW() as current_time, version() as postgres_version`;
    
    // Check if required tables exist
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings')
      ORDER BY table_name
    `;

    const requiredTables = ['users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings'];
    const foundTables = tables.map((t: any) => t.table_name);
    const missingTables = requiredTables.filter(t => !foundTables.includes(t));

    // Check migration status (received_by and received_at columns)
    const poColumns = await sql`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'purchase_orders' 
      AND column_name IN ('received_by', 'received_at')
    `;
    const hasMigration = poColumns.length === 2;

    return {
      status: missingTables.length === 0 ? 'ok' : 'warning',
      message: missingTables.length === 0 
        ? 'Database connected and all tables exist' 
        : `Database connected but missing tables: ${missingTables.join(', ')}`,
      details: {
        postgresVersion: result[0]?.postgres_version?.split(' ')[0] || 'unknown',
        currentTime: result[0]?.current_time,
        tablesFound: foundTables.length,
        tablesRequired: requiredTables.length,
        missingTables: missingTables.length > 0 ? missingTables : undefined,
        migrationApplied: hasMigration,
        connectionString: connectionString ? `${connectionString.split('@')[1]?.split('/')[0] || 'hidden'}` : undefined
      }
    };
  } catch (error: any) {
    return {
      status: 'error',
      message: 'Database connection failed',
      details: {
        error: error.message || 'Unknown error'
      }
    };
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS headers - use environment variable for allowed origins
  const origin = req.headers.origin;
  const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
    'https://inv.backyardlandscapesupply.com',
    'http://localhost:4010',
    'http://localhost:5173',
    'http://localhost:4173'
  ];
  
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Email');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Check database health
    const dbHealth = await checkDatabase();

    // Determine overall status
    const overallStatus = dbHealth.status === 'ok' ? 'ok' : dbHealth.status === 'warning' ? 'degraded' : 'error';
    const httpStatus = overallStatus === 'ok' ? 200 : overallStatus === 'degraded' ? 200 : 503;

    const health = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      platform: 'Vercel Serverless',
      checks: {
        api: {
          status: 'ok',
          message: 'API is running'
        },
        database: dbHealth
      }
    };

    return res.status(httpStatus).json(health);
  } catch (error: any) {
    devError('Health check error:', error);
    return res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      message: 'Health check failed',
      error: error.message || 'Unknown error'
    });
  }
}
