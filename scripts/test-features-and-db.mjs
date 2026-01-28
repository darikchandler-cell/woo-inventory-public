#!/usr/bin/env node
/**
 * Feature + DB Smoke Test Script
 *
 * Usage:
 *   BASE_URL="http://localhost:3000" node scripts/test-features-and-db.mjs
 *
 * Optional env:
 *   TEST_USER_EMAIL="qa+user@example.com"  # use a fixed test user
 *   SKIP_SETTINGS="1"                      # skip settings write/read test
 *   SKIP_PDF="1"                           # skip PDF generation smoke test
 */

import jsPDF from 'jspdf';
import 'jspdf-autotable';

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').trim();
const TEST_USER_EMAIL = (process.env.TEST_USER_EMAIL || `qa+${Date.now()}@wooinventory.test`).toLowerCase();
const SKIP_SETTINGS = process.env.SKIP_SETTINGS === '1';
const SKIP_PDF = process.env.SKIP_PDF === '1';

const toUrl = (path) => new URL(path, BASE_URL).toString();

const state = {
  userEmail: TEST_USER_EMAIL,
  userName: `QA ${TEST_USER_EMAIL.split('@')[0]}`,
  warehouseId: null,
  vendorId: null,
  productId: null,
  poId: null,
  initialQty: 5,
  receivedQty: 3
};

const results = [];

const logHeader = (title) => {
  console.log('\n' + '='.repeat(72));
  console.log(title);
  console.log('='.repeat(72));
};

const logStep = (label) => {
  console.log(`\n▶ ${label}`);
};

const record = (status, label, details) => {
  results.push({ status, label, details });
  const marker = status === 'pass' ? '✅' : status === 'skip' ? '⚠️' : '❌';
  console.log(`${marker} ${label}${details ? ` - ${details}` : ''}`);
};

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const fetchJson = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(state.userEmail ? { 'X-User-Email': state.userEmail } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(url, {
    ...options,
    headers
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error(`Failed to parse JSON from ${url}: ${error.message}`);
    }
  }

  if (!response.ok) {
    const message = data?.message || data?.error || response.statusText || 'Request failed';
    throw new Error(`${response.status} ${message}`);
  }

  return data;
};

const dataUrl = (type) => {
  const url = new URL('/api/data', BASE_URL);
  url.searchParams.set('type', type);
  return url.toString();
};

const runStep = async (label, fn, { skip = false } = {}) => {
  if (skip) {
    record('skip', label, 'Skipped by config');
    return null;
  }
  logStep(label);
  try {
    const result = await fn();
    record('pass', label);
    return result;
  } catch (error) {
    record('fail', label, error.message);
    return null;
  }
};

logHeader('Woo Inventory - Feature & Database Smoke Tests');
console.log(`Base URL: ${BASE_URL}`);
console.log(`Test user: ${state.userEmail}`);

const health = await runStep('Health check (API + DB)', async () => {
  const data = await fetchJson(toUrl('/api/health'), { method: 'GET' });
  assert(data?.status, 'Health response missing status');
  const dbStatus = data?.checks?.database?.status;
  assert(dbStatus && dbStatus !== 'error', `Database status is ${dbStatus || 'unknown'}`);
  return data;
});

const settingsEncryptionOk = Boolean(health?.checks?.settingsEncryption?.status === 'ok');

