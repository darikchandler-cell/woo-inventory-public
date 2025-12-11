/**
 * Notification Utility
 * 
 * Generates real notifications from application data including:
 * - Low stock alerts from products
 * - PO status changes from purchase orders
 * - Recent inventory adjustments
 */

import { Product, PurchaseOrder, InventoryAdjustment, Vendor } from '../components/DataContext';
import { formatDistanceToNow } from 'date-fns';

export interface Notification {
  id: string;
  type: 'warning' | 'success' | 'info' | 'error';
  title: string;
  message: string;
  time: string;
  timestamp: Date;
  read: boolean;
  category: 'stock' | 'po' | 'vendor' | 'system';
  link?: string; // Optional link to related page/item
}

interface NotificationGeneratorParams {
  products: Product[];
  purchaseOrders: PurchaseOrder[];
  inventoryAdjustments: InventoryAdjustment[];
  vendors: Vendor[];
  warehouses: { id: string; name: string }[];
  getProductInventory: (product: Product) => number | { [warehouseId: string]: number };
}

/**
 * Generate notifications from real application data
 */
export function generateNotifications({
  products,
  purchaseOrders,
  inventoryAdjustments,
  vendors,
  warehouses,
  getProductInventory
}: NotificationGeneratorParams): Notification[] {
  const notifications: Notification[] = [];
  const now = new Date();

  // 1. LOW STOCK ALERTS
  const lowStockProducts = products.filter(product => {
    if (!product.trackInventory) return false;
    
    const inventory = getProductInventory(product);
    const totalStock = typeof inventory === 'number' 
      ? inventory 
      : Object.values(inventory).reduce((sum, qty) => sum + qty, 0);
    
    return totalStock <= product.reorderLevel;
  });

  if (lowStockProducts.length > 0) {
    // Group by severity
    const criticalStock = lowStockProducts.filter(p => {
      const inventory = getProductInventory(p);
      const totalStock = typeof inventory === 'number' 
        ? inventory 
        : Object.values(inventory).reduce((sum, qty) => sum + qty, 0);
      return totalStock === 0;
    });

    const lowStock = lowStockProducts.filter(p => {
      const inventory = getProductInventory(p);
      const totalStock = typeof inventory === 'number' 
        ? inventory 
        : Object.values(inventory).reduce((sum, qty) => sum + qty, 0);
      return totalStock > 0 && totalStock <= p.lowStockThreshold;
    });

    const belowReorder = lowStockProducts.filter(p => {
      const inventory = getProductInventory(p);
      const totalStock = typeof inventory === 'number' 
        ? inventory 
        : Object.values(inventory).reduce((sum, qty) => sum + qty, 0);
      return totalStock > p.lowStockThreshold && totalStock <= p.reorderLevel;
    });

    // Critical stock (out of stock)
    if (criticalStock.length > 0) {
      notifications.push({
        id: `stock-critical-${now.getTime()}`,
        type: 'error',
        title: 'Out of Stock Alert',
        message: criticalStock.length === 1
          ? `${criticalStock[0].name} is out of stock`
          : `${criticalStock.length} products are out of stock: ${criticalStock.slice(0, 3).map(p => p.name).join(', ')}${criticalStock.length > 3 ? '...' : ''}`,
        time: 'Now',
        timestamp: now,
        read: false,
        category: 'stock',
        link: 'products'
      });
    }

    // Low stock warning
    if (lowStock.length > 0) {
      notifications.push({
        id: `stock-low-${now.getTime()}`,
        type: 'warning',
        title: 'Low Stock Warning',
        message: lowStock.length === 1
          ? `${lowStock[0].name} is running low (${getStockCount(lowStock[0], getProductInventory)} left)`
          : `${lowStock.length} products running low`,
        time: 'Now',
        timestamp: now,
        read: false,
        category: 'stock',
        link: 'products'
      });
    }

    // Below reorder level
    if (belowReorder.length > 0) {
      notifications.push({
        id: `stock-reorder-${now.getTime()}`,
        type: 'warning',
        title: 'Reorder Level Alert',
        message: `${belowReorder.length} product${belowReorder.length !== 1 ? 's' : ''} below reorder level`,
        time: 'Now',
        timestamp: now,
        read: false,
        category: 'stock',
        link: 'products'
      });
    }
  }

  // 2. RECENT PURCHASE ORDER EVENTS
  const recentPOs = purchaseOrders
    .filter(po => po.createdAt || po.receivedAt || po.updatedAt)
    .sort((a, b) => {
      const aDate = new Date(a.receivedAt || a.updatedAt || a.createdAt || 0);
      const bDate = new Date(b.receivedAt || b.updatedAt || b.createdAt || 0);
      return bDate.getTime() - aDate.getTime();
    })
    .slice(0, 10); // Get last 10 POs

  recentPOs.forEach(po => {
    const poDate = new Date(po.receivedAt || po.updatedAt || po.createdAt || now);
    const timeAgo = formatTimeAgo(poDate);

    // Received POs
    if (po.status === 'Delivered' && po.receivedAt) {
      notifications.push({
        id: `po-received-${po.id}`,
        type: 'success',
        title: 'PO Received',
        message: `${po.poNumber} marked as received${po.receivedBy ? ` by ${po.receivedBy}` : ''}`,
        time: timeAgo,
        timestamp: new Date(po.receivedAt),
        read: true,
        category: 'po',
        link: 'purchase-orders'
      });
    }

    // Newly created POs (within last 7 days)
    if (po.createdAt) {
      const createdDate = new Date(po.createdAt);
      const daysSinceCreated = (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
      
      if (daysSinceCreated <= 7 && po.status !== 'Delivered') {
        notifications.push({
          id: `po-created-${po.id}`,
          type: 'info',
          title: 'New PO Created',
          message: `${po.poNumber} created for ${po.vendor}`,
          time: formatTimeAgo(createdDate),
          timestamp: createdDate,
          read: daysSinceCreated > 1,
          category: 'po',
          link: 'purchase-orders'
        });
      }
    }

    // Pending POs older than 3 days
    if (po.status === 'Pending' && po.createdAt) {
      const createdDate = new Date(po.createdAt);
      const daysSinceCreated = (now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
      
      if (daysSinceCreated > 3) {
        notifications.push({
          id: `po-pending-${po.id}`,
          type: 'warning',
          title: 'PO Pending Review',
          message: `${po.poNumber} has been pending for ${Math.floor(daysSinceCreated)} days`,
          time: formatTimeAgo(createdDate),
          timestamp: createdDate,
          read: true,
          category: 'po',
          link: 'purchase-orders'
        });
      }
    }
  });

  // 3. RECENT INVENTORY ADJUSTMENTS (last 5)
  const recentAdjustments = inventoryAdjustments
    .filter(adj => adj.date)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  recentAdjustments.forEach(adj => {
    const adjDate = new Date(adj.date);
    const daysSinceAdj = (now.getTime() - adjDate.getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysSinceAdj <= 3) { // Only show adjustments from last 3 days
      const isPositive = adj.adjustment > 0;
      notifications.push({
        id: `adj-${adj.id}`,
        type: isPositive ? 'success' : 'info',
        title: 'Inventory Adjusted',
        message: `${adj.productName}: ${isPositive ? '+' : ''}${adj.adjustment} units (${adj.reason})`,
        time: formatTimeAgo(adjDate),
        timestamp: adjDate,
        read: daysSinceAdj > 1,
        category: 'stock',
        link: 'products'
      });
    }
  });

  // Sort all notifications by timestamp (most recent first)
  notifications.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  // Remove duplicates by id and limit to reasonable number
  const uniqueNotifications = notifications.filter((notification, index, self) =>
    index === self.findIndex(n => n.id === notification.id)
  ).slice(0, 20);

  return uniqueNotifications;
}

/**
 * Get total stock count for a product
 */
function getStockCount(
  product: Product, 
  getProductInventory: (p: Product) => number | { [warehouseId: string]: number }
): number {
  const inventory = getProductInventory(product);
  return typeof inventory === 'number' 
    ? inventory 
    : Object.values(inventory).reduce((sum, qty) => sum + qty, 0);
}

/**
 * Format time ago string
 */
function formatTimeAgo(date: Date): string {
  try {
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return 'Recently';
  }
}

/**
 * Get unread notification count
 */
export function getUnreadCount(notifications: Notification[]): number {
  return notifications.filter(n => !n.read).length;
}

/**
 * Mark notification as read
 */
export function markAsRead(notifications: Notification[], id: string): Notification[] {
  return notifications.map(n => 
    n.id === id ? { ...n, read: true } : n
  );
}

/**
 * Mark all notifications as read
 */
export function markAllAsRead(notifications: Notification[]): Notification[] {
  return notifications.map(n => ({ ...n, read: true }));
}

