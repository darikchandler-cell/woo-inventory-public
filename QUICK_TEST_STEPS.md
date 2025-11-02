# Quick Test Steps - WooCommerce Integration

## Store Information
- **Store URL**: `https://backyardlandscapesupply.com`
- **Consumer Key**: `ck_redacted8ac046bb` (Note: ck_ prefix = Consumer Key)
- **Consumer Secret**: `cs_redacted24f0a504` (Note: cs_ prefix = Consumer Secret)

---

## Step 1: Start Servers

### Terminal 1 - Backend Server
```bash
cd backend
npm install
npm start
```
**Expected**: Server running on `http://localhost:3003`

### Terminal 2 - Frontend
```bash
npm run dev
```
**Expected**: App running on `http://localhost:5173` (or similar)

---

## Step 2: Configure WooCommerce

1. Open the app in your browser
2. Navigate to **Settings → WooCommerce** tab
3. Enter credentials:
   - **Store URL**: `https://backyardlandscapesupply.com`
   - **Consumer Key**: `ck_redacted8ac046bb`
   - **Consumer Secret**: `cs_redacted24f0a504`
4. Click **"Save WooCommerce Settings"**
5. Click **"Test WooCommerce Connection"**

**✅ Expected Result**: 
- Green success message
- Shows product count from store
- Connection is working

---

## Step 3: Sync Products

1. Navigate to **Products** page
2. Click the **"Sync"** button (top right)
3. Wait for sync to complete

**✅ Expected Results**:
- Success message showing count of new/updated products
- Products appear in the Products list
- Products show:
  - Name
  - SKU (from WooCommerce or auto-generated)
  - Sale Price
  - Inventory quantities
  - Vendor (set as "WooCommerce Import")

**⚠️ Check Console** (F12) for:
- Number of products fetched
- Any products skipped (missing SKUs, etc.)
- Sync completion message

---

## Step 4: Sync Sales Data

### Option A: Last 60 Days
1. Navigate to **Dashboard**
2. Click the **shopping cart icon** (top right, floating button)
3. Wait for sync to complete

### Option B: Full Backfill (All Historical Orders)
1. Navigate to **Dashboard**
2. Click the **📊 icon** (full backfill button)
3. Confirm the dialog
4. Wait for sync (may take several minutes if many orders)

**✅ Expected Results**:
- Inventory reduces for completed orders
- Inventory restores for cancelled/refunded orders
- Sales data appears on Dashboard:
  - WooCommerce Revenue stat
  - WooCommerce Units Sold stat
- Inventory adjustments logged (Settings → Inventory)

**⚠️ Check Console** (F12) for:
- Number of orders fetched
- Inventory items updated
- Any warnings about missing SKUs

---

## Step 5: Verify Inventory Adjustments

1. Navigate to **Settings → Inventory** tab
2. Check the inventory adjustment logs

**✅ Expected**:
- Adjustments for WooCommerce orders
- Reason shows: "WooCommerce Order #[ID] - Sale" or "... - Cancellation/Refund"
- Shows old qty → new qty
- Shows adjustment amount (+ or -)

---

## Step 6: Test Grouped SKUs

### Test Linked SKUs
1. Go to **Products** page
2. Find a product that should share inventory with another
3. Click **Edit** on one product
4. Change **Product Type** to **"Linked SKU"**
5. Enter the master SKU in **"Master Product SKU"** field
6. Save
7. Adjust inventory on the linked product
8. **✅ Verify**: Master SKU inventory also changes

### Test Bundle SKUs
1. Create/edit a product that is a bundle
2. Set **Product Type** to **"Bundle Product"**
3. Add bundle components:
   - SKU: `[COMPONENT-SKU-1]` × Quantity: 1
   - SKU: `[COMPONENT-SKU-2]` × Quantity: 1
4. Save
5. When this bundle is sold (via order sync):
   - **✅ Verify**: Both component inventories decrease
   - **✅ Verify**: Component quantities match bundle requirements

---

## Step 7: Test Purchase Orders

1. Navigate to **Purchase Orders**
2. Create a new PO with a product
3. Ensure PO includes SKU
4. Click **"Receive"** button
5. **✅ Verify**: 
   - Product inventory increases
   - Adjustment logged in Settings → Inventory
   - Reason: "PO [PO-Number] received"

---

## Step 8: Test Order Cancellation/Refund

1. In WooCommerce admin, cancel or refund an order
2. Go back to app Dashboard
3. Sync sales again (click shopping cart icon)
4. **✅ Verify**:
   - Inventory is restored (increased)
   - Adjustment log shows positive adjustment
   - Reason includes "Cancellation" or "Refund"

---

## Troubleshooting

### Connection Test Fails
- **Check**: Backend server is running (`http://localhost:3003`)
- **Check**: Store URL includes `https://`
- **Check**: Credentials are correct (no extra spaces)
- **Check**: WooCommerce REST API is enabled in WordPress

### No Products Sync
- **Check**: Console for errors
- **Check**: Backend proxy is accessible
- **Check**: WooCommerce has products

### Inventory Not Adjusting
- **Check**: Products have `trackInventory: true`
- **Check**: SKUs match exactly between WooCommerce and app
- **Check**: Orders have valid SKUs in line items
- **Check**: Inventory adjustments log (Settings → Inventory)

### Sales Data Not Appearing
- **Check**: Date range covers order dates
- **Check**: Orders have line items
- **Check**: Orders have valid SKUs
- **Check**: Console for sync progress

---

## What to Look For

### ✅ Success Indicators
- Connection test passes
- Products sync successfully
- Inventory adjusts on orders
- Sales data appears on Dashboard
- Grouped SKUs work correctly
- POs update inventory

### ❌ Issues to Report
- Connection failures
- Products not syncing
- Inventory not adjusting correctly
- SKU matching problems
- Grouped SKU issues

---

## Test Results Log

**Date**: _______________

**Test Results**:
- [ ] Connection test passed
- [ ] Products synced: _____ products
- [ ] Sales synced: _____ orders
- [ ] Inventory adjustments working
- [ ] Grouped SKUs working (Linked)
- [ ] Grouped SKUs working (Bundle)
- [ ] POs updating inventory
- [ ] Cancellations/refunds restoring inventory

**Issues Found**: _______________

**Status**: ⏳ Testing / ✅ Passed / ❌ Failed

