/**
 * Simple Connection Test - Diagnose authentication issues
 */

const axios = require('axios');

const CONFIG = {
  storeUrl: 'https://backyardlandscapesupply.com',
  consumerKey: 'cs_redacted24f0a504',
  consumerSecret: 'ck_redacted8ac046bb',
  proxyUrl: 'http://localhost:3002/api/woocommerce-proxy'
};

async function testDirectConnection() {
  console.log('🔍 Testing Direct WooCommerce Connection...\n');
  
  try {
    const auth = Buffer.from(`${CONFIG.consumerKey}:${CONFIG.consumerSecret}`).toString('base64');
    
    // Try direct connection (bypass proxy)
    console.log('Testing direct API call...');
    const directResponse = await axios({
      method: 'GET',
      url: `${CONFIG.storeUrl}/wp-json/wc/v3/products?per_page=1`,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000,
      validateStatus: () => true
    });
    
    console.log(`Direct call status: ${directResponse.status}`);
    if (directResponse.status === 200) {
      console.log('✅ Direct connection works!');
      console.log(`   Products available: ${directResponse.headers['x-wp-total'] || 'unknown'}`);
    } else {
      console.log(`❌ Direct connection failed: ${directResponse.status}`);
      console.log(`   Response: ${JSON.stringify(directResponse.data, null, 2)}`);
    }
    
  } catch (error) {
    console.log(`❌ Direct connection error: ${error.message}`);
  }
}

async function testViaProxy() {
  console.log('\n🌐 Testing via Proxy...\n');
  
  try {
    const response = await axios({
      method: 'POST',
      url: CONFIG.proxyUrl,
      headers: { 'Content-Type': 'application/json' },
      data: {
        storeUrl: CONFIG.storeUrl,
        consumerKey: CONFIG.consumerKey,
        consumerSecret: CONFIG.consumerSecret,
        endpoint: '/products?per_page=1',
        method: 'GET'
      },
      timeout: 30000,
      validateStatus: () => true
    });
    
    console.log(`Proxy call status: ${response.status}`);
    console.log(`Response success: ${response.data?.success}`);
    console.log(`Response status: ${response.data?.status}`);
    
    if (response.data?.error) {
      console.log(`Error: ${response.data.error}`);
    }
    
    if (response.data?.products) {
      console.log(`✅ Products via proxy: ${response.data.products.length}`);
    } else if (response.data?.totalItems) {
      console.log(`✅ Total items available: ${response.data.totalItems}`);
    }
    
    console.log('\nFull response:');
    console.log(JSON.stringify(response.data, null, 2));
    
  } catch (error) {
    console.log(`❌ Proxy call error: ${error.message}`);
    if (error.response) {
      console.log(`   Status: ${error.response.status}`);
      console.log(`   Data: ${JSON.stringify(error.response.data, null, 2)}`);
    }
  }
}

async function runTests() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 WooCommerce Connection Diagnostic');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`Store: ${CONFIG.storeUrl}`);
  console.log(`Consumer Key: ${CONFIG.consumerKey.substring(0, 20)}...`);
  console.log('═══════════════════════════════════════════════════════\n');
  
  await testDirectConnection();
  await testViaProxy();
  
  console.log('\n═══════════════════════════════════════════════════════\n');
}

runTests();


