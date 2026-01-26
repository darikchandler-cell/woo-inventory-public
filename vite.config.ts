import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { readFileSync } from 'fs';
import { execSync } from 'child_process';
import type { Plugin } from 'vite';

// Read package.json to get version
const packageJson = JSON.parse(readFileSync('./package.json', 'utf-8'));

// Get git version (commit hash or tag)
let gitVersion = 'unknown';
try {
  // Try to get git describe (tag + commits) first
  try {
    gitVersion = execSync('git describe --tags --always', { 
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch {
    // If git describe fails, try to get short commit hash
    try {
      gitVersion = execSync('git rev-parse --short HEAD', { 
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore']
      }).trim();
    } catch {
      // If both fail, keep as 'unknown'
      gitVersion = 'unknown';
    }
  }
} catch {
  // Final fallback - keep as 'unknown' so version.ts can use package.json version
  gitVersion = 'unknown';
}

// Vite plugin to exclude /api routes from Vite handling
// This allows Vercel dev to handle API routes even when Vite is running
const excludeApiRoutes = (): Plugin => {
  return {
    name: 'exclude-api-routes',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // If request is for /api/*, skip Vite handling
        // Vercel dev will handle these routes
        if (req.url?.startsWith('/api/')) {
          // Don't handle this - let it pass through to Vercel
          return next();
        }
        next();
      });
    }
  };
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), excludeApiRoutes()],
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(packageJson.version),
    'import.meta.env.VITE_GIT_VERSION': JSON.stringify(gitVersion),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './')
    }
  },
  server: {
    port: 4010,
    host: true,
    // Proxy API requests to Vercel dev server (when running)
    // IMPORTANT: Run `vercel dev --listen 3000` in a separate terminal for API to work
    // Vercel dev will run Vite AND serve API routes - API routes should work at /api/*
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        // Timeout for connection attempts
        timeout: 10000,
        // Don't rewrite - preserve /api path
        rewrite: (path) => path,
        // Better error handling when Vercel dev server isn't running or returns HTML
        configure: (proxy, _options) => {
          // Intercept responses to check if they're HTML (Vite) instead of JSON (API)
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // Only check /api routes
            if (req.url?.startsWith('/api')) {
              const contentType = proxyRes.headers['content-type'] || '';
              // If response is HTML, it means Vite is intercepting the API route
              if (contentType.includes('text/html')) {
                // Replace HTML response with proper JSON error (200 OK to prevent browser console errors)
                res.writeHead(200, {
                  'Content-Type': 'application/json',
                  'Access-Control-Allow-Origin': '*'
                });
                res.end(JSON.stringify({
                  error: 'API server unavailable',
                  message: 'Vercel dev server is running Vite instead of serving API routes. API routes are not accessible.',
                  status: 'error',
                  checks: {
                    api: { status: 'error', message: 'API routes intercepted by Vite' }
                  }
                }));
                return;
              }
            }
          });
          
          proxy.on('error', (err, _req, res) => {
            // Return a proper JSON error response (200 OK to prevent browser console errors)
            if (res && !res.headersSent) {
              res.writeHead(200, { 
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
              });
              res.end(JSON.stringify({
                error: 'API server unavailable',
                message: 'Vercel dev server is not running. Please run "vercel dev --listen 3001" in a separate terminal.',
                status: 'error',
                checks: {
                  api: { status: 'error', message: 'Vercel dev server not running' }
                }
              }));
            }
          });
        }
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom']
          // Note: @neondatabase/serverless is server-side only (API routes)
          // and should NOT be bundled for the browser
        }
      }
    }
  }
});
