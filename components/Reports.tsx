import React, { useState, useMemo } from 'react';
import { useData } from './DataContext';
import { RocketIcon, ClipboardIcon, RefreshIcon, ChartIcon, SearchIcon, DownloadIcon, DocumentIcon, UserIcon } from './Icons';
import { toast } from 'sonner';
import { formatCurrency, formatNumber } from '../utils/formatting';
import { devError } from '../utils/logger';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { SortableHeader } from './ui/SortableHeader';
import { sortRows, type SortDirection } from '../utils/sort';

type VendorSpendingSortField = 'vendor' | 'amount' | 'orders' | 'change';
type FastMovingSortField = 'rank' | 'sku' | 'name' | 'sold' | 'revenue';
type AdjustmentsSortField = 'date' | 'sku' | 'productName' | 'warehouseName' | 'oldQty' | 'newQty' | 'adjustment' | 'reason' | 'user';
type StockTurnoverSortField = 'sku' | 'name' | 'onHand' | 'daysOnHand' | 'turnover';

export default function Reports() {
  const { vendors, products, inventoryAdjustments, purchaseOrders, getProductInventory } = useData();
  const [dateRange, setDateRange] = useState('last-30-days');
  const [reportType, setReportType] = useState('po-spending');
  const [searchFilter, setSearchFilter] = useState('');
  const [vendorSortField, setVendorSortField] = useState<VendorSpendingSortField>('amount');
  const [vendorSortDirection, setVendorSortDirection] = useState<SortDirection>('desc');
  const [fastMovingSortField, setFastMovingSortField] = useState<FastMovingSortField>('sold');
  const [fastMovingSortDirection, setFastMovingSortDirection] = useState<SortDirection>('desc');
  const [adjustmentsSortField, setAdjustmentsSortField] = useState<AdjustmentsSortField>('date');
  const [adjustmentsSortDirection, setAdjustmentsSortDirection] = useState<SortDirection>('desc');
  const [stockSortField, setStockSortField] = useState<StockTurnoverSortField>('turnover');
  const [stockSortDirection, setStockSortDirection] = useState<SortDirection>('desc');

  // Calculate date range
  const getDateRangeFilter = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // Start of today
    const ranges: { [key: string]: Date } = {
      'today': today,
      'last-7-days': new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      'last-30-days': new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      'last-90-days': new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000),
      'ytd': new Date(now.getFullYear(), 0, 1),
      'all-time': new Date(2020, 0, 1)
    };
    return ranges[dateRange] || ranges['last-30-days'];
  };

  const startDate = getDateRangeFilter();

  // Calculate vendor spending with date filter
  const vendorSpending = vendors.map(vendor => {
    const vendorPOs = purchaseOrders.filter(po => {
      const poDate = new Date(po.date);
      return po.vendor === vendor.name && poDate >= startDate;
    });
    const amount = vendorPOs.reduce((sum, po) => sum + po.total, 0);
    
    // Calculate previous period for comparison
    const daysDiff = Math.floor((new Date().getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const prevStartDate = new Date(startDate.getTime() - daysDiff * 24 * 60 * 60 * 1000);
    const prevPOs = purchaseOrders.filter(po => {
      const poDate = new Date(po.date);
      return po.vendor === vendor.name && poDate >= prevStartDate && poDate < startDate;
    });
    const prevAmount = prevPOs.reduce((sum, po) => sum + po.total, 0);
    const change = prevAmount > 0 ? (((amount - prevAmount) / prevAmount) * 100).toFixed(1) : '0.0';
    
    return {
      vendor: vendor.name,
      amount,
      orders: vendorPOs.length,
      change: `${parseFloat(change) >= 0 ? '+' : ''}${change}%`
    };
  }).sort((a, b) => b.amount - a.amount);

  // Fast moving SKUs based on inventory adjustments (actual data)
  // Count "Sold" adjustments within date range
  const fastMovingSKUs = products
    .map(product => {
      const soldAdjustments = inventoryAdjustments.filter(adj => 
        adj.productId === product.id && 
        adj.reason === 'Sold' && 
        new Date(adj.date) >= startDate
      );
      const unitsSold = soldAdjustments.reduce((sum, adj) => sum + Math.abs(adj.adjustment), 0);
      const revenue = unitsSold * product.salePrice;
      
      return {
        sku: product.sku,
        name: product.name,
        sold: unitsSold,
        revenue: `${revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
        change: '0%' // Default change value - could be calculated from historical data
      };
    })
    .filter(item => item.sold > 0) // Only show products with actual sales
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 10);

  // Filter adjustments with date range
  const filteredAdjustments = inventoryAdjustments.filter(adj => {
    const adjDate = new Date(adj.date);
    const inDateRange = adjDate >= startDate;
    
    if (!inDateRange) return false;
    if (!searchFilter) return true;
    
    const search = searchFilter.toLowerCase();
    return (
      adj.sku.toLowerCase().includes(search) ||
      adj.productName.toLowerCase().includes(search) ||
      adj.reason.toLowerCase().includes(search)
    );
  });

  // Calculate stock turnover based on actual sales (inventory adjustments)
  const stockTurnover = products.map(product => {
    const inventory = getProductInventory(product);
    const totalOnHand = typeof inventory === 'number' 
      ? inventory 
      : Object.values(inventory).reduce((sum: number, qty: any) => sum + qty, 0);
    
    // Get sold adjustments in the date range
    const soldAdjustments = inventoryAdjustments.filter(adj => 
      adj.productId === product.id && 
      adj.reason === 'Sold' && 
      new Date(adj.date) >= startDate
    );
    const unitsSold = soldAdjustments.reduce((sum, adj) => sum + Math.abs(adj.adjustment), 0);
    
    // Calculate days on hand (average inventory / daily sales)
    const daysDiff = Math.floor((new Date().getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) || 1;
    const dailySales = unitsSold / daysDiff;
    const daysOnHand = dailySales > 0 ? Math.floor(totalOnHand / dailySales) : 0;
    const turnoverRate = daysOnHand > 0 && totalOnHand > 0 ? (365 / daysOnHand).toFixed(1) : '0';
    
    return {
      sku: product.sku,
      name: product.name,
      onHand: totalOnHand,
      daysOnHand: daysOnHand > 0 ? daysOnHand : 'N/A',
      turnover: turnoverRate
    };
  })
  .filter(item => item.onHand > 0) // Only show products with inventory
  .slice(0, 10);

  const handleVendorSort = (field: VendorSpendingSortField) => {
    if (vendorSortField === field) {
      setVendorSortDirection(vendorSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setVendorSortField(field);
      setVendorSortDirection('asc');
    }
  };

  const handleFastMovingSort = (field: FastMovingSortField) => {
    if (fastMovingSortField === field) {
      setFastMovingSortDirection(fastMovingSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setFastMovingSortField(field);
      setFastMovingSortDirection('asc');
    }
  };

  const handleAdjustmentsSort = (field: AdjustmentsSortField) => {
    if (adjustmentsSortField === field) {
      setAdjustmentsSortDirection(adjustmentsSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setAdjustmentsSortField(field);
      setAdjustmentsSortDirection('asc');
    }
  };

  const handleStockSort = (field: StockTurnoverSortField) => {
    if (stockSortField === field) {
      setStockSortDirection(stockSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setStockSortField(field);
      setStockSortDirection('asc');
    }
  };

  const sortedVendorSpending = useMemo(() => {
    return sortRows(vendorSpending, (vendor) => {
      switch (vendorSortField) {
        case 'vendor':
          return vendor.vendor;
        case 'amount':
          return vendor.amount;
        case 'orders':
          return vendor.orders;
        case 'change':
          return parseFloat(vendor.change.replace('%', '')) || 0;
        default:
          return vendor.amount;
      }
    }, vendorSortDirection);
  }, [vendorSpending, vendorSortField, vendorSortDirection]);

  const sortedFastMoving = useMemo(() => {
    return sortRows(fastMovingSKUs, (item) => {
      switch (fastMovingSortField) {
        case 'rank':
          return item.sold;
        case 'sku':
          return item.sku;
        case 'name':
          return item.name;
        case 'sold':
          return item.sold;
        case 'revenue':
          return parseFloat(item.revenue.toString().replace(/,/g, '')) || 0;
        default:
          return item.sold;
      }
    }, fastMovingSortDirection);
  }, [fastMovingSKUs, fastMovingSortField, fastMovingSortDirection]);

  const sortedAdjustments = useMemo(() => {
    return sortRows(filteredAdjustments, (adj) => {
      switch (adjustmentsSortField) {
        case 'date':
          return new Date(adj.date);
        case 'sku':
          return adj.sku;
        case 'productName':
          return adj.productName;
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
    }, adjustmentsSortDirection);
  }, [filteredAdjustments, adjustmentsSortField, adjustmentsSortDirection]);

  const sortedStockTurnover = useMemo(() => {
    return sortRows(stockTurnover, (item) => {
      switch (stockSortField) {
        case 'sku':
          return item.sku;
        case 'name':
          return item.name;
        case 'onHand':
          return item.onHand;
        case 'daysOnHand':
          return typeof item.daysOnHand === 'number' ? item.daysOnHand : -1;
        case 'turnover':
          return parseFloat(item.turnover) || 0;
        default:
          return parseFloat(item.turnover) || 0;
      }
    }, stockSortDirection);
  }, [stockTurnover, stockSortField, stockSortDirection]);

  // Export report
  const handleExport = (type: string) => {
    toast.success(`Exporting to ${type.toUpperCase()}...`, {
      description: 'Download will start shortly'
    });
    
    if (type === 'pdf') {
      // Generate PDF
      try {
        const doc = new jsPDF();
        
        // Get date range label
        const dateRangeLabels: { [key: string]: string } = {
          'today': 'Today',
          'last-7-days': 'Last 7 Days',
          'last-30-days': 'Last 30 Days',
          'last-90-days': 'Last 90 Days',
          'ytd': 'Year to Date',
          'all-time': 'All Time'
        };
        const dateLabel = dateRangeLabels[dateRange] || 'Last 30 Days';
        
        // Header
        doc.setFontSize(20);
        doc.text('Woo Inventory Report', 14, 20);
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);
        doc.text(`Date Range: ${dateLabel}`, 14, 34);
        
        let title = '';
        let headers: any[] = [];
        let rows: any[] = [];
        
        switch (reportType) {
          case 'po-spending':
            title = 'PO Spending by Vendor';
            headers = [['Vendor', 'Total Spent', 'Orders', 'Change']];
            rows = vendorSpending.map(v => [
              v.vendor,
              formatCurrency(v.amount),
              v.orders.toString(),
              `${v.change}%`
            ]);
            break;
          case 'fast-moving':
            title = 'Top 10 Fast-Moving SKUs';
            headers = [['SKU', 'Product Name', 'Units Sold', 'Revenue', 'Change']];
            rows = fastMovingSKUs.map(s => [
              s.sku,
              s.name,
              formatNumber(s.sold),
              formatCurrency(s.revenue),
              `${s.change}%`
            ]);
            break;
          case 'adjustments':
            title = 'Inventory Adjustment Log';
            headers = [['Date', 'SKU', 'Product', 'Warehouse', 'Old Qty', 'New Qty', 'Adjustment', 'Reason']];
            rows = filteredAdjustments.map(a => [
              new Date(a.date).toLocaleDateString(),
              a.sku,
              a.productName,
              a.warehouseName,
              a.oldQty.toString(),
              a.newQty.toString(),
              a.adjustment.toString(),
              a.reason
            ]);
            break;
          case 'turnover':
            title = 'Stock Turnover Analysis';
            headers = [['SKU', 'Product Name', 'On Hand', 'Days on Hand', 'Turnover Rate']];
            rows = stockTurnover.map(s => [
              s.sku,
              s.name,
              s.onHand.toString(),
              s.daysOnHand.toString(),
              s.turnover
            ]);
            break;
        }
        
        doc.setFontSize(14);
        doc.text(title, 14, 44);
        
        // Add table
        (doc as any).autoTable({
          head: headers,
          body: rows,
          startY: 50,
          styles: { fontSize: 8 },
          headStyles: { fillColor: [59, 130, 246] }
        });
        
        // Save
        const filename = `${reportType.replace('-', '_')}_${dateRange}.pdf`;
        doc.save(filename);
        toast.success('PDF generated successfully!');
      } catch (error) {
        devError('PDF generation error:', error);
        toast.error('Failed to generate PDF');
      }
    } else {
      // Generate CSV
      let content = '';
      let filename = '';
      
      switch (reportType) {
        case 'po-spending':
          content = 'Vendor,Amount,Orders,Change\n' + vendorSpending.map(v => `${v.vendor},${v.amount},${v.orders},${v.change}%`).join('\n');
          filename = 'vendor_spending.csv';
          break;
        case 'fast-moving':
          content = 'SKU,Name,Sold,Revenue,Change\n' + fastMovingSKUs.map(s => `${s.sku},${s.name},${s.sold},${s.revenue},${s.change}%`).join('\n');
          filename = 'fast_moving_skus.csv';
          break;
        case 'adjustments':
          content = 'Date,SKU,Product,Warehouse,Old Qty,New Qty,Adjustment,Reason\n' + 
            filteredAdjustments.map(a => `${new Date(a.date).toLocaleDateString()},${a.sku},${a.productName},${a.warehouseName},${a.oldQty},${a.newQty},${a.adjustment},${a.reason}`).join('\n');
          filename = 'inventory_adjustments.csv';
          break;
        case 'turnover':
          content = 'SKU,Name,On Hand,Days on Hand,Turnover Rate\n' + stockTurnover.map(s => `${s.sku},${s.name},${s.onHand},${s.daysOnHand},${s.turnover}`).join('\n');
          filename = 'stock_turnover.csv';
          break;
      }

      // Create download
      const blob = new Blob([content], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('CSV generated successfully!');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ChartIcon size={24} color="var(--color-primary)" />
          Reports
        </h1>
        <p>Analyze your inventory and sales performance</p>
      </div>

      {/* Filters */}
      <div className="glass-card" style={{ marginBottom: '24px', padding: '24px' }}>
        <div className="responsive-filter-grid reports-filter-grid">
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Report Type</label>
            <select 
              className="form-select"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="po-spending">PO Spending by Vendor</option>
              <option value="fast-moving">Top 10 Fast-Moving SKUs</option>
              <option value="adjustments">Inventory Adjustment Log</option>
              <option value="turnover">Stock Turnover Analysis</option>
            </select>
          </div>

          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label">Date Range</label>
            <select 
              className="form-select"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
            >
              <option value="today">Today</option>
              <option value="last-7-days">Last 7 Days</option>
              <option value="last-30-days">Last 30 Days</option>
              <option value="last-90-days">Last 90 Days</option>
              <option value="ytd">Year to Date</option>
              <option value="all-time">All Time</option>
            </select>
          </div>

          {reportType === 'adjustments' && (
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Search</label>
              <div style={{ position: 'relative' }}>
                <SearchIcon size={16} color="var(--color-text-disabled)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search by SKU..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  style={{ paddingLeft: '38px' }}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
            <button 
              className="btn btn-secondary"
              onClick={() => handleExport('pdf')}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <DocumentIcon size={16} />
              PDF
            </button>
            <button 
              className="btn btn-secondary"
              onClick={() => handleExport('csv')}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              <DownloadIcon size={16} />
              CSV
            </button>
          </div>
        </div>
      </div>

      {/* Report Content */}
      {reportType === 'po-spending' && (
        <div className="glass-card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, flexWrap: 'nowrap' }}>
              <ChartIcon size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap' }}>PO Spending by Vendor</span>
            </h3>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <SortableHeader
                    label="Vendor"
                    sortKey="vendor"
                    activeSortKey={vendorSortField}
                    sortDirection={vendorSortDirection}
                    onSort={handleVendorSort}
                  />
                  <SortableHeader
                    label="Total Spent"
                    sortKey="amount"
                    activeSortKey={vendorSortField}
                    sortDirection={vendorSortDirection}
                    onSort={handleVendorSort}
                  />
                  <SortableHeader
                    label="Orders"
                    sortKey="orders"
                    activeSortKey={vendorSortField}
                    sortDirection={vendorSortDirection}
                    onSort={handleVendorSort}
                  />
                  <SortableHeader
                    label="Change"
                    sortKey="change"
                    activeSortKey={vendorSortField}
                    sortDirection={vendorSortDirection}
                    onSort={handleVendorSort}
                  />
                </tr>
              </thead>
              <tbody>
                {sortedVendorSpending.map((vendor, index) => (
                  <tr key={index}>
                    <td style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{vendor.vendor}</td>
                    <td style={{ color: '#10b981', fontWeight: 600 }}>{formatCurrency(vendor.amount)}</td>
                    <td>{vendor.orders}</td>
                    <td style={{ color: '#10b981' }}>{vendor.change}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile Card View */}
          <div className="mobile-card-view" style={{ display: 'none' }}>
            {sortedVendorSpending.map((vendor, index) => (
              <div key={index} style={{
                background: 'rgba(var(--color-surface-rgb), 0.6)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '12px'
              }}>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'flex-start',
                  marginBottom: '12px'
                }}>
                  <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', fontSize: '15px' }}>
                    {vendor.vendor}
                  </div>
                  <div style={{ 
                    color: '#10b981', 
                    fontWeight: 600,
                    fontSize: '16px'
                  }}>
                    {formatCurrency(vendor.amount)}
                  </div>
                </div>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  fontSize: '13px',
                  color: 'var(--color-text-muted)'
                }}>
                  <div>
                    <span style={{ color: 'var(--color-text-disabled)' }}>Orders: </span>
                    <span style={{ color: 'var(--color-text-secondary)', fontWeight: 500 }}>{vendor.orders}</span>
                  </div>
                  <div style={{ color: '#10b981', fontWeight: 500 }}>
                    {vendor.change}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {reportType === 'fast-moving' && (
        <div className="glass-card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, flexWrap: 'nowrap' }}>
              <RocketIcon size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap' }}>Top 10 Fast-Moving SKUs</span>
            </h3>
          </div>
          {/* Desktop Table View */}
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <SortableHeader
                    label="Rank"
                    sortKey="rank"
                    activeSortKey={fastMovingSortField}
                    sortDirection={fastMovingSortDirection}
                    onSort={handleFastMovingSort}
                  />
                  <SortableHeader
                    label="SKU"
                    sortKey="sku"
                    activeSortKey={fastMovingSortField}
                    sortDirection={fastMovingSortDirection}
                    onSort={handleFastMovingSort}
                  />
                  <SortableHeader
                    label="Product Name"
                    sortKey="name"
                    activeSortKey={fastMovingSortField}
                    sortDirection={fastMovingSortDirection}
                    onSort={handleFastMovingSort}
                  />
                  <SortableHeader
                    label="Units Sold"
                    sortKey="sold"
                    activeSortKey={fastMovingSortField}
                    sortDirection={fastMovingSortDirection}
                    onSort={handleFastMovingSort}
                  />
                  <SortableHeader
                    label="Revenue"
                    sortKey="revenue"
                    activeSortKey={fastMovingSortField}
                    sortDirection={fastMovingSortDirection}
                    onSort={handleFastMovingSort}
                  />
                </tr>
              </thead>
              <tbody>
                {sortedFastMoving.map((item, index) => (
                  <tr key={index}>
                    <td>
                      <div style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '4px',
                        background: index < 3 ? 'var(--color-primary)' : 'rgba(var(--color-primary-rgb), 0.1)',
                        color: index < 3 ? 'white' : 'var(--color-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '12px',
                        fontWeight: 600
                      }}>
                        {index + 1}
                      </div>
                    </td>
                    <td><code style={{ background: 'rgba(var(--color-primary-rgb), 0.1)', padding: '2px 6px', borderRadius: '4px', color: 'var(--color-primary-light)' }}>{item.sku}</code></td>
                    <td style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{item.name}</td>
                    <td style={{ fontWeight: 600 }}>{item.sold}</td>
                    <td style={{ color: '#10b981', fontWeight: 600 }}>{item.revenue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile Card View */}
          <div className="mobile-card-view">
            {sortedFastMoving.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 20px' }}>
                <RocketIcon size={48} color="var(--color-text-disabled)" style={{ marginBottom: '12px', opacity: 0.5 }} />
                <p>No sales data found for this period</p>
              </div>
            ) : (
              sortedFastMoving.map((item, index) => (
                <div key={index} className="mobile-card">
                  <div className="mobile-card-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                      <div style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        background: index < 3 ? 'var(--color-primary)' : 'rgba(var(--color-primary-rgb), 0.1)',
                        color: index < 3 ? 'white' : 'var(--color-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                        fontWeight: 700,
                        flexShrink: 0
                      }}>
                        #{index + 1}
                      </div>
                      <div>
                        <div className="mobile-card-title">{item.name}</div>
                        <div className="mobile-card-subtitle">
                          SKU: <code style={{ fontSize: '11px', padding: '1px 4px', background: 'rgba(var(--color-primary-rgb), 0.1)', borderRadius: '3px', color: 'var(--color-primary-light)' }}>{item.sku}</code>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mobile-card-body">
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">Units Sold</span>
                      <span className="mobile-card-value" style={{ fontWeight: 600 }}>{item.sold}</span>
                    </div>
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">Revenue</span>
                      <span className="mobile-card-value" style={{ color: '#10b981', fontWeight: 600 }}>${item.revenue}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {reportType === 'adjustments' && (
        <div className="glass-card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, flexWrap: 'nowrap' }}>
              <ClipboardIcon size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap' }}>Inventory Adjustment Log</span>
              {sortedAdjustments.length > 0 && (
                <span style={{
                  marginLeft: '12px',
                  background: 'rgba(var(--color-primary-rgb), 0.1)',
                  color: 'var(--color-primary)',
                  padding: '4px 10px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: 600
                }}>
                  {sortedAdjustments.length}
                </span>
              )}
            </h3>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            {sortedAdjustments.length === 0 ? (
              <div className="empty-state" style={{ padding: '60px 20px' }}>
                <ClipboardIcon size={64} color="var(--color-text-disabled)" style={{ marginBottom: '16px', opacity: 0.5 }} />
                <p>No inventory adjustments found</p>
                <p style={{ fontSize: '13px', marginTop: '8px' }}>
                  Adjustments will appear here when you modify inventory levels
                </p>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <SortableHeader
                      label="Date & Time"
                      sortKey="date"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label="SKU"
                      sortKey="sku"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label="Product"
                      sortKey="productName"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label="Warehouse"
                      sortKey="warehouseName"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label="Old Qty"
                      sortKey="oldQty"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label="New Qty"
                      sortKey="newQty"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label="Adjustment"
                      sortKey="adjustment"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label="Reason"
                      sortKey="reason"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                    <SortableHeader
                      label={
                        <span className="table-header-icon">
                          <UserIcon size={14} color="var(--color-text-muted)" />
                          Adjusted By
                        </span>
                      }
                      sortKey="user"
                      activeSortKey={adjustmentsSortField}
                      sortDirection={adjustmentsSortDirection}
                      onSort={handleAdjustmentsSort}
                    />
                  </tr>
                </thead>
                <tbody>
                  {sortedAdjustments.map((adj) => (
                    <tr key={adj.id}>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span>{new Date(adj.date).toLocaleDateString()}</span>
                          <span style={{ fontSize: '12px', color: 'var(--color-text-disabled)' }}>
                            {new Date(adj.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </td>
                      <td><code style={{ background: 'rgba(var(--color-primary-rgb), 0.1)', padding: '2px 6px', borderRadius: '4px', color: 'var(--color-primary-light)' }}>{adj.sku}</code></td>
                      <td>{adj.productName}</td>
                      <td>{adj.warehouseName}</td>
                      <td style={{ color: 'var(--color-text-muted)' }}>{adj.oldQty}</td>
                      <td style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{adj.newQty}</td>
                      <td style={{ 
                        fontWeight: 600,
                        color: adj.adjustment > 0 ? '#10b981' : adj.adjustment < 0 ? '#ef4444' : 'var(--color-text-muted)'
                      }}>
                        {adj.adjustment > 0 ? '+' : ''}{adj.adjustment}
                      </td>
                      <td>{adj.reason}</td>
                      <td>
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '6px',
                          background: 'rgba(var(--color-primary-rgb), 0.08)',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px solid rgba(var(--color-primary-rgb), 0.2)',
                          width: 'fit-content'
                        }}>
                          <UserIcon size={12} color="var(--color-primary-light)" />
                          <span style={{ color: 'var(--color-text-primary)', fontSize: '13px' }}>{adj.user || 'System'}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {reportType === 'turnover' && (
        <div className="glass-card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, flexWrap: 'nowrap' }}>
              <RefreshIcon size={20} color="var(--color-primary)" style={{ flexShrink: 0 }} />
              <span style={{ whiteSpace: 'nowrap' }}>Stock Turnover Analysis</span>
            </h3>
          </div>
          {/* Desktop Table View */}
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <SortableHeader
                    label="SKU"
                    sortKey="sku"
                    activeSortKey={stockSortField}
                    sortDirection={stockSortDirection}
                    onSort={handleStockSort}
                  />
                  <SortableHeader
                    label="Product Name"
                    sortKey="name"
                    activeSortKey={stockSortField}
                    sortDirection={stockSortDirection}
                    onSort={handleStockSort}
                  />
                  <SortableHeader
                    label="On Hand"
                    sortKey="onHand"
                    activeSortKey={stockSortField}
                    sortDirection={stockSortDirection}
                    onSort={handleStockSort}
                  />
                  <SortableHeader
                    label="Days on Hand"
                    sortKey="daysOnHand"
                    activeSortKey={stockSortField}
                    sortDirection={stockSortDirection}
                    onSort={handleStockSort}
                  />
                  <SortableHeader
                    label="Turnover Rate"
                    sortKey="turnover"
                    activeSortKey={stockSortField}
                    sortDirection={stockSortDirection}
                    onSort={handleStockSort}
                  />
                </tr>
              </thead>
              <tbody>
                {sortedStockTurnover.map((item, index) => (
                  <tr key={index}>
                    <td><code style={{ background: 'rgba(var(--color-primary-rgb), 0.1)', padding: '2px 6px', borderRadius: '4px', color: 'var(--color-primary-light)' }}>{item.sku}</code></td>
                    <td style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{item.name}</td>
                    <td>{item.onHand}</td>
                    <td>{item.daysOnHand}</td>
                    <td style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{item.turnover}x</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile Card View */}
          <div className="mobile-card-view">
            {sortedStockTurnover.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px 20px' }}>
                <RefreshIcon size={48} color="var(--color-text-disabled)" style={{ marginBottom: '12px', opacity: 0.5 }} />
                <p>No turnover data available</p>
              </div>
            ) : (
              sortedStockTurnover.map((item, index) => (
                <div key={index} className="mobile-card">
                  <div className="mobile-card-header">
                    <div style={{ flex: 1 }}>
                      <div className="mobile-card-title">{item.name}</div>
                      <div className="mobile-card-subtitle">
                        SKU: <code style={{ fontSize: '11px', padding: '1px 4px', background: 'rgba(var(--color-primary-rgb), 0.1)', borderRadius: '3px', color: 'var(--color-primary-light)' }}>{item.sku}</code>
                      </div>
                    </div>
                    <span style={{
                      background: 'rgba(var(--color-primary-rgb), 0.15)',
                      color: 'var(--color-primary)',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      fontSize: '13px',
                      fontWeight: 600
                    }}>
                      {item.turnover}x
                    </span>
                  </div>
                  <div className="mobile-card-body">
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">On Hand</span>
                      <span className="mobile-card-value" style={{ fontWeight: 500 }}>{item.onHand} units</span>
                    </div>
                    <div className="mobile-card-row">
                      <span className="mobile-card-label">Days on Hand</span>
                      <span className="mobile-card-value">{item.daysOnHand} days</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
