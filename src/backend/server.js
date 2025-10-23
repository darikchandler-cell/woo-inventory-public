/**
 * WooCommerce Proxy Server
 * 
 * This backend proxy handles WooCommerce API calls to bypass CORS restrictions.
 * 
 * Installation:
 *   npm install express cors axios dotenv
 * 
 * Usage:
 *   node backend/server.js
 * 
 * Environment Variables:
 *   PORT=3001
 *   ALLOWED_ORIGINS=http://localhost:5173,https://yourdomain.com
 */

const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();

// CORS configuration - Allow frontend to access this API
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:5174'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

app.use(express.json());

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'WooCommerce Proxy Server is running',
    timestamp: new Date().toISOString()
  });
});

// Main WooCommerce proxy endpoint
app.post('/api/woocommerce-proxy', async (req, res) => {
  try {
    const { storeUrl, consumerKey, consumerSecret, endpoint, method = 'GET', data } = req.body;
    
    // Validate required parameters
    if (!storeUrl || !consumerKey || !consumerSecret || !endpoint) {
      return res.status(400).json({ 
        error: 'Missing required parameters',
        required: ['storeUrl', 'consumerKey', 'consumerSecret', 'endpoint']
      });
    }
    
    console.log(`📡 Proxying ${method} request to: ${storeUrl}${endpoint}`);
    
    // Create Basic Authentication header
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    
    // Make request to WooCommerce API
    const response = await axios({
      method: method.toUpperCase(),
      url: `${storeUrl}/wp-json/wc/v3${endpoint}`,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Woo-Inventory-Proxy/1.0'
      },
      data,
      timeout: 30000, // 30 second timeout
      validateStatus: () => true // Don't throw on any status code
    });
    
    // Extract pagination info from headers
    const totalPages = parseInt(response.headers['x-wp-totalpages'] || '1', 10);
    const totalItems = parseInt(response.headers['x-wp-total'] || '0', 10);
    
    console.log(`✅ Success: ${response.status} - ${totalItems} items (${totalPages} pages)`);
    
    // Determine if this is a product or order request based on endpoint
    const isProductRequest = endpoint.includes('/products');
    const isOrderRequest = endpoint.includes('/orders');
    
    // Build response object
    const responseData = {
      success: response.status >= 200 && response.status < 300,
      totalPages,
      totalItems,
      status: response.status
    };
    
    // Add data with appropriate key based on endpoint
    if (isProductRequest) {
      responseData.products = response.data;
    } else if (isOrderRequest) {
      responseData.orders = response.data;
    } else {
      // Generic data field for other endpoints
      responseData.data = response.data;
    }
    
    // Forward the response with additional metadata
    res.status(response.status).json(responseData);
    
  } catch (error) {
    console.error('❌ Proxy error:', error.message);
    console.error('Error details:', {
      code: error.code,
      status: error.response?.status,
      statusText: error.response?.statusText
    });
    
    // Determine error type and provide helpful message
    let errorMessage = 'Proxy request failed';
    let statusCode = 500;
    
    if (error.code === 'ECONNREFUSED') {
      errorMessage = 'Cannot connect to WooCommerce store. Check that your store URL is correct and accessible.';
      statusCode = 503;
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      errorMessage = 'Request timeout. WooCommerce store took too long to respond (>30s).';
      statusCode = 504;
    } else if (error.code === 'ENOTFOUND') {
      errorMessage = 'Store URL not found. Verify your WooCommerce store URL is correct.';
      statusCode = 404;
    } else if (error.response) {
      // WooCommerce returned an error
      statusCode = error.response.status;
      
      if (statusCode === 401) {
        errorMessage = 'Authentication failed. Check your Consumer Key and Consumer Secret.';
      } else if (statusCode === 403) {
        errorMessage = 'Access forbidden. Check your API key permissions in WooCommerce.';
      } else if (statusCode === 404) {
        errorMessage = 'WooCommerce endpoint not found. Verify WooCommerce is installed and REST API is enabled.';
      } else {
        errorMessage = error.response.data?.message || error.response.statusText || error.message;
      }
    }
    
    res.status(statusCode).json({
      success: false,
      error: errorMessage,
      message: error.message,
      code: error.code,
      status: error.response?.status,
      details: error.response?.data
    });
  }
});

// Test endpoint to verify credentials without fetching products
app.post('/api/woocommerce-test', async (req, res) => {
  try {
    const { storeUrl, consumerKey, consumerSecret } = req.body;
    
    if (!storeUrl || !consumerKey || !consumerSecret) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }
    
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    
    // Test with a simple system status call
    const response = await axios({
      method: 'GET',
      url: `${storeUrl}/wp-json/wc/v3/system_status`,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    res.json({
      success: true,
      message: 'Connection successful!',
      storeInfo: {
        environment: response.data.environment,
        database: response.data.database
      }
    });
    
  } catch (error) {
    res.status(error.response?.status || 500).json({
      success: false,
      error: 'Connection test failed',
      message: error.message
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Not found',
    message: `Cannot ${req.method} ${req.path}`,
    availableEndpoints: [
      'GET /health',
      'POST /api/woocommerce-proxy',
      'POST /api/woocommerce-test'
    ]
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message 
  });
});

// Start server
const PORT = process.env.PORT || 3002;
const server = app.listen(PORT, () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 WooCommerce Proxy Server');
  console.log('='.repeat(60));
  console.log(`✅ Server running on: http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
  console.log(`🔗 Proxy endpoint: http://localhost:${PORT}/api/woocommerce-proxy`);
  console.log('='.repeat(60) + '\n');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = app;
