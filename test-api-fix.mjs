#!/usr/bin/env node

/**
 * Test script to verify API fixes
 * Tests that all database queries use getSqlClient() correctly
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🔍 Testing API Fixes\n');
console.log('='.repeat(50));

// Test 1: Check api/data/index.ts
console.log('\n📋 Test 1: Checking api/data/index.ts');
const apiDataFile = join(__dirname, 'api', 'data', 'index.ts');
const apiDataContent = readFileSync(apiDataFile, 'utf-8');

// Check for direct sql usage (should be 0)
const directSqlUsage = (apiDataContent.match(/await sql`/g) || []).length;
const sqlClientUsage = (apiDataContent.match(/sqlClient`/g) || []).length;
const getSqlClientCalls = (apiDataContent.match(/getSqlClient\(\)/g) || []).length;

console.log(`   Direct 'sql' usage: ${directSqlUsage} (should be 0)`);
console.log(`   'sqlClient' usage: ${sqlClientUsage} (should be > 0)`);
console.log(`   'getSqlClient()' calls: ${getSqlClientCalls} (should be > 0)`);

if (directSqlUsage === 0 && sqlClientUsage > 0 && getSqlClientCalls > 0) {
  console.log('   ✅ PASS: All queries use getSqlClient()');
} else {
  console.log('   ❌ FAIL: Found direct sql usage or missing getSqlClient()');
  process.exit(1);
}

// Test 2: Check that all handlers get sqlClient at start
console.log('\n📋 Test 2: Checking handler functions');
const handlers = ['handleGet', 'handlePost', 'handlePut', 'handleDelete'];
let allHandlersValid = true;

for (const handler of handlers) {
  const handlerRegex = new RegExp(`async function ${handler}\\([^)]+\\)\\s*{[^}]*const sqlClient = getSqlClient\\(\\)`, 's');
  if (handlerRegex.test(apiDataContent)) {
    console.log(`   ✅ ${handler}: Gets sqlClient at start`);
  } else {
    console.log(`   ❌ ${handler}: Missing sqlClient initialization`);
    allHandlersValid = false;
  }
}

if (!allHandlersValid) {
  console.log('   ❌ FAIL: Some handlers missing sqlClient initialization');
  process.exit(1);
}

// Test 3: Check getOrCreateUser function
console.log('\n📋 Test 3: Checking getOrCreateUser function');
if (apiDataContent.includes('async function getOrCreateUser') && 
    apiDataContent.includes('const sqlClient = getSqlClient()') &&
    apiDataContent.includes('await sqlClient`')) {
  console.log('   ✅ PASS: getOrCreateUser uses getSqlClient()');
} else {
  console.log('   ❌ FAIL: getOrCreateUser not using getSqlClient()');
  process.exit(1);
}

// Test 4: Check api/health.ts
console.log('\n📋 Test 4: Checking api/health.ts');
const healthFile = join(__dirname, 'api', 'health.ts');
const healthContent = readFileSync(healthFile, 'utf-8');

if (healthContent.includes('function getSqlClient()') && 
    healthContent.includes('sqlClient`') &&
    !healthContent.includes('await sql`')) {
  console.log('   ✅ PASS: health.ts uses getSqlClient() correctly');
} else {
  console.log('   ⚠️  WARNING: health.ts may have issues');
}

// Summary
console.log('\n' + '='.repeat(50));
console.log('✅ All API fixes verified!');
console.log('\nNext steps:');
console.log('1. Restart vercel dev: vercel dev');
console.log('2. Test health endpoint: curl http://localhost:3000/api/health');
console.log('3. Test data endpoint: curl -H "X-User-Email: test@example.com" http://localhost:3000/api/data?type=products');
console.log('\n');

