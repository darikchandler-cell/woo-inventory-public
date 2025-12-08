/**
 * Direct database connection test
 * Tests if DATABASE_URL is accessible and database is reachable
 */

import { neon } from '@neondatabase/serverless';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env.local
try {
  const envFile = readFileSync(join(__dirname, '.env.local'), 'utf-8');
  envFile.split('\n').forEach(line => {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim().replace(/^["']|["']$/g, '');
      process.env[key] = value;
    }
  });
} catch (e) {
  console.log('⚠️  .env.local not found, using environment variables');
}

const connectionString = process.env.DATABASE_URL || process.env.VITE_DATABASE_URL || '';

if (!connectionString) {
  console.error('❌ DATABASE_URL not found in environment variables');
  console.error('Please set DATABASE_URL in .env.local or environment variables');
  process.exit(1);
}

console.log('✅ DATABASE_URL found in environment');
console.log('🔗 Testing database connection...\n');

try {
  const sql = neon(connectionString);
  
  // Test 1: Simple query
  console.log('Test 1: Basic connection...');
  const result = await sql`SELECT NOW() as current_time, version() as postgres_version`;
  console.log('✅ Connection successful!');
  console.log(`   Current time: ${result[0].current_time}`);
  console.log(`   PostgreSQL version: ${result[0].postgres_version.split(' ')[0]}\n`);
  
  // Test 2: Check tables
  console.log('Test 2: Checking required tables...');
  const tables = await sql`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings')
    ORDER BY table_name
  `;
  
  const requiredTables = ['users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings'];
  const foundTables = tables.map(t => t.table_name);
  const missingTables = requiredTables.filter(t => !foundTables.includes(t));
  
  console.log(`   Found ${foundTables.length} of ${requiredTables.length} required tables`);
  if (foundTables.length > 0) {
    console.log(`   Tables: ${foundTables.join(', ')}`);
  }
  
  if (missingTables.length > 0) {
    console.log(`   ⚠️  Missing tables: ${missingTables.join(', ')}`);
  } else {
    console.log('   ✅ All required tables exist!\n');
  }
  
  // Test 3: Check if we can read from a table
  console.log('Test 3: Testing data access...');
  try {
    const userCount = await sql`SELECT COUNT(*) as count FROM users`;
    console.log(`   ✅ Can read from users table (${userCount[0].count} users)`);
  } catch (e) {
    console.log(`   ⚠️  Cannot read from users table: ${e.message}`);
  }
  
  console.log('\n✅ Database connection test PASSED!');
  console.log('   Your app should be able to connect to the database.');
  process.exit(0);
  
} catch (error) {
  console.error('\n❌ Database connection FAILED!');
  console.error(`   Error: ${error.message}`);
  console.error('\n   Troubleshooting:');
  console.error('   1. Verify DATABASE_URL is correct');
  console.error('   2. Check if Neon database is active');
  console.error('   3. Verify network connection');
  process.exit(1);
}

