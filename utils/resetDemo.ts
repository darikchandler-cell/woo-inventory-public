/**
 * Reset Demo Data Utility
 * 
 * This function clears all localStorage data and reloads the page,
 * which will trigger the app to load fresh demo data.
 * 
 * Usage: Call this from browser console or add a button in Settings
 */

export const resetToDemo = () => {
  const confirmReset = window.confirm(
    '⚠️ Reset to Demo Data?\n\n' +
    'This will DELETE all your current data including:\n' +
    '• All products\n' +
    '• All purchase orders\n' +
    '• All vendors\n' +
    '• All inventory adjustments\n' +
    '• All settings\n\n' +
    'Fresh demo data will be loaded.\n\n' +
    'This action CANNOT be undone!\n\n' +
    'Are you sure you want to continue?'
  );

  if (!confirmReset) {
    console.log('Demo reset cancelled');
    return false;
  }

  // Clear all inventory-related localStorage keys
  const keysToRemove = [
    'inventory_products',
    'inventory_purchase_orders',
    'inventory_vendors',
    'inventory_warehouses',
    'inventory_users',
    'inventory_adjustments',
    'inventory_settings',
    'inventory_deleted_products',
    'inventory_current_user',
    'woocommerce_sales',
    'lastWooCommerceSync',
    'lastWooCommerceSalesSync',
    'historicalInventoryData'
  ];

  keysToRemove.forEach(key => {
    localStorage.removeItem(key);
  });

  console.log('✅ All data cleared. Reloading page to load demo data...');
  
  // Reload the page to trigger demo data load
  window.location.reload();
  
  return true;
};

// Make it available globally for console access
if (typeof window !== 'undefined') {
  (window as any).resetToDemo = resetToDemo;
}

export const logDemoInfo = () => {
  console.log('🎯 WOO INVENTORY - Demo Data Information\n');
  console.log('📦 Demo includes:');
  console.log('  • 13 Products (simple, linked, and bundle types)');
  console.log('  • 5 Purchase Orders (various statuses)');
  console.log('  • 4 Vendors with spending history');
  console.log('  • 3 Warehouses (LA, NY, Chicago)');
  console.log('  • 4 Users (Admin, Manager, Warehouse Staff, Viewer)');
  console.log('  • 8 Inventory Adjustments (audit trail)');
  console.log('  • 7 Sales Records (WooCommerce data)\n');
  console.log('🔄 To reset to demo data: window.resetToDemo()\n');
  console.log('📋 Features demonstrated:');
  console.log('  ✅ Simple products with inventory');
  console.log('  ✅ Linked SKUs (WIDGET-PRO ↔ WIDGET-PRO-BLI)');
  console.log('  ✅ Bundle products (WIDGET-PRO-BUNDLE, STARTER-KIT-DLX)');
  console.log('  ✅ Low stock alerts (SENSOR-WL01, CASE-ALU-PRO)');
  console.log('  ✅ Purchase order tracking with user history');
  console.log('  ✅ Complete inventory audit trail');
  console.log('  ✅ Sales data and reports');
};

// Make it available globally
if (typeof window !== 'undefined') {
  (window as any).logDemoInfo = logDemoInfo;
}
