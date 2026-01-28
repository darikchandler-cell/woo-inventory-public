import { neon } from '@neondatabase/serverless';

const REQUIRED_ENV = [
  'WC_STORE_URL',
  'WC_CONSUMER_KEY',
  'WC_CONSUMER_SECRET',
  'DATABASE_URL'
];

const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error('Missing required environment variables:', missing.join(', '));
  console.error('Example: WC_STORE_URL=... WC_CONSUMER_KEY=... WC_CONSUMER_SECRET=... DATABASE_URL=... node scripts/full-sync-woo-neon.mjs');
  process.exit(1);
}

const storeUrl = String(process.env.WC_STORE_URL || '').replace(/\/$/, '');
const consumerKey = String(process.env.WC_CONSUMER_KEY || '');
const consumerSecret = String(process.env.WC_CONSUMER_SECRET || '');
const databaseUrl = String(process.env.DATABASE_URL || '').trim();
const syncUserEmail = process.env.SYNC_USER_EMAIL ? String(process.env.SYNC_USER_EMAIL).toLowerCase().trim() : '';
const syncAllUsers = String(process.env.SYNC_ALL_USERS || '').toLowerCase() === 'true' ||
  String(process.env.SYNC_ALL_USERS || '') === '1';

const mask = (value) => {
  if (!value) return '';
  if (value.length <= 10) return `${value.slice(0, 2)}…${value.slice(-2)}`;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
};

const withTimeout = async (promise, ms, label) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    return await promise(controller.signal);
  } catch (error) {
    const message = error?.name === 'AbortError' ? `${label} timed out after ${ms}ms` : error?.message || String(error);
    throw new Error(message);
  } finally {
    clearTimeout(timeout);
  }
};

const fetchJson = async (url, label, timeoutMs = 15000) => {
  return withTimeout(async (signal) => {
    const response = await fetch(url, { method: 'GET', signal });
    const text = await response.text();
    let data;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!response.ok) {
      const error = typeof data === 'string' ? data : JSON.stringify(data);
      throw new Error(`${label} failed (${response.status}): ${error.slice(0, 300)}`);
    }
    return { data, headers: response.headers };
  }, timeoutMs, label);
};

const buildWooUrl = (path, params = {}) => {
  const url = new URL(`${storeUrl}/wp-json/wc/v3${path}`);
  url.searchParams.set('consumer_key', consumerKey);
  url.searchParams.set('consumer_secret', consumerSecret);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  return url.toString();
};

const fetchAllPages = async (path, label, params = {}) => {
  const perPage = 100;
  let page = 1;
  let totalPages = 1;
  const results = [];

  while (page <= totalPages) {
    const url = buildWooUrl(path, { ...params, per_page: perPage, page });
    const { data, headers } = await fetchJson(url, `${label} page ${page}`);
    const pageTotal = Number(headers.get('x-wp-totalpages') || '1');
    totalPages = Number.isFinite(pageTotal) ? pageTotal : 1;
    results.push(...(data || []));
    console.log(`${label}: fetched page ${page}/${totalPages} (${data?.length || 0} items)`);
    page += 1;
  }

  return results;
};

const logSection = (title) => {
  console.log(`\n=== ${title} ===`);
};

const resolveUser = async (sql) => {
  if (syncUserEmail) {
    const [existing] = await sql`SELECT id, email FROM users WHERE LOWER(email) = ${syncUserEmail}::text LIMIT 1`;
    if (existing) {
      return existing;
    }
    const userName = syncUserEmail.split('@')[0] || 'User';
    const tempHash = `temp_hash_${Date.now()}`;
    const [created] = await sql`
      INSERT INTO users (email, password_hash, name, role)
      VALUES (${syncUserEmail}::text, ${tempHash}::text, ${userName}::text, 'user'::text)
      RETURNING id, email
    `;
    return created;
  }

  const [settingsUser] = await sql`
    SELECT users.id, users.email
    FROM user_settings
    JOIN users ON users.id = user_settings.user_id
    ORDER BY user_settings.updated_at DESC
    LIMIT 1
  `;
  if (settingsUser) {
    return settingsUser;
  }

  const [firstUser] = await sql`
    SELECT id, email FROM users ORDER BY created_at ASC LIMIT 1
  `;
  if (firstUser) {
    return firstUser;
  }

  throw new Error('No users found in database. Set SYNC_USER_EMAIL to create one.');
};

