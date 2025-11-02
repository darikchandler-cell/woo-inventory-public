# Testing Guide - WooCommerce Inventory Sync & Email Functionality

## ✅ What Was Fixed

### 1. **WooCommerce Order Sync Updates Inventory** ✅
- **Fixed:** When WooCommerce orders are synced, inventory is now automatically reduced
- **Location:** `components/DataContext.tsx` - `syncSalesFromWooCommerce` function
- **How it works:**
  - When orders are fetched from WooCommerce, the system matches products by SKU
  - For each order item, it reduces inventory in the first warehouse
  - Creates inventory adjustment logs for audit trail
  - Handles linked products and bundle products correctly

### 2. **Purchase Order Email Sending** ✅
- **Fixed:** Replaced simulation with real API calls
- **Location:** `components/PurchaseOrders.tsx` - `sendEmail` function
- **How it works:**
  - Uses settings from `DataContext` to get email configuration
  - Calls backend API (`/api/send-email`) or Vercel API endpoint
  - Generates beautiful HTML email with PO details
  - Supports both AWS SES and Zoho Mail providers

### 3. **Zoho Email Implementation** ✅
- **Fixed:** Implemented real SMTP sending with nodemailer
- **Location:** `backend/server.js` and `api/send-email.ts`
- **How it works:**
  - Uses nodemailer library for SMTP connection
  - Properly configured for Zoho SMTP (smtp.zoho.com, port 587)
  - Handles authentication errors gracefully

### 4. **PO Receipt Updates Inventory** ✅
- **Verified:** Already working correctly
- **Location:** `components/DataContext.tsx` - `receivePurchaseOrder` function
- **How it works:**
  - When PO is marked as "Delivered", inventory increases
  - Handles simple, linked, and bundle products
  - Creates adjustment logs
  - Updates vendor statistics

---

## 🧪 Testing Steps

### Prerequisites
1. **Start the servers:**
   ```bash
   ./start-all.sh
   ```
   - Backend: http://localhost:3002
   - Frontend: http://localhost:5173

2. **Login:**
   - Email: `admin@wooinventory.com`
   - Password: `Demo123!`

---

### Test 1: WooCommerce Order Sync Updates Inventory

**Steps:**
1. Go to **Dashboard** or **Products** page
2. Note current inventory levels for some products
3. Go to **Settings** → **WooCommerce** tab
4. Enter your WooCommerce credentials:
   - Store URL
   - Consumer Key
   - Consumer Secret
5. Click **"Test Connection"** to verify
6. Go to **Dashboard** or **Reports** → **Sales** tab
7. Click **"Sync Sales from WooCommerce"**
8. Select a date range (or use "Full Backfill" for all orders)
9. Click **"Sync"**

**Expected Result:**
- ✅ Orders are fetched from WooCommerce
- ✅ Inventory levels **DECREASE** for products that were sold
- ✅ Inventory adjustments appear in **Reports** → **Inventory Adjustments**
- ✅ Adjustment reason shows: "WooCommerce Order #XXX - Sale"
- ✅ Console shows: "📦 Reducing inventory for X order items..."

**Verify:**
- Check Products page - inventory should be lower
- Check Reports → Inventory Adjustments - new entries should appear
- Check browser console for detailed logs

---

### Test 2: Purchase Order Email Sending

**Before Testing:**
1. Configure email in **Settings** → **Email Configuration**
2. Choose provider (AWS SES or Zoho Mail)
3. Enter credentials:
   - **For AWS SES:**
     - From Email
     - From Name
     - Region (e.g., us-east-1)
     - Access Key ID
     - Secret Access Key
   - **For Zoho Mail:**
     - From Email
     - From Name
     - SMTP Host: `smtp.zoho.com`
     - SMTP Port: `587`
     - Username (your Zoho email)
     - Password (app-specific password)
4. Click **"Test Email Configuration"** to verify

**Steps:**
1. Go to **Purchase Orders** page
2. Create a new PO or use existing one
3. Click **"Send Email"** button on any PO
4. Verify email address (should auto-fill from vendor)
5. Edit subject/message if needed
6. Click **"Send Email"**

