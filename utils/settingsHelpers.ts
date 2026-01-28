/**
 * Settings Type Helpers
 * Provides type-safe access to settings object
 */

export interface Settings {
  general?: {
    companyName?: string;
    companyLogo?: string;
    websiteUrl?: string;
    companyAddress?: string;
    companyCity?: string;
    companyState?: string;
    companyZip?: string;
    companyCountry?: string;
    companyTaxId?: string;
    companyEmail?: string;
    notificationRecipients?: string;
    defaultLowStockThreshold?: number | string;
    defaultReorderLevel?: number | string;
    deliverToName?: string;
    deliverToAddress?: string;
    deliverToCity?: string;
    deliverToState?: string;
    deliverToZip?: string;
    deliverToCountry?: string;
    deliverToTaxId?: string;
    deliverToCompany?: string;
  };
  woocommerce?: {
    storeUrl?: string;
    consumerKey?: string;
    consumerSecret?: string;
    autoSync?: boolean;
    syncInterval?: string;
  };
  email?: {
    provider?: 'ses' | 'zoho';
    fromEmail?: string;
    fromName?: string;
    sesRegion?: string;
    sesAccessKeyId?: string;
    sesSecretAccessKey?: string;
    zohoSmtpHost?: string;
    zohoSmtpPort?: number;
    zohoUsername?: string;
    zohoPassword?: string;
  };
}

export function getSettings(settings: Record<string, unknown> | Settings | null | undefined): Settings {
  if (!settings || typeof settings !== 'object') {
    return {
      general: {},
      woocommerce: {},
      email: {}
    };
  }
  return settings as Settings;
}

export function getWooCommerceSettings(settings: Record<string, unknown> | Settings | null | undefined) {
  const s = getSettings(settings);
  return s.woocommerce || {};
}

export function getEmailSettings(settings: Record<string, unknown> | Settings | null | undefined) {
  const s = getSettings(settings);
  return s.email || {};
}

export function getGeneralSettings(settings: Record<string, unknown> | Settings | null | undefined) {
  const s = getSettings(settings);
  return s.general || {};
}

