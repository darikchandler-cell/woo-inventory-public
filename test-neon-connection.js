/**
 * Test Neon Database Connection
 * This script tests the connection to your Neon database
 */

import { neon } from '@neondatabase/serverless';

// Your Neon connection string
const connectionString = 'postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

async function testConnection() {
  try {
    console.log('🔌 Testing Neon database connection...');
    
    const sql = neon(connectionString);
    
    // Test basic connection
    const result = await sql`SELECT NOW() as current_time, version() as postgres_version`;
    console.log('✅ Database connected successfully!');
    console.log('📅 Current time:', result[0].current_time);
    console.log('🐘 PostgreSQL version:', result[0].postgres_version);
    
    // Check if our tables exist
    console.log('\n📊 Checking for inventory tables...');
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `;
    
    console.log('📋 Tables found:');
    tables.forEach(table => console.log(`  - ${table.table_name}`));
    
    // Check if we have the expected tables
    const expectedTables = ['users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings'];
    const foundTables = tables.map(t => t.table_name);
    
    console.log('\n🎯 Expected vs Found:');
    expectedTables.forEach(table => {
      const exists = foundTables.includes(table);
      console.log(`  ${exists ? '✅' : '❌'} ${table}`);
    });
    
    if (expectedTables.every(table => foundTables.includes(table))) {
      console.log('\n🎉 All required tables exist! Your database is ready.');
    } else {
      console.log('\n⚠️  Some tables are missing. You may need to run the schema.sql file.');
    }
    
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    console.error('Full error:', error);
  }
}

testConnection();
