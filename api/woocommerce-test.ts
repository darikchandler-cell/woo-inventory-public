/**
 * WooCommerce Connection Test - Vercel Serverless Function
 * 
 * Tests WooCommerce credentials without fetching products
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';
import { setCorsHeaders } from './utils/env.js';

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
    
    if (!storeUrl || !consumerKey || !consumerSecret) {
      return res.status(400).json({ 
        error: 'Missing required parameters',
        required: ['storeUrl', 'consumerKey', 'consumerSecret']
      });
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
      timeout: 10000,
      validateStatus: () => true // Don't throw on any status code, we'll check it manually
    });
    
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
