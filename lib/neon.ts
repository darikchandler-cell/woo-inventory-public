/**
 * ⚠️ DEPRECATED: This file should NOT be used in client-side code
 * 
 * SECURITY WARNING: Database credentials should NEVER be exposed to the client.
 * This file was created for server-side use but should not be imported in components.
 * 
 * Use the API endpoints instead:
 * - GET/POST/PUT/DELETE /api/data?type=<resource>
 * 
 * This file is kept only for TypeScript type definitions.
 */

import { neon, neonConfig } from '@neondatabase/serverless';

// Neon database configuration
// ⚠️ WARNING: VITE_ env vars are exposed to the browser - DO NOT USE IN PRODUCTION
// This should only be used for server-side code or type definitions
const connectionString = import.meta.env.VITE_DATABASE_URL || '';

// Configure Neon
neonConfig.fetchConnectionCache = true;

// Create database client
// ⚠️ DO NOT USE THIS IN CLIENT COMPONENTS - Use API endpoints instead
export const sql = connectionString ? neon(connectionString) : null;

// Database types (matching your schema)
export type Database = {
  public: {
    Tables: {
      products: {
        Row: {
          id: string;
          name: string;
          sku: string;
          buy_price: number;
          sale_price: number;
          vendor: string;
          reorder_level: number;
          low_stock_threshold: number;
          warehouses: Record<string, number>;
          track_inventory: boolean;
          product_type: 'simple' | 'linked' | 'bundle';
          linked_to_sku: string | null;
          bundle_components: Array<{ sku: string; quantity: number }> | null;
          user_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['products']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['products']['Insert']>;
      };
      purchase_orders: {
        Row: {
          id: string;
          po_number: string;
          vendor: string;
          date: string;
          items: Array<{
            item: string;
            sku: string;
            qty: number;
            rate: number;
          }>;
          payment_terms: string;
          warehouse: string;
          status: 'Pending' | 'Confirmed' | 'Delivered' | 'Cancelled';
          paid: boolean;
          subtotal: number;
          tax: number;
          total: number;
          notes: string | null;
          user_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['purchase_orders']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['purchase_orders']['Insert']>;
      };
      vendors: {
        Row: {
          id: string;
          name: string;
          email: string;
          phone: string;
          address: string;
          total_spent: number;
          active_pos: number;
          user_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['vendors']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['vendors']['Insert']>;
      };
      warehouses: {
        Row: {
          id: string;
          name: string;
          location: string;
          user_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['warehouses']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['warehouses']['Insert']>;
      };
      inventory_adjustments: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          product_name: string;
          warehouse_id: string;
          warehouse_name: string;
          old_qty: number;
          new_qty: number;
          adjustment: number;
          reason: string;
          date: string;
          user_email: string;
          user_id: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['inventory_adjustments']['Row'], 'created_at'>;
        Update: Partial<Database['public']['Tables']['inventory_adjustments']['Insert']>;
      };
      sales_data: {
        Row: {
          id: string;
          sku: string;
          product_name: string;
          quantity: number;
          amount: number;
          date: string;
          user_id: string;
          created_at: string;
        };
        Insert: Omit<Database['public']['Tables']['sales_data']['Row'], 'created_at'>;
        Update: Partial<Database['public']['Tables']['sales_data']['Insert']>;
      };
      user_settings: {
        Row: {
          id: string;
          user_id: string;
          woocommerce_url: string | null;
          woocommerce_key: string | null;
          woocommerce_secret: string | null;
          smtp_host: string | null;
          smtp_port: number | null;
          smtp_user: string | null;
          smtp_password: string | null;
          auto_sync_enabled: boolean;
          voice_feedback_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['user_settings']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['user_settings']['Insert']>;
      };
    };
  };
};

// Helper function to execute queries with error handling
export async function query<T = any>(sqlQuery: string, params: any[] = []): Promise<T> {
  try {
    const result = await sql(sqlQuery, params);
    return result as T;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

// Export for backward compatibility (apps expecting 'supabase' export)
export const db = { sql, query };
export default db;
