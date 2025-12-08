#!/usr/bin/env node

/**
 * Final Verification Script
 * Tests the fixed setup with separate ports
 */

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testEndpoint(url, name) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { 'Accept': 'application/json' }
    });
    
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    
    if (response.ok && isJson) {
      const data = await response.json();
      log(`✅ ${name}: PASSED (Status: ${response.status})`, 'green');
      return { success: true, data };
    } else {
      log(`❌ ${name}: FAILED (Status: ${response.status}, Content-Type: ${contentType})`, 'red');
      return { success: false };
    }
  } catch (error) {
    log(`❌ ${name}: ERROR - ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

async function runTests() {
  log('\n============================================================', 'cyan');
  log('FINAL VERIFICATION - FIXED SETUP', 'cyan');
  log('============================================================\n', 'cyan');
  
  log('Testing with separate ports setup:', 'yellow');
  log('  - Vercel Dev: Port 3001 (API + Vite)', 'yellow');
  log('  - Vite Dev: Port 4010 (Frontend)', 'yellow');
  log('  - Proxy: Vite → Vercel (4010 → 3001)\n', 'yellow');
  
  const results = {
    vercelApi: await testEndpoint('http://localhost:3001/api/test-simple', 'Vercel API (Direct)'),
    vercelHealth: await testEndpoint('http://localhost:3001/api/health', 'Vercel Health (Direct)'),
    viteProxy: await testEndpoint('http://localhost:4010/api/health', 'Vite Proxy to API'),
    viteFrontend: await testEndpoint('http://localhost:4010', 'Vite Frontend'),
  };
  
  log('\n============================================================', 'cyan');
  log('RESULTS', 'cyan');
  log('============================================================\n', 'cyan');
  
  const passed = Object.values(results).filter(r => r.success).length;
  const total = Object.keys(results).length;
  
  Object.entries(results).forEach(([test, result]) => {
    if (result.success) {
      log(`✅ ${test}: PASSED`, 'green');
    } else {
      log(`❌ ${test}: FAILED`, 'red');
    }
  });
  
  log(`\n${passed}/${total} tests passed\n`, passed === total ? 'green' : 'yellow');
  
  if (passed === total) {
    log('🎉 All tests passed! Setup is working correctly.', 'green');
  } else {
    log('⚠️  Some tests failed. Check server status:', 'yellow');
    log('  1. Vercel dev: vercel dev --listen 3001', 'yellow');
    log('  2. Vite dev: npm run dev', 'yellow');
  }
}

runTests().catch(console.error);

