/**
 * WooCommerce API Integration
 * Handles product synchronization with WooCommerce stores
 * 
 * NOTE: Direct browser calls to WooCommerce fail due to CORS.
 * This uses a backend proxy server to bypass CORS restrictions.
 */

import { getCurrentUser, getFromStorage, STORAGE_KEYS } from './storage';

/**
 * Get current user email for API authentication
 */
function getUserEmail(): string {
  try {
    const currentUser = getCurrentUser();
    if (currentUser?.email) {
      return currentUser.email;
    }
    // Try to get from localStorage directly as fallback
    const stored = localStorage.getItem('currentUser');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed?.email) {
        return parsed.email;
      }
    }
    // Try session token fallback (authToken or legacy session_token)
    const rawAuthToken = localStorage.getItem('authToken');
    let sessionToken = getFromStorage<string | null>(STORAGE_KEYS.AUTH_TOKEN, null) || rawAuthToken;
    if (rawAuthToken && rawAuthToken.trim().startsWith('"')) {
      try {
        sessionToken = JSON.parse(rawAuthToken);
      } catch {
        // Ignore parse errors
      }
    }
    const rawSessionTokenOld = localStorage.getItem('session_token');
    let sessionTokenOld = rawSessionTokenOld;
    if (rawSessionTokenOld && rawSessionTokenOld.trim().startsWith('"')) {
      try {
        sessionTokenOld = JSON.parse(rawSessionTokenOld);
      } catch {
        // Ignore parse errors
      }
    }
    const session = sessionToken || sessionTokenOld;
    if (session) {
      try {
        const decoded = atob(session);
        const email = decoded.split(':')[0]?.trim();
        if (email) {
          return email;
        }
      } catch {
        // Ignore decode errors
      }
    }
    console.warn('No user email found for WooCommerce API authentication');
    return '';
  } catch (error) {
    console.warn('Failed to get user email for WooCommerce API:', error);
    return '';
  }
}

/**
 * Get API URL based on environment
 */
function getApiUrl(): string {
  // Check if we're in production (Vercel)
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return '/api/woocommerce-proxy';
  }
  
  // Development - use Vercel dev server (port 3001)
  return 'http://localhost:3001/api/woocommerce-proxy';
}

/**
 * Get environment-specific error message for proxy connection issues
 */
function getProxyErrorMessage(): string {
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return 'Make sure the Vercel serverless function is deployed and accessible.';
  }
  return 'Make sure Vercel dev is running: vercel dev --listen 3001';
}

/**
 * Get health check URL from proxy URL
 * Handles both relative (/api/woocommerce-proxy) and absolute (http://localhost:3002/api/woocommerce-proxy) URLs
 */
function getHealthUrl(proxyUrl: string): string {
  // In production, always use relative /api/health
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return '/api/health';
  }
  
  // For development, replace /api/woocommerce-proxy with /api/health
  // This works for both relative and absolute URLs
  if (proxyUrl.includes('/api/woocommerce-proxy')) {
    return proxyUrl.replace('/api/woocommerce-proxy', '/api/health');
  }
  
  // Fallback: if proxyUrl doesn't contain the expected pattern, construct it
  // For absolute URLs like http://localhost:3002/api/woocommerce-proxy
  return proxyUrl.replace('/api/woocommerce-proxy', '/api/health');
}

/**
 * Get proxy URL - ensures production always uses relative URLs
 * Even if VITE_PROXY_URL is set incorrectly, production detection takes precedence
 */
function getProxyUrl(): string {
  // Always check production environment first
  const isProduction = typeof window !== 'undefined' && 
    window.location.hostname !== 'localhost' && 
    window.location.hostname !== '127.0.0.1';
  
  if (isProduction) {
    // In production, always use relative URL, ignore VITE_PROXY_URL if it points to localhost
    const envUrl = typeof import.meta !== 'undefined' && import.meta.env?.VITE_PROXY_URL;
    if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
      // Only use env URL if it's not localhost (e.g., custom domain)
      return envUrl;
    }
    return '/api/woocommerce-proxy';
  }
  
  // In development, prefer VITE_PROXY_URL or fallback to localhost
  return (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PROXY_URL) || getApiUrl();
}

