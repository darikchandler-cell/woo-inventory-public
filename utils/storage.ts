/**
 * Safe LocalStorage Utilities with Error Handling
 */

export const STORAGE_KEYS = {
  PRODUCTS: 'inventory_products',
  PURCHASE_ORDERS: 'inventory_pos',
  VENDORS: 'inventory_vendors',
  WAREHOUSES: 'inventory_warehouses',
  USERS: 'inventory_users',
  SETTINGS: 'inventory_settings',
  ADJUSTMENTS: 'inventory_adjustments',
  DELETED_PRODUCTS: 'inventory_deleted_products',
  HISTORICAL_DATA: 'historicalInventoryData',
  USER_DATA_CACHE: 'inventory_user_data_cache',
  LAST_SYNC: 'lastWooCommerceSync',
  STOCK_STATUS_CACHE: 'inventory_stock_status_cache',
  AUTH_TOKEN: 'authToken',
  SESSION_EXPIRY: 'sessionExpiry',
  KEEP_SIGNED_IN: 'keepSignedIn',
  CURRENT_USER: 'currentUser',
  LAST_LOGGED_USER: 'lastLoggedUserEmail', // Track which user's data is stored
} as const;

export interface StorageResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Safely get data from localStorage
 */
export function getFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    if (!item) return defaultValue;
    
    return JSON.parse(item) as T;
  } catch (error) {
    console.error(`Error reading from localStorage (${key}):`, error);
    return defaultValue;
  }
}

/**
 * Safely set data to localStorage
 */
export function setToStorage<T>(key: string, value: T): StorageResult<T> {
  try {
    const serialized = JSON.stringify(value);
    
    // Check if we're approaching storage limit
    const estimatedSize = new Blob([serialized]).size;
    if (estimatedSize > 5 * 1024 * 1024) { // 5MB
      console.warn('Data size approaching localStorage limit');
    }
    
    localStorage.setItem(key, serialized);
    return { success: true, data: value };
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'QuotaExceededError') {
        console.error('localStorage quota exceeded');
        return { 
          success: false, 
          error: 'Storage quota exceeded. Please clear some data or export to CSV.' 
        };
      }
    }
    console.error(`Error writing to localStorage (${key}):`, error);
    return { 
      success: false, 
      error: 'Failed to save data. Please try again.' 
    };
  }
}

/**
 * Remove item from localStorage
 */
export function removeFromStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error(`Error removing from localStorage (${key}):`, error);
  }
}

/**
 * Clear all app data from localStorage
 */
export function clearAllStorage(): void {
  try {
    Object.values(STORAGE_KEYS).forEach(key => {
      localStorage.removeItem(key);
    });
  } catch (error) {
    console.error('Error clearing localStorage:', error);
  }
}

/**
 * Get storage usage information
 */
export function getStorageInfo(): { used: number; available: number; percentage: number } {
  try {
    let totalSize = 0;
    for (const key in localStorage) {
      if (Object.prototype.hasOwnProperty.call(localStorage, key)) {
        totalSize += localStorage[key].length + key.length;
      }
    }
    
    const usedBytes = totalSize * 2; // UTF-16 encoding
    const availableBytes = 10 * 1024 * 1024; // Approximate 10MB limit
    const percentage = (usedBytes / availableBytes) * 100;
    
    return {
      used: usedBytes,
      available: availableBytes - usedBytes,
      percentage
    };
  } catch (error) {
    console.error('Error calculating storage info:', error);
    return { used: 0, available: 0, percentage: 0 };
  }
}

/**
 * Check if localStorage is available
 */
export function isStorageAvailable(): boolean {
  try {
    const test = '__storage_test__';
    localStorage.setItem(test, test);
    localStorage.removeItem(test);
    return true;
  } catch {
    return false;
  }
}

/**
 * Session management
 */
