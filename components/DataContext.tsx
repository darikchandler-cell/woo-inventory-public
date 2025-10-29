import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { toast } from 'sonner';
import { getFromStorage, setToStorage, STORAGE_KEYS } from '../utils/storage';

export interface BundleComponent {
  sku: string;
  quantity: number;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  buyPrice: number;
  salePrice: number;
  vendor: string;
  reorderLevel: number;
  lowStockThreshold: number;
  warehouses: {
    [warehouseId: string]: number;
  };
  trackInventory: boolean;
  productType?: 'simple' | 'linked' | 'bundle';
  linkedToSku?: string; // For linked products - points to the master SKU
  bundleComponents?: BundleComponent[]; // For bundle products
  // Inventory tracking
  inventory?: number; // Current inventory level
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendor: string;
  date: string;
  items: POItem[];
  paymentTerms: string;
  warehouse: string;
  status: 'Pending' | 'Confirmed' | 'Delivered' | 'Cancelled';
  paid: boolean;
  subtotal: number;
  tax: number;
  total: number;
  notes?: string;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
  receivedBy?: string;
  receivedAt?: string;
}

export interface POItem {
  id: string;
  productId: string;
  item: string;
  sku: string;
  qty: number;
  rate: number;
  tax: number;
}

export interface Vendor {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  leadTime: string;
  paymentTerms: string;
  totalSpent: number;
  activePOs: number;
  // Sales rep information
  salesRep?: string;
  salesRepEmail?: string;
  salesRepPhone?: string;
}

export interface Warehouse {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'active' | 'pending';
}

export interface InventoryAdjustment {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  warehouseId: string;
  warehouseName: string;
  oldQty: number;
  newQty: number;
  adjustment: number;
  reason: string;
  date: string;
  user: string;
}

export interface SalesData {
  date: string;
  orderId: number;
  units: number;
  quantity: number; // Add missing quantity property
  total: number;
  items: Array<{
    productId: number;
    sku: string;
    name: string;
    quantity: number;
    total: number;
  }>;
}

interface DataContextType {
  products: Product[];
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, product: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  restoreProduct: (id: string) => void;
  deletedProducts: Product[];
  adjustInventory: (productId: string, warehouseId: string, newQty: number, reason: string) => void;
  getProductInventory: (product: Product, warehouseId?: string) => number | { [warehouseId: string]: number };
  
  purchaseOrders: PurchaseOrder[];
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id'>) => void;
  updatePurchaseOrder: (id: string, po: Partial<PurchaseOrder>) => void;
  deletePurchaseOrder: (id: string) => void;
  receivePurchaseOrder: (id: string) => void;
  
  vendors: Vendor[];
  addVendor: (vendor: Omit<Vendor, 'id' | 'totalSpent' | 'activePOs'>) => void;
  updateVendor: (id: string, vendor: Partial<Vendor>) => void;
  deleteVendor: (id: string) => void;
  
  warehouses: Warehouse[];
  addWarehouse: (warehouse: Omit<Warehouse, 'id'>) => void;
  updateWarehouse: (id: string, warehouse: Partial<Warehouse>) => void;
  deleteWarehouse: (id: string) => void;
  
  users: User[];
  addUser: (user: Omit<User, 'id'>) => void;
  updateUser: (id: string, user: Partial<User>) => void;
  deleteUser: (id: string) => void;
  
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  
  inventoryAdjustments: InventoryAdjustment[];
  
  settings: any;
  updateSettings: (newSettings: any) => void;
  
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // WooCommerce Sync
  syncFromWooCommerce: () => Promise<{ success: boolean; syncedCount: number; updatedCount: number; newCount: number; }>;
  syncSalesFromWooCommerce: (daysBack?: number) => Promise<void>;
  isSyncing: boolean;
  lastSyncTime: Date | null;
  salesData: SalesData[];
  lastSalesSyncTime: Date | null;
  
  // Backend Status
  backendStatus: 'connected' | 'disconnected' | 'checking' | 'unknown';
  checkBackendStatus: () => Promise<boolean>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};

