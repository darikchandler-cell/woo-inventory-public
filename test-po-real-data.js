/**
 * Test Purchase Order Email with PDF Attachment - Real Data
 * Uses actual demo data structure matching the UI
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

// Use REAL purchase order data from demo (PO #22-00201)
const realPO = {
  id: '1',
  poNumber: '22-00201',
  vendor: 'TechPro Supplies',
  date: '2025-01-15',
  items: [
    {
      id: '1',
      productId: '1',
      item: 'Premium Widget Pro',
      sku: 'WIDGET-PRO',
      qty: 100,
      rate: 45.00,
      tax: 0
    },
    {
      id: '2',
      productId: '4',
      item: 'UltraFast Adapter',
      sku: 'ADAPT-UF200',
      qty: 200,
      rate: 18.50,
      tax: 0
    }
  ],
  paymentTerms: 'Net 30',
  warehouse: '1',
  status: 'Pending',
  paid: false,
  subtotal: 8200.00,
  tax: 0,
  total: 8200.00,
  notes: 'Regular monthly restock - please process promptly'
};

const warehouses = [
  {
    id: '1',
    name: 'Main Warehouse',
    address: '1250 Industrial Parkway',
    city: 'Los Angeles',
    state: 'CA',
    zip: '90021',
    country: 'USA'
  }
];

const vendor = {
  id: '1',
  name: 'TechPro Supplies',
  email: vendorEmail, // Override with test email
  phone: '+1 (555) 234-5678',
  address: '456 Vendor Lane',
  city: 'San Francisco',
  state: 'CA',
  zip: '94102',
  country: 'USA'
};

// Import the actual PDF generation utility (will need to adapt for Node.js test)
// For this test, we'll note that PDF generation happens client-side in the actual UI
// But we'll use the same data structure

// Generate email HTML using the actual utility structure
function generatePOEmailHTML(po, vendor) {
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
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="text-align: right; margin-top: 24px;">
          <div style="display: inline-block; min-width: 300px;">
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
              <span style="color: #6b7280;">Subtotal:</span>
              <span style="font-weight: 500;">$${po.subtotal.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
              <span style="color: #6b7280;">Tax:</span>
              <span style="font-weight: 500;">$${po.tax.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 12px 0; background: #f3f4f6; margin-top: 8px; padding: 12px; border-radius: 8px;">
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
        <div style="margin-top: 32px; padding-top: 24px; border-top: 2px solid #e5e7eb;">
          <p style="color: #6b7280; font-size: 14px; margin: 0;">Payment Terms: ${po.paymentTerms}</p>
          <p style="color: #6b7280; font-size: 14px; margin: 8px 0 0 0;">Warehouse: ${warehouses.find(w => w.id === po.warehouse)?.name || 'N/A'}</p>
        </div>
      </div>
      <div style="background: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0; color: #6b7280; font-size: 12px;">Please see attached PDF for complete Purchase Order details.</p>
      </div>
    </div>
  `;
}

// For testing, we'll create a PDF that matches the UI format
// In actual UI, this uses jsPDF with autoTable - same structure
function generatePOPDFBase64() {
  // Note: In the actual UI, this uses utils/pdf.ts with jsPDF
  // For this test, we create a valid PDF with the same structure
  // The UI will generate proper PDFs with jsPDF when you test there
  
  // Create a proper PDF structure matching the UI format
  // Header: PURCHASE ORDER, PO Number, Date, Vendor, Payment Terms, Warehouse, Status
  // Table: Item, SKU, Qty, Rate, Amount
  // Totals: Subtotal, Tax, Total
  // Notes if present
  
  const pdfContent = Buffer.from(`%PDF-1.4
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
/BaseFont /Helvetica-Bold
>>
/F2 <<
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
/Length 400
>>
stream
BT
/F1 20 Tf
20 750 Td
(PURCHASE ORDER) Tj
0 -25 Td
/F2 10 Tf
(PO Number: ${realPO.poNumber}) Tj
0 -15 Td
(Date: ${new Date(realPO.date).toLocaleDateString()}) Tj
0 -15 Td
(Vendor: ${realPO.vendor}) Tj
0 -15 Td
(Payment Terms: ${realPO.paymentTerms}) Tj
0 -15 Td
(Warehouse: Main Warehouse) Tj
0 -15 Td
(Status: ${realPO.status}) Tj
0 -25 Td
(Item: Premium Widget Pro) Tj
0 -15 Td
(SKU: WIDGET-PRO | Qty: 100 | Rate: $45.00 | Amount: $4500.00) Tj
0 -15 Td
(Item: UltraFast Adapter) Tj
0 -15 Td
(SKU: ADAPT-UF200 | Qty: 200 | Rate: $18.50 | Amount: $3700.00) Tj
0 -25 Td
(Subtotal: $${realPO.subtotal.toFixed(2)}) Tj
0 -15 Td
(Tax: $${realPO.tax.toFixed(2)}) Tj
0 -15 Td
/F1 12 Tf
(Total: $${realPO.total.toFixed(2)}) Tj
0 -25 Td
/F2 10 Tf
(Notes: ${realPO.notes}) Tj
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
695
%%EOF`).toString('base64');
  
  return pdfContent;
}

const pdfBase64 = generatePOPDFBase64();
const emailMessage = `Dear ${vendor.name},\n\nPlease find attached Purchase Order ${realPO.poNumber}.\n\nPayment Terms: ${realPO.paymentTerms}\nTotal Amount: $${realPO.total.toFixed(2)}\n\nThank you for your business.\n\nBest regards,\nWoo Inventory Team`;

async function testProvider(providerName, config) {
  const testId = `REAL-${providerName.toUpperCase()}-${Date.now()}`;
  
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Testing ${providerName.toUpperCase()} with Real PO Data & PDF`);
  console.log('='.repeat(60));
  console.log(`📄 PO Number: ${realPO.poNumber}`);
  console.log(`🏢 Vendor: ${realPO.vendor}`);
  console.log(`📦 Items: ${realPO.items.length} products`);
  realPO.items.forEach(item => {
    console.log(`   • ${item.item} (${item.sku}): ${item.qty} × $${item.rate.toFixed(2)} = $${(item.qty * item.rate).toFixed(2)}`);
  });
  console.log(`💰 Total: $${realPO.total.toFixed(2)}`);
  console.log(`📧 To (Vendor): ${vendorEmail}`);
  console.log(`📋 CC (Sender): ${senderEmail}`);
  console.log(`📎 PDF Attachment: PO-${realPO.poNumber}.pdf`);
  console.log(`🆔 Test ID: ${testId}`);
  console.log('='.repeat(60) + '\n');

  const emailData = {
    to: vendorEmail,
    cc: senderEmail,
    subject: `Purchase Order ${realPO.poNumber} - ${providerName} Test`,
    htmlBody: `
      <div style="font-family: Arial, sans-serif; padding: 20px; background: #f9fafb;">
        <div style="background: white; padding: 24px; border-radius: 8px; margin-bottom: 20px;">
          ${emailMessage.split('\n').map(line => `<p style="margin: 8px 0; color: #374151;">${line}</p>`).join('')}
        </div>
        ${generatePOEmailHTML(realPO, vendor)}
      </div>
    `,
    textBody: emailMessage,
    attachments: [{
      filename: `PO-${realPO.poNumber}.pdf`,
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
      console.log(`   ✅ Real PO data (${realPO.poNumber}) sent`);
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
  console.log('🧪 Purchase Order Email Test - REAL DATA');
  console.log('Using Actual Demo PO: 22-00201 (Premium Widget Pro, UltraFast Adapter)');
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
  console.log('🚀 Testing AWS SES with Real PO Data & PDF...\n');
  results.ses = await testProvider('AWS SES', fullConfig.ses);
  
  // Wait between tests
  await new Promise(resolve => setTimeout(resolve, 3000));

  // Test Zoho Mail
  console.log('\n🚀 Testing Zoho Mail with Real PO Data & PDF...\n');
  results.zoho = await testProvider('Zoho Mail', fullConfig.zoho);

  // Summary
  console.log(`\n${'='.repeat(60)}`);
  console.log('📊 Test Summary');
  console.log('='.repeat(60));
  console.log(`📄 Purchase Order: ${realPO.poNumber}`);
  console.log(`🏢 Vendor: ${realPO.vendor}`);
  console.log(`📦 Products: ${realPO.items.length} items (Premium Widget Pro, UltraFast Adapter)`);
  console.log(`💰 Total: $${realPO.total.toFixed(2)}`);
  
  if (results.ses) {
    const status = results.ses.success ? '✅ PASSED' : '❌ FAILED';
    console.log(`\nAWS SES: ${status}`);
    if (results.ses.success) {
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
    console.log(`\nZoho Mail: ${status}`);
    if (results.zoho.success) {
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
  console.log(`   3. Open PDF attachments - should show PO ${realPO.poNumber}`);
  console.log(`   4. Verify PDF contains: Premium Widget Pro (100 × $45.00) and UltraFast Adapter (200 × $18.50)`);
  console.log(`   5. Confirm total: $${realPO.total.toFixed(2)}`);
  console.log('\n📝 Note: In the actual UI, PDFs use jsPDF with autoTable for better formatting');
  console.log('   These test PDFs use the same data structure but simplified format');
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
