# Email Integration Testing - Quick Guide

## ✅ Backend is Running
The backend server is running on `http://localhost:3002` and ready for testing.

## 🧪 Running Email Tests

### Method 1: Extract from Browser (Recommended if already configured)

1. **Open the extract tool**: Open `extract-email-settings.html` in your browser
2. **Extract settings**: Click "Extract Settings" (auto-runs on load)
3. **Download config**: Click "Download Config File"
4. **Run test**: The script will automatically use the config file

```bash
node test-email-integrations.js
```

### Method 2: Manual Config File

1. **Copy the example**: `cp test-email-config.json.example test-email-config.json`
2. **Edit the file**: Fill in your credentials
3. **Run test**: `node test-email-integrations.js`

### Method 3: Environment Variables

```bash
# For AWS SES
export SES_ACCESS_KEY_ID="your-key"
export SES_SECRET_ACCESS_KEY="your-secret"
export SES_REGION="us-east-1"
export SES_FROM_EMAIL="your-email@domain.com"

# For Zoho Mail
export ZOHO_USERNAME="your-email@zoho.com"
export ZOHO_PASSWORD="your-password"
export ZOHO_FROM_EMAIL="your-email@zoho.com"

# Then run
node test-email-integrations.js
```

### Method 4: Test via UI

1. **Start frontend**: `npm run dev`
2. **Open**: `http://localhost:5173`
3. **Navigate**: Settings → Email
4. **Configure**: Fill in your email provider credentials
5. **Test**: Click "Test Email Configuration"

## 📧 What the Test Does

1. ✅ Validates your credentials
2. 📧 Sends a test email to your "From Email" address
3. 🆔 Includes a unique Test ID for tracking
4. ✅ Shows success/failure in console
5. 📬 You'll receive an email with the subject: "Woo Inventory - Email Integration Test"

## 🔍 Troubleshooting

### Backend Not Running
```bash
cd backend && npm start
```

### Check Backend Health
```bash
curl http://localhost:3002/health
```

### View Backend Logs
Check `/tmp/backend-server.log` for detailed email sending logs

## 🎯 Current Status

- ✅ Backend server: Running on port 3002
- ✅ Test script: Ready
- ⏳ Waiting for: Email credentials to run tests
