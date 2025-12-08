#!/usr/bin/env node

/**
 * Test Production Health Endpoint
 * Tests the deployed Vercel production API
 */

const PRODUCTION_URL = 'https://woo-inventory.vercel.app';

async function testProduction() {
  console.log('\n============================================================');
  console.log('PRODUCTION HEALTH CHECK');
  console.log('============================================================\n');
  
  try {
    console.log(`Testing: ${PRODUCTION_URL}/api/health`);
    const response = await fetch(`${PRODUCTION_URL}/api/health`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(10000)
    });
    
    const contentType = response.headers.get('content-type');
    console.log(`Status: ${response.status}`);
    console.log(`Content-Type: ${contentType}`);
    
    if (contentType && contentType.includes('application/json')) {
      const data = await response.json();
      console.log('\n✅ Response (JSON):');
      console.log(JSON.stringify(data, null, 2));
      
      if (data.checks?.database?.status === 'ok') {
        console.log('\n✅ Production database: CONNECTED');
      } else {
        console.log('\n❌ Production database: NOT CONNECTED');
        console.log(`   Error: ${data.checks?.database?.message || 'Unknown'}`);
      }
    } else {
      const text = await response.text();
      console.log('\n❌ Response is not JSON:');
      console.log(text.substring(0, 200));
    }
  } catch (error) {
    console.error('\n❌ Production test failed:');
    console.error(`   ${error.message}`);
  }
}

testProduction();

