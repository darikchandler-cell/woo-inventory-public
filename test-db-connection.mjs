/**
 * Quick Database Connection Test
 * Tests if DATABASE_URL is accessible and database is reachable
 */

import { neon } from '@neondatabase/serverless';

// Get connection string from environment
const connectionString = process.env.DATABASE_URL || process.env.VITE_DATABASE_URL || '';

console.log('🔍 Database Connection Verification\n');
console.log('=' .repeat(50));

if (!connectionString) {
  console.log('❌ DATABASE_URL not found in environment variables');
  console.log('\n💡 To test locally:');
  console.log('   1. Create .env.local file');
  console.log('   2. Add: DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require');
  console.log('   3. Or test via Vercel health endpoint after deployment');
  console.log('\n📋 For Vercel deployment:');
  console.log('   - DATABASE_URL should be set in Vercel Dashboard → Settings → Environment Variables');
  console.log('   - Test via: https://your-app.vercel.app/api/health');
  process.exit(1);
}

console.log('✅ DATABASE_URL found in environment');
console.log('📍 Connection string:', connectionString.replace(/:[^:@]+@/, ':****@'));

try {
  console.log('\n📡 Attempting to connect to Neon database...');
  const sql = neon(connectionString);
  
  // Test 1: Basic connection
  console.log('\n🔌 Test 1: Basic Connection...');
  const result = await sql`SELECT NOW() as current_time, version() as pg_version`;
  console.log('   ✅ Connected successfully!');
  console.log('   📅 Current time:', result[0].current_time);
  console.log('   🐘 PostgreSQL:', result[0].pg_version.split(' ')[0] + ' ' + result[0].pg_version.split(' ')[1]);
  
  // Test 2: Check tables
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
  const foundRequired = requiredTables.filter(t => existingTables.includes(t));
  const missingTables = requiredTables.filter(t => !existingTables.includes(t));
  
  console.log(`   📋 Found ${existingTables.length} table(s) in database`);
  console.log(`   ✅ Required tables found: ${foundRequired.length}/${requiredTables.length}`);
  
  if (foundRequired.length > 0) {
    console.log('   ✅ Found tables:');
    foundRequired.forEach(table => console.log(`      - ${table}`));
  }
  
  if (missingTables.length > 0) {
    console.log('   ⚠️  Missing tables:');
    missingTables.forEach(table => console.log(`      - ${table}`));
    console.log('\n   💡 Run /database/schema.sql in Neon SQL Editor');
  } else {
    console.log('   ✅ All required tables exist!');
  }
  
  // Test 3: Check migration
  console.log('\n🔍 Test 3: Checking Migration Status...');
  const poColumns = await sql`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = 'purchase_orders' 
    AND column_name IN ('received_by', 'received_at')
  `;
  
  const hasReceivedBy = poColumns.some(c => c.column_name === 'received_by');
  const hasReceivedAt = poColumns.some(c => c.column_name === 'received_at');
  
  if (hasReceivedBy && hasReceivedAt) {
    console.log('   ✅ Migration applied: received_by and received_at columns exist');
  } else {
    console.log('   ⚠️  Migration not fully applied:');
    if (!hasReceivedBy) console.log('      - Missing: received_by');
    if (!hasReceivedAt) console.log('      - Missing: received_at');
    console.log('   💡 Run /database/migration_001_add_po_received_fields.sql');
  }
  
  // Test 4: Quick read test
  console.log('\n📖 Test 4: Testing Read Operation...');
  try {
    const userCount = await sql`SELECT COUNT(*) as count FROM users`;
    const productCount = await sql`SELECT COUNT(*) as count FROM products`;
    console.log(`   ✅ Read operations working`);
    console.log(`   👥 Users: ${userCount[0].count}`);
    console.log(`   📦 Products: ${productCount[0].count}`);
  } catch (err) {
    console.log('   ⚠️  Read test failed (tables might not exist yet):', err.message);
  }
  
  console.log('\n' + '='.repeat(50));
  console.log('✅ DATABASE CONNECTION VERIFIED!');
  console.log('\n📋 Summary:');
  console.log(`   ✅ Connection: Working`);
  console.log(`   ✅ Tables: ${foundRequired.length}/${requiredTables.length} required tables exist`);
  console.log(`   ${missingTables.length === 0 ? '✅' : '⚠️ '} Schema: ${missingTables.length === 0 ? 'Complete' : 'Missing ' + missingTables.length + ' table(s)'}`);
  console.log(`   ${hasReceivedBy && hasReceivedAt ? '✅' : '⚠️ '} Migration: ${hasReceivedBy && hasReceivedAt ? 'Applied' : 'Not applied'}`);
  
  if (missingTables.length === 0 && hasReceivedBy && hasReceivedAt) {
    console.log('\n🎉 Database is ready for production!');
  } else {
    console.log('\n⚠️  Please fix the issues above before deploying.');
  }
  
} catch (error) {
  console.log('\n❌ DATABASE CONNECTION FAILED!');
  console.log('Error:', error.message);
  console.log('\n🔧 Troubleshooting:');
  console.log('   1. Verify DATABASE_URL is correct');
  console.log('   2. Check Neon database is active (not paused)');
  console.log('   3. Verify connection string format: postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@host.neon.tech/db?sslmode=require');
  console.log('   4. Check network connectivity');
  console.log('   5. Verify SSL mode is set: ?sslmode=require');
  process.exit(1);
}

