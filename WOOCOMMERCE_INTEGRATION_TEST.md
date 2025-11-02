# WooCommerce Integration Test Plan

## Credentials
- **Consumer Key**: `ck_redacted8ac046bb` (Note: ck_ prefix = Consumer Key)
- **Consumer Secret**: `cs_redacted24f0a504` (Note: cs_ prefix = Consumer Secret)
- **Store URL**: `https://backyardlandscapesupply.com`

## Prerequisites

1. **Backend Server Running**
   ```bash
   cd backend
   npm install
   npm start
   ```
   Server should be running on `http://localhost:3003`

2. **Frontend Running**
   ```bash
   npm install
   npm run dev
   ```

## Test Checklist

### ✅ Phase 1: Connection & Configuration Test

#### Test 1.1: Configure WooCommerce Settings
1. Navigate to **Settings → WooCommerce**
2. Enter:
   - Store URL: `https://backyardlandscapesupply.com`
   - Consumer Key: `ck_redacted8ac046bb`
   - Consumer Secret: `cs_redacted24f0a504`
3. Click **"Save WooCommerce Settings"**
4. Click **"Test WooCommerce Connection"**
5. **Expected**: Connection successful message with product count

**Status**: ✅ Ready to test

---

### ✅ Phase 2: Product Sync Test

#### Test 2.1: Sync All Products
1. Navigate to **Products** page
2. Click **"Sync"** button
3. **Expected Results**:
   - Products sync successfully
   - All products from WooCommerce appear in the app
   - Product details (name, SKU, price, stock) are correctly imported
   - Inventory quantities are set based on WooCommerce stock

#### Test 2.2: Verify Product Data
1. Check that products display:
   - ✅ Product name
   - ✅ SKU (or generated SKU for products without one)
   - ✅ Sale price (from WooCommerce)
   - ✅ Buy price (calculated from regular price)
   - ✅ Inventory quantities per warehouse
   - ✅ Vendor (set as "WooCommerce Import")

#### Test 2.3: Verify SKU Matching
1. Check products with SKUs in WooCommerce match SKUs in the app
2. **Expected**: SKUs are identical for matching products

**Status**: ✅ Ready to test

---

### ✅ Phase 3: Grouped SKU Handling Test

#### Test 3.1: Linked SKUs (Shared Inventory)
1. Identify products in WooCommerce that share inventory (e.g., `8ZULWC-PRO` and `8ZULWC-PRO-BLI`)
2. In the app, edit one product:
   - Set Product Type to **"Linked SKU"**
   - Link to master SKU (e.g., `8ZULWC-PRO`)
3. Adjust inventory on the linked product
4. **Expected**: Inventory adjustment affects the master SKU inventory
5. Verify both SKUs show the same inventory count

#### Test 3.2: Bundle SKUs (Component Deduction)
1. Identify bundle products (e.g., `8ZULWC-PRO-BLI+EX1004`)
2. In the app, create/edit product:
   - Set Product Type to **"Bundle Product"**
   - Add bundle components:
     - `8ZULWC-PRO-BLI` × 1
     - `EX1004` × 1
3. When bundle is sold, verify:
   - Inventory is deducted from `8ZULWC-PRO-BLI`
   - Inventory is deducted from `EX1004`
   - Both component inventories decrease by 1

**Status**: ✅ Ready to test

---

### ✅ Phase 4: Order Processing Test

#### Test 4.1: Sales Inventory Reduction
1. Ensure you have products with inventory in the app
2. Navigate to **Dashboard**
3. Click the shopping cart icon (Sync Sales button)
4. Sync sales data (last 60 days or full backfill)
5. **Expected Results**:
   - Orders are fetched from WooCommerce
   - For **completed/processing/on-hold** orders:
     - Inventory is **reduced** for sold items
     - Inventory adjustments are logged
     - Sales data is recorded

#### Test 4.2: Cancellation/Refund Inventory Restoration
1. In WooCommerce, cancel or refund an order
2. Sync sales data again in the app
3. **Expected Results**:
   - **Cancelled/refunded** orders restore inventory
   - Inventory adjustments show positive values (restoration)
   - Adjustment log shows cancellation/refund reason

#### Test 4.3: Order Status Changes
1. Create an order in WooCommerce (status: pending)
2. Sync sales (should not affect inventory - pending orders skipped)
3. Change order to **completed** in WooCommerce
4. Sync sales again
5. **Expected**: Inventory is now reduced

**Status**: ✅ Ready to test

---

### ✅ Phase 5: Purchase Order Inventory Test

