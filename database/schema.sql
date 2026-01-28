-- Woo Inventory Database Schema for Neon PostgreSQL
-- This file contains the complete database schema for Neon deployment

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users Table (Simple auth without Supabase)
-- Note: For production, consider using a proper auth service like Clerk, Auth0, or NextAuth
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, -- Store hashed passwords only!
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Products Table
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  buy_price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  sale_price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  vendor TEXT NOT NULL,
  reorder_level INTEGER NOT NULL DEFAULT 0,
  low_stock_threshold INTEGER NOT NULL DEFAULT 0,
  warehouses JSONB NOT NULL DEFAULT '{}'::jsonb,
  track_inventory BOOLEAN NOT NULL DEFAULT true,
  product_type TEXT NOT NULL DEFAULT 'simple' CHECK (product_type IN ('simple', 'linked', 'bundle')),
  linked_to_sku TEXT,
  bundle_components JSONB,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Purchase Orders Table
CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  po_number TEXT NOT NULL,
  vendor TEXT NOT NULL,
  date TIMESTAMPTZ NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  payment_terms TEXT NOT NULL,
  warehouse TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Delivered', 'Cancelled')),
  paid BOOLEAN NOT NULL DEFAULT false,
  subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0,
  tax DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total DECIMAL(10, 2) NOT NULL DEFAULT 0,
  notes TEXT,
  received_by TEXT, -- Name or email of user who received/marked this PO as delivered
  received_at TIMESTAMPTZ, -- Timestamp when this PO was received/marked as delivered
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Vendors Table
CREATE TABLE IF NOT EXISTS vendors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  total_spent DECIMAL(10, 2) NOT NULL DEFAULT 0,
  active_pos INTEGER NOT NULL DEFAULT 0,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Warehouses Table
CREATE TABLE IF NOT EXISTS warehouses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Inventory Adjustments Table (Audit Trail)
CREATE TABLE IF NOT EXISTS inventory_adjustments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  warehouse_name TEXT NOT NULL,
  old_qty INTEGER NOT NULL,
  new_qty INTEGER NOT NULL,
  adjustment INTEGER NOT NULL,
  reason TEXT NOT NULL,
  date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_email TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sales Data Table (WooCommerce sync)
CREATE TABLE IF NOT EXISTS sales_data (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  date TIMESTAMPTZ NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User Settings Table
CREATE TABLE IF NOT EXISTS user_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  general_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  woocommerce_url TEXT,
  woocommerce_key TEXT,
  woocommerce_secret TEXT,
  email_provider TEXT,
  from_email TEXT,
  from_name TEXT,
  ses_region TEXT,
  ses_access_key_id TEXT,
  ses_secret_access_key TEXT,
  smtp_host TEXT,
  smtp_port INTEGER,
  smtp_user TEXT,
  smtp_password TEXT,
  auto_sync_enabled BOOLEAN NOT NULL DEFAULT false,
  voice_feedback_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_user_id ON purchase_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_received_at ON purchase_orders(received_at);
CREATE INDEX IF NOT EXISTS idx_vendors_user_id ON vendors(user_id);
CREATE INDEX IF NOT EXISTS idx_warehouses_user_id ON warehouses(user_id);
CREATE INDEX IF NOT EXISTS idx_inventory_adjustments_product_id ON inventory_adjustments(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_adjustments_user_id ON inventory_adjustments(user_id);
CREATE INDEX IF NOT EXISTS idx_sales_data_user_id ON sales_data(user_id);
CREATE INDEX IF NOT EXISTS idx_sales_data_date ON sales_data(date);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Add triggers to automatically update updated_at
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_purchase_orders_updated_at BEFORE UPDATE ON purchase_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vendors_updated_at BEFORE UPDATE ON vendors
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_warehouses_updated_at BEFORE UPDATE ON warehouses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_settings_updated_at BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security (Optional - for multi-tenant isolation)
-- Uncomment these if you want automatic user data isolation

-- ALTER TABLE products ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY products_policy ON products FOR ALL USING (user_id = current_user_id());

-- ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY purchase_orders_policy ON purchase_orders FOR ALL USING (user_id = current_user_id());

-- ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY vendors_policy ON vendors FOR ALL USING (user_id = current_user_id());

-- ALTER TABLE warehouses ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY warehouses_policy ON warehouses FOR ALL USING (user_id = current_user_id());

-- ALTER TABLE inventory_adjustments ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY inventory_adjustments_policy ON inventory_adjustments FOR ALL USING (user_id = current_user_id());

-- ALTER TABLE sales_data ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY sales_data_policy ON sales_data FOR ALL USING (user_id = current_user_id());

-- ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY user_settings_policy ON user_settings FOR ALL USING (user_id = current_user_id());

-- Sample data for testing (optional)
-- Uncomment to insert demo user and data

-- INSERT INTO users (id, email, password_hash, name, role) VALUES
--   ('550e8400-e29b-41d4-a716-446655440000', 'demo@wooinventory.com', 'hashed_password_here', 'Demo User', 'admin');

-- Note: Remember to hash passwords before inserting!
-- Never store plain text passwords in production!
