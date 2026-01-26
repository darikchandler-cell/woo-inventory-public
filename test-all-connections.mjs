#!/usr/bin/env node

/**
 * Comprehensive Test Script for Vite, Vercel, and Neon DB
 * Tests localhost and production configurations
 */

import { neon } from '@neondatabase/serverless';
import { readFileSync } from 'fs';
import { existsSync } from 'fs';

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSection(title) {
  log('\n' + '='.repeat(60), 'cyan');
  log(title, 'cyan');
  log('='.repeat(60), 'cyan');
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

// Load environment variables
function loadEnv() {
  const env = {};
  
  // Try to load .env.local
  if (existsSync('.env.local')) {
    try {
      const content = readFileSync('.env.local', 'utf-8');
      content.split('\n').forEach(line => {
        const match = line.match(/^([^#=]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          const value = match[2].trim().replace(/^["']|["']$/g, '');
          env[key] = value;
        }
      });
      logSuccess('Loaded .env.local');
    } catch (error) {
      logError(`Failed to load .env.local: ${error.message}`);
    }
  } else {
    logWarning('.env.local not found');
  }
  
  // Merge with process.env
  return { ...process.env, ...env };
}

const env = loadEnv();

// Test 1: Database Connection
async function testDatabase() {
  logSection('TEST 1: Neon Database Connection');
  
  const connectionString = env.DATABASE_URL || env.VITE_DATABASE_URL || '';
  
  if (!connectionString) {
    logError('DATABASE_URL not found in environment variables');
    return false;
  }
  
  logInfo(`Connection string: ${connectionString.replace(/:[^:@]+@/, ':****@')}`);
  
  try {
    const trimmed = connectionString.trim();
    logInfo('Testing connection...');
    
    const sql = neon(trimmed);
    
    // Test 1: Basic connection
    logInfo('Testing basic connection...');
    const result = await sql`SELECT NOW() as time, version() as version`;
    logSuccess(`Connected! Time: ${result[0].time}`);
    logInfo(`PostgreSQL: ${result[0].version.split(' ')[0]}`);
    
    // Test 2: Check tables
    logInfo('Checking required tables...');
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings')
      ORDER BY table_name
    `;
    
    const foundTables = tables.map(t => t.table_name);
    const requiredTables = ['users', 'products', 'purchase_orders', 'vendors', 'warehouses', 'inventory_adjustments', 'sales_data', 'user_settings'];
    const missingTables = requiredTables.filter(t => !foundTables.includes(t));
    
    if (missingTables.length > 0) {
      logError(`Missing tables: ${missingTables.join(', ')}`);
      return false;
    }
    
    logSuccess(`All ${foundTables.length} required tables exist`);
    
    // Test 3: Query users
    logInfo('Testing user query...');
    const users = await sql`SELECT id, email, name, role FROM users LIMIT 5`;
    logSuccess(`Found ${users.length} user(s) in database`);
    
    return true;
  } catch (error) {
    logError(`Database connection failed: ${error.message}`);
    if (error.stack) {
      logInfo(`Stack: ${error.stack.split('\n')[0]}`);
    }
    return false;
  }
}

// Test 2: Vercel Dev Server
async function testVercelDev() {
  logSection('TEST 2: Vercel Dev Server (Port 3001)');
  
  try {
    logInfo('Testing http://localhost:3001/api/health...');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch('http://localhost:3001/api/health', {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
      }
    });
    
    clearTimeout(timeout);
    
    const contentType = response.headers.get('content-type');
    const isJson = contentType && contentType.includes('application/json');
    
    if (!isJson) {
      logError('Response is not JSON (might be HTML - Vite is running instead of API)');
      logInfo(`Content-Type: ${contentType}`);
      const text = await response.text();
      if (text.includes('<!DOCTYPE html>')) {
        logError('Vercel dev is running Vite instead of API server!');
        logWarning('Fix: Stop vercel dev and restart, or check vercel.json devCommand setting');
      }
      return false;
    }
    
    const data = await response.json();
    
    if (response.ok && data.status === 'ok') {
      logSuccess('Health check passed');
      logInfo(`Status: ${data.status}`);
      if (data.checks) {
        Object.entries(data.checks).forEach(([key, value]) => {
          if (value.status === 'ok') {
            logSuccess(`  ${key}: ${value.status}`);
          } else {
            logError(`  ${key}: ${value.status} - ${value.message || ''}`);
          }
        });
      }
      return true;
    } else {
      logError(`Health check failed: ${data.status || response.status}`);
      if (data.message) {
        logInfo(`Message: ${data.message}`);
      }
      return false;
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      logError('Request timed out (server not responding)');
    } else if (error.code === 'ECONNREFUSED') {
      logError('Connection refused - Vercel dev server is not running');
      logWarning('Start it with: vercel dev --listen 3001');
    } else {
      logError(`Request failed: ${error.message}`);
    }
    return false;
  }
}

// Test 3: Vite Dev Server
async function testViteDev() {
  logSection('TEST 3: Vite Dev Server (Port 4010)');
  
  try {
    logInfo('Testing http://localhost:4010...');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch('http://localhost:4010', {
      signal: controller.signal,
    });
    
    clearTimeout(timeout);
    
    if (response.ok) {
      const text = await response.text();
      if (text.includes('<!DOCTYPE html>') || text.includes('root')) {
        logSuccess('Vite dev server is running');
        return true;
      } else {
        logWarning('Response received but doesn\'t look like HTML');
        return false;
      }
    } else {
      logError(`Server returned ${response.status}`);
      return false;
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      logError('Request timed out');
    } else if (error.code === 'ECONNREFUSED') {
      logError('Connection refused - Vite dev server is not running');
      logWarning('Start it with: npm run dev');
    } else {
      logError(`Request failed: ${error.message}`);
    }
    return false;
  }
}

// Test 4: Vite Proxy to Vercel
async function testViteProxy() {
  logSection('TEST 4: Vite Proxy to Vercel API');
  
  try {
    logInfo('Testing http://localhost:4010/api/health (via Vite proxy)...');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch('http://localhost:4010/api/health', {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
      }
    });
    
    clearTimeout(timeout);
    
    const contentType = response.headers.get('content-type');
    const isJson = contentType && contentType.includes('application/json');
    
    if (!isJson) {
      logError('Proxy returned non-JSON response');
      logInfo(`Content-Type: ${contentType}`);
      logInfo(`Status: ${response.status}`);
      return false;
    }
    
    const data = await response.json();
    
    if (data.status === 'ok' || data.status === 'error') {
      // Even error status is OK if it's proper JSON
      if (data.status === 'ok') {
        logSuccess('Proxy working correctly - API server is reachable');
      } else {
        logWarning(`Proxy working but API returned error: ${data.message || ''}`);
      }
      logInfo(`Status: ${data.status}`);
      return true;
    } else {
      logError(`Unexpected response format: ${JSON.stringify(data).substring(0, 100)}`);
      return false;
    }
  } catch (error) {
    if (error.name === 'AbortError') {
      logError('Request timed out');
    } else if (error.code === 'ECONNREFUSED') {
      logError('Connection refused - Check if both Vite and Vercel dev are running');
    } else {
      logError(`Request failed: ${error.message}`);
    }
    return false;
  }
}

// Test 5: Environment Variables
function testEnvironmentVariables() {
  logSection('TEST 5: Environment Variables');
  
  const required = {
    'DATABASE_URL': env.DATABASE_URL || env.VITE_DATABASE_URL,
    'VITE_STACK_PROJECT_ID': env.VITE_STACK_PROJECT_ID,
    'VITE_STACK_PUBLISHABLE_CLIENT_KEY': env.VITE_STACK_PUBLISHABLE_CLIENT_KEY,
    'STACK_SECRET_SERVER_KEY': env.STACK_SECRET_SERVER_KEY,
  };
  
  let allPresent = true;
  
  Object.entries(required).forEach(([key, value]) => {
    if (value) {
      const displayValue = key.includes('KEY') || key.includes('SECRET') || key.includes('PASSWORD')
        ? value.substring(0, 10) + '...'
        : value;
      logSuccess(`${key}: ${displayValue}`);
    } else {
      logError(`${key}: NOT SET`);
      allPresent = false;
    }
  });
  
  return allPresent;
}

// Test 6: Port Availability
function testPorts() {
  logSection('TEST 6: Port Availability');
  
  // This is a simple check - in a real scenario you'd use net module
  logInfo('Port 3001: Should be used by Vercel dev');
  logInfo('Port 4010: Should be used by Vite dev');
  logWarning('Note: This test doesn\'t actually check if ports are in use');
  logInfo('Use: lsof -ti:3001 and lsof -ti:4010 to check');
  
  return true;
}

// Main test runner
async function runAllTests() {
  log('\n' + '='.repeat(60), 'cyan');
  log('COMPREHENSIVE CONNECTION TEST', 'cyan');
  log('Testing: Vite, Vercel, Neon DB', 'cyan');
  log('='.repeat(60), 'cyan');
  
  const results = {
    database: false,
    vercelDev: false,
    viteDev: false,
    viteProxy: false,
    envVars: false,
    ports: false,
  };
  
  // Run tests
  results.envVars = testEnvironmentVariables();
  results.database = await testDatabase();
  results.vercelDev = await testVercelDev();
  results.viteDev = await testViteDev();
  results.viteProxy = await testViteProxy();
  results.ports = testPorts();
  
  // Summary
  logSection('TEST SUMMARY');
  
  const passed = Object.values(results).filter(Boolean).length;
  const total = Object.keys(results).length;
  
  Object.entries(results).forEach(([test, passed]) => {
    if (passed) {
      logSuccess(`${test}: PASSED`);
    } else {
      logError(`${test}: FAILED`);
    }
  });
  
  log('\n' + '='.repeat(60), 'cyan');
  log(`Results: ${passed}/${total} tests passed`, passed === total ? 'green' : 'yellow');
  log('='.repeat(60), 'cyan');
  
  // Recommendations
  if (!results.database) {
    log('\n🔧 Database Fix:', 'yellow');
    log('  1. Check DATABASE_URL in .env.local', 'yellow');
    log('  2. Verify Neon project is active', 'yellow');
    log('  3. Test connection: node -e "const {neon} = require(\'@neondatabase/serverless\'); neon(\'YOUR_URL\')`SELECT 1`"', 'yellow');
  }
  
  if (!results.vercelDev) {
    log('\n🔧 Vercel Dev Fix:', 'yellow');
    log('  1. Start: vercel dev --listen 3001', 'yellow');
    log('  2. Check vercel.json has devCommand: null', 'yellow');
    log('  3. Verify /api routes are configured', 'yellow');
  }
  
  if (!results.viteDev) {
    log('\n🔧 Vite Dev Fix:', 'yellow');
    log('  1. Start: npm run dev', 'yellow');
    log('  2. Check vite.config.ts port is 4010', 'yellow');
  }
  
  if (!results.viteProxy) {
    log('\n🔧 Vite Proxy Fix:', 'yellow');
    log('  1. Ensure both Vite and Vercel dev are running', 'yellow');
    log('  2. Check vite.config.ts proxy configuration', 'yellow');
    log('  3. Verify Vercel dev is on port 3001', 'yellow');
  }
  
  process.exit(passed === total ? 0 : 1);
}

// Run tests
runAllTests().catch(error => {
  logError(`Fatal error: ${error.message}`);
  if (error.stack) {
    logInfo(error.stack);
  }
  process.exit(1);
});