// Proxy server configuration
const USE_PROXY = true; // Set to false only for testing (will fail with CORS)
const PROXY_URL = getProxyUrl();
const DEBUG_MODE = false; // Set to true for detailed logging (enable during testing)

// Helper to log debug messages
function debugLog(...args: any[]) {
  if (DEBUG_MODE) {
    console.log('[WooCommerce Debug]', ...args);
  }
}

/**
 * Normalize a WooCommerce store URL to the site root.
 * - Adds https:// if missing
 * - Removes /wp-json/*, /wp-admin, /wp-login.php
 * - Trims trailing slashes
 */
export function normalizeStoreUrl(rawUrl: string): string {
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

export interface WooCommerceConfig {
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
}

export interface WooCommerceProductTerm {
  id?: number;
  name?: string;
  slug?: string;
}

export interface WooCommerceProductAttribute {
  id?: number;
  name?: string;
  slug?: string;
  options?: Array<string | number> | string;
}

export interface WooCommerceProductMetaData {
  id?: number;
  key?: string;
  value?: any;
}

export interface WooCommerceProduct {
  id: number;
  name: string;
  sku: string;
  type: string;
  status: string;
  regular_price: string;
  sale_price: string;
  stock_quantity: number | null;
  manage_stock: boolean;
  categories: Array<{ id: number; name: string; slug: string }>;
  images: Array<{ src: string }>;
  attributes?: WooCommerceProductAttribute[];
  meta_data?: WooCommerceProductMetaData[];
  brands?: WooCommerceProductTerm[] | string[];
  brand?: WooCommerceProductTerm | string;
  tags?: WooCommerceProductTerm[];
}

export interface WooCommerceOrder {
  id: number;
  status: string;
  date_created: string;
  total: string;
  line_items: Array<{
    id: number;
    name: string;
    product_id: number;
    quantity: number;
    total: string;
    sku: string;
  }>;
  billing: {
    first_name: string;
    last_name: string;
    email: string;
  };
}

function normalizeString(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

function normalizeNameList(values: Array<string | number>): string | null {
  const names = values
    .map(value => normalizeString(value))
    .filter((value): value is string => Boolean(value));
  if (names.length === 0) return null;
  return Array.from(new Set(names)).join(', ');
}

function normalizeOptionValue(value: unknown): string | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return normalizeString(value);
  }

  if (value && typeof value === 'object') {
    const option = value as { name?: string; label?: string; value?: string | number; slug?: string };
    return normalizeString(option.name || option.label || option.slug || option.value);
  }

  return null;
}

function extractNamesFromTermList(value: unknown): string | null {
  if (Array.isArray(value)) {
    const names = value
      .map(item => {
        if (typeof item === 'string' || typeof item === 'number') {
          return normalizeString(item);
        }
        if (item && typeof item === 'object') {
          return normalizeString((item as WooCommerceProductTerm).name || (item as WooCommerceProductTerm).slug);
        }
        return null;
      })
      .filter((item): item is string => Boolean(item));
    return normalizeNameList(names);
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return normalizeString(value);
  }

  if (value && typeof value === 'object') {
    return normalizeString((value as WooCommerceProductTerm).name || (value as WooCommerceProductTerm).slug);
  }

  return null;
}

function extractNamesFromMetaValue(value: unknown): string | null {
  if (Array.isArray(value)) {
    const names = value
      .map(item => extractNamesFromMetaValue(item))
      .filter((item): item is string => Boolean(item));
    return normalizeNameList(names);
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return normalizeString(value);
  }

  if (value && typeof value === 'object') {
    const asTerm = value as WooCommerceProductTerm;
    const name = normalizeString(asTerm.name || asTerm.slug);
    if (name) return name;
    const label = normalizeString((value as any).label);
    if (label) return label;
    const metaValue = normalizeString((value as any).value);
    if (metaValue) return metaValue;
  }

  return null;
}