**Expected Result:**
- ✅ Loading spinner appears
- ✅ Success message: "Email sent successfully!"
- ✅ Email actually arrives in recipient's inbox
- ✅ If using AWS SES, check AWS console for email delivery status
- ✅ If using Zoho, check sent folder in Zoho Mail

**Verify:**
- Check recipient's inbox (may take 1-2 minutes)
- Check spam folder if not in inbox
- Check browser console for any errors
- Check backend logs for email sending confirmation

---

### Test 3: Purchase Order Receipt Updates Inventory

**Steps:**
1. Go to **Products** page
2. Note current inventory level for a product (e.g., 10 units)
3. Go to **Purchase Orders** page
4. Create a new PO:
   - Select vendor
   - Add products (e.g., add 5 units of a product)
   - Set warehouse
   - Create PO
5. Find the PO in the list
6. Click **"Receive"** button (or mark as delivered)
7. Confirm the action

**Expected Result:**
- ✅ PO status changes to "Delivered"
- ✅ Inventory **INCREASES** by the quantity ordered
- ✅ If product had 10 units and PO added 5, it should now show 15
- ✅ Inventory adjustment log appears in Reports
- ✅ Vendor's total spent and active POs update

**Verify:**
- Check Products page - inventory should be higher
- Check Reports → Inventory Adjustments - new entry for PO receipt
- Check Purchase Orders - status should be "Delivered"
- Check Vendors - total spent should increase

---

### Test 4: End-to-End Flow

**Complete Test Scenario:**
1. **Initial Setup:**
   - Create a product with SKU "TEST-001", inventory: 50
   - Configure WooCommerce connection
   - Configure email (AWS SES or Zoho)

2. **WooCommerce Order Sync:**
   - Sync sales from WooCommerce
   - If there are orders with SKU "TEST-001", inventory should decrease
   - Example: If order had 10 units, inventory becomes 40

3. **Create Purchase Order:**
   - Create PO to replenish stock
   - Add 20 units of "TEST-001"
   - Send PO email to vendor

4. **Receive Purchase Order:**
   - Mark PO as delivered
   - Inventory should increase by 20
   - Example: 40 + 20 = 60 units

5. **Verify Everything:**
   - Check inventory levels match expected values
   - Check inventory adjustments show all changes
   - Check emails were sent successfully

---

## 🔧 Troubleshooting

### WooCommerce Sync Not Reducing Inventory
- **Check:** Products must have `trackInventory: true`
- **Check:** SKU must match exactly between WooCommerce and app
- **Check:** Browser console for warnings about missing products
- **Check:** At least one warehouse must exist

### Email Not Sending
- **Check:** Email configuration in Settings
- **Check:** Backend server is running (http://localhost:3002)
- **Check:** Credentials are correct
- **For AWS SES:** Verify sender email is verified in AWS
- **For Zoho:** Use app-specific password, not regular password
- **Check:** Browser console and backend logs for errors

### PO Receipt Not Updating Inventory
- **Check:** PO status is actually "Delivered"
- **Check:** Product exists and is not deleted
- **Check:** Warehouse is valid
- **Check:** Browser console for errors

---

## 📊 Expected Console Output

When WooCommerce orders sync:
```
🛒 Starting WooCommerce sales sync...
📦 Processing X orders from WooCommerce...
📦 Reducing inventory for X order items...
   ✅ Product Name (SKU): 50 → 40 (-10)
✅ WooCommerce sales sync complete:
   - Inventory items updated: X
```

When sending email:
```
📧 Sending email via ses to: vendor@example.com
✅ AWS SES Response: { MessageId: '...' }
```

When receiving PO:
```
PO 22-XXXXX received and inventory updated!
X item(s) added to Warehouse Name
```

---

## ✅ Success Criteria

All tests pass if:
1. ✅ WooCommerce orders reduce inventory automatically
2. ✅ Purchase order emails send successfully (check inbox)
3. ✅ Purchase order receipt increases inventory
4. ✅ All inventory changes are logged in Reports
5. ✅ No errors in browser console
6. ✅ No errors in backend logs

---

**Ready to test!** Open http://localhost:5173 in your browser and follow the steps above.