export const DataProvider = ({ children }: { children: ReactNode }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(() => {
    const stored = localStorage.getItem('lastWooCommerceSync');
    return stored ? new Date(stored) : null;
  });
  const [lastSalesSyncTime, setLastSalesSyncTime] = useState<Date | null>(() => {
    const stored = localStorage.getItem('lastWooCommerceSalesSync');
    return stored ? new Date(stored) : null;
  });
  const [deletedProducts, setDeletedProducts] = useState<Product[]>(() => 
    getFromStorage<Product[]>(STORAGE_KEYS.DELETED_PRODUCTS, [])
  );
  const [salesData, setSalesData] = useState<SalesData[]>(() => {
    const stored = localStorage.getItem('woocommerce_sales');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        return parsed.length > 0 ? parsed : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [backendStatus, setBackendStatus] = useState<'connected' | 'disconnected' | 'checking' | 'unknown'>('unknown');
  
  // Historical data for dashboard trends
  const [historicalData, setHistoricalData] = useState(() => {
    const stored = localStorage.getItem('historicalInventoryData');
    return stored ? JSON.parse(stored) : {
      inventoryValue: [] as { date: string; value: number }[],
      poCount: [] as { date: string; count: number }[],
      spending: [] as { date: string; amount: number }[]
    };
  });

  // Settings state with localStorage persistence
  const [settings, setSettings] = useState(() => {
    const stored = localStorage.getItem('inventory_settings');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        console.error('Failed to parse settings:', e);
      }
    }
    return {
      general: {
        companyName: 'WOO INVENTORY',
        companyLogo: '',
        websiteUrl: 'https://wooinventory.com'
      },
      email: {
        provider: 'ses',
        fromEmail: 'noreply@wooinventory.com',
        fromName: 'WOO INVENTORY',
        sesRegion: 'us-east-1',
        sesAccessKeyId: '',
        sesSecretAccessKey: ''
      },
      woocommerce: {
        storeUrl: '',
        consumerKey: '',
        consumerSecret: '',
        autoSync: true,
        syncInterval: 'daily'
      }
    };
  });
  
  // Initialize Products - Load from localStorage (start fresh, no demo data)
  const [products, setProducts] = useState<Product[]>(() => {
    const stored = getFromStorage<Product[]>(STORAGE_KEYS.PRODUCTS, []);
    return stored;
  });

  // Initialize Purchase Orders - Load from localStorage (start fresh, no demo data)
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => {
    const stored = getFromStorage<PurchaseOrder[]>(STORAGE_KEYS.PURCHASE_ORDERS, []);
    return stored;
  });

  // Initialize Vendors - Load from localStorage (start fresh, no demo data)
  const [vendors, setVendors] = useState<Vendor[]>(() => {
    const stored = getFromStorage<Vendor[]>(STORAGE_KEYS.VENDORS, []);
    return stored;
  });

  // Initialize Warehouses - Load from localStorage (start fresh, no demo data)
  const [warehouses, setWarehouses] = useState<Warehouse[]>(() => {
    const stored = getFromStorage<Warehouse[]>(STORAGE_KEYS.WAREHOUSES, []);
    return stored;
  });

  // Initialize Users - Load from localStorage (start fresh, no demo data)
  const [users, setUsers] = useState<User[]>(() => {
    const stored = getFromStorage<User[]>(STORAGE_KEYS.USERS, []);
    return stored;
  });

  // Initialize Inventory Adjustments - Load from localStorage (start fresh, no demo data)
  const [inventoryAdjustments, setInventoryAdjustments] = useState<InventoryAdjustment[]>(() => {
    const stored = getFromStorage<InventoryAdjustment[]>(STORAGE_KEYS.ADJUSTMENTS, []);
    return stored;
  });

  // Initialize Current User - Load from localStorage or use default admin
  const [currentUser, setCurrentUserState] = useState<User | null>(() => {
    const stored = getFromStorage<User | null>(STORAGE_KEYS.CURRENT_USER, null);
    if (stored) return stored;
    // Default to admin user
    return {
      id: '1',
      name: 'Admin User',
      email: 'admin@wooinventory.com',
      role: 'Administrator',
      status: 'active'
    };
  });

  // Wrapper for setCurrentUser that also persists to localStorage
  const setCurrentUser = (user: User | null) => {
    setCurrentUserState(user);
    if (user) {
      setToStorage(STORAGE_KEYS.CURRENT_USER, user);
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  };

  // Migration: Set default productType for existing products
  useEffect(() => {
    let needsUpdate = false;
    const updatedProducts = products.map(p => {
      if (!p.productType) {
        needsUpdate = true;
        return { ...p, productType: 'simple' as const };
      }
      return p;
    });
    
    if (needsUpdate) {
      console.log('Migrating products to add default productType');
      setProducts(updatedProducts);
    }
  }, []); // Run once on mount

  // Persist products to localStorage whenever they change
  useEffect(() => {
    const result = setToStorage(STORAGE_KEYS.PRODUCTS, products);
    if (!result.success && result.error) {
      console.error('Failed to save products:', result.error);
      toast.error('Failed to save products', { description: result.error });
    }
  }, [products]);

  // Persist purchase orders to localStorage whenever they change
  useEffect(() => {
    const result = setToStorage(STORAGE_KEYS.PURCHASE_ORDERS, purchaseOrders);
    if (!result.success && result.error) {
      console.error('Failed to save purchase orders:', result.error);
    }
  }, [purchaseOrders]);

  // Persist vendors to localStorage whenever they change
  useEffect(() => {
    const result = setToStorage(STORAGE_KEYS.VENDORS, vendors);
    if (!result.success && result.error) {
      console.error('Failed to save vendors:', result.error);
    }
  }, [vendors]);

  // Persist warehouses to localStorage whenever they change
  useEffect(() => {
    const result = setToStorage(STORAGE_KEYS.WAREHOUSES, warehouses);
    if (!result.success && result.error) {
      console.error('Failed to save warehouses:', result.error);
    }
  }, [warehouses]);

  // Persist users to localStorage whenever they change
  useEffect(() => {
    const result = setToStorage(STORAGE_KEYS.USERS, users);
    if (!result.success && result.error) {
      console.error('Failed to save users:', result.error);
    }
  }, [users]);

  // Persist inventory adjustments to localStorage whenever they change
  useEffect(() => {
    const result = setToStorage(STORAGE_KEYS.ADJUSTMENTS, inventoryAdjustments);
    if (!result.success && result.error) {
      console.error('Failed to save inventory adjustments:', result.error);
    }
  }, [inventoryAdjustments]);

  // Persist deleted products to localStorage whenever they change
  useEffect(() => {
    const result = setToStorage(STORAGE_KEYS.DELETED_PRODUCTS, deletedProducts);
    if (!result.success && result.error) {
      console.error('Failed to save deleted products:', result.error);
    }
  }, [deletedProducts]);

  // Product Functions
  const addProduct = (product: Omit<Product, 'id'>) => {
    const newProduct = {
      productType: 'simple' as const,
      ...product,
      id: Date.now().toString()
    };
    setProducts([...products, newProduct]);
  };

  const updateProduct = (id: string, updatedProduct: Partial<Product>) => {
    setProducts(products.map(p => p.id === id ? { ...p, ...updatedProduct } : p));
  };

  const deleteProduct = (id: string) => {
    const product = products.find(p => p.id === id);
    if (product) {
      // Check if product is used as a master SKU by other products
      const linkedProducts = products.filter(p => 
        p.productType === 'linked' && p.linkedToSku === product.sku
      );
      
      if (linkedProducts.length > 0) {
        toast.error('Cannot delete this product', {
          description: `${product.name} is used as a master SKU by ${linkedProducts.length} linked product(s): ${linkedProducts.map(p => p.sku).join(', ')}`,
          duration: 7000
        });
        return;
      }
      
      // Check if product is used as a component in bundles
      const bundlesUsingProduct = products.filter(p => 
        p.productType === 'bundle' && 
        p.bundleComponents?.some(comp => comp.sku === product.sku)
      );
      
      if (bundlesUsingProduct.length > 0) {
        toast.error('Cannot delete this product', {
          description: `${product.name} is used as a component in ${bundlesUsingProduct.length} bundle(s): ${bundlesUsingProduct.map(p => p.sku).join(', ')}`,
          duration: 7000
        });
        return;
      }
      
      // Check if product has inventory
      const totalInventory = Object.values(product.warehouses).reduce((sum: number, qty: any) => sum + (qty || 0), 0);
      
      if (totalInventory > 0) {
        toast.error('Cannot delete product with inventory', {
          description: `${product.name} has ${totalInventory} units in stock. Adjust inventory to 0 first.`,
          duration: 5000
        });
        return;
      }
      
      // Soft delete - move to deleted products
      setDeletedProducts([...deletedProducts, { ...product, deletedAt: new Date().toISOString() } as any]);
      setProducts(products.filter(p => p.id !== id));
      toast.success('Product deleted', {
        description: 'Product moved to trash. You can restore it from Settings.'
      });
    }
  };

  const restoreProduct = (id: string) => {
    const product = deletedProducts.find(p => p.id === id);
    if (product) {
      const { deletedAt, ...restoredProduct } = product as any;
      setProducts([...products, restoredProduct]);
      setDeletedProducts(deletedProducts.filter(p => p.id !== id));
      toast.success('Product restored successfully!');
    }
  };

  const adjustInventory = (productId: string, warehouseId: string, newQty: number, reason: string) => {
    const product = products.find(p => p.id === productId);
    const warehouse = warehouses.find(w => w.id === warehouseId);
    
    if (product && warehouse) {
      const oldQty = product.warehouses[warehouseId] || 0;
      const adjustment = newQty - oldQty;
      
      // Handle different product types
      if (product.productType === 'linked' && product.linkedToSku) {
        // For linked products, adjust the master product instead
        const masterProduct = products.find(p => p.sku === product.linkedToSku);
        if (masterProduct) {
          const masterOldQty = masterProduct.warehouses[warehouseId] || 0;
          const masterNewQty = masterOldQty + adjustment;
          
          setProducts(products.map(p => 
            p.id === masterProduct.id 
              ? { ...p, warehouses: { ...p.warehouses, [warehouseId]: masterNewQty } }
              : p
          ));
          
          // Log adjustment for master product
          const adjustmentLog: InventoryAdjustment = {
            id: Date.now().toString(),
            productId: masterProduct.id,
            productName: `${masterProduct.name} (via ${product.sku})`,
            sku: masterProduct.sku,
            warehouseId,
            warehouseName: warehouse.name,
            oldQty: masterOldQty,
            newQty: masterNewQty,
            adjustment,
            reason: `${reason} (Linked from ${product.sku})`,
            date: new Date().toISOString(),
            user: currentUser?.name || 'Admin User'
          };
          
          setInventoryAdjustments([adjustmentLog, ...inventoryAdjustments]);
        }
      } else if (product.productType === 'bundle' && product.bundleComponents && product.bundleComponents.length > 0) {
        // For bundle products, adjust all component products
        const adjustmentLogs: InventoryAdjustment[] = [];
        
        product.bundleComponents.forEach(component => {
          const componentProduct = products.find(p => p.sku === component.sku);
          if (componentProduct) {
            const componentOldQty = componentProduct.warehouses[warehouseId] || 0;
            const componentAdjustment = adjustment * component.quantity;
            const componentNewQty = componentOldQty + componentAdjustment;
            
            setProducts(prevProducts => prevProducts.map(p => 
              p.id === componentProduct.id 
                ? { ...p, warehouses: { ...p.warehouses, [warehouseId]: Math.max(0, componentNewQty) } }
                : p
            ));
            
            // Log adjustment for each component
            adjustmentLogs.push({
              id: Date.now().toString() + '-' + component.sku,
              productId: componentProduct.id,
              productName: `${componentProduct.name} (via bundle ${product.sku})`,
              sku: componentProduct.sku,
              warehouseId,
              warehouseName: warehouse.name,
              oldQty: componentOldQty,
              newQty: Math.max(0, componentNewQty),
              adjustment: componentAdjustment,
              reason: `${reason} (Bundle component: ${component.quantity}x per bundle)`,
              date: new Date().toISOString(),
              user: currentUser?.name || 'Admin User'
            });
          }
        });
        
        if (adjustmentLogs.length > 0) {
          setInventoryAdjustments([...adjustmentLogs, ...inventoryAdjustments]);
        }
      } else {
        // Simple product - update normally
        setProducts(products.map(p => 
          p.id === productId 
            ? { ...p, warehouses: { ...p.warehouses, [warehouseId]: newQty } }
            : p
        ));
        
        // Log adjustment
        const adjustmentLog: InventoryAdjustment = {
          id: Date.now().toString(),
          productId,
          productName: product.name,
          sku: product.sku,
          warehouseId,
          warehouseName: warehouse.name,
          oldQty,
          newQty,
          adjustment,
          reason,
          date: new Date().toISOString(),
          user: currentUser?.name || 'Admin User'
        };
        
        setInventoryAdjustments([adjustmentLog, ...inventoryAdjustments]);
      }
    }
  };

  // Purchase Order Functions
  const addPurchaseOrder = (po: Omit<PurchaseOrder, 'id'>) => {
    const now = new Date().toISOString();
    const newPO = {
      ...po,
      id: Date.now().toString(),
      createdBy: currentUser?.name || 'Admin User',
      createdAt: now
    };
    setPurchaseOrders([newPO, ...purchaseOrders]);
    
    // Update vendor active POs
    setVendors(vendors.map(v => 
      v.name === po.vendor 
        ? { ...v, activePOs: v.activePOs + 1 }
        : v
    ));
  };

  const updatePurchaseOrder = (id: string, updatedPO: Partial<PurchaseOrder>) => {
    const now = new Date().toISOString();
    setPurchaseOrders(purchaseOrders.map(po => po.id === id ? { 
      ...po, 
      ...updatedPO,
      updatedBy: currentUser?.name || 'Admin User',
      updatedAt: now
    } : po));
  };

  const deletePurchaseOrder = (id: string) => {
    const po = purchaseOrders.find(p => p.id === id);
    if (po) {
      setPurchaseOrders(purchaseOrders.filter(p => p.id !== id));
      
      // Update vendor active POs
      setVendors(vendors.map(v => 
        v.name === po.vendor && v.activePOs > 0
          ? { ...v, activePOs: v.activePOs - 1 }
          : v
      ));
    }
  };

  const receivePurchaseOrder = (id: string) => {
    const po = purchaseOrders.find(p => p.id === id);
    if (po && po.status !== 'Delivered') {
      const now = new Date().toISOString();
      const userName = currentUser?.name || 'Admin User';
      
      // Update PO status
      setPurchaseOrders(purchaseOrders.map(p => 
        p.id === id ? { 
          ...p, 
          status: 'Delivered' as const,
          receivedBy: userName,
          receivedAt: now
        } : p
      ));
      
      // Update inventory for each item
      po.items.forEach(item => {
        const product = products.find(p => p.id === item.productId);
        if (product) {
          // For linked products, update the master product instead
          if (product.productType === 'linked' && product.linkedToSku) {
            const masterProduct = products.find(p => p.sku === product.linkedToSku);
            if (masterProduct) {
              const masterCurrentQty = masterProduct.warehouses[po.warehouse] || 0;
              const masterNewQty = masterCurrentQty + item.qty;
              
              setProducts(prevProducts => prevProducts.map(p => 
                p.id === masterProduct.id
                  ? { ...p, warehouses: { ...p.warehouses, [po.warehouse]: masterNewQty } }
                  : p
              ));
              
              // Log adjustment for master product
              const warehouse = warehouses.find(w => w.id === po.warehouse);
              if (warehouse) {
                const adjustmentLog: InventoryAdjustment = {
                  id: `${Date.now()}-${item.id}`,
                  productId: masterProduct.id,
                  productName: `${masterProduct.name} (via ${product.sku})`,
                  sku: masterProduct.sku,
                  warehouseId: po.warehouse,
                  warehouseName: warehouse.name,
                  oldQty: masterCurrentQty,
                  newQty: masterNewQty,
                  adjustment: item.qty,
                  reason: `PO ${po.poNumber} received (Linked from ${product.sku})`,
                  date: now,
                  user: userName
                };
                
                setInventoryAdjustments(prev => [adjustmentLog, ...prev]);
              }
            }
          } 
          // For bundle products, update each component
          else if (product.productType === 'bundle' && product.bundleComponents && product.bundleComponents.length > 0) {
            product.bundleComponents.forEach(component => {
              const componentProduct = products.find(p => p.sku === component.sku);
              if (componentProduct) {
                const componentCurrentQty = componentProduct.warehouses[po.warehouse] || 0;
                const componentQtyToAdd = item.qty * component.quantity;
                const componentNewQty = componentCurrentQty + componentQtyToAdd;
                
                setProducts(prevProducts => prevProducts.map(p => 
                  p.id === componentProduct.id
                    ? { ...p, warehouses: { ...p.warehouses, [po.warehouse]: componentNewQty } }
                    : p
                ));
                
                // Log adjustment for each component
                const warehouse = warehouses.find(w => w.id === po.warehouse);
                if (warehouse) {
                  const adjustmentLog: InventoryAdjustment = {
                    id: `${Date.now()}-${item.id}-${component.sku}`,
                    productId: componentProduct.id,
                    productName: `${componentProduct.name} (via bundle ${product.sku})`,
                    sku: componentProduct.sku,
                    warehouseId: po.warehouse,
                    warehouseName: warehouse.name,
                    oldQty: componentCurrentQty,
                    newQty: componentNewQty,
                    adjustment: componentQtyToAdd,
                    reason: `PO ${po.poNumber} received (Bundle component: ${component.quantity}x per bundle, ${item.qty} bundles)`,
                    date: now,
                    user: userName
                  };
                  
                  setInventoryAdjustments(prev => [adjustmentLog, ...prev]);
                }
              }
            });
          }
          // Simple product - update normally
          else {
            const currentQty = product.warehouses[po.warehouse] || 0;
            const newQty = currentQty + item.qty;
            
            setProducts(prevProducts => prevProducts.map(p => 
              p.id === item.productId
                ? { ...p, warehouses: { ...p.warehouses, [po.warehouse]: newQty } }
                : p
            ));
            
            // Log adjustment
            const warehouse = warehouses.find(w => w.id === po.warehouse);
            if (warehouse) {
              const adjustmentLog: InventoryAdjustment = {
                id: `${Date.now()}-${item.id}`,
                productId: item.productId,
                productName: item.item,
                sku: item.sku,
                warehouseId: po.warehouse,
                warehouseName: warehouse.name,
                oldQty: currentQty,
                newQty: newQty,
                adjustment: item.qty,
                reason: `PO ${po.poNumber} received`,
                date: now,
                user: userName
              };
              
              setInventoryAdjustments(prev => [adjustmentLog, ...prev]);
            }
          }
        }
      });
      
      // Update vendor stats
      setVendors(vendors.map(v => 
        v.name === po.vendor
          ? { 
              ...v, 
              activePOs: Math.max(0, v.activePOs - 1),
              totalSpent: v.totalSpent + po.total
            }
          : v
      ));
    }
  };

  // Vendor Functions
  const addVendor = (vendor: Omit<Vendor, 'id' | 'totalSpent' | 'activePOs'>) => {
    const newVendor = {
      ...vendor,
      id: Date.now().toString(),
      totalSpent: 0,
      activePOs: 0
    };
    setVendors([...vendors, newVendor]);
  };

  const updateVendor = (id: string, updatedVendor: Partial<Vendor>) => {
    setVendors(vendors.map(v => v.id === id ? { ...v, ...updatedVendor } : v));
  };

  const deleteVendor = (id: string) => {
    setVendors(vendors.filter(v => v.id !== id));
  };

  // Warehouse Functions
  const addWarehouse = (warehouse: Omit<Warehouse, 'id'>) => {
    const newWarehouse = {
      ...warehouse,
      id: Date.now().toString()
    };
    setWarehouses([...warehouses, newWarehouse]);
  };

  const updateWarehouse = (id: string, updatedWarehouse: Partial<Warehouse>) => {
    setWarehouses(warehouses.map(w => w.id === id ? { ...w, ...updatedWarehouse } : w));
  };

  const deleteWarehouse = (id: string) => {
    setWarehouses(warehouses.filter(w => w.id !== id));
  };

  // User Functions
  const addUser = (user: Omit<User, 'id'>) => {
    const newUser = {
      ...user,
      id: Date.now().toString()
    };
    setUsers([...users, newUser]);
  };

  const updateUser = (id: string, updatedUser: Partial<User>) => {
    setUsers(users.map(u => u.id === id ? { ...u, ...updatedUser } : u));
  };

  const deleteUser = (id: string) => {
    setUsers(users.filter(u => u.id !== id));
  };

  // Settings Functions
  const updateSettings = (newSettings: any) => {
    setSettings(prevSettings => {
      const updated = {
        ...prevSettings,
        ...newSettings,
        general: { ...prevSettings.general, ...newSettings.general },
        email: { ...prevSettings.email, ...newSettings.email },
        woocommerce: { ...prevSettings.woocommerce, ...newSettings.woocommerce }
      };
      // Persist to localStorage
      try {
        localStorage.setItem('inventory_settings', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save settings:', e);
      }
      return updated;
    });
  };

  // Backend Status Check Function
  const checkBackendStatus = async (): Promise<boolean> => {
    try {
      setBackendStatus('checking');
      const proxyUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PROXY_URL) || 'http://localhost:3003/api/woocommerce-proxy';
      const healthUrl = proxyUrl.replace('/api/woocommerce-proxy', '/health');
      
      const response = await fetch(healthUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(5000) // 5 second timeout
      });
      
      if (response.ok) {
        setBackendStatus('connected');
        return true;
      } else {
        setBackendStatus('disconnected');
        return false;
      }
    } catch (error) {
      setBackendStatus('disconnected');
      return false;
    }
  };

  // WooCommerce Sync Function
  const syncFromWooCommerce = async () => {
    setIsSyncing(true);
    console.log('🔄 Starting WooCommerce sync...');
    
    try {
      // Check backend status first
      const isBackendRunning = await checkBackendStatus();
      if (!isBackendRunning) {
        throw new Error('Backend proxy server is not running. Please start the backend server first: cd backend && npm install && npm start');
      }
      
      // Get WooCommerce settings
      const wooConfig = settings?.woocommerce;
      console.log('📋 WooCommerce config:', { 
        hasStoreUrl: !!wooConfig?.storeUrl, 
        hasConsumerKey: !!wooConfig?.consumerKey, 
        hasConsumerSecret: !!wooConfig?.consumerSecret 
      });
      
      if (!wooConfig?.storeUrl || !wooConfig?.consumerKey || !wooConfig?.consumerSecret) {
        throw new Error('WooCommerce not configured. Please go to Settings → WooCommerce to add your store credentials.');
      }

      // Import WooCommerce utilities
      console.log('📦 Importing WooCommerce utilities...');
      const { fetchAllWooCommerceProducts } = await import('../utils/woocommerce');
      
      // Fetch products from WooCommerce
      console.log('🌐 Fetching products from WooCommerce...');
      const result = await fetchAllWooCommerceProducts({
        storeUrl: wooConfig.storeUrl,
        consumerKey: wooConfig.consumerKey,
        consumerSecret: wooConfig.consumerSecret
      });

      console.log('📊 Fetch result:', { 
        success: result.success, 
        productCount: result.products?.length || 0,
        error: result.error 
      });

      if (!result.success || !result.products) {
        // Check if it's a CORS error
        if (result.error?.includes('CORS')) {
          console.warn('⚠️ CORS error detected - WooCommerce sync requires backend proxy');
          throw new Error('CORS Error: WooCommerce API calls must be made from a backend server. Client-side requests are blocked by browser security. See documentation for deployment solutions.');
        }
        throw new Error(result.error || 'Failed to fetch products from WooCommerce');
      }

      const wooProducts = result.products;
      console.log(`📦 Processing ${wooProducts.length} products from WooCommerce...`);

      // Update or add products from WooCommerce
      let syncedCount = 0;
      let updatedCount = 0;
      let newCount = 0;

      wooProducts.forEach(wooProduct => {
        // Skip products without SKU
        if (!wooProduct.sku) {
          console.log(`⚠️ Skipping product without SKU: ${wooProduct.name}`);
          return;
        }

        const existingProduct = products.find(p => p.sku === wooProduct.sku);
        
        if (existingProduct) {
          // Update existing product
          updateProduct(existingProduct.id, {
            name: wooProduct.name,
            salePrice: parseFloat(wooProduct.sale_price || wooProduct.regular_price || '0')
          });
          updatedCount++;
        } else {
          // Add new product from WooCommerce
          const warehouseInventory: any = {};
          const stockQty = wooProduct.stock_quantity || 0;
          
          warehouses.forEach(w => {
            // Put all stock in first warehouse by default
            warehouseInventory[w.id] = w.id === warehouses[0]?.id ? stockQty : 0;
          });

          const regularPrice = parseFloat(wooProduct.regular_price || '0');
          const salePrice = parseFloat(wooProduct.sale_price || wooProduct.regular_price || '0');

          addProduct({
            name: wooProduct.name,
            sku: wooProduct.sku,
            buyPrice: regularPrice > 0 ? regularPrice * 0.6 : 0, // Assume 40% markup
            salePrice: salePrice,
            vendor: 'WooCommerce Import',
            reorderLevel: 5,
            lowStockThreshold: 3,
            warehouses: warehouseInventory,
            trackInventory: wooProduct.manage_stock
          });
          newCount++;
        }
        syncedCount++;
      });

      const now = new Date();
      setLastSyncTime(now);
      localStorage.setItem('lastWooCommerceSync', now.toISOString());

      console.log(`✅ Sync complete: ${syncedCount} total, ${newCount} new, ${updatedCount} updated, ${wooProducts.length - syncedCount} skipped (no SKU)`);

      return {
        success: true,
        syncedCount,
        updatedCount,
        newCount
      };
    } catch (error: any) {
      console.error('❌ WooCommerce sync error:', error);
      console.error('Error details:', {
        message: error?.message,
        stack: error?.stack,
        name: error?.name
      });
      throw error;
    } finally {
      console.log('🏁 Sync process finished, setting isSyncing to false');
      setIsSyncing(false);
    }
  };

  // Sync sales data from WooCommerce
  const syncSalesFromWooCommerce = async (daysBack: number = 60) => {
    if (isSyncing) {
      throw new Error('Sync already in progress. Please wait for the current sync to complete.');
    }

    setIsSyncing(true);

    try {
      const wooConfig = settings?.woocommerce;

      if (!wooConfig?.storeUrl || !wooConfig?.consumerKey || !wooConfig?.consumerSecret) {
        throw new Error('WooCommerce not configured. Please go to Settings → WooCommerce to add your store credentials.');
      }

      console.log('🛒 Starting WooCommerce sales sync...');

      const { fetchAllWooCommerceOrders } = await import('../utils/woocommerce');

      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - daysBack);

      // Fetch orders from WooCommerce
      const result = await fetchAllWooCommerceOrders({
        storeUrl: wooConfig.storeUrl,
        consumerKey: wooConfig.consumerKey,
        consumerSecret: wooConfig.consumerSecret
      }, startDate, endDate);

      if (!result.success || !result.orders) {
        throw new Error(result.error || 'Failed to fetch orders from WooCommerce');
      }

      const wooOrders = result.orders;
      console.log(`📦 Processing ${wooOrders.length} orders from WooCommerce...`);

      // Convert orders to sales data
      const newSalesData: SalesData[] = wooOrders.map(order => ({
        date: order.date_created,
        orderId: order.id,
        units: order.line_items.reduce((sum, item) => sum + item.quantity, 0),
        total: parseFloat(order.total),
        items: order.line_items.map(item => ({
          productId: item.product_id,
          sku: item.sku,
          name: item.name,
          quantity: item.quantity,
          total: parseFloat(item.total)
        }))
      }));

      // Merge with existing sales data (avoid duplicates)
      const existingOrderIds = new Set(salesData.map(s => s.orderId));
      const uniqueNewSales = newSalesData.filter(s => !existingOrderIds.has(s.orderId));
      const mergedSales = [...salesData, ...uniqueNewSales];

      setSalesData(mergedSales);
      localStorage.setItem('woocommerce_sales', JSON.stringify(mergedSales));

      const now = new Date();
      setLastSalesSyncTime(now);
      localStorage.setItem('lastWooCommerceSalesSync', now.toISOString());

      console.log(`✅ WooCommerce sales sync complete: ${wooOrders.length} orders, ${uniqueNewSales.length} new`);

    } catch (error) {
      console.error('WooCommerce sales sync error:', error);
      throw error;
    } finally {
      setIsSyncing(false);
    }
  };

  // Helper function to get actual inventory for a product (considering linked/bundle types)
  const getProductInventory = (product: Product, warehouseId?: string): number | { [warehouseId: string]: number } => {
    if (!product) return warehouseId ? 0 : {};
    
    // For linked products, get inventory from master product
    if (product.productType === 'linked' && product.linkedToSku) {
      const masterProduct = products.find(p => p.sku === product.linkedToSku);
      if (masterProduct) {
        return warehouseId ? (masterProduct.warehouses[warehouseId] || 0) : masterProduct.warehouses;
      }
    }
    
    // For bundle products, calculate minimum available based on components
    if (product.productType === 'bundle' && product.bundleComponents && product.bundleComponents.length > 0) {
      if (warehouseId) {
        let minAvailable = Infinity;
        product.bundleComponents.forEach(component => {
          const componentProduct = products.find(p => p.sku === component.sku);
          if (componentProduct) {
            const componentQty = componentProduct.warehouses[warehouseId] || 0;
            const availableBundles = Math.floor(componentQty / component.quantity);
            minAvailable = Math.min(minAvailable, availableBundles);
          } else {
            minAvailable = 0;
          }
        });
        return minAvailable === Infinity ? 0 : minAvailable;
      } else {
        // Calculate for all warehouses
        const result: { [warehouseId: string]: number } = {};
        Object.keys(product.warehouses).forEach(whId => {
          let minAvailable = Infinity;
          product.bundleComponents!.forEach(component => {
            const componentProduct = products.find(p => p.sku === component.sku);
            if (componentProduct) {
              const componentQty = componentProduct.warehouses[whId] || 0;
              const availableBundles = Math.floor(componentQty / component.quantity);
              minAvailable = Math.min(minAvailable, availableBundles);
            } else {
              minAvailable = 0;
            }
          });
          result[whId] = minAvailable === Infinity ? 0 : minAvailable;
        });
        return result;
      }
    }
    
    // Simple product - return normal inventory
    return warehouseId ? (product.warehouses[warehouseId] || 0) : product.warehouses;
  };

  const value = {
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustInventory,
    deletedProducts,
    restoreProduct,
    getProductInventory,
    
    purchaseOrders,
    addPurchaseOrder,
    updatePurchaseOrder,
    deletePurchaseOrder,
    receivePurchaseOrder,
    
    vendors,
    addVendor,
    updateVendor,
    deleteVendor,
    
    warehouses,
    addWarehouse,
    updateWarehouse,
    deleteWarehouse,
    
    users,
    addUser,
    updateUser,
    deleteUser,
    
    currentUser,
    setCurrentUser,
    
    inventoryAdjustments,
    
    settings,
    updateSettings,
    
    searchQuery,
    setSearchQuery,
    
    // WooCommerce Sync
    syncFromWooCommerce,
    syncSalesFromWooCommerce,
    isSyncing,
    lastSyncTime,
    salesData,
    lastSalesSyncTime,
    
    // Backend Status
    backendStatus,
    checkBackendStatus
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};
