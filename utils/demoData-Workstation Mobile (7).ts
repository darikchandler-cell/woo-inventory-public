import type { Product, PurchaseOrder, Vendor, Warehouse, User, InventoryAdjustment, SalesData } from '../components/DataContext';

export const demoWarehouses: Warehouse[] = [
  {
    id: '1',
    name: 'Main Warehouse',
    address: '1250 Industrial Parkway',
    city: 'Los Angeles',
    state: 'CA',
    zip: '90021',
    country: 'USA'
  },
  {
    id: '2',
    name: 'East Coast Distribution',
    address: '540 Commerce Drive',
    city: 'New York',
    state: 'NY',
    zip: '10013',
    country: 'USA'
  },
  {
    id: '3',
    name: 'Midwest Fulfillment',
    address: '890 Logistics Boulevard',
    city: 'Chicago',
    state: 'IL',
    zip: '60601',
    country: 'USA'
  }
];

export const demoVendors: Vendor[] = [
  {
    id: '1',
    name: 'TechPro Supplies',
    email: 'orders@techprosupplies.com',
    phone: '+1 (555) 234-5678',
    address: '456 Vendor Lane',
    city: 'San Francisco',
    state: 'CA',
    zip: '94102',
    country: 'USA',
    leadTime: '7-10 days',
    paymentTerms: 'Net 30',
    totalSpent: 48750.00,
    activePOs: 2
  },
  {
    id: '2',
    name: 'Global Electronics Inc',
    email: 'sales@globalelectronics.com',
    phone: '+1 (555) 876-5432',
    address: '789 Supply Street',
    city: 'Seattle',
    state: 'WA',
    zip: '98101',
    country: 'USA',
    leadTime: '14-21 days',
    paymentTerms: 'Net 45',
    totalSpent: 72400.00,
    activePOs: 1
  },
  {
    id: '3',
    name: 'Widget Wholesale Co',
    email: 'info@widgetwholesale.com',
    phone: '+1 (555) 345-6789',
    address: '321 Business Park',
    city: 'Austin',
    state: 'TX',
    zip: '78701',
    country: 'USA',
    leadTime: '3-5 days',
    paymentTerms: 'Net 15',
    totalSpent: 35200.00,
    activePOs: 0
  },
  {
    id: '4',
    name: 'Pacific Components',
    email: 'orders@pacificcomponents.com',
    phone: '+1 (555) 987-6543',
    address: '654 Port Avenue',
    city: 'Portland',
    state: 'OR',
    zip: '97201',
    country: 'USA',
    leadTime: '10-14 days',
    paymentTerms: 'Net 30',
    totalSpent: 21800.00,
    activePOs: 1
  }
];

