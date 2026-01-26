#!/usr/bin/env node
/* eslint-disable no-console */
import { existsSync, readFileSync } from 'fs';
import { neon } from '@neondatabase/serverless';

const argv = process.argv.slice(2);

function getArgValue(name, defaultValue = undefined) {
  const prefix = `--${name}=`;
  const match = argv.find((arg) => arg.startsWith(prefix));
  if (match) return match.slice(prefix.length);
  const idx = argv.indexOf(`--${name}`);
  if (idx >= 0 && argv[idx + 1] && !argv[idx + 1].startsWith('--')) {
    return argv[idx + 1];
  }
  return defaultValue;
}

function hasFlag(name) {
  return argv.includes(`--${name}`);
}

if (hasFlag('help') || hasFlag('h')) {
  console.log(`Usage: node scripts/audit-app.mjs [options]

Options:
  --frontend-base URL   Frontend base URL (default: http://localhost:4010)
  --api-base URL        API base URL (default: http://localhost:3001)
  --user-email EMAIL    Email for /api/data checks
  --allow-db-writes     Allow /api/data checks (creates user if missing)
  --allow-woo-test      Run WooCommerce test if creds available
  --timeout MS          Per-request timeout in ms (default: 5000)
  --json                Output results as JSON
  --help                Show this help

Env overrides (optional):
  WOO_STORE_URL / WC_STORE_URL
  WOO_CONSUMER_KEY / WC_CONSUMER_KEY
  WOO_CONSUMER_SECRET / WC_CONSUMER_SECRET
`);
  process.exit(0);
}

const frontendBase = getArgValue('frontend-base', 'http://localhost:4010');
const apiBase = getArgValue('api-base', 'http://localhost:3001');
const userEmail = getArgValue('user-email', '');
const allowDbWrites = hasFlag('allow-db-writes');
const allowWooTest = hasFlag('allow-woo-test');
const timeoutMs = Number(getArgValue('timeout', '5000'));
const jsonOutput = hasFlag('json');

const results = [];

function record(name, status, details = '') {
  results.push({ name, status, details });
  if (!jsonOutput) {
    const label = status.toUpperCase().padEnd(5);
    const detailText = details ? ` - ${details}` : '';
    console.log(`[${label}] ${name}${detailText}`);
  }
}

function normalizeBase(base) {
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

function buildUrl(base, path) {
  const normalized = normalizeBase(base);
  if (!path.startsWith('/')) return `${normalized}/${path}`;
  return `${normalized}${path}`;
}

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const env = {};
  const content = readFileSync(path, 'utf-8');
  content.split('\n').forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) return;
    const key = match[1];
    let value = match[2].trim();
    value = value.replace(/^["']|["']$/g, '');
    env[key] = value;
  });
  return env;
}

const fileEnv = {
  ...loadEnvFile('.env.local'),
  ...loadEnvFile('.env'),
};

Object.entries(fileEnv).forEach(([key, value]) => {
  if (!process.env[key] && value !== undefined) {
    process.env[key] = value;
  }
});

function envGet(key) {
  return process.env[key];
}

