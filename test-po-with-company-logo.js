/**
 * Test Purchase Order Email with PDF (Company Logo & Styling)
 * Run: node test-po-with-company-logo.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// jsPDF import for Node.js (needs to be loaded dynamically)
const jsPDFModule = await import('jspdf');
const jsPDF = (jsPDFModule.default || jsPDFModule.jsPDF || jsPDFModule);
await import('jspdf-autotable');

const API_URL = 'http://localhost:3002/api/send-email';

// Load config
const configPath = path.join(__dirname, 'test-email-config.json');
if (!fs.existsSync(configPath)) {
  console.error('❌ test-email-config.json not found!');
  process.exit(1);
}

const fullConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
// Use SES by default, can switch to zoho
const config = fullConfig.ses || fullConfig.zoho;

if (!config) {
  console.error('❌ Email configuration not found');
  process.exit(1);
}

// Test settings - you can add a logo base64 here if you want
const settings = {
  general: {
    companyName: 'Backyard Landscape Supply',
    companyWebsite: 'https://backyardlandscapesupply.com',
    companyLogo: '' // Add base64 logo here if you want to test with logo
  }
};

const vendor = {
  name: 'Claret Options',
  email: 'claretoptions@gmail.com',
  phone: '+1 (555) 123-4567'
};

const warehouses = [{ 
  id: '1', 
  name: 'Main Warehouse',
  address: '123 Main St',
  city: 'Your City',
  state: 'Your State',
  zip: '12345'
}];

const samplePO = {
  poNumber: '22-00206',
  date: new Date().toISOString(),
  vendor: vendor.name,
  items: [
    { id: '1', item: 'Premium Mulch', sku: 'MULCH-001', qty: 50, rate: 25.50 },
    { id: '2', item: 'Garden Soil', sku: 'SOIL-002', qty: 30, rate: 45.00 },
    { id: '3', item: 'Decorative Stone', sku: 'STONE-003', qty: 20, rate: 85.00 }
  ],
  subtotal: 3975.00,
  tax: 397.50,
  total: 4372.50,
  notes: 'Please deliver to Main Warehouse. Contact us if you have any questions about delivery timing.',
  paymentTerms: 'Net 30',
  warehouse: '1',
  status: 'Pending'
};

// Format currency helper
function formatCurrency(amount, includeSymbol = true) {
  const formatted = Math.abs(amount).toFixed(2);
  return includeSymbol ? `$${formatted}` : formatted;
}

// Generate PDF using the same logic as utils/pdf.ts
function generatePOPDFBase64(po, warehouses, settings, vendor) {
  const jsPDFConstructor = jsPDF.default || jsPDF;
  const doc = new jsPDFConstructor();
  
  // Company colors matching email template
  const primaryColor = [59, 130, 246]; // #3b82f6
  const textColor = [17, 24, 39]; // #111827
  const grayColor = [107, 114, 128]; // #6b7280
  const lightGray = [243, 244, 246]; // #f3f4f6
  
  let currentY = 20;
  
  // Company Information Header
  const companyName = settings?.general?.companyName || 'Woo Inventory';
  const companyWebsite = settings?.general?.websiteUrl || '';
  
  // Company Logo (if available)
  let logoAdded = false;
  if (settings?.general?.companyLogo) {
    try {
      const logoData = settings.general.companyLogo;
      if (logoData.startsWith('data:image')) {
        const match = logoData.match(/data:image\/(\w+);base64/);
        const imgFormat = match ? match[1].toUpperCase() : 'PNG';
        
        try {
          const logoWidth = 50;
          const logoHeight = 18;
          doc.addImage(logoData, imgFormat, 20, currentY, logoWidth, logoHeight);
          logoAdded = true;
          currentY += logoHeight + 8;
        } catch (e) {
          console.warn('Logo image failed to load in PDF:', e.message);
          logoAdded = false;
        }
      }
    } catch (e) {
      console.warn('Error processing logo for PDF:', e.message);
      logoAdded = false;
    }
  }
  
  // Company details section
  if (!logoAdded) {
    currentY += 5;
  }
  
  doc.setFontSize(14);
  doc.setTextColor(...textColor);
  doc.setFont(undefined, 'bold');
  doc.text(companyName, 20, currentY);
  
  currentY += 6;
  if (companyWebsite) {
    doc.setFontSize(9);
    doc.setTextColor(...grayColor);
    doc.setFont(undefined, 'normal');
    doc.text(companyWebsite, 20, currentY);
    currentY += 6;
  }
  
  currentY += 8;
  
  // Blue header background
  doc.setFillColor(...primaryColor);
  doc.rect(0, currentY, 210, 25, 'F');
  
  // Purchase Order Title
  currentY += 18;
  doc.setFontSize(24);
  doc.setTextColor(255, 255, 255);
  doc.setFont(undefined, 'bold');
  doc.text('Purchase Order', 105, currentY, { align: 'center' });
  
  currentY += 6;
  doc.setFontSize(10);
  doc.setTextColor(224, 231, 255); // #e0e7ff - light blue
  doc.setFont(undefined, 'normal');
  doc.text(`PO #${po.poNumber}`, 105, currentY, { align: 'center' });
  
  currentY += 15;
  
  // PO Details Section
  // Left side - Vendor Information
  const vendorInfoY = currentY;
  doc.setFontSize(8);
  doc.setTextColor(...grayColor);
  doc.text('VENDOR', 20, vendorInfoY);
  
  doc.setFontSize(12);
  doc.setTextColor(...textColor);
  doc.setFont(undefined, 'bold');
  doc.text(vendor?.name || po.vendor, 20, vendorInfoY + 6);
  
  if (vendor?.email || vendor?.phone) {
    doc.setFontSize(10);
    doc.setTextColor(...grayColor);
    doc.setFont(undefined, 'normal');
    let vendorDetailY = vendorInfoY + 12;
    if (vendor?.email) {
      doc.text(vendor.email, 20, vendorDetailY);
      vendorDetailY += 5;
    }
    if (vendor?.phone) {
      doc.text(vendor.phone, 20, vendorDetailY);
    }
  }
  
  // Right side - PO Date
  doc.setFontSize(8);
  doc.setTextColor(...grayColor);
  doc.text('DATE', 140, vendorInfoY);
  
  doc.setFontSize(10);
  doc.setTextColor(...textColor);
  doc.setFont(undefined, 'normal');
  doc.text(new Date(po.date).toLocaleDateString(), 140, vendorInfoY + 6);
  
  currentY = vendorInfoY + 20;
  
  // Items Table
  const tableData = po.items.map(item => [
    item.item || '',
    item.sku || '',
    item.qty.toString(),
    formatCurrency(item.rate, false),
    formatCurrency(item.qty * item.rate, false)
  ]);
  
  doc.autoTable({
    startY: currentY,
    head: [['Item', 'SKU', 'Qty', 'Rate', 'Amount']],
    body: tableData,
    theme: 'grid',
    headStyles: { 
      fillColor: lightGray,
      textColor: [55, 65, 81], // #374151
      fontSize: 8,
      fontStyle: 'bold'
    },
    styles: { 
      fontSize: 9,
      textColor: textColor
    },
    columnStyles: {
      0: { cellWidth: 60 },
      1: { cellWidth: 40, halign: 'center' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 30, halign: 'right' },
      4: { cellWidth: 30, halign: 'right' }
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251] // #f9fafb
    }
  });
  
  // Totals Section
  const finalY = doc.lastAutoTable.finalY + 15;
  
  const totalsX = 140;
  let totalsY = finalY;
  
  doc.setFontSize(9);
  doc.setTextColor(...grayColor);
  
  doc.text('Subtotal:', totalsX, totalsY, { align: 'right' });
  doc.setTextColor(...textColor);
  doc.setFont(undefined, 'bold');
  doc.text(formatCurrency(po.subtotal), 180, totalsY, { align: 'right' });
  
  totalsY += 6;
  doc.setTextColor(...grayColor);
  doc.setFont(undefined, 'normal');
  doc.text('Tax:', totalsX, totalsY, { align: 'right' });
  doc.setTextColor(...textColor);
  doc.setFont(undefined, 'bold');
  doc.text(formatCurrency(po.tax), 180, totalsY, { align: 'right' });
  
  // Total with background highlight
  totalsY += 10;
  doc.setFillColor(...lightGray);
  doc.roundedRect(totalsX - 40, totalsY - 8, 80, 12, 3, 3, 'F');
  
  doc.setFontSize(12);
  doc.setTextColor(...textColor);
  doc.setFont(undefined, 'bold');
  doc.text('Total:', totalsX, totalsY, { align: 'right' });
  doc.setTextColor(...primaryColor);
  doc.text(formatCurrency(po.total), 180, totalsY, { align: 'right' });
  
  totalsY += 15;
  
  // Payment Terms and Warehouse
  if (po.paymentTerms || po.warehouse) {
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(0.5);
    doc.line(20, totalsY - 5, 190, totalsY - 5);
    
    totalsY += 5;
    
    doc.setFontSize(9);
    doc.setTextColor(...grayColor);
    doc.setFont(undefined, 'normal');
    
    if (po.paymentTerms) {
      doc.text(`Payment Terms: ${po.paymentTerms}`, 20, totalsY);
      totalsY += 6;
    }
    
    if (po.warehouse) {
      const warehouse = warehouses.find(w => w.id === po.warehouse);
      if (warehouse) {
        doc.text(`Warehouse: ${warehouse.name}`, 20, totalsY);
      }
    }
  }
  
  // Notes Section
  if (po.notes) {
    totalsY += 10;
    
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(245, 158, 11);
    doc.setLineWidth(1);
    doc.roundedRect(20, totalsY - 8, 170, 20, 3, 3, 'FD');
    
    doc.setFontSize(9);
    doc.setTextColor(146, 64, 14);
    doc.setFont(undefined, 'bold');
    doc.text('Notes:', 25, totalsY);
    
    doc.setFont(undefined, 'normal');
    doc.setTextColor(120, 53, 15);
    
    const notesLines = doc.splitTextToSize(po.notes, 160);
    doc.text(notesLines, 25, totalsY + 7);
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  const footerY = pageHeight - 15;
  
  doc.setFontSize(8);
  doc.setTextColor(...grayColor);
  doc.setFont(undefined, 'normal');
  doc.text(`Generated by ${companyName}`, 20, footerY);
  doc.text(new Date().toLocaleString(), 190, footerY, { align: 'right' });
  
  // Return base64 without data URI prefix
  const dataUri = doc.output('datauristring');
  return dataUri.split(',')[1];
}

// Generate email HTML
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
          <tbody>
            ${itemsHtml}
          </tbody>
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
      </div>
    </div>
  `;
}

async function sendTestEmail() {
  console.log('🧪 Testing Purchase Order Email with Updated PDF (Company Logo & Styling)');
  console.log('='.repeat(70));
  console.log(`📧 Provider: ${config.provider || 'ses'}`);
  console.log(`📬 From: ${config.fromName} <${config.fromEmail}>`);
  console.log(`📨 To (Vendor): ${vendor.email}`);
  console.log(`📋 CC: ${config.fromEmail}`);
  console.log(`📄 PO Number: ${samplePO.poNumber}`);
  console.log(`💼 Company: ${settings.general.companyName}`);
  console.log('='.repeat(70));
  console.log('\n📎 Generating PDF with company branding...\n');

  // Generate PDF
  const pdfBase64 = generatePOPDFBase64(samplePO, warehouses, settings, vendor);
  const pdfSizeKB = Math.round(pdfBase64.length / 1024);
  console.log(`✅ PDF generated: ${pdfSizeKB}KB`);

  // Generate email HTML
  const emailMessage = `Dear ${vendor.name},\n\nPlease find attached Purchase Order ${samplePO.poNumber}.\n\nPayment Terms: ${samplePO.paymentTerms}\nTotal Amount: $${samplePO.total.toFixed(2)}\n\nThank you for your business.\n\nBest regards,\n${settings.general.companyName} Team`;

  const emailData = {
    to: vendor.email,
    cc: config.fromEmail,
    subject: `Purchase Order ${samplePO.poNumber}`,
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

  console.log('\n📤 Sending email via backend API...');
  console.log(`🌐 API URL: ${API_URL}\n`);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        config: {
          provider: config.provider || 'ses',
          fromEmail: config.fromEmail,
          fromName: config.fromName,
          sesRegion: config.sesRegion,
          sesAccessKeyId: config.sesAccessKeyId,
          sesSecretAccessKey: config.sesSecretAccessKey,
          zohoSmtpHost: config.zohoSmtpHost,
          zohoSmtpPort: config.zohoSmtpPort,
          zohoUsername: config.zohoUsername,
          zohoPassword: config.zohoPassword
        },
        emailData
      })
    });

    const result = await response.json();

    if (result.success) {
      console.log('\n✅ Email sent successfully!');
      console.log(`📧 Message: ${result.message}`);
      console.log(`\n📬 Check your inbox at: ${vendor.email}`);
      console.log(`📋 And CC inbox at: ${config.fromEmail}`);
      console.log('\n🎉 PDF attachment includes:');
      console.log('   ✓ Company name and website');
      console.log('   ✓ Professional blue header');
      console.log('   ✓ Styled tables and formatting');
      console.log('   ✓ All PO details');
    } else {
      console.error('\n❌ Email failed to send');
      console.error(`Error: ${result.error || result.message}`);
    }
  } catch (error) {
    console.error('\n❌ Error sending email:', error.message);
    console.error('\n💡 Make sure:');
    console.error('   1. Backend server is running: cd backend && npm start');
    console.error('   2. Backend has jsPDF installed: cd backend && npm install jspdf jspdf-autotable');
  }
}

// Run the test
sendTestEmail().catch(console.error);

