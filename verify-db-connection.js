/**
 * Database Connection Verification Script
 * Verifies Neon database connection and table existence
 * Run with: node verify-db-connection.js
 */

import { neon } from '@neondatabase/serverless';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const connectionString = process.env.DATABASE_URL || process.env.VITE_DATABASE_URL || '';

if (!connectionString) {
  console.error('❌ DATABASE_URL not found in environment variables');
  console.error('Please set DATABASE_URL in .env.local or Vercel environment variables');
  process.exit(1);
}

console.log('🔍 Verifying database connection...');
console.log('📍 Connection string:', connectionString.replace(/:[^:@]+@/, ':****@')); // Hide password

async function verifyConnection() {
  try {
    const sql = neon(connectionString);
    
    // Test 1: Basic connection
    console.log('\n📡 Test 1: Basic Connection...');
    const connectionTest = await sql`SELECT NOW() as current_time, version() as pg_version`;
    console.log('✅ Database connected!');
    console.log('   Current time:', connectionTest[0].current_time);
    console.log('   PostgreSQL version:', connectionTest[0].pg_version.split(' ')[0] + ' ' + connectionTest[0].pg_version.split(' ')[1]);
    
    // Test 2: Check required tables
    console.log('\n📊 Test 2: Checking Required Tables...');
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;
    
    const requiredTables = [
      'users',
      'products',
      'purchase_orders',
      'vendors',
      'warehouses',
      'inventory_adjustments',
      'sales_data',
      'user_settings'
    ];
    
    const existingTables = tables.map(t => t.table_name);
    const missingTables = requiredTables.filter(t => !existingTables.includes(t));
    
    console.log(`   Found ${existingTables.length} tables:`);
    existingTables.forEach(table => {
      const isRequired = requiredTables.includes(table);
      console.log(`   ${isRequired ? '✅' : '⚠️ '} ${table}${isRequired ? ' (required)' : ' (extra)'}`);
    });
    
    if (missingTables.length > 0) {
      console.log(`\n   ❌ Missing ${missingTables.length} required table(s):`);
      missingTables.forEach(table => console.log(`      - ${table}`));
      console.log('\n   💡 Run /database/schema.sql in Neon SQL Editor to create missing tables');
    } else {
      console.log('\n   ✅ All required tables exist!');
    }
    
    // Test 3: Check purchase_orders migration
    console.log('\n🔍 Test 3: Checking Purchase Orders Migration...');
    const poColumns = await sql`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'purchase_orders' 
      AND column_name IN ('received_by', 'received_at')
      ORDER BY column_name
    `;
    
    const poColumnNames = poColumns.map(c => c.column_name);
    const hasReceivedBy = poColumnNames.includes('received_by');
    const hasReceivedAt = poColumnNames.includes('received_at');
    
    if (hasReceivedBy && hasReceivedAt) {
      console.log('   ✅ Migration applied: received_by and received_at columns exist');
    } else {
      console.log('   ⚠️  Migration not applied:');
      if (!hasReceivedBy) console.log('      - Missing: received_by');
      if (!hasReceivedAt) console.log('      - Missing: received_at');
      console.log('   💡 Run /database/migration_001_add_po_received_fields.sql in Neon SQL Editor');
    }
    
    // Test 4: Check table row counts (optional)
    console.log('\n📈 Test 4: Table Row Counts...');
    for (const table of requiredTables) {
      if (existingTables.includes(table)) {
        try {
          const count = await sql`SELECT COUNT(*) as count FROM ${sql(table)}`;
          console.log(`   ${table}: ${count[0].count} rows`);
        } catch (err) {
          console.log(`   ${table}: Error counting rows`);
        }
      }
    }
    
    // Test 5: Test write operation (create test user if needed)
    console.log('\n✍️  Test 5: Testing Write Operation...');
    try {
      const testEmail = `test_${Date.now()}@verification.test`;
      const testUser = await sql`
        INSERT INTO users (email, password_hash, name, role)
        VALUES (${testEmail}, 'test_hash', 'Test User', 'user')
        RETURNING id, email
      `;
      console.log('   ✅ Write operation successful');
      console.log(`   Created test user: ${testUser[0].email} (ID: ${testUser[0].id})`);
      
      // Clean up test user
      await sql`DELETE FROM users WHERE email = ${testEmail}`;
      console.log('   🧹 Test user cleaned up');
    } catch (err) {
      console.log('   ⚠️  Write operation failed:', err.message);
    }
    
    console.log('\n✅ Database verification complete!');
    console.log('\n📋 Summary:');
    console.log('   ✅ Connection: Working');
    console.log(`   ✅ Tables: ${existingTables.length}/${requiredTables.length} required tables exist`);
    console.log(`   ${missingTables.length === 0 ? '✅' : '⚠️ '} Schema: ${missingTables.length === 0 ? 'Complete' : 'Missing tables'}`);
    console.log(`   ${hasReceivedBy && hasReceivedAt ? '✅' : '⚠️ '} Migration: ${hasReceivedBy && hasReceivedAt ? 'Applied' : 'Not applied'}`);
    
    if (missingTables.length === 0 && hasReceivedBy && hasReceivedAt) {
      console.log('\n🎉 Database is ready for production!');
    } else {
      console.log('\n⚠️  Please fix the issues above before deploying to production.');
    }
    
  } catch (error) {
    console.error('\n❌ Database connection failed!');
    console.error('Error:', error.message);
    console.error('\nTroubleshooting:');
    console.error('1. Verify DATABASE_URL is correct');
    console.error('2. Check Neon database is active (not paused)');
    console.error('3. Verify connection string format: postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require');
    console.error('4. Check network connectivity');
    process.exit(1);
  }
}

verifyConnection();

