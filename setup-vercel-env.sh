#!/bin/bash
# Setup DATABASE_URL in Vercel
# Note: This requires interactive confirmation

CONNECTION_STRING="postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requiresolitary-wildflower-afhszhla-pooler.c-2.us-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

echo "Setting up DATABASE_URL in Vercel..."
echo ""
echo "For Production:"
echo "$CONNECTION_STRING" | vercel env add DATABASE_URL production

echo ""
echo "For Preview:"
echo "$CONNECTION_STRING" | vercel env add DATABASE_URL preview

echo ""
echo "For Development:"
echo "$CONNECTION_STRING" | vercel env add DATABASE_URL development

echo ""
echo "✅ Environment variables set. Redeploy with: vercel --prod"
