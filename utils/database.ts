/**
 * Database API Helper Functions
 * Handles all API calls to /api/data endpoints
 */

import { devLog, devWarn, devError } from './logger';
import { getCurrentUser } from './storage';
import type { User } from '../components/DataContext';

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

// Cache duration: longer for failed checks in dev to prevent spam
const AVAILABILITY_CACHE_DURATION = 30000; // 30 seconds for all checks
const AVAILABILITY_CACHE_DURATION_FAILED_DEV = 120000; // 2 minutes for failed checks in dev (reduced spam)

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
  // #region agent log
  fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:45',message:'getUserEmail called',data:{suppressWarning},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
  // #endregion
  try {
    // First try to get from getCurrentUser (most reliable)
    const currentUser = getCurrentUser();
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:50',message:'getCurrentUser result',data:{hasCurrentUser:!!currentUser,email:currentUser?.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    if (currentUser?.email) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:52',message:'Returning email from currentUser',data:{email:currentUser.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      return currentUser.email;
    }
    
    // Fallback: try to get from localStorage directly (for backwards compatibility)
    const storedUser = localStorage.getItem('currentUser');
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:56',message:'Checking localStorage currentUser',data:{hasStoredUser:!!storedUser},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        if (parsed?.email) {
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:60',message:'Returning email from storedUser',data:{email:parsed.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
          // #endregion
          return parsed.email;
        }
      } catch {
        // Ignore parse errors
      }
    }
    
    // Try to get from session token - FIX: Use correct key 'authToken' (not 'session_token')
    const sessionToken = localStorage.getItem('authToken');
    const sessionTokenOld = localStorage.getItem('session_token'); // Backwards compatibility
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:69',message:'Checking session tokens',data:{hasAuthToken:!!sessionToken,hasSessionTokenOld:!!sessionTokenOld},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    const session = sessionToken || sessionTokenOld;
    if (session) {
      try {
        const decoded = atob(session);
        const email = decoded.split(':')[0];
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:74',message:'Decoded session token',data:{decoded,email:email?.trim(),hasEmail:!!email?.trim()},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        if (email && email.trim()) {
          return email.trim();
        }
      } catch (error) {
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:77',message:'Session token decode failed',data:{error:String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        // Ignore decode errors
      }
    }
    
    // Last resort: return empty string to force error rather than wrong user
    // Only log warning if not suppressed (e.g., during availability checks)
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:85',message:'No email found - returning empty',data:{suppressWarning},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    if (!suppressWarning) {
      devWarn('No user email found in localStorage or session');
    }
    return '';
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:88',message:'getUserEmail error',data:{error:String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    if (!suppressWarning) {
      devWarn('Failed to get user email from localStorage:', error);
    }
    return '';
  }
}

