-- Migration 001: Add receivedBy and receivedAt fields to purchase_orders table
-- This migration adds audit fields for tracking when and by whom a PO was received

-- Add received_by column (stores the name/email of user who received the PO)
ALTER TABLE purchase_orders 
ADD COLUMN IF NOT EXISTS received_by TEXT;

-- Add received_at column (stores timestamp when PO was received)
ALTER TABLE purchase_orders 
ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ;

-- Add index for faster queries on received_at
CREATE INDEX IF NOT EXISTS idx_purchase_orders_received_at ON purchase_orders(received_at);

-- Add comment for documentation
COMMENT ON COLUMN purchase_orders.received_by IS 'Name or email of user who received/marked this PO as delivered';
COMMENT ON COLUMN purchase_orders.received_at IS 'Timestamp when this PO was received/marked as delivered';

