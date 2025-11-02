/**
 * Email Integration Test Script
 * Tests both AWS SES and Zoho Mail integrations
 * 
 * Usage:
 *   node test-email-integrations.js
 * 
 * Environment Variables (optional):
 *   SES_ACCESS_KEY_ID
 *   SES_SECRET_ACCESS_KEY
 *   SES_REGION
 *   SES_FROM_EMAIL
 *   ZOHO_USERNAME
 *   ZOHO_PASSWORD
 *   ZOHO_FROM_EMAIL
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_URL = 'http://localhost:3002/api/send-email';

// Try to load config from file
let fileConfig = null;
const configPath = path.join(__dirname, 'test-email-config.json');
if (fs.existsSync(configPath)) {
  try {
    fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    console.log('📁 Loaded config from test-email-config.json');
  } catch (error) {
    console.log('⚠️  Could not parse test-email-config.json:', error.message);
  }
}

// Test configuration - Can be overridden by environment variables or config file
const TEST_CONFIGS = {
  ses: {
    provider: 'ses',
    fromEmail: process.env.SES_FROM_EMAIL || fileConfig?.ses?.fromEmail || '',
    fromName: 'Woo Inventory Test',
    sesRegion: process.env.SES_REGION || fileConfig?.ses?.sesRegion || 'us-east-1',
    sesAccessKeyId: process.env.SES_ACCESS_KEY_ID || fileConfig?.ses?.sesAccessKeyId || '',
    sesSecretAccessKey: process.env.SES_SECRET_ACCESS_KEY || fileConfig?.ses?.sesSecretAccessKey || ''
  },
  zoho: {
    provider: 'zoho',
    fromEmail: process.env.ZOHO_FROM_EMAIL || process.env.ZOHO_USERNAME || fileConfig?.zoho?.fromEmail || fileConfig?.zoho?.zohoUsername || '',
    fromName: 'Woo Inventory Test',
    zohoSmtpHost: fileConfig?.zoho?.zohoSmtpHost || 'smtp.zoho.com',
    zohoSmtpPort: fileConfig?.zoho?.zohoSmtpPort || 587,
    zohoUsername: process.env.ZOHO_USERNAME || fileConfig?.zoho?.zohoUsername || '',
    zohoPassword: process.env.ZOHO_PASSWORD || fileConfig?.zoho?.zohoPassword || ''
  }
};

const testEmail = {
  to: '',  // Will be set to fromEmail for testing
  subject: 'Woo Inventory - Email Integration Test',
  htmlBody: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #3b82f6;">Email Integration Test</h2>
      <p>This is a test email to verify your email configuration is working correctly.</p>
      <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0;"><strong>Provider:</strong> {PROVIDER}</p>
        <p style="margin: 8px 0 0 0;"><strong>Timestamp:</strong> {TIMESTAMP}</p>
        <p style="margin: 8px 0 0 0;"><strong>Test ID:</strong> {TEST_ID}</p>
      </div>
      <p>If you received this email, your integration is working! ✅</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
      <p style="color: #6b7280; font-size: 12px;">
        This is a test email from Woo Inventory Management System.
      </p>
    </div>
  `,
  textBody: 'Email Integration Test\n\nThis is a test email to verify your email configuration is working correctly.\n\nIf you received this email, your integration is working!'
};

function generateTestId() {
  return `TEST-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
}

async function testProvider(providerName, config) {
  const testId = generateTestId();
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Testing ${providerName.toUpperCase()} Integration`);
  console.log('='.repeat(60));
  
  // Set recipient to fromEmail for testing
  const emailData = {
    ...testEmail,
    to: config.fromEmail || config.zohoUsername,
    htmlBody: testEmail.htmlBody
      .replace('{PROVIDER}', providerName === 'ses' ? 'AWS SES' : 'Zoho Mail')
      .replace('{TIMESTAMP}', new Date().toLocaleString())
      .replace('{TEST_ID}', testId)
  };

  console.log(`📧 Sending test email to: ${emailData.to}`);
  console.log(`🔧 Provider: ${config.provider}`);
  if (config.provider === 'ses') {
    console.log(`🌍 Region: ${config.sesRegion}`);
    console.log(`🔑 Access Key ID: ${config.sesAccessKeyId.substring(0, 8)}...`);
  } else {
    console.log(`📮 SMTP Host: ${config.zohoSmtpHost}:${config.zohoSmtpPort}`);
    console.log(`👤 Username: ${config.zohoUsername}`);
  }
  console.log(`🆔 Test ID: ${testId}`);

  try {
    const startTime = Date.now();
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        config,
        emailData
      })
    });

    const elapsed = Date.now() - startTime;
    const result = await response.json();
    
    if (result.success) {
      console.log(`✅ SUCCESS (${elapsed}ms): ${result.message}`);
      if (result.messageId) {
        console.log(`   📬 Message ID: ${result.messageId}`);
      }
      console.log(`   ✅ Check your inbox for test ID: ${testId}`);
      return { success: true, testId, message: result.message, elapsed };
    } else {
      console.log(`❌ FAILED (${elapsed}ms): ${result.message}`);
      if (result.error) {
        console.log(`   ⚠️  Error: ${result.error}`);
      }
      return { success: false, testId, message: result.message, error: result.error, elapsed };
    }
  } catch (error) {
    console.log(`❌ ERROR: ${error.message}`);
    if (error.code === 'ECONNREFUSED') {
      console.log(`   ⚠️  Make sure the backend server is running on port 3002`);
      console.log(`   💡 Start it with: cd backend && npm start`);
    }
    return { success: false, testId, error: error.message };
  }
}

async function checkBackendHealth() {
  try {
    const response = await fetch('http://localhost:3002/health', {
      signal: AbortSignal.timeout(5000)
    });
    const data = await response.json();
    console.log('✅ Backend server is running');
    console.log(`   Status: ${data.status}`);
    console.log(`   URL: http://localhost:3002`);
    return true;
  } catch (error) {
    console.log('❌ Backend server is NOT running');
    console.log(`   Error: ${error.message}`);
    console.log(`   💡 Please start it with: cd backend && npm start`);
    return false;
  }
}

async function runTests() {
  console.log('\n' + '='.repeat(60));
  console.log('🧪 Woo Inventory - Email Integration Test Suite');
  console.log('='.repeat(60));

  // Check if backend is running
  const backendRunning = await checkBackendHealth();
  if (!backendRunning) {
    console.log('\n⚠️  Please start the backend server and try again.');
    console.log('   Run: cd backend && npm start');
    process.exit(1);
  }

  const results = {
    ses: null,
    zoho: null
  };

  // Check which providers have credentials configured
  const hasSES = TEST_CONFIGS.ses.sesAccessKeyId && TEST_CONFIGS.ses.sesSecretAccessKey && TEST_CONFIGS.ses.fromEmail;
  const hasZoho = TEST_CONFIGS.zoho.zohoUsername && TEST_CONFIGS.zoho.zohoPassword && TEST_CONFIGS.zoho.fromEmail;

  if (!hasSES && !hasZoho) {
    console.log('\n⚠️  No credentials configured!');
    console.log('\n📝 To test email integrations, set environment variables:');
    console.log('   For AWS SES:');
    console.log('     export SES_ACCESS_KEY_ID="your-key"');
    console.log('     export SES_SECRET_ACCESS_KEY="your-secret"');
    console.log('     export SES_REGION="us-east-1"');
    console.log('     export SES_FROM_EMAIL="your-email@domain.com"');
    console.log('\n   For Zoho Mail:');
    console.log('     export ZOHO_USERNAME="your-email@zoho.com"');
    console.log('     export ZOHO_PASSWORD="your-password"');
    console.log('     export ZOHO_FROM_EMAIL="your-email@zoho.com"');
    console.log('\n   Or edit this script and add credentials directly to TEST_CONFIGS');
    process.exit(1);
  }

  console.log('\n🚀 Starting email integration tests...');
  console.log(`   Test time: ${new Date().toLocaleString()}`);

  // Test AWS SES if configured
  if (hasSES) {
    results.ses = await testProvider('AWS SES', TEST_CONFIGS.ses);
  } else {
    console.log('\n⏭️  Skipping AWS SES test (credentials not configured)');
  }

  // Small delay between tests
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Test Zoho if configured
  if (hasZoho) {
    results.zoho = await testProvider('Zoho Mail', TEST_CONFIGS.zoho);
  } else {
    console.log('\n⏭️  Skipping Zoho Mail test (credentials not configured)');
  }

  // Summary
  console.log(`\n${'='.repeat(60)}`);
  console.log('📊 Test Summary');
  console.log('='.repeat(60));
  
  if (results.ses) {
    const status = results.ses.success ? '✅ PASSED' : '❌ FAILED';
    console.log(`AWS SES: ${status}`);
    if (results.ses.success) {
      console.log(`   Test ID: ${results.ses.testId}`);
      console.log(`   Response time: ${results.ses.elapsed}ms`);
    } else {
      console.log(`   Error: ${results.ses.error || results.ses.message}`);
    }
  } else {
    console.log(`AWS SES: ⏭️  SKIPPED (no credentials)`);
  }
  
  if (results.zoho) {
    const status = results.zoho.success ? '✅ PASSED' : '❌ FAILED';
    console.log(`Zoho Mail: ${status}`);
    if (results.zoho.success) {
      console.log(`   Test ID: ${results.zoho.testId}`);
      console.log(`   Response time: ${results.zoho.elapsed}ms`);
    } else {
      console.log(`   Error: ${results.zoho.error || results.zoho.message}`);
    }
  } else {
    console.log(`Zoho Mail: ⏭️  SKIPPED (no credentials)`);
  }

  console.log('\n💡 Next Steps:');
  console.log('   1. Check your email inbox for test emails');
  console.log('   2. Look for emails with the Test ID shown above');
  console.log('   3. If you received the emails, both integrations are working! ✅');
  console.log('\n' + '='.repeat(60) + '\n');

  // Exit with appropriate code
  const allPassed = (results.ses?.success || !hasSES) && (results.zoho?.success || !hasZoho);
  process.exit(allPassed ? 0 : 1);
}

// Run tests
runTests().catch(error => {
  console.error('\n💥 Fatal error:', error);
  process.exit(1);
});