function extractBrandFromAttributes(attributes?: WooCommerceProductAttribute[]): string | null {
  if (!Array.isArray(attributes)) return null;
  const brandAttribute = attributes.find(attribute => {
    const name = normalizeString(attribute.name || attribute.slug)?.toLowerCase();
    return !!name && (name.includes('brand') || name.includes('manufacturer') || name.includes('vendor'));
  });

  if (!brandAttribute) return null;

  const options = Array.isArray(brandAttribute.options)
    ? brandAttribute.options
    : (brandAttribute.options ? [brandAttribute.options] : []);

  const optionNames = options
    .map(option => normalizeOptionValue(option))
    .filter((value): value is string => Boolean(value));

  return optionNames.length ? normalizeNameList(optionNames) : null;
}

function extractBrandFromMeta(metaData?: WooCommerceProductMetaData[]): string | null {
  if (!Array.isArray(metaData)) return null;

  const brandKeys = new Set([
    'brand',
    'brands',
    'product_brand',
    'product_brands',
    'brand_name',
    'pwb-brand',
    'pwb_brand',
    'wc_brands',
    '_yoast_wpseo_primary_product_brand',
    'yith_product_brand',
    'yith_wcbr_product_brand'
  ]);

  for (const meta of metaData) {
    const key = normalizeString(meta?.key)?.toLowerCase();
    if (!key) continue;
    if (!brandKeys.has(key) && !key.includes('brand')) continue;

    const extracted = extractNamesFromMetaValue(meta?.value);
    if (extracted) return extracted;
  }

  return null;
}

function buildVendorLookup(vendors: string[]): Map<string, string> {
  const lookup = new Map<string, string>();
  vendors.forEach(vendor => {
    const normalized = normalizeString(vendor)?.toLowerCase();
    if (normalized) {
      lookup.set(normalized, vendor);
    }
  });
  return lookup;
}

function findKnownVendorInText(text: string | undefined, vendorLookup: Map<string, string>): string | null {
  if (!text || vendorLookup.size === 0) return null;
  const normalizedText = text.toLowerCase();
  const entries = Array.from(vendorLookup.entries()).sort((a, b) => b[0].length - a[0].length);
  for (const [vendorLower, vendorOriginal] of entries) {
    if (vendorLower.length < 3) continue;
    if (normalizedText.includes(vendorLower)) {
      return vendorOriginal;
    }
  }
  return null;
}

function findKnownVendorInTerms(
  terms: WooCommerceProductTerm[] | undefined,
  vendorLookup: Map<string, string>
): string | null {
  if (!Array.isArray(terms) || vendorLookup.size === 0) return null;

  for (const term of terms) {
    const termValue = normalizeString(term?.name || term?.slug)?.toLowerCase();
    if (termValue && vendorLookup.has(termValue)) {
      return vendorLookup.get(termValue) || null;
    }
  }
  return null;
}

export function extractWooCommerceBrand(
  product: WooCommerceProduct,
  knownVendors: string[] = []
): string | null {
  const directBrand = extractNamesFromTermList(product.brands || product.brand);
  if (directBrand) return directBrand;

  const attributeBrand = extractBrandFromAttributes(product.attributes);
  if (attributeBrand) return attributeBrand;

  const metaBrand = extractBrandFromMeta(product.meta_data);
  if (metaBrand) return metaBrand;

  const vendorLookup = buildVendorLookup(knownVendors);
  const vendorFromTags = findKnownVendorInTerms(product.tags, vendorLookup);
  if (vendorFromTags) return vendorFromTags;

  const vendorFromCategories = findKnownVendorInTerms(product.categories, vendorLookup);
  if (vendorFromCategories) return vendorFromCategories;

  return findKnownVendorInText(product.name, vendorLookup);
}

/**
 * Validate WooCommerce configuration
 */
