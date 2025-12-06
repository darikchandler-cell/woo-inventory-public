import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { toast } from 'sonner';
import { getFromStorage, setToStorage, STORAGE_KEYS } from '../utils/storage';
import * as db from '../utils/database';
import { migrateLocalStorageToDatabase } from '../utils/migrateToDatabase';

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
  status?: string; // Order status (completed, cancelled, refunded, etc.)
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
  addProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  updateProduct: (id: string, product: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  restoreProduct: (id: string) => Promise<void>;
  deletedProducts: Product[];
  adjustInventory: (productId: string, warehouseId: string, newQty: number, reason: string) => void;
  getProductInventory: (product: Product, warehouseId?: string) => number | { [warehouseId: string]: number };
  
  purchaseOrders: PurchaseOrder[];
  addPurchaseOrder: (po: Omit<PurchaseOrder, 'id'>) => Promise<void>;
  updatePurchaseOrder: (id: string, po: Partial<PurchaseOrder>) => Promise<void>;
  deletePurchaseOrder: (id: string) => Promise<void>;
  receivePurchaseOrder: (id: string) => Promise<void>;
  
  vendors: Vendor[];
  addVendor: (vendor: Omit<Vendor, 'id' | 'totalSpent' | 'activePOs'>) => Promise<void>;
  updateVendor: (id: string, vendor: Partial<Vendor>) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;
  
  warehouses: Warehouse[];
  addWarehouse: (warehouse: Omit<Warehouse, 'id'>) => Promise<void>;
  updateWarehouse: (id: string, warehouse: Partial<Warehouse>) => Promise<void>;
  deleteWarehouse: (id: string) => Promise<void>;
  
  users: User[];
  addUser: (user: Omit<User, 'id'>) => Promise<User>;
  updateUser: (id: string, user: Partial<User>) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  
  inventoryAdjustments: InventoryAdjustment[];
  
  settings: Record<string, unknown>;
  updateSettings: (newSettings: Record<string, unknown>) => Promise<void>;
  
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  
  // WooCommerce Sync
  syncFromWooCommerce: () => Promise<{ success: boolean; syncedCount: number; updatedCount: number; newCount: number; }>;
  syncSalesFromWooCommerce: (daysBack?: number, customStartDate?: Date) => Promise<void>;
  isSyncing: boolean;
  lastSyncTime: Date | null;
  salesData: SalesData[];
  lastSalesSyncTime: Date | null;
  
  // Sales helpers
  getSalesBySku: (sku: string) => { quantity: number; revenue: number };
  getProductSales: (product: Product) => { quantity: number; revenue: number };
  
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
  const [_isLoading, setIsLoading] = useState(true);
  const [useDatabase, setUseDatabase] = useState(false);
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
  
  // Historical data for dashboard trends (reserved for future use)
  const [_historicalData, _setHistoricalData] = useState(() => {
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
  
  // Initialize Products - Start with empty array, load from database
  const [products, setProducts] = useState<Product[]>([]);

  // Initialize Purchase Orders - Start with empty array, load from database
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);

  // Initialize Vendors - Start with empty array, load from database
  const [vendors, setVendors] = useState<Vendor[]>([]);

  // Initialize Warehouses - Start with empty array, load from database
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);

  // Initialize Users - Start with empty array, load from database
  const [users, setUsers] = useState<User[]>([]);

  // Initialize Inventory Adjustments - Start with empty array, load from database
  const [inventoryAdjustments, setInventoryAdjustments] = useState<InventoryAdjustment[]>([]);

  // Initialize Current User - Load from localStorage, don't default to admin
  const [currentUser, setCurrentUserState] = useState<User | null>(() => {
    const stored = getFromStorage<User | null>(STORAGE_KEYS.CURRENT_USER, null);
    return stored; // Don't default to admin - wait for actual login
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

  // Load all data from database on mount
  useEffect(() => {
    let mounted = true;

    async function loadData() {
      try {
        setIsLoading(true);
        
        // In production, ALWAYS use database - never fall back to localStorage
        const isProduction = typeof window !== 'undefined' && 
          window.location.hostname !== 'localhost' && 
          window.location.hostname !== '127.0.0.1';
        
        // Check if database is available
        const dbAvailable = await db.checkDatabaseAvailable();
        
        if (!dbAvailable) {
          if (isProduction) {
            // In production, database is REQUIRED - show error but still try to use DB
            console.error('❌ Database not available in PRODUCTION!');
            console.error('⚠️ This should not happen - database must be configured.');
            toast.error('Database connection failed', {
              description: 'Unable to connect to database. Please refresh the page or contact support.',
              duration: 10000
            });
            // Still set useDatabase to true to force DB usage (will error if DB fails)
            setUseDatabase(true);
            setIsLoading(false);
            return;
          } else {
            // Development fallback to localStorage
            console.warn('⚠️ Database not available in development, using localStorage');
            setUseDatabase(false);
            
            if (mounted) {
              setProducts(getFromStorage<Product[]>(STORAGE_KEYS.PRODUCTS, []));
              setPurchaseOrders(getFromStorage<PurchaseOrder[]>(STORAGE_KEYS.PURCHASE_ORDERS, []));
              setVendors(getFromStorage<Vendor[]>(STORAGE_KEYS.VENDORS, []));
              setWarehouses(getFromStorage<Warehouse[]>(STORAGE_KEYS.WAREHOUSES, []));
              setUsers(getFromStorage<User[]>(STORAGE_KEYS.USERS, []));
              setInventoryAdjustments(getFromStorage<InventoryAdjustment[]>(STORAGE_KEYS.ADJUSTMENTS, []));
            }
            setIsLoading(false);
            return;
          }
        }

        // Database is available - always use it
        setUseDatabase(true);
        console.log('✅ Database available, loading from Neon...');

        // Load all data from database
        if (mounted) {
          const [productsData, posData, vendorsData, warehousesData, usersData, adjustmentsData, settingsData] = await Promise.all([
            db.fetchProducts().catch(() => []),
            db.fetchPurchaseOrders().catch(() => []),
            db.fetchVendors().catch(() => []),
            db.fetchWarehouses().catch(() => []),
            db.fetchUsers().catch(() => []),
            db.fetchAdjustments().catch(() => []),
            db.fetchSettings().catch(() => null),
          ]);

          if (mounted) {
            setProducts(productsData || []);
            setPurchaseOrders(posData || []);
            setVendors(vendorsData || []);
            setWarehouses(warehousesData || []);
            setUsers(usersData || []);
            setInventoryAdjustments(adjustmentsData || []);
            
            if (settingsData) {
              setSettings(settingsData);
            }

            // Try to set currentUser from loaded users if not already set
            if (!currentUser && usersData && usersData.length > 0) {
              const storedEmail = localStorage.getItem('currentUser') 
                ? JSON.parse(localStorage.getItem('currentUser') || '{}').email 
                : null;
              if (storedEmail) {
                const matchedUser = usersData.find((u: User) => u.email?.toLowerCase() === storedEmail.toLowerCase());
                if (matchedUser) {
                  setCurrentUser(matchedUser);
                }
              }
            }

            // Migrate users from localStorage if they exist
            const localUsers = getFromStorage<User[]>(STORAGE_KEYS.USERS, []);
            if (localUsers.length > 0 && usersData.length === 0) {
              console.log('🔄 Migrating users from localStorage to database...');
              for (const user of localUsers) {
                try {
                  await db.createUser(user);
                } catch (err) {
                  console.warn('Failed to migrate user:', user.email, err);
                }
              }
              // Reload users after migration
              const reloadedUsers = await db.fetchUsers().catch(() => []);
              if (mounted) {
                setUsers(reloadedUsers || []);
              }
            }

            // If database is empty, try migrating from localStorage
            if (productsData.length === 0) {
              const localProducts = getFromStorage<Product[]>(STORAGE_KEYS.PRODUCTS, []);
              if (localProducts.length > 0) {
                console.log('🔄 Migrating localStorage data to database...');
                await migrateLocalStorageToDatabase();
                // Reload from database
                setTimeout(async () => {
                  if (mounted) {
                    const [reloadedProducts, reloadedUsers] = await Promise.all([
                      db.fetchProducts().catch(() => []),
                      db.fetchUsers().catch(() => [])
                    ]);
                    setProducts(reloadedProducts || []);
                    setUsers(reloadedUsers || []);
                  }
                }, 500);
              }
            }

            console.log(`✅ Loaded from database: ${productsData.length} products, ${posData.length} POs, ${vendorsData.length} vendors, ${usersData.length} users`);
          }
        }
      } catch (error) {
        console.error('❌ Failed to load data from database:', error);
        // Fallback to localStorage
        if (mounted) {
          setUseDatabase(false);
          setProducts(getFromStorage<Product[]>(STORAGE_KEYS.PRODUCTS, []));
          setPurchaseOrders(getFromStorage<PurchaseOrder[]>(STORAGE_KEYS.PURCHASE_ORDERS, []));
          setVendors(getFromStorage<Vendor[]>(STORAGE_KEYS.VENDORS, []));
          setWarehouses(getFromStorage<Warehouse[]>(STORAGE_KEYS.WAREHOUSES, []));
          setUsers(getFromStorage<User[]>(STORAGE_KEYS.USERS, []));
          setInventoryAdjustments(getFromStorage<InventoryAdjustment[]>(STORAGE_KEYS.ADJUSTMENTS, []));
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    loadData();

    return () => {
      mounted = false;
    };
  }, [currentUser]);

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

  // Persist to localStorage as backup when NOT using database
  useEffect(() => {
    if (!useDatabase) {
      setToStorage(STORAGE_KEYS.PRODUCTS, products);
      setToStorage(STORAGE_KEYS.PURCHASE_ORDERS, purchaseOrders);
      setToStorage(STORAGE_KEYS.VENDORS, vendors);
      setToStorage(STORAGE_KEYS.WAREHOUSES, warehouses);
      setToStorage(STORAGE_KEYS.USERS, users);
      setToStorage(STORAGE_KEYS.ADJUSTMENTS, inventoryAdjustments);
      setToStorage(STORAGE_KEYS.DELETED_PRODUCTS, deletedProducts);
    }
  }, [products, purchaseOrders, vendors, warehouses, users, inventoryAdjustments, deletedProducts, useDatabase]);

  // Product Functions
  const addProduct = async (product: Omit<Product, 'id'>) => {
    console.log(`🔧 addProduct called with:`, product);
    
    // Check for duplicate SKU using current state
    const existingSku = products.find(p => p.sku === product.sku);
    if (existingSku) {
      console.warn(`⚠️ Duplicate SKU detected: ${product.sku}. Skipping add.`);
      toast.error('Duplicate SKU', { description: `Product with SKU ${product.sku} already exists` });
      return;
    }
    
    const productData = {
      productType: 'simple' as const,
      ...product,
    };
    
    try {
      if (useDatabase) {
        const newProduct = await db.createProduct(productData);
        setProducts(prev => [...prev, newProduct]);
        toast.success('Product added successfully');
      } else {
        // LocalStorage fallback
        const newProduct: Product = {
          ...productData,
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        };
        setProducts(prev => [...prev, newProduct]);
      }
    } catch (error: any) {
      console.error('Failed to add product:', error);
      toast.error('Failed to add product', { description: error.message });
      throw error;
    }
  };

  const updateProduct = async (id: string, updatedProduct: Partial<Product>) => {
    try {
      // Persist to database first
      if (useDatabase) {
        await db.updateProduct(id, updatedProduct);
      }
      
      // Update local state
      setProducts(prev => prev.map(p => p.id === id ? { ...p, ...updatedProduct } : p));
      
      // If warehouses were updated, ensure they're persisted
      if (updatedProduct.warehouses && useDatabase) {
        // Product update already includes warehouses, but ensure it's saved
        await db.updateProduct(id, { warehouses: updatedProduct.warehouses });
      }
    } catch (error: any) {
      console.error('Failed to update product:', error);
      toast.error('Failed to update product', { description: error.message });
      throw error;
    }
  };

  const deleteProduct = async (id: string) => {
    const product = products.find(p => p.id === id);
    if (!product) return;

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
    
    try {
      if (useDatabase) {
        await db.deleteProduct(id);
      }
      // Soft delete - move to deleted products
      setDeletedProducts([...deletedProducts, { ...product, deletedAt: new Date().toISOString() } as any]);
      setProducts(prevProducts => prevProducts.filter(p => p.id !== id));
      toast.success('Product deleted', {
        description: 'Product moved to trash. You can restore it from Settings.'
      });
    } catch (error: any) {
      console.error('Failed to delete product:', error);
      toast.error('Failed to delete product', { description: error.message });
    }
  };

  const restoreProduct = async (id: string) => {
    const product = deletedProducts.find(p => p.id === id);
    if (!product) return;

    try {
      const { deletedAt: _deletedAt, ...restoredProduct } = product as any;
      if (useDatabase) {
        await db.createProduct(restoredProduct);
      }
      setProducts([...products, restoredProduct]);
      setDeletedProducts(deletedProducts.filter(p => p.id !== id));
      toast.success('Product restored successfully!');
    } catch (error: any) {
      console.error('Failed to restore product:', error);
      toast.error('Failed to restore product', { description: error.message });
    }
  };

  const adjustInventory = (productId: string, warehouseId: string, newQty: number, reason: string) => {
    const product = products.find(p => p.id === productId);
    const warehouse = warehouses.find(w => w.id === warehouseId);
    
    if (product && warehouse) {
      const oldQty = product.warehouses[warehouseId] || 0;
      const adjustment = newQty - oldQty;
      
      // Prevent negative inventory for reductions (allow additions to go negative only for special cases)
      if (adjustment < 0 && newQty < 0) {
        toast.error('Insufficient inventory', {
          description: `Cannot reduce ${Math.abs(adjustment)} units. Current inventory: ${oldQty}. Adjustment cancelled.`
        });
        return;
      }
      
      // Handle different product types
      if (product.productType === 'linked' && product.linkedToSku) {
        // For linked products, adjust the master product instead
        const masterProduct = products.find(p => p.sku === product.linkedToSku);
        if (masterProduct) {
          // Use functional state update to avoid race conditions
          let masterOldQty = 0;
          let masterNewQty = 0;
          
          setProducts(prevProducts => {
            const master = prevProducts.find(p => p.id === masterProduct.id);
            if (!master) return prevProducts;
            
            masterOldQty = master.warehouses[warehouseId] || 0;
            masterNewQty = masterOldQty + adjustment;
            
            return prevProducts.map(p => 
              p.id === masterProduct.id 
                ? { ...p, warehouses: { ...p.warehouses, [warehouseId]: masterNewQty } }
                : p
            );
          });
          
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
            user: currentUser?.name || 'System'
          };
          
          setInventoryAdjustments([adjustmentLog, ...inventoryAdjustments]);
          
          // Save adjustment to database
          if (useDatabase) {
            db.createAdjustment(adjustmentLog).catch(err => {
              console.error('Failed to save adjustment to database:', err);
            });
          }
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
              user: currentUser?.name || 'System'
            });
          }
        });
        
        if (adjustmentLogs.length > 0) {
          setInventoryAdjustments([...adjustmentLogs, ...inventoryAdjustments]);
          
          // Save adjustments to database
          if (useDatabase) {
            adjustmentLogs.forEach(log => {
              db.createAdjustment(log).catch(err => {
                console.error('Failed to save adjustment to database:', err);
              });
            });
          }
        }
      } else {
        // Simple product - update normally (use functional update to avoid race conditions)
        setProducts(prevProducts => prevProducts.map(p => 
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
          user: currentUser?.name || currentUser?.email || 'System'
        };
        
        setInventoryAdjustments([adjustmentLog, ...inventoryAdjustments]);
      }
    }
  };

  // Purchase Order Functions
  const addPurchaseOrder = async (po: Omit<PurchaseOrder, 'id'>) => {
    const now = new Date().toISOString();
    const newPO = {
      ...po,
      createdBy: currentUser?.name || 'System',
      createdAt: now
    };
    
    try {
      if (useDatabase) {
        const created = await db.createPurchaseOrder(newPO);
        setPurchaseOrders([created, ...purchaseOrders]);
        
        // Update vendor active POs
        const vendor = vendors.find(v => v.name === po.vendor);
        if (vendor) {
          await db.updateVendor(vendor.id, { activePOs: vendor.activePOs + 1 });
          setVendors(prevVendors => prevVendors.map(v => 
            v.id === vendor.id ? { ...v, activePOs: v.activePOs + 1 } : v
          ));
        }
      } else {
        const poWithId = { ...newPO, id: Date.now().toString() };
        setPurchaseOrders([poWithId, ...purchaseOrders]);
        setVendors(prevVendors => prevVendors.map(v => 
          v.name === po.vendor ? { ...v, activePOs: v.activePOs + 1 } : v
        ));
      }
    } catch (error: any) {
      console.error('Failed to add purchase order:', error);
      toast.error('Failed to add purchase order', { description: error.message });
      throw error;
    }
  };

  const updatePurchaseOrder = async (id: string, updatedPO: Partial<PurchaseOrder>) => {
    const now = new Date().toISOString();
    const updateData = {
      ...updatedPO,
      updatedBy: currentUser?.name || 'System',
      updatedAt: now
    };
    
    try {
      if (useDatabase) {
        await db.updatePurchaseOrder(id, updateData);
      }
      setPurchaseOrders(prevPOs => prevPOs.map(po => po.id === id ? { ...po, ...updateData } : po));
    } catch (error: any) {
      console.error('Failed to update purchase order:', error);
      toast.error('Failed to update purchase order', { description: error.message });
      throw error;
    }
  };

  const deletePurchaseOrder = async (id: string) => {
    const po = purchaseOrders.find(p => p.id === id);
    if (!po) return;

    try {
      if (useDatabase) {
        await db.deletePurchaseOrder(id);
      }
      setPurchaseOrders(prevPOs => prevPOs.filter(p => p.id !== id));
      
      // Update vendor active POs
      const vendor = vendors.find(v => v.name === po.vendor);
      if (vendor && vendor.activePOs > 0) {
        if (useDatabase) {
          await db.updateVendor(vendor.id, { activePOs: vendor.activePOs - 1 });
        }
        setVendors(prevVendors => prevVendors.map(v => 
          v.id === vendor.id ? { ...v, activePOs: v.activePOs - 1 } : v
        ));
      }
    } catch (error: any) {
      console.error('Failed to delete purchase order:', error);
      toast.error('Failed to delete purchase order', { description: error.message });
      throw error;
    }
  };

  const receivePurchaseOrder = async (id: string) => {
    const po = purchaseOrders.find(p => p.id === id);
    if (!po) {
      toast.error('Purchase order not found');
      return;
    }
    
    // Race condition prevention: Check if already delivered
    if (po.status === 'Delivered') {
      toast.warning('PO already received', {
        description: 'This purchase order has already been received.'
      });
      return;
    }
    
    const now = new Date().toISOString();
    const userName = currentUser?.name || 'System';
    
    // Validate warehouse exists
    const warehouse = warehouses.find(w => w.id === po.warehouse);
    if (!warehouse) {
      toast.error('Cannot receive PO', {
        description: 'PO warehouse not found. Please contact support.'
      });
      return;
    }
    
    // Update PO status - persist to database first
    const updatedPO = {
      ...po,
      status: 'Delivered' as const,
      receivedBy: userName,
      receivedAt: now
    };
    
    // Persist PO status to database
    if (useDatabase) {
      try {
        await db.updatePurchaseOrder(id, {
          status: 'Delivered',
          receivedBy: userName,
          receivedAt: now
        });
      } catch (error: any) {
        console.error('Failed to persist PO status to database:', error);
        toast.error('PO received but status not saved to database', {
          description: error.message
        });
        // Continue with local state update even if DB fails
      }
    }
    
    // Update local state
    setPurchaseOrders(prevPOs => prevPOs.map(p => 
      p.id === id ? updatedPO : p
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
                
                // Save adjustment to database
                if (useDatabase) {
                  db.createAdjustment(adjustmentLog).catch(err => {
                    console.error('Failed to save adjustment to database:', err);
                  });
                }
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
                  
                  // Save adjustment to database
                  if (useDatabase) {
                    db.createAdjustment(adjustmentLog).catch(err => {
                      console.error('Failed to save adjustment to database:', err);
                    });
                  }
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
              
              // Save adjustment to database
              if (useDatabase) {
                db.createAdjustment(adjustmentLog).catch(err => {
                  console.error('Failed to save adjustment to database:', err);
                });
              }
            }
          }
        }
      });
      
    // Update vendor stats - persist to database
    const vendor = vendors.find(v => v.name === po.vendor);
    if (vendor) {
      const newTotalSpent = vendor.totalSpent + po.total;
      const newActivePOs = Math.max(0, vendor.activePOs - 1);
      
      // Persist vendor updates to database
      if (useDatabase) {
        try {
          await db.updateVendor(vendor.id, {
            totalSpent: newTotalSpent,
            activePOs: newActivePOs
          });
        } catch (error: any) {
          console.error('Failed to persist vendor stats to database:', error);
          // Continue with local update even if DB fails
        }
      }
      
      setVendors(prevVendors => prevVendors.map(v => 
        v.id === vendor.id 
          ? { ...v, totalSpent: newTotalSpent, activePOs: newActivePOs }
          : v
      ));
    }
    
    // CRITICAL: Persist product inventory updates to database
    // This ensures inventory changes from PO receipt are saved
    if (useDatabase) {
      try {
        // Collect all products that were modified (including master SKUs and bundle components)
        // Use functional state update to get latest product data
        setProducts(prevProducts => {
          const modifiedProductIds = new Set<string>();
          
          po.items.forEach(item => {
            const product = prevProducts.find(p => p.id === item.productId);
            if (product) {
              if (product.productType === 'linked' && product.linkedToSku) {
                // Linked product - mark master SKU for update
                const masterProduct = prevProducts.find(p => p.sku === product.linkedToSku);
                if (masterProduct) {
                  modifiedProductIds.add(masterProduct.id);
                }
              } else if (product.productType === 'bundle' && product.bundleComponents) {
                // Bundle product - mark all components for update
                product.bundleComponents.forEach(comp => {
                  const compProduct = prevProducts.find(p => p.sku === comp.sku);
                  if (compProduct) {
                    modifiedProductIds.add(compProduct.id);
                  }
                });
              } else {
                // Simple product - mark for update
                modifiedProductIds.add(product.id);
              }
            }
          });
          
          // Persist each modified product's warehouse quantities
          const persistPromises: Promise<void>[] = [];
          
          prevProducts.forEach(product => {
            if (modifiedProductIds.has(product.id)) {
              persistPromises.push(
                db.updateProduct(product.id, { warehouses: product.warehouses })
                  .catch(err => {
                    console.error(`Failed to persist product ${product.sku} inventory:`, err);
                  })
              );
            }
          });
          
          // Don't await - let it persist in background
          Promise.all(persistPromises).then(() => {
            console.log(`✅ Persisted ${persistPromises.length} product inventory updates to database`);
          }).catch(err => {
            console.error('Error persisting product updates:', err);
          });
          
          return prevProducts; // Return unchanged (already updated above)
        });
      } catch (error: any) {
        console.error('Failed to persist product inventory updates:', error);
        // Don't fail the whole operation if product persistence fails
      }
    }
  };

  // Vendor Functions
  const addVendor = async (vendor: Omit<Vendor, 'id' | 'totalSpent' | 'activePOs'>) => {
    const vendorData = {
      ...vendor,
      totalSpent: 0,
      activePOs: 0
    };
    
    try {
      if (useDatabase) {
        const newVendor = await db.createVendor(vendorData);
        setVendors([...vendors, newVendor]);
      } else {
        const newVendor = { ...vendorData, id: Date.now().toString() };
        setVendors([...vendors, newVendor]);
      }
    } catch (error: any) {
      console.error('Failed to add vendor:', error);
      toast.error('Failed to add vendor', { description: error.message });
      throw error;
    }
  };

  const updateVendor = async (id: string, updatedVendor: Partial<Vendor>) => {
    try {
      if (useDatabase) {
        await db.updateVendor(id, updatedVendor);
      }
      setVendors(prevVendors => prevVendors.map(v => v.id === id ? { ...v, ...updatedVendor } : v));
    } catch (error: any) {
      console.error('Failed to update vendor:', error);
      toast.error('Failed to update vendor', { description: error.message });
      throw error;
    }
  };

  const deleteVendor = async (id: string) => {
    try {
      if (useDatabase) {
        await db.deleteVendor(id);
      }
      setVendors(prevVendors => prevVendors.filter(v => v.id !== id));
    } catch (error: any) {
      console.error('Failed to delete vendor:', error);
      toast.error('Failed to delete vendor', { description: error.message });
      throw error;
    }
  };

  // Warehouse Functions
  const addWarehouse = async (warehouse: Omit<Warehouse, 'id'>) => {
    try {
      if (useDatabase) {
        const newWarehouse = await db.createWarehouse(warehouse);
        setWarehouses([...warehouses, newWarehouse]);
      } else {
        const newWarehouse = { ...warehouse, id: Date.now().toString() };
        setWarehouses([...warehouses, newWarehouse]);
      }
    } catch (error: any) {
      console.error('Failed to add warehouse:', error);
      toast.error('Failed to add warehouse', { description: error.message });
      throw error;
    }
  };

  const updateWarehouse = async (id: string, updatedWarehouse: Partial<Warehouse>) => {
    try {
      if (useDatabase) {
        await db.updateWarehouse(id, updatedWarehouse);
      }
      setWarehouses(warehouses.map(w => w.id === id ? { ...w, ...updatedWarehouse } : w));
    } catch (error: any) {
      console.error('Failed to update warehouse:', error);
      toast.error('Failed to update warehouse', { description: error.message });
      throw error;
    }
  };

  const deleteWarehouse = async (id: string) => {
    try {
      if (useDatabase) {
        await db.deleteWarehouse(id);
      }
      setWarehouses(warehouses.filter(w => w.id !== id));
    } catch (error: any) {
      console.error('Failed to delete warehouse:', error);
      toast.error('Failed to delete warehouse', { description: error.message });
      throw error;
    }
  };

  // User Functions
  // IMPORTANT: User creation MUST always use database in production
  const addUser = async (user: Omit<User, 'id'>): Promise<User> => {
    try {
      // Check if we're in production - always use database there
      const isProduction = typeof window !== 'undefined' && 
        window.location.hostname !== 'localhost' && 
        window.location.hostname !== '127.0.0.1';
      
      // Always use database in production, or if useDatabase is true
      if (useDatabase || isProduction) {
        console.log('📝 Creating user in database:', user.email);
        const newUser = await db.createUser(user);
        console.log('✅ User created in database:', newUser.email, 'ID:', newUser.id);
        setUsers([...users, newUser]);
        return newUser as User;
      } else {
        // Development fallback only
        console.warn('⚠️ Using localStorage for user (development only)');
        const newUser = { ...user, id: Date.now().toString() } as User;
        setUsers([...users, newUser]);
        return newUser;
      }
    } catch (error: any) {
      console.error('❌ Failed to add user:', error);
      toast.error('Failed to create user account', { 
        description: error.message || 'Database connection failed. Please try again.',
        duration: 10000
      });
      throw error;
    }
  };

  const updateUser = async (id: string, updatedUser: Partial<User>) => {
    try {
      if (useDatabase) {
        await db.updateUser(id, updatedUser);
      }
      setUsers(users.map(u => u.id === id ? { ...u, ...updatedUser } : u));
    } catch (error: any) {
      console.error('Failed to update user:', error);
      toast.error('Failed to update user', { description: error.message });
      throw error;
    }
  };

  const deleteUser = async (id: string) => {
    try {
      if (useDatabase) {
        await db.deleteUser(id);
      }
      setUsers(users.filter(u => u.id !== id));
    } catch (error: any) {
      console.error('Failed to delete user:', error);
      toast.error('Failed to delete user', { description: error.message });
      throw error;
    }
  };

  // Settings Functions
  const updateSettings = async (newSettings: any) => {
    setSettings(prevSettings => {
      const updated = {
        ...prevSettings,
        ...newSettings,
        general: { ...prevSettings.general, ...newSettings.general },
        email: { ...prevSettings.email, ...newSettings.email },
        woocommerce: { ...prevSettings.woocommerce, ...newSettings.woocommerce }
      };
      
      // Save to database (NEVER use localStorage for credentials in production)
      if (useDatabase) {
        // Ensure credentials are stored in database, not localStorage
        db.updateSettings(updated).catch(error => {
          console.error('Failed to save settings to database:', error);
          toast.error('Failed to save settings', { description: error.message });
        });
      } else {
        // Development fallback - but warn if credentials are present
        const hasCredentials = updated.woocommerce?.consumerKey || updated.email?.sesAccessKeyId || updated.email?.zohoPassword;
        if (hasCredentials) {
          console.warn('⚠️ SECURITY WARNING: Credentials stored in localStorage. This should only happen in development.');
        }
        try {
          localStorage.setItem('inventory_settings', JSON.stringify(updated));
        } catch (e) {
          console.error('Failed to save settings:', e);
        }
      }
      
      return updated;
    });
  };

  // Backend Status Check Function
  const checkBackendStatus = async (): Promise<boolean> => {
    try {
      setBackendStatus('checking');
      const proxyUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PROXY_URL) || 
        (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
          ? '/api/woocommerce-proxy'
          : 'http://localhost:3002/api/woocommerce-proxy');
      
      // In production, always use /api/health
      // In development, replace /api/woocommerce-proxy with /health
      const healthUrl = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1')
        ? '/api/health'
        : proxyUrl.replace('/api/woocommerce-proxy', '/health');
      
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
      
      if (!wooProducts || wooProducts.length === 0) {
        console.error('❌ No products received from WooCommerce!');
        throw new Error('No products received from WooCommerce. Check your store configuration.');
      }
      
      console.log(`📋 First 5 products:`, wooProducts.slice(0, 5).map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku || 'NO SKU',
        hasSku: !!p.sku
      })));

      // Update or add products from WooCommerce
      let syncedCount = 0;
      let updatedCount = 0;
      let newCount = 0;
      let skippedCount = 0;

      // Ensure we have at least one warehouse for inventory assignment
      let defaultWarehouseId = warehouses[0]?.id;
      if (warehouses.length === 0) {
        console.warn('⚠️ No warehouses found. Creating default warehouse for sync.');
        const defaultWarehouse = {
          id: 'default-warehouse',
          name: 'Default Warehouse',
          address: 'Main Location',
          city: 'Main City',
          state: 'CA',
          zip: '90210',
          country: 'USA'
        };
        setWarehouses([defaultWarehouse]);
        defaultWarehouseId = defaultWarehouse.id;
      }

      // Collect all products to add/update
      const productsToAdd: Omit<Product, 'id'>[] = [];
      const productsToUpdate: Array<{ id: string; updates: Partial<Product> }> = [];
      
      // Process all products - ensure we don't skip any
      wooProducts.forEach((wooProduct, index) => {
        console.log(`🔄 Processing product ${index + 1}/${wooProducts.length}: ${wooProduct.name} (SKU: ${wooProduct.sku || 'NO SKU'})`);
        
        // Generate SKU for products without one
        let productSku = wooProduct.sku;
        if (!productSku || productSku.trim() === '') {
          // Generate SKU from product ID and name
          const cleanName = wooProduct.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 10).toUpperCase();
          productSku = `WC-${wooProduct.id}-${cleanName}`;
          console.log(`🔧 Generated SKU for product without SKU: ${wooProduct.name} -> ${productSku}`);
        }

        const existingProduct = products.find(p => p.sku === productSku);
        
        if (existingProduct) {
          console.log(`🔄 Will update existing product: ${wooProduct.name}`);
          
          const regularPrice = parseFloat(wooProduct.regular_price || '0');
          const salePrice = parseFloat(wooProduct.sale_price || wooProduct.regular_price || '0');
          const stockQty = wooProduct.stock_quantity || 0;
          
          // Update warehouse inventory if stock tracking is enabled
          const warehouseUpdates: any = {};
          if (wooProduct.manage_stock && defaultWarehouseId) {
            warehouseUpdates[defaultWarehouseId] = stockQty;
          }
          
          productsToUpdate.push({
            id: existingProduct.id,
            updates: {
              name: wooProduct.name,
              salePrice: salePrice,
              buyPrice: regularPrice > 0 ? regularPrice * 0.6 : existingProduct.buyPrice, // Update buy price from regular price
              // Update inventory if stock is managed
              ...(wooProduct.manage_stock && Object.keys(warehouseUpdates).length > 0 && {
                warehouses: {
                  ...existingProduct.warehouses,
                  ...warehouseUpdates
                }
              }),
              trackInventory: wooProduct.manage_stock !== undefined ? wooProduct.manage_stock : existingProduct.trackInventory
            }
          });
          updatedCount++;
        } else {
          console.log(`➕ Will add new product: ${wooProduct.name}`);
          
          const warehouseInventory: any = {};
          const stockQty = wooProduct.stock_quantity || 0;
          
          // Assign inventory to warehouses
          if (defaultWarehouseId) {
            warehouseInventory[defaultWarehouseId] = stockQty;
          }
          // Also set other warehouses to 0
          warehouses.forEach(w => {
            if (w.id !== defaultWarehouseId) {
              warehouseInventory[w.id] = 0;
            }
          });

          const regularPrice = parseFloat(wooProduct.regular_price || '0');
          const salePrice = parseFloat(wooProduct.sale_price || wooProduct.regular_price || '0');

          productsToAdd.push({
            name: wooProduct.name,
            sku: productSku,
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
      
      // Batch update existing products
      console.log(`📝 Updating ${productsToUpdate.length} existing products...`);
      productsToUpdate.forEach(({ id, updates }) => {
        updateProduct(id, updates);
      });
      
      // Batch add new products all at once
      if (productsToAdd.length > 0) {
        console.log(`📦 Adding ${productsToAdd.length} new products in batch...`);
        
        // Filter out any duplicates before adding
        const existingSkus = new Set(products.map(p => p.sku));
        const uniqueProductsToAdd = productsToAdd.filter(p => {
          if (existingSkus.has(p.sku)) {
            console.warn(`⚠️ Skipping duplicate SKU: ${p.sku}`);
            return false;
          }
          existingSkus.add(p.sku); // Track as we go
          return true;
        });
        
        console.log(`📦 After filtering duplicates: ${uniqueProductsToAdd.length} products to add`);
        
        // Add all products at once using functional update
        setProducts(prevProducts => {
          const newProducts = uniqueProductsToAdd.map(product => ({
            productType: 'simple' as const,
            ...product,
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
          }));
          
          console.log(`✅ Batch adding ${newProducts.length} products. Previous count: ${prevProducts.length}, new count: ${prevProducts.length + newProducts.length}`);
          return [...prevProducts, ...newProducts];
        });
      }

      const now = new Date();
      setLastSyncTime(now);
      localStorage.setItem('lastWooCommerceSync', now.toISOString());

      console.log(`✅ Sync complete:`);
      console.log(`   - Total products from WooCommerce: ${wooProducts.length}`);
      console.log(`   - Successfully processed: ${syncedCount}`);
      console.log(`   - New products added: ${newCount}`);
      console.log(`   - Existing products updated: ${updatedCount}`);
      console.log(`   - Skipped: ${skippedCount}`);
      console.log(`   - Current products in app: ${products.length}`);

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
  // daysBack: number of days to go back (default: 60, use 365+ for full backfill)
  // customStartDate: optional custom start date for backfilling specific periods
  const syncSalesFromWooCommerce = async (daysBack: number = 60, customStartDate?: Date) => {
    if (isSyncing) {
      throw new Error('Sync already in progress. Please wait for the current sync to complete.');
    }

    setIsSyncing(true);

    try {
      const wooConfig = settings?.woocommerce;

      if (!wooConfig?.storeUrl || !wooConfig?.consumerKey || !wooConfig?.consumerSecret) {
        throw new Error('WooCommerce not configured. Please go to Settings → WooCommerce to add your store credentials.');
      }

      const { fetchAllWooCommerceOrders } = await import('../utils/woocommerce');

      // Calculate date range
      const endDate = new Date(); // Current date/time
      
      // Set start date to beginning of day (00:00:00) for proper range
      let startDate: Date;
      if (customStartDate) {
        startDate = new Date(customStartDate);
        startDate.setHours(0, 0, 0, 0); // Start at beginning of day
      } else {
        startDate = new Date();
        startDate.setDate(startDate.getDate() - daysBack);
        startDate.setHours(0, 0, 0, 0); // Start at beginning of day
      }

      const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      
      console.log(`🛒 Starting WooCommerce sales sync...`);
      console.log(`📅 Date range: ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()} (${daysDiff} days)`);
      
      if (daysDiff > 365) {
        console.log(`⚠️ Large date range detected (${daysDiff} days). This may take several minutes...`);
      }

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
      
      if (wooOrders.length === 0) {
        console.warn('⚠️ No orders found in the specified date range.');
        console.warn(`   Date range: ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()} (${daysDiff} days)`);
        console.warn('   Possible reasons:');
        console.warn('   1. No orders exist in WooCommerce for this period');
        console.warn('   2. Orders are outside the selected date range');
        console.warn('   3. Orders have statuses that are excluded (we include: completed, processing, on-hold, pending, cancelled, refunded, failed)');
        console.warn('   4. WooCommerce API pagination or filtering issue');
        console.warn('');
        console.warn('   💡 Try:');
        console.warn('   - Increase the date range (try full backfill button)');
        console.warn('   - Check WooCommerce admin for actual order dates');
        console.warn('   - Verify orders are not in draft or other excluded statuses');
      } else {
        // Show sample of orders being processed
        console.log(`📋 Sample orders:`, wooOrders.slice(0, 3).map(o => ({
          id: o.id,
          date: o.date_created,
          status: o.status,
          total: o.total,
          itemCount: o.line_items?.length || 0
        })));
      }

      // Convert orders to sales data
      // Filter out orders without line items
      const validOrders = wooOrders.filter(order => 
        order.line_items && order.line_items.length > 0
      );
      
      if (validOrders.length < wooOrders.length) {
        console.warn(`⚠️ Filtered out ${wooOrders.length - validOrders.length} orders without line items`);
      }
      
      const newSalesData: SalesData[] = validOrders.map(order => {
        const totalQuantity = order.line_items.reduce((sum, item) => sum + (item.quantity || 0), 0);
        return {
          date: order.date_created,
          orderId: order.id,
          units: totalQuantity,
          quantity: totalQuantity,
          total: parseFloat(order.total || '0'),
          items: order.line_items.map(item => ({
            productId: item.product_id,
            sku: item.sku || 'NO-SKU',
            name: item.name || 'Unknown Product',
            quantity: item.quantity || 0,
            total: parseFloat(item.total || '0')
          })),
          status: order.status // Add order status to track cancellations/refunds
        } as SalesData & { status: string };
      });

      // Merge with existing sales data (avoid duplicates and handle status updates)
      // Check database for existing orders if using database
      const existingOrderIds = new Set<number>();
      if (useDatabase) {
        try {
          // Fetch existing sales from database to check for duplicates
          const existingSalesFromDb = await db.fetchSales?.() || [];
          existingSalesFromDb.forEach((sale: any) => {
            // Extract order ID from reason or metadata if stored
            // For now, we'll rely on in-memory check but could enhance DB schema
          });
        } catch (error) {
          console.warn('Failed to check database for existing orders:', error);
        }
      }
      
      const existingSalesMap = new Map(salesData.map(s => [s.orderId, s]));
      const uniqueNewSales: SalesData[] = [];
      const updatedSales: SalesData[] = [];
      const processedOrderIds = new Set<number>(); // Track orders we're about to process
      
      newSalesData.forEach(newSale => {
        const existingSale = existingSalesMap.get(newSale.orderId);
        if (!existingSale) {
          // New order - check if already in this batch (prevent duplicates within same sync)
          if (!processedOrderIds.has(newSale.orderId)) {
            uniqueNewSales.push(newSale);
            processedOrderIds.add(newSale.orderId);
          }
        } else if (existingSale.status !== newSale.status) {
          // Order status changed (e.g., completed → cancelled)
          // Only process if status change is meaningful (inventory impact changes)
          const oldStatus = existingSale.status?.toLowerCase() || '';
          const newStatus = newSale.status?.toLowerCase() || '';
          const oldWasPositive = ['completed', 'processing', 'on-hold'].includes(oldStatus);
          const oldWasNegative = ['cancelled', 'refunded'].includes(oldStatus);
          const newIsPositive = ['completed', 'processing', 'on-hold'].includes(newStatus);
          const newIsNegative = ['cancelled', 'refunded'].includes(newStatus);
          
          // Only update if status changes between positive and negative (inventory impact changes)
          if ((oldWasPositive && newIsNegative) || (oldWasNegative && newIsPositive) || 
              (oldWasPositive !== newIsPositive)) {
            if (!processedOrderIds.has(newSale.orderId)) {
              updatedSales.push(newSale);
              processedOrderIds.add(newSale.orderId);
            }
          }
        }
      });
      
      // ✅ IMPORTANT: Process inventory adjustments for orders
      // Reduce inventory for completed/processing orders, restore for cancelled/refunded
      const inventoryUpdates: Array<{ 
        product: Product; 
        warehouseId: string; 
        qtyAdjustment: number; 
        orderId: number; 
        status: string;
        reason: string;
      }> = [];
      
      // Process new orders and status updates
      [...uniqueNewSales, ...updatedSales].forEach(sale => {
        const orderStatus = sale.status?.toLowerCase() || '';
        const isPositiveStatus = ['completed', 'processing', 'on-hold'].includes(orderStatus);
        const isNegativeStatus = ['cancelled', 'refunded'].includes(orderStatus);
        const shouldAdjust = isPositiveStatus || isNegativeStatus;
        
        if (!shouldAdjust) {
          return; // Skip pending/failed orders
        }
        
        sale.items.forEach(item => {
          // Find product by SKU (case-insensitive matching)
          const product = products.find(p => 
            p.sku?.toLowerCase() === item.sku?.toLowerCase() && p.trackInventory
          );
          if (!product) {
            console.warn(`⚠️ Product not found for SKU: ${item.sku} from order ${sale.orderId}`);
            return;
          }
          
          // Find warehouse (try to extract from order metadata, fallback to first warehouse)
          let warehouseId = warehouses[0]?.id;
          
          // Try to extract warehouse from order metadata if available
          // Note: WooCommerce orders may have custom fields with warehouse info
          // This would require order metadata to be passed through, but for now use default
          
          if (!warehouseId) {
            console.warn(`⚠️ No warehouse found. Skipping inventory update for SKU: ${item.sku}`);
            return;
          }
          
          const qty = item.quantity || 0;
          if (qty > 0) {
            // Positive status = reduce inventory (sale), negative status = restore inventory (cancellation/refund)
            const qtyAdjustment = isPositiveStatus ? -qty : qty;
            const reason = isPositiveStatus 
              ? `WooCommerce Order #${sale.orderId} - Sale`
              : `WooCommerce Order #${sale.orderId} - ${orderStatus === 'cancelled' ? 'Cancellation' : 'Refund'}`;
            
            inventoryUpdates.push({ 
              product, 
              warehouseId, 
              qtyAdjustment, 
              orderId: sale.orderId,
              status: orderStatus,
              reason
            });
          }
        });
      });
      
      // Apply inventory adjustments (handles both reductions and restorations)
      if (inventoryUpdates.length > 0) {
        console.log(`📦 Processing inventory adjustments for ${inventoryUpdates.length} order items...`);
        
        // Track processed orders to prevent duplicate processing
        const processedOrderItems = new Set<string>();
        const adjustmentLogs: InventoryAdjustment[] = [];
        const productUpdates: Map<string, { warehouses: Record<string, number> }> = new Map();
        
        // First pass: Calculate all updates (use current products state)
        inventoryUpdates.forEach(({ product, warehouseId, qtyAdjustment, orderId, reason }) => {
          // Create unique key for this order item to prevent duplicate processing
          const orderItemKey = `${orderId}-${product.id}-${warehouseId}`;
          if (processedOrderItems.has(orderItemKey)) {
            console.warn(`⚠️ Skipping duplicate order item: ${orderItemKey}`);
            return;
          }
          processedOrderItems.add(orderItemKey);
          
          // Handle linked products - adjust master product
          // Note: Using current products state here is OK since we batch all updates
          let targetProduct = product;
          if (product.productType === 'linked' && product.linkedToSku) {
            const masterProduct = products.find(p => p.sku === product.linkedToSku);
            if (masterProduct) {
              targetProduct = masterProduct;
            }
          }
          
          // Handle bundle products - adjust all components
          if (targetProduct.productType === 'bundle' && targetProduct.bundleComponents) {
            targetProduct.bundleComponents.forEach(component => {
              const componentProduct = products.find(p => p.sku === component.sku);
              if (componentProduct) {
                const componentCurrentQty = componentProduct.warehouses[warehouseId] || 0;
                const componentAdjustment = qtyAdjustment * component.quantity;
                const componentNewQty = Math.max(0, componentCurrentQty + componentAdjustment);
                
                // Store update
                const existingUpdate = productUpdates.get(componentProduct.id);
                productUpdates.set(componentProduct.id, {
                  warehouses: {
                    ...(existingUpdate?.warehouses || componentProduct.warehouses),
                    [warehouseId]: componentNewQty
                  }
                });
                
                const warehouse = warehouses.find(w => w.id === warehouseId);
                adjustmentLogs.push({
                  id: `${Date.now()}-${orderId}-${component.sku}`,
                  productId: componentProduct.id,
                  productName: `${componentProduct.name} (via bundle ${targetProduct.sku})`,
                  sku: componentProduct.sku,
                  warehouseId,
                  warehouseName: warehouse?.name || 'Unknown',
                  oldQty: componentCurrentQty,
                  newQty: componentNewQty,
                  adjustment: componentAdjustment,
                  reason: `${reason} (Bundle: ${component.quantity}x per bundle)`,
                  date: new Date().toISOString(),
                  user: 'WooCommerce Sync'
                });
                
                console.log(`   ✅ ${componentProduct.name} (${componentProduct.sku}): ${componentCurrentQty} → ${componentNewQty} (${componentAdjustment > 0 ? '+' : ''}${componentAdjustment})`);
              }
            });
          } else {
            // Simple or linked product - update normally
            const targetCurrentQty = targetProduct.warehouses[warehouseId] || 0;
            const targetNewQty = Math.max(0, targetCurrentQty + qtyAdjustment);
            
            // Store update
            const existingUpdate = productUpdates.get(targetProduct.id);
            productUpdates.set(targetProduct.id, {
              warehouses: {
                ...(existingUpdate?.warehouses || targetProduct.warehouses),
                [warehouseId]: targetNewQty
              }
            });
            
            // Log inventory adjustment
            const warehouse = warehouses.find(w => w.id === warehouseId);
            adjustmentLogs.push({
              id: `${Date.now()}-${orderId}-${targetProduct.sku}`,
              productId: targetProduct.id,
              productName: targetProduct.name,
              sku: targetProduct.sku,
              warehouseId,
              warehouseName: warehouse?.name || 'Unknown',
              oldQty: targetCurrentQty,
              newQty: targetNewQty,
              adjustment: qtyAdjustment,
              reason,
              date: new Date().toISOString(),
              user: 'WooCommerce Sync'
            });
            
            console.log(`   ✅ ${targetProduct.name} (${targetProduct.sku}): ${targetCurrentQty} → ${targetNewQty} (${qtyAdjustment > 0 ? '+' : ''}${qtyAdjustment})`);
          }
        });
        
        // Second pass: Apply all updates in a single state update (prevents race conditions)
        if (productUpdates.size > 0) {
          setProducts(prevProducts => {
            const updated = prevProducts.map(p => {
              const update = productUpdates.get(p.id);
              if (update) {
                return { ...p, warehouses: update.warehouses };
              }
              return p;
            });
            return updated;
          });
          
          // Persist all product updates to database
          if (useDatabase) {
            productUpdates.forEach((update, productId) => {
              db.updateProduct(productId, { warehouses: update.warehouses })
                .catch(err => console.error(`Failed to persist product ${productId} update:`, err));
            });
          }
        }
        
        // Add all adjustment logs
        if (adjustmentLogs.length > 0) {
          setInventoryAdjustments(prev => [...adjustmentLogs, ...prev]);
          
          // Persist adjustment logs to database
          if (useDatabase) {
            adjustmentLogs.forEach(log => {
              db.createAdjustment(log).catch(err => {
                console.error('Failed to save adjustment to database:', err);
              });
            });
          }
        }
      }
      
      // Update existing sales with status changes, then merge with new sales
      const updatedSalesData = salesData.map(existingSale => {
        const updatedSale = updatedSales.find(s => s.orderId === existingSale.orderId);
        return updatedSale || existingSale;
      });
      
      const mergedSales = [...updatedSalesData, ...uniqueNewSales];
      
      // Sort by date (oldest first)
      mergedSales.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      setSalesData(mergedSales);
      
      // Persist sales data to database
      if (useDatabase) {
        try {
          // Save each new sale to database
          const { createSales } = await import('../utils/database');
          for (const sale of uniqueNewSales) {
            for (const item of sale.items) {
              try {
                await createSales({
                  sku: item.sku,
                  productName: item.name,
                  quantity: item.quantity,
                  amount: item.total,
                  date: sale.date
                });
              } catch (error) {
                console.error('Failed to save sales data to database:', error);
              }
            }
          }
        } catch (error) {
          console.error('Failed to persist sales data:', error);
        }
      } else {
        localStorage.setItem('woocommerce_sales', JSON.stringify(mergedSales));
      }

      const now = new Date();
      setLastSalesSyncTime(now);
      if (!useDatabase) {
        localStorage.setItem('lastWooCommerceSalesSync', now.toISOString());
      }

      // Aggregate unique SKUs from all sales data for logging
      const allSkus = new Set<string>();
      mergedSales.forEach(sale => {
        sale.items.forEach(item => {
          if (item.sku && item.sku !== 'NO-SKU') {
            allSkus.add(item.sku);
          }
        });
      });

      console.log(`\n✅ WooCommerce sales sync complete:`);
      console.log(`   - Total orders fetched from WooCommerce: ${wooOrders.length}`);
      console.log(`   - Valid orders with line items: ${validOrders.length}`);
      console.log(`   - New orders added to app: ${uniqueNewSales.length}`);
      console.log(`   - Orders with status updates: ${updatedSales.length}`);
      console.log(`   - Duplicate orders skipped: ${validOrders.length - uniqueNewSales.length - updatedSales.length}`);
      console.log(`   - Inventory items updated: ${inventoryUpdates.length}`);
      console.log(`   - Total sales records in app now: ${mergedSales.length}`);
      console.log(`   - Unique SKUs in sales data: ${allSkus.size}`);
      if (allSkus.size > 0 && allSkus.size <= 10) {
        console.log(`   - Sample SKUs: ${Array.from(allSkus).slice(0, 5).join(', ')}`);
      }
      
      if (wooOrders.length === 0) {
        console.log(`\n⚠️ No orders were found. Sync completed but no data was imported.`);
        console.log(`   Check the warnings above for troubleshooting steps.`);
      } else if (daysDiff > 365 && uniqueNewSales.length > 0) {
        console.log(`\n📊 Backfill complete! Added ${uniqueNewSales.length} historical orders from the past ${daysDiff} days.`);
      } else if (uniqueNewSales.length === 0 && wooOrders.length > 0) {
        console.log(`\nℹ️ All ${wooOrders.length} orders were already imported. No new data added.`);
      }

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

  // Helper function to calculate total sales by SKU from sales data
  const getSalesBySku = (sku: string): { quantity: number; revenue: number } => {
    let quantity = 0;
    let revenue = 0;

    salesData.forEach(sale => {
      sale.items.forEach(item => {
        // Match by SKU (case-insensitive for better matching)
        if (item.sku && item.sku.toLowerCase() === sku.toLowerCase()) {
          quantity += item.quantity || 0;
          revenue += item.total || 0;
        }
      });
    });

    return { quantity, revenue };
  };

  // Helper function to get sales stats for a product (handles linked products)
  const getProductSales = (product: Product): { quantity: number; revenue: number } => {
    // For linked products, aggregate sales from both the linked SKU and master SKU
    if (product.productType === 'linked' && product.linkedToSku) {
      const masterSales = getSalesBySku(product.linkedToSku);
      const linkedSales = getSalesBySku(product.sku);
      return {
        quantity: masterSales.quantity + linkedSales.quantity,
        revenue: masterSales.revenue + linkedSales.revenue
      };
    }
    
    // For other products, just get sales for this SKU
    return getSalesBySku(product.sku);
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
    
    // Sales helpers
    getSalesBySku,
    getProductSales,
    
    // Backend Status
    backendStatus,
    checkBackendStatus
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};
