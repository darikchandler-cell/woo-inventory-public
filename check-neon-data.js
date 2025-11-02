/**
 * Check Neon Database Data
 * This script checks what data exists in the database
 */

import { neon } from '@neondatabase/serverless';

const connectionString = 'postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

async function checkDatabase() {
  try {
    console.log('🔍 Checking Neon database contents...\n');
    
    const sql = neon(connectionString);
    
    // Check users
    const users = await sql`SELECT id, email, name, role, status, created_at FROM users ORDER BY created_at`;
    console.log(`👥 Users (${users.length}):`);
    users.forEach(u => {
      console.log(`  - ${u.email} (${u.name}) - Role: ${u.role}, Status: ${u.status}, Created: ${u.created_at}`);
    });
    
    // Check products
    const products = await sql`SELECT COUNT(*) as count FROM products`;
    console.log(`\n📦 Products: ${products[0].count}`);
    
    // Check purchase orders
    const pos = await sql`SELECT COUNT(*) as count FROM purchase_orders`;
    console.log(`📋 Purchase Orders: ${pos[0].count}`);
    
    // Check vendors
    const vendors = await sql`SELECT COUNT(*) as count FROM vendors`;
    console.log(`🏢 Vendors: ${vendors[0].count}`);
    
    // Check warehouses
    const warehouses = await sql`SELECT COUNT(*) as count FROM warehouses`;
    console.log(`📦 Warehouses: ${warehouses[0].count}`);
    
    // Check inventory adjustments
    const adjustments = await sql`SELECT COUNT(*) as count FROM inventory_adjustments`;
    console.log(`📊 Inventory Adjustments: ${adjustments[0].count}`);
    
    // Check sales data
    const sales = await sql`SELECT COUNT(*) as count FROM sales_data`;
    console.log(`💰 Sales Data: ${sales[0].count}`);
    
    // Check user settings
    const settings = await sql`SELECT COUNT(*) as count FROM user_settings`;
    console.log(`⚙️  User Settings: ${settings[0].count}`);
    
    // Check for orphaned records (products without valid user_id)
    const orphanedProducts = await sql`
      SELECT COUNT(*) as count 
      FROM products p 
      LEFT JOIN users u ON p.user_id = u.id 
      WHERE u.id IS NULL
    `;
    if (orphanedProducts[0].count > 0) {
      console.log(`\n⚠️  Orphaned Products (no valid user): ${orphanedProducts[0].count}`);
    }
    
    // Check for test/demo data
    const testUsers = await sql`
      SELECT COUNT(*) as count 
      FROM users 
      WHERE email LIKE '%test%' 
         OR email LIKE '%demo%' 
         OR email LIKE '%example%'
    `;
    if (testUsers[0].count > 0) {
      console.log(`\n🧪 Test/Demo Users: ${testUsers[0].count}`);
    }
    
    // Summary
    console.log('\n📊 Summary:');
    console.log(`  Total Users: ${users.length}`);
    console.log(`  Total Products: ${products[0].count}`);
    console.log(`  Total Purchase Orders: ${pos[0].count}`);
    console.log(`  Total Vendors: ${vendors[0].count}`);
    console.log(`  Total Warehouses: ${warehouses[0].count}`);
    
    if (users.length === 0 && products[0].count === '0' && pos[0].count === '0') {
      console.log('\n✅ Database is clean - ready for production data!');
    } else {
      console.log('\n⚠️  Database contains data. Review above to determine if cleanup is needed.');
    }
    
  } catch (error) {
    console.error('❌ Error checking database:', error.message);
    console.error('Full error:', error);
  }
}

checkDatabase();
