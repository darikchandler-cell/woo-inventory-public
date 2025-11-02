/**
 * Comprehensive WooCommerce Integration Test Script
 * Tests all integration functionality with actual WooCommerce store
 * 
 * Usage: node test-woocommerce-integration.js
 */

const axios = require('axios');

// Configuration
const CONFIG = {
  storeUrl: 'https://backyardlandscapesupply.com',
  consumerKey: 'ck_redacted8ac046bb', // Correct: ck_ prefix = Consumer Key
  consumerSecret: 'cs_redacted24f0a504', // Correct: cs_ prefix = Consumer Secret
  proxyUrl: 'http://localhost:3002/api/woocommerce-proxy'
};

// Test results
const results = {
  passed: 0,
  failed: 0,
  tests: []
};

// Helper: Create auth header
function createAuth(consumerKey, consumerSecret) {
  return Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
}

// Helper: Log test result
function logTest(name, passed, details = '') {
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`\n${status}: ${name}`);
  if (details) {
    console.log(`   ${details}`);
  }
  
  results.tests.push({ name, passed, details });
  if (passed) {
    results.passed++;
  } else {
    results.failed++;
  }
}

// Helper: Make API request via proxy
async function makeRequest(endpoint, method = 'GET', data = null) {
  try {
    const response = await axios({
      method: 'POST',
      url: CONFIG.proxyUrl,
      headers: {
        'Content-Type': 'application/json'
      },
      data: {
        storeUrl: CONFIG.storeUrl,
        consumerKey: CONFIG.consumerKey,
        consumerSecret: CONFIG.consumerSecret,
        endpoint: endpoint,
        method: method,
        data: data
      },
      timeout: 30000
    });
    
      const responseStatus = response.status || response.data?.status;
      const isSuccess = responseStatus >= 200 && responseStatus < 300 && response.data.success !== false;
      
      return {
        success: isSuccess,
        status: responseStatus,
        data: response.data?.products || response.data?.orders || response.data,
        totalPages: response.data?.totalPages,
        totalItems: response.data?.totalItems,
        error: isSuccess ? null : (response.data?.error || response.data?.message || `HTTP ${responseStatus}`)
      };
    } catch (error) {
      const statusCode = error.response?.status;
      const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message;
      
      return {
        success: false,
        status: statusCode,
        error: statusCode === 401 
          ? `Authentication failed (401). Check Consumer Key and Secret. Details: ${errorMessage}`
          : errorMessage,
        data: null
      };
    }
}

// Test 1: Connection Test
async function testConnection() {
  console.log('\n🔌 Testing WooCommerce Connection...');
  
  try {
    // Try system_status first (more lenient)
    let result = await makeRequest('/system_status');
    
    // If that fails, try products endpoint
    if (!result.success && result.status !== 200) {
      console.log('   system_status failed, trying products endpoint...');
      result = await makeRequest('/products?per_page=1&page=1');
    }
    
    if (result.success || result.status === 200) {
      logTest('Connection Test', true, 'Successfully connected to WooCommerce');
      return true;
    } else {
      const errorMsg = result.error || `HTTP ${result.status}`;
      logTest('Connection Test', false, `Failed: ${errorMsg}`);
      console.log('   ⚠️  Authentication may be failing. Check:');
      console.log('      - Consumer Key and Secret are correct');
      console.log('      - WooCommerce REST API is enabled');
      console.log('      - API user has proper permissions');
      return false;
    }
  } catch (error) {
    logTest('Connection Test', false, `Error: ${error.message}`);
    return false;
  }
}

// Test 2: Fetch Products (First Page)
async function testFetchProducts() {
  console.log('\n📦 Testing Product Fetching...');
  
  try {
    const result = await makeRequest('/products?per_page=10&page=1');
    
    if (result.success && result.data && Array.isArray(result.data)) {
      const productCount = result.data.length;
      const hasSkus = result.data.filter(p => p.sku && p.sku.trim()).length;
      
      logTest('Fetch Products', true, 
        `Fetched ${productCount} products (${hasSkus} with SKUs), ` +
        `Total in store: ${result.totalItems || 'unknown'}`
      );
      
      // Log sample products
      if (productCount > 0) {
        console.log('\n   Sample Products:');
        result.data.slice(0, 3).forEach(p => {
          console.log(`   - ${p.name} (SKU: ${p.sku || 'NO SKU'}) - Stock: ${p.stock_quantity || 0}`);
        });
      }
      
      return { success: true, products: result.data, totalItems: result.totalItems };
    } else {
      logTest('Fetch Products', false, `Failed: ${result.error || 'No products returned'}`);
      return { success: false, products: [], totalItems: 0 };
    }
  } catch (error) {
    logTest('Fetch Products', false, `Error: ${error.message}`);
    return { success: false, products: [], totalItems: 0 };
  }
}

