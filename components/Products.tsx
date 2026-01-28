import React, { useState, useMemo, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { useData } from './DataContext';
import { PlusIcon, WarningIcon, ProductIcon, CheckIcon, SettingsIcon, EditIcon, TrashIcon, RefreshIcon, UploadIcon, DownloadIcon, MoreVerticalIcon, BarChartIcon, SearchIcon, CloseIcon, CopyIcon } from './Icons';
import { formatCurrency, formatNumber } from '../utils/formatting';
import { devLog, devError } from '../utils/logger';
import { SortableHeader } from './ui/SortableHeader';
import type { SortDirection } from '../utils/sort';

type SortField = 'name' | 'sku' | 'vendor' | 'totalOnHand' | 'reorderLevel' | 'warehouse-1' | 'warehouse-2' | 'status' | 'salesQuantity' | 'salesRevenue';

export default function Products() {
  const { 
    products, 
    vendors, 
    warehouses, 
    addProduct, 
    updateProduct, 
    deleteProduct, 
    adjustInventory, 
    searchQuery,
    setSearchQuery,
    syncFromWooCommerce,
    syncSalesFromWooCommerce: _syncSalesFromWooCommerce,
    isSyncing,
    lastSyncTime,
    getProductInventory,
    getProductSales
  } = useData();
  
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [vendorFilter, setVendorFilter] = useState<string>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  const csvImportRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const rowMenuRef = useRef<HTMLDivElement>(null);
  const rowMenuButtonRef = useRef<HTMLButtonElement>(null);
  const _menuButtonRef = useRef<HTMLButtonElement>(null);
  
  // Add Product Form State
  const [addForm, setAddForm] = useState({
    name: '',
    sku: '',
    buyPrice: '',
    salePrice: '',
    vendor: '',
    reorderLevel: '5',
    lowStockThreshold: '5',
    initialQty: '0',
    warehouse: '',
    trackInventory: true,
    productType: 'simple' as 'simple' | 'linked' | 'bundle',
    linkedToSku: '',
    bundleComponents: [] as Array<{ sku: string; quantity: number }>
  });

  // Update addForm warehouse when warehouses change
  useEffect(() => {
    if (warehouses.length > 0 && !addForm.warehouse) {
      setAddForm(prev => ({
        ...prev,
        warehouse: warehouses[0].id
      }));
    }
  }, [warehouses, addForm.warehouse]);

  // Edit Product Form State
  const [editForm, setEditForm] = useState({
    name: '',
    sku: '',
    buyPrice: '',
    salePrice: '',
    vendor: '',
    reorderLevel: '',
    lowStockThreshold: '',
    trackInventory: true,
    productType: 'simple' as 'simple' | 'linked' | 'bundle',
    linkedToSku: '',
    bundleComponents: [] as Array<{ sku: string; quantity: number }>
  });

  // Adjust Inventory Form State
  const [adjustForm, setAdjustForm] = useState({
    warehouse: '',
    quantity: '',
    reason: ''
  });

  // Update adjustForm warehouse when warehouses change
  useEffect(() => {
    if (warehouses.length > 0 && !adjustForm.warehouse) {
      setAdjustForm(prev => ({
        ...prev,
        warehouse: warehouses[0].id
      }));
    }
  }, [warehouses, adjustForm.warehouse]);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };

    if (openMenuId) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [openMenuId]);

  // Close row actions menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rowMenuRef.current && rowMenuRef.current.contains(target)) {
        return;
      }
      if (rowMenuButtonRef.current && rowMenuButtonRef.current.contains(target)) {
        return;
      }
      setOpenRowMenuId(null);
    };

    if (openRowMenuId) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [openRowMenuId]);

  // Debug: Log current state on mount
  useEffect(() => {
    devLog('🔍 Products component mounted:');
    devLog(`  - Total products: ${products.length}`);
    devLog(`  - Search query: "${searchQuery}"`);
    devLog(`  - Vendor filter: "${vendorFilter}"`);
    devLog(`  - Mobile search: "${mobileSearchQuery}"`);
  }, []);

  // Calculate total on hand for a product
  const getTotalOnHand = (product: any) => {
    const inventory = getProductInventory(product);
    if (typeof inventory === 'number') {
      return inventory;
    }
    return Object.values(inventory).reduce((sum: number, qty: any) => sum + (qty || 0), 0);
  };

  // Clear all filters
  const clearAllFilters = () => {
    devLog('🧹 Clearing all filters...');
    setSearchQuery('');
    setMobileSearchQuery('');
    setVendorFilter('all');
    devLog('✅ All filters cleared');
  };

  // Get status for a product
  const getProductStatus = (product: any) => {
    const totalOnHand = getTotalOnHand(product);
    if (totalOnHand <= 0) return 'out-of-stock';
    if (totalOnHand <= (product.lowStockThreshold || product.reorderLevel || 10)) return 'low-stock';
    return 'in-stock';
  };

  // Send out of stock email notification
  const sendOutOfStockEmail = (product: any) => {
    // In production, this would trigger an actual email via SES/Zoho
        devLog(`OUT OF STOCK EMAIL: ${product.name} (SKU: ${product.sku}) is now out of stock!`);
    
    toast.error(`Out of Stock Alert!`, {
      description: `${product.name} has run out of inventory`,
      duration: 5000
    });
    
    // Mock email sending
    setTimeout(() => {
      toast.info('Email notification sent', {
        description: 'Out of stock alert has been sent to inventory managers'
      });
    }, 1000);
  };

  // Get unique vendors for filter
  const uniqueVendors = useMemo(() => {
    const vendors = new Set(products.map(p => p.vendor));
    return Array.from(vendors).sort();
  }, [products]);

  const sortOptions = useMemo(() => {
    const warehouseOptions = warehouses.slice(0, 2).map(warehouse => ({
      value: `warehouse-${warehouse.id}` as SortField,
      label: `${warehouse.name} Stock`
    }));

    return [
      { value: 'name' as SortField, label: 'Name' },
      { value: 'sku' as SortField, label: 'SKU' },
      { value: 'vendor' as SortField, label: 'Vendor' },
      ...warehouseOptions,
      { value: 'totalOnHand' as SortField, label: 'Total On Hand' },
      { value: 'reorderLevel' as SortField, label: 'Reorder Level' },
      { value: 'status' as SortField, label: 'Status' },
      { value: 'salesQuantity' as SortField, label: 'Units Sold' },
      { value: 'salesRevenue' as SortField, label: 'Sold Revenue' }
    ];
  }, [warehouses]);

  // Filter and sort products
  const filteredAndSortedProducts = useMemo(() => {
    devLog(`🔍 Products filtering debug:`);
    devLog(`  - Total products: ${products.length}`);
    devLog(`  - Search query: "${searchQuery}"`);
    devLog(`  - Mobile search query: "${mobileSearchQuery}"`);
    devLog(`  - Vendor filter: "${vendorFilter}"`);
    
    let filtered = products.filter(product => {
      // Search filter - use mobile search if present, otherwise desktop search
      const activeSearch = mobileSearchQuery || searchQuery;
      if (activeSearch) {
        const search = activeSearch.toLowerCase();
        const matchesSearch = product.name.toLowerCase().includes(search) ||
                             product.sku.toLowerCase().includes(search) ||
                             product.vendor.toLowerCase().includes(search);
        if (!matchesSearch) {
          devLog(`  - Filtered out by search: ${product.name}`);
          return false;
        }
      }
      
      // Vendor filter
      if (vendorFilter !== 'all' && product.vendor !== vendorFilter) {
        devLog(`  - Filtered out by vendor: ${product.name} (vendor: ${product.vendor})`);
        return false;
      }
      
      return true;
    });
    
    devLog(`  - Filtered products: ${filtered.length}`);

    // Sort
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortField) {
        case 'totalOnHand':
          aValue = getTotalOnHand(a);
          bValue = getTotalOnHand(b);
          break;
        case 'reorderLevel':
          aValue = a.reorderLevel;
          bValue = b.reorderLevel;
          break;
        case 'warehouse-1':
          {
            const inventoryA = getProductInventory(a, '1');
            const inventoryB = getProductInventory(b, '1');
            aValue = typeof inventoryA === 'number' ? inventoryA : (inventoryA['1'] || 0);
            bValue = typeof inventoryB === 'number' ? inventoryB : (inventoryB['1'] || 0);
          }
          break;
        case 'warehouse-2':
          {
            const inventoryA = getProductInventory(a, '2');
            const inventoryB = getProductInventory(b, '2');
            aValue = typeof inventoryA === 'number' ? inventoryA : (inventoryA['2'] || 0);
            bValue = typeof inventoryB === 'number' ? inventoryB : (inventoryB['2'] || 0);
          }
          break;
        case 'status': {
          // Sort by status: out-of-stock (0) < low-stock (1) < in-stock (2)
          const statusOrder = { 'out-of-stock': 0, 'low-stock': 1, 'in-stock': 2 };
          aValue = statusOrder[getProductStatus(a)];
          bValue = statusOrder[getProductStatus(b)];
          break;
        }
        case 'salesQuantity': {
          const salesA = getProductSales(a);
          const salesB = getProductSales(b);
          aValue = salesA.quantity;
          bValue = salesB.quantity;
          break;
        }
        case 'salesRevenue': {
          const salesA = getProductSales(a);
          const salesB = getProductSales(b);
          aValue = salesA.revenue;
          bValue = salesB.revenue;
          break;
        }
        default:
          aValue = a[sortField];
          bValue = b[sortField];
      }

      if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [products, searchQuery, mobileSearchQuery, vendorFilter, sortField, sortDirection, getProductSales]);

  // Handle column header click for sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = ['Name', 'SKU', 'Vendor', 'Buy Price', 'Sale Price', 'Reorder Level', 'Low Stock Threshold', 'Product Type', 'Main', '3PL', 'Retail Store', 'Total On Hand'];
    const rows = products.map(p => {
      const inventory1 = getProductInventory(p, '1');
      const qty1 = typeof inventory1 === 'number' ? inventory1 : (inventory1['1'] || 0);
      const inventory2 = getProductInventory(p, '2');
      const qty2 = typeof inventory2 === 'number' ? inventory2 : (inventory2['2'] || 0);
      const inventory3 = getProductInventory(p, '3');
      const qty3 = typeof inventory3 === 'number' ? inventory3 : (inventory3['3'] || 0);
      const totalOnHand = getTotalOnHand(p);
      
      return [
        p.name,
        p.sku,
        p.vendor,
        p.buyPrice,
        p.salePrice,
        p.reorderLevel,
        p.lowStockThreshold || p.reorderLevel,
        p.productType || 'simple',
        qty1,
        qty2,
        qty3,
        totalOnHand
      ];
    });
    
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Products exported to CSV');
  };

  // CSV Import
  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim());
        const _headers = lines[0].split(',').map(h => h.trim());
        
        let imported = 0;
        for (let i = 1; i < lines.length; i++) {
          const values = lines[i].split(',').map(v => v.trim());
          if (values.length < 7) continue;
          
          // Handle optional productType field (values[7] in new format, or default to 'simple')
          const productType = values[7] && ['simple', 'linked', 'bundle'].includes(values[7]) 
            ? values[7] as 'simple' | 'linked' | 'bundle'
            : 'simple';
          
          // Adjust warehouse indices based on whether productType is present
          const warehouseOffset = values[7] && ['simple', 'linked', 'bundle'].includes(values[7]) ? 1 : 0;
          
          const newProduct = {
            id: Date.now().toString() + i,
            name: values[0],
            sku: values[1],
            vendor: values[2],
            buyPrice: parseFloat(values[3]) || 0,
            salePrice: parseFloat(values[4]) || 0,
            reorderLevel: parseInt(values[5]) || 5,
            lowStockThreshold: parseInt(values[6]) || 5,
            productType: productType,
            warehouses: {
              '1': parseInt(values[7 + warehouseOffset]) || 0,
              '2': parseInt(values[8 + warehouseOffset]) || 0,
              '3': parseInt(values[9 + warehouseOffset]) || 0
            },
            trackInventory: true
          };
          
          addProduct(newProduct);
          imported++;
        }
        
        toast.success(`Imported ${imported} products successfully!`);
        if (csvImportRef.current) csvImportRef.current.value = '';
      } catch (error) {
        toast.error('Failed to import CSV. Please check the file format.');
      }
    };
    reader.readAsText(file);
  };

  const handleCopyText = (label: string, value: string) => {
    navigator.clipboard.writeText(value);
    toast.success(`${label} copied!`, {
      description: value,
      duration: 3000
    });
  };

  // Handle Add Product
  const handleAddProduct = () => {
    if (!addForm.name || !addForm.sku || !addForm.vendor) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Validation for linked products
    if (addForm.productType === 'linked') {
      if (!addForm.linkedToSku) {
        toast.error('Please specify the master SKU for this linked product');
        return;
      }
      if (addForm.linkedToSku === addForm.sku) {
        toast.error('A product cannot be linked to itself');
        return;
      }
      const masterProduct = products.find(p => p.sku === addForm.linkedToSku);
      if (!masterProduct) {
        toast.error('Master SKU not found. Please create the master product first.');
        return;
      }
      if (masterProduct.productType === 'bundle') {
        toast.error('Cannot link to a bundle product. Please link to a simple or linked product.');
        return;
      }
      if (masterProduct.productType === 'linked') {
        toast.warning('Warning: You are linking to another linked product. This will share inventory with the ultimate master SKU.', {
          duration: 5000
        });
      }
    }

    // Validation for bundle products
    if (addForm.productType === 'bundle') {
      if (addForm.bundleComponents.length === 0) {
        toast.error('Please add at least one component for this bundle product');
        return;
      }
      for (const comp of addForm.bundleComponents) {
        if (!comp.sku) {
          toast.error('All bundle components must have a SKU');
          return;
        }
        if (comp.sku === addForm.sku) {
          toast.error('A bundle cannot contain itself as a component');
          return;
        }
        if (comp.quantity < 1) {
          toast.error('Bundle component quantities must be at least 1');
          return;
        }
        const compProduct = products.find(p => p.sku === comp.sku);
        if (!compProduct) {
          toast.error(`Component SKU ${comp.sku} not found. Please create it first.`);
          return;
        }
        if (compProduct.productType === 'bundle') {
          toast.error(`Component ${comp.sku} is a bundle product. Bundles cannot contain other bundles.`);
          return;
        }
      }
      
      // Check for duplicate component SKUs
      const skus = addForm.bundleComponents.map(c => c.sku);
      const duplicates = skus.filter((sku, index) => skus.indexOf(sku) !== index);
      if (duplicates.length > 0) {
        toast.error(`Duplicate component SKU: ${duplicates[0]}. Each component can only be added once.`);
        return;
      }
    }

    const warehouseInventory: any = {};
    warehouses.forEach(w => {
      warehouseInventory[w.id] = w.id === addForm.warehouse ? parseInt(addForm.initialQty) || 0 : 0;
    });

    addProduct({
      name: addForm.name,
      sku: addForm.sku,
      buyPrice: parseFloat(addForm.buyPrice) || 0,
      salePrice: parseFloat(addForm.salePrice) || 0,
      vendor: addForm.vendor,
      reorderLevel: parseInt(addForm.reorderLevel) || 5,
      lowStockThreshold: parseInt(addForm.lowStockThreshold) || 5,
      warehouses: warehouseInventory,
      trackInventory: addForm.trackInventory,
      productType: addForm.productType,
      linkedToSku: addForm.productType === 'linked' ? addForm.linkedToSku : undefined,
      bundleComponents: addForm.productType === 'bundle' ? addForm.bundleComponents : undefined
    });

    toast.success('Product added successfully!', { 
      description: `${addForm.name} has been added to your inventory` 
    });
    
    setShowAddModal(false);
    setAddForm({
      name: '',
      sku: '',
      buyPrice: '',
      salePrice: '',
      vendor: '',
      reorderLevel: '5',
      lowStockThreshold: '5',
      initialQty: '0',
      warehouse: warehouses[0]?.id || '1',
      trackInventory: true,
      productType: 'simple',
      linkedToSku: '',
      bundleComponents: []
    });
  };

  // Handle Edit Product
  const handleEditProduct = () => {
    if (!selectedProduct || !editForm.name || !editForm.sku) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Validation for linked products
    if (editForm.productType === 'linked') {
      if (!editForm.linkedToSku) {
        toast.error('Please specify the master SKU for this linked product');
        return;
      }
      if (editForm.linkedToSku === editForm.sku) {
        toast.error('A product cannot be linked to itself');
        return;
      }
      const masterProduct = products.find(p => p.sku === editForm.linkedToSku);
      if (!masterProduct) {
        toast.error('Master SKU not found. Please create the master product first.');
        return;
      }
      if (masterProduct.productType === 'bundle') {
        toast.error('Cannot link to a bundle product. Please link to a simple or linked product.');
        return;
      }
      if (masterProduct.productType === 'linked') {
        toast.warning('Warning: You are linking to another linked product. This will share inventory with the ultimate master SKU.', {
          duration: 5000
        });
      }
    }

    // Validation for bundle products
    if (editForm.productType === 'bundle') {
      if (editForm.bundleComponents.length === 0) {
        toast.error('Please add at least one component for this bundle product');
        return;
      }
      for (const comp of editForm.bundleComponents) {
        if (!comp.sku) {
          toast.error('All bundle components must have a SKU');
          return;
        }
        if (comp.sku === editForm.sku) {
          toast.error('A bundle cannot contain itself as a component');
          return;
        }
        if (comp.quantity < 1) {
          toast.error('Bundle component quantities must be at least 1');
          return;
        }
        const compProduct = products.find(p => p.sku === comp.sku);
        if (!compProduct) {
          toast.error(`Component SKU ${comp.sku} not found. Please create it first.`);
          return;
        }
        if (compProduct.productType === 'bundle') {
          toast.error(`Component ${comp.sku} is a bundle product. Bundles cannot contain other bundles.`);
          return;
        }
      }
      
      // Check for duplicate component SKUs
      const skus = editForm.bundleComponents.map(c => c.sku);
      const duplicates = skus.filter((sku, index) => skus.indexOf(sku) !== index);
      if (duplicates.length > 0) {
        toast.error(`Duplicate component SKU: ${duplicates[0]}. Each component can only be added once.`);
        return;
      }
    }

    updateProduct(selectedProduct.id, {
      name: editForm.name,
      sku: editForm.sku,
      buyPrice: parseFloat(editForm.buyPrice) || 0,
      salePrice: parseFloat(editForm.salePrice) || 0,
      vendor: editForm.vendor,
      reorderLevel: parseInt(editForm.reorderLevel) || 5,
      lowStockThreshold: parseInt(editForm.lowStockThreshold) || 5,
      trackInventory: editForm.trackInventory,
      productType: editForm.productType,
      linkedToSku: editForm.productType === 'linked' ? editForm.linkedToSku : undefined,
      bundleComponents: editForm.productType === 'bundle' ? editForm.bundleComponents : undefined
    });

    toast.success('Product updated successfully!');
    setShowEditModal(false);
    setSelectedProduct(null);
  };

  // Handle Delete Product
  const handleDeleteProduct = (product: any) => {
    const totalInventory = getTotalOnHand(product);
    
    if (totalInventory > 0) {
      toast.error('Cannot delete product with inventory', {
        description: `${product.name} has ${totalInventory} units in stock. Please adjust inventory to 0 first.`,
        duration: 5000
      });
      return;
    }
    
    if (window.confirm(`Are you sure you want to delete ${product.name}? It will be moved to trash and can be restored later.`)) {
      deleteProduct(product.id);
    }
  };

  // Handle Adjust Inventory
  const handleAdjustInventory = () => {
    if (!selectedProduct || !adjustForm.quantity || !adjustForm.reason || !adjustForm.warehouse) {
      toast.error('Please fill in all fields');
      return;
    }
    
    if (warehouses.length === 0) {
      toast.error('No warehouses available', {
        description: 'Please add a warehouse first before adjusting inventory.'
      });
      return;
    }

    const newQty = parseInt(adjustForm.quantity);
    const oldQty = selectedProduct.warehouses[adjustForm.warehouse] || 0;
    
    // Prevent negative inventory for reductions
    if (newQty < oldQty && newQty < 0) {
      toast.error('Invalid inventory adjustment', {
        description: `Cannot set inventory to negative (${newQty}). Current inventory: ${oldQty}.`
      });
      return;
    }

    adjustInventory(
      selectedProduct.id,
      adjustForm.warehouse,
      newQty,
      adjustForm.reason
    );

    const warehouse = warehouses.find(w => w.id === adjustForm.warehouse);
    toast.success('Inventory adjusted successfully!', {
      description: `${selectedProduct.name} updated in ${warehouse?.name}`
    });

    // Check if product is now out of stock
    if (selectedProduct.trackInventory) {
      // Calculate new total after adjustment
      const newTotal = Object.entries(selectedProduct.warehouses).reduce((sum, [id, qty]: [string, any]) => {
        return sum + (id === adjustForm.warehouse ? newQty : qty);
      }, 0);

      // If went from in-stock to out-of-stock, send email
      if (oldQty > 0 && newQty <= 0 && newTotal <= 0) {
        setTimeout(() => {
          sendOutOfStockEmail(selectedProduct);
        }, 500);
      }
    }

    setShowAdjustModal(false);
    setSelectedProduct(null);
    setAdjustForm({
      warehouse: warehouses.length > 0 ? warehouses[0].id : '',
      quantity: '',
      reason: ''
    });
  };

  // Open Edit Modal
  const openEditModal = (product: any) => {
    setSelectedProduct(product);
    setEditForm({
      name: product.name,
      sku: product.sku,
      buyPrice: product.buyPrice.toString(),
      salePrice: product.salePrice.toString(),
      vendor: product.vendor,
      reorderLevel: product.reorderLevel.toString(),
      lowStockThreshold: (product.lowStockThreshold || 5).toString(),
      productType: product.productType || 'simple',
      linkedToSku: product.linkedToSku || '',
      bundleComponents: product.bundleComponents || [],
      trackInventory: product.trackInventory
    });
    setShowEditModal(true);
  };

  // Open Adjust Modal
  const openAdjustModal = (product: any) => {
    if (warehouses.length === 0) {
      toast.error('No warehouses available', {
        description: 'Please add a warehouse first before adjusting inventory.'
      });
      return;
    }
    
    setSelectedProduct(product);
    const firstWarehouse = warehouses[0].id;
    const inventory = getProductInventory(product, firstWarehouse);
    const currentQty = typeof inventory === 'number' ? inventory : (inventory[firstWarehouse] || 0);
    setAdjustForm({
      warehouse: firstWarehouse,
      quantity: currentQty.toString(),
      reason: ''
    });
    setShowAdjustModal(true);
  };

  // Handle manual sync
  const handleManualSync = async () => {
    try {
      toast.info('Syncing from WooCommerce...', { description: 'Fetching latest products' });
      const result = await syncFromWooCommerce();
      
      if (result && typeof result === 'object' && 'syncedCount' in result) {
        toast.success('WooCommerce product sync complete!', { 
          description: `${result.newCount} new, ${result.updatedCount} updated` 
        });
      } else {
        toast.success('WooCommerce product sync complete!');
      }

      try {
        toast.info('Syncing WooCommerce sales...', { description: 'Fetching latest orders' });
        await _syncSalesFromWooCommerce();
        toast.success('WooCommerce sales sync complete!');
      } catch (error: any) {
        devError('Sales sync error:', error);
        toast.error('Sales sync failed', {
          description: error?.message || 'Please check your WooCommerce connection in Settings'
        });
      }
    } catch (error: any) {
      devError('Sync error:', error);
      toast.error('Sync failed', { 
        description: error?.message || 'Please check your WooCommerce connection in Settings' 
      });
    }
  };

  const handleFullSync = async () => {
    try {
      const fullBackfillStart = new Date(2000, 0, 1);
      toast.info('Running full sync...', { description: 'Products, prices, and all sales history' });

      const result = await syncFromWooCommerce();
      if (result && typeof result === 'object' && 'syncedCount' in result) {
        toast.success('WooCommerce product sync complete!', {
          description: `${result.newCount} new, ${result.updatedCount} updated`
        });
      } else {
        toast.success('WooCommerce product sync complete!');
      }

      toast.info('Syncing WooCommerce sales...', { description: 'Backfilling all historical orders' });
      await _syncSalesFromWooCommerce(undefined, fullBackfillStart);
      toast.success('WooCommerce sales sync complete!');
    } catch (error: any) {
      devError('Full sync error:', error);
      toast.error('Full sync failed', {
        description: error?.message || 'Please check your WooCommerce connection in Settings'
      });
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <div className="page-header-title-row">
            <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px', position: 'relative' }}>
              <ProductIcon size={24} color="var(--color-primary)" />
              Products
              <button
                className="mobile-search-icon-btn"
                onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
                aria-label="Search products"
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
            <div className="page-header-count">
              Showing {filteredAndSortedProducts.length} of {products.length} products
            </div>
          </div>
          <p>Manage your product inventory across all warehouses</p>
          {lastSyncTime && (
            <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '8px' }}>
              Last sync: {lastSyncTime.toLocaleString()}
            </p>
          )}
        </div>
        
        <div className="page-actions">
          <input
            ref={csvImportRef}
            type="file"
            accept=".csv"
            onChange={handleImportCSV}
            style={{ display: 'none' }}
            aria-label="Import products from CSV file"
            id="csv-import-input"
          />
          
          <button 
            className="btn btn-secondary" 
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            onClick={handleManualSync}
            disabled={isSyncing}
            title="Sync from WooCommerce"
          >
            <RefreshIcon size={16} style={{ animation: isSyncing ? 'spin 1s linear infinite' : 'none' }} />
            Sync
          </button>

          <button
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            onClick={handleFullSync}
            disabled={isSyncing}
            title="Full sync (products, prices, and all sales)"
          >
            <RefreshIcon size={16} style={{ animation: isSyncing ? 'spin 1s linear infinite' : 'none' }} />
            Full Sync
          </button>
          
          <button 
            className="btn btn-secondary" 
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            onClick={clearAllFilters}
            title="Clear all filters and show all products"
          >
            <CloseIcon size={16} />
            Clear Filters
          </button>
          
          <button 
            className="btn btn-secondary hide-on-mobile"
            onClick={() => csvImportRef.current?.click()}
            title="Import products from CSV"
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <UploadIcon size={16} />
            Import
          </button>
          
          <button 
            className="btn btn-secondary hide-on-mobile"
            onClick={handleExportCSV}
            title="Export products to CSV"
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <DownloadIcon size={16} />
            Export
          </button>
          
          <button 
            className="btn btn-primary" 
            onClick={() => setShowAddModal(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <PlusIcon size={16} />
            Add Product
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
              placeholder="Search products by name, SKU, or vendor..." 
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
                  background: 'rgba(var(--color-surface-muted-rgb), 0.6)',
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
            {mobileSearchQuery && `Found ${filteredAndSortedProducts.length} products`}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="filter-bar products-filter-bar">
        <div className="filter-bar-content">
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-secondary)' }}>
            <span style={{ fontWeight: 300, fontSize: '14px' }}>Filter by Vendor:</span>
            <select 
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className="form-select"
              style={{ width: '200px' }}
            >
              <option value="all">All Vendors</option>
              {uniqueVendors.map(vendor => (
                <option key={vendor} value={vendor}>{vendor}</option>
              ))}
            </select>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-text-secondary)' }}>
            <span style={{ fontWeight: 300, fontSize: '14px' }}>Sort by:</span>
            <select
              value={sortField}
              onChange={(e) => {
                const nextField = e.target.value as SortField;
                if (nextField === sortField) {
                  return;
                }
                setSortField(nextField);
                const defaultDirection = (nextField === 'salesQuantity' || nextField === 'salesRevenue') ? 'desc' : 'asc';
                setSortDirection(defaultDirection);
              }}
              className="form-select"
              style={{ width: '200px' }}
              aria-label="Sort products"
            >
              {sortOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <button
              className="btn btn-secondary"
              onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
              style={{ padding: '6px 10px', fontSize: '13px' }}
              title="Toggle sort direction"
              aria-label="Toggle sort direction"
            >
              {sortDirection === 'asc' ? '↑' : '↓'}
            </button>
          </div>
          
          {vendorFilter !== 'all' && (
            <button 
              className="btn btn-secondary"
              onClick={() => setVendorFilter('all')}
              style={{ padding: '6px 12px', fontSize: '13px' }}
            >
              Clear Filter
            </button>
          )}
          
        </div>
      </div>



      {/* Products Table */}
      <div className="table-container products-table-container">
        <table className="data-table products-table">
          <thead>
            <tr>
              <SortableHeader
                label="Product Info"
                sortKey="name"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              {warehouses.slice(0, 2).map((warehouse) => (
                <SortableHeader
                  key={warehouse.id}
                  label={warehouse.name.length > 4 ? `${warehouse.name.substring(0, 4)}...` : warehouse.name}
                  sortKey={`warehouse-${warehouse.id}` as SortField}
                  activeSortKey={sortField}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                  title={warehouse.name}
                />
              ))}
              <SortableHeader
                label="Total"
                sortKey="totalOnHand"
                activeSortKey={sortField}
                sortDirection={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Reorder"
                sortKey="reorderLevel"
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
              <th className="table-header table-header--align-right products-table-actions-header">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSortedProducts.map(product => {
              const totalOnHand = getTotalOnHand(product);
              const status = getProductStatus(product);
              const sales = getProductSales(product);
              
              return (
                <tr key={product.id}>
                  <td className="product-info-cell-wrapper">
                    <div className="product-info-cell">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="product-name-wrapper">
                          <span className="product-name" title={product.name}>
                            {product.name}
                          </span>
                          <button
                            type="button"
                            className="copy-icon-button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleCopyText('Product name', product.name);
                            }}
                            aria-label="Copy product name"
                            title="Copy product name"
                          >
                            <CopyIcon size={12} color="var(--color-text-muted)" />
                          </button>
                        </span>
                        {product.productType === 'linked' && (
                          <span style={{
                            fontSize: '9px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: 'rgba(var(--color-primary-rgb), 0.2)',
                            color: 'var(--color-primary-light)',
                            fontWeight: 500,
                            whiteSpace: 'nowrap'
                          }} title={`Linked to ${product.linkedToSku}`}>
                            LINKED
                          </span>
                        )}
                        {product.productType === 'bundle' && (
                          <span style={{
                            fontSize: '9px',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: 'rgba(16, 185, 129, 0.2)',
                            color: '#10b981',
                            fontWeight: 500,
                            whiteSpace: 'nowrap'
                          }} title={`Bundle: ${product.bundleComponents?.map(c => `${c.quantity}x ${c.sku}`).join(', ')}`}>
                            BUNDLE
                          </span>
                        )}
                      </div>
                      <div style={{ paddingLeft: '0', marginTop: '0' }}>
                        <span className="sku-copy-wrapper">
                          <code 
                            style={{ 
                              background: 'rgba(var(--color-primary-rgb), 0.1)', 
                              padding: '2px 6px', 
                              borderRadius: '4px', 
                              color: 'var(--color-primary-light)',
                              fontSize: '11px',
                              fontWeight: 400,
                              cursor: 'pointer',
                              display: 'inline-block',
                              whiteSpace: 'nowrap',
                              marginTop: '0.5em'
                            }}
                            onClick={() => {
                              handleCopyText('SKU', product.sku);
                            }}
                            title="Click to copy SKU"
                          >
                            {product.sku}
                          </code>
                          <button
                            type="button"
                            className="copy-icon-button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleCopyText('SKU', product.sku);
                            }}
                            aria-label="Copy SKU"
                            title="Copy SKU"
                          >
                            <CopyIcon size={12} color="var(--color-text-muted)" />
                          </button>
                        </span>
                      </div>
                      <div 
                        style={{ 
                          fontSize: '12px', 
                          color: 'var(--color-text-muted)', 
                          paddingLeft: '0', 
                          fontWeight: 300,
                          overflow: 'visible',
                          textOverflow: 'clip',
                          whiteSpace: 'normal',
                          lineHeight: '1.3',
                          cursor: 'pointer',
                          marginTop: '0',
                          padding: '0.5em 0'
                        }} 
                        title="Click to view full vendor name"
                        onClick={() => {
                          if (product.vendor.length > 20) {
                            toast.info('Vendor', { 
                              description: product.vendor,
                              duration: 4000 
                            });
                          }
                        }}
                      >
                        Vendor: {product.vendor}
                      </div>
                      <div className="product-stats-row">
                        <span className="product-stats-label">Cost:</span>
                        <span className="product-stats-value" style={{ color: '#10b981', fontWeight: 500 }}>
                          {formatCurrency(product.buyPrice)}
                        </span>
                        <span className="product-stats-label">Sale:</span>
                        <span className="product-stats-value" style={{ color: 'var(--color-primary-light)', fontWeight: 500 }}>
                          {formatCurrency(product.salePrice)}
                        </span>
                        <span className="product-stats-label">Sold:</span>
                        <span className="product-stats-value" style={{ color: '#a78bfa', fontWeight: 500 }}>
                          {formatNumber(sales.quantity)}
                        </span>
                        <span className="product-stats-label">Rev:</span>
                        <span className="product-stats-value" style={{ color: '#fbbf24', fontWeight: 500 }}>
                          {formatCurrency(sales.revenue)}
                        </span>
                      </div>
                    </div>
                  </td>
                  {warehouses.slice(0, 2).map(warehouse => {
                    const inventory = getProductInventory(product, warehouse.id);
                    const qty = typeof inventory === 'number' ? inventory : (inventory[warehouse.id] || 0);
                    return (
                      <td key={warehouse.id}>
                        <span style={{ 
                          fontWeight: qty === 0 ? 600 : qty <= (product.lowStockThreshold || 10) ? 500 : 300,
                          color: qty === 0 ? '#ef4444' : qty <= (product.lowStockThreshold || 10) ? '#f59e0b' : 'inherit'
                        }}>
                          {qty}
                          {product.productType === 'linked' && <span style={{ fontSize: '10px', color: 'var(--color-primary-light)', marginLeft: '4px' }} title="Linked to master SKU">🔗</span>}
                          {product.productType === 'bundle' && <span style={{ fontSize: '10px', color: '#10b981', marginLeft: '4px' }} title="Bundle product">📦</span>}
                        </span>
                      </td>
                    );
                  })}
                  <td>
                    <strong style={{ 
                      color: status === 'out-of-stock' ? '#ef4444' : status === 'low-stock' ? '#f59e0b' : '#10b981',
                      fontWeight: 600
                    }}>
                      {totalOnHand}
                    </strong>
                  </td>
                  <td><span style={{ fontWeight: 300 }}>{product.reorderLevel}</span></td>
                  <td>
                    {status === 'out-of-stock' ? (
                      <span className="badge badge-danger" style={{ display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                        No Stock
                      </span>
                    ) : status === 'low-stock' ? (
                      <span className="badge badge-warning" style={{ display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                        Low Stock
                      </span>
                    ) : (
                      <span className="badge badge-success" style={{ display: 'flex', alignItems: 'center', gap: '4px', width: 'fit-content' }}>
                        In Stock
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="products-table-actions">
                      <button
                        className="btn-icon"
                        onClick={() => openAdjustModal(product)}
                        title="Adjust Inventory"
                      >
                        <SettingsIcon size={16} />
                      </button>
                      <button
                        className="btn-icon"
                        onClick={() => openEditModal(product)}
                        title="Edit Product"
                      >
                        <EditIcon size={16} />
                      </button>
                      <button
                        className="btn-icon"
                        onClick={() => handleDeleteProduct(product)}
                        title="Delete Product"
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                    <div className="products-action-menu">
                      <button
                        className="btn-icon"
                        onClick={(event) => {
                          event.stopPropagation();
                          const isOpen = openRowMenuId === product.id;
                          rowMenuButtonRef.current = isOpen ? null : event.currentTarget;
                          setOpenRowMenuId(isOpen ? null : product.id);
                        }}
                        aria-haspopup="menu"
                        aria-label={`Open actions for ${product.name}`}
                        title="Actions"
                      >
                        <MoreVerticalIcon size={16} />
                      </button>
                      {openRowMenuId === product.id && (
                        <div ref={rowMenuRef} className="products-action-menu-dropdown" role="menu">
                          <button
                            className="products-action-menu-item"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              rowMenuButtonRef.current = null;
                              openAdjustModal(product);
                            }}
                            role="menuitem"
                          >
                            <SettingsIcon size={14} color="#10b981" />
                            <span>Adjust Inventory</span>
                          </button>
                          <button
                            className="products-action-menu-item"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              rowMenuButtonRef.current = null;
                              openEditModal(product);
                            }}
                            role="menuitem"
                          >
                            <EditIcon size={14} color="#f59e0b" />
                            <span>Edit Product</span>
                          </button>
                          <button
                            className="products-action-menu-item products-action-menu-item-danger"
                            onClick={() => {
                              setOpenRowMenuId(null);
                              rowMenuButtonRef.current = null;
                              handleDeleteProduct(product);
                            }}
                            role="menuitem"
                          >
                            <TrashIcon size={14} color="#ef4444" />
                            <span>Delete Product</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredAndSortedProducts.length === 0 && (
          <div className="empty-state">
            <ProductIcon size={48} color="#475569" />
            <p style={{ marginTop: '16px', fontSize: '16px' }}>
              {searchQuery || vendorFilter !== 'all' 
                ? 'No products match your filters' 
                : 'No products found. Add your first product to get started.'}
            </p>
          </div>
        )}
      </div>

      {/* Mobile Card View */}
      <div className="mobile-card-view">
        {filteredAndSortedProducts.map(product => {
          const totalOnHand = getTotalOnHand(product);
          const status = getProductStatus(product);
          
          return (
            <div key={product.id} className="mobile-card" style={{ zIndex: openMenuId === product.id ? 99998 : 1 }}>
              <div className="mobile-card-header">
                <div>
                  <div className="mobile-card-title">
                    <ProductIcon size={14} color="var(--color-primary)" style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                    {product.name}
                  </div>
                  <div className="mobile-card-subtitle">
                    SKU: {product.sku} • {product.vendor}
                  </div>
                </div>
                <div>
                  {status === 'out-of-stock' ? (
                    <span className="badge badge-danger" style={{ fontSize: '10px', padding: '2px 6px' }}>
                      No Stock
                    </span>
                  ) : status === 'low-stock' ? (
                    <span className="badge badge-warning" style={{ fontSize: '10px', padding: '2px 6px' }}>
                      Low Stock
                    </span>
                  ) : (
                    <span className="badge badge-success" style={{ fontSize: '10px', padding: '2px 6px' }}>
                      In Stock
                    </span>
                  )}
                </div>
              </div>
              
              <div className="mobile-card-body">
                {warehouses.slice(0, 2).map(warehouse => {
                  const inventory = getProductInventory(product, warehouse.id);
                  const qty = typeof inventory === 'number' ? inventory : (inventory[warehouse.id] || 0);
                  return (
                    <div key={warehouse.id} className="mobile-card-row">
                      <span className="mobile-card-label">
                        {warehouse.name}
                        {product.productType === 'linked' && <span style={{ fontSize: '10px', color: 'var(--color-primary-light)', marginLeft: '4px' }} title="Linked to master SKU">🔗</span>}
                        {product.productType === 'bundle' && <span style={{ fontSize: '10px', color: '#10b981', marginLeft: '4px' }} title="Bundle product">📦</span>}
                      </span>
                      <span className="mobile-card-value" style={{
                        color: qty === 0 ? '#ef4444' : qty <= (product.lowStockThreshold || 10) ? '#f59e0b' : 'var(--color-text-primary)'
                      }}>
                        {qty}
                      </span>
                    </div>
                  );
                })}
                <div className="mobile-card-row">
                  <span className="mobile-card-label">Total On Hand</span>
                  <span className="mobile-card-value" style={{ 
                    fontWeight: 600,
                    color: status === 'out-of-stock' ? '#ef4444' : status === 'low-stock' ? '#f59e0b' : '#10b981'
                  }}>
                    {totalOnHand}
                  </span>
                </div>
                <div className="mobile-card-row">
                  <span className="mobile-card-label">Reorder Level</span>
                  <span className="mobile-card-value">{product.reorderLevel}</span>
                </div>
              </div>
              
              <div className="mobile-card-actions">
                <button
                  className="mobile-menu-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuId(openMenuId === product.id ? null : product.id);
                  }}
                  aria-label={`Open menu for ${product.name}`}
                >
                  <MoreVerticalIcon size={18} color="var(--color-text-muted)" />
                </button>
              </div>
            </div>
          );
        })}
        
        {filteredAndSortedProducts.length === 0 && (
          <div className="empty-state" style={{ padding: '32px 16px' }}>
            <ProductIcon size={48} color="#475569" />
            <p>No products found</p>
          </div>
        )}
      </div>
      
      {/* Mobile Bottom Sheet Menu */}
      {openMenuId && (() => {
        const product = filteredAndSortedProducts.find(p => p.id === openMenuId);
        if (!product) return null;
        
        return (
          <>
            <div 
              className="mobile-menu-overlay"
              onClick={() => setOpenMenuId(null)}
            />
            <div ref={menuRef} className="mobile-product-menu-sheet">
              <div className="mobile-menu-header">
                <span>{product.name}</span>
                <button 
                  onClick={() => setOpenMenuId(null)} 
                  className="mobile-menu-close"
                  aria-label="Close menu"
                >
                  <CloseIcon size={20} color="var(--color-text-muted)" />
                </button>
              </div>
              <button
                className="mobile-menu-item"
                onClick={() => {
                  setOpenMenuId(null);
                  setSelectedProduct(product);
                  setShowStatsModal(true);
                }}
              >
                <BarChartIcon size={16} color="var(--color-primary)" />
                <span>Stats</span>
              </button>
              <button
                className="mobile-menu-item"
                onClick={() => {
                  setOpenMenuId(null);
                  openAdjustModal(product);
                }}
              >
                <SettingsIcon size={16} color="#10b981" />
                <span>Adjust</span>
              </button>
              <button
                className="mobile-menu-item"
                onClick={() => {
                  setOpenMenuId(null);
                  openEditModal(product);
                }}
              >
                <EditIcon size={16} color="#f59e0b" />
                <span>Edit</span>
              </button>
              <button
                className="mobile-menu-item mobile-menu-item-danger"
                onClick={() => {
                  setOpenMenuId(null);
                  handleDeleteProduct(product);
                }}
              >
                <TrashIcon size={16} color="#ef4444" />
                <span>Delete</span>
              </button>
            </div>
          </>
        );
      })()}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Product</h2>
              <button className="btn-close" onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Product Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder="Enter product name"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">SKU *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={addForm.sku}
                    onChange={(e) => setAddForm({ ...addForm, sku: e.target.value })}
                    placeholder="Enter SKU"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Vendor *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={addForm.vendor}
                    onChange={(e) => setAddForm({ ...addForm, vendor: e.target.value })}
                    placeholder="Enter vendor name"
                    list="vendors-list"
                  />
                  <datalist id="vendors-list">
                    {vendors.map(v => (
                      <option key={v.id} value={v.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Buy Price</label>
                  <input
                    type="number"
                    className="form-input"
                    value={addForm.buyPrice}
                    onChange={(e) => setAddForm({ ...addForm, buyPrice: e.target.value })}
                    placeholder="0.00"
                    step="0.01"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Sale Price</label>
                  <input
                    type="number"
                    className="form-input"
                    value={addForm.salePrice}
                    onChange={(e) => setAddForm({ ...addForm, salePrice: e.target.value })}
                    placeholder="0.00"
                    step="0.01"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="add-form-warehouse">Initial Warehouse</label>
                  <select
                    id="add-form-warehouse"
                    className="form-select"
                    value={addForm.warehouse}
                    onChange={(e) => setAddForm({ ...addForm, warehouse: e.target.value })}
                  >
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Initial Quantity</label>
                  <input
                    type="number"
                    className="form-input"
                    value={addForm.initialQty}
                    onChange={(e) => setAddForm({ ...addForm, initialQty: e.target.value })}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="add-form-reorder-level">Reorder Level</label>
                  <input
                    id="add-form-reorder-level"
                    type="number"
                    className="form-input"
                    value={addForm.reorderLevel}
                    onChange={(e) => setAddForm({ ...addForm, reorderLevel: e.target.value })}
                    placeholder="5"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Low Stock Alert (Qty)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={addForm.lowStockThreshold || '5'}
                    onChange={(e) => setAddForm({ ...addForm, lowStockThreshold: e.target.value })}
                    placeholder="Alert when below this qty"
                  />
                </div>
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={addForm.trackInventory}
                    onChange={(e) => setAddForm({ ...addForm, trackInventory: e.target.checked })}
                  />
                  <span className="form-label" style={{ margin: 0 }}>Track Inventory</span>
                </label>
              </div>

              {/* Product Type Selection */}
              <div className="form-group">
                <label className="form-label" htmlFor="add-form-product-type">Product Type</label>
                <select
                  id="add-form-product-type"
                  className="form-select"
                  value={addForm.productType}
                  onChange={(e) => setAddForm({ 
                    ...addForm, 
                    productType: e.target.value as 'simple' | 'linked' | 'bundle',
                    linkedToSku: '',
                    bundleComponents: []
                  })}
                >
                  <option value="simple">Simple Product</option>
                  <option value="linked">Linked SKU (shares inventory with another SKU)</option>
                  <option value="bundle">Bundle Product (deducts from multiple SKUs)</option>
                </select>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                  {addForm.productType === 'simple' && 'Standard product with independent inventory'}
                  {addForm.productType === 'linked' && 'Multiple SKUs that track the same inventory pool'}
                  {addForm.productType === 'bundle' && 'Product that deducts inventory from component products when sold'}
                </div>
              </div>

              {/* Linked Product Configuration */}
              {addForm.productType === 'linked' && (
                <div className="form-group" style={{ 
                  background: 'rgba(var(--color-primary-rgb), 0.05)', 
                  padding: '16px', 
                  borderRadius: '8px',
                  border: '1px solid rgba(var(--color-primary-rgb), 0.2)'
                }}>
                  <label className="form-label">Master Product SKU *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={addForm.linkedToSku}
                    onChange={(e) => setAddForm({ ...addForm, linkedToSku: e.target.value })}
                    placeholder="Enter the master SKU this product links to"
                    list="products-sku-list"
                  />
                  <datalist id="products-sku-list">
                    {products.filter(p => p.productType !== 'bundle').map(p => (
                      <option key={p.id} value={p.sku} />
                    ))}
                  </datalist>
                  <div style={{ fontSize: '12px', color: 'var(--color-primary-light)', marginTop: '8px' }}>
                    This SKU will share inventory with the master SKU. Example: "8ZULWC-PRO-BLI" and "8ZULWC-PRO" can both track the same inventory.
                  </div>
                </div>
              )}

              {/* Bundle Product Configuration */}
              {addForm.productType === 'bundle' && (
                <div className="form-group" style={{ 
                  background: 'rgba(16, 185, 129, 0.05)', 
                  padding: '16px', 
                  borderRadius: '8px',
                  border: '1px solid rgba(16, 185, 129, 0.2)'
                }}>
                  <label className="form-label">Bundle Components</label>
                  {addForm.bundleComponents.map((comp, index) => (
                    <div key={index} style={{ 
                      display: 'flex', 
                      gap: '8px', 
                      marginBottom: '8px',
                      alignItems: 'flex-end'
                    }}>
                      <div style={{ flex: 2 }}>
                        <input
                          type="text"
                          className="form-input"
                          value={comp.sku}
                          onChange={(e) => {
                            const newComponents = [...addForm.bundleComponents];
                            newComponents[index].sku = e.target.value;
                            setAddForm({ ...addForm, bundleComponents: newComponents });
                          }}
                          placeholder="Component SKU"
                          list="component-sku-list"
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <input
                          type="number"
                          className="form-input"
                          value={comp.quantity}
                          onChange={(e) => {
                            const newComponents = [...addForm.bundleComponents];
                            newComponents[index].quantity = parseInt(e.target.value) || 1;
                            setAddForm({ ...addForm, bundleComponents: newComponents });
                          }}
                          placeholder="Qty"
                          min="1"
                          aria-label={`Quantity for bundle component ${index + 1}`}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => {
                          const newComponents = addForm.bundleComponents.filter((_, i) => i !== index);
                          setAddForm({ ...addForm, bundleComponents: newComponents });
                        }}
                        style={{ marginBottom: '0' }}
                        aria-label={`Remove bundle component ${index + 1}`}
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  ))}
                  <datalist id="component-sku-list">
                    {products.filter(p => p.productType !== 'bundle').map(p => (
                      <option key={p.id} value={p.sku} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setAddForm({ 
                        ...addForm, 
                        bundleComponents: [...addForm.bundleComponents, { sku: '', quantity: 1 }] 
                      });
                    }}
                    style={{ marginTop: '8px' }}
                  >
                    <PlusIcon size={16} /> Add Component
                  </button>
                  <div style={{ fontSize: '12px', color: '#10b981', marginTop: '8px' }}>
                    When this bundle is sold, inventory will be deducted from each component. Example: "8ZULWC-PRO-BLI+EX1004" deducts 1x from "8ZULWC-PRO-BLI" and 1x from "EX1004".
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAddModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleAddProduct}>
                Add Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {showEditModal && selectedProduct && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Product</h2>
              <button className="btn-close" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Product Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">SKU *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.sku}
                    onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Vendor</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.vendor}
                    onChange={(e) => setEditForm({ ...editForm, vendor: e.target.value })}
                    list="vendors-list"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Buy Price</label>
                  <input
                    type="number"
                    className="form-input"
                    value={editForm.buyPrice}
                    onChange={(e) => setEditForm({ ...editForm, buyPrice: e.target.value })}
                    step="0.01"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="edit-form-sale-price">Sale Price</label>
                  <input
                    id="edit-form-sale-price"
                    type="number"
                    className="form-input"
                    value={editForm.salePrice}
                    onChange={(e) => setEditForm({ ...editForm, salePrice: e.target.value })}
                    step="0.01"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="edit-form-reorder-level">Reorder Level</label>
                  <input
                    id="edit-form-reorder-level"
                    type="number"
                    className="form-input"
                    value={editForm.reorderLevel}
                    onChange={(e) => setEditForm({ ...editForm, reorderLevel: e.target.value })}
                  />
                </div>
                
                <div className="form-group">
                  <label className="form-label">Low Stock Alert (Qty)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={editForm.lowStockThreshold}
                    onChange={(e) => setEditForm({ ...editForm, lowStockThreshold: e.target.value })}
                    placeholder="Alert when below this qty"
                  />
                </div>
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editForm.trackInventory}
                    onChange={(e) => setEditForm({ ...editForm, trackInventory: e.target.checked })}
                  />
                  <span className="form-label" style={{ margin: 0 }}>Track Inventory</span>
                </label>
              </div>

              {/* Product Type Selection */}
              <div className="form-group">
                <label className="form-label">Product Type</label>
                <select
                  className="form-select"
                  value={editForm.productType}
                  onChange={(e) => setEditForm({ 
                    ...editForm, 
                    productType: e.target.value as 'simple' | 'linked' | 'bundle',
                    linkedToSku: '',
                    bundleComponents: []
                  })}
                >
                  <option value="simple">Simple Product</option>
                  <option value="linked">Linked SKU (shares inventory with another SKU)</option>
                  <option value="bundle">Bundle Product (deducts from multiple SKUs)</option>
                </select>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                  {editForm.productType === 'simple' && 'Standard product with independent inventory'}
                  {editForm.productType === 'linked' && 'Multiple SKUs that track the same inventory pool'}
                  {editForm.productType === 'bundle' && 'Product that deducts inventory from component products when sold'}
                </div>
              </div>

              {/* Linked Product Configuration */}
              {editForm.productType === 'linked' && (
                <div className="form-group" style={{ 
                  background: 'rgba(var(--color-primary-rgb), 0.05)', 
                  padding: '16px', 
                  borderRadius: '8px',
                  border: '1px solid rgba(var(--color-primary-rgb), 0.2)'
                }}>
                  <label className="form-label">Master Product SKU *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.linkedToSku}
                    onChange={(e) => setEditForm({ ...editForm, linkedToSku: e.target.value })}
                    placeholder="Enter the master SKU this product links to"
                    list="edit-products-sku-list"
                  />
                  <datalist id="edit-products-sku-list">
                    {products.filter(p => p.productType !== 'bundle' && p.id !== selectedProduct.id).map(p => (
                      <option key={p.id} value={p.sku} />
                    ))}
                  </datalist>
                  <div style={{ fontSize: '12px', color: 'var(--color-primary-light)', marginTop: '8px' }}>
                    This SKU will share inventory with the master SKU. Example: "8ZULWC-PRO-BLI" and "8ZULWC-PRO" can both track the same inventory.
                  </div>
                </div>
              )}

              {/* Bundle Product Configuration */}
              {editForm.productType === 'bundle' && (
                <div className="form-group" style={{ 
                  background: 'rgba(16, 185, 129, 0.05)', 
                  padding: '16px', 
                  borderRadius: '8px',
                  border: '1px solid rgba(16, 185, 129, 0.2)'
                }}>
                  <label className="form-label">Bundle Components</label>
                  {editForm.bundleComponents.map((comp, index) => (
                    <div key={index} style={{ 
                      display: 'flex', 
                      gap: '8px', 
                      marginBottom: '8px',
                      alignItems: 'flex-end'
                    }}>
                      <div style={{ flex: 2 }}>
                        <input
                          type="text"
                          className="form-input"
                          value={comp.sku}
                          onChange={(e) => {
                            const newComponents = [...editForm.bundleComponents];
                            newComponents[index].sku = e.target.value;
                            setEditForm({ ...editForm, bundleComponents: newComponents });
                          }}
                          placeholder="Component SKU"
                          list="edit-component-sku-list"
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <input
                          type="number"
                          className="form-input"
                          value={comp.quantity}
                          onChange={(e) => {
                            const newComponents = [...editForm.bundleComponents];
                            newComponents[index].quantity = parseInt(e.target.value) || 1;
                            setEditForm({ ...editForm, bundleComponents: newComponents });
                          }}
                          placeholder="Qty"
                          min="1"
                          aria-label={`Quantity for bundle component ${index + 1}`}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => {
                          const newComponents = editForm.bundleComponents.filter((_, i) => i !== index);
                          setEditForm({ ...editForm, bundleComponents: newComponents });
                        }}
                        style={{ marginBottom: '0' }}
                        aria-label={`Remove bundle component ${index + 1}`}
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  ))}
                  <datalist id="edit-component-sku-list">
                    {products.filter(p => p.productType !== 'bundle' && p.id !== selectedProduct.id).map(p => (
                      <option key={p.id} value={p.sku} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setEditForm({ 
                        ...editForm, 
                        bundleComponents: [...editForm.bundleComponents, { sku: '', quantity: 1 }] 
                      });
                    }}
                    style={{ marginTop: '8px' }}
                  >
                    <PlusIcon size={16} /> Add Component
                  </button>
                  <div style={{ fontSize: '12px', color: '#10b981', marginTop: '8px' }}>
                    When this bundle is sold, inventory will be deducted from each component. Example: "8ZULWC-PRO-BLI+EX1004" deducts 1x from "8ZULWC-PRO-BLI" and 1x from "EX1004".
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowEditModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleEditProduct}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adjust Inventory Modal */}
      {showAdjustModal && selectedProduct && (
        <div className="modal-overlay" onClick={() => setShowAdjustModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Adjust Inventory</h2>
              <button className="btn-close" onClick={() => setShowAdjustModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="alert alert-info" style={{ marginBottom: '24px' }}>
                <p style={{ margin: 0, fontSize: '14px' }}>
                  Adjusting inventory for: <strong>{selectedProduct.name}</strong>
                </p>
              </div>

              {selectedProduct.productType === 'linked' && selectedProduct.linkedToSku && (
                <div className="alert" style={{ 
                  marginBottom: '16px',
                  background: 'rgba(var(--color-primary-rgb), 0.1)',
                  border: '1px solid rgba(var(--color-primary-rgb), 0.3)',
                  color: 'var(--color-primary-light)'
                }}>
                  <p style={{ margin: 0, fontSize: '13px' }}>
                    <strong>Linked Product:</strong> This adjustment will update the master SKU <code style={{ 
                      background: 'rgba(var(--color-primary-rgb), 0.2)', 
                      padding: '2px 6px', 
                      borderRadius: '4px' 
                    }}>{selectedProduct.linkedToSku}</code> inventory.
                  </p>
                </div>
              )}

              {selectedProduct.productType === 'bundle' && selectedProduct.bundleComponents && selectedProduct.bundleComponents.length > 0 && (
                <div className="alert" style={{ 
                  marginBottom: '16px',
                  background: 'rgba(16, 185, 129, 0.1)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  color: '#10b981'
                }}>
                  <p style={{ margin: 0, fontSize: '13px', marginBottom: '8px' }}>
                    <strong>Bundle Product:</strong> This adjustment will update the following components:
                  </p>
                  <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '12px' }}>
                    {selectedProduct.bundleComponents.map((comp: any, idx: number) => (
                      <li key={idx}>{comp.quantity}x <code style={{ 
                        background: 'rgba(16, 185, 129, 0.2)', 
                        padding: '2px 6px', 
                        borderRadius: '4px' 
                      }}>{comp.sku}</code></li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="adjust-form-warehouse">Warehouse</label>
                <select
                  id="adjust-form-warehouse"
                  className="form-select"
                  value={adjustForm.warehouse}
                  onChange={(e) => {
                    const newWarehouse = e.target.value;
                    const inventory = getProductInventory(selectedProduct, newWarehouse);
                    const currentQty = typeof inventory === 'number' ? inventory : (inventory[newWarehouse] || 0);
                    setAdjustForm({
                      ...adjustForm,
                      warehouse: newWarehouse,
                      quantity: currentQty.toString()
                    });
                  }}
                >
                  {warehouses.map(w => {
                    const inventory = getProductInventory(selectedProduct, w.id);
                    const currentQty = typeof inventory === 'number' ? inventory : (inventory[w.id] || 0);
                    return (
                      <option key={w.id} value={w.id}>
                        {w.name} (Current: {currentQty})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">New Quantity *</label>
                <input
                  type="number"
                  className="form-input"
                  value={adjustForm.quantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
                  placeholder="Enter new quantity"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Reason *</label>
                <select
                  className="form-select"
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                >
                  <option value="">Select reason...</option>
                  <option value="Received Purchase Order">Received Purchase Order</option>
                  <option value="Physical Count">Physical Count</option>
                  <option value="Damaged Goods">Damaged Goods</option>
                  <option value="Returned to Vendor">Returned to Vendor</option>
                  <option value="Customer Return">Customer Return</option>
                  <option value="Sold">Sold</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAdjustModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleAdjustInventory}>
                Adjust Inventory
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stats Modal */}
      {showStatsModal && selectedProduct && (
        <div className="modal-overlay" onClick={() => setShowStatsModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2>Product Statistics</h2>
              <button className="btn-close" onClick={() => setShowStatsModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ 
                background: 'rgba(var(--color-primary-rgb), 0.1)', 
                border: '1px solid rgba(var(--color-primary-rgb), 0.3)',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <h3 style={{ 
                  color: 'var(--color-primary-light)', 
                  fontSize: '14px', 
                  marginBottom: '12px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}>
                  {selectedProduct.name}
                </h3>
                <p style={{ 
                  color: 'var(--color-text-muted)', 
                  fontSize: '12px',
                  margin: 0
                }}>
                  SKU: {selectedProduct.sku}
                </p>
              </div>

              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: '1fr 1fr',
                gap: '16px',
                marginBottom: '20px'
              }}>
                <div style={{
                  background: 'rgba(var(--color-surface-rgb), 0.6)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <div style={{ 
                    color: 'var(--color-text-muted)', 
                    fontSize: '12px',
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    Buy Price
                  </div>
                  <div style={{ 
                    color: '#f59e0b', 
                    fontSize: '24px',
                    fontWeight: '600'
                  }}>
                    {formatCurrency(selectedProduct.buyPrice || 0)}
                  </div>
                </div>

                <div style={{
                  background: 'rgba(var(--color-surface-rgb), 0.6)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <div style={{ 
                    color: 'var(--color-text-muted)', 
                    fontSize: '12px',
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    Sale Price
                  </div>
                  <div style={{ 
                    color: '#10b981', 
                    fontSize: '24px',
                    fontWeight: '600'
                  }}>
                    {formatCurrency(selectedProduct.salePrice || 0)}
                  </div>
                </div>
              </div>

              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: '1fr 1fr',
                gap: '16px'
              }}>
                <div style={{
                  background: 'rgba(var(--color-surface-rgb), 0.6)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <div style={{ 
                    color: 'var(--color-text-muted)', 
                    fontSize: '12px',
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    Units On Hand
                  </div>
                  <div style={{ 
                    color: 'var(--color-primary)', 
                    fontSize: '24px',
                    fontWeight: '600'
                  }}>
                    {formatNumber(getTotalOnHand(selectedProduct))}
                  </div>
                </div>

                <div style={{
                  background: 'rgba(var(--color-surface-rgb), 0.6)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <div style={{ 
                    color: 'var(--color-text-muted)', 
                    fontSize: '12px',
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    Units Sold
                  </div>
                  <div style={{ 
                    color: '#a78bfa', 
                    fontSize: '24px',
                    fontWeight: '600'
                  }}>
                    {formatNumber(getProductSales(selectedProduct).quantity)}
                  </div>
                </div>
              </div>

              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: '1fr 1fr',
                gap: '16px',
                marginTop: '16px'
              }}>
                <div style={{
                  background: 'rgba(var(--color-surface-rgb), 0.6)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <div style={{ 
                    color: 'var(--color-text-muted)', 
                    fontSize: '12px',
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    Sales Revenue
                  </div>
                  <div style={{ 
                    color: '#fbbf24', 
                    fontSize: '24px',
                    fontWeight: '600'
                  }}>
                    {formatCurrency(getProductSales(selectedProduct).revenue)}
                  </div>
                </div>

                <div style={{
                  background: 'rgba(var(--color-surface-rgb), 0.6)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <div style={{ 
                    color: 'var(--color-text-muted)', 
                    fontSize: '12px',
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}>
                    Potential Revenue
                  </div>
                  <div style={{ 
                    color: '#8b5cf6', 
                    fontSize: '24px',
                    fontWeight: '600'
                  }}>
                    {formatCurrency((selectedProduct.salePrice || 0) * getTotalOnHand(selectedProduct))}
                  </div>
                </div>
              </div>

              <div style={{
                marginTop: '20px',
                padding: '12px',
                background: 'rgba(var(--color-surface-muted-strong-rgb), 0.3)',
                borderRadius: '8px',
                fontSize: '12px',
                color: 'var(--color-text-muted)',
                lineHeight: '1.6'
              }}>
                <strong style={{ color: 'var(--color-text-secondary)' }}>Profit per Unit:</strong> {formatCurrency((selectedProduct.salePrice || 0) - (selectedProduct.buyPrice || 0))}<br/>
                <strong style={{ color: 'var(--color-text-secondary)' }}>Total Profit Potential:</strong> {formatCurrency(((selectedProduct.salePrice || 0) - (selectedProduct.buyPrice || 0)) * getTotalOnHand(selectedProduct))}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setShowStatsModal(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
