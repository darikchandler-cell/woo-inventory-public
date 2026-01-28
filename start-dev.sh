#!/bin/bash

# Start Development Servers Script
# This script helps you start both the Vercel API server and Vite frontend

set -e

echo "🚀 Starting Woo Inventory Development Servers..."
echo ""

# Check if vercel CLI is installed
if ! command -v vercel &> /dev/null; then
    echo "❌ Vercel CLI not found. Installing..."
    npm install -g vercel
fi

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "⚠️  .env.local not found!"
    echo ""
    echo "Attempting to pull env from Vercel (development env)..."
    if vercel env pull .env.local > /tmp/vercel-env-pull.log 2>&1; then
        echo "✅ Pulled .env.local from Vercel"
    else
        echo "⚠️  Failed to pull from Vercel. See /tmp/vercel-env-pull.log"
        echo "Creating .env.local template..."
        cat > .env.local << 'EOF'
# Neon PostgreSQL Database Connection
# Get this from: https://console.neon.tech -> Your Project -> Connection Details
DATABASE_URL=postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresername:password@host.neon.tech/dbname?sslmode=require
EOF
        echo ""
        echo "📝 Please edit .env.local and add your DATABASE_URL"
        echo "   To keep local + prod on the same DB, run:"
        echo "   vercel env pull .env.local"
        echo "   (ensure DATABASE_URL is set in Vercel for all environments)"
        exit 1
    fi
fi

# Check if DATABASE_URL is set
if ! grep -q "DATABASE_URL=postgresql://" .env.local 2>/dev/null; then
    echo "⚠️  DATABASE_URL not configured in .env.local"
    echo "   Please add your Neon database connection string"
    echo "   See LOCALHOST_FIX.md for details"
    exit 1
fi

if ! grep -q "SETTINGS_ENCRYPTION_KEY=" .env.local 2>/dev/null; then
    echo "⚠️  SETTINGS_ENCRYPTION_KEY not configured in .env.local"
    echo "   Required to securely store WooCommerce + email credentials"
    echo "   Generate one with: openssl rand -base64 32"
    echo "   If local + prod use the same DB, use the same key in both."
    exit 1
fi

echo "✅ .env.local found with DATABASE_URL"
echo "   (To keep local + prod on the same DB, ensure Vercel dev env matches prod.)"
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Shutting down servers..."
    kill $VERCEL_PID $VITE_PID 2>/dev/null || true
    exit
}

trap cleanup SIGINT SIGTERM

# Start Vercel dev server in background
echo "📡 Starting Vercel API server (port 3000)..."
vercel dev --listen 3000 > /tmp/vercel-dev.log 2>&1 &
VERCEL_PID=$!

# Wait for Vercel to start
echo "⏳ Waiting for API server to start..."
sleep 3

# Check if Vercel started successfully
if ! kill -0 $VERCEL_PID 2>/dev/null; then
    echo "❌ Failed to start Vercel dev server"
    echo "   Check /tmp/vercel-dev.log for errors"
    exit 1
fi

# Test if API is responding
if curl -s http://localhost:3000/api/health > /dev/null 2>&1; then
    echo "✅ API server is running on http://localhost:3000"
else
    echo "⚠️  API server started but health check failed"
    echo "   This might be normal if DATABASE_URL is not set correctly"
fi

echo ""
echo "🌐 Starting Vite frontend server (port 5173)..."
npm run dev > /tmp/vite-dev.log 2>&1 &
VITE_PID=$!

# Wait for Vite to start
sleep 2

echo ""
echo "✅ Development servers are running!"
echo ""
echo "📱 Frontend: http://localhost:5173"
echo "🔌 API:      http://localhost:3000"
echo ""
echo "📋 Logs:"
echo "   Vercel: /tmp/vercel-dev.log"
echo "   Vite:   /tmp/vite-dev.log"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

# Wait for user interrupt
wait

