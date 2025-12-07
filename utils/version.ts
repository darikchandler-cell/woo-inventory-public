/**
 * Get application version from package.json
 * Version is injected at build time via Vite's define
 */

/**
 * Get the application version
 * In production, this uses the version from package.json (injected at build time via Vite define)
 * In development, it uses the version from Vite's env variable
 */
export function getAppVersion(): string {
  // @ts-ignore - This is defined in vite.config.ts
  return import.meta.env.VITE_APP_VERSION || '1.1.0';
}

/**
 * Get version with 'v' prefix
 */
export function getVersionString(): string {
  const version = getAppVersion();
  return `v${version}`;
}

