# 🔧 Troubleshooting Guide - Woo Inventory

## WooCommerce Connection Issues

### Problem: "WooCommerce not configured" error

**Solution:**
1. Go to **Settings** → **WooCommerce** tab
2. Fill in all three required fields:
   - Store URL (e.g., `https://yourstore.com`)
   - Consumer Key
   - Consumer Secret
3. Click **Save Settings**
4. Click **Test Connection** to verify

**How to get WooCommerce API credentials:**
1. Log into your WordPress admin
2. Go to WooCommerce → Settings → Advanced → REST API
3. Click "Add key"
4. Set permissions to "Read/Write"
5. Copy the Consumer Key and Consumer Secret

---

### Problem: "Cannot connect to proxy server"

**Cause:** The backend proxy server is not running.

**Solution:**
```bash
# Terminal 1 - Start backend
cd backend
npm install
npm start

# Should see: "✅ Server running on: http://localhost:3001"
```

**Verify it's running:**
1. Open http://localhost:3001/health in your browser
2. Should see: `{"status":"ok","message":"WooCommerce Proxy Server is running"}`

**Alternative:** Use the diagnostic tool in Settings → WooCommerce → "Check Backend Status"

---

### Problem: "CORS error" or "Failed to fetch"

**Cause:** Trying to connect to WooCommerce without the backend proxy.

**Why this happens:**
- Browsers block direct API calls to external domains (CORS security)
- WooCommerce API requires a backend server to bypass CORS

**Solution:**
1. ✅ Make sure backend is running: `cd backend && npm start`
2. ✅ Backend should be on http://localhost:3001
3. ✅ Test with: http://localhost:3001/health
4. ✅ Check Settings → WooCommerce → "Check Backend Status"

---

### Problem: "Authentication failed" (401 error)

**Cause:** Invalid WooCommerce credentials.

**Solution:**
1. Double-check your Consumer Key and Consumer Secret
2. Make sure there are no extra spaces
3. Verify the API key has "Read/Write" permissions
4. Try regenerating the API key in WooCommerce

---

### Problem: "Store URL not found" (404 error)

**Cause:** Incorrect store URL.

**Solution:**
1. Make sure URL includes `https://` or `http://`
2. Don't include `/wp-admin` or `/wp-json` in the URL
3. ✅ Correct: `https://yourstore.com`
4. ❌ Wrong: `yourstore.com` (missing protocol)
5. ❌ Wrong: `https://yourstore.com/wp-admin` (too specific)

---

## Data Persistence Issues

### Problem: "Products disappeared after refresh"

**This is now FIXED!** All data persists automatically.

If you still see this:
1. Check browser localStorage is enabled
2. Open browser console (F12) → Application tab → Local Storage
3. Look for keys starting with `inventory_`
4. Try a different browser
5. Export to CSV as backup

---

### Problem: "Settings not saving"

**Solution:**
1. Check browser console for errors (F12)
2. Verify localStorage is not full (10MB limit)
3. Clear old data: Settings → Data Management
4. Try exporting data to CSV first

---

## Email Issues

### Problem: "Email not sending"

**For AWS SES:**
1. ✅ Email addresses must be verified in AWS SES
2. ✅ Check AWS credentials are correct
3. ✅ Verify SES region is correct (default: us-east-1)
4. ✅ Check AWS account is not in sandbox mode
5. ✅ Test with Settings → Email → "Test Email"

**For Zoho Mail:**
1. ✅ Enable SMTP in Zoho Mail settings
2. ✅ Use app-specific password (not main password)
3. ✅ Verify SMTP settings: smtp.zoho.com, port 587
4. ✅ Test with Settings → Email → "Test Email"

---

## Backend Proxy Issues

### Problem: Backend won't start

**Error: "Port 3001 already in use"**
```bash
# Find and kill the process using port 3001
# Mac/Linux:
lsof -ti:3001 | xargs kill -9

# Windows:
netstat -ano | findstr :3001
taskkill /PID <PID> /F
```

