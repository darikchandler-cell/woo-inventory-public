#!/usr/bin/env node

/**
 * Test Database Connection from Vercel Dev Context
 * This simulates how Vercel dev reads environment variables
 */

import { neon } from '@neondatabase/serverless';
import { readFileSync, existsSync } from 'fs';

// Load .env.local manually (Vercel dev does this automatically)
let envVars = {};
if (existsSync('.env.local')) {
  const content = readFileSync('.env.local', 'utf-8');
  content.split('\n').forEach(line => {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim().replace(/^["']|["']$/g, '');
      envVars[key] = value;
      process.env[key] = value;
    }
  });
  console.log('✅ Loaded .env.local');
} else {
  console.log('❌ .env.local not found');
  process.exit(1);
}

const connectionString = (process.env.DATABASE_URL || process.env.VITE_DATABASE_URL || '').trim();

if (!connectionString) {
  console.error('❌ DATABASE_URL not found');
  console.error('Available env vars:', Object.keys(process.env).filter(k => k.includes('DATABASE')));
  process.exit(1);
}

console.log('✅ DATABASE_URL found');
console.log('   Connection string length:', connectionString.length);
console.log('   Starts with:', connectionString.substring(0, 20) + '...');

try {
  console.log('\n🔌 Testing Neon connection...');
  const sql = neon(connectionString);
  
  const result = await sql`SELECT NOW() as time, version() as version`;
  console.log('✅ Connection successful!');
  console.log('   Time:', result[0].time);
  console.log('   PostgreSQL:', result[0].version.split(' ')[0]);
  
  // Test tables
  const tables = await sql`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings')
    ORDER BY table_name
  `;
  
  console.log(`✅ Found ${tables.length} required tables`);
  process.exit(0);
} catch (error) {
  console.error('❌ Connection failed:', error.message);
  if (error.stack) {
    console.error('Stack:', error.stack.split('\n').slice(0, 5).join('\n'));
  }
  process.exit(1);
}

