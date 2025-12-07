/**
 * Generate and Save Purchase Order PDF
 * Run: node generate-test-pdf.js
 * Output: PO-22-00206-test.pdf
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// jsPDF import for Node.js
const jsPDFModule = await import('jspdf');
const jsPDF = (jsPDFModule.default || jsPDFModule.jsPDF || jsPDFModule);
await import('jspdf-autotable');

// Test settings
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
function generatePOPDF(po, warehouses, settings, vendor) {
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
  
  return doc;
}

console.log('📄 Generating Purchase Order PDF...');
console.log('='.repeat(60));
console.log(`📄 PO Number: ${samplePO.poNumber}`);
console.log(`💼 Company: ${settings.general.companyName}`);
console.log(`📋 Vendor: ${vendor.name}`);
console.log('='.repeat(60));
console.log('\n');

try {
  const doc = generatePOPDF(samplePO, warehouses, settings, vendor);
  
  // Save PDF to file
  const outputPath = path.join(__dirname, `PO-${samplePO.poNumber}-test.pdf`);
  doc.save(outputPath);
  
  console.log('✅ PDF generated successfully!');
  console.log(`📁 Saved to: ${outputPath}`);
  console.log(`📏 File size: ${Math.round(doc.output('arraybuffer').byteLength / 1024)}KB`);
  console.log('\n🎉 PDF includes:');
  console.log('   ✓ Company name and website');
  console.log('   ✓ Professional blue header');
  console.log('   ✓ Styled tables and formatting');
  console.log('   ✓ All PO details (items, totals, notes)');
  console.log('\n💡 Open the PDF file to view it!');
} catch (error) {
  console.error('❌ Error generating PDF:', error.message);
  console.error(error.stack);
  process.exit(1);
}