const resolveUsers = async (sql) => {
  if (syncAllUsers) {
    const rows = await sql`SELECT id, email FROM users ORDER BY created_at ASC`;
    if (!rows.length) {
      throw new Error('No users found in database. Set SYNC_USER_EMAIL to create one.');
    }
    return rows;
  }

  return [await resolveUser(sql)];
};

const upsertUserSettings = async (sql, userId) => {
  await sql`
    INSERT INTO user_settings (user_id, woocommerce_url, woocommerce_key, woocommerce_secret, auto_sync_enabled)
    VALUES (${userId}, ${storeUrl}, ${consumerKey}, ${consumerSecret}, true)
    ON CONFLICT (user_id)
    DO UPDATE SET
      woocommerce_url = EXCLUDED.woocommerce_url,
      woocommerce_key = EXCLUDED.woocommerce_key,
      woocommerce_secret = EXCLUDED.woocommerce_secret,
      auto_sync_enabled = true,
      updated_at = NOW()
  `;
};

const getOrCreateDefaultWarehouse = async (sql, userId) => {
  const existing = await sql`
    SELECT id, name, location
    FROM warehouses
    WHERE user_id = ${userId}
    ORDER BY created_at ASC
  `;

  if (existing.length > 0) {
    return existing[0];
  }

  const location = JSON.stringify({
    address: 'Main Location',
    city: 'Main City',
    state: 'CA',
    zip: '90210',
    country: 'USA'
  });

  const [created] = await sql`
    INSERT INTO warehouses (name, location, user_id)
    VALUES ('Default Warehouse', ${location}, ${userId})
    RETURNING id, name, location
  `;
  return created;
};

const toNumber = (value) => {
  const num = Number.parseFloat(String(value || '0'));
  return Number.isFinite(num) ? num : 0;
};

const sanitizeSku = (product) => {
  const rawSku = product?.sku?.trim();
  if (rawSku) return rawSku;
  const cleanName = String(product?.name || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .substring(0, 10)
    .toUpperCase();
  return `WC-${product?.id}-${cleanName}`;
};

const normalizeString = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
};

const normalizeNameList = (values) => {
  const names = values
    .map((value) => normalizeString(value))
    .filter(Boolean);
  if (!names.length) return null;
  return Array.from(new Set(names)).join(', ');
};

const normalizeOptionValue = (value) => {
  if (typeof value === 'string' || typeof value === 'number') {
    return normalizeString(value);
  }
  if (value && typeof value === 'object') {
    return normalizeString(value.name || value.label || value.slug || value.value);
  }
  return null;
};

const extractNamesFromTermList = (value) => {
  if (Array.isArray(value)) {
    const names = value
      .map((item) => {
        if (typeof item === 'string' || typeof item === 'number') {
          return normalizeString(item);
        }
        if (item && typeof item === 'object') {
          return normalizeString(item.name || item.slug);
        }
        return null;
      })
      .filter(Boolean);
    return normalizeNameList(names);
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return normalizeString(value);
  }

  if (value && typeof value === 'object') {
    return normalizeString(value.name || value.slug);
  }

  return null;
};

const extractNamesFromMetaValue = (value) => {
  if (Array.isArray(value)) {
    const names = value
      .map((item) => extractNamesFromMetaValue(item))
      .filter(Boolean);
    return normalizeNameList(names);
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return normalizeString(value);
  }

  if (value && typeof value === 'object') {
    const name = normalizeString(value.name || value.slug);
    if (name) return name;
    const label = normalizeString(value.label);
    if (label) return label;
    const metaValue = normalizeString(value.value);
    if (metaValue) return metaValue;
  }

  return null;
};

