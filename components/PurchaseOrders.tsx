import React, { useState, useMemo } from 'react';
import { toast } from 'sonner';
import { useData } from './DataContext';
import { getEmailSettings } from '../utils/settingsHelpers';
import { UploadIcon, PlusIcon, EmailIcon, DocumentIcon, CheckIcon, EditIcon, TrashIcon, ClipboardIcon, SearchIcon, CloseIcon } from './Icons';
// PDF generation moved to utils/pdf.ts - imports handled there
import { speakPOEmailSuccess, speakPOEmailFailure } from '../utils/audio';
import { formatCurrency } from '../utils/formatting';
import { devError, devWarn, devLog } from '../utils/logger';
import { SortableHeader } from './ui/SortableHeader';
import { sortRows, type SortDirection } from '../utils/sort';

type POSortField = 'poNumber' | 'vendor' | 'date' | 'total' | 'status' | 'paid';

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
    currentUser,
    settings
  } = useData();
  
  const [showCreatePO, setShowCreatePO] = useState(false);
  const [showEditPO, setShowEditPO] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [currentPO, setCurrentPO] = useState<any>(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [sortField, setSortField] = useState<POSortField>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const getEmailAuthHeader = () => {
    if (currentUser?.email) {
      return currentUser.email;
    }
    try {
      const session = localStorage.getItem('authToken') || localStorage.getItem('session_token');
      if (session) {
        const decoded = atob(session);
        const email = decoded.split(':')[0]?.trim();
        if (email) return email;
      }
    } catch {
      // ignore decode errors
    }
    devWarn('No user email found for email API authentication');
    return '';
  };
  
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

  const handleSort = (field: POSortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedPOs = useMemo(() => {
    return sortRows(filteredPOs, (po) => {
      switch (sortField) {
        case 'poNumber':
          return po.poNumber;
        case 'vendor':
          return po.vendor;
        case 'date':
          return new Date(po.date);
        case 'total':
          return po.total;
        case 'status':
          return po.status;
        case 'paid':
          return po.paid;
        default:
          return po.poNumber;
      }
    }, sortDirection);
  }, [filteredPOs, sortField, sortDirection]);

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
      createdBy: currentUser?.name || 'System',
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
      updatedBy: currentUser?.name || 'System',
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

  const handleReceivePO = async (po: any) => {
    if (po.status === 'Delivered') {
      toast.info('This PO has already been received');
      return;
    }

    if (window.confirm(`Mark PO ${po.poNumber} as received? This will update inventory.`)) {
      try {
        await receivePurchaseOrder(po.id);
        toast.success('PO received and inventory updated!', {
          description: `${po.items.length} item(s) added to ${warehouses.find(w => w.id === po.warehouse)?.name}`
        });
      } catch (error: any) {
        devError('Failed to receive PO:', error);
        toast.error('Failed to receive PO', {
          description: error.message || 'An error occurred while receiving the purchase order'
        });
      }
    }
  };

  const handleMarkPaid = (po: any) => {
    updatePurchaseOrder(po.id, { paid: !po.paid });
    toast.success(po.paid ? 'Marked as unpaid' : 'Marked as paid');
  };

  const handleSendEmail = (po: any) => {
    const vendor = vendors.find(v => v.name === po.vendor);
    setCurrentPO(po);
    setEmailTo(vendor?.email || '');
    setEmailSubject(`Purchase Order ${po.poNumber}`);
    setEmailMessage(`Dear ${po.vendor},\n\nPlease find attached Purchase Order ${po.poNumber}.\n\nPayment Terms: ${po.paymentTerms}\nTotal Amount: ${formatCurrency(po.total)}\n\nThank you for your business.\n\nBest regards,\nWoo Inventory Team`);
    setShowEmailModal(true);
    setEmailSent(false);
  };

  const sendEmail = async () => {
    if (!emailTo || !emailTo.includes('@')) {
      toast.error('Invalid email address', {
        description: 'Please enter a valid email address'
      });
      return;
    }

    if (!currentPO) return;

    setIsSendingEmail(true);
    
    try {
      const emailConfig = getEmailSettings(settings);
      
      if (!emailConfig.provider) {
        throw new Error('Email not configured. Please go to Settings → Email Configuration.');
      }

      // Generate PO email HTML
      const vendor = vendors.find(v => v.name === currentPO.vendor);
      
      // Generate PO PDF as base64 for attachment
      const { generatePOPDFBase64 } = await import('../utils/pdf');
      let pdfBase64: string | undefined;
      try {
        pdfBase64 = generatePOPDFBase64(currentPO, warehouses, settings, vendor);
      } catch (pdfError) {
        devWarn('PDF generation failed, sending email without attachment:', pdfError);
        toast.warning('PDF generation failed', {
          description: 'Email will be sent without PDF attachment'
        });
        // Continue without PDF if generation fails
      }
      const { generatePOEmail } = await import('../utils/email');
      const htmlBody = generatePOEmail(currentPO, vendor || { name: currentPO.vendor, email: emailTo, phone: '' }, settings, warehouses);
      
      // Combine user message with PO HTML
      const fullHtmlBody = `
        <div style="font-family: Arial, sans-serif; padding: 20px; background: #f9fafb;">
          <div style="background: white; padding: 24px; border-radius: 8px; margin-bottom: 20px;">
            ${emailMessage.split('\n').map(line => `<p style="margin: 8px 0; color: #374151;">${line}</p>`).join('')}
          </div>
          ${htmlBody}
        </div>
      `;

      // Determine if we're in production
      const isProduction = typeof window !== 'undefined' && 
        window.location.hostname !== 'localhost' && 
        window.location.hostname !== '127.0.0.1';
      
      // Determine API URL (use backend proxy in dev, Vercel API in prod)
      let apiUrl: string;
      if (isProduction) {
        // In production, always use relative URL
        apiUrl = '/api/send-email';
      } else {
        // In development, use VITE_PROXY_URL if set, otherwise localhost
        const envUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PROXY_URL);
        if (envUrl && envUrl.includes('/api/woocommerce-proxy')) {
          apiUrl = envUrl.replace('/api/woocommerce-proxy', '/api/send-email');
        } else {
          apiUrl = 'http://localhost:3001/api/send-email';
        }
      }
      
      // Try Vercel API endpoint if backend proxy doesn't work
      const fallbackApiUrl = '/api/send-email';

      const userEmail = getEmailAuthHeader();
      let response;
      try {
        response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Email': userEmail
          },
          body: JSON.stringify({
            config: {
              provider: emailConfig.provider,
              fromEmail: emailConfig.fromEmail,
              fromName: emailConfig.fromName,
              sesRegion: emailConfig.sesRegion,
              sesAccessKeyId: emailConfig.sesAccessKeyId,
              sesSecretAccessKey: emailConfig.sesSecretAccessKey,
              zohoSmtpHost: emailConfig.zohoSmtpHost,
              zohoSmtpPort: emailConfig.zohoSmtpPort,
              zohoUsername: emailConfig.zohoUsername,
              zohoPassword: emailConfig.zohoPassword
            },
            emailData: {
              to: emailTo,
              cc: emailConfig.fromEmail, // CC sender so they get a copy
              subject: emailSubject,
              htmlBody: fullHtmlBody,
              textBody: emailMessage,
              attachments: pdfBase64 ? [{
                filename: `PO-${currentPO.poNumber}.pdf`,
                content: pdfBase64,
                contentType: 'application/pdf'
              }] : undefined
            }
          })
        });
      } catch (err) {
        // Fallback to Vercel API
        devLog('Backend not available, trying Vercel API...');
        response = await fetch(fallbackApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Email': userEmail
          },
          body: JSON.stringify({
            config: {
              provider: emailConfig.provider,
              fromEmail: emailConfig.fromEmail,
              fromName: emailConfig.fromName,
              sesRegion: emailConfig.sesRegion,
              sesAccessKeyId: emailConfig.sesAccessKeyId,
              sesSecretAccessKey: emailConfig.sesSecretAccessKey,
              zohoSmtpHost: emailConfig.zohoSmtpHost,
              zohoSmtpPort: emailConfig.zohoSmtpPort,
              zohoUsername: emailConfig.zohoUsername,
              zohoPassword: emailConfig.zohoPassword
            },
            emailData: {
              to: emailTo,
              cc: emailConfig.fromEmail, // CC sender so they get a copy
              subject: emailSubject,
              htmlBody: fullHtmlBody,
              textBody: emailMessage,
              attachments: pdfBase64 ? [{
                filename: `PO-${currentPO.poNumber}.pdf`,
                content: pdfBase64,
                contentType: 'application/pdf'
              }] : undefined
            }
          })
        });
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `Email failed with status ${response.status}`);
      }

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || result.message || 'Email sending failed');
      }
      
      setIsSendingEmail(false);
      setEmailSent(true);
      
      // Success voice feedback
      speakPOEmailSuccess(currentPO.vendor);
      
      toast.success('Email sent successfully!', {
        description: `Purchase Order ${currentPO.poNumber} has been sent to ${emailTo}`
      });
      
      // Close modal after showing success animation
      setTimeout(() => {
        setShowEmailModal(false);
        setEmailSent(false);
      }, 2000);
    } catch (error: any) {
      setIsSendingEmail(false);
      
      // Failure voice feedback
      speakPOEmailFailure(currentPO.vendor);
      
      devError('Email send error:', error);
      toast.error('Email failed to send', {
        description: error.message || `Failed to send to ${emailTo}. Please check your email configuration in Settings.`,
        duration: 5000
      });
      
      // Close modal after error
      setTimeout(() => {
        setShowEmailModal(false);
      }, 3000);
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

  const handleGeneratePDF = async (po: any) => {
    toast.info('Generating PDF...', { description: 'Download will start shortly' });
    
    try {
      const { generatePOPDF } = await import('../utils/pdf');
      const vendor = vendors.find(v => v.name === po.vendor);
      generatePOPDF(po, warehouses, settings, vendor);
      toast.success('PDF generated successfully!');
    } catch (error) {
      devError('PDF generation error:', error);
      toast.error('Failed to generate PDF');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px', position: 'relative' }}>
            <ClipboardIcon size={24} color="var(--color-primary)" />
            Purchase Orders
            <button
              className="mobile-search-icon-btn"
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
              aria-label="Search purchase orders"
              style={{
                display: 'none',
                background: 'rgba(var(--color-primary-rgb), 0.15)',
                border: '1px solid rgba(var(--color-primary-rgb), 0.3)',
                borderRadius: '8px',
                padding: '6px 8px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                marginLeft: 'auto'
              }}
            >
              <SearchIcon size={18} color="var(--color-primary-light)" />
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
            background: 'rgba(var(--color-surface-rgb), 0.6)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(var(--color-border-rgb), 0.2)',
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
                <CloseIcon size={14} color="var(--color-text-secondary)" />
              </button>
            )}
          </div>
          <div style={{ 
            marginTop: '8px', 
            fontSize: '12px', 
            color: 'var(--color-text-muted)',
            textAlign: 'center'
          }}>
            {mobileSearchQuery && `Found ${sortedPOs.length} purchase orders`}
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <SortableHeader
                label="PO Number"
                sortKey="poNumber"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Vendor"
                sortKey="vendor"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Date"
                sortKey="date"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Amount"
                sortKey="total"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Status"
                sortKey="status"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Payment"
                sortKey="paid"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <th className="table-header table-header--align-right table-header--actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedPOs.map((po) => (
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
                    po.status === 'Cancelled' ? 'badge badge-danger' :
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
        {sortedPOs.map((po) => (
          <div key={po.id} className="mobile-card">
            <div className="mobile-card-header">
              <div>
                <div className="mobile-card-title">
                  <ClipboardIcon size={14} color="var(--color-primary)" style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                  {po.poNumber}
                </div>
                <div className="mobile-card-subtitle">{po.vendor}</div>
              </div>
              <span className={
                po.status === 'Delivered' ? 'badge badge-success' :
                po.status === 'Confirmed' ? 'badge badge-info' :
                po.status === 'Cancelled' ? 'badge badge-danger' :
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
                  <label htmlFor="po-number" className="form-label">PO Number *</label>
                  <input
                    id="po-number"
                    type="text"
                    className="form-input"
                    value={poForm.poNumber}
                    disabled={showEditPO}
                    onChange={(e) => setPoForm({...poForm, poNumber: e.target.value})}
                    style={showEditPO ? { background: 'rgba(15, 23, 42, 0.5)', cursor: 'not-allowed' } : {}}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="po-date" className="form-label">Date *</label>
                  <input
                    id="po-date"
                    type="date"
                    className="form-input"
                    value={poForm.date}
                    onChange={(e) => setPoForm({...poForm, date: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="po-vendor" className="form-label">Vendor *</label>
                  <select 
                    id="po-vendor"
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
                  <label htmlFor="po-payment-terms" className="form-label">Payment Terms *</label>
                  <select 
                    id="po-payment-terms"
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
                <label htmlFor="po-warehouse" className="form-label">Ship To Warehouse *</label>
                <select 
                  id="po-warehouse"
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
                  <table className="data-table line-items-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th className="table-header--align-center">Qty</th>
                        <th className="table-header--align-center">Rate</th>
                        <th className="table-header--align-center">Tax</th>
                        <th className="table-header--align-right">Amount</th>
                        <th className="table-header--align-right"></th>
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
                              aria-label={`Product for line item ${item.id}`}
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
                          <td style={{ padding: '8px', fontSize: '13px', color: 'var(--color-text-muted)' }}>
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
                              aria-label={`Quantity for line item ${item.id}`}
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
                              aria-label={`Rate for line item ${item.id}`}
                            />
                          </td>
                          <td style={{ padding: '8px' }}>
                            <input
                              type="number"
                              className="form-input"
                              style={{ fontSize: '13px', padding: '6px 8px' }}
                              value={item.tax}
                              onChange={(e) => updateLineItem(item.id, 'tax', parseFloat(e.target.value) || 0)}
                              aria-label={`Tax for line item ${item.id}`}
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
                      <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>Subtotal:</div>
                      <div style={{ fontSize: '18px', fontWeight: 600, marginTop: '4px' }}>
                        {formatCurrency(calculateSubtotal())}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>Tax:</div>
                      <div style={{ fontSize: '18px', fontWeight: 600, marginTop: '4px' }}>
                        {formatCurrency(poItems.reduce((sum, item) => sum + item.tax, 0))}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>Total:</div>
                      <div style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: 'var(--color-primary)' }}>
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
                <label htmlFor="email-to" className="form-label">To *</label>
                <input
                  id="email-to"
                  type="email"
                  className="form-input"
                  placeholder="vendor@example.com"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="email-subject" className="form-label">Subject</label>
                <input
                  id="email-subject"
                  type="text"
                  className="form-input"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="email-message" className="form-label">Message</label>
                <textarea
                  id="email-message"
                  className="form-textarea"
                  rows={6}
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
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
                    <div className="email-checkmark">
                      <CheckIcon size={14} />
                    </div>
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