export function validateWooConfig(config: WooCommerceConfig): { valid: boolean; error?: string } {
  const normalizedStoreUrl = normalizeStoreUrl(config.storeUrl);
  if (!normalizedStoreUrl) {
    return { valid: false, error: 'Store URL is required' };
  }
  
  if (!config.consumerKey) {
    return { valid: false, error: 'Consumer Key is required' };
  }
  
  if (!config.consumerSecret) {
    return { valid: false, error: 'Consumer Secret is required' };
  }
  
  // Validate URL format (allow missing protocol by normalizing first)
  try {
    const url = new URL(normalizedStoreUrl);
    if (!url.protocol.startsWith('http')) {
      return { valid: false, error: 'Store URL must start with http:// or https://' };
    }
  } catch (error) {
    return { valid: false, error: 'Invalid Store URL format' };
  }
  
  return { valid: true };
}

/**
 * Fetch products from WooCommerce
 */
export async function fetchWooCommerceProducts(
  config: WooCommerceConfig,
  page: number = 1,
  perPage: number = 100
): Promise<{ success: boolean; products?: WooCommerceProduct[]; error?: string; totalPages?: number; totalItems?: number }> {
  const validation = validateWooConfig(config);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  try {
    if (USE_PROXY) {
      // Use backend proxy (RECOMMENDED - bypasses CORS)
      console.log('🛒 Fetching WooCommerce products via proxy:', PROXY_URL);
      
      const fields = [
        'id',
        'name',
        'sku',
        'regular_price',
        'sale_price',
        'stock_quantity',
        'manage_stock',
        'categories',
        'images',
        'attributes',
        'meta_data',
        'brands',
        'brand',
        'tags'
      ].join(',');
      const endpoint = `/products?per_page=${perPage}&page=${page}&context=edit&_fields=${encodeURIComponent(fields)}`;
      const requestBody = {
        storeUrl: normalizeStoreUrl(config.storeUrl),
        consumerKey: config.consumerKey,
        consumerSecret: config.consumerSecret,
        endpoint: endpoint,
        method: 'GET'
      };
      
      debugLog('Request body:', { ...requestBody, consumerSecret: '***' }); // Hide secret in logs
      
      const userEmail = getUserEmail();
      if (!userEmail) {
        return {
          success: false,
          error: 'You must be logged in to sync with WooCommerce. Please log in and try again.'
        };
      }
      
      const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': userEmail, // Required for API authentication
        },
        body: JSON.stringify(requestBody)
      });

      debugLog('Response status:', response.status);
      debugLog('Response headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        debugLog('Error response data:', errorData);
        
        // Check if proxy server is not running
        if (response.status === 0 || !response.status) {
          return {
            success: false,
            error: 'Cannot connect to proxy server. ' + getProxyErrorMessage()
          };
        }
        
        // Provide helpful error messages for common errors
        if (response.status === 401) {
          return {
            success: false,
            error: errorData.message || 'Authentication failed. Please log in and try again.'
          };
        }
        
        return { 
          success: false, 
          error: errorData.error || errorData.message || `Proxy request failed with status ${response.status}` 
        };
      }

      const data = await response.json();
      debugLog('Success response data:', { 
        success: data.success, 
        productsCount: data.products?.length || (Array.isArray(data) ? data.length : 0),
        totalPages: data.totalPages,
        totalItems: data.totalItems 
      });
      
      // Handle proxy response format
      if (data.success === false && data.error) {
        return { success: false, error: data.error };
      }
      
      const products = data.products || (Array.isArray(data) ? data : []);
      const parsedTotalItems = typeof data.totalItems === 'number'
        ? data.totalItems
        : parseInt(data.totalItems || '0', 10);
      const totalItems = Number.isFinite(parsedTotalItems) ? parsedTotalItems : undefined;
      const totalPages = data.totalPages || parseInt(totalItems ? Math.ceil(totalItems / perPage).toString() : '1', 10);
      
      console.log(`✅ Successfully fetched ${products.length} products (page ${page} of ${totalPages})`);

      return { 
        success: true, 
        products,
        totalPages,
        totalItems
      };
    } else {
      // Direct call (will fail with CORS - only use for backend/server environments)
      const storeUrl = normalizeStoreUrl(config.storeUrl);
      const apiUrl = `${storeUrl}/wp-json/wc/v3/products`;
      const auth = btoa(`${config.consumerKey}:${config.consumerSecret}`);
      
      console.log('🛒 Fetching WooCommerce products directly:', apiUrl, `(page ${page})`);
      
      const fields = [
        'id',
        'name',
        'sku',
        'regular_price',
        'sale_price',
        'stock_quantity',
        'manage_stock',
        'categories',
        'images',
        'attributes',
        'meta_data',
        'brands',
        'brand',
        'tags'
      ].join(',');
      const response = await fetch(`${apiUrl}?per_page=${perPage}&page=${page}&context=edit&_fields=${encodeURIComponent(fields)}`, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('WooCommerce API Error:', response.status, errorText);
        
        if (response.status === 401) {
          return { 
            success: false, 
            error: 'Authentication failed. Check your Consumer Key and Consumer Secret.' 
          };
        } else if (response.status === 404) {
          return { 
            success: false, 
            error: 'WooCommerce API not found. Verify your store URL and ensure WooCommerce is installed.' 
          };
        } else {
          return { 
            success: false, 
            error: `API request failed with status ${response.status}: ${errorText}` 
          };
        }
      }

      const products: WooCommerceProduct[] = await response.json();
      const totalPages = parseInt(
        response.headers.get('X-WP-TotalPages') || response.headers.get('x-wp-totalpages') || '1',
        10
      );
      const totalItemsHeader = response.headers.get('X-WP-Total') || response.headers.get('x-wp-total');
      const parsedTotalItems = totalItemsHeader ? parseInt(totalItemsHeader, 10) : NaN;
      const totalItems = Number.isFinite(parsedTotalItems) ? parsedTotalItems : undefined;
      
      console.log(`✅ Successfully fetched ${products.length} products (page ${page} of ${totalPages})`);

      return { 
        success: true, 
        products,
        totalPages,
        totalItems
      };
    }
  } catch (error: any) {
    console.error('WooCommerce fetch error:', error);
    
    let errorMessage = 'Failed to connect to WooCommerce';
    
    if (error.message?.includes('Failed to fetch') || error.name === 'TypeError') {
      if (USE_PROXY) {
        errorMessage = `Cannot connect to proxy server at ${PROXY_URL}. Make sure Vercel dev is running: vercel dev --listen 3001`;
      } else {
        errorMessage = 'CORS Error: Direct browser access blocked. Enable USE_PROXY in woocommerce.ts';
      }
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return { 
      success: false, 
      error: errorMessage 
    };
  }
}

