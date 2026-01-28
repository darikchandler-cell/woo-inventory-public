import React, { useState, useMemo } from 'react';
import { toast } from 'sonner';
import { useData } from './DataContext';
import { PlusIcon, EyeIcon, EmailIcon, PhoneIcon, EditIcon, TrashIcon, VendorIcon, SearchIcon, CloseIcon, ClockIcon } from './Icons';
import { SortableHeader } from './ui/SortableHeader';
import { sortRows, type SortDirection } from '../utils/sort';

type VendorSortField = 'name' | 'salesRep' | 'leadTime' | 'paymentTerms' | 'totalSpent' | 'activePOs';

export default function Vendors() {
  const { vendors, addVendor, updateVendor, deleteVendor, searchQuery } = useData();
  
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<any>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  const [sortField, setSortField] = useState<VendorSortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Form state
  const [vendorForm, setVendorForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    country: 'USA',
    leadTime: '5-7d',
    paymentTerms: 'Net 30',
    salesRep: '',
    salesRepEmail: '',
    salesRepPhone: '',
    backupContact: '',
    backupEmail: '',
    backupPhone: ''
  });

  // Filter vendors based on search
  const filteredVendors = vendors.filter(vendor => {
    const activeSearch = mobileSearchQuery || searchQuery;
    if (!activeSearch) return true;
    const search = activeSearch.toLowerCase();
    return (
      vendor.name.toLowerCase().includes(search) ||
      vendor.email.toLowerCase().includes(search) ||
      vendor.phone.toLowerCase().includes(search)
    );
  });

  const handleSort = (field: VendorSortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedVendors = useMemo(() => {
    return sortRows(filteredVendors, (vendor) => {
      switch (sortField) {
        case 'name':
          return vendor.name;
        case 'salesRep':
          return vendor.salesRep || '';
        case 'leadTime':
          return vendor.leadTime;
        case 'paymentTerms':
          return vendor.paymentTerms;
        case 'totalSpent':
          return vendor.totalSpent;
        case 'activePOs':
          return vendor.activePOs;
        default:
          return vendor.name;
      }
    }, sortDirection);
  }, [filteredVendors, sortField, sortDirection]);

  const handleViewVendor = (vendor: any) => {
    setSelectedVendor(vendor);
    setShowVendorModal(true);
  };

  const handleAddVendor = () => {
    if (!vendorForm.name || !vendorForm.email) {
      toast.error('Please fill in required fields');
      return;
    }

    addVendor(vendorForm);
    toast.success('Vendor added successfully!', {
      description: `${vendorForm.name} has been added to your vendors`
    });

    setShowAddModal(false);
    setVendorForm({
      name: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      state: '',
      zip: '',
      country: 'USA',
      leadTime: '5-7d',
      paymentTerms: 'Net 30',
      salesRep: '',
      salesRepEmail: '',
      salesRepPhone: '',
      backupContact: '',
      backupEmail: '',
      backupPhone: ''
    });
  };

  const handleEditVendor = () => {
    if (!selectedVendor || !vendorForm.name || !vendorForm.email) {
      toast.error('Please fill in required fields');
      return;
    }

    updateVendor(selectedVendor.id, vendorForm);
    toast.success('Vendor updated successfully!');
    setShowEditModal(false);
    setSelectedVendor(null);
  };

  const handleDeleteVendor = (vendor: any) => {
    if (vendor.activePOs > 0) {
      toast.error('Cannot delete vendor with active purchase orders');
      return;
    }

    if (window.confirm(`Are you sure you want to delete ${vendor.name}? This action cannot be undone.`)) {
      deleteVendor(vendor.id);
      toast.success('Vendor deleted successfully');
    }
  };

  const openEditModal = (vendor: any) => {
    setSelectedVendor(vendor);
    setVendorForm({
      name: vendor.name,
      email: vendor.email,
      phone: vendor.phone,
      address: vendor.address,
      city: vendor.city,
      state: vendor.state,
      zip: vendor.zip,
      country: vendor.country,
      leadTime: vendor.leadTime,
      paymentTerms: vendor.paymentTerms,
      salesRep: vendor.salesRep || '',
      salesRepEmail: vendor.salesRepEmail || vendor.email,
      salesRepPhone: vendor.salesRepPhone || vendor.phone,
      backupContact: vendor.backupContact || '',
      backupEmail: vendor.backupEmail || '',
      backupPhone: vendor.backupPhone || ''
    });
    setShowEditModal(true);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px', position: 'relative' }}>
            <VendorIcon size={24} color="var(--color-primary)" />
            Vendors
            <button
              className="mobile-search-icon-btn"
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
              aria-label="Search vendors"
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
          <p>Manage your vendor relationships and contact information</p>
        </div>
        
        <div className="page-actions">

          <button 
            className="btn btn-primary" 
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            onClick={() => setShowAddModal(true)}
          >
            <PlusIcon size={16} />
            Add Vendor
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
              placeholder="Search vendors by name, email, or phone..." 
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
            {mobileSearchQuery && `Found ${sortedVendors.length} vendors`}
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <SortableHeader
                label="Vendor Name"
                sortKey="name"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Sales Rep"
                sortKey="salesRep"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Lead Time"
                sortKey="leadTime"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Payment Terms"
                sortKey="paymentTerms"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Total Spent"
                sortKey="totalSpent"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Active POs"
                sortKey="activePOs"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <th className="table-header table-header--align-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedVendors.map(vendor => (
              <tr key={vendor.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', maxWidth: '200px' }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '8px',
                      background: '#2563EB',
                      color: 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 600,
                      flexShrink: 0
                    }}>
                      {vendor.name.charAt(0)}
                    </div>
                    <strong style={{ 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis', 
                      whiteSpace: 'nowrap' 
                    }} title={vendor.name}>
                      {vendor.name}
                    </strong>
                  </div>
                </td>
                <td>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '180px' }}>
                    <div style={{ fontSize: '13px', color: '#f1f5f9', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={vendor.salesRep || 'N/A'}>
                      {vendor.salesRep || 'N/A'}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 300, display: 'flex', alignItems: 'center', gap: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <EmailIcon size={10} color="var(--color-text-muted)" />
                      <span title={vendor.salesRepEmail || vendor.email}>{vendor.salesRepEmail || vendor.email}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 300, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <PhoneIcon size={10} color="var(--color-text-muted)" />
                      {vendor.salesRepPhone || vendor.phone}
                    </div>
                  </div>
                </td>
                <td>
                  <span className="badge badge-info" style={{ width: 'fit-content', fontWeight: 300 }}>
                    {vendor.leadTime.replace(/\s*days?/i, 'd')}
                  </span>
                </td>
                <td>{vendor.paymentTerms}</td>
                <td>
                  <strong style={{ color: '#10b981' }}>
                    ${vendor.totalSpent.toLocaleString()}
                  </strong>
                </td>
                <td>
                  {vendor.activePOs > 0 ? (
                    <span className="badge badge-warning">{vendor.activePOs}</span>
                  ) : (
                    <span className="badge" style={{ background: 'rgba(var(--color-border-rgb), 0.15)', color: 'var(--color-text-muted)', border: '1px solid rgba(var(--color-border-rgb), 0.3)' }}>0</span>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button
                      onClick={() => handleViewVendor(vendor)}
                      className="icon-button"
                      title="View details"
                    >
                      <EyeIcon size={16} />
                    </button>
                    <button
                      onClick={() => openEditModal(vendor)}
                      className="icon-button"
                      title="Edit vendor"
                    >
                      <EditIcon size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteVendor(vendor)}
                      className="icon-button delete"
                      title="Delete vendor"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View - Vendors */}
      <div className="mobile-card-view">
        {sortedVendors.map((vendor) => (
          <div key={vendor.id} className="mobile-card">
            <div className="mobile-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontWeight: 600,
                  fontSize: '13px',
                  flexShrink: 0
                }}>
                  {vendor.name.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="mobile-card-title">{vendor.name}</div>
                  <div className="mobile-card-subtitle">{vendor.salesRep || 'N/A'}</div>
                </div>
              </div>
            </div>
            
            <div className="mobile-card-body">
              <div className="mobile-card-row">
                <span className="mobile-card-label">
                  <EmailIcon size={10} color="var(--color-text-muted)" style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                  Email
                </span>
                <span className="mobile-card-value" style={{ fontSize: '12px' }}>
                  {vendor.salesRepEmail || vendor.email}
                </span>
              </div>
              <div className="mobile-card-row">
                <span className="mobile-card-label">
                  <PhoneIcon size={10} color="var(--color-text-muted)" style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                  Phone
                </span>
                <span className="mobile-card-value">{vendor.salesRepPhone || vendor.phone}</span>
              </div>
              <div className="mobile-card-row">
                <span className="mobile-card-label">Lead Time</span>
                <span className="mobile-card-value">{vendor.leadTime}</span>
              </div>
              <div className="mobile-card-row">
                <span className="mobile-card-label">Payment Terms</span>
                <span className="mobile-card-value">{vendor.paymentTerms}</span>
              </div>
              <div className="mobile-card-row">
                <span className="mobile-card-label">Total Spent</span>
                <span className="mobile-card-value" style={{ fontWeight: 600, color: '#10b981' }}>
                  ${vendor.totalSpent.toLocaleString()}
                </span>
              </div>
            </div>
            
            <div className="mobile-card-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setShowVendorModal(true)}
                style={{ fontSize: '11px', padding: '6px 10px' }}
              >
                <VendorIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                View Details
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => openEditModal(vendor)}
                style={{ fontSize: '11px', padding: '6px 10px' }}
              >
                <EditIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                Edit
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* View Vendor Modal */}
      {showVendorModal && selectedVendor && (
        <div className="modal-overlay" onClick={() => setShowVendorModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedVendor.name}</h2>
              <button className="modal-close" onClick={() => setShowVendorModal(false)}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '6px' }}>
                    <EmailIcon size={16} color="var(--color-text-muted)" />
                    <span>{selectedVendor.email}</span>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '6px' }}>
                    <PhoneIcon size={16} color="var(--color-text-muted)" />
                    <span>{selectedVendor.phone}</span>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Address</label>
                <div style={{ padding: '10px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '6px' }}>
                  {selectedVendor.address}<br />
                  {selectedVendor.city}, {selectedVendor.state} {selectedVendor.zip}<br />
                  {selectedVendor.country}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Lead Time</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '6px' }}>
                    <ClockIcon size={16} color="var(--color-text-muted)" />
                    <span>{selectedVendor.leadTime}</span>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Terms</label>
                  <div style={{ padding: '10px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '6px' }}>
                    {selectedVendor.paymentTerms}
                  </div>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Total Spent</label>
                  <div style={{ padding: '10px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '6px', color: '#10b981', fontWeight: 600 }}>
                    ${selectedVendor.totalSpent.toLocaleString()}
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Active POs</label>
                  <div style={{ padding: '10px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '6px' }}>
                    {selectedVendor.activePOs}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowVendorModal(false)}>Close</button>
              <button className="btn btn-primary" onClick={() => {
                setShowVendorModal(false);
                openEditModal(selectedVendor);
              }}>Edit Vendor</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Vendor Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Vendor</h2>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Vendor Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Acme Corp"
                  value={vendorForm.name}
                  onChange={(e) => setVendorForm({...vendorForm, name: e.target.value})}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Email *</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="vendor@example.com"
                    value={vendorForm.email}
                    onChange={(e) => setVendorForm({...vendorForm, email: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="(555) 123-4567"
                    value={vendorForm.phone}
                    onChange={(e) => setVendorForm({...vendorForm, phone: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Address</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Street address"
                  value={vendorForm.address}
                  onChange={(e) => setVendorForm({...vendorForm, address: e.target.value})}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="City"
                    value={vendorForm.city}
                    onChange={(e) => setVendorForm({...vendorForm, city: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">State</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="State"
                    value={vendorForm.state}
                    onChange={(e) => setVendorForm({...vendorForm, state: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">ZIP Code</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="ZIP"
                    value={vendorForm.zip}
                    onChange={(e) => setVendorForm({...vendorForm, zip: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Country</label>
                  <select
                    className="form-select"
                    value={vendorForm.country}
                    onChange={(e) => setVendorForm({...vendorForm, country: e.target.value})}
                  >
                    <option>USA</option>
                    <option>Canada</option>
                    <option>Mexico</option>
                    <option>United Kingdom</option>
                  </select>
                </div>
              </div>

              <div style={{ marginTop: '20px', marginBottom: '12px' }}>
                <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-primary-light)', display: 'block' }}>
                  Sales Rep Information
                </label>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Sales Rep Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="John Doe"
                    value={vendorForm.salesRep}
                    onChange={(e) => setVendorForm({...vendorForm, salesRep: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Sales Rep Email</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="john@vendor.com"
                    value={vendorForm.salesRepEmail}
                    onChange={(e) => setVendorForm({...vendorForm, salesRepEmail: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Sales Rep Phone</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="(555) 123-4567"
                  value={vendorForm.salesRepPhone}
                  onChange={(e) => setVendorForm({...vendorForm, salesRepPhone: e.target.value})}
                />
              </div>

              <div style={{ marginTop: '20px', marginBottom: '12px' }}>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#f59e0b', display: 'block' }}>
                  Backup Contact (Optional)
                </label>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Backup Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Jane Smith"
                    value={vendorForm.backupContact}
                    onChange={(e) => setVendorForm({...vendorForm, backupContact: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Backup Email</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="jane@vendor.com"
                    value={vendorForm.backupEmail}
                    onChange={(e) => setVendorForm({...vendorForm, backupEmail: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Backup Phone</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="(555) 987-6543"
                  value={vendorForm.backupPhone}
                  onChange={(e) => setVendorForm({...vendorForm, backupPhone: e.target.value})}
                />
              </div>

              <div style={{ marginTop: '20px', marginBottom: '12px' }}>
                <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-muted)', display: 'block' }}>
                  Business Terms
                </label>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Lead Time</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 5-7d"
                    value={vendorForm.leadTime}
                    onChange={(e) => setVendorForm({...vendorForm, leadTime: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Terms</label>
                  <select
                    className="form-select"
                    value={vendorForm.paymentTerms}
                    onChange={(e) => setVendorForm({...vendorForm, paymentTerms: e.target.value})}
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
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAddVendor}>Add Vendor</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Vendor Modal */}
      {showEditModal && selectedVendor && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Vendor</h2>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Vendor Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={vendorForm.name}
                  onChange={(e) => setVendorForm({...vendorForm, name: e.target.value})}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Email *</label>
                  <input
                    type="email"
                    className="form-input"
                    value={vendorForm.email}
                    onChange={(e) => setVendorForm({...vendorForm, email: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="tel"
                    className="form-input"
                    value={vendorForm.phone}
                    onChange={(e) => setVendorForm({...vendorForm, phone: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Address</label>
                <input
                  type="text"
                  className="form-input"
                  value={vendorForm.address}
                  onChange={(e) => setVendorForm({...vendorForm, address: e.target.value})}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-input"
                    value={vendorForm.city}
                    onChange={(e) => setVendorForm({...vendorForm, city: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">State</label>
                  <input
                    type="text"
                    className="form-input"
                    value={vendorForm.state}
                    onChange={(e) => setVendorForm({...vendorForm, state: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">ZIP Code</label>
                  <input
                    type="text"
                    className="form-input"
                    value={vendorForm.zip}
                    onChange={(e) => setVendorForm({...vendorForm, zip: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Country</label>
                  <select
                    className="form-select"
                    value={vendorForm.country}
                    onChange={(e) => setVendorForm({...vendorForm, country: e.target.value})}
                  >
                    <option>USA</option>
                    <option>Canada</option>
                    <option>Mexico</option>
                    <option>United Kingdom</option>
                  </select>
                </div>
              </div>

              <div style={{ marginTop: '20px', marginBottom: '12px' }}>
                <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-primary-light)', display: 'block' }}>
                  Sales Rep Information
                </label>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Sales Rep Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="John Doe"
                    value={vendorForm.salesRep}
                    onChange={(e) => setVendorForm({...vendorForm, salesRep: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Sales Rep Email</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="john@vendor.com"
                    value={vendorForm.salesRepEmail}
                    onChange={(e) => setVendorForm({...vendorForm, salesRepEmail: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Sales Rep Phone</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="(555) 123-4567"
                  value={vendorForm.salesRepPhone}
                  onChange={(e) => setVendorForm({...vendorForm, salesRepPhone: e.target.value})}
                />
              </div>

              <div style={{ marginTop: '20px', marginBottom: '12px' }}>
                <label style={{ fontSize: '14px', fontWeight: 600, color: '#f59e0b', display: 'block' }}>
                  Backup Contact (Optional)
                </label>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Backup Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Jane Smith"
                    value={vendorForm.backupContact}
                    onChange={(e) => setVendorForm({...vendorForm, backupContact: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Backup Email</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="jane@vendor.com"
                    value={vendorForm.backupEmail}
                    onChange={(e) => setVendorForm({...vendorForm, backupEmail: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Backup Phone</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="(555) 987-6543"
                  value={vendorForm.backupPhone}
                  onChange={(e) => setVendorForm({...vendorForm, backupPhone: e.target.value})}
                />
              </div>

              <div style={{ marginTop: '20px', marginBottom: '12px' }}>
                <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text-muted)', display: 'block' }}>
                  Business Terms
                </label>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Lead Time</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 5-7d"
                    value={vendorForm.leadTime}
                    onChange={(e) => setVendorForm({...vendorForm, leadTime: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Terms</label>
                  <select
                    className="form-select"
                    value={vendorForm.paymentTerms}
                    onChange={(e) => setVendorForm({...vendorForm, paymentTerms: e.target.value})}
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
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleEditVendor}>Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