**Error: "npm: command not found"**
```bash
# Install Node.js from https://nodejs.org/
# Then retry:
cd backend
npm install
npm start
```

**Error: "Cannot find module 'express'"**
```bash
cd backend
rm -rf node_modules package-lock.json
npm install
npm start
```

---

## Frontend Issues

### Problem: Frontend won't start

**Error: "Port 5173 already in use"**
- Another dev server is running
- Close other terminals or use a different port

**Error: "Module not found"**
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
npm run dev
```

---

## Sync Issues

### Problem: "Sync products" does nothing

**Checklist:**
1. ✅ Backend proxy is running (http://localhost:3001/health)
2. ✅ WooCommerce credentials are saved in Settings
3. ✅ Test connection first (Settings → WooCommerce → Test Connection)
4. ✅ Check browser console for errors (F12)
5. ✅ Make sure products in WooCommerce have SKUs

---

### Problem: "Sales sync failed"

**Checklist:**
1. ✅ Backend proxy is running
2. ✅ WooCommerce configured
3. ✅ Your store has completed orders
4. ✅ Orders have line items with SKUs
5. ✅ Check date range (syncs last 60 days by default)

---

## Performance Issues

### Problem: App is slow

**Solutions:**
1. Export old data to CSV and delete from app
2. Clear inventory adjustment history (Settings → Data Management)
3. Reduce WooCommerce sync frequency
4. Use vendor filters to reduce displayed items
5. Archive old purchase orders

---

### Problem: LocalStorage full

**Error:** "Storage quota exceeded"

**Solution:**
```javascript
// Check storage usage
// Open browser console (F12) and run:
const used = JSON.stringify(localStorage).length;
console.log('Using:', (used / 1024 / 1024).toFixed(2), 'MB');

// Export important data to CSV first!
// Then clear in Settings → Data Management
```

---

## Browser Compatibility

### Supported Browsers
- ✅ Chrome 90+ (recommended)
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Edge 90+

### Known Issues
- ❌ Internet Explorer (not supported)
- ⚠️ Private/Incognito mode (localStorage may not persist)

---

## Still Having Issues?

### Diagnostic Checklist

Run through this checklist:

1. **Backend Status**
   - [ ] Backend is running (`cd backend && npm start`)
   - [ ] Health check works (http://localhost:3001/health)
   - [ ] Settings → WooCommerce → "Check Backend Status" shows ✅

2. **WooCommerce Config**
   - [ ] Store URL is correct with https://
   - [ ] Consumer Key is correct
   - [ ] Consumer Secret is correct
   - [ ] Test Connection shows success

3. **Browser**
   - [ ] Using supported browser (Chrome/Firefox/Safari/Edge)
   - [ ] JavaScript enabled
   - [ ] localStorage enabled (not private mode)
   - [ ] No console errors (F12)

4. **Network**
   - [ ] Can access your WooCommerce store in browser
   - [ ] No firewall blocking localhost:3001
   - [ ] Internet connection working

---

## Getting Help

1. Check browser console for errors (F12 → Console tab)
2. Check backend logs (Terminal running `npm start`)
3. Try the diagnostic tool: Settings → WooCommerce → "Check Backend Status"
4. Export your data to CSV before troubleshooting
5. Review [PRODUCTION_GUIDE.md](/PRODUCTION_GUIDE.md) for setup details

---

## Quick Fixes Summary

| Problem | Quick Fix |
|---------|-----------|
| WooCommerce sync fails | Start backend: `cd backend && npm start` |
| Cannot connect to proxy | Check http://localhost:3001/health |
| Data not saving | Check localStorage in browser |
| Email not sending | Verify email addresses in AWS SES |
| Products have no SKU | Add SKUs in WooCommerce |
| Port already in use | Kill process or use different port |
| Settings not saving | Check browser console for errors |

---

**Last Updated:** October 2025  
**Version:** 1.0.0
