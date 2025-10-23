/**
 * WooCommerce Proxy API - Vercel Serverless Function
 * 
 * This serverless function handles WooCommerce API calls to bypass CORS restrictions.
 * Deployed as a Vercel Edge Function.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Method not allowed',
      message: 'Only POST requests are accepted'
    });
  }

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
    const responseData: any = {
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
    return res.status(response.status).json(responseData);
    
  } catch (error: any) {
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
    
    return res.status(statusCode).json({
      success: false,
      error: errorMessage,
      message: error.message,
      code: error.code,
      status: error.response?.status,
      details: error.response?.data
    });
  }
}