#### Test 5.1: PO Creation with SKU
1. Navigate to **Purchase Orders**
2. Create a new PO with items using SKUs
3. **Expected**: PO is created with line items including SKUs

#### Test 5.2: PO Receipt (Simple Products)
1. Create a PO with a simple product (e.g., SKU: `PRODUCT-001`)
2. Click **"Receive"** button
3. **Expected**:
   - Inventory increases for the product
   - Adjustment is logged
   - Reason: "PO [PO-Number] received"

#### Test 5.3: PO Receipt (Linked SKUs)
1. Create a PO with a linked product
2. Receive the PO
3. **Expected**: Master SKU inventory increases (not the linked product)

#### Test 5.4: PO Receipt (Bundle SKUs)
1. Create a PO with a bundle product
2. Receive the PO
3. **Expected**: All component products' inventory increases

**Status**: ✅ Ready to test

---

### ✅ Phase 6: Historical Sales Data Test

#### Test 6.1: Full Backfill
1. Navigate to **Dashboard**
2. Click the **📊** button (Full Backfill)
3. Confirm the backfill operation
4. **Expected Results**:
   - All historical orders are fetched
   - Sales data is populated
   - Inventory adjustments are processed
   - Dashboard shows sales metrics (revenue, units sold)

#### Test 6.2: Sales Data Verification
1. Navigate to **Products**
2. Click on a product to view stats
3. **Expected**:
   - Shows units sold
   - Shows sales revenue
   - Data matches WooCommerce historical orders

#### Test 6.3: Dashboard Metrics
1. Navigate to **Dashboard**
2. Check **"WooCommerce Revenue"** stat
3. Check **"WooCommerce Units Sold"** stat
4. **Expected**: Metrics reflect synced sales data

**Status**: ✅ Ready to test

---

## Known Features Implemented

### ✅ Product Sync
- ✅ Fetches all products from WooCommerce
- ✅ Handles pagination (100 products per page)
- ✅ Updates existing products or adds new ones
- ✅ Maps WooCommerce stock to app inventory
- ✅ Generates SKUs for products without them

### ✅ Inventory Tracking
- ✅ Reduces inventory on order completion
- ✅ Restores inventory on cancellation/refund
- ✅ Handles linked SKUs (shared inventory)
- ✅ Handles bundle SKUs (component deduction)
- ✅ PO receipts increase inventory (all SKU types)

### ✅ Sales Data
- ✅ Fetches historical orders
- ✅ Tracks order status changes
- ✅ Records sales metrics (units, revenue)
- ✅ Supports date range filtering
- ✅ Full backfill capability

---

## Testing Instructions

### Step 1: Configure Connection
1. Start backend: `cd backend && npm start`
2. Start frontend: `npm run dev`
3. Go to Settings → WooCommerce
4. Enter credentials and test connection

### Step 2: Initial Product Sync
1. Go to Products page
2. Click "Sync" button
3. Wait for sync to complete
4. Verify products appear

### Step 3: Test Sales Sync
1. Go to Dashboard
2. Click sync sales button (last 60 days)
3. Or click backfill button for full history
4. Verify inventory adjustments in Settings → Inventory logs

### Step 4: Test PO Inventory
1. Create a PO with a product
2. Mark PO as "Received"
3. Verify inventory increased

### Step 5: Test Order Cancellation
1. Cancel an order in WooCommerce
2. Sync sales again
3. Verify inventory was restored

---

## Troubleshooting

### Connection Issues
- **Error**: "Cannot connect to proxy server"
  - **Solution**: Make sure backend is running on port 3003
  - **Check**: `cd backend && npm start`

### Product Sync Issues
- **Error**: "No products received"
  - **Solution**: Check WooCommerce credentials
  - **Check**: Verify products exist in WooCommerce store

### Inventory Not Updating
- **Issue**: Orders sync but inventory doesn't change
  - **Solution**: Verify products have `trackInventory: true`
  - **Check**: Verify SKUs match between WooCommerce and app

### Sales Data Issues
- **Issue**: Orders not appearing
  - **Solution**: Check order statuses - we fetch: completed, processing, on-hold, pending, cancelled, refunded, failed
  - **Check**: Verify date range covers order dates

---

## Test Results Log

### Test Run #1
- Date: ___________
- Store URL: ___________
- Products Synced: ___________
- Orders Synced: ___________
- Issues Found: ___________
- Status: ⏳ / ✅ / ❌

---

## Next Steps After Testing

1. ✅ Verify all tests pass
2. ✅ Document any issues
3. ✅ Verify grouped SKU handling works correctly
4. ✅ Confirm inventory adjustments are accurate
5. ✅ Test with production data

