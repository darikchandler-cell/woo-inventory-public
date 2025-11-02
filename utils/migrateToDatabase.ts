/**
 * Migration Utility: localStorage → Neon Database
 * Migrates existing localStorage data to the Neon database
 */

import { STORAGE_KEYS, getFromStorage } from './storage';
import * as db from './database';

export interface MigrationResult {
  success: boolean;
  migrated: {
    products: number;
    purchaseOrders: number;
    vendors: number;
    warehouses: number;
    users: number;
    adjustments: number;
  };
  errors: string[];
}

export async function migrateLocalStorageToDatabase(): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: true,
    migrated: {
      products: 0,
      purchaseOrders: 0,
      vendors: 0,
      warehouses: 0,
      users: 0,
      adjustments: 0,
    },
    errors: [],
  };

  try {
    // Check if database is available
    const dbAvailable = await db.checkDatabaseAvailable();
    if (!dbAvailable) {
      throw new Error('Database is not available. Please check DATABASE_URL in Vercel.');
    }

    console.log('🔄 Starting migration from localStorage to database...');

    // Migrate Products
    try {
      const products = getFromStorage<any[]>(STORAGE_KEYS.PRODUCTS, []);
      if (products.length > 0) {
        console.log(`📦 Migrating ${products.length} products...`);
        for (const product of products) {
          try {
            await db.createProduct(product);
            result.migrated.products++;
          } catch (error: any) {
            if (error.message?.includes('already exists')) {
              console.log(`⚠️ Product ${product.sku} already exists, skipping`);
            } else {
              result.errors.push(`Product ${product.sku}: ${error.message}`);
            }
          }
        }
        console.log(`✅ Migrated ${result.migrated.products} products`);
      }
    } catch (error: any) {
      result.errors.push(`Products migration error: ${error.message}`);
    }

    // Migrate Purchase Orders
    try {
      const purchaseOrders = getFromStorage<any[]>(STORAGE_KEYS.PURCHASE_ORDERS, []);
      if (purchaseOrders.length > 0) {
        console.log(`📋 Migrating ${purchaseOrders.length} purchase orders...`);
        for (const po of purchaseOrders) {
          try {
            await db.createPurchaseOrder(po);
            result.migrated.purchaseOrders++;
          } catch (error: any) {
            result.errors.push(`PO ${po.poNumber}: ${error.message}`);
          }
        }
        console.log(`✅ Migrated ${result.migrated.purchaseOrders} purchase orders`);
      }
    } catch (error: any) {
      result.errors.push(`Purchase orders migration error: ${error.message}`);
    }

    // Migrate Vendors
    try {
      const vendors = getFromStorage<any[]>(STORAGE_KEYS.VENDORS, []);
      if (vendors.length > 0) {
        console.log(`🏢 Migrating ${vendors.length} vendors...`);
        for (const vendor of vendors) {
          try {
            await db.createVendor(vendor);
            result.migrated.vendors++;
          } catch (error: any) {
            result.errors.push(`Vendor ${vendor.name}: ${error.message}`);
          }
        }
        console.log(`✅ Migrated ${result.migrated.vendors} vendors`);
      }
    } catch (error: any) {
      result.errors.push(`Vendors migration error: ${error.message}`);
    }

    // Migrate Warehouses
    try {
      const warehouses = getFromStorage<any[]>(STORAGE_KEYS.WAREHOUSES, []);
      if (warehouses.length > 0) {
        console.log(`📦 Migrating ${warehouses.length} warehouses...`);
        for (const warehouse of warehouses) {
          try {
            await db.createWarehouse(warehouse);
            result.migrated.warehouses++;
          } catch (error: any) {
            result.errors.push(`Warehouse ${warehouse.name}: ${error.message}`);
          }
        }
        console.log(`✅ Migrated ${result.migrated.warehouses} warehouses`);
      }
    } catch (error: any) {
      result.errors.push(`Warehouses migration error: ${error.message}`);
    }

    // Migrate Users
    try {
      const users = getFromStorage<any[]>(STORAGE_KEYS.USERS, []);
      if (users.length > 0) {
        console.log(`👥 Migrating ${users.length} users...`);
        for (const user of users) {
          try {
            await db.createUser(user);
            result.migrated.users++;
          } catch (error: any) {
            result.errors.push(`User ${user.email}: ${error.message}`);
          }
        }
        console.log(`✅ Migrated ${result.migrated.users} users`);
      }
    } catch (error: any) {
      result.errors.push(`Users migration error: ${error.message}`);
    }

    // Migrate Inventory Adjustments
    try {
      const adjustments = getFromStorage<any[]>(STORAGE_KEYS.ADJUSTMENTS, []);
      if (adjustments.length > 0) {
        console.log(`📊 Migrating ${adjustments.length} inventory adjustments...`);
        for (const adjustment of adjustments) {
          try {
            await db.createAdjustment(adjustment);
            result.migrated.adjustments++;
          } catch (error: any) {
            result.errors.push(`Adjustment ${adjustment.id}: ${error.message}`);
          }
        }
        console.log(`✅ Migrated ${result.migrated.adjustments} adjustments`);
      }
    } catch (error: any) {
      result.errors.push(`Adjustments migration error: ${error.message}`);
    }

    // Clear localStorage after successful migration (if all succeeded)
    const totalMigrated = Object.values(result.migrated).reduce((sum, count) => sum + count, 0);
    if (totalMigrated > 0 && result.errors.length === 0) {
      console.log('🧹 Clearing localStorage after successful migration...');
      localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
      localStorage.removeItem(STORAGE_KEYS.PURCHASE_ORDERS);
      localStorage.removeItem(STORAGE_KEYS.VENDORS);
      localStorage.removeItem(STORAGE_KEYS.WAREHOUSES);
      localStorage.removeItem(STORAGE_KEYS.USERS);
      localStorage.removeItem(STORAGE_KEYS.ADJUSTMENTS);
      console.log('✅ localStorage cleared');
    }

    if (result.errors.length > 0) {
      result.success = false;
      console.warn('⚠️ Migration completed with errors:', result.errors);
    } else {
      console.log('✅ Migration completed successfully!');
    }

    return result;
  } catch (error: any) {
    result.success = false;
    result.errors.push(`Migration failed: ${error.message}`);
    console.error('❌ Migration failed:', error);
    return result;
  }
}

