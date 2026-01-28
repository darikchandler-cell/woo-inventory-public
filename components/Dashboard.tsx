import React, { useMemo, useState } from 'react';
import { useData } from './DataContext';
import { formatCurrency } from '../utils/formatting';
import { DashboardIcon } from './Icons';
import { SortableHeader } from './ui/SortableHeader';
import { sortRows, type SortDirection } from '../utils/sort';

type LowStockSortField = 'product' | 'stock' | 'reorder';
type ActivePOSortField = 'poNumber' | 'vendor' | 'status' | 'total';

interface DashboardProps {
  onNavigate?: (page: string) => void;
}

export default function Dashboard({ onNavigate }: DashboardProps) {
  const { products, purchaseOrders, getProductInventory } = useData();
  const [lowStockSortField, setLowStockSortField] = useState<LowStockSortField>('stock');
  const [lowStockSortDirection, setLowStockSortDirection] = useState<SortDirection>('asc');
  const [activePOSortField, setActivePOSortField] = useState<ActivePOSortField>('poNumber');
  const [activePOSortDirection, setActivePOSortDirection] = useState<SortDirection>('asc');

  // Calculate metrics
  const metrics = useMemo(() => {
    let totalValue = 0;
    let totalItems = 0;
    const lowStock: typeof products = [];
    const outOfStock: typeof products = [];

    products.forEach((product) => {
      const inv = getProductInventory(product);
      const qty = typeof inv === 'number' ? inv : Object.values(inv).reduce((a, b) => a + b, 0);
      const cost = product.buyPrice ?? 0;
      
      totalValue += qty * cost;
      totalItems += qty;
      
      // Only check stock levels for products with inventory tracking enabled
      if (product.trackInventory !== false) {
        const reorderPoint = product.reorderLevel ?? product.lowStockThreshold ?? 0;
        
        if (qty === 0) {
          outOfStock.push(product);
        } else if (reorderPoint > 0 && qty <= reorderPoint) {
          lowStock.push(product);
        }
      }
    });

    const activePOs = purchaseOrders.filter(
      (po) => po.status !== 'Delivered' && po.status !== 'Cancelled'
    );
    
    const pendingValue = activePOs.reduce((sum, po) => sum + po.total, 0);

    return { totalValue, totalItems, lowStock, outOfStock, activePOs, pendingValue };
  }, [products, purchaseOrders, getProductInventory]);

  const needsAttention = metrics.outOfStock.length + metrics.lowStock.length;

  const getQty = (product: typeof products[0]) => {
    const inv = getProductInventory(product);
    return typeof inv === 'number' ? inv : Object.values(inv).reduce((a, b) => a + b, 0);
  };

  const handleLowStockSort = (field: LowStockSortField) => {
    if (lowStockSortField === field) {
      setLowStockSortDirection(lowStockSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setLowStockSortField(field);
      setLowStockSortDirection('asc');
    }
  };

  const handleActivePOSort = (field: ActivePOSortField) => {
    if (activePOSortField === field) {
      setActivePOSortDirection(activePOSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setActivePOSortField(field);
      setActivePOSortDirection('asc');
    }
  };

  const sortedLowStock = useMemo(() => {
    return sortRows([...metrics.outOfStock, ...metrics.lowStock], (product) => {
      const qty = getQty(product);
      const reorderPoint = product.reorderLevel ?? product.lowStockThreshold ?? 0;
      switch (lowStockSortField) {
        case 'product':
          return product.name;
        case 'stock':
          return qty;
        case 'reorder':
          return reorderPoint;
        default:
          return qty;
      }
    }, lowStockSortDirection);
  }, [metrics.outOfStock, metrics.lowStock, lowStockSortField, lowStockSortDirection, getQty]);

  const sortedActivePOs = useMemo(() => {
    return sortRows(metrics.activePOs, (po) => {
      switch (activePOSortField) {
        case 'poNumber':
          return po.poNumber;
        case 'vendor':
          return po.vendor;
        case 'status':
          return po.status;
        case 'total':
          return po.total;
        default:
          return po.poNumber;
      }
    }, activePOSortDirection);
  }, [metrics.activePOs, activePOSortField, activePOSortDirection]);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <DashboardIcon size={24} color="var(--color-primary)" />
            Dashboard
          </h1>
          <p>Overview of your inventory and purchase orders</p>
        </div>
        
        {/* Quick Actions */}
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={() => onNavigate?.('products')}>
            Add Product
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate?.('purchase-orders')}>
            Create PO
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate?.('vendors')}>
            Manage Vendors
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigate?.('reports')}>
            View Reports
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Inventory Value</div>
          <div className="stat-value">{formatCurrency(metrics.totalValue)}</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-label">Total Items</div>
          <div className="stat-value">{metrics.totalItems.toLocaleString()}</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-label">Active POs</div>
          <div className="stat-value">{metrics.activePOs.length}</div>
          <div className="stat-change">{formatCurrency(metrics.pendingValue)} pending</div>
        </div>
        
        <div 
          className="stat-card"
          onClick={() => needsAttention > 0 && onNavigate?.('products')}
          style={{ cursor: needsAttention > 0 ? 'pointer' : 'default' }}
        >
          <div className="stat-label">Needs Attention</div>
          <div className="stat-value" style={{ color: needsAttention > 0 ? '#f59e0b' : undefined }}>
            {needsAttention}
          </div>
          {needsAttention > 0 && (
            <div className="stat-change">{metrics.outOfStock.length} out, {metrics.lowStock.length} low</div>
          )}
        </div>
      </div>

      {/* Tables */}
      <div className="products-grid">
        {/* Low Stock */}
        <div className="glass-card dashboard-card">
          <div className="card-header">
            <h3>Low Stock Items</h3>
            <p>Products that need reordering</p>
          </div>
          <div className="card-body">
            {metrics.outOfStock.length === 0 && metrics.lowStock.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 20px' }}>
                <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>All items are well stocked</p>
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <SortableHeader
                          label="Product"
                          sortKey="product"
                          activeSortKey={lowStockSortField}
                          sortDirection={lowStockSortDirection}
                          onSort={handleLowStockSort}
                        />
                        <SortableHeader
                          label="Stock"
                          sortKey="stock"
                          activeSortKey={lowStockSortField}
                          sortDirection={lowStockSortDirection}
                          onSort={handleLowStockSort}
                        />
                        <SortableHeader
                          label="Reorder"
                          sortKey="reorder"
                          activeSortKey={lowStockSortField}
                          sortDirection={lowStockSortDirection}
                          onSort={handleLowStockSort}
                        />
                        <th className="table-header table-header--align-right"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedLowStock.slice(0, 5).map((product) => {
                        const qty = getQty(product);
                        const isOut = qty === 0;
                        const reorderPoint = product.reorderLevel ?? product.lowStockThreshold ?? 0;
                        
                        return (
                          <tr key={product.id}>
                            <td>
                              <strong>{product.name}</strong>
                              <br />
                              <small style={{ color: 'var(--color-text-disabled)' }}>{product.sku}</small>
                            </td>
                            <td style={{ color: isOut ? '#ef4444' : '#f59e0b', fontWeight: 600 }}>
                              {qty}
                            </td>
                            <td>{reorderPoint || '-'}</td>
                            <td>
                              <button
                                className="btn btn-sm btn-secondary"
                                onClick={() => onNavigate?.('purchase-orders')}
                              >
                                Order
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                
                {/* Mobile Card View */}
                <div className="mobile-card-view">
                  {sortedLowStock.slice(0, 5).map((product) => {
                    const qty = getQty(product);
                    const isOut = qty === 0;
                    const reorderPoint = product.reorderLevel ?? product.lowStockThreshold ?? 0;
                    
                    return (
                      <div key={product.id} className="mobile-card">
                        <div className="mobile-card-header">
                          <div style={{ flex: 1 }}>
                            <div className="mobile-card-title">{product.name}</div>
                            <div className="mobile-card-subtitle">SKU: {product.sku}</div>
                          </div>
                          <span className={`badge ${isOut ? 'badge-danger' : 'badge-warning'}`}>
                            {isOut ? 'Out of Stock' : 'Low Stock'}
                          </span>
                        </div>
                        <div className="mobile-card-body">
                          <div className="mobile-card-row">
                            <span className="mobile-card-label">Current Stock</span>
                            <span className="mobile-card-value" style={{ color: isOut ? '#ef4444' : '#f59e0b', fontWeight: 600 }}>{qty}</span>
                          </div>
                          <div className="mobile-card-row">
                            <span className="mobile-card-label">Reorder Level</span>
                            <span className="mobile-card-value">{reorderPoint || '-'}</span>
                          </div>
                        </div>
                        <div className="mobile-card-actions">
                          <button
                            className="btn btn-secondary"
                            onClick={() => onNavigate?.('purchase-orders')}
                            style={{ fontSize: '12px', padding: '8px 12px' }}
                          >
                            Create Order
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            <div className="dashboard-card-footer">
              <button className="btn btn-link" onClick={() => onNavigate?.('products')}>
                View All Products →
              </button>
            </div>
          </div>
        </div>

        {/* Active POs */}
        <div className="glass-card dashboard-card">
          <div className="card-header">
            <h3>Active Purchase Orders</h3>
            <p>Orders awaiting delivery</p>
          </div>
          <div className="card-body">
            {metrics.activePOs.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 20px' }}>
                <p style={{ color: 'var(--color-text-muted)', marginBottom: '16px' }}>No active orders</p>
                <button className="btn btn-primary" onClick={() => onNavigate?.('purchase-orders')}>
                  Create Purchase Order
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <SortableHeader
                          label="PO #"
                          sortKey="poNumber"
                          activeSortKey={activePOSortField}
                          sortDirection={activePOSortDirection}
                          onSort={handleActivePOSort}
                        />
                        <SortableHeader
                          label="Vendor"
                          sortKey="vendor"
                          activeSortKey={activePOSortField}
                          sortDirection={activePOSortDirection}
                          onSort={handleActivePOSort}
                        />
                        <SortableHeader
                          label="Status"
                          sortKey="status"
                          activeSortKey={activePOSortField}
                          sortDirection={activePOSortDirection}
                          onSort={handleActivePOSort}
                        />
                        <SortableHeader
                          label="Total"
                          sortKey="total"
                          activeSortKey={activePOSortField}
                          sortDirection={activePOSortDirection}
                          onSort={handleActivePOSort}
                        />
                      </tr>
                    </thead>
                    <tbody>
                      {sortedActivePOs.slice(0, 5).map((po) => (
                        <tr 
                          key={po.id}
                          onClick={() => onNavigate?.('purchase-orders')}
                          style={{ cursor: 'pointer' }}
                        >
                          <td><code>{po.poNumber}</code></td>
                          <td>{po.vendor}</td>
                          <td>
                            <span className={`badge ${po.status === 'Delivered' ? 'badge-success' : po.status === 'Cancelled' ? 'badge-danger' : 'badge-info'}`}>
                              {po.status}
                            </span>
                          </td>
                          <td>{formatCurrency(po.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                
                {/* Mobile Card View */}
                <div className="mobile-card-view">
                {sortedActivePOs.slice(0, 5).map((po) => (
                    <div 
                      key={po.id} 
                      className="mobile-card"
                      onClick={() => onNavigate?.('purchase-orders')}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="mobile-card-header">
                        <div style={{ flex: 1 }}>
                          <div className="mobile-card-title">
                            <code style={{ fontSize: '12px', padding: '2px 6px', background: 'rgba(var(--color-primary-rgb), 0.1)', borderRadius: '4px', color: 'var(--color-primary-light)' }}>{po.poNumber}</code>
                          </div>
                          <div className="mobile-card-subtitle">{po.vendor}</div>
                        </div>
                        <span className={`badge ${po.status === 'Delivered' ? 'badge-success' : po.status === 'Cancelled' ? 'badge-danger' : 'badge-info'}`}>
                          {po.status}
                        </span>
                      </div>
                      <div className="mobile-card-body">
                        <div className="mobile-card-row">
                          <span className="mobile-card-label">Total</span>
                          <span className="mobile-card-value" style={{ color: '#10b981', fontWeight: 600 }}>{formatCurrency(po.total)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="dashboard-card-footer">
              <button className="btn btn-link" onClick={() => onNavigate?.('purchase-orders')}>
                View All Orders →
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
