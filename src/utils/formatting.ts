/**
 * Currency and Number Formatting Utilities
 */

/**
 * Format a number as USD currency with commas
 * @param amount - The number to format
 * @param includeSymbol - Whether to include the $ symbol (default: true)
 * @returns Formatted currency string (e.g., "$1,234.56")
 */
export const formatCurrency = (amount: number | string, includeSymbol: boolean = true): string => {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(num)) return includeSymbol ? '$0.00' : '0.00';
  
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  
  return includeSymbol ? `$${formatted}` : formatted;
};

/**
 * Format a number with commas (no decimal places)
 * @param num - The number to format
 * @returns Formatted number string (e.g., "1,234")
 */
export const formatNumber = (num: number | string): string => {
  const n = typeof num === 'string' ? parseFloat(num) : num;
  
  if (isNaN(n)) return '0';
  
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
};

/**
 * Format a number as a percentage
 * @param num - The number to format (0-100)
 * @param decimals - Number of decimal places (default: 1)
 * @returns Formatted percentage string (e.g., "12.5%")
 */
export const formatPercentage = (num: number, decimals: number = 1): string => {
  if (isNaN(num)) return '0%';
  
  return `${num.toFixed(decimals)}%`;
};

/**
 * Parse a currency string to a number
 * @param value - Currency string (e.g., "$1,234.56" or "1234.56")
 * @returns Parsed number
 */
export const parseCurrency = (value: string): number => {
  // Remove $ and commas, then parse
  const cleaned = value.replace(/[$,]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
};

/**
 * Format a compact number (e.g., 1.2K, 1.5M)
 * @param num - The number to format
 * @returns Compact formatted string
 */
export const formatCompactNumber = (num: number): string => {
  if (isNaN(num)) return '0';
  
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  } else if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  
  return num.toString();
};
