#!/usr/bin/env node

/**
 * Start both Vite and Vercel dev servers for local development
 * This script manages both servers and provides a unified output
 */

import { spawn } from 'child_process';

console.log('🚀 Starting development servers...\n');
console.log('📦 Frontend (Vite): http://localhost:4010');
console.log('🔌 Backend (Vercel): http://localhost:3001');
console.log('\nPress Ctrl+C to stop both servers\n');

let viteProcess = null;
let vercelProcess = null;

// Cleanup function
function cleanup() {
  console.log('\n🛑 Stopping servers...');
  
  if (viteProcess) {
    viteProcess.kill('SIGTERM');
  }
  
  if (vercelProcess) {
    vercelProcess.kill('SIGTERM');
  }
  
  // Wait a bit for graceful shutdown
  setTimeout(() => {
    if (viteProcess) viteProcess.kill('SIGKILL');
    if (vercelProcess) vercelProcess.kill('SIGKILL');
    console.log('✅ Servers stopped');
    process.exit(0);
  }, 2000);
}

// Handle process termination
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);

// Start Vercel dev server
console.log('🔌 Starting Vercel dev server (port 3001)...');
vercelProcess = spawn('vercel', ['dev', '--listen', '3001', '--local-config', 'vercel.dev.json'], {
  stdio: 'pipe',
  shell: true,
  cwd: process.cwd()
});

vercelProcess.stdout.on('data', (data) => {
  const output = data.toString();
  // Only show important Vercel messages
  if (output.includes('Ready') || output.includes('error') || output.includes('Error')) {
    process.stdout.write(`[Vercel] ${output}`);
  }
});

vercelProcess.stderr.on('data', (data) => {
  process.stderr.write(`[Vercel] ${data}`);
});

vercelProcess.on('error', (error) => {
  console.error('❌ Failed to start Vercel dev server:', error.message);
  console.error('Make sure Vercel CLI is installed: npm install -g vercel');
  process.exit(1);
});

// Wait for Vercel to start before starting Vite
setTimeout(() => {
  console.log('📦 Starting Vite dev server (port 4010)...\n');
  
  viteProcess = spawn('npm', ['run', 'dev'], {
    stdio: 'inherit',
    shell: true,
    cwd: process.cwd()
  });
  
  viteProcess.on('error', (error) => {
    console.error('❌ Failed to start Vite dev server:', error.message);
    cleanup();
  });
  
  viteProcess.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`\n❌ Vite dev server exited with code ${code}`);
    }
    cleanup();
  });
}, 3000);

// Check if Vercel process is still alive
vercelProcess.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`\n❌ Vercel dev server exited with code ${code}`);
    cleanup();
  }
});

