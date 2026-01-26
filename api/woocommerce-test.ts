/**
 * WooCommerce Connection Test - Vercel Serverless Function
 * 
 * Tests WooCommerce credentials without fetching products
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';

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

  try {
    const { storeUrl, consumerKey, consumerSecret } = req.body;
    const normalizedStoreUrl = normalizeStoreUrl(storeUrl || '');
    
    if (!normalizedStoreUrl || !consumerKey || !consumerSecret) {
      return res.status(400).json({ 
        error: 'Missing required parameters',
        required: ['storeUrl', 'consumerKey', 'consumerSecret']
      });
    }
    
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    
    // Test with a simple system status call (Basic Auth first)
    let response = await axios({
      method: 'GET',
      url: `${normalizedStoreUrl}/wp-json/wc/v3/system_status`,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000,
      validateStatus: () => true // Don't throw on any status code, we'll check it manually
    });

    // Fallback: if Authorization header is stripped, try query params
    if (response.status === 401 || response.status === 403) {
      const fallbackUrl = new URL(`${normalizedStoreUrl}/wp-json/wc/v3/system_status`);
      if (!fallbackUrl.searchParams.has('consumer_key')) {
        fallbackUrl.searchParams.set('consumer_key', consumerKey);
      }
      if (!fallbackUrl.searchParams.has('consumer_secret')) {
        fallbackUrl.searchParams.set('consumer_secret', consumerSecret);
      }

      response = await axios({
        method: 'GET',
        url: fallbackUrl.toString(),
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000,
        validateStatus: () => true
      });
    }
    
    // Only mark as successful if status is 200-299
    if (response.status >= 200 && response.status < 300) {
      return res.status(200).json({
        success: true,
        message: 'Connection successful!',
        storeInfo: {
          environment: response.data.environment,
          database: response.data.database
        }
      });
    } else {
      // Non-2xx status means connection failed
      return res.status(response.status || 500).json({
        success: false,
        error: 'Connection test failed',
        message: response.data?.message || response.statusText || `HTTP ${response.status} error`,
        status: response.status
      });
    }
    
  } catch (error: any) {
    return res.status(error.response?.status || 500).json({
      success: false,
      error: 'Connection test failed',
      message: error.message
    });
  }
}
