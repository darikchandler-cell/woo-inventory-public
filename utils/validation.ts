/**
 * Form Validation Utilities for Production
 */

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

// Email validation
export const validateEmail = (email: string): ValidationResult => {
  const errors: string[] = [];
  
  if (!email || email.trim() === '') {
    errors.push('Email is required');
    return { isValid: false, errors };
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    errors.push('Please enter a valid email address');
  }
  
  if (email.length > 254) {
    errors.push('Email address is too long');
  }
  
  return { isValid: errors.length === 0, errors };
};

// URL validation
export const validateUrl = (url: string): ValidationResult => {
  const errors: string[] = [];
  
  if (!url || url.trim() === '') {
    return { isValid: true, errors }; // URL is optional in most cases
  }
  
  try {
    const urlObj = new URL(url);
    if (!['http:', 'https:'].includes(urlObj.protocol)) {
      errors.push('URL must start with http:// or https://');
    }
  } catch {
    errors.push('Please enter a valid URL');
  }
  
  return { isValid: errors.length === 0, errors };
};

// Phone validation
export const validatePhone = (phone: string): ValidationResult => {
  const errors: string[] = [];
  
  if (!phone || phone.trim() === '') {
    return { isValid: true, errors }; // Phone is optional
  }
  
  // Remove all non-digit characters for validation
  const digitsOnly = phone.replace(/\D/g, '');
  
  if (digitsOnly.length < 10) {
    errors.push('Phone number must be at least 10 digits');
  }
  
  if (digitsOnly.length > 15) {
    errors.push('Phone number is too long');
  }
  
  return { isValid: errors.length === 0, errors };
};

// Required field validation
export const validateRequired = (value: string | number, fieldName: string): ValidationResult => {
  const errors: string[] = [];
  
  if (value === '' || value === null || value === undefined) {
    errors.push(`${fieldName} is required`);
  }
  
  if (typeof value === 'string' && value.trim() === '') {
    errors.push(`${fieldName} cannot be empty`);
  }
  
  return { isValid: errors.length === 0, errors };
};

// Number validation
export const validateNumber = (
  value: string | number, 
  fieldName: string, 
  options?: { min?: number; max?: number; integer?: boolean }
): ValidationResult => {
  const errors: string[] = [];
  const num = typeof value === 'string' ? parseFloat(value) : value;
  
  if (isNaN(num)) {
    errors.push(`${fieldName} must be a valid number`);
    return { isValid: false, errors };
  }
  
  if (options?.integer && !Number.isInteger(num)) {
    errors.push(`${fieldName} must be a whole number`);
  }
  
  if (options?.min !== undefined && num < options.min) {
    errors.push(`${fieldName} must be at least ${options.min}`);
  }
  
  if (options?.max !== undefined && num > options.max) {
    errors.push(`${fieldName} must be at most ${options.max}`);
  }
  
  return { isValid: errors.length === 0, errors };
};

// SKU validation
export const validateSKU = (sku: string): ValidationResult => {
  const errors: string[] = [];
  
  if (!sku || sku.trim() === '') {
    errors.push('SKU is required');
    return { isValid: false, errors };
  }
  
  if (sku.length < 3) {
    errors.push('SKU must be at least 3 characters');
  }
  
  if (sku.length > 50) {
    errors.push('SKU is too long (max 50 characters)');
  }
  
  // Allow alphanumeric, hyphens, and underscores
  if (!/^[A-Za-z0-9\-_]+$/.test(sku)) {
    errors.push('SKU can only contain letters, numbers, hyphens, and underscores');
  }
  
  return { isValid: errors.length === 0, errors };
};

// Password validation
export const validatePassword = (password: string): ValidationResult => {
  const errors: string[] = [];
  
  if (!password || password === '') {
    errors.push('Password is required');
    return { isValid: false, errors };
  }
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return { isValid: errors.length === 0, errors };
};

// Sanitize input to prevent XSS
export const sanitizeInput = (input: string): string => {
  if (!input) return '';
  
  return input
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

// Validate product form
export const validateProductForm = (data: {
  name: string;
  sku: string;
  vendor: string;
  buyPrice?: string | number;
  salePrice?: string | number;
  reorderLevel?: string | number;
  lowStockThreshold?: string | number;
}): ValidationResult => {
  const errors: string[] = [];
  
  const nameValidation = validateRequired(data.name, 'Product name');
  if (!nameValidation.isValid) errors.push(...nameValidation.errors);
  
  const skuValidation = validateSKU(data.sku);
  if (!skuValidation.isValid) errors.push(...skuValidation.errors);
  
  const vendorValidation = validateRequired(data.vendor, 'Vendor');
  if (!vendorValidation.isValid) errors.push(...vendorValidation.errors);
  
  if (data.buyPrice !== undefined && data.buyPrice !== '') {
    const priceValidation = validateNumber(data.buyPrice, 'Buy price', { min: 0 });
    if (!priceValidation.isValid) errors.push(...priceValidation.errors);
  }
  
  if (data.salePrice !== undefined && data.salePrice !== '') {
    const priceValidation = validateNumber(data.salePrice, 'Sale price', { min: 0 });
    if (!priceValidation.isValid) errors.push(...priceValidation.errors);
  }
  
  if (data.reorderLevel !== undefined && data.reorderLevel !== '') {
    const levelValidation = validateNumber(data.reorderLevel, 'Reorder level', { min: 0, integer: true });
    if (!levelValidation.isValid) errors.push(...levelValidation.errors);
  }
  
  if (data.lowStockThreshold !== undefined && data.lowStockThreshold !== '') {
    const thresholdValidation = validateNumber(data.lowStockThreshold, 'Low stock threshold', { min: 0, integer: true });
    if (!thresholdValidation.isValid) errors.push(...thresholdValidation.errors);
  }
  
  return { isValid: errors.length === 0, errors };
};

// Validate vendor form
export const validateVendorForm = (data: {
  name: string;
  email: string;
  phone?: string;
}): ValidationResult => {
  const errors: string[] = [];
  
  const nameValidation = validateRequired(data.name, 'Vendor name');
  if (!nameValidation.isValid) errors.push(...nameValidation.errors);
  
  const emailValidation = validateEmail(data.email);
  if (!emailValidation.isValid) errors.push(...emailValidation.errors);
  
  if (data.phone) {
    const phoneValidation = validatePhone(data.phone);
    if (!phoneValidation.isValid) errors.push(...phoneValidation.errors);
  }
  
  return { isValid: errors.length === 0, errors };
};