export const demoProducts: Product[] = [
  // Simple Products
  {
    id: '1',
    name: 'Premium Widget Pro',
    sku: 'WIDGET-PRO',
    vendor: 'TechPro Supplies',
    buyPrice: 45.00,
    salePrice: 89.99,
    reorderLevel: 50,
    lowStockThreshold: 75,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 120,
      '2': 85,
      '3': 60
    }
  },
  {
    id: '2',
    name: 'Electronic Extension EX1004',
    sku: 'EX1004',
    vendor: 'Global Electronics Inc',
    buyPrice: 25.00,
    salePrice: 49.99,
    reorderLevel: 100,
    lowStockThreshold: 150,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 200,
      '2': 150,
      '3': 180
    }
  },
  {
    id: '3',
    name: 'SmartHub Controller',
    sku: 'SMARTHUB-X1',
    vendor: 'Global Electronics Inc',
    buyPrice: 78.00,
    salePrice: 149.99,
    reorderLevel: 30,
    lowStockThreshold: 45,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 45,
      '2': 38,
      '3': 52
    }
  },
  {
    id: '4',
    name: 'UltraFast Adapter',
    sku: 'ADAPT-UF200',
    vendor: 'TechPro Supplies',
    buyPrice: 18.50,
    salePrice: 34.99,
    reorderLevel: 150,
    lowStockThreshold: 200,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 180,
      '2': 220,
      '3': 195
    }
  },
  {
    id: '5',
    name: 'PowerCore Battery Pack',
    sku: 'PWRCORE-5000',
    vendor: 'Pacific Components',
    buyPrice: 32.00,
    salePrice: 64.99,
    reorderLevel: 60,
    lowStockThreshold: 90,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 75,
      '2': 68,
      '3': 82
    }
  },
  {
    id: '6',
    name: 'Mini Widget Lite',
    sku: 'WIDGET-LITE',
    vendor: 'Widget Wholesale Co',
    buyPrice: 22.00,
    salePrice: 39.99,
    reorderLevel: 80,
    lowStockThreshold: 120,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 95,
      '2': 110,
      '3': 88
    }
  },
  {
    id: '7',
    name: 'Connector Cable Pro',
    sku: 'CABLE-PRO-6FT',
    vendor: 'Pacific Components',
    buyPrice: 8.50,
    salePrice: 19.99,
    reorderLevel: 200,
    lowStockThreshold: 250,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 340,
      '2': 280,
      '3': 310
    }
  },
  {
    id: '8',
    name: 'LED Display Module',
    sku: 'LED-DSP-X5',
    vendor: 'Global Electronics Inc',
    buyPrice: 55.00,
    salePrice: 99.99,
    reorderLevel: 40,
    lowStockThreshold: 60,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 28,
      '2': 35,
      '3': 42
    }
  },
  // Linked Product
  {
    id: '9',
    name: 'Premium Widget Pro (Detailed)',
    sku: 'WIDGET-PRO-BLI',
    vendor: 'TechPro Supplies',
    buyPrice: 45.00,
    salePrice: 89.99,
    reorderLevel: 50,
    lowStockThreshold: 75,
    trackInventory: true,
    productType: 'linked',
    linkedToSku: 'WIDGET-PRO',
    warehouses: {
      '1': 0,
      '2': 0,
      '3': 0
    }
  },
  // Bundle Product
  {
    id: '10',
    name: 'Widget Complete Bundle',
    sku: 'WIDGET-PRO-BUNDLE',
    vendor: 'TechPro Supplies',
    buyPrice: 70.00,
    salePrice: 129.99,
    reorderLevel: 20,
    lowStockThreshold: 30,
    trackInventory: true,
    productType: 'bundle',
    bundleComponents: [
      { sku: 'WIDGET-PRO', quantity: 1 },
      { sku: 'EX1004', quantity: 1 }
    ],
    warehouses: {
      '1': 0,
      '2': 0,
      '3': 0
    }
  },
  {
    id: '11',
    name: 'Starter Kit Deluxe',
    sku: 'STARTER-KIT-DLX',
    vendor: 'TechPro Supplies',
    buyPrice: 95.00,
    salePrice: 179.99,
    reorderLevel: 15,
    lowStockThreshold: 25,
    trackInventory: true,
    productType: 'bundle',
    bundleComponents: [
      { sku: 'SMARTHUB-X1', quantity: 1 },
      { sku: 'ADAPT-UF200', quantity: 2 },
      { sku: 'CABLE-PRO-6FT', quantity: 2 }
    ],
    warehouses: {
      '1': 0,
      '2': 0,
      '3': 0
    }
  },
  // Low stock items
  {
    id: '12',
    name: 'Wireless Sensor Module',
    sku: 'SENSOR-WL01',
    vendor: 'Global Electronics Inc',
    buyPrice: 42.00,
    salePrice: 79.99,
    reorderLevel: 50,
    lowStockThreshold: 75,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 15,
      '2': 22,
      '3': 18
    }
  },
  {
    id: '13',
    name: 'Premium Case Aluminum',
    sku: 'CASE-ALU-PRO',
    vendor: 'Widget Wholesale Co',
    buyPrice: 28.00,
    salePrice: 54.99,
    reorderLevel: 40,
    lowStockThreshold: 60,
    trackInventory: true,
    productType: 'simple',
    warehouses: {
      '1': 25,
      '2': 18,
      '3': 30
    }
  }
];

