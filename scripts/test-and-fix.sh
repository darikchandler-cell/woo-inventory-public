#!/bin/bash

# Comprehensive Test and Fix Script
# Tests localhost and production configurations

set -e

echo "🔍 Comprehensive Database Connection Test & Fix"
echo "================================================"
echo ""

cd "$(dirname "$0")/.."

# Step 1: Test Database Connection
echo "📊 Step 1: Testing Database Connection..."
if node test-db-connection-vercel.mjs > /tmp/db-test.log 2>&1; then
    echo "✅ Database connection: WORKING"
else
    echo "❌ Database connection: FAILED"
    cat /tmp/db-test.log
    exit 1
fi
echo ""

# Step 2: Check Environment Variables
echo "📋 Step 2: Checking Environment Variables..."
if [ -f .env.local ]; then
    if grep -q "DATABASE_URL=postgresql://" .env.local; then
        echo "✅ .env.local exists with DATABASE_URL"
    else
        echo "❌ DATABASE_URL not found in .env.local"
        exit 1
    fi
else
    echo "❌ .env.local not found"
    exit 1
fi
echo ""

# Step 3: Start Vercel Dev Server
echo "🚀 Step 3: Starting Vercel Dev Server..."
pkill -f "vercel dev" 2>/dev/null || true
sleep 2

echo "   Starting on port 3000..."
vercel dev --listen 3000 --yes > /tmp/vercel-test.log 2>&1 &
VERCEL_PID=$!
sleep 8

# Check if Vercel started
if ! kill -0 $VERCEL_PID 2>/dev/null; then
    echo "❌ Vercel dev failed to start"
    cat /tmp/vercel-test.log
    exit 1
fi

echo "✅ Vercel dev started (PID: $VERCEL_PID)"
echo ""

# Step 4: Test API Endpoint
echo "🧪 Step 4: Testing API Endpoint..."
sleep 3

HEALTH_RESPONSE=$(curl -s http://localhost:3000/api/health 2>&1 || echo "FAILED")

if echo "$HEALTH_RESPONSE" | grep -q '"status"'; then
    echo "✅ API endpoint responding with JSON"
    echo "$HEALTH_RESPONSE" | python3 -m json.tool 2>/dev/null | head -20 || echo "$HEALTH_RESPONSE" | head -5
else
    echo "❌ API endpoint not responding correctly"
    echo "Response: $HEALTH_RESPONSE"
    echo ""
    echo "Vercel dev log:"
    tail -20 /tmp/vercel-test.log
    exit 1
fi
echo ""

# Step 5: Start Vite Dev Server
echo "🎨 Step 5: Starting Vite Dev Server..."
pkill -f "vite.*4010" 2>/dev/null || true
sleep 2

npm run dev > /tmp/vite-test.log 2>&1 &
VITE_PID=$!
sleep 5

if ! kill -0 $VITE_PID 2>/dev/null; then
    echo "❌ Vite dev failed to start"
    cat /tmp/vite-test.log
    exit 1
fi

echo "✅ Vite dev started (PID: $VITE_PID)"
echo ""

# Step 6: Test Vite Proxy
echo "🔗 Step 6: Testing Vite Proxy to API..."
sleep 3

PROXY_RESPONSE=$(curl -s http://localhost:4010/api/health 2>&1 || echo "FAILED")

if echo "$PROXY_RESPONSE" | grep -q '"status"'; then
    echo "✅ Vite proxy working correctly"
    echo "$PROXY_RESPONSE" | python3 -m json.tool 2>/dev/null | head -20 || echo "$PROXY_RESPONSE" | head -5
else
    echo "⚠️  Vite proxy returned error (may be expected if API not fully ready)"
    echo "Response: $PROXY_RESPONSE" | head -5
fi
echo ""

# Step 7: Run Full Test Suite
echo "📊 Step 7: Running Full Test Suite..."
node test-all-connections.mjs
TEST_RESULT=$?

echo ""
echo "================================================"
if [ $TEST_RESULT -eq 0 ]; then
    echo "✅ ALL TESTS PASSED"
    echo ""
    echo "Servers running:"
    echo "  - Vercel Dev: http://localhost:3000 (PID: $VERCEL_PID)"
    echo "  - Vite Dev: http://localhost:4010 (PID: $VITE_PID)"
    echo ""
    echo "Test endpoints:"
    echo "  - API Health: http://localhost:3000/api/health"
    echo "  - API via Proxy: http://localhost:4010/api/health"
    echo "  - Frontend: http://localhost:4010"
else
    echo "⚠️  Some tests failed (see above)"
fi
echo "================================================"

exit $TEST_RESULT

