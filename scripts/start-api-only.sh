#!/bin/bash
# Start Vercel dev server in API-only mode
# This script ensures API routes are served without running Vite

cd "$(dirname "$0")/.."

echo "🚀 Starting Vercel API server (port 3000)..."

# Use Vercel dev with explicit API-only configuration
vercel dev --listen 3000 --yes

