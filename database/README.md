# Database Migrations

This directory contains database schema and migration files for the Neon PostgreSQL database.

## Files

- `schema.sql` - Complete database schema (use for new installations)
- `migration_001_add_po_received_fields.sql` - Migration to add `received_by` and `received_at` fields to `purchase_orders` table

## Running Migrations

### For New Installations

1. Run the complete schema:
   ```sql
   -- Copy contents of schema.sql into Neon SQL Editor and run
   ```

### For Existing Databases

1. Run migrations in order:
   ```sql
   -- Run migration_001_add_po_received_fields.sql
   ```

## Migration 001: Add PO Received Fields

**Date**: 2025-01-XX  
**Purpose**: Add audit fields to track when and by whom purchase orders are received

**Changes**:
- Adds `received_by TEXT` column to `purchase_orders` table
- Adds `received_at TIMESTAMPTZ` column to `purchase_orders` table
- Adds index on `received_at` for faster queries

**To Apply**:
1. Open Neon SQL Editor
2. Copy contents of `migration_001_add_po_received_fields.sql`
3. Paste and run

**Rollback** (if needed):
```sql
ALTER TABLE purchase_orders DROP COLUMN IF EXISTS received_at;
ALTER TABLE purchase_orders DROP COLUMN IF EXISTS received_by;
DROP INDEX IF EXISTS idx_purchase_orders_received_at;
```

