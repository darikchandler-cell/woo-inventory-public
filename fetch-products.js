/**
 * Direct WooCommerce Product Fetcher
 * This will pull all products from your WooCommerce store and display them
 */

import axios from 'axios';

// Configuration - UPDATE THESE WITH YOUR ACTUAL CREDENTIALS
const WOOCOMMERCE_CONFIG = {
  storeUrl: 'https://your-store.com', // Replace with your actual store URL
  consumerKey: 'your-consumer-key',   // Replace with your actual consumer key
  consumerSecret: 'your-consumer-secret' // Replace with your actual consumer secret
};

async function fetchAllProducts() {
  console.log('🛒 Fetching ALL products from WooCommerce...\n');
  
  try {
    const allProducts = [];
    let page = 1;
    let totalPages = 1;
    let totalItems = 0;
    
    do {
      console.log(`📄 Fetching page ${page}...`);
      
      const response = await axios.post('http://localhost:3002/api/woocommerce-proxy', {
        storeUrl: WOOCOMMERCE_CONFIG.storeUrl,
        consumerKey: WOOCOMMERCE_CONFIG.consumerKey,
        consumerSecret: WOOCOMMERCE_CONFIG.consumerSecret,
        endpoint: `/products?per_page=100&page=${page}`,
        method: 'GET'
      }, {
        timeout: 30000
      });
      
      if (response.data.success && response.data.products) {
        const products = response.data.products;
        allProducts.push(...products);
        totalPages = response.data.totalPages || 1;
        totalItems = response.data.totalItems || products.length;
        
        console.log(`✅ Page ${page}: ${products.length} products`);
        
        // Show sample products from this page
        if (products.length > 0) {
          console.log(`   Sample products:`);
          products.slice(0, 3).forEach((product, index) => {
            console.log(`   ${index + 1}. ${product.name} (SKU: ${product.sku || 'NO SKU'}) - $${product.regular_price}`);
          });
          if (products.length > 3) {
            console.log(`   ... and ${products.length - 3} more`);
          }
        }
        
        page++;
      } else {
        console.log(`❌ Failed to fetch page ${page}:`, response.data.error);
        break;
      }
      
    } while (page <= totalPages);
    
    console.log(`\n🎯 FETCH COMPLETE!`);
    console.log(`📊 Total products fetched: ${allProducts.length}`);
    console.log(`📊 Total pages processed: ${page - 1}`);
    console.log(`📊 Total items in store: ${totalItems}`);
    
    // Analyze the products
    console.log(`\n📋 PRODUCT ANALYSIS:`);
    
    const productsWithSku = allProducts.filter(p => p.sku && p.sku.trim() !== '');
    const productsWithoutSku = allProducts.filter(p => !p.sku || p.sku.trim() === '');
    
    console.log(`   - Products with SKU: ${productsWithSku.length}`);
    console.log(`   - Products without SKU: ${productsWithoutSku.length}`);
    
    if (productsWithoutSku.length > 0) {
      console.log(`\n⚠️ Products without SKU:`);
      productsWithoutSku.slice(0, 10).forEach((product, index) => {
        console.log(`   ${index + 1}. ${product.name} (ID: ${product.id})`);
      });
      if (productsWithoutSku.length > 10) {
        console.log(`   ... and ${productsWithoutSku.length - 10} more`);
      }
    }
    
    // Show all products in a formatted list
    console.log(`\n📦 COMPLETE PRODUCT LIST:`);
    console.log(`=====================================`);
    
    allProducts.forEach((product, index) => {
      const sku = product.sku || 'NO SKU';
      const price = product.regular_price || '0.00';
      const stock = product.stock_quantity || 0;
      
      console.log(`${index + 1}. ${product.name}`);
      console.log(`   SKU: ${sku}`);
      console.log(`   Price: $${price}`);
      console.log(`   Stock: ${stock}`);
      console.log(`   ID: ${product.id}`);
      console.log(`   Status: ${product.status}`);
      console.log(`   Type: ${product.type}`);
      console.log(`   ---`);
    });
    
    return allProducts;
    
  } catch (error) {
    console.error('❌ Error fetching products:', error.message);
    
    if (error.response?.data?.error) {
      console.error('Error details:', error.response.data.error);
    }
    
    console.log('\n🔧 Troubleshooting:');
    console.log('1. Make sure your WooCommerce credentials are correct');
    console.log('2. Verify your store URL is accessible');
    console.log('3. Check that WooCommerce REST API is enabled');
    console.log('4. Ensure your API keys have read permissions');
  }
}

// Run the fetch
fetchAllProducts();