// Generic API fetch with error handling
async function apiFetch(
  endpoint: string, 
  // eslint-disable-next-line no-undef
  options: RequestInit = {},
  suppressWarnings: boolean = false,
  suppressConnectionErrors: boolean = false,
  overrideEmail?: string // Allow overriding email for cases where getUserEmail() might fail
): Promise<any> {
  const baseUrl = getApiBase();
  const url = `${baseUrl}${endpoint}`;
  let userEmail = overrideEmail || getUserEmail(suppressWarnings);
  
  // CRITICAL: If still no email and this is a POST/PUT/DELETE, try to extract from body
  if (!userEmail && (options.method === 'POST' || options.method === 'PUT' || options.method === 'DELETE')) {
    try {
      const bodyStr = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
      if (bodyStr) {
        const bodyObj = JSON.parse(bodyStr);
        userEmail = bodyObj?.userEmail || bodyObj?.email || userEmail;
        console.log('[DEBUG] Extracted email from request body', { userEmail, bodyObj });
      }
    } catch (e) {
      // Ignore parse errors
    }
  }
  
  // #region agent log
  console.log('[DEBUG] apiFetch preparing request', { 
    endpoint, 
    url, 
    userEmail, 
    hasEmail: !!userEmail,
    overrideEmail,
    method: options.method,
    localStorage: {
      authToken: localStorage.getItem('authToken'),
      currentUser: localStorage.getItem('currentUser'),
      session_token: localStorage.getItem('session_token')
    }
  });
  fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:104',message:'apiFetch preparing request',data:{endpoint,url,userEmail,hasEmail:!!userEmail,overrideEmail,method:options.method},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(e=>console.error('Debug log failed:',e));
  // #endregion

  // Create AbortController for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout

  try {
    // CRITICAL: Ensure email is always set - if still empty, throw error with details
    if (!userEmail && !suppressWarnings) {
      const errorMsg = 'CRITICAL: No user email available for API request';
      console.error('[DEBUG]', errorMsg, {
        endpoint,
        overrideEmail,
        localStorage: {
          authToken: localStorage.getItem('authToken'),
          currentUser: localStorage.getItem('currentUser'),
          session_token: localStorage.getItem('session_token'),
          allKeys: Object.keys(localStorage).filter(k => k.includes('user') || k.includes('auth') || k.includes('session'))
        },
        bodyPreview: typeof options.body === 'string' ? options.body.substring(0, 200) : JSON.stringify(options.body).substring(0, 200)
      });
      // Don't throw - continue and let API return 401 with better error message
    }
    
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers as Record<string, string>,
    };
    
    // Only add X-User-Email if we have an email
    if (userEmail) {
      requestHeaders['X-User-Email'] = userEmail;
    }
    
    // #region agent log
    console.log('[DEBUG] Request headers prepared', { 
      headers: requestHeaders, 
      hasXUserEmail: !!requestHeaders['X-User-Email'],
      xUserEmailValue: requestHeaders['X-User-Email'],
      allHeaderKeys: Object.keys(requestHeaders)
    });
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:150',message:'Request headers prepared',data:{headers:requestHeaders,hasXUserEmail:!!requestHeaders['X-User-Email'],xUserEmailValue:requestHeaders['X-User-Email'],allHeaderKeys:Object.keys(requestHeaders)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(e=>console.error('Debug log failed:',e));
    // #endregion
    
    // CRITICAL: Verify body is being sent correctly
    const bodyToSend = options.body;
    if (bodyToSend && typeof bodyToSend === 'string') {
      try {
        const bodyObj = JSON.parse(bodyToSend);
        console.log('[DEBUG] Body being sent:', {
          hasEmail: !!bodyObj.email,
          hasUserEmail: !!bodyObj.userEmail,
          email: bodyObj.email,
          userEmail: bodyObj.userEmail,
          bodyKeys: Object.keys(bodyObj),
          fullBody: bodyObj
        });
        
        // CRITICAL: If this is user creation and body doesn't have email, add it
        if (url.includes('type=users') && options.method === 'POST' && !bodyObj.email && !bodyObj.userEmail && userEmail) {
          console.log('[DEBUG] CRITICAL: Adding email to body for user creation!');
          const bodyObjWithEmail = {
            ...bodyObj,
            email: userEmail,
            userEmail: userEmail
          };
          options.body = JSON.stringify(bodyObjWithEmail);
          console.log('[DEBUG] Body updated with email:', bodyObjWithEmail);
        }
      } catch (e) {
        console.error('[DEBUG] Body is not valid JSON:', bodyToSend.substring(0, 200));
      }
    }
    
    console.log('[DEBUG] Final request details:', {
      url,
      method: options.method,
      hasBody: !!options.body,
      bodyType: typeof options.body,
      bodyLength: options.body ? String(options.body).length : 0,
      bodyPreview: options.body ? String(options.body).substring(0, 300) : 'N/A',
      hasXUserEmailHeader: !!requestHeaders['X-User-Email'],
      xUserEmailValue: requestHeaders['X-User-Email'],
      allHeaders: Object.keys(requestHeaders)
    });
    
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: requestHeaders,
    });

    clearTimeout(timeoutId);
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:123',message:'API response received',data:{status:response.status,statusText:response.statusText,ok:response.ok,url},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion

    if (!response.ok) {
      const isDev = typeof window !== 'undefined' && 
                    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
      
      // Handle 401 (Unauthorized) - user email missing or session expired
      // For GET requests, return empty data instead of throwing (user might not be logged in yet)
      if (response.status === 401) {
        // Try to get error details from response
        let errorDetails = 'Authentication required. Please log in again.';
        try {
          const errorData = await response.clone().json().catch(() => ({}));
          errorDetails = errorData.message || errorData.error || errorDetails;
          console.error('[DEBUG] 401 Error Details:', {
            errorData,
            url,
            userEmail,
            overrideEmail,
            headers: requestHeaders,
            endpoint
          });
        } catch (e) {
          // Ignore
        }
        
        if (options.method === 'GET' || !options.method) {
          if (!suppressWarnings) {
            devWarn('API returned 401 (Unauthorized) - user email missing or session expired. Returning empty data.');
          }
          return [];
        }
        // For POST/PUT/DELETE, throw error since these require authentication
        throw new Error(errorDetails);
      }
      
      // In development, handle 502/503 gracefully (API server not running)
      if (isDev && (response.status === 502 || response.status === 503)) {
        // For GET requests, return empty data instead of throwing
        if (options.method === 'GET' || !options.method) {
          if (!suppressConnectionErrors && !suppressWarnings) {
            devLog('API server not running (503), returning empty data');
          }
          return [];
        }
        // For POST/PUT/DELETE, still throw but with ConnectionError name
        const connectionError = new Error('Backend server not running. Please run `vercel dev` to start the API server.');                                      
        connectionError.name = 'ConnectionError';
        if (!suppressConnectionErrors) {
          // Only log if not suppressed
          devLog('ConnectionError: API server not running');
        }
        throw connectionError;
      }
      
      let errorData;
      try {
        errorData = await response.json();
      } catch {
        // If response is not JSON, check if it's a proxy error
        if (response.status === 500 && response.statusText === 'Internal Server Error') {                                                                       
          if (isDev) {
            const connectionError = new Error('Backend server not running. Please run `vercel dev` in a separate terminal to start the API server.');           
            connectionError.name = 'ConnectionError';
            if (!suppressConnectionErrors) {
              devLog('ConnectionError: API server not running (500)');
            }
            throw connectionError;
          }
        }
        errorData = { error: response.statusText, message: response.statusText };                                                                               
      }
      
      // Provide more helpful error messages
      const errorMessage = errorData.message || errorData.error || `API error: ${response.status} ${response.statusText}`;                                      
      
      // Check for common issues
      if (errorMessage.includes('Database not configured') || errorMessage.includes('DATABASE_URL')) {                                                          
        if (isDev) {
          throw new Error('DATABASE_URL not set. Create a .env.local file with your Neon database connection string. See LOCALHOST_FIX.md for details.');       
        }
      }
      
      throw new Error(errorMessage);
    }

    return response.json();
  } catch (error: any) {
    clearTimeout(timeoutId);
    
    const isDev = typeof window !== 'undefined' && 
                  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    
    // Handle connection errors more gracefully
    // fetch() throws TypeError for network errors
    if (error.name === 'AbortError') {
      const timeoutError = new Error('Connection timeout - backend server may not be running');
      timeoutError.name = 'ConnectionError';
      if (!suppressConnectionErrors) {
        devLog('ConnectionError: Timeout - API server may not be running');
      }
      throw timeoutError;
    }
    
    // Check for network errors (ERR_EMPTY_RESPONSE, ERR_CONNECTION_REFUSED, etc.)
    const isNetworkError = error instanceof TypeError || 
                          error.message?.includes('Failed to fetch') || 
                          error.message?.includes('ERR_CONNECTION_REFUSED') ||
                          error.message?.includes('ERR_EMPTY_RESPONSE') ||
                          error.message?.includes('ERR_NETWORK') ||
                          error.message?.includes('NetworkError') ||
                          String(error).includes('ERR_EMPTY_RESPONSE') ||
                          String(error).includes('Failed to fetch') ||
                          error.name === 'TypeError';
    
    if (isNetworkError) {
      const connectionError = new Error('Connection refused - backend server may not be running');
      connectionError.name = 'ConnectionError';
      
      // In development, for GET requests, return empty data instead of throwing
      if (isDev && (options.method === 'GET' || !options.method)) {
        if (!suppressConnectionErrors && !suppressWarnings) {
          devLog('API call failed (server not running), returning empty result');
        }
        return [];
      }
      
      // Only log ConnectionError if not suppressed
      if (!suppressConnectionErrors) {
        devLog('ConnectionError: Network error - API server may not be running');
      }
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
  const isDev = typeof window !== 'undefined' && 
                (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  
  devLog('📡 Creating user via API:', user.email);
  // #region agent log
  console.log('[DEBUG] createUser called', { 
    email: user.email, 
    isDev,
    userObject: user,
    localStorage: {
      authToken: localStorage.getItem('authToken'),
      currentUser: localStorage.getItem('currentUser'),
      allKeys: Object.keys(localStorage).filter(k => k.includes('user') || k.includes('auth') || k.includes('session'))
    }
  });
  fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:354',message:'createUser called',data:{email:user.email,isDev,userObject:user},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(e=>console.error('Debug log failed:',e));
  // #endregion
  try {
    // CRITICAL: Verify user object has email before proceeding
    if (!user || !user.email) {
      const error = new Error('User object missing email field');
      console.error('[DEBUG] createUser: User object missing email!', { user });
      throw error;
    }
    
    // CRITICAL: Also include email in body as fallback if header fails
    // Some proxies/CDNs may strip custom headers
    const userWithEmail = {
      ...user,
      email: user.email, // Ensure email is explicitly included
      userEmail: user.email // Add as userEmail for API fallback
    };
    
    // CRITICAL: Also add email as query parameter as additional fallback
    const endpoint = `/data?type=users&userEmail=${encodeURIComponent(user.email)}`;
    
    console.log('[DEBUG] About to call apiFetch', { 
      endpoint, 
      email: user.email,
      overrideEmail: user.email,
      userWithEmail,
      userWithEmailStringified: JSON.stringify(userWithEmail)
    });
    
    // CRITICAL: Pass email explicitly to ensure it's sent even if getUserEmail() fails
    // Suppress connection errors in development - they'll be handled by fallback
    const result = await apiFetch(endpoint, {
      method: 'POST',
      body: JSON.stringify(userWithEmail),
    }, false, isDev, user.email); // Pass user.email as overrideEmail to ensure header is set
    
    devLog('✅ User API response:', result);
    // #region agent log
    console.log('[DEBUG] createUser success', { result });
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:365',message:'createUser success',data:{result},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(e=>console.error('Debug log failed:',e));
    // #endregion
    
    // Validate response has required fields
    if (!result || !result.id || !result.email) {
      throw new Error('Invalid user response from API: missing required fields');
    }
    
    return result as User;
  } catch (error: any) {
    // #region agent log
    console.error('[DEBUG] createUser error', { error: error.message, name: error.name });
    fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'utils/database.ts:375',message:'createUser error',data:{error:error.message,name:error.name,stack:error.stack},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(e=>console.error('Debug log failed:',e));
    // #endregion
    // Only log if it's not a ConnectionError (those are expected when server isn't running)
    if (error.name !== 'ConnectionError') {
      devError('❌ User creation API error:', error);
    }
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
// suppressWarnings: if true, won't show toast errors (useful when user is not logged in)
export async function checkDatabaseAvailable(suppressWarnings: boolean = false): Promise<boolean> {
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
    const isDev = typeof window !== 'undefined' && 
                  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    
    try {
      // Use health endpoint which doesn't require authentication
      // This allows checking database availability before user login
      const baseUrl = getApiBase();
      const url = `${baseUrl}/health`;
      
      // Create AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout
      
      let response: Response;
      try {
        // Temporarily suppress console.error for this fetch in development
        // This prevents the browser from logging the 500 error when the server isn't running
        const originalConsoleError = isDev ? console.error : null;
        const originalConsoleWarn = isDev ? console.warn : null;
        
        if (isDev && originalConsoleError) {
          // Override console.error to filter out health check errors
          console.error = (...args: any[]) => {
            const errorString = String(args[0] || '');
            // Suppress errors related to health check 500 errors
            if (errorString.includes('/api/health') || 
                (errorString.includes('500') && errorString.includes('health')) ||
                (errorString.includes('Internal Server Error') && errorString.includes('health'))) {
              // Suppress this specific error
              return;
            }
            // Allow other errors through
            originalConsoleError.apply(console, args);
          };
        }
        
        if (isDev && originalConsoleWarn) {
          // Also suppress warnings for health check
          console.warn = (...args: any[]) => {
            const warnString = String(args[0] || '');
            if (warnString.includes('/api/health') && warnString.includes('500')) {
              return;
            }
            originalConsoleWarn.apply(console, args);
          };
        }
        
        try {
          response = await fetch(url, {
            method: 'GET',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
            },
          });
          clearTimeout(timeoutId);
        } finally {
          // Restore original console methods
          if (isDev && originalConsoleError) {
            console.error = originalConsoleError;
          }
          if (isDev && originalConsoleWarn) {
            console.warn = originalConsoleWarn;
          }
        }
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        // Handle network errors (ERR_EMPTY_RESPONSE, connection refused, etc.)
        
        // Check for various network error types
        const isNetworkError = fetchError.name === 'TypeError' || // e.g., Failed to fetch
                              fetchError.name === 'AbortError' ||
                              fetchError.message?.includes('ERR_EMPTY_RESPONSE') ||
                              fetchError.message?.includes('ERR_CONNECTION_REFUSED') ||
                              fetchError.message?.includes('ERR_NETWORK') ||
                              fetchError.message?.includes('ERR_ABORTED') ||
                              fetchError.message?.includes('NetworkError') ||
                              fetchError.message?.includes('Failed to fetch') ||
                              String(fetchError).includes('ERR_EMPTY_RESPONSE') ||
                              String(fetchError).includes('ERR_ABORTED') ||
                              String(fetchError).includes('Failed to fetch');
        
        // In development, silently handle all network errors (server not running is expected)
        if (isDev && isNetworkError) {
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now() - AVAILABILITY_CACHE_DURATION + AVAILABILITY_CACHE_DURATION_FAILED_DEV;
          return false;
        }
        
        // In production, handle network errors gracefully
        if (isNetworkError) {
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
        
        // Only throw if it's not a network error
        if (isDev) {
          // In dev, suppress all errors from health check
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now() - AVAILABILITY_CACHE_DURATION + AVAILABILITY_CACHE_DURATION_FAILED_DEV;
          return false;
        }
        
        throw fetchError;
      }
      
      // Handle 503/502 errors (Service Unavailable/Bad Gateway) - API server not running
      // Keep for backward compatibility with production
      if (response.status === 503 || response.status === 502) {
        if (isDev) {
          // In dev, silently cache the failure
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now() - AVAILABILITY_CACHE_DURATION + AVAILABILITY_CACHE_DURATION_FAILED_DEV;
          return false;
        }
        // In production, still return false but cache normally
        availabilityCheckCache.result = false;
        availabilityCheckCache.timestamp = Date.now();
        return false;
      }
      
      // Check if response is HTML (means API server isn't running or proxy failed)
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        if (isDev) {
          // In development, silently return false - API server not running is expected
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
        throw new Error('API endpoint returned HTML instead of JSON. Check API server configuration.');
      }
      
      // Handle other non-OK responses (500, etc.)
      // Note: 503/502 are already handled above
      if (!response.ok) {
        // Handle other non-OK responses
        // In development, treat any non-200 as expected (server might not be running or DATABASE_URL not set)
        if (isDev) {
          // Silently handle errors in development - server not running is expected
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now() - AVAILABILITY_CACHE_DURATION + AVAILABILITY_CACHE_DURATION_FAILED_DEV;
          return false;
        }
        
        // In production, treat 500 as expected (service unavailable)
        if (response.status === 500) {
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
        
        // For other status codes in production, still return false but don't throw
        // This allows the app to continue with localStorage fallback
        availabilityCheckCache.result = false;
        availabilityCheckCache.timestamp = Date.now();
        return false;
      }
      
      // Try to parse JSON, but handle HTML responses gracefully
      let healthData;
      let text: string;
      try {
        text = await response.text();
      } catch (textError: any) {
        // If we can't even read the response text, it's a connection issue
        const isDev = typeof window !== 'undefined' && 
                      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        if (isDev) {
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
        throw new Error(`Failed to read health check response: ${textError.message}`);
      }
      
      // Check if response is HTML (starts with <!DOCTYPE or <html)
      if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
        const isDev = typeof window !== 'undefined' && 
                      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        if (isDev) {
          // In development, silently return false - API server not running is expected
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
        throw new Error('API endpoint returned HTML instead of JSON. Check API server configuration.');
      }
      
      // Try to parse JSON
      try {
        healthData = JSON.parse(text);
        
        // Check JSON response body for error status (proxy may return 200 OK with error status)
        // This handles the case where Vite proxy returns 200 OK with error status in JSON
        if (response.ok && (healthData?.status === 'error' || healthData?.error === 'API server unavailable')) {
          if (isDev) {
            availabilityCheckCache.result = false;
            availabilityCheckCache.timestamp = Date.now() - AVAILABILITY_CACHE_DURATION + AVAILABILITY_CACHE_DURATION_FAILED_DEV;
            return false;
          }
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
      } catch (parseError: any) {
        // If JSON parsing fails, check if it's because we got HTML
        const isDev = typeof window !== 'undefined' && 
                      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        
        // Check for HTML/JSON parsing errors
        if (parseError.message?.includes('HTML') || 
            parseError.message?.includes('vercel dev') ||
            parseError.message?.includes('Unexpected token') ||
            parseError.message?.includes('<!DOCTYPE') ||
            parseError.message?.includes('is not valid JSON')) {
          if (isDev) {
            // In development, silently return false - API server not running is expected
            availabilityCheckCache.result = false;
            availabilityCheckCache.timestamp = Date.now();
            return false;
          }
          throw parseError;
        }
        throw new Error(`Failed to parse health check response: ${parseError.message}`);
      }
      
      // Check if database status is ok or degraded (degraded means connected but missing tables)
      const dbStatus = healthData?.checks?.database?.status;
      const isAvailable = dbStatus === 'ok' || dbStatus === 'warning';
      
      if (isAvailable) {
        devLog('✅ Database connection verified via health check');
        availabilityCheckCache.result = true;
        availabilityCheckCache.timestamp = Date.now();
        return true;
      } else {
        // Database connection failed or not configured
        // In development, silently handle this (expected if DATABASE_URL not set)
        const isDev = typeof window !== 'undefined' && 
                      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        
        if (isDev) {
          // Silently return false in development
          availabilityCheckCache.result = false;
          availabilityCheckCache.timestamp = Date.now();
          return false;
        }
        
        // In production, throw error (should be handled by UI)
        throw new Error(healthData?.checks?.database?.message || 'Database not available');
      }
    } catch (error: any) {
      const isDev = typeof window !== 'undefined' && 
                    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
      
      // Check if this is a connection/API server error
      const isConnectionError = error.name === 'AbortError' ||
                                error.name === 'ConnectionError' || 
                                error.name === 'TypeError' || // Network errors often show as TypeError
                                error.message?.includes('Connection refused') ||
                                error.message?.includes('Failed to fetch') ||
                                error.message?.includes('ERR_EMPTY_RESPONSE') ||
                                error.message?.includes('ERR_CONNECTION_REFUSED') ||
                                error.message?.includes('ERR_NETWORK') ||
                                error.message?.includes('Connection timeout') ||
                                error.message?.includes('NetworkError') ||
                                error.message?.includes('API server not running') ||
                                error.message?.includes('vercel dev') ||
                                error.message?.includes('HTML instead of JSON') ||
                                error.message?.includes('Health check returned') ||
                                error.message?.includes('Database not available') ||
                                error.message?.includes('DATABASE_URL not configured') ||
                                String(error).includes('ERR_EMPTY_RESPONSE') ||
                                String(error).includes('Failed to fetch');
      
      // Check if this is a JSON parsing error (likely HTML response)
      const isHtmlResponseError = error.message?.includes('Unexpected token') ||
                                  error.message?.includes('HTML') ||
                                  error.message?.includes('<!DOCTYPE') ||
                                  error.message?.includes('is not valid JSON') ||
                                  error.message?.includes('API routes intercepted') ||
                                  error.message?.includes('Vite instead of serving API');
      
      // In development, silently handle expected errors (API server not running)
      if (isDev && (isConnectionError || isHtmlResponseError)) {
        // Don't log - it's expected if backend isn't running
        // Cache the result for longer duration in dev to prevent repeated checks
        availabilityCheckCache.result = false;
        availabilityCheckCache.timestamp = Date.now();
        return false;
      }
      
      // Only log unexpected errors in development
      // In production, suppress all errors (they'll be handled by UI/toast)
      if (isDev && !isConnectionError && !isHtmlResponseError) {
        devError('❌ Database availability check failed:', error);
        if (error.message) {
          devError('Error message:', error.message);
        }
      }
      // In production, don't log to console - errors are shown via toast/UI
      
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