const extractBrandFromAttributes = (attributes) => {
  if (!Array.isArray(attributes)) return null;
  const brandAttribute = attributes.find((attribute) => {
    const name = normalizeString(attribute?.name || attribute?.slug)?.toLowerCase();
    return name && (name.includes('brand') || name.includes('manufacturer') || name.includes('vendor'));
  });

  if (!brandAttribute) return null;

  const options = Array.isArray(brandAttribute.options)
    ? brandAttribute.options
    : (brandAttribute.options ? [brandAttribute.options] : []);

  const optionNames = options
    .map((option) => normalizeOptionValue(option))
    .filter(Boolean);

  return optionNames.length ? normalizeNameList(optionNames) : null;
};

const extractBrandFromMeta = (metaData) => {
  if (!Array.isArray(metaData)) return null;

  const brandKeys = new Set([
    'brand',
    'brands',
    'product_brand',
    'product_brands',
    'brand_name',
    'pwb-brand',
    'pwb_brand',
    'wc_brands',
    '_yoast_wpseo_primary_product_brand',
    'yith_product_brand',
    'yith_wcbr_product_brand'
  ]);

  for (const meta of metaData) {
    const key = normalizeString(meta?.key)?.toLowerCase();
    if (!key) continue;
    if (!brandKeys.has(key) && !key.includes('brand')) continue;

    const extracted = extractNamesFromMetaValue(meta?.value);
    if (extracted) return extracted;
  }

  return null;
};

const extractWooCommerceBrand = (product) => {
  const directBrand = extractNamesFromTermList(product?.brands || product?.brand);
  if (directBrand) return directBrand;

  const attributeBrand = extractBrandFromAttributes(product?.attributes);
  if (attributeBrand) return attributeBrand;

  const metaBrand = extractBrandFromMeta(product?.meta_data);
  if (metaBrand) return metaBrand;

  return null;
};

const isPlaceholderVendor = (value) => {
  const normalized = String(value || '').trim().toLowerCase();
  return !normalized || normalized === 'woocommerce import' || normalized === 'woocommerce' || normalized === 'woo import';
};

console.log('WooCommerce Store:', storeUrl);
console.log('Consumer Key:', mask(consumerKey));
console.log('Consumer Secret:', mask(consumerSecret));
console.log('Neon Host:', databaseUrl.split('@')[1]?.split('/')[0] || 'unknown');

const sql = neon(databaseUrl);
logSection('Fetching WooCommerce Products');
const wooProducts = await fetchAllPages('/products', 'Products');
console.log(`Products fetched: ${wooProducts.length}`);

logSection('Fetching WooCommerce Orders');
const wooOrders = await fetchAllPages('/orders', 'Orders', { status: 'any' });
console.log(`Orders fetched: ${wooOrders.length}`);

const users = await resolveUsers(sql);
console.log(`Syncing ${users.length} user(s)${syncAllUsers ? ' (SYNC_ALL_USERS enabled)' : ''}`);

