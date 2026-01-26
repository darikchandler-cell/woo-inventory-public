import { neon } from '@neondatabase/serverless';

const REQUIRED_ENV = [
  'WC_STORE_URL',
  'WC_CONSUMER_KEY',
  'WC_CONSUMER_SECRET',
  'DATABASE_URL'
];

const missing = REQUIRED_ENV.filter(key => !process.env[key]);
if (missing.length > 0) {
  console.error('Missing required environment variables:', missing.join(', '));
  console.error('Example: WC_STORE_URL=... WC_CONSUMER_KEY=... WC_CONSUMER_SECRET=... DATABASE_URL=... node scripts/check-woo-neon.mjs');
  process.exit(1);
}

const storeUrl = String(process.env.WC_STORE_URL || '').replace(/\/$/, '');
const consumerKey = String(process.env.WC_CONSUMER_KEY || '');
const consumerSecret = String(process.env.WC_CONSUMER_SECRET || '');
const databaseUrl = String(process.env.DATABASE_URL || '').trim();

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

const fetchJson = async (url, label, timeoutMs = 10000) => {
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

const logSection = (title) => {
  console.log(`\n=== ${title} ===`);
};

console.log('WooCommerce Store:', storeUrl);
console.log('Consumer Key:', mask(consumerKey));
console.log('Consumer Secret:', mask(consumerSecret));
console.log('Neon Host:', databaseUrl.split('@')[1]?.split('/')[0] || 'unknown');

try {
  logSection('WooCommerce Products');
  const productsUrl = buildWooUrl('/products', { per_page: 5, page: 1 });
  const { data: products, headers: productHeaders } = await fetchJson(productsUrl, 'Products');
  const totalProducts = productHeaders.get('x-wp-total');
  const totalPages = productHeaders.get('x-wp-totalpages');
  console.log('Total products:', totalProducts || 'unknown');
  console.log('Total pages:', totalPages || 'unknown');
  (products || []).slice(0, 5).forEach((product, index) => {
    console.log(
      `${index + 1}. ${product?.name || 'Unnamed'} | SKU: ${product?.sku || 'N/A'} | Price: ${product?.price || '0'}`
    );
  });
} catch (error) {
  console.error('Products check failed:', error.message || error);
}

try {
  logSection('WooCommerce Orders (Sales)');
  const ordersUrl = buildWooUrl('/orders', { per_page: 5, page: 1, status: 'any' });
  const { data: orders, headers: orderHeaders } = await fetchJson(ordersUrl, 'Orders');
  const totalOrders = orderHeaders.get('x-wp-total');
  const totalOrderPages = orderHeaders.get('x-wp-totalpages');
  console.log('Total orders:', totalOrders || 'unknown');
  console.log('Total pages:', totalOrderPages || 'unknown');
  (orders || []).slice(0, 5).forEach((order, index) => {
    console.log(
      `${index + 1}. Order #${order?.id || 'N/A'} | Status: ${order?.status || 'unknown'} | Total: ${order?.total || '0'}`
    );
  });
} catch (error) {
  console.error('Orders check failed:', error.message || error);
}

try {
  logSection('Neon Database');
  const sql = neon(databaseUrl);
  const [nowRow] = await sql`SELECT NOW() as current_time`;
  console.log('Database time:', nowRow?.current_time || 'unknown');

  const tables = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN (
        'users',
        'products',
        'purchase_orders',
        'vendors',
        'warehouses',
        'inventory_adjustments',
        'sales_data',
        'user_settings'
      )
    ORDER BY table_name
  `;

  const tableNames = tables.map(row => row.table_name);
  console.log('Tables found:', tableNames.length > 0 ? tableNames.join(', ') : 'none');

  const counts = {};

  try {
    const [row] = await sql`SELECT COUNT(*)::int as count FROM products`;
    counts.products = row?.count ?? 0;
  } catch {
    counts.products = null;
  }

  try {
    const [row] = await sql`SELECT COUNT(*)::int as count FROM sales_data`;
    counts.sales_data = row?.count ?? 0;
  } catch {
    counts.sales_data = null;
  }

  try {
    const [row] = await sql`SELECT COUNT(*)::int as count FROM user_settings`;
    counts.user_settings = row?.count ?? 0;
  } catch {
    counts.user_settings = null;
  }

  console.log('Row counts:', JSON.stringify(counts));
} catch (error) {
  console.error('Database check failed:', error.message || error);
}
