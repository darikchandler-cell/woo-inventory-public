#!/bin/bash
# GitHub Authentication Setup Script
# This script helps configure automatic GitHub pushing

echo "🔐 GitHub Authentication Setup"
echo "=============================="
echo ""

# Check if GitHub CLI is installed
if command -v gh &> /dev/null; then
    echo "✅ GitHub CLI found!"
    echo ""
    echo "Option 1: Use GitHub CLI (Recommended)"
    echo "  Run: gh auth login"
    echo "  Follow the prompts to authenticate"
    echo ""
    echo "After authenticating with 'gh auth login', run:"
    echo "  git config --global credential.helper '!gh auth git-credential'"
    echo ""
fi

echo "Option 2: Personal Access Token"
echo "================================"
echo ""
echo "1. Create a Personal Access Token:"
echo "   https://github.com/settings/tokens/new"
echo "   - Name: 'woo-inventory-auto-push'"
echo "   - Expiration: Choose your preference"
echo "   - Scopes: Check 'repo' (full control)"
echo "   - Click 'Generate token'"
echo ""
echo "2. Copy the token (starts with 'ghp_...')"
echo ""
echo "3. Run this command (replace YOUR_TOKEN with your actual token):"
echo "   git config --global credential.helper 'osxkeychain'"
echo "   echo 'https://darikchandler-cell:YOUR_TOKEN@github.com' | git credential approve"
echo ""
echo "OR run this script with your token as an argument:"
echo "   ./setup-github-auth.sh YOUR_TOKEN"
echo ""

# If token provided as argument, set it up
if [ -n "$1" ]; then
    TOKEN="$1"
    echo "🔧 Setting up authentication with provided token..."
    
    # Configure credential helper
    git config --global credential.helper osxkeychain
    
    # Store credentials
    echo "https://darikchandler-cell:${TOKEN}@github.com" | git credential approve
    
    echo ""
    echo "✅ Authentication configured!"
    echo ""
    echo "Testing connection..."
    git ls-remote origin > /dev/null 2>&1
    
    if [ $? -eq 0 ]; then
        echo "✅ Connection successful!"
        echo ""
        echo "You can now push with: git push origin main"
    else
        echo "⚠️  Connection test failed. Please verify your token."
    fi
fi

echo ""
echo "Option 3: SSH Key (Advanced)"
echo "============================"
echo ""
echo "If you prefer SSH authentication:"
echo "  1. Generate SSH key: ssh-keygen -t ed25519 -C 'darikchandler@gmail.com'"
echo "  2. Add to GitHub: https://github.com/settings/ssh/new"
echo "  3. Change remote: git remote set-url origin git@github.com:darikchandler-cell/Woo-Inventory.git"
echo ""

