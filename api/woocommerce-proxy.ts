/**
 * WooCommerce Proxy API - Vercel Serverless Function
 * 
 * This serverless function handles WooCommerce API calls to bypass CORS restrictions.
 * Deployed as a Vercel Edge Function.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';
import { z } from 'zod';
import { authenticateRequest, checkRateLimit, getRateLimitId } from './auth.js';

// Inline CORS headers function to avoid module resolution issues
function setCorsHeaders(
  req: { headers: { origin?: string } },
  res: { setHeader: (key: string, value: string) => void }
): void {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'https://inv.backyardlandscapesupply.com',
    'http://localhost:4010', 'http://localhost:5173', 'http://localhost:4173',
    'http://localhost:3000', 'http://localhost:3001',
    'http://127.0.0.1:4010', 'http://127.0.0.1:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:3001'
  ];
  const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development' || process.env.VERCEL_ENV === 'preview';
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else if (!origin && isDev) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (isDev) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Email, X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Date, X-Api-Version, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
}

// Request validation schema
const WooCommerceProxySchema = z.object({
  storeUrl: z.string().min(1, 'Store URL is required'),
  consumerKey: z.string().min(10, 'Consumer key too short').max(200, 'Consumer key too long'),
  consumerSecret: z.string().min(10, 'Consumer secret too short').max(200, 'Consumer secret too long'),
  endpoint: z.string()
    .min(1, 'Endpoint is required')
    .max(500, 'Endpoint too long')
    .refine(
      (value) =>
        value.startsWith('/') &&
        !value.startsWith('//') &&
        !value.includes('://') &&
        !/\s/.test(value),
      'Invalid endpoint format'
    ),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']).optional().default('GET'),
  data: z.any().optional()
});

function normalizeStoreUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(withProtocol);
    let path = url.pathname || '';
    const stripMarkers = ['/wp-json', '/wp-admin', '/wp-login.php'];

    stripMarkers.forEach(marker => {
      if (path.includes(marker)) {
        path = path.split(marker)[0];
      }
    });

    path = path.replace(/\/+$/, '');

    return path && path !== '/' ? `${url.origin}${path}` : url.origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers dynamically based on origin
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Method not allowed',
      message: 'Only POST requests are accepted'
    });
  }

  // Authentication check
  const auth = await authenticateRequest(req);
  if (!auth) {
    return res.status(401).json({ 
      error: 'Unauthorized',
      message: 'User email required. Include X-User-Email header.'
    });
  }

  // Rate limiting
  const rateLimitId = getRateLimitId(req);
  if (!checkRateLimit(rateLimitId, 100, 15 * 60 * 1000)) {
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: 'Too many requests. Please try again later.'
    });
  }

  try {
    // Validate input with Zod
    const validation = WooCommerceProxySchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid input',
        message: 'Request validation failed',
        details: validation.error.issues
      });
    }

    const { storeUrl, consumerKey, consumerSecret, endpoint, method = 'GET', data } = validation.data;
    const normalizedStoreUrl = normalizeStoreUrl(storeUrl);
    if (!normalizedStoreUrl) {
      return res.status(400).json({
        error: 'Invalid store URL',
        message: 'Store URL must be a valid http(s) URL'
      });
    }
    
    // Validate required parameters
    if (!normalizedStoreUrl || !consumerKey || !consumerSecret || !endpoint) {
      return res.status(400).json({ 
        error: 'Missing required parameters',
        required: ['storeUrl', 'consumerKey', 'consumerSecret', 'endpoint']
      });
    }
    
    console.log(`📡 Proxying ${method} request to: ${normalizedStoreUrl}${endpoint}`);
    
    // Create Basic Authentication header
    const basicAuth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    
    // Make request to WooCommerce API (Basic Auth first)
    let response = await axios({
      method: method.toUpperCase(),
      url: `${normalizedStoreUrl}/wp-json/wc/v3${endpoint}`,
      headers: {
        'Authorization': `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Woo-Inventory-Proxy/1.0'
      },
      data,
      timeout: 30000, // 30 second timeout
      validateStatus: () => true // Don't throw on any status code
    });

    // Fallback: if Authorization header is stripped by host, try query params
    if (response.status === 401 || response.status === 403) {
      const fallbackUrl = new URL(`${normalizedStoreUrl}/wp-json/wc/v3${endpoint}`);
      if (!fallbackUrl.searchParams.has('consumer_key')) {
        fallbackUrl.searchParams.set('consumer_key', consumerKey);
      }
      if (!fallbackUrl.searchParams.has('consumer_secret')) {
        fallbackUrl.searchParams.set('consumer_secret', consumerSecret);
      }

      response = await axios({
        method: method.toUpperCase(),
        url: fallbackUrl.toString(),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Woo-Inventory-Proxy/1.0'
        },
        data,
        timeout: 30000,
        validateStatus: () => true
      });
    }
    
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