await runStep('Create/ensure test user', async () => {
  const payload = {
    name: state.userName,
    email: state.userEmail,
    role: 'user',
    status: 'active'
  };
  const user = await fetchJson(dataUrl('users'), {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  assert(user?.id, 'User creation failed (missing id)');
  return user;
});

await runStep('Create warehouse', async () => {
  const payload = {
    name: 'QA Warehouse',
    address: '100 Test Ave',
    city: 'Testville',
    state: 'CA',
    zip: '90001',
    country: 'USA'
  };
  const warehouse = await fetchJson(dataUrl('warehouses'), {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  assert(warehouse?.id, 'Warehouse creation failed (missing id)');
  state.warehouseId = warehouse.id;
  return warehouse;
});

await runStep('Create vendor', async () => {
  const payload = {
    name: 'QA Vendor',
    email: 'vendor@example.com',
    phone: '555-0100',
    address: '200 Vendor Rd'
  };
  const vendor = await fetchJson(dataUrl('vendors'), {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  assert(vendor?.id, 'Vendor creation failed (missing id)');
  state.vendorId = vendor.id;
  return vendor;
});

await runStep('Create product', async () => {
  assert(state.warehouseId, 'Warehouse is required before creating product');
  const payload = {
    name: 'QA Product',
    sku: `QA-SKU-${Date.now()}`,
    buyPrice: 10,
    salePrice: 15,
    vendor: 'QA Vendor',
    reorderLevel: 3,
    lowStockThreshold: 2,
    warehouses: {
      [state.warehouseId]: state.initialQty
    },
    trackInventory: true,
    productType: 'simple'
  };
  const product = await fetchJson(dataUrl('products'), {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  assert(product?.id, 'Product creation failed (missing id)');
  state.productId = product.id;
  return product;
});

await runStep('Create purchase order', async () => {
  assert(state.productId && state.warehouseId, 'Product + warehouse required before PO');
  const payload = {
    poNumber: `QA-PO-${Date.now()}`,
    vendor: 'QA Vendor',
    date: new Date().toISOString(),
    items: [
      {
        id: 'line-1',
        productId: state.productId,
        item: 'QA Product',
        sku: 'QA SKU',
        qty: state.receivedQty,
        rate: 10,
        tax: 0
      }
    ],
    paymentTerms: 'Net 30',
    warehouse: state.warehouseId,
    status: 'Pending',
    paid: false,
    subtotal: state.receivedQty * 10,
    tax: 0,
    total: state.receivedQty * 10,
    notes: 'QA PO for inventory tracking'
  };
  const po = await fetchJson(dataUrl('purchase-orders'), {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  assert(po?.id, 'PO creation failed (missing id)');
  state.poId = po.id;
  return po;
});

await runStep('Receive PO (status + inventory update + adjustment log)', async () => {
  assert(state.poId && state.productId && state.warehouseId, 'PO/product/warehouse required');

  await fetchJson(dataUrl('purchase-orders'), {
    method: 'PUT',
    body: JSON.stringify({
      id: state.poId,
      status: 'Delivered',
      receivedBy: state.userName,
      receivedAt: new Date().toISOString()
    })
  });

  const products = await fetchJson(dataUrl('products'), { method: 'GET' });
  const product = products.find((p) => p.id === state.productId);
  assert(product, 'Product not found after PO update');

  const currentQty = Number(product.warehouses?.[state.warehouseId] || 0);
  const newQty = currentQty + state.receivedQty;

  await fetchJson(dataUrl('products'), {
    method: 'PUT',
    body: JSON.stringify({
      id: state.productId,
      warehouses: {
        ...product.warehouses,
        [state.warehouseId]: newQty
      }
    })
  });

  await fetchJson(dataUrl('adjustments'), {
    method: 'POST',
    body: JSON.stringify({
      productId: state.productId,
      sku: product.sku,
      productName: product.name,
      warehouseId: state.warehouseId,
      warehouseName: 'QA Warehouse',
      oldQty: currentQty,
      newQty,
      adjustment: state.receivedQty,
      reason: `QA receive PO ${state.poId}`,
      userEmail: state.userEmail
    })
  });

  const refreshedProducts = await fetchJson(dataUrl('products'), { method: 'GET' });
  const refreshed = refreshedProducts.find((p) => p.id === state.productId);
  assert(refreshed?.warehouses?.[state.warehouseId] === newQty, 'Inventory not updated in DB');

  const adjustments = await fetchJson(dataUrl('adjustments'), { method: 'GET' });
  const adjustmentFound = adjustments.some((adj) => adj.productId === state.productId && adj.newQty === newQty);
  assert(adjustmentFound, 'Inventory adjustment not persisted');
});

await runStep('Settings save + reload (General/Email/Woo)', async () => {
  if (!settingsEncryptionOk) {
    throw new Error('SETTINGS_ENCRYPTION_KEY not configured (health check failed)');
  }

  const settingsPayload = {
    general: {
      companyName: 'QA Company',
      companyLogo: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/xcAAwMB/ekn2z0AAAAASUVORK5CYII=',
      websiteUrl: 'https://example.com',
      companyAddress: '123 QA Street',
      companyCity: 'Testville',
      companyState: 'CA',
      companyZip: '90001',
      companyCountry: 'USA',
      companyTaxId: 'QA-123456',
      companyEmail: 'qa@example.com'
    },
    email: {
      provider: 'ses',
      fromEmail: 'qa@example.com',
      fromName: 'QA Sender',
      sesRegion: 'us-east-1',
      sesAccessKeyId: 'QA_ACCESS_KEY',
      sesSecretAccessKey: 'QA_SECRET_KEY'
    },
    woocommerce: {
      storeUrl: 'https://example.com',
      consumerKey: 'ck_test',
      consumerSecret: 'cs_test',
      autoSync: false,
      syncInterval: 'daily'
    }
  };

  await fetchJson(dataUrl('settings'), {
    method: 'PUT',
    body: JSON.stringify(settingsPayload)
  });

  const stored = await fetchJson(dataUrl('settings'), { method: 'GET' });
  assert(stored?.general?.companyName === settingsPayload.general.companyName, 'General settings not persisted');
  assert(stored?.general?.companyEmail === settingsPayload.general.companyEmail, 'General email not persisted');
  assert(stored?.email?.fromEmail === settingsPayload.email.fromEmail, 'Email settings not persisted');
  assert(stored?.woocommerce?.storeUrl === settingsPayload.woocommerce.storeUrl, 'Woo settings not persisted');
}, { skip: SKIP_SETTINGS || !settingsEncryptionOk });

await runStep('PDF generation smoke test', async () => {
  const doc = new jsPDF();
  doc.setFontSize(14);
  doc.text('QA PDF Smoke Test', 20, 20);
  doc.autoTable({
    startY: 30,
    head: [['Item', 'Qty']],
    body: [['QA Item', '1']]
  });
  const dataUri = doc.output('datauristring');
  assert(dataUri.startsWith('data:application/pdf'), 'PDF data URI not generated');
  assert(dataUri.length > 200, 'PDF data URI too short');
}, { skip: SKIP_PDF });

logHeader('Test Summary');
const passed = results.filter((r) => r.status === 'pass').length;
const failed = results.filter((r) => r.status === 'fail').length;
const skipped = results.filter((r) => r.status === 'skip').length;

console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Skipped: ${skipped}`);

if (failed > 0) {
  process.exitCode = 1;
}