// Test 3: Fetch All Products (Pagination)
async function testFetchAllProducts() {
  console.log('\n📦 Testing Full Product Sync (Pagination)...');
  
  try {
    let allProducts = [];
    let page = 1;
    let totalPages = 1;
    let hasMore = true;
    
    while (hasMore && page <= 10) { // Limit to 10 pages for testing
      const result = await makeRequest(`/products?per_page=100&page=${page}`);
      
      if (result.success && result.data && Array.isArray(result.data)) {
        allProducts = [...allProducts, ...result.data];
        totalPages = result.totalPages || 1;
        
        console.log(`   Fetched page ${page}/${totalPages} (${result.data.length} products)...`);
        
        if (page >= totalPages || result.data.length === 0) {
          hasMore = false;
        } else {
          page++;
        }
      } else {
        hasMore = false;
      }
    }
    
    if (allProducts.length > 0) {
      const withSkus = allProducts.filter(p => p.sku && p.sku.trim()).length;
      const withStock = allProducts.filter(p => p.stock_quantity > 0).length;
      
      logTest('Fetch All Products (Pagination)', true,
        `Total: ${allProducts.length} products, ` +
        `${withSkus} with SKUs, ${withStock} with stock`
      );
      
      return { success: true, products: allProducts };
    } else {
      logTest('Fetch All Products (Pagination)', false, 'No products fetched');
      return { success: false, products: [] };
    }
  } catch (error) {
    logTest('Fetch All Products (Pagination)', false, `Error: ${error.message}`);
    return { success: false, products: [] };
  }
}

// Test 4: Fetch Orders (All Statuses)
async function testFetchOrders() {
  console.log('\n🛒 Testing Order Fetching...');
  
  try {
    // Test with all statuses
    const statuses = 'completed,processing,on-hold,pending,cancelled,refunded,failed';
    const result = await makeRequest(`/orders?per_page=50&page=1&status=${statuses}`);
    
    if (result.success && result.data && Array.isArray(result.data)) {
      const orderCount = result.data.length;
      const statusBreakdown = {};
      
      result.data.forEach(order => {
        const status = order.status || 'unknown';
        statusBreakdown[status] = (statusBreakdown[status] || 0) + 1;
      });
      
      const hasLineItems = result.data.filter(o => o.line_items && o.line_items.length > 0).length;
      const totalItems = result.totalItems || 0;
      
      logTest('Fetch Orders', true,
        `Fetched ${orderCount} orders (Total: ${totalItems}), ` +
        `${hasLineItems} with line items`
      );
      
      console.log('\n   Order Status Breakdown:');
      Object.entries(statusBreakdown).forEach(([status, count]) => {
        console.log(`   - ${status}: ${count}`);
      });
      
      // Show sample orders
      if (orderCount > 0) {
        console.log('\n   Sample Orders:');
        result.data.slice(0, 3).forEach(order => {
          const itemCount = order.line_items ? order.line_items.length : 0;
          console.log(`   - Order #${order.id} (${order.status}): $${order.total || 0} - ${itemCount} items`);
        });
      }
      
      return { success: true, orders: result.data, totalItems };
    } else {
      logTest('Fetch Orders', false, `Failed: ${result.error || 'No orders returned'}`);
      return { success: false, orders: [], totalItems: 0 };
    }
  } catch (error) {
    logTest('Fetch Orders', false, `Error: ${error.message}`);
    return { success: false, orders: [], totalItems: 0 };
  }
}

