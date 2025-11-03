#!/bin/bash
# Production Environment Test Script
# Tests all critical endpoints and functionality

PROD_URL="https://inv.backyardlandscapesupply.com"
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "🧪 Testing Production Environment: $PROD_URL"
echo "=========================================="
echo ""

# Test 1: Health Endpoint
echo "1️⃣ Testing Health Endpoint..."
HEALTH_RESPONSE=$(curl -s -w "\n%{http_code}" "$PROD_URL/api/health" 2>&1)
HEALTH_BODY=$(echo "$HEALTH_RESPONSE" | head -n -1)
HEALTH_STATUS=$(echo "$HEALTH_RESPONSE" | tail -n 1)

if [ "$HEALTH_STATUS" = "200" ]; then
    echo -e "${GREEN}✅ Health endpoint: OK (HTTP $HEALTH_STATUS)${NC}"
    echo "   Response: $HEALTH_BODY"
else
    echo -e "${RED}❌ Health endpoint: FAILED (HTTP $HEALTH_STATUS)${NC}"
fi
echo ""

# Test 2: Email API - OPTIONS Preflight
echo "2️⃣ Testing Email API Preflight (OPTIONS)..."
EMAIL_OPTIONS=$(curl -s -X OPTIONS "$PROD_URL/api/send-email" \
    -H "Origin: $PROD_URL" \
    -H "Access-Control-Request-Method: POST" \
    -H "Access-Control-Request-Headers: Content-Type" \
    -w "\n%{http_code}" 2>&1)
EMAIL_OPTIONS_STATUS=$(echo "$EMAIL_OPTIONS" | tail -n 1)

if [ "$EMAIL_OPTIONS_STATUS" = "200" ] || [ "$EMAIL_OPTIONS_STATUS" = "204" ]; then
    echo -e "${GREEN}✅ Email API preflight: OK (HTTP $EMAIL_OPTIONS_STATUS)${NC}"
else
    echo -e "${RED}❌ Email API preflight: FAILED (HTTP $EMAIL_OPTIONS_STATUS)${NC}"
fi
echo ""

# Test 3: Email API - POST (without credentials, should fail gracefully)
echo "3️⃣ Testing Email API POST (should validate and fail gracefully)..."
EMAIL_POST_RESPONSE=$(curl -s -X POST "$PROD_URL/api/send-email" \
    -H "Origin: $PROD_URL" \
    -H "Content-Type: application/json" \
    -d '{"config":{"provider":"ses"},"emailData":{}}' \
    -w "\n%{http_code}" 2>&1)
EMAIL_POST_BODY=$(echo "$EMAIL_POST_RESPONSE" | head -n -1)
EMAIL_POST_STATUS=$(echo "$EMAIL_POST_RESPONSE" | tail -n 1)

if [ "$EMAIL_POST_STATUS" = "400" ]; then
    echo -e "${GREEN}✅ Email API POST: Validates correctly (HTTP $EMAIL_POST_STATUS)${NC}"
    echo "   Response indicates missing parameters (expected)"
elif [ "$EMAIL_POST_STATUS" = "405" ]; then
    echo -e "${RED}❌ Email API POST: Method not allowed (HTTP $EMAIL_POST_STATUS)${NC}"
    echo "   This indicates a routing problem!"
else
    echo -e "${YELLOW}⚠️  Email API POST: Unexpected status (HTTP $EMAIL_POST_STATUS)${NC}"
    echo "   Response: $EMAIL_POST_BODY"
fi
echo ""

# Test 4: Data API - OPTIONS
echo "4️⃣ Testing Data API Preflight (OPTIONS)..."
DATA_OPTIONS=$(curl -s -X OPTIONS "$PROD_URL/api/data?type=products" \
    -H "Origin: $PROD_URL" \
    -H "Access-Control-Request-Method: GET" \
    -H "Access-Control-Request-Headers: Content-Type, X-User-Email" \
    -w "\n%{http_code}" 2>&1)
DATA_OPTIONS_STATUS=$(echo "$DATA_OPTIONS" | tail -n 1)

