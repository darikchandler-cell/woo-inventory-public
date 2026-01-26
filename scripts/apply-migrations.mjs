#!/usr/bin/env node
/* eslint-disable no-console */
import { existsSync, readFileSync, readdirSync } from 'fs';
import { neon } from '@neondatabase/serverless';
import path from 'path';

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const env = {};
  const content = readFileSync(filePath, 'utf-8');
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

const migrationsDir = 'database';
if (!existsSync(migrationsDir)) {
  console.error(`Migrations directory not found at ${migrationsDir}`);
  process.exit(1);
}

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

const migrationFiles = readdirSync(migrationsDir)
  .filter((file) => file.startsWith('migration_') && file.endsWith('.sql'))
  .sort();

if (migrationFiles.length === 0) {
  console.log('No migration files found.');
  process.exit(0);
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

for (const file of migrationFiles) {
  const fullPath = path.join(migrationsDir, file);
  const sqlText = readFileSync(fullPath, 'utf-8');
  const statements = splitSqlStatements(sqlText);

  console.log(`Applying ${file} (${statements.length} statements)...`);
  for (const statement of statements) {
    try {
      await executeStatement(sql, statement);
    } catch (error) {
      console.error(`Migration failed in ${file}:`, error.message || error);
      console.error('Failed statement:', statement.substring(0, 200));
      process.exit(1);
    }
  }
  console.log(`✅ Applied ${file}`);
}
