/**
 * Get application version from git or package.json
 * Git version is injected at build time via Vite's define
 */

/**
 * Get the git version (commit hash or tag)
 * Falls back to package.json version if git is not available
 */
export function getGitVersion(): string {
  // @ts-ignore - This is defined in vite.config.ts
  return import.meta.env.VITE_GIT_VERSION || 'unknown';
}

/**
 * Get the application version from package.json
 */
export function getAppVersion(): string {
  // @ts-ignore - This is defined in vite.config.ts
  return import.meta.env.VITE_APP_VERSION || '1.1.0';
}

/**
 * Get version string - uses git version if available, otherwise package.json version
 */
export function getVersionString(): string {
  const gitVersion = getGitVersion();
  // If git version is available and not 'unknown', use it
  if (gitVersion && gitVersion !== 'unknown') {
    return gitVersion;
  }
  // Otherwise use package.json version with 'v' prefix
  const version = getAppVersion();
  return `v${version}`;
}


