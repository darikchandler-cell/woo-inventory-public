/**
 * Database API Helper Functions
 * Handles all API calls to /api/data endpoints
 */

// Cache for database availability check to prevent duplicate requests
let availabilityCheckCache: {
  promise: Promise<boolean> | null;
  result: boolean | null;
  timestamp: number;
} = {
  promise: null,
  result: null,
  timestamp: 0
};

const AVAILABILITY_CACHE_DURATION = 5000; // 5 seconds

// Get API base URL based on environment
function getApiBase(): string {
  if (typeof window === 'undefined') return '/api';
  
  // In development, use relative path which works with Vercel dev server
  // Run `vercel dev` to start the dev server which handles /api routes
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    // Use relative path - Vercel dev server will handle it
    // If you need a separate backend, set VITE_API_URL env variable
    const envUrl = import.meta.env?.VITE_API_URL;
    return envUrl || '/api';
  }
  
  // Production: use relative path (works on Vercel)
  const envUrl = import.meta.env?.VITE_API_URL;
  return envUrl || '/api';
}

// Get current user email for API authentication
function getUserEmail(suppressWarning: boolean = false): string {
  try {
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
    if (currentUser?.email) {
      return currentUser.email;
    }
    // Try to get from session or fallback to system user
    const session = localStorage.getItem('session_token');
    if (session) {
      try {
        const decoded = atob(session);
        const email = decoded.split(':')[0];
        if (email) return email;
      } catch {
        // Ignore decode errors
      }
    }
    // Last resort: return empty string to force error rather than wrong user
    // Only log warning if not suppressed (e.g., during availability checks)
    if (!suppressWarning) {
      console.warn('No user email found in localStorage or session');
    }
    return '';
  } catch {
    if (!suppressWarning) {
      console.warn('Failed to get user email from localStorage');
    }
    return '';
  }
}

