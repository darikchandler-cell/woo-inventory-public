/**
 * Test Grouped SKU Handling
 * Tests linked and bundle SKU functionality
 */

const axios = require('axios');

const CONFIG = {
  storeUrl: 'https://backyardlandscapesupply.com',
  consumerKey: 'ck_redacted8ac046bb', // Correct: ck_ prefix = Consumer Key
  consumerSecret: 'cs_redacted24f0a504', // Correct: cs_ prefix = Consumer Secret
  proxyUrl: 'http://localhost:3002/api/woocommerce-proxy'
};

async function makeRequest(endpoint) {
  try {
    const response = await axios({
      method: 'POST',
      url: CONFIG.proxyUrl,
      headers: { 'Content-Type': 'application/json' },
      data: {
        storeUrl: CONFIG.storeUrl,
        consumerKey: CONFIG.consumerKey,
        consumerSecret: CONFIG.consumerSecret,
        endpoint: endpoint,
        method: 'GET'
      },
      timeout: 30000
    });
    
    return {
      success: response.data.success !== false,
      data: response.data.products || response.data.orders || response.data
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function testGroupedSkus() {
  console.log('🔗 Testing Grouped SKU Patterns...\n');
  
  try {
    // Fetch products to find potential grouped SKUs
    const result = await makeRequest('/products?per_page=100&page=1');
    
    if (!result.success || !result.data) {
      console.log('❌ Could not fetch products');
      return;
    }
    
    const products = result.data;
    const skus = products
      .filter(p => p.sku && p.sku.trim())
      .map(p => p.sku.trim());
    
    console.log(`📦 Found ${skus.length} products with SKUs\n`);
    
    // Look for linked SKU patterns (e.g., SKU and SKU-VARIANT)
    const linkedPatterns = {};
    skus.forEach(sku => {
      // Try to find base SKU (e.g., "PRODUCT" from "PRODUCT-BLI")
      const parts = sku.split('-');
      if (parts.length > 1) {
        const baseSku = parts.slice(0, -1).join('-');
        if (!linkedPatterns[baseSku]) {
          linkedPatterns[baseSku] = [];
        }
        linkedPatterns[baseSku].push(sku);
      }
    });
    
    // Show potential linked SKU groups
    const potentialLinks = Object.entries(linkedPatterns)
      .filter(([base, variants]) => variants.length > 1)
      .slice(0, 10);
    
    if (potentialLinks.length > 0) {
      console.log('🔗 Potential Linked SKU Groups:');
      potentialLinks.forEach(([base, variants]) => {
        console.log(`   Base: ${base}`);
        console.log(`   Variants: ${variants.join(', ')}\n`);
      });
    } else {
      console.log('ℹ️  No obvious linked SKU patterns found');
    }
    
    // Look for bundle patterns (SKUs with + or comma)
    const bundleSkus = skus.filter(sku => 
      sku.includes('+') || sku.includes(',') || sku.match(/^[^-]+-[^-]+.*[+-]/)
    );
    
    if (bundleSkus.length > 0) {
      console.log('\n📦 Potential Bundle SKUs (contain + or comma):');
      bundleSkus.slice(0, 10).forEach(sku => {
        console.log(`   - ${sku}`);
      });
    } else {
      console.log('\nℹ️  No obvious bundle SKU patterns found');
    }
    
    // Analyze orders for SKU grouping
    console.log('\n🛒 Analyzing orders for SKU patterns...');
    const orderResult = await makeRequest('/orders?per_page=50&page=1&status=completed,processing');
    
    if (orderResult.success && orderResult.data) {
      const orders = orderResult.data;
      const orderSkus = new Set();
      const skuFrequency = {};
      
      orders.forEach(order => {
        if (order.line_items) {
          order.line_items.forEach(item => {
            if (item.sku && item.sku.trim()) {
              const sku = item.sku.trim();
              orderSkus.add(sku);
              skuFrequency[sku] = (skuFrequency[sku] || 0) + (item.quantity || 1);
            }
          });
        }
      });
      
      console.log(`   Found ${orderSkus.size} unique SKUs in orders\n`);
      
      // Show most frequently ordered SKUs
      const topSkus = Object.entries(skuFrequency)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
      
      if (topSkus.length > 0) {
        console.log('   Top 10 Most Ordered SKUs:');
        topSkus.forEach(([sku, count]) => {
          console.log(`   - ${sku}: ${count} units`);
        });
      }
    }
    
    console.log('\n✅ Grouped SKU analysis complete\n');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

testGroupedSkus();

