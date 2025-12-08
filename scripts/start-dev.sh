#!/bin/bash

# Start both Vite and Vercel dev servers for local development
# This script starts both servers in the background and shows their output

echo "🚀 Starting development servers..."
echo ""
echo "📦 Frontend (Vite): http://localhost:4010"
echo "🔌 Backend (Vercel): http://localhost:3000"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Stopping servers..."
    kill $VITE_PID $VERCEL_PID 2>/dev/null
    wait $VITE_PID $VERCEL_PID 2>/dev/null
    echo "✅ Servers stopped"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Start Vercel dev server in background
echo "🔌 Starting Vercel dev server (port 3000)..."
vercel dev --listen 3000 > /tmp/vercel-dev.log 2>&1 &
VERCEL_PID=$!

# Wait a bit for Vercel to start
sleep 3

# Check if Vercel started successfully
if ! kill -0 $VERCEL_PID 2>/dev/null; then
    echo "❌ Failed to start Vercel dev server"
    echo "Check /tmp/vercel-dev.log for errors"
    exit 1
fi

# Start Vite dev server in foreground (so we can see output)
echo "📦 Starting Vite dev server (port 4010)..."
echo ""
npm run dev

