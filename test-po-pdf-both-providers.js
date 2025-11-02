/**
 * Test Purchase Order Email with PDF Attachment - Both Providers
 * Tests AWS SES and Zoho Mail with PDF attachments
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

const vendorEmail = 'claretoptions@gmail.com';
const senderEmail = fullConfig.ses.fromEmail; // po@backyardlandscapesupply.com

// Sample Purchase Order data (matching the structure used in the app)
const samplePO = {
  poNumber: 'PO-PDF-TEST-002',
  date: new Date().toISOString(),
  vendor: 'Claret Options',
  items: [
    { item: 'Test Product 1', sku: 'SKU001', qty: 10, rate: 25.50 },
    { item: 'Test Product 2', sku: 'SKU002', qty: 5, rate: 45.00 },
    { item: 'Test Product 3', sku: 'SKU003', qty: 3, rate: 75.25 }
  ],
  subtotal: 720.75,
  tax: 72.08,
  total: 792.83,
  notes: 'This is a test purchase order with PDF attachment. Please review all items carefully.',
  paymentTerms: 'Net 30',
  warehouse: '1',
  status: 'Pending'
};

const warehouses = [{ id: '1', name: 'Main Warehouse' }];
const vendor = {
  name: 'Claret Options',
  email: vendorEmail,
  phone: '(555) 123-4567'
};

// Simple PDF generation function (mimics what the frontend does)
// For actual testing, this would use jsPDF in browser, but for Node test we'll create a minimal PDF
function generateMinimalPDFBase64() {
  // Create a minimal valid PDF structure
  // In production, this uses jsPDF which generates proper PDFs
  // This is just for testing the attachment mechanism
  const pdfContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj
2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj
3 0 obj
<<
/Type /Page
/Parent 2 0 R
/Resources <<
/Font <<
/F1 <<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
>>
>>
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj
4 0 obj
<<
/Length 100
>>
stream
BT
/F1 12 Tf
100 700 Td
(Purchase Order PO-PDF-TEST-002) Tj
0 -20 Td
(Test PDF Attachment) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000295 00000 n
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
425
%%EOF`;
  
  // Convert to base64
  return Buffer.from(pdfContent).toString('base64');
}

// Generate email HTML
function generatePOEmailHTML(po, vendor) {
  const itemsHtml = po.items.map(item => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${item.item}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.sku}</td>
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
          </div>
          <div style="text-align: right;">
            <p style="margin: 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Date</p>
            <p style="margin: 4px 0 0 0; font-size: 16px; color: #111827;">${new Date(po.date).toLocaleDateString()}</p>
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 12px; text-align: left;">Item</th>
              <th style="padding: 12px; text-align: center;">SKU</th>
              <th style="padding: 12px; text-align: center;">Qty</th>
              <th style="padding: 12px; text-align: right;">Rate</th>
              <th style="padding: 12px; text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="text-align: right; margin-top: 24px;">
          <div style="display: inline-block; min-width: 300px;">
            <div style="display: flex; justify-content: space-between; padding: 12px; background: #f3f4f6; border-radius: 8px;">
              <span style="font-size: 18px; font-weight: 600;">Total:</span>
              <span style="font-size: 18px; font-weight: 600; color: #3b82f6;">$${po.total.toFixed(2)}</span>
            </div>
          </div>
        </div>
        ${po.notes ? `
          <div style="margin-top: 32px; padding: 16px; background: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 4px;">
            <p style="margin: 0; color: #92400e; font-size: 14px;"><strong>Notes:</strong></p>
            <p style="margin: 8px 0 0 0; color: #78350f; font-size: 14px;">${po.notes}</p>
          </div>
        ` : ''}
      </div>
      <div style="background: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0; color: #6b7280; font-size: 12px;">Please see attached PDF for complete Purchase Order details.</p>
      </div>
    </div>
  `;
}

async function testProvider(providerName, config) {
  const testId = `PDF-${providerName.toUpperCase()}-${Date.now()}`;
  const pdfBase64 = generateMinimalPDFBase64();
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Testing ${providerName.toUpperCase()} with PDF Attachment`);
  console.log('='.repeat(60));
  console.log(`📧 To (Vendor): ${vendorEmail}`);
  console.log(`📋 CC (Sender): ${senderEmail}`);
  console.log(`📄 PO Number: ${samplePO.poNumber}`);
  console.log(`📎 PDF Size: ${Math.round(pdfBase64.length / 1024)}KB`);
  console.log(`🆔 Test ID: ${testId}`);
  console.log('='.repeat(60) + '\n');

  const emailMessage = `Dear ${vendor.name},\n\nPlease find attached Purchase Order ${samplePO.poNumber}.\n\nPayment Terms: ${samplePO.paymentTerms}\nTotal Amount: $${samplePO.total.toFixed(2)}\n\nThank you for your business.\n\nBest regards,\nWoo Inventory Team`;

  const emailData = {
    to: vendorEmail,
    cc: senderEmail,
    subject: `Purchase Order ${samplePO.poNumber} - ${providerName} PDF Test`,
    htmlBody: `
      <div style="font-family: Arial, sans-serif; padding: 20px; background: #f9fafb;">
        <div style="background: white; padding: 24px; border-radius: 8px; margin-bottom: 20px;">
          ${emailMessage.split('\n').map(line => `<p style="margin: 8px 0; color: #374151;">${line}</p>`).join('')}
        </div>
        ${generatePOEmailHTML(samplePO, vendor)}
      </div>
    `,
    textBody: emailMessage,
    attachments: [{
      filename: `PO-${samplePO.poNumber}.pdf`,
      content: pdfBase64,
      contentType: 'application/pdf'
    }]
  };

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
      console.log(`   ✅ PDF attachment included`);
      console.log(`   ✅ Check both inboxes for PDF attachment`);
      return { success: true, testId, message: result.message, elapsed, messageId: result.messageId };
    } else {
      console.log(`❌ FAILED (${elapsed}ms): ${result.message}`);
      if (result.error) {
        console.log(`   ⚠️  Error: ${result.error}`);
      }
      return { success: false, testId, message: result.message, error: result.error, elapsed };
    }
  } catch (error) {
    console.log(`❌ ERROR: ${error.message}`);
    return { success: false, testId, error: error.message };
  }
}

async function runTests() {
  console.log('\n' + '='.repeat(60));
  console.log('🧪 Purchase Order PDF Attachment Test Suite');
  console.log('Testing Both AWS SES and Zoho Mail');
  console.log('='.repeat(60));

  // Check backend health
  try {
    const healthResponse = await fetch('http://localhost:3002/health');
    const healthData = await healthResponse.json();
    console.log('✅ Backend server is running\n');
  } catch (error) {
    console.log('❌ Backend server is NOT running');
    console.log('   Please start it with: cd backend && npm start\n');
    process.exit(1);
  }

  const results = {
    ses: null,
    zoho: null
  };

  // Test AWS SES
  console.log('🚀 Testing AWS SES with PDF attachment...\n');
  results.ses = await testProvider('AWS SES', fullConfig.ses);
  
  // Wait between tests
  await new Promise(resolve => setTimeout(resolve, 3000));

  // Test Zoho Mail
  console.log('\n🚀 Testing Zoho Mail with PDF attachment...\n');
  results.zoho = await testProvider('Zoho Mail', fullConfig.zoho);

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
      if (results.ses.messageId) {
        console.log(`   Message ID: ${results.ses.messageId}`);
      }
    } else {
      console.log(`   Error: ${results.ses.error || results.ses.message}`);
    }
  }
  
  if (results.zoho) {
    const status = results.zoho.success ? '✅ PASSED' : '❌ FAILED';
    console.log(`Zoho Mail: ${status}`);
    if (results.zoho.success) {
      console.log(`   Test ID: ${results.zoho.testId}`);
      console.log(`   Response time: ${results.zoho.elapsed}ms`);
      if (results.zoho.messageId) {
        console.log(`   Message ID: ${results.zoho.messageId}`);
      }
    } else {
      console.log(`   Error: ${results.zoho.error || results.zoho.message}`);
    }
  }

  console.log('\n💡 Next Steps:');
  console.log(`   1. Check ${vendorEmail} inbox - should have 2 emails with PDF attachments`);
  console.log(`   2. Check ${senderEmail} inbox (CC) - should have 2 emails with PDF attachments`);
  console.log(`   3. Verify PDF attachments open correctly`);
  console.log(`   4. Confirm PDF contains PO #${samplePO.poNumber} details`);
  console.log('\n' + '='.repeat(60) + '\n');

  // Exit with appropriate code
  const allPassed = results.ses?.success && results.zoho?.success;
  process.exit(allPassed ? 0 : 1);
}

// Run tests
runTests().catch(error => {
  console.error('\n💥 Fatal error:', error);
  process.exit(1);
});
