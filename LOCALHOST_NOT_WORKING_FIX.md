# Localhost Not Working - Troubleshooting Guide

## ✅ Current Status
- **Port 4010**: ✅ LISTENING (Frontend)
- **Port 3001**: ✅ LISTENING (API)
- **HTML Response**: ✅ 200 OK
- **JavaScript Files**: ✅ Accessible

## 🔍 Quick Fixes

### 1. Hard Refresh Browser
**Most Common Fix:**
- **Mac**: `Cmd + Shift + R`
- **Windows/Linux**: `Ctrl + Shift + R`
- Or: `Cmd/Ctrl + F5`

### 2. Clear Browser Cache
1. Open Developer Tools (F12)
2. Right-click the refresh button
3. Select "Empty Cache and Hard Reload"

### 3. Try Different URL
```
http://localhost:4010
http://127.0.0.1:4010
http://0.0.0.0:4010
```

### 4. Try Incognito/Private Window
- **Chrome**: `Cmd/Ctrl + Shift + N`
- **Firefox**: `Cmd/Ctrl + Shift + P`
- **Safari**: `Cmd + Shift + N`

### 5. Check Browser Console
1. Open Developer Tools (F12)
2. Go to Console tab
3. Look for JavaScript errors
4. Share any red error messages

## 🔧 Server Restart

If the above doesn't work, restart the servers:

```bash
# Stop all servers
pkill -f "vite"
pkill -f "vercel dev"

# Wait a moment
sleep 2

# Start both servers
npm run dev:all
```

Or start separately:
```bash
# Terminal 1
npm run dev:vercel

# Terminal 2 (new terminal)
npm run dev
```

## 🐛 Common Issues

### Issue 1: Blank White Screen
**Cause**: JavaScript error preventing React from rendering

**Fix**:
1. Open browser console (F12)
2. Check for red errors
3. Look for import/module errors
4. Try hard refresh

### Issue 2: "Cannot GET /" or 404
**Cause**: Server not running or wrong port

**Fix**:
```bash
# Check if servers are running
lsof -ti:4010
lsof -ti:3001

# If not running, start them
npm run dev:all
```

### Issue 3: Network Error / Connection Refused
**Cause**: Firewall or port conflict

**Fix**:
```bash
# Check what's using the ports
lsof -i :4010
lsof -i :3001

# Kill conflicting processes if needed
kill -9 $(lsof -ti:4010)
kill -9 $(lsof -ti:3001)

# Restart servers
npm run dev:all
```

### Issue 4: Page Loads But Shows Errors
**Cause**: JavaScript runtime errors

**Fix**:
1. Open browser console (F12)
2. Check Console tab for errors
3. Check Network tab for failed requests
4. Share error messages for debugging

## 🧪 Diagnostic Commands

Run these to check server status:

```bash
# Check if servers are running
curl -I http://localhost:4010
curl -I http://localhost:3001/api/health

# Check ports
lsof -i :4010
lsof -i :3001

# Check processes
ps aux | grep -E "(vite|vercel)" | grep -v grep
```

## 📋 What to Check

1. ✅ **Servers Running**: Both ports 4010 and 3001 should be listening
2. ✅ **Browser Console**: Check for JavaScript errors
3. ✅ **Network Tab**: Check if files are loading (200 status)
4. ✅ **Cache**: Try incognito mode or clear cache
5. ✅ **URL**: Make sure you're using `http://localhost:4010` (not https)

## 🆘 Still Not Working?

If none of the above works, please provide:
1. **Browser**: Which browser and version?
2. **Error Messages**: Screenshot or copy/paste from console
3. **Network Tab**: Any failed requests?
4. **What You See**: Blank screen? Error page? Something else?

## 🎯 Expected Behavior

When working correctly:
- ✅ Page loads with login form
- ✅ "WOO INVENTORY" logo visible
- ✅ Email/password input fields
- ✅ "Sign In" button
- ✅ Dark glassmorphic theme

If you see this, it's working! If not, follow the troubleshooting steps above.

