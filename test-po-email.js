/**
 * Test Purchase Order Email with CC to sender
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_URL = 'http://localhost:3002/api/send-email';

// Load config
const configPath = path.join(__dirname, 'test-email-config.json');
const fullConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// Test with Zoho (since we confirmed it works)
const config = fullConfig.zoho;
const vendorEmail = 'claretoptions@gmail.com';
const senderEmail = config.fromEmail; // po@backyardlandscapesupply.com

// Sample Purchase Order data
const samplePO = {
  poNumber: 'PO-TEST-001',
  date: new Date().toISOString(),
  vendor: 'Claret Options',
  items: [
    { item: 'Test Product 1', qty: 10, rate: 25.50 },
    { item: 'Test Product 2', qty: 5, rate: 45.00 }
  ],
  subtotal: 480.00,
  tax: 48.00,
  total: 528.00,
  notes: 'This is a test purchase order email',
  paymentTerms: 'Net 30',
  warehouse: 'Main Warehouse'
};

const vendor = {
  name: 'Claret Options',
  email: vendorEmail,
  phone: '(555) 123-4567'
};

// Generate PO email HTML (simplified version)
function generatePOEmail(po, vendor) {
  const itemsHtml = po.items.map(item => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${item.item}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.qty}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${item.rate.toFixed(2)}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${(item.qty * item.rate).toFixed(2)}</td>
    </tr>
  `).join('');

  return `
    <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%); padding: 32px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">Purchase Order</h1>
        <p style="color: #e0e7ff; margin: 8px 0 0 0; font-size: 14px;">PO #${po.poNumber}</p>
      </div>
      
      <div style="padding: 32px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 24px;">
          <div>
            <p style="margin: 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Vendor</p>
            <p style="margin: 4px 0 0 0; font-size: 18px; font-weight: 600; color: #111827;">${vendor.name}</p>
            <p style="margin: 4px 0 0 0; color: #6b7280; font-size: 14px;">${vendor.email}</p>
            <p style="margin: 2px 0 0 0; color: #6b7280; font-size: 14px;">${vendor.phone}</p>
          </div>
          <div style="text-align: right;">
            <p style="margin: 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Date</p>
            <p style="margin: 4px 0 0 0; font-size: 16px; color: #111827;">${new Date(po.date).toLocaleDateString()}</p>
          </div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 12px; text-align: left; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Item</th>
              <th style="padding: 12px; text-align: center; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Qty</th>
              <th style="padding: 12px; text-align: right; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Rate</th>
              <th style="padding: 12px; text-align: right; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="text-align: right; margin-top: 24px;">
          <div style="display: inline-block; min-width: 300px;">
            <div style="display: flex; justify-content: space-between; padding: 12px 0; background: #f3f4f6; padding: 12px; border-radius: 8px;">
              <span style="font-size: 18px; font-weight: 600;">Total:</span>
              <span style="font-size: 18px; font-weight: 600; color: #3b82f6;">$${po.total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

const testId = `PO-TEST-${Date.now()}`;
const emailMessage = 'Please review and confirm this purchase order. This is a test email.';

const fullHtmlBody = `
  <div style="font-family: Arial, sans-serif; padding: 20px; background: #f9fafb;">
    <div style="background: white; padding: 24px; border-radius: 8px; margin-bottom: 20px;">
      ${emailMessage.split('\n').map(line => `<p style="margin: 8px 0; color: #374151;">${line}</p>`).join('')}
    </div>
    ${generatePOEmail(samplePO, vendor)}
  </div>
`;

const emailData = {
  to: vendorEmail,
  cc: senderEmail, // CC sender so they get a copy
  subject: `Purchase Order ${samplePO.poNumber} - Test`,
  htmlBody: fullHtmlBody,
  textBody: emailMessage
};

console.log('🧪 Testing Purchase Order Email with CC');
console.log('='.repeat(60));
console.log(`📧 To (Vendor): ${vendorEmail}`);
console.log(`📋 CC (Sender Copy): ${senderEmail}`);
console.log(`📄 PO Number: ${samplePO.poNumber}`);
console.log(`🆔 Test ID: ${testId}`);
console.log('='.repeat(60) + '\n');

try {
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

  const result = await response.json();
  
  console.log('📊 Response:');
  console.log(`   Status: ${response.status}`);
  console.log(`   Success: ${result.success ? '✅ YES' : '❌ NO'}`);
  console.log(`   Message: ${result.message}`);
  
  if (result.messageId) {
    console.log(`   Message ID: ${result.messageId}`);
  }
  
  if (result.error) {
    console.log(`   Error: ${result.error}`);
  }
  
  console.log('\n✅ Next Steps:');
  console.log(`   1. Check ${vendorEmail} inbox (vendor should receive email)`);
  console.log(`   2. Check ${senderEmail} inbox (you should receive a CC copy)`);
  console.log(`   3. Both emails should contain PO #${samplePO.poNumber}`);
  console.log(`\n💡 Test ID: ${testId}\n`);
  
} catch (error) {
  console.error('❌ Error:', error.message);
}