function maskConnectionString(value) {
  if (!value) return '';
  return value.replace(/:[^:@]+@/, ':****@');
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function checkEnvironment() {
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  if (nodeMajor >= 20) {
    record('Node version', 'pass', `node ${process.versions.node}`);
  } else {
    record('Node version', 'warn', `node ${process.versions.node} (expected 20.x)`);
  }

  if (existsSync('.env.local')) {
    record('.env.local', 'pass', 'found');
  } else {
    record('.env.local', 'warn', 'not found');
  }

  const required = [
    'VITE_STACK_PROJECT_ID',
    'VITE_STACK_PUBLISHABLE_CLIENT_KEY',
    'STACK_SECRET_SERVER_KEY',
  ];
  const missing = required.filter((key) => !envGet(key));
  if (missing.length === 0) {
    record('Auth env vars', 'pass', 'all present');
  } else {
    record('Auth env vars', 'warn', `missing: ${missing.join(', ')}`);
  }

  const dbUrl = envGet('DATABASE_URL') || envGet('VITE_DATABASE_URL');
  if (dbUrl) {
    record('Database URL', 'pass', maskConnectionString(dbUrl));
  } else {
    record('Database URL', 'warn', 'DATABASE_URL not set');
  }
}

async function checkDatabase() {
  const connectionString = envGet('DATABASE_URL') || envGet('VITE_DATABASE_URL');
  if (!connectionString) {
    record('Database connection', 'skip', 'DATABASE_URL not set');
    return;
  }

  try {
    const sql = neon(connectionString.trim());
    const result = await Promise.race([
      sql`SELECT NOW() as now`,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Database timeout')), timeoutMs)),
    ]);
    const requiredTables = [
      'users',
      'products',
      'purchase_orders',
      'vendors',
      'warehouses',
      'inventory_adjustments',
      'sales_data',
      'user_settings',
    ];
    const tables = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_name = ANY(${requiredTables})
      ORDER BY table_name
    `;
    const found = tables.map((t) => t.table_name);
    const missing = requiredTables.filter((t) => !found.includes(t));
    if (missing.length === 0) {
      record('Database connection', 'pass', `connected (${result[0]?.now})`);
      record('Database schema', 'pass', 'all required tables present');
    } else {
      record('Database connection', 'pass', `connected (${result[0]?.now})`);
      record('Database schema', 'warn', `missing: ${missing.join(', ')}`);
    }
  } catch (error) {
    record('Database connection', 'fail', error.message || String(error));
  }
}

async function checkFrontend() {
  const url = buildUrl(frontendBase, '/');
  try {
    const response = await fetchWithTimeout(url, { headers: { Accept: 'text/html' } });
    const text = await response.text();
    const looksLikeHtml = text.includes('<!DOCTYPE') || text.includes('<html');
    if (response.ok && looksLikeHtml) {
      record('Frontend server', 'pass', url);
    } else if (response.ok) {
      record('Frontend server', 'warn', 'response did not look like HTML');
    } else {
      record('Frontend server', 'fail', `HTTP ${response.status}`);
    }
  } catch (error) {
    record('Frontend server', 'fail', error.message || String(error));
  }
}

async function checkApiHealth(label, baseUrl) {
  const url = buildUrl(baseUrl, '/api/health');
  try {
    const response = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } });
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      record(label, 'fail', `non-JSON response (${contentType || 'unknown'})`);
      return;
    }
    const data = await response.json();
    const status = data?.status;
    if (status === 'ok') {
      record(label, 'pass', 'status ok');
    } else if (status === 'degraded') {
      record(label, 'warn', data?.checks?.database?.message || 'degraded');
    } else {
      record(label, 'fail', data?.checks?.database?.message || data?.status || `HTTP ${response.status}`);
    }
  } catch (error) {
    record(label, 'fail', error.message || String(error));
  }
}

async function checkDataApi() {
  if (!allowDbWrites) {
    record('Data API checks', 'skip', 'use --allow-db-writes to enable');
    return;
  }
  if (!userEmail) {
    record('Data API checks', 'skip', 'use --user-email to enable');
    return;
  }

  const types = [
    'products',
    'purchase-orders',
    'vendors',
    'warehouses',
    'users',
    'settings',
    'adjustments',
    'sales',
  ];

  for (const type of types) {
    const url = buildUrl(apiBase, `/api/data?type=${encodeURIComponent(type)}`);
    try {
      const response = await fetchWithTimeout(url, {
        headers: {
          Accept: 'application/json',
          'X-User-Email': userEmail,
        },
      });
      if (!response.ok) {
        record(`Data API ${type}`, 'fail', `HTTP ${response.status}`);
        continue;
      }
      const data = await response.json();
      const isArray = Array.isArray(data);
      const isSettings = type === 'settings';
      if ((isArray && !isSettings) || (!isArray && isSettings)) {
        const detail = isArray ? `${data.length} records` : 'settings ok';
        record(`Data API ${type}`, 'pass', detail);
      } else {
        record(`Data API ${type}`, 'warn', 'unexpected response shape');
      }
    } catch (error) {
      record(`Data API ${type}`, 'fail', error.message || String(error));
    }
  }
}

async function checkWooTest() {
  if (!allowWooTest) {
    record('WooCommerce test', 'skip', 'use --allow-woo-test to enable');
    return;
  }
  const storeUrl = envGet('WOO_STORE_URL') || envGet('WC_STORE_URL');
  const consumerKey = envGet('WOO_CONSUMER_KEY') || envGet('WC_CONSUMER_KEY');
  const consumerSecret = envGet('WOO_CONSUMER_SECRET') || envGet('WC_CONSUMER_SECRET');

  if (!storeUrl || !consumerKey || !consumerSecret) {
    record('WooCommerce test', 'skip', 'missing WOO_* or WC_* credentials');
    return;
  }

  const url = buildUrl(apiBase, '/api/woocommerce-test');
  try {
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storeUrl, consumerKey, consumerSecret }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data?.success) {
      record('WooCommerce test', 'pass', 'connection successful');
    } else {
      record('WooCommerce test', 'fail', data?.message || `HTTP ${response.status}`);
    }
  } catch (error) {
    record('WooCommerce test', 'fail', error.message || String(error));
  }
}

async function run() {
  await checkEnvironment();
  await checkDatabase();
  await checkFrontend();
  await checkApiHealth('API health (direct)', apiBase);
  await checkApiHealth('API health (via proxy)', frontendBase);
  await checkDataApi();
  await checkWooTest();

  const summary = results.reduce(
    (acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1;
      return acc;
    },
    {}
  );

  if (jsonOutput) {
    console.log(JSON.stringify({ summary, results }, null, 2));
  } else {
    console.log(`\nSummary: pass=${summary.pass || 0} warn=${summary.warn || 0} fail=${summary.fail || 0} skip=${summary.skip || 0}`);
  }

  const hasFailures = results.some((item) => item.status === 'fail');
  process.exit(hasFailures ? 1 : 0);
}

run().catch((error) => {
  record('Audit runner', 'fail', error.message || String(error));
  if (jsonOutput) {
    console.log(JSON.stringify({ summary: { fail: 1 }, results }, null, 2));
  }
  process.exit(1);
});