/**
 * Fetch all products from WooCommerce (handles pagination)
 */
export async function fetchAllWooCommerceProducts(
  config: WooCommerceConfig,
  onProgress?: (current: number, total: number) => void
): Promise<{ success: boolean; products?: WooCommerceProduct[]; error?: string }> {
  try {
    // Fetch first page to get total
    const firstPageResult = await fetchWooCommerceProducts(config, 1, 100);
    
    if (!firstPageResult.success || !firstPageResult.products) {
      return firstPageResult;
    }

    const allProducts = [...firstPageResult.products];
    const totalPages = firstPageResult.totalPages || 1;
    
    if (onProgress) {
      onProgress(1, totalPages);
    }

    // Fetch remaining pages
    if (totalPages > 1) {
      for (let page = 2; page <= totalPages; page++) {
        const pageResult = await fetchWooCommerceProducts(config, page, 100);
        
        if (pageResult.success && pageResult.products) {
          allProducts.push(...pageResult.products);
        }
        
        if (onProgress) {
          onProgress(page, totalPages);
        }
      }
    }

    console.log(`✅ Total products fetched: ${allProducts.length}`);

    return { 
      success: true, 
      products: allProducts 
    };
  } catch (error: any) {
    return { 
      success: false, 
      error: error.message || 'Failed to fetch all products' 
    };
  }
}

/**
 * Test WooCommerce connection
 */