export const demoPurchaseOrders: PurchaseOrder[] = [
  {
    id: '1',
    poNumber: '22-00201',
    vendor: 'TechPro Supplies',
    date: '2025-01-15',
    items: [
      {
        id: '1',
        productId: '1',
        item: 'Premium Widget Pro',
        sku: 'WIDGET-PRO',
        qty: 100,
        rate: 45.00,
        tax: 0
      },
      {
        id: '2',
        productId: '4',
        item: 'UltraFast Adapter',
        sku: 'ADAPT-UF200',
        qty: 200,
        rate: 18.50,
        tax: 0
      }
    ],
    paymentTerms: 'Net 30',
    warehouse: '1',
    status: 'Delivered',
    paid: true,
    subtotal: 8200.00,
    tax: 0,
    total: 8200.00,
    notes: 'Regular monthly restock',
    createdBy: 'Admin User',
    createdAt: '2025-01-15T10:30:00.000Z',
    receivedBy: 'Sarah Johnson',
    receivedAt: '2025-01-22T14:45:00.000Z'
  },
  {
    id: '2',
    poNumber: '22-00202',
    vendor: 'Global Electronics Inc',
    date: '2025-01-18',
    items: [
      {
        id: '1',
        productId: '2',
        item: 'Electronic Extension EX1004',
        sku: 'EX1004',
        qty: 300,
        rate: 25.00,
        tax: 0
      },
      {
        id: '2',
        productId: '3',
        item: 'SmartHub Controller',
        sku: 'SMARTHUB-X1',
        qty: 50,
        rate: 78.00,
        tax: 0
      }
    ],
    paymentTerms: 'Net 45',
    warehouse: '2',
    status: 'Confirmed',
    paid: false,
    subtotal: 11400.00,
    tax: 0,
    total: 11400.00,
    notes: 'Urgent - low stock alert triggered',
    createdBy: 'Admin User',
    createdAt: '2025-01-18T09:15:00.000Z',
    updatedBy: 'Sarah Johnson',
    updatedAt: '2025-01-19T11:30:00.000Z'
  },
  {
    id: '3',
    poNumber: '22-00203',
    vendor: 'Pacific Components',
    date: '2025-01-20',
    items: [
      {
        id: '1',
        productId: '5',
        item: 'PowerCore Battery Pack',
        sku: 'PWRCORE-5000',
        qty: 120,
        rate: 32.00,
        tax: 0
      },
      {
        id: '2',
        productId: '7',
        item: 'Connector Cable Pro',
        sku: 'CABLE-PRO-6FT',
        qty: 400,
        rate: 8.50,
        tax: 0
      }
    ],
    paymentTerms: 'Net 30',
    warehouse: '3',
    status: 'Pending',
    paid: false,
    subtotal: 7240.00,
    tax: 0,
    total: 7240.00,
    notes: 'Expected delivery next week',
    createdBy: 'Sarah Johnson',
    createdAt: '2025-01-20T13:20:00.000Z'
  },
  {
    id: '4',
    poNumber: '22-00204',
    vendor: 'Widget Wholesale Co',
    date: '2025-01-12',
    items: [
      {
        id: '1',
        productId: '6',
        item: 'Mini Widget Lite',
        sku: 'WIDGET-LITE',
        qty: 150,
        rate: 22.00,
        tax: 0
      }
    ],
    paymentTerms: 'Net 15',
    warehouse: '1',
    status: 'Delivered',
    paid: true,
    subtotal: 3300.00,
    tax: 0,
    total: 3300.00,
    notes: 'Fast delivery as promised',
    createdBy: 'Admin User',
    createdAt: '2025-01-12T08:00:00.000Z',
    receivedBy: 'Mike Chen',
    receivedAt: '2025-01-15T10:15:00.000Z'
  },
  {
    id: '5',
    poNumber: '22-00205',
    vendor: 'Global Electronics Inc',
    date: '2025-01-10',
    items: [
      {
        id: '1',
        productId: '8',
        item: 'LED Display Module',
        sku: 'LED-DSP-X5',
        qty: 60,
        rate: 55.00,
        tax: 0
      },
      {
        id: '2',
        productId: '12',
        item: 'Wireless Sensor Module',
        sku: 'SENSOR-WL01',
        qty: 80,
        rate: 42.00,
        tax: 0
      }
    ],
    paymentTerms: 'Net 45',
    warehouse: '2',
    status: 'Delivered',
    paid: true,
    subtotal: 6660.00,
    tax: 0,
    total: 6660.00,
    createdBy: 'Mike Chen',
    createdAt: '2025-01-10T15:45:00.000Z',
    receivedBy: 'Admin User',
    receivedAt: '2025-01-18T09:30:00.000Z'
  }
];