for (const user of users) {
  logSection(`Syncing user: ${user.email}`);
  await upsertUserSettings(sql, user.id);
  const warehouse = await getOrCreateDefaultWarehouse(sql, user.id);

  const existingProducts = await sql`
    SELECT id, sku, vendor, warehouses, track_inventory as "trackInventory"
    FROM products
    WHERE user_id = ${user.id}
  `;
  const existingBySku = new Map(existingProducts.map((p) => [p.sku, p]));

  let insertedProducts = 0;
  let updatedProducts = 0;

  for (const product of wooProducts) {
    const sku = sanitizeSku(product);
    const regularPrice = toNumber(product?.regular_price);
    const salePrice = toNumber(product?.sale_price || product?.regular_price);
    const stockQty = Number.isFinite(product?.stock_quantity) ? product.stock_quantity : 0;
    const manageStock = product?.manage_stock === true;
    const vendorFromWooRaw = extractWooCommerceBrand(product);
    const vendorFromWoo = vendorFromWooRaw ? vendorFromWooRaw.trim() : null;

    const warehouseInventory = {
      [warehouse.id]: manageStock ? stockQty : 0
    };

    const existing = existingBySku.get(sku);
    const existingVendor = existing?.vendor ? String(existing.vendor).trim() : '';
    const resolvedVendor = vendorFromWoo && isPlaceholderVendor(existingVendor)
      ? vendorFromWoo
      : (existingVendor || vendorFromWoo || '');

    const data = {
      name: product?.name || 'Unnamed Product',
      sku,
      buyPrice: regularPrice > 0 ? regularPrice * 0.6 : 0,
      salePrice,
      vendor: resolvedVendor,
      reorderLevel: 5,
      lowStockThreshold: 3,
      warehouses: warehouseInventory,
      trackInventory: manageStock,
      productType: 'simple',
      linkedToSku: null,
      bundleComponents: null
    };

    if (existing) {
      await sql`
        UPDATE products SET
          name = ${data.name},
          buy_price = ${data.buyPrice},
          sale_price = ${data.salePrice},
          vendor = ${data.vendor},
          reorder_level = ${data.reorderLevel},
          low_stock_threshold = ${data.lowStockThreshold},
          warehouses = ${JSON.stringify(data.warehouses)}::jsonb,
          track_inventory = ${data.trackInventory},
          product_type = ${data.productType},
          linked_to_sku = ${data.linkedToSku},
          bundle_components = ${data.bundleComponents}
        WHERE id = ${existing.id}
      `;
      updatedProducts += 1;
    } else {
      await sql`
        INSERT INTO products (
          name, sku, buy_price, sale_price, vendor,
          reorder_level, low_stock_threshold, warehouses,
          track_inventory, product_type, linked_to_sku, bundle_components, user_id
        )
        VALUES (
          ${data.name},
          ${data.sku},
          ${data.buyPrice},
          ${data.salePrice},
          ${data.vendor},
          ${data.reorderLevel},
          ${data.lowStockThreshold},
          ${JSON.stringify(data.warehouses)}::jsonb,
          ${data.trackInventory},
          ${data.productType},
          ${data.linkedToSku},
          ${data.bundleComponents}::jsonb,
          ${user.id}
        )
      `;
      insertedProducts += 1;
    }
  }

  console.log(`Products inserted: ${insertedProducts}`);
  console.log(`Products updated: ${updatedProducts}`);

  const existingSales = await sql`
    SELECT sku, date, quantity, amount
    FROM sales_data
    WHERE user_id = ${user.id}
  `;
  const salesKey = (row) => `${row.sku}|${new Date(row.date).toISOString()}|${row.quantity}|${row.amount}`;
  const existingSalesKeys = new Set(existingSales.map(salesKey));

  let insertedSales = 0;
  let skippedSales = 0;

  for (const order of wooOrders) {
    const orderDate = order?.date_created || order?.date_paid || order?.date_completed;
    if (!orderDate || !order?.line_items?.length) {
      continue;
    }

    for (const item of order.line_items) {
      const sku = item?.sku || 'NO-SKU';
      const quantity = Number(item?.quantity || 0);
      const amount = toNumber(item?.total || 0);
      const key = `${sku}|${new Date(orderDate).toISOString()}|${quantity}|${amount}`;

      if (existingSalesKeys.has(key)) {
        skippedSales += 1;
        continue;
      }

      await sql`
        INSERT INTO sales_data (sku, product_name, quantity, amount, date, user_id)
        VALUES (
          ${sku},
          ${item?.name || 'Unknown Product'},
          ${quantity},
          ${amount},
          ${orderDate},
          ${user.id}
        )
      `;
      existingSalesKeys.add(key);
      insertedSales += 1;
    }
  }

  console.log(`Sales rows inserted: ${insertedSales}`);
  console.log(`Sales rows skipped (duplicate key): ${skippedSales}`);

  const [productsCount] = await sql`SELECT COUNT(*)::int as count FROM products WHERE user_id = ${user.id}`;
  const [salesCount] = await sql`SELECT COUNT(*)::int as count FROM sales_data WHERE user_id = ${user.id}`;
  console.log('Products in DB:', productsCount?.count ?? 0);
  console.log('Sales rows in DB:', salesCount?.count ?? 0);
}
