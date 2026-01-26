#!/usr/bin/env node
/* eslint-disable no-console */
import { existsSync, readFileSync } from 'fs';
import { neon } from '@neondatabase/serverless';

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

const connectionString = (process.env.DATABASE_URL || process.env.VITE_DATABASE_URL || '').trim();
if (!connectionString) {
  console.error('DATABASE_URL not set. Add it to .env.local before running this script.');
  process.exit(1);
}

const schemaPath = 'database/schema.sql';
if (!existsSync(schemaPath)) {
  console.error(`Schema file not found at ${schemaPath}`);
  process.exit(1);
}

const schemaSql = readFileSync(schemaPath, 'utf-8');

function splitSqlStatements(sqlText) {
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let inDollar = false;
  for (let i = 0; i < sqlText.length; i += 1) {
    const char = sqlText[i];
    const next = sqlText[i + 1];

    if (!inSingle && !inDouble && char === '$' && next === '$') {
      inDollar = !inDollar;
      current += '$$';
      i += 1;
      continue;
    }

    if (!inDouble && !inDollar && char === "'" && sqlText[i - 1] !== '\\') {
      inSingle = !inSingle;
    } else if (!inSingle && !inDollar && char === '"' && sqlText[i - 1] !== '\\') {
      inDouble = !inDouble;
    }

    if (!inSingle && !inDouble && !inDollar && char === ';') {
      const trimmed = current.trim();
      if (trimmed) {
        statements.push(trimmed);
      }
      current = '';
      continue;
    }

    current += char;
  }

  const leftover = current.trim();
  if (leftover) {
    statements.push(leftover);
  }

  return statements;
}

const statements = splitSqlStatements(schemaSql);
if (statements.length === 0) {
  console.error('No SQL statements found in schema file.');
  process.exit(1);
}

const sql = neon(connectionString);

async function executeStatement(sqlClient, statement) {
  if (typeof sqlClient?.unsafe === 'function') {
    return sqlClient.unsafe(statement);
  }
  if (typeof sqlClient === 'function') {
    return sqlClient([statement]);
  }
  throw new Error('Neon client does not support raw SQL execution');
}

console.log(`Applying ${statements.length} statements from ${schemaPath}...`);

let applied = 0;
let skipped = 0;
for (const statement of statements) {
  try {
    await executeStatement(sql, statement);
    applied += 1;
  } catch (error) {
    const message = error?.message || String(error);
    if (message.includes('already exists')) {
      skipped += 1;
      continue;
    }
    console.error('Failed statement:', statement.substring(0, 200));
    console.error('Error:', message);
    process.exit(1);
  }
}

const total = statements.length;
console.log(`✅ Schema applied (${applied}/${total} statements, ${skipped} skipped).`);