if [ "$DATA_OPTIONS_STATUS" = "200" ] || [ "$DATA_OPTIONS_STATUS" = "204" ]; then
    echo -e "${GREEN}✅ Data API preflight: OK (HTTP $DATA_OPTIONS_STATUS)${NC}"
else
    echo -e "${RED}❌ Data API preflight: FAILED (HTTP $DATA_OPTIONS_STATUS)${NC}"
fi
echo ""

# Test 5: WooCommerce Proxy - OPTIONS
echo "5️⃣ Testing WooCommerce Proxy Preflight (OPTIONS)..."
WOO_OPTIONS=$(curl -s -X OPTIONS "$PROD_URL/api/woocommerce-proxy" \
    -H "Origin: $PROD_URL" \
    -H "Access-Control-Request-Method: POST" \
    -H "Access-Control-Request-Headers: Content-Type" \
    -w "\n%{http_code}" 2>&1)
WOO_OPTIONS_STATUS=$(echo "$WOO_OPTIONS" | tail -n 1)

if [ "$WOO_OPTIONS_STATUS" = "200" ] || [ "$WOO_OPTIONS_STATUS" = "204" ]; then
    echo -e "${GREEN}✅ WooCommerce Proxy preflight: OK (HTTP $WOO_OPTIONS_STATUS)${NC}"
else
    echo -e "${RED}❌ WooCommerce Proxy preflight: FAILED (HTTP $WOO_OPTIONS_STATUS)${NC}"
fi
echo ""

# Test 6: Frontend Load
echo "6️⃣ Testing Frontend Load..."
FRONTEND_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "$PROD_URL" 2>&1)

if [ "$FRONTEND_RESPONSE" = "200" ]; then
    echo -e "${GREEN}✅ Frontend: Loading successfully (HTTP $FRONTEND_RESPONSE)${NC}"
else
    echo -e "${RED}❌ Frontend: FAILED (HTTP $FRONTEND_RESPONSE)${NC}"
fi
echo ""

# Test 7: Check for localhost references in HTML
echo "7️⃣ Checking for localhost references in production HTML..."
FRONTEND_HTML=$(curl -s "$PROD_URL" 2>&1)
LOCALHOST_COUNT=$(echo "$FRONTEND_HTML" | grep -o "localhost" | wc -l | tr -d ' ')

if [ "$LOCALHOST_COUNT" = "0" ]; then
    echo -e "${GREEN}✅ No localhost references found in production HTML${NC}"
else
    echo -e "${YELLOW}⚠️  Found $LOCALHOST_COUNT localhost reference(s) in HTML${NC}"
    echo "$FRONTEND_HTML" | grep -n "localhost" | head -5
fi
echo ""

echo "=========================================="
echo "✅ Production test complete!"
echo ""
echo "Summary:"
echo "- Health: $(if [ "$HEALTH_STATUS" = "200" ]; then echo '✅'; else echo '❌'; fi)"
echo "- Email OPTIONS: $(if [ "$EMAIL_OPTIONS_STATUS" = "200" ] || [ "$EMAIL_OPTIONS_STATUS" = "204" ]; then echo '✅'; else echo '❌'; fi)"
echo "- Email POST: $(if [ "$EMAIL_POST_STATUS" = "400" ]; then echo '✅'; elif [ "$EMAIL_POST_STATUS" = "405" ]; then echo '❌'; else echo '⚠️'; fi)"
echo "- Data OPTIONS: $(if [ "$DATA_OPTIONS_STATUS" = "200" ] || [ "$DATA_OPTIONS_STATUS" = "204" ]; then echo '✅'; else echo '❌'; fi)"
echo "- WooCommerce OPTIONS: $(if [ "$WOO_OPTIONS_STATUS" = "200" ] || [ "$WOO_OPTIONS_STATUS" = "204" ]; then echo '✅'; else echo '❌'; fi)"
echo "- Frontend: $(if [ "$FRONTEND_RESPONSE" = "200" ]; then echo '✅'; else echo '❌'; fi)"
echo "- No localhost refs: $(if [ "$LOCALHOST_COUNT" = "0" ]; then echo '✅'; else echo '⚠️'; fi)"

