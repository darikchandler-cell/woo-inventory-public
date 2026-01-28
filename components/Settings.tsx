import React, { useState, useRef, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { useData } from './DataContext';
import { getGeneralSettings, getWooCommerceSettings, getEmailSettings } from '../utils/settingsHelpers';
import { SettingsIcon, GlobeIcon, EmailIcon, SaveIcon, UploadIcon, TrashIcon, PlusIcon, UserIcon, BuildingIcon, RefreshIcon, ClipboardIcon, CheckIcon, CloseIcon, EditIcon, MoreVerticalIcon } from './Icons';
import { buildLowStockEmail, parseNotificationRecipients, sendEmail, testEmailConfig } from '../utils/email';
import { testWooCommerceConnection, diagnoseWooCommerceSetup, getWooCommerceConfig } from '../utils/woocommerce';
import { SortableHeader } from './ui/SortableHeader';
import { sortRows, type SortDirection } from '../utils/sort';

type UserSortField = 'name' | 'email' | 'role' | 'status';
type InventorySortField = 'date' | 'productName' | 'sku' | 'warehouseName' | 'oldQty' | 'newQty' | 'adjustment' | 'reason' | 'user';
type DeletedSortField = 'name' | 'sku' | 'vendor' | 'deletedAt';
type SettingsTestStatus = { state: 'idle' | 'success' | 'error'; message?: string; error?: string };

type InputWithClearProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
  clearLabel: string;
};

const InputWithClear = ({ value, onChange, onClear, clearLabel, className, ...props }: InputWithClearProps) => (
  <div className="input-with-clear">
    <input
      {...props}
      value={value}
      onChange={onChange}
      className={`form-input input-with-clear-input${className ? ` ${className}` : ''}`}
    />
    {value !== '' && (
      <button type="button" className="input-clear-btn" onClick={onClear} aria-label={clearLabel}>
        <CloseIcon size={14} />
      </button>
    )}
  </div>
);

