import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { readFileSync } from 'fs';
import { execSync } from 'child_process';

// Read package.json to get version
const packageJson = JSON.parse(readFileSync('./package.json', 'utf-8'));

// Get git version (commit hash or tag)
let gitVersion = 'unknown';
try {
  // Try to get git describe (tag + commits) or short commit hash
  gitVersion = execSync('git describe --tags --always 2>/dev/null || git rev-parse --short HEAD 2>/dev/null', { 
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'ignore']
  }).trim();
} catch {
  // Fallback to package.json version if git is not available
  gitVersion = packageJson.version;
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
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
    // IMPORTANT: Run `vercel dev` in a separate terminal on port 3000 for API to work
    // Without vercel dev, API calls will fail and app will fall back to localStorage
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        // Timeout for connection attempts
        timeout: 5000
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
          'react-vendor': ['react', 'react-dom'],
          'database': ['@neondatabase/serverless']
        }
      }
    }
  }
});
