/**
 * Database API Helper Functions
 * Handles all API calls to /api/data endpoints
 */

// Get API base URL based on environment
function getApiBase(): string {
  if (typeof window === 'undefined') return '/api';
  
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3000/api';
  }
  
  const envUrl = import.meta.env?.VITE_API_URL;
  return envUrl || '/api';
}

// Get current user email for API authentication
function getUserEmail(): string {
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
    console.warn('No user email found in localStorage or session');
    return '';
  } catch {
    console.warn('Failed to get user email from localStorage');
    return '';
  }
}

// Generic API fetch with error handling
async function apiFetch(
  endpoint: string, 
  // eslint-disable-next-line no-undef
  options: RequestInit = {}
): Promise<any> {
  const baseUrl = getApiBase();
  const url = `${baseUrl}${endpoint}`;
  const userEmail = getUserEmail();

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-User-Email': userEmail,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || `API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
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

// Check if database is available
export async function checkDatabaseAvailable(): Promise<boolean> {
  try {
    // Try a simple health check - fetch users or settings (lighter than products)
    await apiFetch('/data?type=users');
    console.log('✅ Database connection verified');
    return true;
  } catch (error: any) {
    console.error('❌ Database availability check failed:', error);
    // Log specific error for debugging
    if (error.message) {
      console.error('Error message:', error.message);
    }
    return false;
  }
}

