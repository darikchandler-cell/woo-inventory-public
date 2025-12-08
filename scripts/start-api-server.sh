#!/bin/bash

# Start API-only server using Vercel dev
# This script ensures API routes are accessible

set -e

echo "🚀 Starting Vercel API Server..."

# Kill any existing Vercel dev processes
pkill -f "vercel dev" 2>/dev/null || true
sleep 1

# Change to project directory
cd "$(dirname "$0")/.."

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "❌ .env.local not found!"
    exit 1
fi

# Start Vercel dev on port 3000
# Note: Vercel will run Vite, but API routes at /api/* should still work
echo "📡 Starting Vercel dev on port 3000..."
echo "   API routes will be available at: http://localhost:3000/api/*"
echo "   Frontend (Vite) will also run on: http://localhost:3000"
echo ""
echo "   For frontend development, use: npm run dev (port 4010)"
echo "   Vite on 4010 will proxy /api/* to port 3000"
echo ""

vercel dev --listen 3000 --yes

