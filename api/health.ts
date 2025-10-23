/**
 * Health Check - Vercel Serverless Function
 * 
 * Simple health check endpoint to verify API is running
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  return res.json({ 
    status: 'ok', 
    message: 'WooCommerce Proxy API is running',
    timestamp: new Date().toISOString(),
    platform: 'Vercel Serverless',
    database: 'Neon PostgreSQL'
  });
}
