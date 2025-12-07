/**
 * Test with swapped credentials (in case they're reversed)
 */

const axios = require('axios');

const CONFIG1 = {
  storeUrl: 'https://backyardlandscapesupply.com',
  consumerKey: 'cs_redacted24f0a504',
  consumerSecret: 'ck_redacted8ac046bb',
  proxyUrl: 'http://localhost:3002/api/woocommerce-proxy'
};

const CONFIG2 = {
  storeUrl: 'https://backyardlandscapesupply.com',
  consumerKey: 'ck_redacted8ac046bb', // Swapped
  consumerSecret: 'cs_redacted24f0a504', // Swapped
  proxyUrl: 'http://localhost:3002/api/woocommerce-proxy'
};

async function testConfig(config, label) {
  console.log(`\n${label}`);
  console.log('='.repeat(60));
  
  try {
    const response = await axios({
      method: 'POST',
      url: config.proxyUrl,
      headers: { 'Content-Type': 'application/json' },
      data: {
        storeUrl: config.storeUrl,
        consumerKey: config.consumerKey,
        consumerSecret: config.consumerSecret,
        endpoint: '/products?per_page=1',
        method: 'GET'
      },
      timeout: 30000,
      validateStatus: () => true
    });
    
    console.log(`Status: ${response.status}`);
    console.log(`Response Success: ${response.data?.success}`);
    console.log(`Response Status: ${response.data?.status}`);
    
    if (response.data?.error) {
      console.log(`Error: ${JSON.stringify(response.data.error)}`);
    }
    
    if (response.data?.products && Array.isArray(response.data.products)) {
      console.log(`✅ SUCCESS! Found ${response.data.products.length} products`);
      console.log(`Total products: ${response.data.totalItems || 'unknown'}`);
      return true;
    } else if (response.data?.totalItems) {
      console.log(`✅ SUCCESS! Total items: ${response.data.totalItems}`);
      return true;
    } else if (response.status === 200 && response.data?.success !== false) {
      console.log(`✅ SUCCESS! Connection works`);
      return true;
    } else {
      console.log(`❌ FAILED`);
      return false;
    }
    
  } catch (error) {
    console.log(`❌ ERROR: ${error.message}`);
    return false;
  }
}

async function runTests() {
  console.log('🧪 Testing Both Credential Configurations\n');
  
  const result1 = await testConfig(CONFIG1, 'Test 1: Original Configuration');
  const result2 = await testConfig(CONFIG2, 'Test 2: Swapped Configuration');
  
  console.log('\n' + '='.repeat(60));
  console.log('📊 Results:');
  console.log(`Original: ${result1 ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Swapped:  ${result2 ? '✅ PASS' : '❌ FAIL'}`);
  console.log('='.repeat(60));
}

runTests();


