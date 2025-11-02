/**
 * WooCommerce API Integration
 * Handles product synchronization with WooCommerce stores
 * 
 * NOTE: Direct browser calls to WooCommerce fail due to CORS.
 * This uses a backend proxy server to bypass CORS restrictions.
 */

/**
 * Get API URL based on environment
 */
function getApiUrl(): string {
  // Check if we're in production (Vercel)
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return '/api/woocommerce-proxy';
  }
  
  // Development - use localhost backend
  return 'http://localhost:3002/api/woocommerce-proxy';
}

/**
 * Get environment-specific error message for proxy connection issues
 */
function getProxyErrorMessage(): string {
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'Serverless API endpoint is not responding. Check Vercel deployment status.';
  }
  return 'Backend proxy is not running. Start it with: cd backend && npm start';
}

// Proxy server configuration
const USE_PROXY = true; // Set to false only for testing (will fail with CORS)
const PROXY_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PROXY_URL) || getApiUrl();
const DEBUG_MODE = true; // Set to true for detailed logging (enable during testing)

// Helper to log debug messages
function debugLog(...args: any[]) {
  if (DEBUG_MODE) {
    console.log('[WooCommerce Debug]', ...args);
  }
}

export interface WooCommerceConfig {
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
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

/**
 * Validate WooCommerce configuration
 */
export function validateWooConfig(config: WooCommerceConfig): { valid: boolean; error?: string } {
  if (!config.storeUrl) {
    return { valid: false, error: 'Store URL is required' };
  }
  
  if (!config.consumerKey) {
    return { valid: false, error: 'Consumer Key is required' };
  }
  
  if (!config.consumerSecret) {
    return { valid: false, error: 'Consumer Secret is required' };
  }
  
  // Validate URL format
  try {
    const url = new URL(config.storeUrl);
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
): Promise<{ success: boolean; products?: WooCommerceProduct[]; error?: string; totalPages?: number }> {
  const validation = validateWooConfig(config);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  try {
    if (USE_PROXY) {
      // Use backend proxy (RECOMMENDED - bypasses CORS)
      console.log('🛒 Fetching WooCommerce products via proxy:', PROXY_URL);
      
      const endpoint = `/products?per_page=${perPage}&page=${page}`;
      const requestBody = {
        storeUrl: config.storeUrl.replace(/\/$/, ''),
        consumerKey: config.consumerKey,
        consumerSecret: config.consumerSecret,
        endpoint: endpoint,
        method: 'GET'
      };
      
      debugLog('Request body:', { ...requestBody, consumerSecret: '***' }); // Hide secret in logs
      
      const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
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
      
      // Calculate totalPages properly - prioritize backend response, then calculate from totalItems
      let totalPages = data.totalPages;
      if (!totalPages && data.totalItems) {
        totalPages = Math.ceil(data.totalItems / perPage);
      }
      if (!totalPages) {
        // Fallback: if we got products but no pagination info, assume at least 1 page
        totalPages = products.length > 0 ? Math.max(1, Math.ceil(products.length / perPage)) : 1;
      }
      
      console.log(`✅ Successfully fetched ${products.length} products (page ${page} of ${totalPages})`);
      console.log(`📊 Pagination info:`, {
        productsInPage: products.length,
        totalPages: totalPages,
        totalItems: data.totalItems || 'unknown',
        page: page,
        perPage: perPage
      });
      
      if (products.length > 0) {
        console.log(`📋 Sample product:`, {
          id: products[0].id,
          name: products[0].name,
          sku: products[0].sku || 'NO SKU',
          hasSku: !!products[0].sku
        });
      }

      return { 
        success: true, 
        products,
        totalPages: totalPages || 1
      };
    } else {
      // Direct call (will fail with CORS - only use for backend/server environments)
      const storeUrl = config.storeUrl.replace(/\/$/, '');
      const apiUrl = `${storeUrl}/wp-json/wc/v3/products`;
      const auth = btoa(`${config.consumerKey}:${config.consumerSecret}`);
      
      console.log('🛒 Fetching WooCommerce products directly:', apiUrl, `(page ${page})`);
      
      const response = await fetch(`${apiUrl}?per_page=${perPage}&page=${page}`, {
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
      const totalPages = parseInt(response.headers.get('X-WP-TotalPages') || '1', 10);
      
      console.log(`✅ Successfully fetched ${products.length} products (page ${page} of ${totalPages})`);

      return { 
        success: true, 
        products,
        totalPages
      };
    }
  } catch (error: any) {
    console.error('WooCommerce fetch error:', error);
    
    let errorMessage = 'Failed to connect to WooCommerce';
    
    if (error.message?.includes('Failed to fetch') || error.name === 'TypeError') {
      if (USE_PROXY) {
        errorMessage = `Cannot connect to proxy server at ${PROXY_URL}. ${getProxyErrorMessage()}`;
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
    console.log('📦 fetchAllWooCommerceProducts: Starting...');
    
    const allProducts: WooCommerceProduct[] = [];
    const perPage = 100;
    let page = 1;
    let totalPages = 1;
    let hasMorePages = true;
    
    // Keep fetching pages until we get an empty result or reach totalPages
    while (hasMorePages && page <= 100) { // Safety limit: max 100 pages = 10,000 products
      console.log(`📄 Fetching page ${page}...`);
      
      const pageResult = await fetchWooCommerceProducts(config, page, perPage);
      
      if (!pageResult.success || !pageResult.products) {
        if (page === 1) {
          // If first page fails, return error
          console.error('❌ First page fetch failed:', pageResult.error);
          return pageResult;
        } else {
          // If later page fails, log and continue with what we have
          console.warn(`⚠️ Page ${page} failed:`, pageResult.error);
          break;
        }
      }
      
      const products = pageResult.products;
      totalPages = pageResult.totalPages || totalPages;
      
      console.log(`✅ Page ${page}: ${products.length} products (${totalPages} total pages expected)`);
      
      if (products.length === 0) {
        // No more products
        hasMorePages = false;
        console.log(`ℹ️ Page ${page} returned 0 products - stopping`);
      } else {
        // Add products to our collection
        allProducts.push(...products);
        console.log(`📊 Total so far: ${allProducts.length} products`);
      }
      
      if (onProgress) {
        onProgress(page, totalPages);
      }
      
      // Check if we should continue
      if (page >= totalPages) {
        hasMorePages = false;
        console.log(`✅ Reached last page (${totalPages})`);
      }
      
      page++;
      
      // Small delay to avoid overwhelming the server
      if (hasMorePages) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    console.log(`\n🎯 FETCH COMPLETE!`);
    console.log(`✅ Total products fetched: ${allProducts.length}`);
    console.log(`📊 Pages processed: ${page - 1}`);
    console.log(`📋 Sample products:`, allProducts.slice(0, 5).map(p => ({
      name: p.name.substring(0, 30),
      sku: p.sku || 'NO SKU'
    })));
    
    if (allProducts.length === 0) {
      return {
        success: false,
        error: 'No products found in WooCommerce store'
      };
    }

    return { 
      success: true, 
      products: allProducts 
    };
  } catch (error: any) {
    console.error('❌ fetchAllWooCommerceProducts error:', error);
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
        const healthCheck = await fetch(PROXY_URL.replace('/api/woocommerce-proxy', '/health'), {
          method: 'GET'
        });
        
        if (!healthCheck.ok) {
          return {
            success: false,
            message: 'Proxy server not reachable',
            error: `Backend proxy at ${PROXY_URL} is not responding. ${getProxyErrorMessage()}`
          };
        }
      } catch (err) {
        return {
          success: false,
          message: 'Cannot connect to proxy server',
          error: `Backend proxy at ${PROXY_URL} is not running. ${getProxyErrorMessage()}`
        };
      }
    }
    
    const result = await fetchWooCommerceProducts(config, 1, 10);
    
    if (result.success && result.products) {
      return {
        success: true,
        message: `✅ Successfully connected to WooCommerce! Found ${result.products.length} products.`,
        productCount: result.products.length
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
      
      const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          storeUrl: config.storeUrl.replace(/\/$/, ''),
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
      const storeUrl = config.storeUrl.replace(/\/$/, '');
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
        errorMessage = `Cannot connect to proxy server at ${PROXY_URL}. ${getProxyErrorMessage()}`;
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
    const healthUrl = PROXY_URL.replace('/api/woocommerce-proxy', '/health');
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
      // Include all order statuses for complete backfill
      let endpoint = `/orders?per_page=${perPage}&page=${page}&status=completed,processing,on-hold,pending,cancelled,refunded,failed`;
      
      if (startDate) {
        // Format date for WooCommerce API (ISO 8601 format)
        const startISO = startDate.toISOString();
        endpoint += `&after=${encodeURIComponent(startISO)}`;
        console.log(`📅 Filtering orders after: ${startDate.toLocaleDateString()} (${startISO})`);
      }
      if (endDate) {
        // Add 23:59:59 to end date to include the full day
        const endDateWithTime = new Date(endDate);
        endDateWithTime.setHours(23, 59, 59, 999);
        const endISO = endDateWithTime.toISOString();
        endpoint += `&before=${encodeURIComponent(endISO)}`;
        console.log(`📅 Filtering orders before: ${endDate.toLocaleDateString()} (${endISO})`);
      }
      
      console.log('🛒 Fetching WooCommerce orders via proxy:', PROXY_URL);
      console.log('📋 Endpoint:', endpoint);
      
      const requestBody = {
        storeUrl: config.storeUrl.replace(/\/$/, ''),
        consumerKey: config.consumerKey,
        consumerSecret: config.consumerSecret,
        endpoint: endpoint,
        method: 'GET'
      };
      
      debugLog('Request body:', { ...requestBody, consumerSecret: '***' });
      
      const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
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
            error: 'Cannot connect to proxy server. ' + getProxyErrorMessage()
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
      const storeUrl = config.storeUrl.replace(/\/$/, '');
      let apiUrl = `${storeUrl}/wp-json/wc/v3/orders?per_page=${perPage}&page=${page}&status=completed,processing,on-hold,pending,cancelled,refunded,failed`;
      
      if (startDate) {
        const startISO = startDate.toISOString();
        apiUrl += `&after=${encodeURIComponent(startISO)}`;
      }
      if (endDate) {
        const endDateWithTime = new Date(endDate);
        endDateWithTime.setHours(23, 59, 59, 999);
        const endISO = endDateWithTime.toISOString();
        apiUrl += `&before=${encodeURIComponent(endISO)}`;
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
        errorMessage = `Cannot connect to proxy server at ${PROXY_URL}. ${getProxyErrorMessage()}`;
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
    console.log('🛒 fetchAllWooCommerceOrders: Starting...');
    
    if (startDate && endDate) {
      const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      console.log(`📅 Date range: ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()} (${daysDiff} days)`);
    } else if (startDate) {
      console.log(`📅 Fetching orders from: ${startDate.toLocaleDateString()} onwards`);
    } else {
      console.log(`📅 Fetching all orders (no date filter)`);
    }
    
    const allOrders: WooCommerceOrder[] = [];
    const perPage = 100;
    let page = 1;
    let totalPages = 1;
    let hasMorePages = true;
    
    // Keep fetching pages until we get an empty result or reach totalPages
    while (hasMorePages && page <= 100) { // Safety limit: max 100 pages = 10,000 orders
      console.log(`📄 Fetching orders page ${page}...`);
      
      const pageResult = await fetchWooCommerceOrders(config, page, perPage, startDate, endDate);
      
      if (!pageResult.success || !pageResult.orders) {
        if (page === 1) {
          // If first page fails, return error
          console.error('❌ First page fetch failed:', pageResult.error);
          return pageResult;
        } else {
          // If later page fails, log and continue with what we have
          console.warn(`⚠️ Page ${page} failed:`, pageResult.error);
          break;
        }
      }
      
      const orders = pageResult.orders;
      totalPages = pageResult.totalPages || totalPages;
      
      console.log(`✅ Page ${page}: ${orders.length} orders (${totalPages} total pages expected)`);
      
      if (orders.length === 0) {
        // No more orders
        hasMorePages = false;
        console.log(`ℹ️ Page ${page} returned 0 orders - stopping`);
      } else {
        // Add orders to our collection
        allOrders.push(...orders);
        console.log(`📊 Total so far: ${allOrders.length} orders`);
      }
      
      if (onProgress) {
        onProgress(page, totalPages);
      }
      
      // Check if we should continue
      if (page >= totalPages) {
        hasMorePages = false;
        console.log(`✅ Reached last page (${totalPages})`);
      }
      
      page++;
      
      // Small delay to avoid overwhelming the server
      if (hasMorePages) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    console.log(`\n🎯 ORDER FETCH COMPLETE!`);
    console.log(`✅ Total orders fetched: ${allOrders.length}`);
    console.log(`📊 Pages processed: ${page - 1}`);
    
    if (allOrders.length > 0) {
      // Show sample orders
      const sampleOrders = allOrders.slice(0, 5);
      console.log(`📋 Sample orders:`, sampleOrders.map(o => ({
        id: o.id,
        date: o.date_created,
        status: o.status,
        total: o.total,
        itemCount: o.line_items?.length || 0
      })));
      
      // Show order date range
      const orderDates = allOrders.map(o => new Date(o.date_created).getTime());
      const earliestOrder = new Date(Math.min(...orderDates));
      const latestOrder = new Date(Math.max(...orderDates));
      console.log(`📅 Order date range: ${earliestOrder.toLocaleDateString()} to ${latestOrder.toLocaleDateString()}`);
    }

    return { 
      success: true, 
      orders: allOrders 
    };
  } catch (error: any) {
    console.error('❌ fetchAllWooCommerceOrders error:', error);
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
