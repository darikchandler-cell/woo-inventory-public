import React, { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { useData } from './DataContext';
import { SettingsIcon, GlobeIcon, EmailIcon, UsersIcon, BellIcon, ShieldIcon, SaveIcon, UploadIcon, TrashIcon, PlusIcon, UserIcon, BuildingIcon, RefreshIcon, ClipboardIcon, ProductIcon, CheckIcon, CloseIcon, EditIcon, MoreVerticalIcon } from './Icons';
import { testEmailConfig } from '../utils/email';
import { testWooCommerceConnection, diagnoseWooCommerceSetup, getWooCommerceConfig } from '../utils/woocommerce';

// Icon component for Help/Info
const HelpIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

export default function Settings() {
  const { settings, updateSettings, warehouses, addWarehouse, updateWarehouse, deleteWarehouse, users, addUser, updateUser, deleteUser, deletedProducts = [], restoreProduct, inventoryAdjustments = [] } = useData();
  const [activeTab, setActiveTab] = useState('general');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState(settings?.general?.companyLogo || '');
  const [showAddWarehouse, setShowAddWarehouse] = useState(false);
  const [showInviteUser, setShowInviteUser] = useState(false);
  const [openWarehouseMenuId, setOpenWarehouseMenuId] = useState<string | null>(null);
  const warehouseMenuRef = useRef<HTMLDivElement>(null);
  
  // Warehouse editing state
  const [editingWarehouseId, setEditingWarehouseId] = useState<string | null>(null);
  const [editingWarehouseData, setEditingWarehouseData] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    country: ''
  });

  const [wooSettings, setWooSettings] = useState({
    storeUrl: settings?.woocommerce?.storeUrl || '',
    consumerKey: settings?.woocommerce?.consumerKey || '',
    consumerSecret: settings?.woocommerce?.consumerSecret || '',
    autoSync: settings?.woocommerce?.autoSync ?? true,
    syncInterval: settings?.woocommerce?.syncInterval || 'daily'
  });

  const [generalSettings, setGeneralSettings] = useState({
    companyLogo: settings?.general?.companyLogo || '',
    companyName: settings?.general?.companyName || 'Woo Inventory',
    websiteUrl: settings?.general?.websiteUrl || 'https://backyardlandscapesupply.com'
  });

  const [emailSettings, setEmailSettings] = useState({
    provider: settings?.email?.provider || 'ses',
    fromEmail: settings?.email?.fromEmail || '',
    fromName: settings?.email?.fromName || 'Woo Inventory',
    // AWS SES
    sesRegion: settings?.email?.sesRegion || 'us-east-1',
    sesAccessKeyId: settings?.email?.sesAccessKeyId || '',
    sesSecretAccessKey: settings?.email?.sesSecretAccessKey || '',
    // Zoho
    zohoSmtpHost: settings?.email?.zohoSmtpHost || 'smtp.zoho.com',
    zohoSmtpPort: settings?.email?.zohoSmtpPort || 587,
    zohoUsername: settings?.email?.zohoUsername || '',
    zohoPassword: settings?.email?.zohoPassword || ''
  });
  const [testingEmail, setTestingEmail] = useState(false);

  const [warehouseForm, setWarehouseForm] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    country: 'USA'
  });

  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    role: 'Viewer'
  });

  const [testingWoo, setTestingWoo] = useState(false);
  
  // User editing state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserData, setEditingUserData] = useState({ name: '', email: '' });

  // Close warehouse menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (warehouseMenuRef.current && !warehouseMenuRef.current.contains(event.target as Node)) {
        setOpenWarehouseMenuId(null);
      }
    };

    if (openWarehouseMenuId) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [openWarehouseMenuId]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error('Logo file size must be less than 2MB');
        return;
      }
      
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setLogoPreview(base64String);
        setGeneralSettings({ ...generalSettings, companyLogo: base64String });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setLogoPreview('');
    setGeneralSettings({ ...generalSettings, companyLogo: '' });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSaveGeneralSettings = () => {
    updateSettings({
      general: generalSettings
    });
    toast.success('General settings saved successfully!');
  };

  const handleSaveEmailSettings = () => {
    updateSettings({
      email: emailSettings
    });
    toast.success('Email settings saved!', {
      description: 'Email configuration has been updated'
    });
  };

  const handleTestEmail = async () => {
    // Validate required fields
    if (!emailSettings.fromEmail || !emailSettings.fromName) {
      toast.error('Missing required fields', {
        description: 'Please fill in From Email and From Name'
      });
      return;
    }

    if (emailSettings.provider === 'ses') {
      if (!emailSettings.sesAccessKeyId || !emailSettings.sesSecretAccessKey || !emailSettings.sesRegion) {
        toast.error('Missing AWS SES credentials', {
          description: 'Please provide Access Key ID, Secret Access Key, and Region'
        });
        return;
      }
    }

    if (emailSettings.provider === 'zoho') {
      if (!emailSettings.zohoUsername || !emailSettings.zohoPassword || !emailSettings.zohoSmtpHost) {
        toast.error('Missing Zoho credentials', {
          description: 'Please provide SMTP username, password, and host'
        });
        return;
      }
    }

    setTestingEmail(true);
    
    try {
      const result = await testEmailConfig(emailSettings as any);
      
      if (result.success) {
        toast.success('✅ Email Test Successful!', {
          description: result.message,
          duration: 6000
        });
      } else {
        toast.error('❌ Email Test Failed', {
          description: result.error || result.message,
          duration: 6000
        });
      }
    } catch (error) {
      toast.error('Email test error', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    } finally {
      setTestingEmail(false);
    }
  };

  const handleSaveWooSettings = () => {
    updateSettings({
      woocommerce: wooSettings
    });
    toast.success('WooCommerce settings saved successfully!');
  };

  const handleTestWooCommerce = async () => {
    // Validate required fields
    if (!wooSettings.storeUrl || !wooSettings.consumerKey || !wooSettings.consumerSecret) {
      toast.error('Missing required fields', {
        description: 'Please fill in Store URL, Consumer Key, and Consumer Secret'
      });
      return;
    }

    setTestingWoo(true);
    
    try {
      const result = await testWooCommerceConnection({
        storeUrl: wooSettings.storeUrl,
        consumerKey: wooSettings.consumerKey,
        consumerSecret: wooSettings.consumerSecret
      });
      
      if (result.success) {
        toast.success('✅ WooCommerce Connection Successful!', {
          description: result.message,
          duration: 6000
        });
      } else {
        toast.error('❌ WooCommerce Connection Failed', {
          description: result.error || result.message,
          duration: 6000
        });
      }
    } catch (error) {
      toast.error('Connection test error', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    } finally {
      setTestingWoo(false);
    }
  };

  const handleDiagnoseWooCommerce = async () => {
    setTestingWoo(true);
    
    try {
      const config = getWooCommerceConfig();
      const diagnosis = await diagnoseWooCommerceSetup();
      
      console.log('🔍 WooCommerce Diagnostic Results:', { config, diagnosis });
      
      if (diagnosis.proxyStatus === 'running') {
        toast.success('✅ Backend Proxy is Running!', {
          description: `Connected to ${diagnosis.proxyUrl}`,
          duration: 5000
        });
      } else if (diagnosis.proxyStatus === 'not-running') {
        toast.error('❌ Backend Proxy Not Running', {
          description: diagnosis.error || 'Start backend with: cd backend && npm start',
          duration: 8000
        });
      } else {
        toast.warning('⚠️ Backend Proxy Error', {
          description: diagnosis.error || 'Check backend server',
          duration: 5000
        });
      }
    } catch (error) {
      toast.error('Diagnostic error', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    } finally {
      setTestingWoo(false);
    }
  };

  const handleDeleteWarehouse = (id: string) => {
    if (warehouses.length <= 1) {
      toast.error('Cannot delete the last warehouse');
      return;
    }
    if (window.confirm('Are you sure you want to delete this warehouse?')) {
      deleteWarehouse(id);
      toast.success('Warehouse deleted successfully');
    }
  };

  const handleAddWarehouse = () => {
    if (!warehouseForm.name || !warehouseForm.address) {
      toast.error('Please fill in required fields');
      return;
    }

    addWarehouse(warehouseForm);
    toast.success('Warehouse added successfully!');
    setShowAddWarehouse(false);
    setWarehouseForm({
      name: '',
      address: '',
      city: '',
      state: '',
      zip: '',
      country: 'USA'
    });
  };

  const handleEditWarehouse = (warehouse: any) => {
    setEditingWarehouseId(warehouse.id);
    setEditingWarehouseData({
      name: warehouse.name,
      address: warehouse.address,
      city: warehouse.city,
      state: warehouse.state,
      zip: warehouse.zip,
      country: warehouse.country
    });
  };

  const handleSaveWarehouse = (warehouseId: string) => {
    if (!editingWarehouseData.name.trim() || !editingWarehouseData.address.trim()) {
      toast.error('Name and address are required');
      return;
    }

    updateWarehouse(warehouseId, editingWarehouseData);
    toast.success('Warehouse updated successfully');
    setEditingWarehouseId(null);
    setEditingWarehouseData({
      name: '',
      address: '',
      city: '',
      state: '',
      zip: '',
      country: ''
    });
  };

  const handleCancelWarehouseEdit = () => {
    setEditingWarehouseId(null);
    setEditingWarehouseData({
      name: '',
      address: '',
      city: '',
      state: '',
      zip: '',
      country: ''
    });
  };

  const handleDeleteUser = (id: string) => {
    if (id === '1') {
      toast.error('Cannot delete the primary administrator');
      return;
    }
    if (window.confirm('Are you sure you want to remove this user?')) {
      deleteUser(id);
      toast.success('User removed successfully');
    }
  };

  const handleInviteUser = () => {
    if (!userForm.name || !userForm.email || !userForm.role) {
      toast.error('Please fill in all fields');
      return;
    }

    addUser({
      name: userForm.name,
      email: userForm.email,
      role: userForm.role,
      status: 'pending'
    });

    toast.success('Invitation sent!', {
      description: 'User will receive an email with setup instructions'
    });

    setShowInviteUser(false);
    setUserForm({
      name: '',
      email: '',
      role: 'Viewer'
    });
  };

  const handleUpdateUserRole = (userId: string, newRole: string) => {
    updateUser(userId, { role: newRole });
    toast.success('User role updated');
  };

  const handleEditUser = (userId: string, currentName: string, currentEmail: string) => {
    setEditingUserId(userId);
    setEditingUserData({ name: currentName, email: currentEmail });
  };

  const handleSaveUser = (userId: string) => {
    if (!editingUserData.name.trim() || !editingUserData.email.trim()) {
      toast.error('Name and email are required');
      return;
    }
    
    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(editingUserData.email)) {
      toast.error('Please enter a valid email address');
      return;
    }

    updateUser(userId, { 
      name: editingUserData.name.trim(), 
      email: editingUserData.email.trim() 
    });
    toast.success('User updated successfully');
    setEditingUserId(null);
    setEditingUserData({ name: '', email: '' });
  };

  const handleCancelEdit = () => {
    setEditingUserId(null);
    setEditingUserData({ name: '', email: '' });
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Manage your application settings and configurations</p>
      </div>

      {/* Settings Tabs */}
      <div className="settings-tabs">
        {/* Desktop: Buttons - Hidden on mobile */}
        <div className="settings-tabs-desktop">
          <button
            className={`settings-tab ${activeTab === 'general' ? 'active' : ''}`}
            onClick={() => setActiveTab('general')}
          >
            <SettingsIcon size={18} />
            General
          </button>
          <button
            className={`settings-tab ${activeTab === 'email' ? 'active' : ''}`}
            onClick={() => setActiveTab('email')}
          >
            <EmailIcon size={18} />
            Email
          </button>
          <button
            className={`settings-tab ${activeTab === 'woocommerce' ? 'active' : ''}`}
            onClick={() => setActiveTab('woocommerce')}
          >
            <GlobeIcon size={18} />
            WooCommerce
          </button>
          <button
            className={`settings-tab ${activeTab === 'warehouses' ? 'active' : ''}`}
            onClick={() => setActiveTab('warehouses')}
          >
            <BuildingIcon size={18} />
            Warehouses
          </button>
          <button
            className={`settings-tab ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <UserIcon size={18} />
            Users
          </button>
          <button
            className={`settings-tab ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setActiveTab('inventory')}
          >
            <ClipboardIcon size={18} />
            Inventory
          </button>
          <button
            className={`settings-tab ${activeTab === 'trash' ? 'active' : ''}`}
            onClick={() => setActiveTab('trash')}
          >
            <TrashIcon size={18} />
            Trash ({deletedProducts?.length || 0})
          </button>
          <button
            className={`settings-tab ${activeTab === 'help' ? 'active' : ''}`}
            onClick={() => setActiveTab('help')}
          >
            <HelpIcon size={18} />
            Help
          </button>
        </div>

        {/* Mobile: Dropdown - Hidden on desktop */}
        <div className="settings-tabs-mobile" style={{ display: 'none' }}>
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value)}
            style={{
              width: '100%',
              padding: '12px 16px',
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(148, 163, 184, 0.2)',
              borderRadius: '8px',
              color: '#cbd5e1',
              fontSize: '14px',
              cursor: 'pointer',
              appearance: 'none',
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L6 6L11 1' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 16px center',
              paddingRight: '40px'
            }}
          >
            <option value="general">General</option>
            <option value="email">Email</option>
            <option value="woocommerce">WooCommerce</option>
            <option value="warehouses">Warehouses</option>
            <option value="users">Users</option>
            <option value="inventory">Inventory</option>
            <option value="trash">Trash ({deletedProducts?.length || 0})</option>
            <option value="help">Help</option>
          </select>
        </div>
      </div>

      {/* General Settings */}
      {activeTab === 'general' && (
        <div className="settings-content">
          <div className="card">
            <div className="card-header">
              <h3>Company Information</h3>
            </div>
            <div className="card-body">
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Company Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={generalSettings.companyName}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, companyName: e.target.value })}
                  placeholder="Enter company name"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Website URL</label>
                <input
                  type="url"
                  className="form-input"
                  value={generalSettings.websiteUrl}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, websiteUrl: e.target.value })}
                  placeholder="https://yourwebsite.com"
                />
                <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '8px' }}>
                  Logo will link to this URL (opens in new tab)
                </p>
              </div>

              <div className="form-row" style={{ marginBottom: '24px' }}>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="tel"
                    className="form-input"
                    defaultValue="+1 (555) 123-4567"
                    placeholder="Phone number"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    defaultValue="contact@wooinventory.com"
                    placeholder="Contact email"
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Currency</label>
                <select className="form-select">
                  <option>USD - US Dollar</option>
                  <option>EUR - Euro</option>
                  <option>GBP - British Pound</option>
                  <option>CAD - Canadian Dollar</option>
                  <option>AUD - Australian Dollar</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Timezone</label>
                <select className="form-select">
                  <option>America/New_York (EST)</option>
                  <option>America/Chicago (CST)</option>
                  <option>America/Denver (MST)</option>
                  <option>America/Los_Angeles (PST)</option>
                  <option>UTC</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Company Logo</label>
                <p style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '12px' }}>
                  Upload your company logo (Max 2MB, PNG, JPG, or SVG)
                </p>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  style={{ display: 'none' }}
                />

                {logoPreview ? (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    padding: '16px',
                    background: 'rgba(15, 23, 42, 0.5)',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.2)'
                  }}>
                    <img
                      src={logoPreview}
                      alt="Company Logo"
                      style={{
                        width: '80px',
                        height: '80px',
                        objectFit: 'contain',
                        borderRadius: '8px',
                        background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.8) 0%, rgba(51, 65, 85, 0.8) 100%)',
                        border: '1px solid rgba(148, 163, 184, 0.2)',
                        padding: '8px',
                        backdropFilter: 'blur(10px)'
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: '14px', color: '#f1f5f9', marginBottom: '4px' }}>Logo uploaded</p>
                      <p style={{ fontSize: '12px', color: '#94a3b8' }}>Click remove to change logo</p>
                    </div>
                    <button
                      className="btn btn-secondary"
                      onClick={handleRemoveLogo}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                      <TrashIcon size={16} />
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn btn-secondary"
                    onClick={() => fileInputRef.current?.click()}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <UploadIcon size={16} />
                    Upload Logo
                  </button>
                )}
              </div>

              <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid rgba(148, 163, 184, 0.2)' }}>
                <button
                  className="btn btn-primary"
                  onClick={handleSaveGeneralSettings}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <SaveIcon size={16} />
                  Save General Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Email Settings */}
      {activeTab === 'email' && (
        <div className="settings-content">
          <div className="card">
            <div className="card-header">
              <h3>Email Configuration</h3>
              <p className="settings-description-mobile" style={{ fontSize: '13px', color: '#94a3b8', marginTop: '8px', fontWeight: 400 }}>
                Configure email settings for purchase orders, low stock alerts, and notifications
              </p>
            </div>
            <div className="card-body">
              {/* Email Provider Selection */}
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Email Provider</label>
                <select 
                  className="form-select"
                  value={emailSettings.provider}
                  onChange={(e) => setEmailSettings({ ...emailSettings, provider: e.target.value as 'ses' | 'zoho' })}
                >
                  <option value="ses">Amazon SES (Simple Email Service)</option>
                  <option value="zoho">Zoho Mail (SMTP)</option>
                </select>
                <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '8px' }}>
                  Select your preferred email service provider
                </p>
              </div>

              {/* Common Email Settings */}
              <div className="form-row" style={{ marginBottom: '24px' }}>
                <div className="form-group">
                  <label className="form-label">From Email *</label>
                  <input
                    type="email"
                    className="form-input"
                    value={emailSettings.fromEmail || ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, fromEmail: e.target.value })}
                    placeholder="noreply@yourcompany.com"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">From Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={emailSettings.fromName || ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, fromName: e.target.value })}
                    placeholder="Woo Inventory"
                    required
                  />
                </div>
              </div>

              {/* AWS SES Configuration */}
              {emailSettings.provider === 'ses' && (
                <div style={{ 
                  padding: '20px', 
                  background: 'rgba(59, 130, 246, 0.05)', 
                  border: '1px solid rgba(59, 130, 246, 0.2)',
                  borderRadius: '8px',
                  marginBottom: '24px'
                }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#3b82f6', marginBottom: '16px' }}>
                    AWS SES Configuration
                  </h4>
                  
                  <div className="form-group" style={{ marginBottom: '16px' }}>
                    <label className="form-label">AWS Region *</label>
                    <select 
                      className="form-select"
                      value={emailSettings.sesRegion || 'us-east-1'}
                      onChange={(e) => setEmailSettings({ ...emailSettings, sesRegion: e.target.value })}
                    >
                      <option value="us-east-1">US East (N. Virginia) - us-east-1</option>
                      <option value="us-east-2">US East (Ohio) - us-east-2</option>
                      <option value="us-west-1">US West (N. California) - us-west-1</option>
                      <option value="us-west-2">US West (Oregon) - us-west-2</option>
                      <option value="eu-west-1">Europe (Ireland) - eu-west-1</option>
                      <option value="eu-central-1">Europe (Frankfurt) - eu-central-1</option>
                      <option value="ap-south-1">Asia Pacific (Mumbai) - ap-south-1</option>
                      <option value="ap-southeast-1">Asia Pacific (Singapore) - ap-southeast-1</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ marginBottom: '16px' }}>
                    <label className="form-label">Access Key ID *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={emailSettings.sesAccessKeyId || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, sesAccessKeyId: e.target.value })}
                      placeholder="REDACTED_AWS_ACCESS_KEY_ID"
                      autoComplete="off"
                    />
                    <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>
                      Get from AWS IAM Console
                    </p>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Secret Access Key *</label>
                    <input
                      type="password"
                      className="form-input"
                      value={emailSettings.sesSecretAccessKey || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, sesSecretAccessKey: e.target.value })}
                      placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
                      autoComplete="new-password"
                    />
                    <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>
                      Keep this secure - never share your secret key
                    </p>
                  </div>
                </div>
              )}

              {/* Zoho Mail Configuration */}
              {emailSettings.provider === 'zoho' && (
                <div style={{ 
                  padding: '20px', 
                  background: 'rgba(239, 68, 68, 0.05)', 
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  borderRadius: '8px',
                  marginBottom: '24px'
                }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#ef4444', marginBottom: '16px' }}>
                    Zoho Mail SMTP Configuration
                  </h4>
                  
                  <div className="form-row" style={{ marginBottom: '16px' }}>
                    <div className="form-group">
                      <label className="form-label">SMTP Host *</label>
                      <input
                        type="text"
                        className="form-input"
                        value={emailSettings.zohoSmtpHost || 'smtp.zoho.com'}
                        onChange={(e) => setEmailSettings({ ...emailSettings, zohoSmtpHost: e.target.value })}
                        placeholder="smtp.zoho.com"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">SMTP Port *</label>
                      <select 
                        className="form-select"
                        value={emailSettings.zohoSmtpPort || 587}
                        onChange={(e) => setEmailSettings({ ...emailSettings, zohoSmtpPort: parseInt(e.target.value) })}
                      >
                        <option value="587">587 (TLS - Recommended)</option>
                        <option value="465">465 (SSL)</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: '16px' }}>
                    <label className="form-label">SMTP Username (Email) *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={emailSettings.zohoUsername || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, zohoUsername: e.target.value })}
                      placeholder="your-email@zoho.com"
                      autoComplete="email"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">SMTP Password *</label>
                    <input
                      type="password"
                      className="form-input"
                      value={emailSettings.zohoPassword || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, zohoPassword: e.target.value })}
                      placeholder="Your Zoho account password"
                      autoComplete="new-password"
                    />
                    <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>
                      Use an app-specific password if 2FA is enabled
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ 
                paddingTop: '24px', 
                borderTop: '1px solid rgba(148, 163, 184, 0.2)',
                display: 'flex',
                gap: '12px',
                flexWrap: 'wrap'
              }}>
                <button
                  className="btn btn-primary"
                  onClick={handleSaveEmailSettings}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <SaveIcon size={16} />
                  Save Email Settings
                </button>
                
                <button
                  className="btn btn-secondary"
                  onClick={handleTestEmail}
                  disabled={testingEmail}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  {testingEmail ? (
                    <RefreshIcon size={16} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <CheckIcon size={16} />
                  )}
                  {testingEmail ? 'Testing...' : 'Test Email Configuration'}
                </button>
              </div>

              {/* Help Text */}
              <div style={{
                marginTop: '24px',
                padding: '16px',
                background: 'rgba(59, 130, 246, 0.05)',
                border: '1px solid rgba(59, 130, 246, 0.2)',
                borderRadius: '8px'
              }}>
                <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0, lineHeight: 1.6 }}>
                  <strong style={{ color: '#3b82f6' }}>💡 Testing:</strong> Click "Test Email Configuration" to send a test email to your From Email address. This verifies your settings are correct.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WooCommerce Settings */}
      {activeTab === 'woocommerce' && (
        <div className="settings-content">
          <div className="card">
            <div className="card-header">
              <h3>WooCommerce Integration</h3>
            </div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Store URL</label>
                <input
                  type="url"
                  className="form-input"
                  value={wooSettings.storeUrl}
                  onChange={(e) => setWooSettings({ ...wooSettings, storeUrl: e.target.value })}
                  placeholder="https://yourstore.com"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Consumer Key</label>
                  <input
                    type="text"
                    className="form-input"
                    value={wooSettings.consumerKey}
                    onChange={(e) => setWooSettings({ ...wooSettings, consumerKey: e.target.value })}
                    placeholder="ck_..."
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Consumer Secret</label>
                  <input
                    type="password"
                    className="form-input"
                    value={wooSettings.consumerSecret}
                    onChange={(e) => setWooSettings({ ...wooSettings, consumerSecret: e.target.value })}
                    placeholder="cs_..."
                  />
                </div>
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={wooSettings.autoSync}
                    onChange={(e) => setWooSettings({ ...wooSettings, autoSync: e.target.checked })}
                  />
                  <span className="form-label" style={{ margin: 0 }}>Enable Auto-Sync</span>
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Sync Interval</label>
                <select
                  className="form-select"
                  value={wooSettings.syncInterval}
                  onChange={(e) => setWooSettings({ ...wooSettings, syncInterval: e.target.value })}
                >
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>

              <div style={{ 
                marginTop: '24px', 
                paddingTop: '24px', 
                borderTop: '1px solid rgba(148, 163, 184, 0.2)',
                display: 'flex',
                gap: '12px',
                flexWrap: 'wrap'
              }}>
                <button
                  className="btn btn-primary"
                  onClick={handleSaveWooSettings}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <SaveIcon size={16} />
                  Save WooCommerce Settings
                </button>
                
                <button
                  className="btn btn-secondary"
                  onClick={handleTestWooCommerce}
                  disabled={testingWoo}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  {testingWoo ? (
                    <RefreshIcon size={16} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <CheckIcon size={16} />
                  )}
                  {testingWoo ? 'Testing Connection...' : 'Test WooCommerce Connection'}
                </button>
                
                <button
                  className="btn btn-secondary"
                  onClick={handleDiagnoseWooCommerce}
                  disabled={testingWoo}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    background: 'rgba(59, 130, 246, 0.1)',
                    border: '1px solid rgba(59, 130, 246, 0.3)'
                  }}
                >
                  {testingWoo ? (
                    <RefreshIcon size={16} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <ShieldIcon size={16} />
                  )}
                  Check Backend Proxy
                </button>
                
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    const stored = localStorage.getItem('inventory_settings');
                    if (!stored) {
                      alert('❌ No settings found in localStorage!\n\nYour credentials were cleared.\n\nRe-enter them above and click "Save WooCommerce Settings".');
                      return;
                    }
                    try {
                      const parsed = JSON.parse(stored);
                      const woo = parsed.woocommerce || {};
                      let msg = '📊 WooCommerce Credentials in localStorage:\n\n';
                      msg += `Store URL: ${woo.storeUrl || '❌ Not set'}\n`;
                      msg += `Consumer Key: ${woo.consumerKey ? '✅ Set (' + woo.consumerKey.substring(0, 10) + '...)' : '❌ Not set'}\n`;
                      msg += `Consumer Secret: ${woo.consumerSecret ? '✅ Set' : '❌ Not set'}\n\n`;
                      
                      if (woo.storeUrl && woo.consumerKey && woo.consumerSecret) {
                        msg += '✅ All credentials are stored!\n\nIf not showing in fields above, refresh the page.';
                      } else {
                        msg += '⚠️ Credentials are incomplete.\n\nFill in all fields above and click "Save WooCommerce Settings".';
                      }
                      
                      alert(msg);
                    } catch (e) {
                      alert('❌ Settings corrupted!\n\nRefresh page and re-enter credentials.');
                    }
                  }}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    background: 'rgba(234, 179, 8, 0.1)',
                    border: '1px solid rgba(234, 179, 8, 0.3)',
                    color: '#eab308'
                  }}
                >
                  <ClipboardIcon size={16} />
                  Check Saved Credentials
                </button>
              </div>

              {/* CORS Warning */}
              <div style={{
                marginTop: '24px',
                padding: '16px',
                background: 'rgba(239, 68, 68, 0.05)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                borderRadius: '8px'
              }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#ef4444', marginBottom: '12px' }}>
                  ⚠️ CORS Limitation (Browser Security)
                </h4>
                <p style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '12px', lineHeight: '1.6' }}>
                  <strong>Direct WooCommerce API calls from the browser are blocked by CORS (Cross-Origin Resource Sharing) security.</strong>
                </p>
                <p style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '12px', lineHeight: '1.6' }}>
                  To use WooCommerce sync in production, you need one of these solutions:
                </p>
                <ul style={{ fontSize: '13px', color: '#94a3b8', marginLeft: '20px', lineHeight: '1.6', marginBottom: '12px' }}>
                  <li><strong>Backend Proxy:</strong> Create a Node.js/Python backend that makes the API calls</li>
                  <li><strong>Serverless Function:</strong> Use AWS Lambda, Vercel, or Netlify functions</li>
                  <li><strong>CORS Plugin:</strong> Install a CORS plugin on your WordPress site (not recommended)</li>
                  <li><strong>Browser Extension:</strong> Use a CORS-disabling extension for development only</li>
                </ul>
                <p style={{ fontSize: '12px', color: '#94a3b8', marginBottom: 0 }}>
                  📚 See <code>/WOOCOMMERCE_CORS_SOLUTION.md</code> for detailed implementation guides
                </p>
              </div>

              {/* Help Section */}
              <div style={{
                marginTop: '16px',
                padding: '16px',
                background: 'rgba(59, 130, 246, 0.05)',
                border: '1px solid rgba(59, 130, 246, 0.2)',
                borderRadius: '8px'
              }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#3b82f6', marginBottom: '12px' }}>
                  📖 How to Get WooCommerce API Credentials
                </h4>
                <ol style={{ fontSize: '13px', color: '#94a3b8', marginLeft: '20px', lineHeight: '1.6' }}>
                  <li>Log in to your WordPress admin dashboard</li>
                  <li>Go to WooCommerce → Settings → Advanced → REST API</li>
                  <li>Click "Add key" to create new API credentials</li>
                  <li>Set Description (e.g., "Woo Inventory")</li>
                  <li>Set User (select an admin user)</li>
                  <li>Set Permissions to "Read/Write"</li>
                  <li>Click "Generate API key"</li>
                  <li>Copy the Consumer Key and Consumer Secret (you won't see them again!)</li>
                  <li>Paste them into the fields above</li>
                </ol>
                <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '12px', marginBottom: 0 }}>
                  💡 Your store URL should be something like: https://yourstore.com (without trailing slash)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Warehouses */}
      {activeTab === 'warehouses' && (
        <div className="settings-content">
          <div className="settings-section-header">
            <h2>Warehouses</h2>
            <button
              className="btn btn-primary"
              onClick={() => setShowAddWarehouse(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <PlusIcon size={16} />
              Add Warehouse
            </button>
          </div>

          <div style={{ display: 'grid', gap: '16px' }}>
            {warehouses.map((warehouse) => (
              <div key={warehouse.id} className="card" style={{ zIndex: openWarehouseMenuId === warehouse.id ? 1000 : 1 }}>
                <div className="card-body">
                  {editingWarehouseId === warehouse.id ? (
                    // Edit mode
                    <div>
                      <div className="form-row" style={{ marginBottom: '16px' }}>
                        <div className="form-group">
                          <label className="form-label">Warehouse Name</label>
                          <input
                            type="text"
                            className="form-input"
                            value={editingWarehouseData.name}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, name: e.target.value })}
                            placeholder="Main Warehouse"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Address</label>
                          <input
                            type="text"
                            className="form-input"
                            value={editingWarehouseData.address}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, address: e.target.value })}
                            placeholder="123 Main St"
                          />
                        </div>
                      </div>
                      <div className="form-row" style={{ marginBottom: '16px' }}>
                        <div className="form-group">
                          <label className="form-label">City</label>
                          <input
                            type="text"
                            className="form-input"
                            value={editingWarehouseData.city}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, city: e.target.value })}
                            placeholder="City"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">State</label>
                          <input
                            type="text"
                            className="form-input"
                            value={editingWarehouseData.state}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, state: e.target.value })}
                            placeholder="State"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">ZIP</label>
                          <input
                            type="text"
                            className="form-input"
                            value={editingWarehouseData.zip}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, zip: e.target.value })}
                            placeholder="12345"
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-secondary"
                          onClick={handleCancelWarehouseEdit}
                          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                          <CloseIcon size={16} />
                          Cancel
                        </button>
                        <button
                          className="btn btn-primary"
                          onClick={() => handleSaveWarehouse(warehouse.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                          <CheckIcon size={16} />
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    // View mode
                    <div className="warehouse-card-content" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'nowrap' }}>
                      <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                        <p style={{ fontSize: '14px', color: '#f1f5f9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          <strong>{warehouse.name}</strong> - {warehouse.address} {warehouse.city} {warehouse.state} {warehouse.zip}
                        </p>
                      </div>
                      <div className="warehouse-action-buttons" style={{ display: 'flex', gap: '8px', flexShrink: 0, position: 'relative' }}>
                        <button
                          className="btn-icon warehouse-menu-button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenWarehouseMenuId(openWarehouseMenuId === warehouse.id ? null : warehouse.id);
                          }}
                          title="Actions"
                        >
                          <MoreVerticalIcon size={18} color="#94a3b8" />
                        </button>
                        
                        {openWarehouseMenuId === warehouse.id && (
                          <div ref={warehouseMenuRef} className="mobile-product-menu">
                            <button
                              className="mobile-menu-item"
                              onClick={() => {
                                setOpenWarehouseMenuId(null);
                                handleEditWarehouse(warehouse);
                              }}
                            >
                              <EditIcon size={16} color="#f59e0b" />
                              <span>Edit</span>
                            </button>
                            <button
                              className="mobile-menu-item mobile-menu-item-danger"
                              onClick={() => {
                                setOpenWarehouseMenuId(null);
                                handleDeleteWarehouse(warehouse.id);
                              }}
                            >
                              <TrashIcon size={16} color="#ef4444" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User Management */}
      {activeTab === 'users' && (
        <div className="settings-content">
          <div className="settings-section-header">
            <h2>User Management</h2>
            <button
              className="btn btn-primary"
              onClick={() => setShowInviteUser(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <PlusIcon size={16} />
              Invite User
            </button>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isEditing = editingUserId === user.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        {isEditing ? (
                          <input
                            type="text"
                            className="form-input"
                            value={editingUserData.name}
                            onChange={(e) => setEditingUserData({ ...editingUserData, name: e.target.value })}
                            style={{ fontSize: '13px', padding: '6px 10px', minWidth: '150px' }}
                            placeholder="Name"
                          />
                        ) : (
                          <strong>{user.name}</strong>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            type="email"
                            className="form-input"
                            value={editingUserData.email}
                            onChange={(e) => setEditingUserData({ ...editingUserData, email: e.target.value })}
                            style={{ fontSize: '13px', padding: '6px 10px', minWidth: '200px' }}
                            placeholder="Email"
                          />
                        ) : (
                          user.email
                        )}
                      </td>
                      <td>
                        <select
                          className="form-select"
                          value={user.role}
                          onChange={(e) => handleUpdateUserRole(user.id, e.target.value)}
                          style={{ fontSize: '13px', padding: '4px 8px' }}
                          disabled={isEditing}
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="Manager">Manager</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      </td>
                      <td>
                        <span className={`badge ${user.status === 'active' ? 'badge-success' : 'badge-warning'}`}>
                          {user.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          {isEditing ? (
                            <>
                              <button
                                className="btn btn-primary"
                                onClick={() => handleSaveUser(user.id)}
                                title="Save changes"
                                style={{ fontSize: '12px', padding: '4px 12px' }}
                              >
                                <CheckIcon size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                                Save
                              </button>
                              <button
                                className="btn btn-secondary"
                                onClick={handleCancelEdit}
                                title="Cancel editing"
                                style={{ fontSize: '12px', padding: '4px 12px' }}
                              >
                                <CloseIcon size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                className="btn-icon"
                                onClick={() => handleEditUser(user.id, user.name, user.email)}
                                title="Edit user"
                              >
                                <UserIcon size={16} />
                              </button>
                              <button
                                className="btn-icon"
                                onClick={() => handleDeleteUser(user.id)}
                                title="Remove user"
                              >
                                <TrashIcon size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View - Users */}
          <div className="mobile-card-view">
            {users.map((user) => {
              const isEditing = editingUserId === user.id;
              return (
                <div key={user.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <div style={{ flex: 1 }}>
                      {isEditing ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <input
                            type="text"
                            className="form-input"
                            value={editingUserData.name}
                            onChange={(e) => setEditingUserData({ ...editingUserData, name: e.target.value })}
                            style={{ fontSize: '12px', padding: '6px 10px' }}
                            placeholder="Name"
                          />
                          <input
                            type="email"
                            className="form-input"
                            value={editingUserData.email}
                            onChange={(e) => setEditingUserData({ ...editingUserData, email: e.target.value })}
                            style={{ fontSize: '12px', padding: '6px 10px' }}
                            placeholder="Email"
                          />
                        </div>
                      ) : (
                        <>
                          <div className="mobile-card-title">
                            <UserIcon size={14} color="#3b82f6" style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                            {user.name}
                          </div>
                          <div className="mobile-card-subtitle">{user.email}</div>
                        </>
                      )}
                    </div>
                    <span className={`badge ${user.status === 'active' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '10px', padding: '2px 6px' }}>
                      {user.status}
                    </span>
                  </div>
                  
                  <div className="mobile-card-body">
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">Role</span>
                      <select
                        className="form-select"
                        value={user.role}
                        onChange={(e) => handleUpdateUserRole(user.id, e.target.value)}
                        style={{ fontSize: '12px', padding: '4px 8px', width: 'auto' }}
                        disabled={isEditing}
                      >
                        <option value="Administrator">Administrator</option>
                        <option value="Manager">Manager</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="mobile-card-actions">
                    {isEditing ? (
                      <>
                        <button
                          className="btn btn-primary"
                          onClick={() => handleSaveUser(user.id)}
                          style={{ fontSize: '11px', padding: '6px 10px' }}
                        >
                          <CheckIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                          Save
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={handleCancelEdit}
                          style={{ fontSize: '11px', padding: '6px 10px' }}
                        >
                          <CloseIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="btn btn-secondary"
                          onClick={() => handleEditUser(user.id, user.name, user.email)}
                          style={{ fontSize: '11px', padding: '6px 10px', color: '#3b82f6', borderColor: 'rgba(59, 130, 246, 0.3)' }}
                        >
                          <UserIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                          Edit
                        </button>
                        <button
                          className="btn btn-secondary"
                          onClick={() => handleDeleteUser(user.id)}
                          style={{ fontSize: '11px', padding: '6px 10px', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                        >
                          <TrashIcon size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}



      {/* Add Warehouse Modal */}
      {showAddWarehouse && (
        <div className="modal-overlay" onClick={() => setShowAddWarehouse(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Warehouse</h2>
              <button className="modal-close" onClick={() => setShowAddWarehouse(false)}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Warehouse Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Main Warehouse"
                  value={warehouseForm.name}
                  onChange={(e) => setWarehouseForm({...warehouseForm, name: e.target.value})}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Address *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Street address"
                  value={warehouseForm.address}
                  onChange={(e) => setWarehouseForm({...warehouseForm, address: e.target.value})}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="City"
                    value={warehouseForm.city}
                    onChange={(e) => setWarehouseForm({...warehouseForm, city: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">State</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="State"
                    value={warehouseForm.state}
                    onChange={(e) => setWarehouseForm({...warehouseForm, state: e.target.value})}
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
                    value={warehouseForm.zip}
                    onChange={(e) => setWarehouseForm({...warehouseForm, zip: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Country</label>
                  <select
                    className="form-select"
                    value={warehouseForm.country}
                    onChange={(e) => setWarehouseForm({...warehouseForm, country: e.target.value})}
                  >
                    <option>USA</option>
                    <option>Canada</option>
                    <option>Mexico</option>
                  </select>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAddWarehouse(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAddWarehouse}>Add Warehouse</button>
            </div>
          </div>
        </div>
      )}

      {/* Invite User Modal */}
      {showInviteUser && (
        <div className="modal-overlay" onClick={() => setShowInviteUser(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Invite User</h2>
              <button className="modal-close" onClick={() => setShowInviteUser(false)}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="John Doe"
                  value={userForm.name}
                  onChange={(e) => setUserForm({...userForm, name: e.target.value})}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email *</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="john@example.com"
                  value={userForm.email}
                  onChange={(e) => setUserForm({...userForm, email: e.target.value})}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Role *</label>
                <select
                  className="form-select"
                  value={userForm.role}
                  onChange={(e) => setUserForm({...userForm, role: e.target.value})}
                >
                  <option value="Administrator">Administrator</option>
                  <option value="Manager">Manager</option>
                  <option value="Viewer">Viewer</option>
                </select>
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowInviteUser(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleInviteUser}>Send Invitation</button>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Logs */}
      {activeTab === 'inventory' && (
        <div className="settings-content">
          <h2 style={{ marginBottom: '24px' }}>Inventory Adjustment Logs</h2>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Warehouse</th>
                  <th>Old Qty</th>
                  <th>New Qty</th>
                  <th>Change</th>
                  <th>Reason</th>
                  <th>User</th>
                </tr>
              </thead>
              <tbody>
                {inventoryAdjustments && inventoryAdjustments.length > 0 ? (
                  inventoryAdjustments.slice().reverse().map((adj) => (
                    <tr key={adj.id}>
                      <td>{new Date(adj.date).toLocaleDateString()}</td>
                      <td>{adj.productName}</td>
                      <td><code>{adj.sku}</code></td>
                      <td>{adj.warehouseName}</td>
                      <td>{adj.oldQty}</td>
                      <td>{adj.newQty}</td>
                      <td>
                        <span style={{ 
                          color: adj.adjustment > 0 ? '#10b981' : adj.adjustment < 0 ? '#ef4444' : '#94a3b8',
                          fontWeight: 500 
                        }}>
                          {adj.adjustment > 0 ? '+' : ''}{adj.adjustment}
                        </span>
                      </td>
                      <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {adj.reason}
                      </td>
                      <td>{adj.user}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                      No inventory adjustments logged yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View - Inventory Logs */}
          <div className="mobile-card-view">
            {inventoryAdjustments && inventoryAdjustments.length > 0 ? (
              inventoryAdjustments.slice().reverse().map((adj) => (
                <div key={adj.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <div>
                      <div className="mobile-card-title">
                        <ClipboardIcon size={14} color="#3b82f6" style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                        {adj.productName}
                      </div>
                      <div className="mobile-card-subtitle">
                        SKU: {adj.sku} • {adj.warehouseName}
                      </div>
                    </div>
                    <span style={{ 
                      fontSize: '11px',
                      fontWeight: 500,
                      color: adj.adjustment > 0 ? '#10b981' : adj.adjustment < 0 ? '#ef4444' : '#94a3b8',
                      padding: '2px 6px',
                      borderRadius: '6px',
                      background: adj.adjustment > 0 ? 'rgba(16, 185, 129, 0.1)' : adj.adjustment < 0 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(148, 163, 184, 0.1)'
                    }}>
                      {adj.adjustment > 0 ? '+' : ''}{adj.adjustment}
                    </span>
                  </div>
                  
                  <div className="mobile-card-body">
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">Date</span>
                      <span className="mobile-card-value">{new Date(adj.date).toLocaleDateString()}</span>
                    </div>
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">Old Qty → New Qty</span>
                      <span className="mobile-card-value">{adj.oldQty} → {adj.newQty}</span>
                    </div>
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">Reason</span>
                      <span className="mobile-card-value" style={{ fontSize: '12px' }}>{adj.reason}</span>
                    </div>
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">User</span>
                      <span className="mobile-card-value">{adj.user}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', padding: '32px 16px', color: '#94a3b8' }}>
                <ClipboardIcon size={40} color="#475569" />
                <p style={{ marginTop: '12px', fontSize: '14px' }}>No inventory adjustments logged yet</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Trash */}
      {activeTab === 'trash' && (
        <div className="settings-content">
          <h2 style={{ marginBottom: '24px' }}>Deleted Products</h2>
          {deletedProducts && deletedProducts.length > 0 ? (
            <>
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product Name</th>
                      <th>SKU</th>
                      <th>Vendor</th>
                      <th>Deleted Date</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deletedProducts.map((product) => (
                      <tr key={product.id}>
                        <td><strong>{product.name}</strong></td>
                        <td><code>{product.sku}</code></td>
                        <td>{product.vendor}</td>
                        <td>{(product as any).deletedAt ? new Date((product as any).deletedAt).toLocaleDateString() : 'N/A'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-secondary"
                              onClick={() => restoreProduct(product.id)}
                              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px', fontSize: '13px' }}
                            >
                              <RefreshIcon size={14} />
                              Restore
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View - Trash */}
              <div className="mobile-card-view" style={{ display: 'none' }}>
                {deletedProducts.map((product) => (
                  <div key={product.id} style={{
                    background: 'rgba(30, 41, 59, 0.6)',
                    backdropFilter: 'blur(10px)',
                    WebkitBackdropFilter: 'blur(10px)',
                    border: '1px solid rgba(148, 163, 184, 0.2)',
                    borderRadius: '12px',
                    padding: '16px',
                    marginBottom: '12px',
                    maxWidth: '100%',
                    boxSizing: 'border-box',
                    overflowX: 'hidden'
                  }}>
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontWeight: 600, color: '#f1f5f9', fontSize: '15px', marginBottom: '4px' }}>
                        {product.name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                        SKU: <code style={{ fontSize: '11px', padding: '2px 6px', background: 'rgba(15, 23, 42, 0.6)', borderRadius: '4px' }}>{product.sku}</code>
                      </div>
                    </div>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '13px',
                      color: '#94a3b8',
                      marginBottom: '12px',
                      maxWidth: '100%',
                      overflowX: 'hidden',
                      flexWrap: 'wrap',
                      gap: '8px'
                    }}>
                      <div>
                        <span style={{ color: '#64748b' }}>Vendor: </span>
                        <span style={{ color: '#cbd5e1' }}>{product.vendor}</span>
                      </div>
                      <div>
                        <span style={{ color: '#64748b' }}>Deleted: </span>
                        <span style={{ color: '#cbd5e1' }}>{(product as any).deletedAt ? new Date((product as any).deletedAt).toLocaleDateString() : 'N/A'}</span>
                      </div>
                    </div>
                    <button
                      className="btn btn-secondary"
                      onClick={() => restoreProduct(product.id)}
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        gap: '8px', 
                        width: '100%',
                        padding: '10px'
                      }}
                    >
                      <RefreshIcon size={14} />
                      Restore Product
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="card">
              <div className="card-body" style={{ textAlign: 'center', padding: '60px 20px' }}>
                <TrashIcon size={48} color="#64748b" style={{ marginBottom: '16px', opacity: 0.5 }} />
                <h3 style={{ marginBottom: '8px', color: '#94a3b8' }}>Trash is Empty</h3>
                <p style={{ color: '#64748b', fontSize: '14px' }}>
                  Deleted products will appear here and can be restored
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Help */}
      {activeTab === 'help' && (
        <div className="settings-content">
          <div className="card">
            <div className="card-header">
              <h3>Help & Getting Started</h3>
              <p className="settings-description-mobile" style={{ fontSize: '13px', color: '#94a3b8', marginTop: '8px', fontWeight: 400 }}>
                Learn how to use Woo Inventory and explore features
              </p>
            </div>
            <div className="card-body">
              {/* App Tour */}
              <div style={{ marginBottom: '32px' }}>
                <h4 style={{ fontSize: '16px', color: '#f1f5f9', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🎓 Interactive App Tour
                </h4>
                <p style={{ fontSize: '14px', color: '#cbd5e1', marginBottom: '16px', lineHeight: '1.6' }}>
                  Take a guided tour of Woo Inventory to learn about key features including the Dashboard, Products, Purchase Orders, Vendors, Reports, and Settings.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    localStorage.removeItem('tour_completed');
                    toast.success('App tour reset!', {
                      description: 'Refresh the page to start the tour'
                    });
                    setTimeout(() => window.location.reload(), 1500);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <RefreshIcon size={16} />
                  Restart App Tour
                </button>
              </div>

              {/* Quick Start Guide */}
              <div style={{ 
                marginBottom: '32px',
                padding: '20px',
                background: 'rgba(15, 23, 42, 0.5)',
                borderRadius: '8px',
                border: '1px solid rgba(148, 163, 184, 0.2)'
              }}>
                <h4 style={{ fontSize: '16px', color: '#f1f5f9', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  🚀 Quick Start Guide
                </h4>
                <ol style={{ fontSize: '14px', color: '#cbd5e1', lineHeight: '1.8', paddingLeft: '20px', margin: 0 }}>
                  <li>Add your first <strong>Warehouse</strong> in Settings → Warehouses</li>
                  <li>Add <strong>Vendors</strong> (suppliers) in the Vendors section</li>
                  <li>Create <strong>Products</strong> and assign them to warehouses</li>
                  <li>Generate <strong>Purchase Orders</strong> when you need to restock</li>
                  <li>Track <strong>Inventory</strong> levels and get low stock alerts</li>
                  <li>View <strong>Reports</strong> to analyze your business</li>
                </ol>
              </div>

              {/* Features Overview */}
              <div style={{ marginBottom: '32px' }}>
                <h4 style={{ fontSize: '16px', color: '#f1f5f9', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  ✨ Key Features
                </h4>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div style={{ padding: '12px', background: 'rgba(15, 23, 42, 0.3)', borderRadius: '6px', border: '1px solid rgba(148, 163, 184, 0.1)' }}>
                    <strong style={{ color: '#3b82f6', fontSize: '14px' }}>📦 Inventory Management</strong>
                    <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px', marginBottom: 0 }}>Track stock levels across multiple warehouses with real-time updates</p>
                  </div>
                  <div style={{ padding: '12px', background: 'rgba(15, 23, 42, 0.3)', borderRadius: '6px', border: '1px solid rgba(148, 163, 184, 0.1)' }}>
                    <strong style={{ color: '#3b82f6', fontSize: '14px' }}>📄 Purchase Orders</strong>
                    <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px', marginBottom: 0 }}>Create POs and automatically email them to vendors</p>
                  </div>
                  <div style={{ padding: '12px', background: 'rgba(15, 23, 42, 0.3)', borderRadius: '6px', border: '1px solid rgba(148, 163, 184, 0.1)' }}>
                    <strong style={{ color: '#3b82f6', fontSize: '14px' }}>🔔 Low Stock Alerts</strong>
                    <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px', marginBottom: 0 }}>Set thresholds and get notified when inventory runs low</p>
                  </div>
                  <div style={{ padding: '12px', background: 'rgba(15, 23, 42, 0.3)', borderRadius: '6px', border: '1px solid rgba(148, 163, 184, 0.1)' }}>
                    <strong style={{ color: '#3b82f6', fontSize: '14px' }}>🔄 WooCommerce Sync</strong>
                    <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px', marginBottom: 0 }}>Automatically sync products from your WooCommerce store</p>
                  </div>
                  <div style={{ padding: '12px', background: 'rgba(15, 23, 42, 0.3)', borderRadius: '6px', border: '1px solid rgba(148, 163, 184, 0.1)' }}>
                    <strong style={{ color: '#3b82f6', fontSize: '14px' }}>📊 Reports & Analytics</strong>
                    <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px', marginBottom: 0 }}>Gain insights with detailed inventory and sales reports</p>
                  </div>
                </div>
              </div>

              {/* Support */}
              <div style={{ 
                padding: '20px',
                background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(37, 99, 235, 0.05) 100%)',
                borderRadius: '8px',
                border: '1px solid rgba(59, 130, 246, 0.2)'
              }}>
                <h4 style={{ fontSize: '16px', color: '#f1f5f9', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  💡 Need Help?
                </h4>
                <p style={{ fontSize: '14px', color: '#cbd5e1', marginBottom: 0, lineHeight: '1.6' }}>
                  This is a demo application. For production use, configure WooCommerce integration in Settings → WooCommerce and set up email notifications in Settings → Email.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
