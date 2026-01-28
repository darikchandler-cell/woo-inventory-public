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

// Inline CORS headers function to avoid module resolution issues
function setCorsHeaders(
  req: { headers: { origin?: string } },
  res: { setHeader: (key: string, value: string) => void }
): void {
  const origin = req.headers.origin;
  const allowedOrigins = [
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
  const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development' || process.env.VERCEL_ENV === 'preview';
  
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else if (!origin) {
    if (isDev) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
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
const rawSettingsKey = (process.env.SETTINGS_ENCRYPTION_KEY || '').trim();

// Helper to conditionally log (only in development)
const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development';
const devError = (...args: any[]) => {
  if (isDev) console.error(...args);
};
if (!connectionString && legacyDatabaseUrl) {
  devError('VITE_DATABASE_URL is set but ignored by the API. Set DATABASE_URL for serverless functions.');
}
if (connectionString && legacyDatabaseUrl && connectionString !== legacyDatabaseUrl) {
  devError('DATABASE_URL and VITE_DATABASE_URL differ. Use the same DB for local/prod logins.');
}

function getSettingsEncryptionStatus(): { status: 'ok' | 'error'; message: string; details?: { keyLength?: number } } {
  if (!rawSettingsKey) {
    return { status: 'error', message: 'SETTINGS_ENCRYPTION_KEY is not set' };
  }

  let key: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(rawSettingsKey)) {
    key = Buffer.from(rawSettingsKey, 'hex');
  } else if (/^[A-Za-z0-9+/=]{43,44}$/.test(rawSettingsKey)) {
    key = Buffer.from(rawSettingsKey, 'base64');
  } else {
    key = Buffer.from(rawSettingsKey, 'utf8');
  }

  if (key.length !== 32) {
    return {
      status: 'error',
      message: 'SETTINGS_ENCRYPTION_KEY must be 32 bytes (base64 or hex)',
      details: { keyLength: key.length }
    };
  }

  return { status: 'ok', message: 'Encryption key present' };
}

// Lazy initialization of database client (only when needed, not at module load)
// This prevents FUNCTION_INVOCATION_FAILED errors if neon() throws during module initialization
let sql: any = null;
function getSqlClient() {
  if (!connectionString) {
    return null;
  }
  if (!sql) {
    try {
      sql = neon(connectionString);
    } catch (error: any) {
      devError('Failed to initialize database client:', error);
      devError('Connection string length:', connectionString.length);
      devError('Connection string preview:', connectionString.substring(0, 50) + '...');
      return null;
    }
  }
  return sql;
}

// Check database connection
async function checkDatabase(): Promise<{ status: string; message: string; details?: any }> {
  if (!connectionString) {
    return {
      status: 'error',
      message: 'DATABASE_URL not configured'
    };
  }

  const sqlClient = getSqlClient();
  if (!sqlClient) {
    return {
      status: 'error',
      message: 'Database client not initialized'
    };
  }

  try {
    // Simple query to verify connection with timeout protection
    const result = await Promise.race([
      sqlClient`SELECT NOW() as current_time, version() as postgres_version`,
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Database query timeout')), 5000)
      )
    ]) as any[];
    
    // Check if required tables exist
    const tables = await Promise.race([
      sqlClient`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name IN ('users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings')             
        ORDER BY table_name
      `,
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Table query timeout')), 5000)
      )
    ]) as any[];

    const requiredTables = ['users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings'];
    const foundTables = tables.map((t: any) => t.table_name);
    const missingTables = requiredTables.filter(t => !foundTables.includes(t));

    // Check migration status (received_by and received_at columns)
    const poColumns = await Promise.race([
      sqlClient`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'purchase_orders' 
        AND column_name IN ('received_by', 'received_at')
      `,
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Column query timeout')), 10000)
      )
    ]) as any[];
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
        connectionString: (() => {
          try {
            return connectionString ? `${connectionString.split('@')[1]?.split('/')[0] || 'hidden'}` : undefined;
          } catch {
            return 'hidden';
          }
        })()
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
  // Wrap entire handler in try-catch to prevent FUNCTION_INVOCATION_FAILED
  try {
    // Set CORS headers dynamically based on origin
    try {
      setCorsHeaders(req, res);
    } catch (error: any) {
      // Fallback CORS if utility fails
      const origin = req.headers.origin;
      const allowedOrigins = [
        'https://inv.backyardlandscapesupply.com',
        'http://localhost:4010',
        'http://localhost:5173',
        'http://localhost:4173',
        'http://localhost:3000',
        'http://localhost:3001'
      ];
      if (origin && allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
      } else if (!origin || process.env.NODE_ENV === 'development') {
        res.setHeader('Access-Control-Allow-Origin', '*');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Email, Authorization');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }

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
    // Always return 200 OK for health endpoint, even if database has issues
    // This allows the frontend to detect that the API is running
    const overallStatus = dbHealth.status === 'ok' ? 'ok' : dbHealth.status === 'warning' ? 'degraded' : 'error';
    const httpStatus = 200; // Always return 200, status is in the JSON response

    const health = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      platform: 'Vercel Serverless',
      checks: {
        api: {
          status: 'ok',
          message: 'API is running'
        },
        database: dbHealth,
        settingsEncryption: getSettingsEncryptionStatus()
      }
    };

    return res.status(httpStatus).json(health);
    } catch (error: any) {
      // Log error but still return a valid response
      devError('Health check error:', error);
      devError('Error name:', error.name);
      devError('Error message:', error.message);
      if (error.stack) {
        devError('Error stack:', error.stack.split('\n').slice(0, 10).join('\n'));
      }
      
      // Check if it's a connection string issue
      if (!connectionString) {
        devError('⚠️ DATABASE_URL is not set in environment');
        devError('⚠️ Vercel dev should read from .env.local automatically');
        devError('⚠️ Try: vercel env pull .env.local');
      }
      
      // Return 200 with error status in JSON (not 500/503)
      // This prevents the frontend from thinking the API is completely down
      return res.status(200).json({
        status: 'error',
        timestamp: new Date().toISOString(),
        platform: 'Vercel Serverless',
        checks: {
          api: {
            status: 'ok',
            message: 'API is running'
          },
          database: {
            status: 'error',
            message: 'Database check failed',
            details: {
              error: error.message || 'Unknown error',
              hasConnectionString: !!connectionString,
              connectionStringLength: connectionString?.length || 0,
              stack: isDev ? error.stack?.split('\n').slice(0, 5).join('\n') : undefined
            }
          },
          settingsEncryption: getSettingsEncryptionStatus()
        }
      });
    }
  } catch (error: any) {
    // Outer catch - handle any errors that occur before the inner try-catch
    devError('Handler error:', error);
    return res.status(200).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      platform: 'Vercel Serverless',
      checks: {
        api: {
          status: 'error',
          message: error.message || 'Unknown error'
        },
        database: {
          status: 'unknown',
          message: 'Could not check database'
        },
        settingsEncryption: getSettingsEncryptionStatus()
      }
    });
  }
}
