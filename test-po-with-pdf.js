/**
 * Test Purchase Order Email with PDF Attachment
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import jsPDF from 'jspdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_URL = 'http://localhost:3002/api/send-email';

// Load config
const configPath = path.join(__dirname, 'test-email-config.json');
const fullConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// Test with Zoho (simpler for testing)
const config = fullConfig.zoho;
const vendorEmail = 'claretoptions@gmail.com';
const senderEmail = config.fromEmail;

// Sample Purchase Order data
const samplePO = {
  poNumber: 'PO-PDF-TEST-001',
  date: new Date().toISOString(),
  vendor: 'Claret Options',
  items: [
    { item: 'Test Product 1', sku: 'SKU001', qty: 10, rate: 25.50 },
    { item: 'Test Product 2', sku: 'SKU002', qty: 5, rate: 45.00 }
  ],
  subtotal: 480.00,
  tax: 48.00,
  total: 528.00,
  notes: 'This is a test purchase order with PDF attachment',
  paymentTerms: 'Net 30',
  warehouse: '1',
  status: 'Pending'
};

const warehouses = [{ id: '1', name: 'Main Warehouse' }];

// Generate PDF
function generatePDF() {
  const doc = new jsPDF();
  
  doc.setFontSize(20);
  doc.setTextColor(59, 130, 246);
  doc.text('PURCHASE ORDER', 20, 20);
  
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(`PO Number: ${samplePO.poNumber}`, 20, 35);
  doc.text(`Date: ${new Date(samplePO.date).toLocaleDateString()}`, 20, 42);
  doc.text(`Vendor: ${samplePO.vendor}`, 20, 49);
  
  const tableData = samplePO.items.map(item => [
    item.item,
    item.sku,
    item.qty.toString(),
    `$${item.rate.toFixed(2)}`,
    `$${(item.qty * item.rate).toFixed(2)}`
  ]);
  
  doc.autoTable({
    startY: 60,
    head: [['Item', 'SKU', 'Qty', 'Rate', 'Amount']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [59, 130, 246] }
  });
  
  const finalY = doc.lastAutoTable.finalY + 10;
  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.text(`Total: $${samplePO.total.toFixed(2)}`, 140, finalY);
  
  // Get base64
  const dataUri = doc.output('datauristring');
  return dataUri.split(',')[1]; // Return just base64 part
}

const pdfBase64 = generatePDF();

const emailData = {
  to: vendorEmail,
  cc: senderEmail,
  subject: `Purchase Order ${samplePO.poNumber} - PDF Attachment Test`,
  htmlBody: `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      <h2>Purchase Order ${samplePO.poNumber}</h2>
      <p>Please find attached the Purchase Order PDF.</p>
      <p>Total Amount: $${samplePO.total.toFixed(2)}</p>
      <p>Payment Terms: ${samplePO.paymentTerms}</p>
    </div>
  `,
  textBody: `Purchase Order ${samplePO.poNumber}\n\nTotal Amount: $${samplePO.total.toFixed(2)}\nPayment Terms: ${samplePO.paymentTerms}`,
  attachments: [{
    filename: `PO-${samplePO.poNumber}.pdf`,
    content: pdfBase64,
    contentType: 'application/pdf'
  }]
};

console.log('🧪 Testing Purchase Order Email with PDF Attachment');
console.log('='.repeat(60));
console.log(`📧 To (Vendor): ${vendorEmail}`);
console.log(`📋 CC (Sender): ${senderEmail}`);
console.log(`📄 PO Number: ${samplePO.poNumber}`);
console.log(`📎 Attachment: PO-${samplePO.poNumber}.pdf (${Math.round(pdfBase64.length / 1024)}KB)`);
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
  console.log(`   1. Check ${vendorEmail} inbox - should have PDF attachment`);
  console.log(`   2. Check ${senderEmail} inbox (CC) - should also have PDF attachment`);
  console.log(`   3. Open the PDF attachment: PO-${samplePO.poNumber}.pdf`);
  console.log(`   4. Verify PDF contains all PO details\n`);
  
} catch (error) {
  console.error('❌ Error:', error.message);
}