export default function Settings() {
  const { settings, updateSettings, warehouses, addWarehouse, updateWarehouse, deleteWarehouse, users, addUser, updateUser, deleteUser, deletedProducts = [], restoreProduct, inventoryAdjustments = [] } = useData();
  const [activeTab, setActiveTab] = useState('general');
  const [showMobileTabs, setShowMobileTabs] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generalSettingsObj = getGeneralSettings(settings);
  const wooSettingsObj = getWooCommerceSettings(settings);
  const emailSettingsObj = getEmailSettings(settings);

  const [logoPreview, setLogoPreview] = useState(generalSettingsObj.companyLogo || '');
  const [showAddWarehouse, setShowAddWarehouse] = useState(false);
  const [showInviteUser, setShowInviteUser] = useState(false);
  const [openWarehouseMenuId, setOpenWarehouseMenuId] = useState<string | null>(null);
  const warehouseMenuRef = useRef<HTMLDivElement>(null);
  const [userSortField, setUserSortField] = useState<UserSortField>('name');
  const [userSortDirection, setUserSortDirection] = useState<SortDirection>('asc');
  const [inventorySortField, setInventorySortField] = useState<InventorySortField>('date');
  const [inventorySortDirection, setInventorySortDirection] = useState<SortDirection>('desc');
  const [deletedSortField, setDeletedSortField] = useState<DeletedSortField>('deletedAt');
  const [deletedSortDirection, setDeletedSortDirection] = useState<SortDirection>('desc');
  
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
    storeUrl: wooSettingsObj.storeUrl || '',
    consumerKey: wooSettingsObj.consumerKey || '',
    consumerSecret: wooSettingsObj.consumerSecret || '',
    autoSync: wooSettingsObj.autoSync ?? true,
    syncInterval: wooSettingsObj.syncInterval || 'daily'
  });

  const [generalSettings, setGeneralSettings] = useState({
    companyLogo: generalSettingsObj.companyLogo || '',
    companyName: generalSettingsObj.companyName || '',
    websiteUrl: generalSettingsObj.websiteUrl || '',
    companyAddress: generalSettingsObj.companyAddress || '',
    companyCity: generalSettingsObj.companyCity || '',
    companyState: generalSettingsObj.companyState || '',
    companyZip: generalSettingsObj.companyZip || '',
    companyCountry: generalSettingsObj.companyCountry || '',
    companyTaxId: generalSettingsObj.companyTaxId || '',
    companyEmail: generalSettingsObj.companyEmail || emailSettingsObj.fromEmail || '',
    notificationRecipients: generalSettingsObj.notificationRecipients || '',
    defaultLowStockThreshold: generalSettingsObj.defaultLowStockThreshold || '',
    defaultReorderLevel: generalSettingsObj.defaultReorderLevel || '',
    // Deliver To fields removed - now uses warehouse information from PO instead
    // Keeping in state for backward compatibility but not displayed in UI
    deliverToName: generalSettingsObj.deliverToName || '',
    deliverToAddress: generalSettingsObj.deliverToAddress || '',
    deliverToCity: generalSettingsObj.deliverToCity || '',
    deliverToState: generalSettingsObj.deliverToState || '',
    deliverToZip: generalSettingsObj.deliverToZip || '',
    deliverToCountry: generalSettingsObj.deliverToCountry || '',
    deliverToTaxId: generalSettingsObj.deliverToTaxId || ''
  });

  const [emailSettings, setEmailSettings] = useState({
    provider: emailSettingsObj.provider || 'ses',
    fromEmail: emailSettingsObj.fromEmail || '',
    fromName: emailSettingsObj.fromName || 'Woo Inventory',
    // AWS SES
    sesRegion: emailSettingsObj.sesRegion || 'us-east-1',
    sesAccessKeyId: emailSettingsObj.sesAccessKeyId || '',
    sesSecretAccessKey: emailSettingsObj.sesSecretAccessKey || '',
    // Zoho
    zohoSmtpHost: emailSettingsObj.zohoSmtpHost || 'smtp.zoho.com',
    zohoSmtpPort: emailSettingsObj.zohoSmtpPort || 587,
    zohoUsername: emailSettingsObj.zohoUsername || '',
    zohoPassword: emailSettingsObj.zohoPassword || ''
  });
  const [testingEmail, setTestingEmail] = useState(false);
  const [showTestEmailModal, setShowTestEmailModal] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState('');
  const [emailTestStatus, setEmailTestStatus] = useState<SettingsTestStatus>({ state: 'idle' });
  const [testingStockEmail, setTestingStockEmail] = useState(false);
  const [stockEmailStatus, setStockEmailStatus] = useState<SettingsTestStatus>({ state: 'idle' });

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
  const [wooTestStatus, setWooTestStatus] = useState<SettingsTestStatus>({ state: 'idle' });
  
  // User editing state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserData, setEditingUserData] = useState({ name: '', email: '' });

  const settingsTabs = [
    { id: 'general', label: 'General', Icon: SettingsIcon },
    { id: 'email', label: 'Email', Icon: EmailIcon },
    { id: 'woocommerce', label: 'WooCommerce', Icon: GlobeIcon },
    { id: 'warehouses', label: 'Warehouses', Icon: BuildingIcon },
    { id: 'users', label: 'Users', Icon: UserIcon },
    { id: 'inventory', label: 'Inventory', Icon: ClipboardIcon },
    { id: 'trash', label: `Trash (${deletedProducts?.length || 0})`, Icon: TrashIcon }
  ];

  const activeTabLabel = settingsTabs.find(tab => tab.id === activeTab)?.label || 'Settings';

  const handleTabSelect = (tabId: string) => {
    setActiveTab(tabId);
    setShowMobileTabs(false);
  };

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
      processLogoFile(file);
    }
  };

  const processLogoFile = (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo file size must be less than 2MB');
      return;
    }
    
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setLogoPreview(base64String);
      setGeneralSettings({ ...generalSettings, companyLogo: base64String });
      toast.success('Logo uploaded successfully');
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith('image/')) {
        processLogoFile(file);
      } else {
        toast.error('Please upload an image file (PNG, JPG, or SVG)');
      }
    }
  };

  const handleRemoveLogo = () => {
    setLogoPreview('');
    setGeneralSettings({ ...generalSettings, companyLogo: '' });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    toast.success('Logo removed');
  };

  const handleSaveGeneralSettings = async () => {
    try {
      await updateSettings({
        general: generalSettings
      });
      toast.success('General settings saved successfully!');
    } catch (error) {
      toast.error('Failed to save general settings', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    }
  };

  const handleSaveEmailSettings = async () => {
    try {
      await updateSettings({
        email: emailSettings,
        general: generalSettings
      });
      toast.success('Email settings saved!', {
        description: 'Email configuration has been updated'
      });
    } catch (error) {
      toast.error('Failed to save email settings', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    }
  };

  const openTestEmailModal = () => {
    setTestEmailRecipient(emailSettings.fromEmail || '');
    setShowTestEmailModal(true);
  };

  const handleTestEmail = async (recipientOverride?: string) => {
    // Validate required fields
    if (!emailSettings.fromEmail || !emailSettings.fromName) {
      toast.error('Missing required fields', {
        description: 'Please fill in From Email and From Name'
      });
      setEmailTestStatus({
        state: 'error',
        error: 'From Email and From Name are required to send a test email.'
      });
      return false;
    }

    if (emailSettings.provider === 'ses') {
      if (!emailSettings.sesAccessKeyId || !emailSettings.sesSecretAccessKey || !emailSettings.sesRegion) {
        toast.error('Missing AWS SES credentials', {
          description: 'Please provide Access Key ID, Secret Access Key, and Region'
        });
        setEmailTestStatus({
          state: 'error',
          error: 'Missing AWS SES credentials. Provide Access Key ID, Secret Access Key, and Region.'
        });
        return false;
      }
    }

    if (emailSettings.provider === 'zoho') {
      if (!emailSettings.zohoUsername || !emailSettings.zohoPassword || !emailSettings.zohoSmtpHost) {
        toast.error('Missing Zoho credentials', {
          description: 'Please provide SMTP username, password, and host'
        });
        setEmailTestStatus({
          state: 'error',
          error: 'Missing Zoho credentials. Provide SMTP username, password, and host.'
        });
        return false;
      }
    }

    const recipientEmail = (recipientOverride || emailSettings.fromEmail || '').trim();
    if (!recipientEmail) {
      toast.error('Missing test email address', {
        description: 'Please enter a valid email to send the test'
      });
      setEmailTestStatus({
        state: 'error',
        error: 'Test email address is required.'
      });
      return false;
    }

    setTestingEmail(true);
    
    try {
      const result = await testEmailConfig(emailSettings as any, { toEmail: recipientEmail });
      
      // Clean emojis from all messages
      const emojiPattern = /[\u2700-\u27BF\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
      const cleanEmoji = (str: string | undefined) => str ? str.replace(emojiPattern, '').trim() : '';
      
      if (result.success) {
        setEmailTestStatus({
          state: 'success',
          message: cleanEmoji(result.message)
        });
        toast.success('Email Test Successful', {
          description: cleanEmoji(result.message) || 'Email test completed successfully',
          duration: 6000
        });
      } else {
        setEmailTestStatus({
          state: 'error',
          message: cleanEmoji(result.message),
          error: cleanEmoji(result.error)
        });
        toast.error('Email Test Failed', {
          description: cleanEmoji(result.error) || cleanEmoji(result.message) || 'Email test failed',
          duration: 6000
        });
      }
    } catch (error) {
      setEmailTestStatus({
        state: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      toast.error('Email test error', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    } finally {
      setTestingEmail(false);
    }

    return true;
  };

  const handleTestStockEmail = async () => {
    const recipients = parseNotificationRecipients(String(generalSettings.notificationRecipients || ''));
    if (recipients.length === 0) {
      toast.error('Missing notification recipients', {
        description: 'Add at least one email address for low stock notifications.'
      });
      setStockEmailStatus({
        state: 'error',
        error: 'Notification recipients are required.'
      });
      return;
    }

    if (!emailSettings.fromEmail || !emailSettings.fromName || !emailSettings.provider) {
      toast.error('Email settings not configured', {
        description: 'Please configure your email provider settings first.'
      });
      setStockEmailStatus({
        state: 'error',
        error: 'Email provider settings are required.'
      });
      return;
    }

    setTestingStockEmail(true);
    try {
      const { subject, html, text } = buildLowStockEmail({
        companyName: generalSettings.companyName || 'Woo Inventory',
        outOfStockItems: [{
          name: 'Sample Product (Out of Stock)',
          sku: 'SAMPLE-OUT',
          quantity: 0,
          threshold: 5
        }],
        lowStockItems: [{
          name: 'Sample Product (Low Stock)',
          sku: 'SAMPLE-LOW',
          quantity: 2,
          threshold: 5
        }]
      });

      const result = await sendEmail(emailSettings as any, {
        to: recipients,
        subject: `TEST: ${subject}`,
        htmlBody: html,
        textBody: text
      } as any);

      if (result.success) {
        setStockEmailStatus({
          state: 'success',
          message: result.message
        });
        toast.success('Test notification sent', {
          description: result.message
        });
      } else {
        setStockEmailStatus({
          state: 'error',
          error: result.error || result.message
        });
        toast.error('Test notification failed', {
          description: result.error || result.message
        });
      }
    } catch (error) {
      setStockEmailStatus({
        state: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      toast.error('Test notification error', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    } finally {
      setTestingStockEmail(false);
    }
  };

  const handleSubmitTestEmail = async () => {
    const recipient = testEmailRecipient.trim();
    if (!recipient) {
      toast.error('Test email address required', {
        description: 'Enter the email address to receive the test'
      });
      return;
    }

    const didAttempt = await handleTestEmail(recipient);
    if (didAttempt) {
      setShowTestEmailModal(false);
    }
  };

  const handleSaveWooSettings = async () => {
    try {
      await updateSettings({
        woocommerce: wooSettings
      });
      toast.success('WooCommerce settings saved successfully!');
    } catch (error) {
      toast.error('Failed to save WooCommerce settings', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    }
  };

  const handleTestWooCommerce = async () => {
    // Validate required fields
    if (!wooSettings.storeUrl || !wooSettings.consumerKey || !wooSettings.consumerSecret) {
      toast.error('Missing required fields', {
        description: 'Please fill in Store URL, Consumer Key, and Consumer Secret'
      });
      setWooTestStatus({
        state: 'error',
        error: 'Store URL, Consumer Key, and Consumer Secret are required.'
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
        setWooTestStatus({
          state: 'success',
          message: result.message
        });
        toast.success('WooCommerce Connection Successful', {
          description: result.message,
          duration: 6000
        });
      } else {
        setWooTestStatus({
          state: 'error',
          message: result.message,
          error: result.error
        });
        toast.error('WooCommerce Connection Failed', {
          description: result.error || result.message,
          duration: 6000
        });
      }
    } catch (error) {
      setWooTestStatus({
        state: 'error',
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      });
      toast.error('Connection test error', {
        description: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    } finally {
      setTestingWoo(false);
    }
  };

  const _handleDiagnoseWooCommerce = async () => {
    setTestingWoo(true);
    
    try {
      const config = getWooCommerceConfig();
      const diagnosis = await diagnoseWooCommerceSetup();
      
      console.log('🔍 WooCommerce Diagnostic Results:', { config, diagnosis });
      
      if (diagnosis.proxyStatus === 'running') {
        toast.success('Backend Proxy is Running', {
          description: `Connected to ${diagnosis.proxyUrl}`,
          duration: 5000
        });
      } else if (diagnosis.proxyStatus === 'not-running') {
        toast.error('Backend Proxy Not Running', {
          description: diagnosis.error || 'Start backend with: cd backend && npm start',
          duration: 8000
        });
      } else {
        toast.warning('Backend Proxy Error', {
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

  const handleUserSort = (field: UserSortField) => {
    if (userSortField === field) {
      setUserSortDirection(userSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setUserSortField(field);
      setUserSortDirection('asc');
    }
  };

  const handleInventorySort = (field: InventorySortField) => {
    if (inventorySortField === field) {
      setInventorySortDirection(inventorySortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setInventorySortField(field);
      setInventorySortDirection('asc');
    }
  };

  const handleDeletedSort = (field: DeletedSortField) => {
    if (deletedSortField === field) {
      setDeletedSortDirection(deletedSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setDeletedSortField(field);
      setDeletedSortDirection('asc');
    }
  };

  const sortedUsers = useMemo(() => {
    return sortRows(users, (user) => {
      switch (userSortField) {
        case 'name':
          return user.name;
        case 'email':
          return user.email;
        case 'role':
          return user.role;
        case 'status':
          return user.status;
        default:
          return user.name;
      }
    }, userSortDirection);
  }, [users, userSortField, userSortDirection]);

  const sortedInventoryAdjustments = useMemo(() => {
    return sortRows(inventoryAdjustments, (adj) => {
      switch (inventorySortField) {
        case 'date':
          return new Date(adj.date);
        case 'productName':
          return adj.productName;
        case 'sku':
          return adj.sku;
        case 'warehouseName':
          return adj.warehouseName;
        case 'oldQty':
          return adj.oldQty;
        case 'newQty':
          return adj.newQty;
        case 'adjustment':
          return adj.adjustment;
        case 'reason':
          return adj.reason;
        case 'user':
          return adj.user;
        default:
          return new Date(adj.date);
      }
    }, inventorySortDirection);
  }, [inventoryAdjustments, inventorySortField, inventorySortDirection]);

  const sortedDeletedProducts = useMemo(() => {
    return sortRows(deletedProducts, (product) => {
      const deletedAt = (product as any).deletedAt ? new Date((product as any).deletedAt) : new Date(0);
      switch (deletedSortField) {
        case 'name':
          return product.name;
        case 'sku':
          return product.sku;
        case 'vendor':
          return product.vendor;
        case 'deletedAt':
          return deletedAt;
        default:
          return deletedAt;
      }
    }, deletedSortDirection);
  }, [deletedProducts, deletedSortField, deletedSortDirection]);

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
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <SettingsIcon size={24} color="var(--color-primary)" />
          Settings
        </h1>
        <p>Manage your application settings and configurations</p>
      </div>

      {/* Settings Tabs */}
      <div className="settings-tabs">
        {/* Desktop: Buttons - Hidden on mobile */}
        <div className="settings-tabs-desktop">
          {settingsTabs.map(tab => (
            <button
              key={tab.id}
              className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => handleTabSelect(tab.id)}
            >
              <tab.Icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Mobile: Dropdown - Hidden on desktop */}
        <div className="settings-tabs-mobile">
          <button
            className="btn btn-secondary settings-tabs-trigger"
            onClick={() => setShowMobileTabs(true)}
            type="button"
          >
            <span className="settings-tabs-trigger-content">
              <SettingsIcon size={16} />
              {activeTabLabel}
            </span>
            <MoreVerticalIcon size={16} />
          </button>
        </div>
      </div>

      {showMobileTabs && (
        <div
          className="modal-overlay"
          onClick={() => setShowMobileTabs(false)}
        >
          <div
            className="modal mobile-tabs-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Settings Sections</h2>
              <button
                className="modal-close"
                onClick={() => setShowMobileTabs(false)}
                aria-label="Close settings sections"
                type="button"
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="mobile-tabs-list">
                {settingsTabs.map(tab => (
                  <button
                    key={tab.id}
                    className={`mobile-tab-item ${activeTab === tab.id ? 'active' : ''}`}
                    onClick={() => handleTabSelect(tab.id)}
                    type="button"
                  >
                    <tab.Icon size={18} />
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* General Settings */}
      {activeTab === 'general' && (
        <div className="settings-content">
          <div className="card">
            <div className="card-header">
              <h3>Company Information</h3>
            </div>
            <div className="card-body">
              {/* Company Logo - First */}
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Company Logo</label>
                <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '12px' }}>
                  Upload your company logo (Max 2MB, PNG, JPG, or SVG). Drag and drop or click to upload.
                </p>
                
                <input
                  id="logo-file-input"
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  style={{ display: 'none' }}
                />

                {logoPreview ? (
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={(e) => {
                      // Only trigger file picker if clicking on the area, not the button
                      if ((e.target as HTMLElement).tagName !== 'BUTTON' && !(e.target as HTMLElement).closest('button')) {
                        fileInputRef.current?.click();
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '16px',
                      padding: '16px',
                      background: 'rgba(var(--color-surface-strong-rgb), 0.5)',
                      borderRadius: '8px',
                      border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(var(--color-primary-rgb), 0.5)';
                      e.currentTarget.style.background = 'rgba(var(--color-surface-strong-rgb), 0.6)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(var(--color-border-rgb), 0.2)';
                      e.currentTarget.style.background = 'rgba(var(--color-surface-strong-rgb), 0.5)';
                    }}
                    title="Drag a new logo here or click to change"
                  >
                    <img
                      src={logoPreview}
                      alt="Company Logo"
                      style={{
                        width: '80px',
                        height: '80px',
                        objectFit: 'contain',
                        borderRadius: '8px',
                        background: 'linear-gradient(135deg, rgba(var(--color-surface-rgb), 0.8) 0%, rgba(var(--color-surface-muted-rgb), 0.8) 100%)',
                        border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                        padding: '8px',
                        backdropFilter: 'blur(10px)',
                        pointerEvents: 'none'
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: '14px', color: 'var(--color-text-primary)', marginBottom: '4px' }}>Logo uploaded</p>
                      <p style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Drag a new logo here or click to change</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveLogo();
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                      <TrashIcon size={16} />
                      Remove
                    </button>
                  </div>
                ) : (
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '12px',
                      padding: '32px',
                      border: '2px dashed rgba(var(--color-border-rgb), 0.3)',
                      borderRadius: '12px',
                      background: 'rgba(var(--color-surface-strong-rgb), 0.3)',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      borderColor: 'rgba(var(--color-border-rgb), 0.3)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(var(--color-primary-rgb), 0.5)';
                      e.currentTarget.style.background = 'rgba(var(--color-surface-strong-rgb), 0.5)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(var(--color-border-rgb), 0.3)';
                      e.currentTarget.style.background = 'rgba(var(--color-surface-strong-rgb), 0.3)';
                    }}
                  >
                    <UploadIcon size={32} />
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ fontSize: '14px', color: 'var(--color-text-primary)', marginBottom: '4px', fontWeight: '500' }}>
                        Drag and drop your logo here
                      </p>
                      <p style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        or click to browse
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <hr style={{ margin: '32px 0', border: 'none', borderTop: '1px solid rgba(var(--color-border-rgb), 0.2)' }} />

              {/* Company Information */}
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: 'var(--color-text-primary)' }}>Company Information</h3>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Company Name</label>
                <InputWithClear
                  type="text"
                  value={generalSettings.companyName}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, companyName: e.target.value })}
                  onClear={() => setGeneralSettings({ ...generalSettings, companyName: '' })}
                  clearLabel="Clear company name"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Tax ID</label>
                <InputWithClear
                  type="text"
                  value={generalSettings.companyTaxId}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, companyTaxId: e.target.value })}
                  onClear={() => setGeneralSettings({ ...generalSettings, companyTaxId: '' })}
                  clearLabel="Clear tax ID"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Company Address</label>
                <InputWithClear
                  type="text"
                  value={generalSettings.companyAddress}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, companyAddress: e.target.value })}
                  onClear={() => setGeneralSettings({ ...generalSettings, companyAddress: '' })}
                  clearLabel="Clear company address"
                />
              </div>

              <div className="form-row" style={{ marginBottom: '24px' }}>
                <div className="form-group">
                  <label className="form-label">City</label>
                  <InputWithClear
                    type="text"
                    value={generalSettings.companyCity}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, companyCity: e.target.value })}
                    onClear={() => setGeneralSettings({ ...generalSettings, companyCity: '' })}
                    clearLabel="Clear company city"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">State</label>
                  <InputWithClear
                    type="text"
                    value={generalSettings.companyState}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, companyState: e.target.value })}
                    onClear={() => setGeneralSettings({ ...generalSettings, companyState: '' })}
                    clearLabel="Clear company state"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">ZIP</label>
                  <InputWithClear
                    type="text"
                    value={generalSettings.companyZip}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, companyZip: e.target.value })}
                    onClear={() => setGeneralSettings({ ...generalSettings, companyZip: '' })}
                    clearLabel="Clear company ZIP"
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Country</label>
                <InputWithClear
                  type="text"
                  value={generalSettings.companyCountry}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, companyCountry: e.target.value })}
                  onClear={() => setGeneralSettings({ ...generalSettings, companyCountry: '' })}
                  clearLabel="Clear company country"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Company Email</label>
                <InputWithClear
                  type="email"
                  value={generalSettings.companyEmail}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, companyEmail: e.target.value })}
                  onClear={() => setGeneralSettings({ ...generalSettings, companyEmail: '' })}
                  clearLabel="Clear company email"
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Website URL</label>
                <InputWithClear
                  type="url"
                  value={generalSettings.websiteUrl}
                  onChange={(e) => setGeneralSettings({ ...generalSettings, websiteUrl: e.target.value })}
                  onClear={() => setGeneralSettings({ ...generalSettings, websiteUrl: '' })}
                  clearLabel="Clear website URL"
                />
              </div>

              {/* Deliver To Information removed - now uses warehouse information from PO */}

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
              <div className="settings-card-header">
                <div className="settings-card-header-left">
                  <h3>Email Configuration</h3>
                  <p className="settings-description-mobile" style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '8px', fontWeight: 400 }}>
                    Configure email settings for purchase orders, low stock alerts, and notifications
                  </p>
                </div>
                <div className="settings-status">
                  <span
                    className={`badge ${
                      testingEmail
                        ? 'badge-info'
                        : emailTestStatus.state === 'success'
                        ? 'badge-success'
                        : emailTestStatus.state === 'error'
                        ? 'badge-danger'
                        : 'badge-warning'
                    }`}
                  >
                    {testingEmail
                      ? 'Testing...'
                      : emailTestStatus.state === 'success'
                      ? 'Configured'
                      : emailTestStatus.state === 'error'
                      ? 'Error'
                      : 'Not tested'}
                  </span>
                  {!testingEmail && emailTestStatus.state === 'error' && (
                    <span className="settings-status-error">
                      {emailTestStatus.error || emailTestStatus.message}
                    </span>
                  )}
                </div>
              </div>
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
                <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '8px' }}>
                  Select your preferred email service provider
                </p>
              </div>

              {/* Common Email Settings */}
              <div className="form-row" style={{ marginBottom: '24px' }}>
                <div className="form-group">
                  <label className="form-label">From Email *</label>
                  <InputWithClear
                    type="email"
                    value={emailSettings.fromEmail || ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, fromEmail: e.target.value })}
                    onClear={() => setEmailSettings({ ...emailSettings, fromEmail: '' })}
                    clearLabel="Clear from email"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">From Name *</label>
                  <InputWithClear
                    type="text"
                    value={emailSettings.fromName || ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, fromName: e.target.value })}
                    onClear={() => setEmailSettings({ ...emailSettings, fromName: '' })}
                    clearLabel="Clear from name"
                    required
                  />
                </div>
              </div>

              {/* AWS SES Configuration */}
              {emailSettings.provider === 'ses' && (
                <div style={{ 
                  padding: '20px', 
                  background: 'rgba(var(--color-primary-rgb), 0.05)', 
                  border: '1px solid rgba(var(--color-primary-rgb), 0.2)',
                  borderRadius: '8px',
                  marginBottom: '24px'
                }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-primary)', marginBottom: '16px' }}>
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
                    <InputWithClear
                      type="text"
                      value={emailSettings.sesAccessKeyId || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, sesAccessKeyId: e.target.value })}
                      onClear={() => setEmailSettings({ ...emailSettings, sesAccessKeyId: '' })}
                      clearLabel="Clear access key ID"
                      autoComplete="off"
                    />
                    <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                      Get from AWS IAM Console
                    </p>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Secret Access Key *</label>
                    <InputWithClear
                      type="password"
                      value={emailSettings.sesSecretAccessKey || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, sesSecretAccessKey: e.target.value })}
                      onClear={() => setEmailSettings({ ...emailSettings, sesSecretAccessKey: '' })}
                      clearLabel="Clear secret access key"
                      autoComplete="new-password"
                    />
                    <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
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
                    <InputWithClear
                      type="text"
                      value={emailSettings.zohoSmtpHost || ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, zohoSmtpHost: e.target.value })}
                      onClear={() => setEmailSettings({ ...emailSettings, zohoSmtpHost: '' })}
                      clearLabel="Clear SMTP host"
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
                  <InputWithClear
                    type="email"
                    value={emailSettings.zohoUsername || ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, zohoUsername: e.target.value })}
                    onClear={() => setEmailSettings({ ...emailSettings, zohoUsername: '' })}
                    clearLabel="Clear SMTP username"
                    autoComplete="email"
                  />
                    <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px', lineHeight: '1.5' }}>
                      Must match your "From Email" above. Use your full Zoho email address (e.g., po@backyardlandscapesupply.com)
                    </p>
                  </div>

                  <div className="form-group">
                    <label className="form-label">SMTP Password *</label>
                  <InputWithClear
                    type="password"
                    value={emailSettings.zohoPassword || ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, zohoPassword: e.target.value })}
                    onClear={() => setEmailSettings({ ...emailSettings, zohoPassword: '' })}
                    clearLabel="Clear SMTP password"
                    autoComplete="new-password"
                  />
                    <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                      Use an app-specific password if 2FA is enabled
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="settings-action-buttons">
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
                  onClick={openTestEmailModal}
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

              {/* Low Stock Notifications */}
              <div style={{ marginTop: '28px', paddingTop: '24px', borderTop: '1px solid rgba(var(--color-border-rgb), 0.2)' }}>
                <div className="settings-card-header" style={{ marginBottom: '16px' }}>
                  <div className="settings-card-header-left">
                    <h3>Low Stock Notifications</h3>
                    <p className="settings-description-mobile" style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginTop: '6px', fontWeight: 400 }}>
                      Notifications use product low stock thresholds. Provide one or more recipients.
                    </p>
                  </div>
                  <div className="settings-status">
                    <span
                      className={`badge ${
                        testingStockEmail
                          ? 'badge-info'
                          : stockEmailStatus.state === 'success'
                          ? 'badge-success'
                          : stockEmailStatus.state === 'error'
                          ? 'badge-danger'
                          : 'badge-warning'
                      }`}
                    >
                      {testingStockEmail
                        ? 'Testing...'
                        : stockEmailStatus.state === 'success'
                        ? 'Ready'
                        : stockEmailStatus.state === 'error'
                        ? 'Error'
                        : 'Not tested'}
                    </span>
                    {!testingStockEmail && stockEmailStatus.state === 'error' && (
                      <span className="settings-status-error">
                        {stockEmailStatus.error || stockEmailStatus.message}
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label">Notification Recipients</label>
                  <InputWithClear
                    type="text"
                    value={generalSettings.notificationRecipients || ''}
                    onChange={(e) => setGeneralSettings({ ...generalSettings, notificationRecipients: e.target.value })}
                    onClear={() => setGeneralSettings({ ...generalSettings, notificationRecipients: '' })}
                    clearLabel="Clear notification recipients"
                  />
                  <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                    Use commas or semicolons to add multiple emails.
                  </p>
                </div>

                <div className="form-row" style={{ marginBottom: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Default Low Stock Threshold</label>
                    <InputWithClear
                      type="number"
                      value={String(generalSettings.defaultLowStockThreshold || '')}
                      onChange={(e) => setGeneralSettings({ ...generalSettings, defaultLowStockThreshold: e.target.value })}
                      onClear={() => setGeneralSettings({ ...generalSettings, defaultLowStockThreshold: '' })}
                      clearLabel="Clear default low stock threshold"
                      min="0"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Default Reorder Level</label>
                    <InputWithClear
                      type="number"
                      value={String(generalSettings.defaultReorderLevel || '')}
                      onChange={(e) => setGeneralSettings({ ...generalSettings, defaultReorderLevel: e.target.value })}
                      onClear={() => setGeneralSettings({ ...generalSettings, defaultReorderLevel: '' })}
                      clearLabel="Clear default reorder level"
                      min="0"
                    />
                  </div>
                </div>

                <div className="settings-action-buttons">
                  <button
                    className="btn btn-secondary"
                    onClick={handleTestStockEmail}
                    disabled={testingStockEmail}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    {testingStockEmail ? (
                      <RefreshIcon size={16} style={{ animation: 'spin 1s linear infinite' }} />
                    ) : (
                      <CheckIcon size={16} />
                    )}
                    {testingStockEmail ? 'Sending...' : 'Send Test Alert'}
                  </button>
                </div>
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
              <div className="settings-card-header">
                <div className="settings-card-header-left">
                  <h3>WooCommerce Integration</h3>
                </div>
                <div className="settings-status">
                  <span
                    className={`badge ${
                      testingWoo
                        ? 'badge-info'
                        : wooTestStatus.state === 'success'
                        ? 'badge-success'
                        : wooTestStatus.state === 'error'
                        ? 'badge-danger'
                        : 'badge-warning'
                    }`}
                  >
                    {testingWoo
                      ? 'Testing...'
                      : wooTestStatus.state === 'success'
                      ? 'Connected'
                      : wooTestStatus.state === 'error'
                      ? 'Error'
                      : 'Not tested'}
                  </span>
                  {!testingWoo && wooTestStatus.state === 'error' && (
                    <span className="settings-status-error">
                      {wooTestStatus.error || wooTestStatus.message}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Store URL</label>
                <InputWithClear
                  type="url"
                  value={wooSettings.storeUrl}
                  onChange={(e) => setWooSettings({ ...wooSettings, storeUrl: e.target.value })}
                  onClear={() => setWooSettings({ ...wooSettings, storeUrl: '' })}
                  clearLabel="Clear store URL"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Consumer Key</label>
                  <InputWithClear
                    type="text"
                    value={wooSettings.consumerKey}
                    onChange={(e) => setWooSettings({ ...wooSettings, consumerKey: e.target.value })}
                    onClear={() => setWooSettings({ ...wooSettings, consumerKey: '' })}
                    clearLabel="Clear consumer key"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Consumer Secret</label>
                  <InputWithClear
                    type="password"
                    value={wooSettings.consumerSecret}
                    onChange={(e) => setWooSettings({ ...wooSettings, consumerSecret: e.target.value })}
                    onClear={() => setWooSettings({ ...wooSettings, consumerSecret: '' })}
                    clearLabel="Clear consumer secret"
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

              <div className="settings-action-buttons" style={{ marginTop: '24px' }}>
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
                          <InputWithClear
                            type="text"
                            value={editingWarehouseData.name}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, name: e.target.value })}
                            onClear={() => setEditingWarehouseData({ ...editingWarehouseData, name: '' })}
                            clearLabel="Clear warehouse name"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Address</label>
                          <InputWithClear
                            type="text"
                            value={editingWarehouseData.address}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, address: e.target.value })}
                            onClear={() => setEditingWarehouseData({ ...editingWarehouseData, address: '' })}
                            clearLabel="Clear warehouse address"
                          />
                        </div>
                      </div>
                      <div className="form-row" style={{ marginBottom: '16px' }}>
                        <div className="form-group">
                          <label className="form-label">City</label>
                          <InputWithClear
                            type="text"
                            value={editingWarehouseData.city}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, city: e.target.value })}
                            onClear={() => setEditingWarehouseData({ ...editingWarehouseData, city: '' })}
                            clearLabel="Clear warehouse city"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">State</label>
                          <InputWithClear
                            type="text"
                            value={editingWarehouseData.state}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, state: e.target.value })}
                            onClear={() => setEditingWarehouseData({ ...editingWarehouseData, state: '' })}
                            clearLabel="Clear warehouse state"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">ZIP</label>
                          <InputWithClear
                            type="text"
                            value={editingWarehouseData.zip}
                            onChange={(e) => setEditingWarehouseData({ ...editingWarehouseData, zip: e.target.value })}
                            onClear={() => setEditingWarehouseData({ ...editingWarehouseData, zip: '' })}
                            clearLabel="Clear warehouse ZIP"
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
                          <MoreVerticalIcon size={18} color="var(--color-text-muted)" />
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
                  <SortableHeader
                    label="Name"
                    sortKey="name"
                    activeSortKey={userSortField}
                    sortDirection={userSortDirection}
                    onSort={handleUserSort}
                  />
                  <SortableHeader
                    label="Email"
                    sortKey="email"
                    activeSortKey={userSortField}
                    sortDirection={userSortDirection}
                    onSort={handleUserSort}
                  />
                  <SortableHeader
                    label="Role"
                    sortKey="role"
                    activeSortKey={userSortField}
                    sortDirection={userSortDirection}
                    onSort={handleUserSort}
                  />
                  <SortableHeader
                    label="Status"
                    sortKey="status"
                    activeSortKey={userSortField}
                    sortDirection={userSortDirection}
                    onSort={handleUserSort}
                  />
                  <th className="table-header table-header--align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedUsers.map((user) => {
                  const isEditing = editingUserId === user.id;
                  return (
                    <tr key={user.id}>
                      <td>
                        {isEditing ? (
                          <InputWithClear
                            type="text"
                            value={editingUserData.name}
                            onChange={(e) => setEditingUserData({ ...editingUserData, name: e.target.value })}
                            onClear={() => setEditingUserData({ ...editingUserData, name: '' })}
                            clearLabel="Clear user name"
                            style={{ fontSize: '13px', padding: '6px 10px', paddingRight: '36px', minWidth: '150px' }}
                          />
                        ) : (
                          <strong>{user.name}</strong>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <InputWithClear
                            type="email"
                            value={editingUserData.email}
                            onChange={(e) => setEditingUserData({ ...editingUserData, email: e.target.value })}
                            onClear={() => setEditingUserData({ ...editingUserData, email: '' })}
                            clearLabel="Clear user email"
                            style={{ fontSize: '13px', padding: '6px 10px', paddingRight: '36px', minWidth: '200px' }}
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
                          <InputWithClear
                            type="text"
                            value={editingUserData.name}
                            onChange={(e) => setEditingUserData({ ...editingUserData, name: e.target.value })}
                            onClear={() => setEditingUserData({ ...editingUserData, name: '' })}
                            clearLabel="Clear user name"
                            style={{ fontSize: '12px', padding: '6px 10px', paddingRight: '36px' }}
                          />
                          <InputWithClear
                            type="email"
                            value={editingUserData.email}
                            onChange={(e) => setEditingUserData({ ...editingUserData, email: e.target.value })}
                            onClear={() => setEditingUserData({ ...editingUserData, email: '' })}
                            clearLabel="Clear user email"
                            style={{ fontSize: '12px', padding: '6px 10px', paddingRight: '36px' }}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="mobile-card-title">
                            <UserIcon size={14} color="var(--color-primary)" style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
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
                          style={{ fontSize: '11px', padding: '6px 10px', color: 'var(--color-primary)', borderColor: 'rgba(var(--color-primary-rgb), 0.3)' }}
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
                <InputWithClear
                  type="text"
                  value={warehouseForm.name}
                  onChange={(e) => setWarehouseForm({ ...warehouseForm, name: e.target.value })}
                  onClear={() => setWarehouseForm({ ...warehouseForm, name: '' })}
                  clearLabel="Clear warehouse name"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Address *</label>
                <InputWithClear
                  type="text"
                  value={warehouseForm.address}
                  onChange={(e) => setWarehouseForm({ ...warehouseForm, address: e.target.value })}
                  onClear={() => setWarehouseForm({ ...warehouseForm, address: '' })}
                  clearLabel="Clear warehouse address"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">City</label>
                  <InputWithClear
                    type="text"
                    value={warehouseForm.city}
                    onChange={(e) => setWarehouseForm({ ...warehouseForm, city: e.target.value })}
                    onClear={() => setWarehouseForm({ ...warehouseForm, city: '' })}
                    clearLabel="Clear warehouse city"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">State</label>
                  <InputWithClear
                    type="text"
                    value={warehouseForm.state}
                    onChange={(e) => setWarehouseForm({ ...warehouseForm, state: e.target.value })}
                    onClear={() => setWarehouseForm({ ...warehouseForm, state: '' })}
                    clearLabel="Clear warehouse state"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">ZIP Code</label>
                  <InputWithClear
                    type="text"
                    value={warehouseForm.zip}
                    onChange={(e) => setWarehouseForm({ ...warehouseForm, zip: e.target.value })}
                    onClear={() => setWarehouseForm({ ...warehouseForm, zip: '' })}
                    clearLabel="Clear warehouse ZIP code"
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
                <InputWithClear
                  type="text"
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  onClear={() => setUserForm({ ...userForm, name: '' })}
                  clearLabel="Clear full name"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email *</label>
                <InputWithClear
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  onClear={() => setUserForm({ ...userForm, email: '' })}
                  clearLabel="Clear user email"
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

      {/* Test Email Modal */}
      {showTestEmailModal && (
        <div className="modal-overlay" onClick={() => setShowTestEmailModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Send Test Email</h2>
              <button className="modal-close" onClick={() => setShowTestEmailModal(false)}>
                <span style={{ fontSize: '24px' }}>✕</span>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Send test email to</label>
                <InputWithClear
                  type="email"
                  value={testEmailRecipient}
                  onChange={(e) => setTestEmailRecipient(e.target.value)}
                  onClear={() => setTestEmailRecipient('')}
                  clearLabel="Clear test email recipient"
                  autoComplete="email"
                />
                <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px', lineHeight: '1.5' }}>
                  We'll send a test message using your current email provider settings.
                </p>
              </div>
            </div>
            
            <div className="modal-footer">
              <button
                className="btn btn-secondary"
                onClick={() => setShowTestEmailModal(false)}
                disabled={testingEmail}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSubmitTestEmail}
                disabled={testingEmail}
              >
                {testingEmail ? 'Sending...' : 'Send Test Email'}
              </button>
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
                  <SortableHeader
                    label="Date"
                    sortKey="date"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="Product"
                    sortKey="productName"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="SKU"
                    sortKey="sku"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="Warehouse"
                    sortKey="warehouseName"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="Old Qty"
                    sortKey="oldQty"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="New Qty"
                    sortKey="newQty"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="Change"
                    sortKey="adjustment"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="Reason"
                    sortKey="reason"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                  <SortableHeader
                    label="User"
                    sortKey="user"
                    activeSortKey={inventorySortField}
                    sortDirection={inventorySortDirection}
                    onSort={handleInventorySort}
                  />
                </tr>
              </thead>
              <tbody>
                {sortedInventoryAdjustments.length > 0 ? (
                  sortedInventoryAdjustments.map((adj) => (
                    <tr key={adj.id}>
                      <td>{new Date(adj.date).toLocaleDateString()}</td>
                      <td>{adj.productName}</td>
                      <td><code>{adj.sku}</code></td>
                      <td>{adj.warehouseName}</td>
                      <td>{adj.oldQty}</td>
                      <td>{adj.newQty}</td>
                      <td>
                        <span style={{ 
                          color: adj.adjustment > 0 ? '#10b981' : adj.adjustment < 0 ? '#ef4444' : 'var(--color-text-muted)',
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
                    <td colSpan={9} style={{ textAlign: 'center', padding: '40px', color: 'var(--color-text-muted)' }}>
                      No inventory adjustments logged yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View - Inventory Logs */}
          <div className="mobile-card-view">
            {sortedInventoryAdjustments.length > 0 ? (
              sortedInventoryAdjustments.map((adj) => (
                <div key={adj.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <div>
                      <div className="mobile-card-title">
                        <ClipboardIcon size={14} color="var(--color-primary)" style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                        {adj.productName}
                      </div>
                      <div className="mobile-card-subtitle">
                        SKU: {adj.sku} • {adj.warehouseName}
                      </div>
                    </div>
                    <span style={{ 
                      fontSize: '11px',
                      fontWeight: 500,
                      color: adj.adjustment > 0 ? '#10b981' : adj.adjustment < 0 ? '#ef4444' : 'var(--color-text-muted)',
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
              <div className="empty-state" style={{ padding: '32px 16px' }}>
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
                      <SortableHeader
                        label="Product Name"
                        sortKey="name"
                        activeSortKey={deletedSortField}
                        sortDirection={deletedSortDirection}
                        onSort={handleDeletedSort}
                      />
                      <SortableHeader
                        label="SKU"
                        sortKey="sku"
                        activeSortKey={deletedSortField}
                        sortDirection={deletedSortDirection}
                        onSort={handleDeletedSort}
                      />
                      <SortableHeader
                        label="Vendor"
                        sortKey="vendor"
                        activeSortKey={deletedSortField}
                        sortDirection={deletedSortDirection}
                        onSort={handleDeletedSort}
                      />
                      <SortableHeader
                        label="Deleted Date"
                        sortKey="deletedAt"
                        activeSortKey={deletedSortField}
                        sortDirection={deletedSortDirection}
                        onSort={handleDeletedSort}
                      />
                      <th className="table-header table-header--align-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedDeletedProducts.map((product) => (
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
                {sortedDeletedProducts.map((product) => (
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
                      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        SKU: <code style={{ fontSize: '11px', padding: '2px 6px', background: 'rgba(15, 23, 42, 0.6)', borderRadius: '4px' }}>{product.sku}</code>
                      </div>
                    </div>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '13px',
                      color: 'var(--color-text-muted)',
                      marginBottom: '12px',
                      maxWidth: '100%',
                      overflowX: 'hidden',
                      flexWrap: 'wrap',
                      gap: '8px'
                    }}>
                      <div>
                        <span style={{ color: 'var(--color-text-disabled)' }}>Vendor: </span>
                        <span style={{ color: 'var(--color-text-secondary)' }}>{product.vendor}</span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--color-text-disabled)' }}>Deleted: </span>
                        <span style={{ color: 'var(--color-text-secondary)' }}>{(product as any).deletedAt ? new Date((product as any).deletedAt).toLocaleDateString() : 'N/A'}</span>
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
              <div className="card-body empty-state" style={{ padding: '60px 20px' }}>
                <TrashIcon size={48} color="var(--color-text-disabled)" style={{ marginBottom: '16px', opacity: 0.5 }} />
                <h3 style={{ marginBottom: '8px', color: 'var(--color-text-muted)' }}>Trash is Empty</h3>
                <p style={{ color: 'var(--color-text-disabled)', fontSize: '14px' }}>
                  Deleted products will appear here and can be restored
                </p>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
