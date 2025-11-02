/**
 * Check AWS SES response details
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

const testId = `DEBUG-${Date.now()}`;

const emailData = {
  to: config.ses.fromEmail,
  subject: `AWS SES Debug Test - ${testId}`,
  htmlBody: `<h1>AWS SES Test</h1><p>Test ID: ${testId}</p><p>Time: ${new Date().toISOString()}</p>`,
  textBody: `AWS SES Test\nTest ID: ${testId}\nTime: ${new Date().toISOString()}`
};

console.log('🔍 Debugging AWS SES Response...\n');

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
  
  console.log('Full Response:');
  console.log(JSON.stringify(result, null, 2));
  console.log('\n📧 Test ID:', testId);
  console.log('📬 Email address:', emailData.to);
  console.log('\n💡 Note: Even if AWS SES returns success, there may be:');
  console.log('   - Delivery delays (can take a few minutes)');
  console.log('   - Email filtering at domain level');
  console.log('   - Spam folder placement');
  console.log('   - AWS SES quotas/sending limits');
  
} catch (error) {
  console.error('❌ Error:', error.message);
}
