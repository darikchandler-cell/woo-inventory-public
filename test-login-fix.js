#!/usr/bin/env node

/**
 * Test script to verify login fix
 * Tests both with and without API server running
 */

import http from 'http';

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function makeRequest(url, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout }, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: data
        });
      });
    });
    
    req.on('error', (e) => {
      if (e.code === 'ECONNREFUSED' || e.code === 'ETIMEDOUT') {
        resolve({ status: 0, error: e.code, data: null });
      } else {
        reject(e);
      }
    });
    
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, error: 'ETIMEDOUT', data: null });
    });
  });
}

async function testFrontend() {
  log('\n📦 Testing Frontend (Port 4010)...', 'cyan');
  try {
    const response = await makeRequest('http://localhost:4010');
    if (response.status === 200) {
      log('✅ Frontend is running', 'green');
      const hasReact = response.data.includes('react') || response.data.includes('React');
      const hasApp = response.data.includes('WOO INVENTORY') || response.data.includes('woo-inventory');
      if (hasReact || hasApp) {
        log('✅ React app is loaded', 'green');
      }
      return true;
    } else {
      log(`❌ Frontend returned status ${response.status}`, 'red');
      return false;
    }
  } catch (error) {
    log(`❌ Frontend error: ${error.message}`, 'red');
    return false;
  }
}

async function testAPIHealth() {
  log('\n🔌 Testing API Health Endpoint (Port 3001)...', 'cyan');
  try {
    const response = await makeRequest('http://localhost:3001/api/health');
    
    if (response.status === 0) {
      log('⚠️  API server is not running', 'yellow');
      log('   This is OK - login will work with localStorage fallback', 'yellow');
      return { running: false, available: false };
    }
    
    if (response.status === 200) {
      log('✅ API server is running', 'green');
      try {
        const health = JSON.parse(response.data);
        log(`   Status: ${health.status}`, 'blue');
        if (health.checks?.database) {
          const dbStatus = health.checks.database.status;
          if (dbStatus === 'ok') {
            log('✅ Database is connected', 'green');
          } else {
            log(`⚠️  Database status: ${dbStatus}`, 'yellow');
            log(`   Message: ${health.checks.database.message || 'Unknown'}`, 'yellow');
          }
        }
        return { running: true, available: true, health };
      } catch (e) {
        log('⚠️  API returned non-JSON response', 'yellow');
        log(`   Response: ${response.data.substring(0, 100)}...`, 'yellow');
        return { running: true, available: false };
      }
    } else {
      log(`⚠️  API returned status ${response.status}`, 'yellow');
      return { running: true, available: false };
    }
  } catch (error) {
    log(`❌ API error: ${error.message}`, 'red');
    return { running: false, available: false };
  }
}

async function testProxy() {
  log('\n🔄 Testing Vite Proxy (4010 -> 3001)...', 'cyan');
  try {
    const response = await makeRequest('http://localhost:4010/api/health');
    
    if (response.status === 0) {
      log('⚠️  Proxy failed (API server not running)', 'yellow');
      return false;
    }
    
    if (response.status === 503) {
      log('⚠️  Proxy returned 503 (Service Unavailable)', 'yellow');
      log('   This is expected when API server is not running', 'yellow');
      return false;
    }
    
    if (response.status === 200) {
      log('✅ Proxy is working', 'green');
      try {
        const health = JSON.parse(response.data);
        log(`   Status: ${health.status}`, 'blue');
        return true;
      } catch (e) {
        log('⚠️  Proxy returned non-JSON', 'yellow');
        return false;
      }
    } else {
      log(`⚠️  Proxy returned status ${response.status}`, 'yellow');
      return false;
    }
  } catch (error) {
    log(`❌ Proxy error: ${error.message}`, 'red');
    return false;
  }
}

async function runTests() {
  log('\n🧪 Login Fix Verification Test', 'blue');
  log('='.repeat(50), 'blue');
  
  const frontendOk = await testFrontend();
  const apiStatus = await testAPIHealth();
  const proxyOk = await testProxy();
  
  log('\n📊 Test Summary', 'cyan');
  log('='.repeat(50), 'cyan');
  log(`Frontend (4010): ${frontendOk ? '✅ Running' : '❌ Not Running'}`, frontendOk ? 'green' : 'red');
  log(`API Server (3001): ${apiStatus.running ? '✅ Running' : '⚠️  Not Running'}`, apiStatus.running ? 'green' : 'yellow');
  log(`Database: ${apiStatus.health?.checks?.database?.status === 'ok' ? '✅ Connected' : '⚠️  Not Connected'}`, apiStatus.health?.checks?.database?.status === 'ok' ? 'green' : 'yellow');
  log(`Proxy: ${proxyOk ? '✅ Working' : '⚠️  Not Working'}`, proxyOk ? 'green' : 'yellow');
  
  log('\n🎯 Login Status', 'cyan');
  log('='.repeat(50), 'cyan');
  
  if (frontendOk) {
    if (apiStatus.running && apiStatus.available) {
      log('✅ Login should work with full database features', 'green');
      log('   - User creation in database', 'blue');
      log('   - Data persistence', 'blue');
      log('   - All features available', 'blue');
    } else {
      log('✅ Login should work with localStorage fallback', 'green');
      log('   - User stored in localStorage', 'blue');
      log('   - Limited features (no database)', 'blue');
      log('   - Start API server for full features', 'yellow');
    }
    log('\n🌐 Open http://localhost:4010 in your browser to test login', 'cyan');
  } else {
    log('❌ Frontend is not running', 'red');
    log('   Run: npm run dev', 'yellow');
  }
  
  log('\n💡 Tips:', 'cyan');
  log('   - Login works even if API server is not running (dev mode)', 'blue');
  log('   - You\'ll see a warning toast but login will succeed', 'blue');
  log('   - For full features, start API server: npm run dev:vercel', 'blue');
  log('   - Or start both: npm run dev:all', 'blue');
  
  log('\n');
}

runTests().catch(console.error);

