# Database Migrations

This directory contains database schema and migration files for the Neon PostgreSQL database.

## Files

- `schema.sql` - Complete database schema (use for new installations)
- `migration_001_add_po_received_fields.sql` - Adds `received_by` + `received_at` to `purchase_orders`
- `migration_20260125_add_user_settings_secrets.sql` - Adds email settings columns to `user_settings`
- `migration_20260127_add_general_settings.sql` - Adds `general_settings` JSONB to `user_settings`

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
   -- Run migration_20260125_add_user_settings_secrets.sql
   -- Run migration_20260127_add_general_settings.sql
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

## Migration 20260125: Add User Settings Secrets

**Purpose**: Store email provider configuration in `user_settings`.

**To Apply**:
```sql
-- Run migration_20260125_add_user_settings_secrets.sql
```

**Rollback**:
```sql
ALTER TABLE user_settings DROP COLUMN IF EXISTS email_provider;
ALTER TABLE user_settings DROP COLUMN IF EXISTS from_email;
ALTER TABLE user_settings DROP COLUMN IF EXISTS from_name;
ALTER TABLE user_settings DROP COLUMN IF EXISTS ses_region;
ALTER TABLE user_settings DROP COLUMN IF EXISTS ses_access_key_id;
ALTER TABLE user_settings DROP COLUMN IF EXISTS ses_secret_access_key;
```

## Migration 20260127: Add General Settings JSON

**Purpose**: Persist General Settings (company info/logo) for PDFs and re-login.

**To Apply**:
```sql
-- Run migration_20260127_add_general_settings.sql
```

**Rollback**:
```sql
ALTER TABLE user_settings DROP COLUMN IF EXISTS general_settings;
```

