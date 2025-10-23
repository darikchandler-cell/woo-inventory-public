import React, { useState } from 'react';
import { toast } from 'sonner@2.0.3';
import { useData } from './DataContext';
import { UploadIcon, PlusIcon, EmailIcon, DocumentIcon, InfoIcon, CheckIcon, EditIcon, TrashIcon, ClipboardIcon, SearchIcon, CloseIcon } from './Icons';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { speakPOEmailSuccess, speakPOEmailFailure } from '../utils/audio';
import { formatCurrency, formatNumber } from '../utils/formatting';

export default function PurchaseOrders() {
  const { 
    purchaseOrders, 
    products, 
    vendors, 
    warehouses,
    addPurchaseOrder, 
    updatePurchaseOrder, 
    deletePurchaseOrder,
    receivePurchaseOrder,
    searchQuery,
    currentUser
  } = useData();
  
  const [showCreatePO, setShowCreatePO] = useState(false);
  const [showEditPO, setShowEditPO] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [currentPO, setCurrentPO] = useState<any>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  
  // Form State
  const [poForm, setPoForm] = useState({
    poNumber: `22-${String(purchaseOrders.length + 206).padStart(5, '0')}`,
    vendor: '',
    date: new Date().toISOString().split('T')[0],
    paymentTerms: 'Net 30',
    warehouse: warehouses[0]?.id || '1',
    notes: ''
  });

  const [poItems, setPoItems] = useState<any[]>([
    { id: '1', productId: '', item: '', sku: '', qty: 1, rate: 0, tax: 0 }
  ]);

  // Filter POs based on search
  const filteredPOs = purchaseOrders.filter(po => {
    const activeSearch = mobileSearchQuery || searchQuery;
    if (!activeSearch) return true;
    const search = activeSearch.toLowerCase();
    return (
      po.poNumber.toLowerCase().includes(search) ||
      po.vendor.toLowerCase().includes(search) ||
      po.status.toLowerCase().includes(search)
    );
  });

  const handleProductSelect = (itemId: string, productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setPoItems(poItems.map(item => 
        item.id === itemId 
          ? { ...item, productId, item: product.name, sku: product.sku, rate: product.buyPrice, qty: product.reorderLevel || 1 }
          : item
      ));
    }
  };

  const updateLineItem = (itemId: string, field: string, value: any) => {
    setPoItems(poItems.map(item => 
      item.id === itemId ? { ...item, [field]: value } : item
    ));
  };

  const addLineItem = () => {
    setPoItems([...poItems, {
      id: Date.now().toString(),
      productId: '',
      item: '',
      sku: '',
      qty: 1,
      rate: 0,
      tax: 0
    }]);
  };

  const removeLineItem = (itemId: string) => {
    if (poItems.length > 1) {
      setPoItems(poItems.filter(item => item.id !== itemId));
    }
  };

  const calculateSubtotal = () => {
    return poItems.reduce((sum, item) => sum + (item.qty * item.rate), 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const totalTax = poItems.reduce((sum, item) => sum + item.tax, 0);
    return subtotal + totalTax;
  };

  const handleCreatePO = () => {
    if (!poForm.vendor || poItems.some(item => !item.productId)) {
      toast.error('Please fill in all required fields');
      return;
    }

    const subtotal = calculateSubtotal();
    const tax = poItems.reduce((sum, item) => sum + item.tax, 0);
    const total = calculateTotal();

    const now = new Date().toISOString();
    addPurchaseOrder({
      poNumber: poForm.poNumber,
      vendor: poForm.vendor,
      date: poForm.date,
      items: poItems,
      paymentTerms: poForm.paymentTerms,
      warehouse: poForm.warehouse,
      status: 'Pending',
      paid: false,
      subtotal,
      tax,
      total,
      notes: poForm.notes,
      createdBy: currentUser?.name || 'Admin User',
      createdAt: now
    });

    toast.success(`Purchase Order ${poForm.poNumber} created successfully!`, {
      description: `Total: ${formatCurrency(total)}`
    });

    // Reset form
    setShowCreatePO(false);
    const nextPO = parseInt(poForm.poNumber.split('-')[1]) + 1;
    setPoForm({
      poNumber: `22-${String(nextPO).padStart(5, '0')}`,
      vendor: '',
      date: new Date().toISOString().split('T')[0],
      paymentTerms: 'Net 30',
      warehouse: warehouses[0]?.id || '1',
      notes: ''
    });
    setPoItems([{ id: '1', productId: '', item: '', sku: '', qty: 1, rate: 0, tax: 0 }]);
  };

  const handleEditPO = () => {
    if (!currentPO) return;

    const subtotal = calculateSubtotal();
    const tax = poItems.reduce((sum, item) => sum + item.tax, 0);
    const total = calculateTotal();

    const now = new Date().toISOString();
    updatePurchaseOrder(currentPO.id, {
      vendor: poForm.vendor,
      date: poForm.date,
      items: poItems,
      paymentTerms: poForm.paymentTerms,
      warehouse: poForm.warehouse,
      subtotal,
      tax,
      total,
      notes: poForm.notes,
      updatedBy: currentUser?.name || 'Admin User',
      updatedAt: now
    });

    toast.success('Purchase Order updated successfully!');
    setShowEditPO(false);
    setCurrentPO(null);
  };

  const handleDeletePO = (po: any) => {
    if (window.confirm(`Are you sure you want to delete PO ${po.poNumber}? This action cannot be undone.`)) {
      deletePurchaseOrder(po.id);
      toast.success('Purchase Order deleted successfully');
    }
  };

  const handleReceivePO = (po: any) => {
    if (po.status === 'Delivered') {
      toast.info('This PO has already been received');
      return;
    }

    if (window.confirm(`Mark PO ${po.poNumber} as received? This will update inventory.`)) {
      receivePurchaseOrder(po.id);
      toast.success('PO received and inventory updated!', {
        description: `${po.items.length} item(s) added to ${warehouses.find(w => w.id === po.warehouse)?.name}`
      });
    }
  };

  const handleMarkPaid = (po: any) => {
    updatePurchaseOrder(po.id, { paid: !po.paid });
    toast.success(po.paid ? 'Marked as unpaid' : 'Marked as paid');
  };

  const handleSendEmail = (po: any) => {
    setCurrentPO(po);
    setShowEmailModal(true);
    setEmailSent(false);
  };

  const sendEmail = async () => {
    setIsSendingEmail(true);
    
    try {
      // Simulate email sending delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Simulate random failure (10% chance) for demo purposes
      // Remove this in production
      const shouldFail = Math.random() < 0.1;
      
      if (shouldFail) {
        throw new Error('Email delivery failed');
      }
      
      setIsSendingEmail(false);
      setEmailSent(true);
      
      // Success voice feedback
      speakPOEmailSuccess(currentPO.vendor);
      
      toast.success('Email sent successfully!', {
        description: `This PO has been successfully sent to ${currentPO.vendor}`
      });
      
      // Close modal after showing success animation
      setTimeout(() => {
        setShowEmailModal(false);
        setEmailSent(false);
      }, 1500);
    } catch (error) {
      setIsSendingEmail(false);
      
      // Failure voice feedback
      speakPOEmailFailure(currentPO.vendor);
      
      toast.error('Email failed to send', {
        description: `Failed to send to ${currentPO.vendor}. Please try again.`
      });
      
      // Close modal after error
      setTimeout(() => {
        setShowEmailModal(false);
      }, 2000);
    }
  };

  const openEditModal = (po: any) => {
    setCurrentPO(po);
    setPoForm({
      poNumber: po.poNumber,
      vendor: po.vendor,
      date: po.date,
      paymentTerms: po.paymentTerms,
      warehouse: po.warehouse,
      notes: po.notes || ''
    });
    setPoItems(po.items);
    setShowEditPO(true);
  };

  const handleGeneratePDF = (po: any) => {
    toast.info('Generating PDF...', { description: 'Download will start shortly' });
    
    try {
      const doc = new jsPDF();
      
      // Header
      doc.setFontSize(20);
      doc.setTextColor(59, 130, 246);
      doc.text('PURCHASE ORDER', 20, 20);
      
      // PO Details
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(`PO Number: ${po.poNumber}`, 20, 35);
      doc.text(`Date: ${new Date(po.date).toLocaleDateString()}`, 20, 42);
      doc.text(`Vendor: ${po.vendor}`, 20, 49);
      doc.text(`Payment Terms: ${po.paymentTerms}`, 20, 56);
      doc.text(`Warehouse: ${warehouses.find(w => w.id === po.warehouse)?.name || 'N/A'}`, 20, 63);
      doc.text(`Status: ${po.status}`, 20, 70);
      
      // Items Table
      const tableData = po.items.map((item: any) => [
        item.item,
        item.sku,
        item.qty.toString(),
        formatCurrency(item.rate, false),
        formatCurrency(item.qty * item.rate, false)
      ]);
      
      (doc as any).autoTable({
        startY: 80,
        head: [['Item', 'SKU', 'Qty', 'Rate', 'Amount']],
        body: tableData,
        theme: 'grid',
        headStyles: { fillColor: [59, 130, 246] },
        styles: { fontSize: 9 }
      });
      
      // Totals
      const finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(10);
      doc.text(`Subtotal: ${formatCurrency(po.subtotal)}`, 140, finalY);
      doc.text(`Tax: ${formatCurrency(po.tax)}`, 140, finalY + 7);
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text(`Total: ${formatCurrency(po.total)}`, 140, finalY + 17);
      
      // Notes
      if (po.notes) {
        doc.setFontSize(9);
        doc.setFont(undefined, 'normal');
        doc.text('Notes:', 20, finalY + 30);
        doc.text(po.notes, 20, finalY + 37, { maxWidth: 170 });
      }
      
      // Footer
      doc.setFontSize(8);
      doc.setTextColor(128, 128, 128);
      doc.text('Generated by Woo Inventory', 20, 280);
      doc.text(new Date().toLocaleString(), 140, 280);
      
      // Save
      doc.save(`PO-${po.poNumber}.pdf`);
      toast.success('PDF generated successfully!');
    } catch (error) {
      console.error('PDF generation error:', error);
      toast.error('Failed to generate PDF');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px', position: 'relative' }}>
            Purchase Orders
            <button
              className="mobile-search-icon-btn"
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
              aria-label="Search purchase orders"
              style={{
                display: 'none',
                background: 'rgba(59, 130, 246, 0.15)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                borderRadius: '8px',
                padding: '6px 8px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                marginLeft: 'auto'
              }}
            >
              <SearchIcon size={18} color="#60a5fa" />
            </button>
          </h1>
          <p>Create and manage purchase orders to vendors</p>
        </div>
        
        <div className="page-actions">
          <button 
            className="btn btn-secondary" 
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            onClick={() => toast.info('Import feature coming soon')}
            title="Import PO from CSV or Excel"
          >
            <UploadIcon size={16} />
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setShowCreatePO(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <PlusIcon size={16} />
            Create Purchase Order
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      {mobileSearchOpen && (
        <div 
          className="mobile-search-bar"
          style={{
            display: 'none',
            margin: '0 0 16px 0',
            padding: '12px',
            background: 'rgba(30, 41, 59, 0.6)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            borderRadius: '12px',
            position: 'relative'
          }}
        >
          <div style={{ position: 'relative' }}>
            <input 
              type="text" 
              placeholder="Search POs by number, vendor, or status..." 
              value={mobileSearchQuery}
              onChange={(e) => setMobileSearchQuery(e.target.value)}
              autoFocus
              style={{
                width: '100%',
                padding: '10px 40px 10px 12px',
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: '#f1f5f9',
                fontSize: '14px',
                outline: 'none'
              }}
            />
            {mobileSearchQuery && (
              <button 
                onClick={() => setMobileSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'rgba(51, 65, 85, 0.6)',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '6px',
                  transition: 'all 0.2s'
                }}
                aria-label="Clear search"
              >
                <CloseIcon size={14} color="#cbd5e1" />
              </button>
            )}
          </div>
          <div style={{ 
            marginTop: '8px', 
            fontSize: '12px', 
            color: '#94a3b8',
            textAlign: 'center'
          }}>
            {mobileSearchQuery && `Found ${filteredPOs.length} purchase orders`}
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>PO Number</th>
              <th>Vendor</th>
              <th>Date</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Payment</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredPOs.map((po) => (
              <tr key={po.id}>
                <td>
                  <strong 
                    style={{ 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis', 
                      whiteSpace: 'nowrap',
                      display: 'block',
                      maxWidth: '120px',
                      cursor: 'pointer'
                    }} 
                    title="Click to view full PO number"
                    onClick={() => {
                      toast.info('PO Number', { 
                        description: po.poNumber,
                        duration: 4000 
                      });
                    }}
                  >
                    {po.poNumber}
                  </strong>
                </td>
                <td 
                  style={{ 
                    maxWidth: '180px', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis', 
                    whiteSpace: 'nowrap',
                    cursor: 'pointer'
                  }} 
                  title="Click to view full vendor name"
                  onClick={() => {
                    if (po.vendor.length > 20) {
                      toast.info('Vendor', { 
                        description: po.vendor,
                        duration: 4000 
                      });
                    }
                  }}
                >
                  {po.vendor}
                </td>
                <td>{new Date(po.date).toLocaleDateString()}</td>
                <td>{formatCurrency(po.total)}</td>
                <td>
                  <span className={
                    po.status === 'Delivered' ? 'badge badge-success' :
                    po.status === 'Confirmed' ? 'badge badge-info' :
                    po.status === 'Cancelled' ? 'badge badge-error' :
                    'badge badge-warning'
                  }>
                    {po.status}
                  </span>
                </td>
                <td>
                  <button
                    onClick={() => handleMarkPaid(po)}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 500,
                      background: po.paid ? 'rgba(16, 185, 129, 0.1)' : 'rgba(251, 191, 36, 0.1)',
                      color: po.paid ? '#10b981' : '#fbbf24',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    {po.paid ? 'Paid' : 'Unpaid'}
                  </button>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {po.status !== 'Delivered' && (
                      <button
                        onClick={() => handleReceivePO(po)}
                        className="icon-button"
                        style={{ padding: '6px 12px', fontSize: '13px' }}
                        title="Mark as received"
                      >
                        <CheckIcon size={14} />
                        Receive
                      </button>
                    )}
                    <button
                      onClick={() => openEditModal(po)}
                      className="icon-button"
                      title="Edit Purchase Order"
                    >
                      <EditIcon size={14} />
                    </button>
                    <button
                      onClick={() => handleSendEmail(po)}
                      className="icon-button"
                      title="Send Email to Vendor"
                    >
                      <EmailIcon size={14} />
                    </button>
                    <button
                      onClick={() => handleGeneratePDF(po)}
                      className="icon-button"
                      title="Download as PDF"
                    >
                      <DocumentIcon size={14} />
                    </button>
                    <button
                      onClick={() => handleDeletePO(po)}
                      className="icon-button delete"
                      title="Delete Purchase Order"
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View - Purchase Orders */}
      <div className="mobile-card-view">
        {filteredPOs.map((po) => (
          <div key={po.id} className="mobile-card">
            <div className="mobile-card-header">
              <div>
                <div className="mobile-card-title">
                  <ClipboardIcon size={14} color="#3b82f6" style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                  {po.poNumber}
                </div>
                <div className="mobile-card-subtitle">{po.vendor}</div>
              </div>
              <span className={
                po.status === 'Delivered' ? 'badge badge-success' :
                po.status === 'Confirmed' ? 'badge badge-info' :
                po.status === 'Cancelled' ? 'badge badge-error' :
                'badge badge-warning'
              } style={{ fontSize: '10px', padding: '2px 6px' }}>
                {po.status}
              </span>
            </div>
            
            <div className="mobile-card-body">
              <div className="mobile-card-row">
                <span className="mobile-card-label">Date</span>
                <span className="mobile-card-value">{new Date(po.date).toLocaleDateString()}</span>
              </div>
              <div className="mobile-card-row">
                <span className="mobile-card-label">Amount</span>
                <span className="mobile-card-value" style={{ fontWeight: 600, color: '#10b981' }}>
                  {formatCurrency(po.total)}
                </span>
              </div>
              <div className="mobile-card-row">
                <span className="mobile-card-label">Payment Status</span>
                <button
                  onClick={() => handleMarkPaid(po)}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 500,
                    background: po.paid ? 'rgba(16, 185, 129, 0.1)' : 'rgba(251, 191, 36, 0.1)',
                    color: po.paid ? '#10b981' : '#fbbf24',
                    border: 'none',
                    cursor: 'pointer'
                  }}
                >
                  {po.paid ? 'Paid' : 'Unpaid'}
                </button>
              </div>
            </div>
            
            <div className="mobile-card-actions">
              {po.status !== 'Delivered' && (
                <button
                  onClick={() => handleReceivePO(po)}
                  className="btn btn-primary"
                  style={{ fontSize: '11px', padding: '6px 10px' }}
                >
                  <CheckIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                  Receive
                </button>
              )}
              <button
                onClick={() => openEditModal(po)}
                className="btn btn-secondary"
                style={{ fontSize: '11px', padding: '6px 10px' }}
              >
                <EditIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                Edit
              </button>
              <button
                onClick={() => handleSendEmail(po)}
                className="btn btn-secondary"
                style={{ fontSize: '11px', padding: '6px 10px' }}
              >
                <EmailIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                Email
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit PO Modal */}
      {(showCreatePO || showEditPO) && (
        <div className="modal-overlay" onClick={() => { setShowCreatePO(false); setShowEditPO(false); }}>
          <div className="modal" style={{ maxWidth: '1000px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{showCreatePO ? 'Create Purchase Order' : 'Edit Purchase Order'}</h2>
              <button className="modal-close" onClick={() => { setShowCreatePO(false); setShowEditPO(false); }}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">PO Number *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={poForm.poNumber}
                    disabled={showEditPO}
                    onChange={(e) => setPoForm({...poForm, poNumber: e.target.value})}
                    style={showEditPO ? { background: 'rgba(15, 23, 42, 0.5)', cursor: 'not-allowed' } : {}}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Date *</label>
                  <input
                    type="date"
                    className="form-input"
                    value={poForm.date}
                    onChange={(e) => setPoForm({...poForm, date: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Vendor *</label>
                  <select 
                    className="form-select"
                    value={poForm.vendor}
                    onChange={(e) => setPoForm({...poForm, vendor: e.target.value})}
                  >
                    <option value="">Select Vendor</option>
                    {vendors.map(vendor => (
                      <option key={vendor.id} value={vendor.name}>{vendor.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Payment Terms *</label>
                  <select 
                    className="form-select"
                    value={poForm.paymentTerms}
                    onChange={(e) => setPoForm({...poForm, paymentTerms: e.target.value})}
                  >
                    <option>Net 30</option>
                    <option>Net 15</option>
                    <option>Net 45</option>
                    <option>Net 60</option>
                    <option>Due on Receipt</option>
                    <option>COD</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Ship To Warehouse *</label>
                <select 
                  className="form-select"
                  value={poForm.warehouse}
                  onChange={(e) => setPoForm({...poForm, warehouse: e.target.value})}
                >
                  {warehouses.map(warehouse => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.name} - {warehouse.address}, {warehouse.city}, {warehouse.state}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Line Items *</span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={addLineItem}
                    style={{ fontSize: '13px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <PlusIcon size={14} />
                    Add Line
                  </button>
                </label>
                
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '12px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.2)' }}>
                        <th style={{ padding: '8px', textAlign: 'left', fontSize: '13px', color: '#94a3b8' }}>Product</th>
                        <th style={{ padding: '8px', textAlign: 'left', fontSize: '13px', color: '#94a3b8' }}>SKU</th>
                        <th style={{ padding: '8px', textAlign: 'left', fontSize: '13px', color: '#94a3b8', width: '80px' }}>Qty</th>
                        <th style={{ padding: '8px', textAlign: 'left', fontSize: '13px', color: '#94a3b8', width: '100px' }}>Rate</th>
                        <th style={{ padding: '8px', textAlign: 'left', fontSize: '13px', color: '#94a3b8', width: '80px' }}>Tax</th>
                        <th style={{ padding: '8px', textAlign: 'right', fontSize: '13px', color: '#94a3b8', width: '100px' }}>Amount</th>
                        <th style={{ padding: '8px', width: '40px' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {poItems.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.1)' }}>
                          <td style={{ padding: '8px' }}>
                            <select
                              className="form-select"
                              style={{ fontSize: '13px', minWidth: '200px' }}
                              value={item.productId}
                              onChange={(e) => handleProductSelect(item.id, e.target.value)}
                            >
                              <option value="">Select product...</option>
                              {products.map(product => (
                                <option key={product.id} value={product.id}>
                                  {product.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: '8px', fontSize: '13px', color: '#94a3b8' }}>
                            {item.sku}
                          </td>
                          <td style={{ padding: '8px' }}>
                            <input
                              type="number"
                              className="form-input"
                              style={{ fontSize: '13px', padding: '6px 8px' }}
                              value={item.qty}
                              onChange={(e) => updateLineItem(item.id, 'qty', parseInt(e.target.value) || 0)}
                              min="1"
                            />
                          </td>
                          <td style={{ padding: '8px' }}>
                            <input
                              type="number"
                              className="form-input"
                              style={{ fontSize: '13px', padding: '6px 8px' }}
                              value={item.rate}
                              onChange={(e) => updateLineItem(item.id, 'rate', parseFloat(e.target.value) || 0)}
                              step="0.01"
                            />
                          </td>
                          <td style={{ padding: '8px' }}>
                            <input
                              type="number"
                              className="form-input"
                              style={{ fontSize: '13px', padding: '6px 8px' }}
                              value={item.tax}
                              onChange={(e) => updateLineItem(item.id, 'tax', parseFloat(e.target.value) || 0)}
                              step="0.01"
                            />
                          </td>
                          <td style={{ padding: '8px', textAlign: 'right', fontSize: '14px', fontWeight: 600 }}>
                            {formatCurrency(item.qty * item.rate)}
                          </td>
                          <td style={{ padding: '8px' }}>
                            {poItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeLineItem(item.id)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#ef4444',
                                  cursor: 'pointer',
                                  fontSize: '18px'
                                }}
                              >
                                ✕
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: '16px', padding: '16px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '40px' }}>
                    <div>
                      <div style={{ fontSize: '13px', color: '#94a3b8' }}>Subtotal:</div>
                      <div style={{ fontSize: '18px', fontWeight: 600, marginTop: '4px' }}>
                        {formatCurrency(calculateSubtotal())}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', color: '#94a3b8' }}>Tax:</div>
                      <div style={{ fontSize: '18px', fontWeight: 600, marginTop: '4px' }}>
                        {formatCurrency(poItems.reduce((sum, item) => sum + item.tax, 0))}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', color: '#94a3b8' }}>Total:</div>
                      <div style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#3b82f6' }}>
                        {formatCurrency(calculateTotal())}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea
                  className="form-textarea"
                  placeholder="Add any additional notes..."
                  value={poForm.notes}
                  onChange={(e) => setPoForm({...poForm, notes: e.target.value})}
                  rows={3}
                ></textarea>
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => { setShowCreatePO(false); setShowEditPO(false); }}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={showCreatePO ? handleCreatePO : handleEditPO}>
                {showCreatePO ? 'Create Purchase Order' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Modal */}
      {showEmailModal && currentPO && (
        <div className="modal-overlay" onClick={() => setShowEmailModal(false)}>
          <div className="modal" style={{ maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Email Purchase Order</h2>
              <button className="modal-close" onClick={() => setShowEmailModal(false)}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="alert alert-info">
                Sending PO {currentPO.poNumber} to {currentPO.vendor}
              </div>

              <div className="form-group">
                <label className="form-label">To *</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="vendor@example.com"
                  defaultValue={vendors.find(v => v.name === currentPO.vendor)?.email || ''}
                />
              </div>

              <div className="form-group">
                <label className="form-label">CC</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="Optional CC addresses"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Subject</label>
                <input
                  type="text"
                  className="form-input"
                  defaultValue={`Purchase Order ${currentPO.poNumber}`}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Message</label>
                <textarea
                  className="form-textarea"
                  rows={6}
                  defaultValue={`Dear ${currentPO.vendor},\n\nPlease find attached Purchase Order ${currentPO.poNumber}.\n\nPayment Terms: ${currentPO.paymentTerms}\nTotal Amount: ${formatCurrency(currentPO.total)}\n\nThank you for your business.\n\nBest regards,\nWoo Inventory Team`}
                ></textarea>
              </div>
            </div>
            
            <div className="modal-footer">
              <button 
                className="btn btn-secondary" 
                onClick={() => setShowEmailModal(false)}
                disabled={isSendingEmail}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                onClick={sendEmail}
                disabled={isSendingEmail || emailSent}
                style={{
                  position: 'relative',
                  minWidth: '140px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                {isSendingEmail && (
                  <>
                    <div className="email-spinner"></div>
                    Sending...
                  </>
                )}
                {emailSent && (
                  <>
                    <div className="email-checkmark">✓</div>
                    Sent!
                  </>
                )}
                {!isSendingEmail && !emailSent && (
                  <>
                    <EmailIcon size={16} />
                    Send Email
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