// Generic API fetch with error handling
async function apiFetch(
  endpoint: string, 
  // eslint-disable-next-line no-undef
  options: RequestInit = {},
  suppressWarnings: boolean = false
): Promise<any> {
  const baseUrl = getApiBase();
  const url = `${baseUrl}${endpoint}`;
  const userEmail = getUserEmail(suppressWarnings);

  // Create AbortController for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': userEmail,
        ...options.headers,
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(error.error || `API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  } catch (error: any) {
    clearTimeout(timeoutId);
    
    // Handle connection errors more gracefully
    // fetch() throws TypeError for network errors
    if (error.name === 'AbortError') {
      const timeoutError = new Error('Connection timeout - backend server may not be running');
      timeoutError.name = 'ConnectionError';
      throw timeoutError;
    }
    
    if (error instanceof TypeError || 
        error.message?.includes('Failed to fetch') || 
        error.message?.includes('ERR_CONNECTION_REFUSED') ||
        error.name === 'TypeError') {
      const connectionError = new Error('Connection refused - backend server may not be running');
      connectionError.name = 'ConnectionError';
      throw connectionError;
    }
    throw error;
  }
}

// Products API
export async function fetchProducts(): Promise<any[]> {
  return apiFetch('/data?type=products');
}

export async function createProduct(product: any): Promise<any> {
  return apiFetch('/data?type=products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
}

export async function updateProduct(id: string, updates: any): Promise<void> {
  return apiFetch('/data?type=products', {
    method: 'PUT',
    body: JSON.stringify({ id, ...updates }),
  });
}

export async function deleteProduct(id: string): Promise<void> {
  return apiFetch('/data?type=products', {
    method: 'DELETE',
    body: JSON.stringify({ id }),
  });
}

// Purchase Orders API
export async function fetchPurchaseOrders(): Promise<any[]> {
  return apiFetch('/data?type=purchase-orders');
}

export async function createPurchaseOrder(po: any): Promise<any> {
  return apiFetch('/data?type=purchase-orders', {
    method: 'POST',
    body: JSON.stringify(po),
  });
}

export async function updatePurchaseOrder(id: string, updates: any): Promise<void> {
  return apiFetch('/data?type=purchase-orders', {
    method: 'PUT',
    body: JSON.stringify({ id, ...updates }),
  });
}

export async function deletePurchaseOrder(id: string): Promise<void> {
  return apiFetch('/data?type=purchase-orders', {
    method: 'DELETE',
    body: JSON.stringify({ id }),
  });
}

// Vendors API
export async function fetchVendors(): Promise<any[]> {
  return apiFetch('/data?type=vendors');
}

export async function createVendor(vendor: any): Promise<any> {
  return apiFetch('/data?type=vendors', {
    method: 'POST',
    body: JSON.stringify(vendor),
  });
}

export async function updateVendor(id: string, updates: any): Promise<void> {
  return apiFetch('/data?type=vendors', {
    method: 'PUT',
    body: JSON.stringify({ id, ...updates }),
  });
}

export async function deleteVendor(id: string): Promise<void> {
  return apiFetch('/data?type=vendors', {
    method: 'DELETE',
    body: JSON.stringify({ id }),
  });
}

// Warehouses API
export async function fetchWarehouses(): Promise<any[]> {
  return apiFetch('/data?type=warehouses');
}

export async function createWarehouse(warehouse: any): Promise<any> {
  return apiFetch('/data?type=warehouses', {
    method: 'POST',
    body: JSON.stringify(warehouse),
  });
}

export async function updateWarehouse(id: string, updates: any): Promise<void> {
  return apiFetch('/data?type=warehouses', {
    method: 'PUT',
    body: JSON.stringify({ id, ...updates }),
  });
}

export async function deleteWarehouse(id: string): Promise<void> {
  return apiFetch('/data?type=warehouses', {
    method: 'DELETE',
    body: JSON.stringify({ id }),
  });
}

// Users API
export async function fetchUsers(): Promise<any[]> {
  return apiFetch('/data?type=users');
}

export async function createUser(user: any): Promise<User> {
  console.log('📡 Creating user via API:', user.email);
  try {
    const result = await apiFetch('/data?type=users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
    console.log('✅ User API response:', result);
    
    // Validate response has required fields
    if (!result || !result.id || !result.email) {
      throw new Error('Invalid user response from API: missing required fields');
    }
    
    return result as User;
  } catch (error: any) {
    console.error('❌ User creation API error:', error);
    throw error;
  }
}

export async function updateUser(id: string, updates: any): Promise<void> {
  return apiFetch('/data?type=users', {
    method: 'PUT',
    body: JSON.stringify({ id, ...updates }),
  });
}

export async function deleteUser(id: string): Promise<void> {
  return apiFetch('/data?type=users', {
    method: 'DELETE',
    body: JSON.stringify({ id }),
  });
}

// Settings API
export async function fetchSettings(): Promise<any> {
  return apiFetch('/data?type=settings');
}

export async function updateSettings(settings: any): Promise<void> {
  return apiFetch('/data?type=settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

// Inventory Adjustments API
export async function fetchAdjustments(): Promise<any[]> {
  return apiFetch('/data?type=adjustments');
}

export async function createAdjustment(adjustment: any): Promise<any> {
  return apiFetch('/data?type=adjustments', {
    method: 'POST',
    body: JSON.stringify(adjustment),
  });
}

// Sales Data API
export async function fetchSales(): Promise<any[]> {
  return apiFetch('/data?type=sales');
}

export async function createSales(sales: any): Promise<any> {
  return apiFetch('/data?type=sales', {
    method: 'POST',
    body: JSON.stringify(sales),
  });
}

// Check if database is available
export async function checkDatabaseAvailable(): Promise<boolean> {
  const now = Date.now();
  
  // Return cached result if still valid
  if (availabilityCheckCache.result !== null && 
      (now - availabilityCheckCache.timestamp) < AVAILABILITY_CACHE_DURATION) {
    return availabilityCheckCache.result;
  }
  
  // If there's already a check in progress, wait for it
  if (availabilityCheckCache.promise) {
    return availabilityCheckCache.promise;
  }
  
  // Start new availability check
  const checkPromise = (async (): Promise<boolean> => {
    try {
      // Try a simple health check - fetch users or settings (lighter than products)
      // Suppress warnings during availability check (no user email needed for health check)
      await apiFetch('/data?type=users', {}, true);
      console.log('✅ Database connection verified');
      availabilityCheckCache.result = true;
      availabilityCheckCache.timestamp = Date.now();
      return true;
    } catch (error: any) {
      // Only log connection errors in development, and make them less alarming
      const isConnectionError = error.name === 'ConnectionError' || 
                                error.message?.includes('Connection refused') ||
                                error.message?.includes('Failed to fetch') ||
                                error.message?.includes('Connection timeout');
      
      if (isConnectionError) {
        // In development, this is expected if backend isn't running
        const isDev = typeof window !== 'undefined' && 
                      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        if (isDev) {
          // Don't log as error in dev - it's expected if backend isn't running
          // Cache the result for a shorter duration in dev (2 seconds)
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
      }
      
      // Only log non-connection errors or connection errors in production
      if (!isConnectionError) {
        console.error('❌ Database availability check failed:', error);
        if (error.message) {
          console.error('Error message:', error.message);
        }
      }
      availabilityCheckCache.result = false;
      availabilityCheckCache.timestamp = Date.now();
      return false;
    } finally {
      // Clear the promise so future checks can run
      availabilityCheckCache.promise = null;
    }
  })();
  
  availabilityCheckCache.promise = checkPromise;
  return checkPromise;
}