export const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes
export const PERSISTENT_SESSION_TIMEOUT = 30 * 24 * 60 * 60 * 1000; // 30 days

export function setSession(token: string, keepSignedIn: boolean = false): void {
  const expiry = Date.now() + (keepSignedIn ? PERSISTENT_SESSION_TIMEOUT : SESSION_TIMEOUT);
  setToStorage(STORAGE_KEYS.AUTH_TOKEN, token);
  setToStorage(STORAGE_KEYS.SESSION_EXPIRY, expiry);
  setToStorage(STORAGE_KEYS.KEEP_SIGNED_IN, keepSignedIn);
}

export function getSession(): string | null {
  const token = getFromStorage<string | null>(STORAGE_KEYS.AUTH_TOKEN, null);
  const expiry = getFromStorage<number | null>(STORAGE_KEYS.SESSION_EXPIRY, null);
  
  if (!token) return null;
  
  // If expiry is missing or in the past, extend the session instead of logging out
  const keepSignedIn = getFromStorage<boolean>(STORAGE_KEYS.KEEP_SIGNED_IN, false);
  if (!expiry || Date.now() > expiry) {
    setSession(token, keepSignedIn);
    return token;
  }
  
  return token;
}

export function clearSession(): void {
  removeFromStorage(STORAGE_KEYS.AUTH_TOKEN);
  removeFromStorage(STORAGE_KEYS.SESSION_EXPIRY);
  removeFromStorage(STORAGE_KEYS.KEEP_SIGNED_IN);
  removeFromStorage(STORAGE_KEYS.CURRENT_USER);
}

export function refreshSession(): void {
  const token = getFromStorage<string | null>(STORAGE_KEYS.AUTH_TOKEN, null);
  const keepSignedIn = getFromStorage<boolean>(STORAGE_KEYS.KEEP_SIGNED_IN, false);
  if (token) {
    setSession(token, keepSignedIn);
  }
}

/**
 * Current user management
 */
export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function setCurrentUser(user: CurrentUser): void {
  setToStorage(STORAGE_KEYS.CURRENT_USER, user);
}

export function getCurrentUser(): CurrentUser | null {
  return getFromStorage<CurrentUser | null>(STORAGE_KEYS.CURRENT_USER, null);
}

export function clearCurrentUser(): void {
  removeFromStorage(STORAGE_KEYS.CURRENT_USER);
}

/**
 * User switching detection - Check if a different user is logging in
 * If yes, clear their data so they get fresh demo data
 */
export function checkUserSwitch(newUserEmail: string): boolean {
  const lastUser = getFromStorage<string | null>(STORAGE_KEYS.LAST_LOGGED_USER, null);
  
  // If no last user or same user, no switch
  if (!lastUser || lastUser === newUserEmail) {
    setToStorage(STORAGE_KEYS.LAST_LOGGED_USER, newUserEmail);
    return false;
  }
  
  // Different user detected - clear their data so they start fresh
  console.log(`User switch detected: ${lastUser} → ${newUserEmail}`);
  return true;
}

/**
 * Reset data for new user (keeps settings and session)
 */
export function resetDataForNewUser(): void {
  removeFromStorage(STORAGE_KEYS.PRODUCTS);
  removeFromStorage(STORAGE_KEYS.PURCHASE_ORDERS);
  removeFromStorage(STORAGE_KEYS.VENDORS);
  removeFromStorage(STORAGE_KEYS.WAREHOUSES);
  removeFromStorage(STORAGE_KEYS.ADJUSTMENTS);
  removeFromStorage(STORAGE_KEYS.DELETED_PRODUCTS);
  removeFromStorage(STORAGE_KEYS.HISTORICAL_DATA);
  // Don't clear SETTINGS or USERS - those are shared
  // Don't clear AUTH_TOKEN, SESSION_EXPIRY, KEEP_SIGNED_IN - needed for session
  console.log('✅ Data reset for new user - will load fresh demo data');
}