export async function testWooCommerceConnection(
  config: WooCommerceConfig
): Promise<{ success: boolean; message: string; productCount?: number; error?: string }> {
  const validation = validateWooConfig(config);
  if (!validation.valid) {
    return { 
      success: false, 
      message: 'Configuration invalid',
      error: validation.error 
    };
  }

  try {
    // First check if proxy is reachable (if using proxy)
    if (USE_PROXY) {
      try {
        const healthCheck = await fetch(getHealthUrl(PROXY_URL), {
          method: 'GET'
        });
        
        if (!healthCheck.ok) {
          return {
            success: false,
            message: 'Proxy server not reachable',
            error: `Backend proxy at ${PROXY_URL} is not responding. Start it with: vercel dev --listen 3001`
          };
        }
      } catch (err) {
        return {
          success: false,
          message: 'Cannot connect to proxy server',
          error: `Backend proxy at ${PROXY_URL} is not running. Start it with: vercel dev --listen 3001`
        };
      }
    }
    
    const result = await fetchWooCommerceProducts({
      ...config,
      storeUrl: normalizeStoreUrl(config.storeUrl)
    }, 1, 10);
    
    if (result.success && result.products) {
      const sampleCount = result.products.length;
      const hasTotal = typeof result.totalItems === 'number' && Number.isFinite(result.totalItems);
      const resolvedCount = hasTotal ? result.totalItems : sampleCount;
      const countLabel = hasTotal ? `${resolvedCount}` : sampleCount > 0 ? `at least ${sampleCount}` : '0';
      const detailSuffix = hasTotal || sampleCount === 0 ? '' : ` (showing first ${sampleCount})`;
      return {
        success: true,
        message: `✅ Successfully connected to WooCommerce! Found ${countLabel} products${detailSuffix}.`,
        productCount: resolvedCount
      };
    } else {
      return {
        success: false,
        message: 'Connection test failed',
        error: result.error
      };
    }
  } catch (error: any) {
    return {
      success: false,
      message: 'Connection test failed',
      error: error.message || 'Unknown error'
    };
  }
}

/**
 * Update WooCommerce product stock
 */