export const demoUsers: User[] = [
  {
    id: '1',
    name: 'Admin User',
    email: 'admin@wooinventory.com',
    role: 'Administrator',
    status: 'active'
  },
  {
    id: '2',
    name: 'Sarah Johnson',
    email: 'sarah.johnson@wooinventory.com',
    role: 'Manager',
    status: 'active'
  },
  {
    id: '3',
    name: 'Mike Chen',
    email: 'mike.chen@wooinventory.com',
    role: 'Warehouse Staff',
    status: 'active'
  },
  {
    id: '4',
    name: 'Emily Rodriguez',
    email: 'emily.rodriguez@wooinventory.com',
    role: 'Viewer',
    status: 'pending'
  }
];

export const demoInventoryAdjustments: InventoryAdjustment[] = [
  {
    id: '1',
    productId: '1',
    productName: 'Premium Widget Pro',
    sku: 'WIDGET-PRO',
    warehouseId: '1',
    warehouseName: 'Main Warehouse',
    oldQty: 80,
    newQty: 120,
    adjustment: 40,
    reason: 'Stock received from PO-22-00201',
    date: '2025-01-22T14:45:00.000Z',
    user: 'Sarah Johnson'
  },
  {
    id: '2',
    productId: '2',
    productName: 'Electronic Extension EX1004',
    sku: 'EX1004',
    warehouseId: '1',
    warehouseName: 'Main Warehouse',
    oldQty: 220,
    newQty: 200,
    adjustment: -20,
    reason: 'Sold',
    date: '2025-01-21T10:30:00.000Z',
    user: 'Mike Chen'
  },
  {
    id: '3',
    productId: '12',
    productName: 'Wireless Sensor Module',
    sku: 'SENSOR-WL01',
    warehouseId: '1',
    warehouseName: 'Main Warehouse',
    oldQty: 45,
    newQty: 15,
    adjustment: -30,
    reason: 'Sold',
    date: '2025-01-20T16:20:00.000Z',
    user: 'Sarah Johnson'
  },
  {
    id: '4',
    productId: '6',
    productName: 'Mini Widget Lite',
    sku: 'WIDGET-LITE',
    warehouseId: '1',
    warehouseName: 'Main Warehouse',
    oldQty: 70,
    newQty: 95,
    adjustment: 25,
    reason: 'Stock received',
    date: '2025-01-15T10:15:00.000Z',
    user: 'Mike Chen'
  },
  {
    id: '5',
    productId: '7',
    productName: 'Connector Cable Pro',
    sku: 'CABLE-PRO-6FT',
    warehouseId: '2',
    warehouseName: 'East Coast Distribution',
    oldQty: 310,
    newQty: 280,
    adjustment: -30,
    reason: 'Sold',
    date: '2025-01-19T09:45:00.000Z',
    user: 'Admin User'
  },
  {
    id: '6',
    productId: '3',
    productName: 'SmartHub Controller',
    sku: 'SMARTHUB-X1',
    warehouseId: '3',
    warehouseName: 'Midwest Fulfillment',
    oldQty: 65,
    newQty: 52,
    adjustment: -13,
    reason: 'Sold',
    date: '2025-01-18T14:00:00.000Z',
    user: 'Mike Chen'
  },
  {
    id: '7',
    productId: '5',
    productName: 'PowerCore Battery Pack',
    sku: 'PWRCORE-5000',
    warehouseId: '2',
    warehouseName: 'East Coast Distribution',
    oldQty: 55,
    newQty: 68,
    adjustment: 13,
    reason: 'Stock received',
    date: '2025-01-17T11:30:00.000Z',
    user: 'Sarah Johnson'
  },
  {
    id: '8',
    productId: '8',
    productName: 'LED Display Module',
    sku: 'LED-DSP-X5',
    warehouseId: '1',
    warehouseName: 'Main Warehouse',
    oldQty: 35,
    newQty: 28,
    adjustment: -7,
    reason: 'Sold',
    date: '2025-01-16T15:20:00.000Z',
    user: 'Admin User'
  }
];

