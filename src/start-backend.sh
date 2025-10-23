#!/bin/bash

# Start Backend Only
# Use this if you already have frontend running

echo ""
echo "========================================"
echo "🚀 Starting Backend Server"
echo "========================================"
echo ""

# Change to backend directory
cd backend

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies (first time only)..."
    npm install
    echo ""
fi

# Start the server
echo "🚀 Starting server on port 3001..."
echo ""
echo "Keep this terminal open!"
echo "Backend must stay running for WooCommerce sync."
echo ""
echo "Press Ctrl+C to stop"
echo ""
npm start
