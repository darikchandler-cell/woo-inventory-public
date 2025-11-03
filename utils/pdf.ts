/**
 * PDF Generation Utilities for Purchase Orders
 */
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { formatCurrency } from './formatting';

/**
 * Generate Purchase Order PDF as base64 string for email attachments
 * Matches the email template styling with company logo and information
 */
export function generatePOPDFAsBase64(po: any, warehouses: any[], settings?: any, vendor?: any): string {
  const doc = new jsPDF();
  
  // Company colors matching email template
  const primaryColor = [59, 130, 246]; // #3b82f6
  const _darkBlue = [30, 64, 175]; // #1e40af
  const textColor = [17, 24, 39]; // #111827
  const grayColor = [107, 114, 128]; // #6b7280
  const lightGray = [243, 244, 246]; // #f3f4f6
  
  let currentY = 20;
  const leftMargin = 20;
  const rightColumnStart = 110;
  
  // Company Information - Left Column (only from settings, no defaults)
  const companyName = settings?.general?.companyName || '';
  const companyAddress = settings?.general?.companyAddress || '';
  const companyCity = settings?.general?.companyCity || '';
  const companyState = settings?.general?.companyState || '';
  const companyZip = settings?.general?.companyZip || '';
  const companyCountry = settings?.general?.companyCountry || '';
  const companyTaxId = settings?.general?.companyTaxId || '';
  const companyEmail = settings?.general?.companyEmail || settings?.email?.fromEmail || '';
  
  // Deliver To Information - Use warehouse from PO if available, otherwise use settings
  const warehouse = warehouses.find(w => w.id === po.warehouse);
  const deliverToName = warehouse?.name || settings?.general?.deliverToName || '';
  const deliverToAddress = warehouse?.address || settings?.general?.deliverToAddress || '';
  const deliverToCity = warehouse?.city || settings?.general?.deliverToCity || '';
  const deliverToState = warehouse?.state || settings?.general?.deliverToState || '';
  const deliverToZip = warehouse?.zip || settings?.general?.deliverToZip || '';
  const _deliverToCountry = warehouse?.country || settings?.general?.deliverToCountry || '';
  const deliverToTaxId = settings?.general?.deliverToTaxId || '';
  
  // Company Logo (if available) - try to add it
  let _logoAdded = false;
  if (settings?.general?.companyLogo) {
    try {
      const logoData = settings.general.companyLogo;
      if (logoData.startsWith('data:image')) {
        const match = logoData.match(/data:image\/(\w+);base64/);
        const imgFormat = match ? match[1].toUpperCase() : 'PNG';
        try {
          const logoWidth = 50;
          const logoHeight = 18;
          doc.addImage(logoData, imgFormat, leftMargin, currentY, logoWidth, logoHeight);
          _logoAdded = true;
          currentY += logoHeight + 8;
        } catch (e) {
          console.warn('Logo image failed to load in PDF:', e);
          _logoAdded = false;
        }
      }
    } catch (e) {
      console.warn('Error processing logo for PDF:', e);
          _logoAdded = false;
    }
  } else {
    // Logo placeholder box
    doc.setDrawColor(grayColor[0], grayColor[1], grayColor[2]);
    doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
    doc.roundedRect(leftMargin, currentY, 50, 18, 2, 2, 'FD');
    doc.setFontSize(8);
    doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
    doc.text('LOGO', leftMargin + 25, currentY + 11, { align: 'center' });
    _logoAdded = true;
    currentY += 18 + 8;
  }
  
  // Company Name (only if set)
  if (companyName) {
    doc.setFontSize(14);
    doc.setTextColor(textColor[0], textColor[1], textColor[2]);
    doc.setFont(undefined, 'bold');
    doc.text(companyName, leftMargin, currentY);
    currentY += 6;
  }
  
  // Company Address Block (only show fields that are set)
  doc.setFontSize(9);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.setFont(undefined, 'normal');
  
  if (companyTaxId) {
    doc.text(`Tax ID: ${companyTaxId}`, leftMargin, currentY);
    currentY += 5;
  }
  if (companyAddress) {
    doc.text(companyAddress, leftMargin, currentY);
    currentY += 5;
  }
  if (companyCity || companyState || companyZip) {
    const cityStateZip = [companyCity, companyState, companyZip].filter(Boolean).join(' ');
    if (cityStateZip) {
      doc.text(cityStateZip, leftMargin, currentY);
      currentY += 5;
    }
  }
  if (companyCountry) {
    doc.text(companyCountry, leftMargin, currentY);
    currentY += 5;
  }
  if (companyEmail) {
    doc.text(companyEmail, leftMargin, currentY);
    currentY += 5;
  }
  
  currentY += 8;
  
  // Right Column - Vendor Address and Deliver To
  const rightColumnY = 20;
  
  // Vendor Address Section
  let rightY = rightColumnY;
  doc.setFontSize(8);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('VENDOR ADDRESS', rightColumnStart, rightY);
  rightY += 6;
  
  doc.setFontSize(9);
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text(vendor?.name || po.vendor, rightColumnStart, rightY);
  rightY += 5;
  
  if (vendor?.address) {
    doc.text(vendor.address, rightColumnStart, rightY);
    rightY += 5;
  }
  if (vendor?.city && vendor?.state && vendor?.zip) {
    doc.text(`${vendor.city}`, rightColumnStart, rightY);
    rightY += 5;
    doc.text(`${vendor.state} ${vendor.zip}`, rightColumnStart, rightY);
    rightY += 5;
    if (vendor?.country) {
      doc.text(vendor.country, rightColumnStart, rightY);
      rightY += 5;
    }
  }
  
  rightY += 10;
  
  // Deliver To Section (only if at least name is set)
  if (deliverToName || deliverToAddress || deliverToTaxId) {
    doc.setFontSize(8);
    doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
    doc.setFont(undefined, 'bold');
    doc.text('DELIVER TO', rightColumnStart, rightY);
    rightY += 6;
    
    doc.setFontSize(9);
    doc.setTextColor(textColor[0], textColor[1], textColor[2]);
    doc.setFont(undefined, 'normal');
    
    if (deliverToName) {
      doc.text(deliverToName, rightColumnStart, rightY);
      rightY += 5;
    }
    if (deliverToTaxId) {
      doc.text(`Tax ID: ${deliverToTaxId}`, rightColumnStart, rightY);
      rightY += 5;
    }
    if (deliverToAddress) {
      doc.text(deliverToAddress, rightColumnStart, rightY);
      rightY += 5;
    }
    if (deliverToCity || deliverToState || deliverToZip) {
      const cityStateZip = [deliverToCity, deliverToState, deliverToZip].filter(Boolean).join(' ');
      if (cityStateZip) {
        doc.text(cityStateZip, rightColumnStart, rightY);
      }
    }
  }
  
  // PO Number and Date Header
  currentY += 5;
  
  // Blue gradient header background (simulated with solid blue)
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, currentY, 210, 30, 'F');
  
  // PO Number - Large and prominent
  currentY += 10;
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.setFont(undefined, 'bold');
  doc.text(`# ${po.poNumber}`, 105, currentY, { align: 'center' });
  
  // Purchase Order Title
  currentY += 8;
  doc.setFontSize(16);
  doc.setTextColor(224, 231, 255); // #e0e7ff - light blue
  doc.setFont(undefined, 'normal');
  doc.text('Purchase Order', 105, currentY, { align: 'center' });
  
  // Date below header
  currentY += 8;
  doc.setFontSize(10);
  doc.text(`Date: ${new Date(po.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, 105, currentY, { align: 'center' });
  
  currentY += 18;
  
  // Items Table
  const tableData = po.items.map((item: any) => [
    item.item || '',
    item.sku || '',
    item.qty.toString(),
    formatCurrency(item.rate, false),
    formatCurrency(item.qty * item.rate, false)
  ]);
  
  (doc as any).autoTable({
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
      0: { cellWidth: 60 }, // Item
      1: { cellWidth: 40, halign: 'center' }, // SKU
      2: { cellWidth: 20, halign: 'center' }, // Qty
      3: { cellWidth: 30, halign: 'right' }, // Rate
      4: { cellWidth: 30, halign: 'right' } // Amount
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251] // #f9fafb
    }
  });
  
  // Totals Section
  const finalY = (doc as any).lastAutoTable.finalY + 15;
  
  // Subtotal and Tax
  doc.setFontSize(9);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  
  const totalsX = 140;
  let totalsY = finalY;
  
  doc.text('Subtotal:', totalsX, totalsY, { align: 'right' });
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text(formatCurrency(po.subtotal), 180, totalsY, { align: 'right' });
  
  totalsY += 6;
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text('Tax:', totalsX, totalsY, { align: 'right' });
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text(formatCurrency(po.tax), 180, totalsY, { align: 'right' });
  
  // Total with background highlight
  totalsY += 10;
  doc.setFillColor(lightGray[0], lightGray[1], lightGray[2]);
  doc.roundedRect(totalsX - 40, totalsY - 8, 80, 12, 3, 3, 'F');
  
  doc.setFontSize(12);
  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('Total:', totalsX, totalsY, { align: 'right' });
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.text(formatCurrency(po.total), 180, totalsY, { align: 'right' });
  
  totalsY += 15;
  
  // Payment Terms and Warehouse
  if (po.paymentTerms || po.warehouse) {
    doc.setDrawColor(229, 231, 235); // #e5e7eb
    doc.setLineWidth(0.5);
    doc.line(20, totalsY - 5, 190, totalsY - 5);
    
    totalsY += 5;
    
    doc.setFontSize(9);
    doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
    doc.setFont(undefined, 'normal');
    
    if (po.paymentTerms) {
      doc.text(`Payment Terms: ${po.paymentTerms}`, 20, totalsY);
      totalsY += 6;
    }
    
    if (po.warehouse) {
      const warehouse = warehouses.find((w: any) => w.id === po.warehouse);
      if (warehouse) {
        doc.text(`Warehouse: ${warehouse.name}`, 20, totalsY);
      }
    }
  }
  
  // Notes Section
  if (po.notes) {
    totalsY += 10;
    
    // Notes box with background
    doc.setFillColor(254, 243, 199); // #fef3c7
    doc.setDrawColor(245, 158, 11); // #f59e0b
    doc.setLineWidth(1);
    doc.roundedRect(20, totalsY - 8, 170, 20, 3, 3, 'FD');
    
    doc.setFontSize(9);
    doc.setTextColor(146, 64, 14); // #92400e
    doc.setFont(undefined, 'bold');
    doc.text('Notes:', 25, totalsY);
    
    doc.setFont(undefined, 'normal');
    doc.setTextColor(120, 53, 15); // #78350f
    
    // Split notes into multiple lines if needed
    const notesLines = doc.splitTextToSize(po.notes, 160);
    doc.text(notesLines, 25, totalsY + 7);
  }
  
  // Footer
  const pageHeight = doc.internal.pageSize.height;
  const footerY = pageHeight - 15;
  
  doc.setFontSize(8);
  doc.setTextColor(grayColor[0], grayColor[1], grayColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text(`Generated by ${companyName}`, 20, footerY);
  doc.text(new Date().toLocaleString(), 190, footerY, { align: 'right' });
  
  // Return as base64 string
  return doc.output('datauristring');
}

/**
 * Generate Purchase Order PDF and return base64 string without data URI prefix
 * For email attachments
 */
export function generatePOPDFBase64(po: any, warehouses: any[], settings?: any, vendor?: any): string {
  const dataUri = generatePOPDFAsBase64(po, warehouses, settings, vendor);
  // Extract just the base64 part (remove data:application/pdf;base64, prefix)
  return dataUri.split(',')[1];
}

/**
 * Generate Purchase Order PDF and return as data URL
 * For downloading (existing functionality)
 */
export function generatePOPDF(po: any, warehouses: any[], settings?: any, vendor?: any): void {
  const base64 = generatePOPDFAsBase64(po, warehouses, settings, vendor);
  // Alternative: trigger download
  const link = document.createElement('a');
  link.href = base64;
  link.download = `PO-${po.poNumber}.pdf`;
  link.click();
}
