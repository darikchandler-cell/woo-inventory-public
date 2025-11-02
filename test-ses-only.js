/**
 * Test AWS SES Only
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_URL = 'http://localhost:3002/api/send-email';

// Load config
const configPath = path.join(__dirname, 'test-email-config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const testId = `TEST-SES-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

const emailData = {
  to: config.ses.fromEmail,
  subject: 'AWS SES Test - Woo Inventory',
  htmlBody: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #3b82f6;">AWS SES Integration Test</h2>
      <p>This is a test email sent via <strong>AWS SES</strong> to verify the integration is working.</p>
      <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0;"><strong>Provider:</strong> AWS SES (Simple Email Service)</p>
        <p style="margin: 8px 0 0 0;"><strong>Region:</strong> us-west-2</p>
        <p style="margin: 8px 0 0 0;"><strong>Timestamp:</strong> ${new Date().toLocaleString()}</p>
        <p style="margin: 8px 0 0 0;"><strong>Test ID:</strong> ${testId}</p>
      </div>
      <p style="color: #10b981; font-weight: 600;">✅ If you received this email, AWS SES integration is working correctly!</p>
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
      <p style="color: #6b7280; font-size: 12px;">
        This is a test email from Woo Inventory Management System.
      </p>
    </div>
  `,
  textBody: `AWS SES Integration Test\n\nThis is a test email sent via AWS SES to verify the integration is working.\n\nProvider: AWS SES (Simple Email Service)\nRegion: us-west-2\nTimestamp: ${new Date().toLocaleString()}\nTest ID: ${testId}\n\nIf you received this email, AWS SES integration is working correctly!`
};

console.log('🧪 Sending AWS SES Test Email...');
console.log(`📧 To: ${emailData.to}`);
console.log(`🆔 Test ID: ${testId}`);
console.log(`🌍 Region: ${config.ses.sesRegion}\n`);

try {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      config: config.ses,
      emailData
    })
  });

  const result = await response.json();
  
  console.log('\n📊 Response:');
  console.log(`   Status: ${response.status}`);
  console.log(`   Success: ${result.success ? '✅ YES' : '❌ NO'}`);
  console.log(`   Message: ${result.message}`);
  
  if (result.messageId) {
    console.log(`   Message ID: ${result.messageId}`);
  }
  
  if (result.error) {
    console.log(`   Error: ${result.error}`);
  }
  
  console.log(`\n✅ Test ID to look for in your email: ${testId}`);
  console.log('📬 Check your inbox (and spam folder) for the test email\n');
  
} catch (error) {
  console.error('❌ Error:', error.message);
}