// Test 5: Test Order Status Handling
async function testOrderStatusHandling() {
  console.log('\n🔄 Testing Order Status Handling...');
  
  try {
    const result = await makeRequest('/orders?per_page=100&page=1&status=completed,processing,on-hold,cancelled,refunded');
    
    if (result.success && result.data && Array.isArray(result.data)) {
      const completed = result.data.filter(o => o.status === 'completed').length;
      const processing = result.data.filter(o => o.status === 'processing').length;
      const cancelled = result.data.filter(o => o.status === 'cancelled').length;
      const refunded = result.data.filter(o => o.status === 'refunded').length;
      
      const shouldReduce = completed + processing + result.data.filter(o => o.status === 'on-hold').length;
      const shouldRestore = cancelled + refunded;
      
      logTest('Order Status Handling', true,
        `Orders that reduce inventory: ${shouldReduce}, ` +
        `Orders that restore inventory: ${shouldRestore}`
      );
      
      return { 
        success: true, 
        shouldReduce, 
        shouldRestore,
        completed,
        cancelled,
        refunded
      };
    } else {
      logTest('Order Status Handling', false, 'Could not fetch orders');
      return { success: false };
    }
  } catch (error) {
    logTest('Order Status Handling', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// Test 6: Test SKU Matching
async function testSkuMatching() {
  console.log('\n🔍 Testing SKU Matching...');
  
  try {
    const productResult = await makeRequest('/products?per_page=100&page=1');
    const orderResult = await makeRequest('/orders?per_page=50&page=1&status=completed,processing');
    
    if (productResult.success && productResult.data && orderResult.success && orderResult.data) {
      const productSkus = new Set(
        productResult.data
          .filter(p => p.sku && p.sku.trim())
          .map(p => p.sku.trim())
      );
      
      const orderSkus = new Set();
      orderResult.data.forEach(order => {
        if (order.line_items) {
          order.line_items.forEach(item => {
            if (item.sku && item.sku.trim()) {
              orderSkus.add(item.sku.trim());
            }
          });
        }
      });
      
      const matchingSkus = Array.from(orderSkus).filter(sku => productSkus.has(sku));
      const missingSkus = Array.from(orderSkus).filter(sku => !productSkus.has(sku));
      
      logTest('SKU Matching', true,
        `Product SKUs: ${productSkus.size}, ` +
        `Order SKUs: ${orderSkus.size}, ` +
        `Matching: ${matchingSkus.length}, ` +
        `Missing: ${missingSkus.length}`
      );
      
      if (missingSkus.length > 0 && missingSkus.length <= 5) {
        console.log('\n   Missing SKUs in products:');
        missingSkus.forEach(sku => console.log(`   - ${sku}`));
      }
      
      return { 
        success: true, 
        productSkus: productSkus.size,
        orderSkus: orderSkus.size,
        matching: matchingSkus.length,
        missing: missingSkus.length
      };
    } else {
      logTest('SKU Matching', false, 'Could not fetch products or orders');
      return { success: false };
    }
  } catch (error) {
    logTest('SKU Matching', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// Test 7: Test Order Line Items
async function testOrderLineItems() {
  console.log('\n📋 Testing Order Line Items...');
  
  try {
    const result = await makeRequest('/orders?per_page=50&page=1&status=completed,processing');
    
    if (result.success && result.data && Array.isArray(result.data)) {
      let totalItems = 0;
      let itemsWithSkus = 0;
      let itemsWithQuantities = 0;
      
      result.data.forEach(order => {
        if (order.line_items) {
          order.line_items.forEach(item => {
            totalItems++;
            if (item.sku && item.sku.trim()) itemsWithSkus++;
            if (item.quantity && item.quantity > 0) itemsWithQuantities++;
          });
        }
      });
      
      const validItems = result.data.filter(o => 
        o.line_items && o.line_items.length > 0
      ).length;
      
      logTest('Order Line Items', true,
        `Orders with items: ${validItems}/${result.data.length}, ` +
        `Total line items: ${totalItems}, ` +
        `With SKUs: ${itemsWithSkus}, ` +
        `With quantities: ${itemsWithQuantities}`
      );
      
      return { 
        success: true, 
        totalItems,
        itemsWithSkus,
        itemsWithQuantities,
        validOrders: validItems
      };
    } else {
      logTest('Order Line Items', false, 'Could not fetch orders');
      return { success: false };
    }
  } catch (error) {
    logTest('Order Line Items', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// Test 8: Test Historical Order Fetching
async function testHistoricalOrders() {
  console.log('\n📅 Testing Historical Order Fetching...');
  
  try {
    // Fetch orders from last 60 days
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 60);
    
    const after = startDate.toISOString();
    const before = endDate.toISOString();
    
    const result = await makeRequest(
      `/orders?per_page=100&page=1&status=completed,processing,on-hold,cancelled,refunded&after=${after}&before=${before}`
    );
    
    if (result.success && result.data) {
      const orderCount = Array.isArray(result.data) ? result.data.length : 0;
      const totalItems = result.totalItems || 0;
      
      logTest('Historical Order Fetching', true,
        `Orders in last 60 days: ${orderCount} (Total available: ${totalItems})`
      );
      
      if (orderCount > 0) {
        const oldest = result.data[result.data.length - 1];
        const newest = result.data[0];
        console.log(`\n   Date range: ${oldest.date_created} to ${newest.date_created}`);
      }
      
      return { success: true, orderCount, totalItems };
    } else {
      logTest('Historical Order Fetching', false, 'Could not fetch historical orders');
      return { success: false };
    }
  } catch (error) {
    logTest('Historical Order Fetching', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// Test 9: Test Product Stock Management
async function testProductStockManagement() {
  console.log('\n📊 Testing Product Stock Management...');
  
  try {
    const result = await makeRequest('/products?per_page=100&page=1');
    
    if (result.success && result.data && Array.isArray(result.data)) {
      const totalProducts = result.data.length;
      const stockManaged = result.data.filter(p => p.manage_stock).length;
      const inStock = result.data.filter(p => (p.stock_quantity || 0) > 0).length;
      const outOfStock = result.data.filter(p => (p.stock_quantity || 0) === 0).length;
      const totalStock = result.data.reduce((sum, p) => sum + (p.stock_quantity || 0), 0);
      
      logTest('Product Stock Management', true,
        `Total products: ${totalProducts}, ` +
        `Stock managed: ${stockManaged}, ` +
        `In stock: ${inStock}, ` +
        `Out of stock: ${outOfStock}, ` +
        `Total units: ${totalStock}`
      );
      
      return { 
        success: true, 
        totalProducts,
        stockManaged,
        inStock,
        outOfStock,
        totalStock
      };
    } else {
      logTest('Product Stock Management', false, 'Could not fetch products');
      return { success: false };
    }
  } catch (error) {
    logTest('Product Stock Management', false, `Error: ${error.message}`);
    return { success: false };
  }
}

// Test 10: Test Proxy Server
async function testProxyServer() {
  console.log('\n🌐 Testing Proxy Server Connection...');
  
  try {
    const healthResponse = await axios.get(CONFIG.proxyUrl.replace('/api/woocommerce-proxy', '/health'), {
      timeout: 5000
    });
    
    if (healthResponse.status === 200) {
      logTest('Proxy Server', true, 'Proxy server is running and accessible');
      return true;
    } else {
      logTest('Proxy Server', false, `Proxy returned status ${healthResponse.status}`);
      return false;
    }
  } catch (error) {
    logTest('Proxy Server', false, `Cannot connect to proxy: ${error.message}. Make sure backend is running.`);
    return false;
  }
}

// Main test runner
async function runAllTests() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🧪 WooCommerce Integration Test Suite');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`Store: ${CONFIG.storeUrl}`);
  console.log(`Proxy: ${CONFIG.proxyUrl}`);
  console.log('═══════════════════════════════════════════════════════════════');
  
  // Test proxy first
  const proxyOk = await testProxyServer();
  if (!proxyOk) {
    console.log('\n⚠️  Proxy server is not running. Please start it with:');
    console.log('   cd backend && npm start');
    console.log('\nSkipping remaining tests...\n');
    return;
  }
  
  // Run all tests
  await testConnection();
  await testFetchProducts();
  await testFetchAllProducts();
  await testFetchOrders();
  await testOrderStatusHandling();
  await testSkuMatching();
  await testOrderLineItems();
  await testHistoricalOrders();
  await testProductStockManagement();
  
  // Print summary
  console.log('\n\n═══════════════════════════════════════════════════════════════');
  console.log('📊 Test Summary');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`✅ Passed: ${results.passed}`);
  console.log(`❌ Failed: ${results.failed}`);
  console.log(`Total: ${results.passed + results.failed}`);
  console.log('═══════════════════════════════════════════════════════════════');
  
  // Print failed tests
  const failedTests = results.tests.filter(t => !t.passed);
  if (failedTests.length > 0) {
    console.log('\n❌ Failed Tests:');
    failedTests.forEach(test => {
      console.log(`   - ${test.name}: ${test.details}`);
    });
  }
  
  console.log('\n');
  
  // Exit code
  process.exit(results.failed > 0 ? 1 : 0);
}

// Run tests
runAllTests().catch(error => {
  console.error('\n💥 Test suite crashed:', error);
  process.exit(1);
});