export async function updateWooCommerceStock(
  config: WooCommerceConfig,
  productId: number,
  stockQuantity: number
): Promise<{ success: boolean; message?: string; error?: string }> {
  const validation = validateWooConfig(config);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  try {
    if (USE_PROXY) {
      // Use backend proxy (RECOMMENDED - bypasses CORS)
      console.log('🛒 Updating WooCommerce stock via proxy:', PROXY_URL);
      
      const endpoint = `/products/${productId}`;
      
      const userEmail = getUserEmail();
      if (!userEmail) {
        return {
          success: false,
          error: 'You must be logged in to update WooCommerce stock. Please log in and try again.'
        };
      }
      
      const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': userEmail, // Required for API authentication
        },
        body: JSON.stringify({
          storeUrl: normalizeStoreUrl(config.storeUrl),
          consumerKey: config.consumerKey,
          consumerSecret: config.consumerSecret,
          endpoint: endpoint,
          method: 'PUT',
          data: {
            stock_quantity: stockQuantity,
            manage_stock: true
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // Provide helpful error messages for common errors
        if (response.status === 401) {
          return {
            success: false,
            error: errorData.message || 'Authentication failed. Please log in and try again.'
          };
        }
        
        return { 
          success: false, 
          error: errorData.error || errorData.message || `Proxy request failed with status ${response.status}` 
        };
      }

      const data = await response.json();
      
      // Handle proxy response format
      if (!data.success && data.error) {
        return { success: false, error: data.error };
      }

      return {
        success: true,
        message: `Stock updated successfully for product ${productId}`
      };
    } else {
      // Direct call (will fail with CORS - only use for backend/server environments)
      const storeUrl = normalizeStoreUrl(config.storeUrl);
      const apiUrl = `${storeUrl}/wp-json/wc/v3/products/${productId}`;
      const auth = btoa(`${config.consumerKey}:${config.consumerSecret}`);
      
      const response = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stock_quantity: stockQuantity,
          manage_stock: true
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        return { 
          success: false, 
          error: `Failed to update stock: ${response.status} ${errorText}` 
        };
      }

      return {
        success: true,
        message: `Stock updated successfully for product ${productId}`
      };
    }
  } catch (error: any) {
    console.error('WooCommerce stock update error:', error);
    
    let errorMessage = 'Failed to update stock';
    
    if (error.message?.includes('Failed to fetch') || error.name === 'TypeError') {
      if (USE_PROXY) {
        errorMessage = `Cannot connect to proxy server at ${PROXY_URL}. Make sure Vercel dev is running: vercel dev --listen 3001`;
      } else {
        errorMessage = 'CORS Error: Direct browser access blocked. Enable USE_PROXY in woocommerce.ts';
      }
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return { 
      success: false, 
      error: errorMessage 
    };
  }
}

/**
 * Diagnostic function to check WooCommerce integration status
 */
export async function diagnoseWooCommerceSetup(): Promise<{
  proxyStatus: 'running' | 'not-running' | 'error';
  proxyUrl: string;
  useProxy: boolean;
  healthCheck?: any;
  error?: string;
}> {
  const result = {
    proxyStatus: 'not-running' as 'running' | 'not-running' | 'error',
    proxyUrl: PROXY_URL,
    useProxy: USE_PROXY,
    healthCheck: undefined as any,
    error: undefined as string | undefined
  };

  if (!USE_PROXY) {
    result.proxyStatus = 'not-running';
    result.error = 'Proxy is disabled. Direct calls will fail with CORS.';
    return result;
  }

  try {
    const healthUrl = getHealthUrl(PROXY_URL);
    console.log('🔍 Checking proxy health at:', healthUrl);
    
    const response = await fetch(healthUrl, {
      method: 'GET'
    });

    if (response.ok) {
      result.proxyStatus = 'running';
      result.healthCheck = await response.json();
      console.log('✅ Proxy server is running:', result.healthCheck);
    } else {
      result.proxyStatus = 'error';
      result.error = `Proxy returned status ${response.status}`;
      console.warn('⚠️ Proxy server returned error:', result.error);
    }
  } catch (error: any) {
    result.proxyStatus = 'not-running';
    result.error = `Cannot connect to proxy: ${error.message}`;
    console.error('❌ Proxy server not reachable:', result.error);
  }

  return result;
}

/**
 * Fetch orders from WooCommerce
 */
export async function fetchWooCommerceOrders(
  config: WooCommerceConfig,
  page: number = 1,
  perPage: number = 100,
  startDate?: Date,
  endDate?: Date
): Promise<{ success: boolean; orders?: WooCommerceOrder[]; error?: string; totalPages?: number }> {
  const validation = validateWooConfig(config);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  try {
    if (USE_PROXY) {
      // Build endpoint with date filters
      // Include all relevant order statuses: completed, processing, on-hold, pending, cancelled, refunded, failed
      // This allows us to track sales AND handle cancellations/refunds properly
      let endpoint = `/orders?per_page=${perPage}&page=${page}&status=completed,processing,on-hold,pending,cancelled,refunded,failed`;
      
      if (startDate) {
        endpoint += `&after=${startDate.toISOString()}`;
      }
      if (endDate) {
        endpoint += `&before=${endDate.toISOString()}`;
      }
      
      console.log('🛒 Fetching WooCommerce orders via proxy:', PROXY_URL);
      
      const requestBody = {
        storeUrl: normalizeStoreUrl(config.storeUrl),
        consumerKey: config.consumerKey,
        consumerSecret: config.consumerSecret,
        endpoint: endpoint,
        method: 'GET'
      };
      
      debugLog('Request body:', { ...requestBody, consumerSecret: '***' });
      
      const userEmail = getUserEmail();
      if (!userEmail) {
        return {
          success: false,
          error: 'You must be logged in to fetch WooCommerce orders. Please log in and try again.'
        };
      }
      
      const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': userEmail, // Required for API authentication
        },
        body: JSON.stringify(requestBody)
      });

      debugLog('Response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        debugLog('Error response data:', errorData);
        
        if (response.status === 0 || !response.status) {
          return {
            success: false,
        error: 'Cannot connect to proxy server. Make sure Vercel dev is running on ' + PROXY_URL
          };
        }
        
        return { 
          success: false, 
          error: errorData.error || errorData.message || `Proxy request failed with status ${response.status}` 
        };
      }

      const data = await response.json();
      debugLog('Success response data:', { 
        success: data.success, 
        ordersCount: data.orders?.length || (Array.isArray(data) ? data.length : 0),
        totalPages: data.totalPages,
        totalItems: data.totalItems 
      });
      
      if (data.success === false && data.error) {
        return { success: false, error: data.error };
      }
      
      const orders = data.orders || (Array.isArray(data) ? data : []);
      const totalPages = data.totalPages || parseInt(data.totalItems ? Math.ceil(data.totalItems / perPage).toString() : '1', 10);
      
      console.log(`✅ Successfully fetched ${orders.length} orders (page ${page} of ${totalPages})`);

      return { 
        success: true, 
        orders,
        totalPages
      };
    } else {
      // Direct call (will fail with CORS)
      const storeUrl = normalizeStoreUrl(config.storeUrl);
      let apiUrl = `${storeUrl}/wp-json/wc/v3/orders?per_page=${perPage}&page=${page}&status=completed,processing,on-hold,pending,cancelled,refunded,failed`;
      
      if (startDate) {
        apiUrl += `&after=${startDate.toISOString()}`;
      }
      if (endDate) {
        apiUrl += `&before=${endDate.toISOString()}`;
      }
      
      const auth = btoa(`${config.consumerKey}:${config.consumerSecret}`);
      
      console.log('🛒 Fetching WooCommerce orders directly:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('WooCommerce API Error:', response.status, errorText);
        return { 
          success: false, 
          error: `API request failed with status ${response.status}: ${errorText}` 
        };
      }

      const orders: WooCommerceOrder[] = await response.json();
      const totalPages = parseInt(response.headers.get('X-WP-TotalPages') || '1', 10);
      
      console.log(`✅ Successfully fetched ${orders.length} orders (page ${page} of ${totalPages})`);

      return { 
        success: true, 
        orders,
        totalPages
      };
    }
  } catch (error: any) {
    console.error('WooCommerce fetch orders error:', error);
    
    let errorMessage = 'Failed to connect to WooCommerce';
    
    if (error.message?.includes('Failed to fetch') || error.name === 'TypeError') {
      if (USE_PROXY) {
        errorMessage = `Cannot connect to proxy server at ${PROXY_URL}. Make sure Vercel dev is running: vercel dev --listen 3001`;
      } else {
        errorMessage = 'CORS Error: Direct browser access blocked. Enable USE_PROXY in woocommerce.ts';
      }
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return { 
      success: false, 
      error: errorMessage 
    };
  }
}