export const demoSalesData: SalesData[] = [
  {
    date: '2025-01-21',
    orderId: 1001,
    units: 23,
    quantity: 23,
    total: 1247.85,
    items: [
      { productId: 1, sku: 'WIDGET-PRO', name: 'Premium Widget Pro', quantity: 5, total: 449.95 },
      { productId: 2, sku: 'EX1004', name: 'Electronic Extension EX1004', quantity: 8, total: 399.92 },
      { productId: 7, sku: 'CABLE-PRO-6FT', name: 'Connector Cable Pro', quantity: 10, total: 199.90 }
    ]
  },
  {
    date: '2025-01-20',
    orderId: 1002,
    units: 15,
    quantity: 15,
    total: 1879.85,
    items: [
      { productId: 3, sku: 'SMARTHUB-X1', name: 'SmartHub Controller', quantity: 8, total: 1199.92 },
      { productId: 12, sku: 'SENSOR-WL01', name: 'Wireless Sensor Module', quantity: 7, total: 559.93 }
    ]
  },
  {
    date: '2025-01-19',
    orderId: 1003,
    units: 42,
    quantity: 42,
    total: 1584.68,
    items: [
      { productId: 4, sku: 'ADAPT-UF200', name: 'UltraFast Adapter', quantity: 12, total: 419.88 },
      { productId: 6, sku: 'WIDGET-LITE', name: 'Mini Widget Lite', quantity: 15, total: 599.85 },
      { productId: 7, sku: 'CABLE-PRO-6FT', name: 'Connector Cable Pro', quantity: 15, total: 299.85 }
    ]
  },
  {
    date: '2025-01-18',
    orderId: 1004,
    units: 8,
    quantity: 8,
    total: 969.91,
    items: [
      { productId: 3, sku: 'SMARTHUB-X1', name: 'SmartHub Controller', quantity: 5, total: 749.95 },
      { productId: 8, sku: 'LED-DSP-X5', name: 'LED Display Module', quantity: 3, total: 299.97 }
    ]
  },
  {
    date: '2025-01-17',
    orderId: 1005,
    units: 28,
    quantity: 28,
    total: 1329.72,
    items: [
      { productId: 5, sku: 'PWRCORE-5000', name: 'PowerCore Battery Pack', quantity: 13, total: 844.87 },
      { productId: 1, sku: 'WIDGET-PRO', name: 'Premium Widget Pro', quantity: 3, total: 269.97 }
    ]
  },
  {
    date: '2025-01-16',
    orderId: 1006,
    units: 19,
    quantity: 19,
    total: 1109.82,
    items: [
      { productId: 8, sku: 'LED-DSP-X5', name: 'LED Display Module', quantity: 7, total: 699.93 },
      { productId: 4, sku: 'ADAPT-UF200', name: 'UltraFast Adapter', quantity: 12, total: 419.88 }
    ]
  },
  {
    date: '2025-01-15',
    orderId: 1007,
    units: 35,
    quantity: 35,
    total: 1647.65,
    items: [
      { productId: 1, sku: 'WIDGET-PRO', name: 'Premium Widget Pro', quantity: 10, total: 899.90 },
      { productId: 2, sku: 'EX1004', name: 'Electronic Extension EX1004', quantity: 15, total: 749.85 }
    ]
  }
];
