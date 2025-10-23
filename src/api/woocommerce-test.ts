/**
 * WooCommerce Connection Test - Vercel Serverless Function
 * 
 * Tests WooCommerce credentials without fetching products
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
      timeout: 10000
    });
    
    return res.json({
      success: true,
      message: 'Connection successful!',
      storeInfo: {
        environment: response.data.environment,
        database: response.data.database
      }
    });
    
  } catch (error: any) {
    return res.status(error.response?.status || 500).json({
      success: false,
      error: 'Connection test failed',
      message: error.message
    });
  }
}
