/**
 * Production-safe console logging utility
 * Suppresses console errors/warnings in production, only shows them in development
 */

const isDevelopment = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || 
   window.location.hostname === '127.0.0.1' ||
   window.location.hostname.includes('localhost'));

const isProduction = !isDevelopment;

/**
 * Logs to console only in development
 */
export const devLog = (...args: any[]) => {
  if (isDevelopment) {
    console.log(...args);
  }
};

/**
 * Logs warnings to console only in development
 */
export const devWarn = (...args: any[]) => {
  if (isDevelopment) {
    console.warn(...args);
  }
};

/**
 * Logs errors to console only in development
 * In production, errors are silently ignored unless they're critical
 */
export const devError = (...args: any[]) => {
  if (isDevelopment) {
    console.error(...args);
  }
  // In production, completely suppress - don't log anything to console
  // Errors are handled via UI/toast messages instead
};

/**
 * Always logs errors (for critical issues that need attention even in production)
 * Use sparingly - only for truly critical errors
 */
export const criticalError = (...args: any[]) => {
  console.error(...args);
  // In production, you might want to send to error tracking service
};

/**
 * Always logs warnings (for important warnings that need attention)
 */
export const importantWarn = (...args: any[]) => {
  console.warn(...args);
};

/**
 * Always logs (for important info that should be visible in production)
 */
export const importantLog = (...args: any[]) => {
  console.log(...args);
};