/**
 * Fetch all orders from WooCommerce (handles pagination)
 */
export async function fetchAllWooCommerceOrders(
  config: WooCommerceConfig,
  startDate?: Date,
  endDate?: Date,
  onProgress?: (current: number, total: number) => void
): Promise<{ success: boolean; orders?: WooCommerceOrder[]; error?: string }> {
  try {
    // Fetch first page to get total
    const firstPageResult = await fetchWooCommerceOrders(config, 1, 100, startDate, endDate);
    
    if (!firstPageResult.success || !firstPageResult.orders) {
      return firstPageResult;
    }

    const allOrders = [...firstPageResult.orders];
    const totalPages = firstPageResult.totalPages || 1;
    
    if (onProgress) {
      onProgress(1, totalPages);
    }

    // Fetch remaining pages
    if (totalPages > 1) {
      for (let page = 2; page <= totalPages; page++) {
        const pageResult = await fetchWooCommerceOrders(config, page, 100, startDate, endDate);
        
        if (pageResult.success && pageResult.orders) {
          allOrders.push(...pageResult.orders);
        }
        
        if (onProgress) {
          onProgress(page, totalPages);
        }
      }
    }

    console.log(`✅ Total orders fetched: ${allOrders.length}`);

    return { 
      success: true, 
      orders: allOrders 
    };
  } catch (error: any) {
    return { 
      success: false, 
      error: error.message || 'Failed to fetch all orders' 
    };
  }
}

/**
 * Get current configuration
 */
export function getWooCommerceConfig() {
  return {
    USE_PROXY,
    PROXY_URL,
    DEBUG_MODE
  };
}
