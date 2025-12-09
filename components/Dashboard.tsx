import React, { useState } from 'react';
import { useData } from './DataContext';
import { WarningIcon, ChartIcon, ProductIcon, DocumentIcon, TrendingIcon, CheckIcon } from './Icons';
import { toast } from 'sonner';
import { formatCurrency } from '../utils/formatting';
import { useCountUp } from '../utils/useCountUp';
import { getWooCommerceSettings } from '../utils/settingsHelpers';

// WooCommerce Sales icon
const ShoppingCartIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 2L7.8 6M9 2L10.2 6M9 2H15M15 2L16.2 6M15 2L13.8 6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M1 6H23L21 16H3L1 6Z" stroke={color} strokeWidth="2" strokeLinejoin="round" fill="none" />
    <circle cx="8" cy="21" r="2" stroke={color} strokeWidth="2" fill="none" />
    <circle cx="16" cy="21" r="2" stroke={color} strokeWidth="2" fill="none" />
  </svg>
);

// Calendar icon
const CalendarIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="4" width="18" height="18" rx="2" stroke={color} strokeWidth="2" fill="none" />
    <path d="M16 2V6M8 2V6M3 10H21" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </svg>
);

// Animated stat value component
const AnimatedStatValue = ({ value, isCurrency = false }: { value: string; isCurrency?: boolean }) => {
  // Parse the value to extract the number
  const parseValue = (val: string): number => {
    // Remove currency symbols, commas, and text, then parse
    const cleaned = val.replace(/[$,]/g, '').match(/[\d.]+/);
    return cleaned ? parseFloat(cleaned[0]) : 0;
  };

  const targetNumber = parseValue(value);
  const animatedValue = useCountUp(targetNumber, 1200);

  // Format the animated value
  if (isCurrency) {
    return <>{formatCurrency(Math.round(animatedValue))}</>;
  } else if (value.includes('item')) {
    const count = Math.round(animatedValue);
    return <>{count} item{count !== 1 ? 's' : ''}</>;
  } else if (value.includes('order')) {
    const count = Math.round(animatedValue);
    return <>{count} order{count !== 1 ? 's' : ''}</>;
  } else {
    return <>{Math.round(animatedValue).toLocaleString()}</>;
  }
};

interface DashboardProps {
  onNavigate?: (page: string) => void;
}

export default function Dashboard({ onNavigate }: DashboardProps = {} as DashboardProps) {
  const { products, purchaseOrders, vendors, warehouses, settings, salesData, lastSalesSyncTime, syncSalesFromWooCommerce, isSyncing, getProductInventory } = useData();
  const [timeFilter, setTimeFilter] = useState<'today' | '7days' | '30days' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'year' | 'custom'>('30days');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const [showSalesDollars, setShowSalesDollars] = useState(true);
  const [showSpendingDollars, setShowSpendingDollars] = useState(true);
  const [showAllPOs, setShowAllPOs] = useState(false);

  // Get WooCommerce sales from context (synced from WooCommerce)
  const allSales = salesData;
  
  // Check if WooCommerce is configured
  const wooConfig = getWooCommerceSettings(settings);
  const wooCommerceConfigured = wooConfig.storeUrl && wooConfig.consumerKey && wooConfig.consumerSecret;
  
  // Handle sales sync with options for backfilling
  const handleSyncSales = async (daysBack: number = 60, customStart?: Date) => {
    if (!wooCommerceConfigured) {
      toast.error('WooCommerce not configured', {
        description: 'Go to Settings → WooCommerce to add your store credentials'
      });
      return;
    }
    
    try {
      const dateRange = customStart 
        ? `${customStart.toLocaleDateString()} to ${new Date().toLocaleDateString()}`
        : `Last ${daysBack} days`;
      
      toast.info('Syncing sales data...', { 
        description: `Fetching orders from ${dateRange}`,
        duration: daysBack > 365 ? 5000 : 3000
      });
      
      await syncSalesFromWooCommerce(daysBack, customStart);
      
      toast.success('Sales data synced successfully!', {
        description: 'Dashboard metrics have been updated'
      });
    } catch (error: any) {
      toast.error('Failed to sync sales', {
        description: error.message || 'Check your WooCommerce settings'
      });
    }
  };
  
  // Handle full backfill (all historical orders)
  const handleBackfillSales = async () => {
    if (!wooCommerceConfigured) {
      toast.error('WooCommerce not configured', {
        description: 'Go to Settings → WooCommerce to add your store credentials'
      });
      return;
    }
    
    // Confirm with user for large backfills
    const confirmed = window.confirm(
      'This will backfill ALL historical sales data from WooCommerce.\n\n' +
      'This may take several minutes if you have many orders.\n\n' +
      'Continue?'
    );
    
    if (!confirmed) return;
    
    try {
      // Backfill 5 years (1825 days) - covers most scenarios
      toast.info('Starting full backfill...', { 
        description: 'This may take several minutes. Fetching all historical orders...',
        duration: 10000
      });
      
      await syncSalesFromWooCommerce(1825); // 5 years
      
      toast.success('Backfill complete!', {
        description: 'All historical sales data has been imported'
      });
    } catch (error: any) {
      toast.error('Backfill failed', {
        description: error.message || 'Check your WooCommerce settings'
      });
    }
  };

  // Calculate date ranges
  const now = new Date();
  let startDate = new Date();
  let endDate = new Date();
  let prevStart = new Date();
  let prevEnd = new Date();

  switch (timeFilter) {
    case 'today':
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      prevStart = new Date(startDate.getTime() - 24 * 60 * 60 * 1000);
      prevEnd = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
      break;
    case '7days':
      startDate.setDate(now.getDate() - 7);
      prevStart = new Date(startDate.getTime() - 7 * 24 * 60 * 60 * 1000);
      prevEnd = new Date(startDate);
      break;
    case '30days':
      startDate.setDate(now.getDate() - 30);
      prevStart = new Date(startDate.getTime() - 30 * 24 * 60 * 60 * 1000);
      prevEnd = new Date(startDate);
      break;
    case 'thisMonth':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      prevEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      break;
    case 'lastMonth':
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      prevStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      prevEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59, 999);
      break;
    case 'thisYear':
      startDate = new Date(now.getFullYear(), 0, 1);
      endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      prevStart = new Date(now.getFullYear() - 1, 0, 1);
      prevEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
      break;
    case 'year':
      startDate = new Date(now.getFullYear() - 1, 0, 1);
      endDate = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
      prevStart = new Date(now.getFullYear() - 2, 0, 1);
      prevEnd = new Date(now.getFullYear() - 2, 11, 31, 23, 59, 59, 999);
      break;
    case 'custom': {
      if (customStartDate) {
        startDate = new Date(customStartDate);
        startDate.setHours(0, 0, 0, 0);
      }
      if (customEndDate) {
        endDate = new Date(customEndDate);
        endDate.setHours(23, 59, 59, 999);
      }
      const diff = endDate.getTime() - startDate.getTime();
      prevStart = new Date(startDate.getTime() - diff);
      prevEnd = new Date(startDate);
      break;
    }
  }

  // Filter sales data for the selected time period
  const filteredSales = allSales.filter(sale => {
    const saleDate = new Date(sale.date);
    return saleDate >= startDate && saleDate <= endDate;
  });

  const previousSales = allSales.filter(sale => {
    const saleDate = new Date(sale.date);
    return saleDate >= prevStart && saleDate < prevEnd;
  });

  // Calculate sales metrics
  const totalSalesAmount = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
  const totalUnitsSold = filteredSales.reduce((sum, sale) => sum + sale.quantity, 0);
  
  const prevSalesAmount = previousSales.reduce((sum, sale) => sum + sale.total, 0);
  const prevUnitsSold = previousSales.reduce((sum, sale) => sum + sale.quantity, 0);

  const salesAmountChange = prevSalesAmount > 0
    ? ((totalSalesAmount - prevSalesAmount) / prevSalesAmount * 100).toFixed(1)
    : '0.0';

  const unitsChange = prevUnitsSold > 0
    ? ((totalUnitsSold - prevUnitsSold) / prevUnitsSold * 100).toFixed(1)
    : '0.0';

  // Calculate total inventory value
  const totalInventoryValue = products.reduce((sum, product) => {
    const inventory = getProductInventory(product);
    const totalQty = typeof inventory === 'number' 
      ? inventory 
      : Object.values(inventory).reduce((qty: number, val: any) => qty + (val || 0), 0);
    return sum + (totalQty * product.buyPrice);
  }, 0);

  // PO statistics
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  
  const posThisMonth = purchaseOrders.filter(po => {
    const poDate = new Date(po.date);
    return poDate.getMonth() === currentMonth && poDate.getFullYear() === currentYear;
  }).length;

  const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const posLastMonth = purchaseOrders.filter(po => {
    const poDate = new Date(po.date);
    const year = lastMonth === 11 ? currentYear - 1 : currentYear;
    return poDate.getMonth() === lastMonth && poDate.getFullYear() === year;
  }).length;

  // Calculate spending for filtered period
  const recentPOs = purchaseOrders.filter(po => {
    const poDate = new Date(po.date);
    return poDate >= startDate && poDate <= endDate;
  });
  const recentSpending = recentPOs.reduce((sum, po) => sum + po.total, 0);
  const recentPOCount = recentPOs.length;
  
  // Calculate previous period spending for comparison
  const previousPOs = purchaseOrders.filter(po => {
    const date = new Date(po.date);
    return date >= prevStart && date < prevEnd;
  });
  const previousSpending = previousPOs.reduce((sum, po) => sum + po.total, 0);
  const previousPOCount = previousPOs.length;

  // Calculate percentage changes - only show when meaningful
  const inventoryChange = totalInventoryValue > 0 ? null : null; // No historical data yet, so no change indicator
  
  const _poChange = posLastMonth > 0 
    ? `${((posThisMonth - posLastMonth) / posLastMonth * 100).toFixed(1)}%`
    : null; // Don't show change if no previous data
    
  const spendingChange = previousSpending > 0
    ? `${((recentSpending - previousSpending) / previousSpending * 100).toFixed(1)}%`
    : null; // Don't show change if no previous data

  const poCountChange = previousPOCount > 0
    ? ((recentPOCount - previousPOCount) / previousPOCount * 100).toFixed(1)
    : null; // Don't show change if no previous data

  const lowStockItems = products.filter(product => {
    const inventory = getProductInventory(product);
    const totalOnHand = typeof inventory === 'number' 
      ? inventory 
      : Object.values(inventory).reduce((sum: number, qty: any) => sum + (qty || 0), 0);
    return product.trackInventory && totalOnHand <= product.reorderLevel;
  }).sort((a, b) => {
    const inventoryA = getProductInventory(a);
    const inventoryB = getProductInventory(b);
    const qtyA = typeof inventoryA === 'number' 
      ? inventoryA 
      : Object.values(inventoryA).reduce((sum: number, qty: any) => sum + (qty || 0), 0);
    const qtyB = typeof inventoryB === 'number' 
      ? inventoryB 
      : Object.values(inventoryB).reduce((sum: number, qty: any) => sum + (qty || 0), 0);
    return qtyA - qtyB;
  }).map(product => {
    const inventory = getProductInventory(product);
    const totalOnHand = typeof inventory === 'number' 
      ? inventory 
      : Object.values(inventory).reduce((sum: number, qty: any) => sum + (qty || 0), 0);
    return {
      sku: product.sku,
      name: product.name,
      onHand: totalOnHand,
      reorder: product.reorderLevel
    };
  });

  const recentPOsList = [...purchaseOrders]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5)
    .map(po => ({
      po: po.poNumber,
      vendor: po.vendor,
      amount: formatCurrency(po.total),
      status: po.status
    }));

  // Helper to get meaningful change text
  const getChangeText = (statType: string, value: number, change: string | null, hasData: boolean) => {
    if (!hasData) {
      if (statType === 'inventory') return 'Get started by adding products';
      if (statType === 'products') return products.length === 0 ? 'Add your first product' : `${vendors.length} vendor${vendors.length !== 1 ? 's' : ''}`;
      if (statType === 'lowStock') return lowStockItems.length > 0 ? 'Needs attention' : 'All stocked';
      if (statType === 'poActive') return `${posThisMonth} this month`;
      return 'No data yet';
    }
    if (change === null) return 'First time tracking';
    return change;
  };

  const stats = [
    {
      label: 'Total Inventory Value',
      value: formatCurrency(totalInventoryValue),
      change: getChangeText('inventory', totalInventoryValue, null, totalInventoryValue > 0),
      positive: true,
      icon: ChartIcon,
      showToggle: false,
      hasData: totalInventoryValue > 0
    },
    {
      label: 'Active Products',
      value: products.length.toString(),
      change: getChangeText('products', products.length, null, products.length > 0),
      positive: true,
      icon: ProductIcon,
      showToggle: false,
      hasData: products.length > 0
    },
    {
      label: 'Low Stock Items',
      value: lowStockItems.length.toString(),
      change: getChangeText('lowStock', lowStockItems.length, null, true),
      positive: lowStockItems.length === 0,
      icon: WarningIcon,
      showToggle: false,
      hasData: true,
      isUrgent: lowStockItems.length > 0
    },
    {
      label: 'Active Purchase Orders',
      value: purchaseOrders.filter(po => po.status !== 'Delivered' && po.status !== 'Cancelled').length.toString(),
      change: getChangeText('poActive', 0, null, true),
      positive: true,
      icon: DocumentIcon,
      showToggle: false,
      hasData: purchaseOrders.length > 0
    },
    {
      label: showSpendingDollars ? 'Purchase Order Spending' : 'Purchase Orders Created',
      value: showSpendingDollars 
        ? formatCurrency(recentSpending) 
        : `${recentPOCount} order${recentPOCount !== 1 ? 's' : ''}`,
      change: showSpendingDollars
        ? (recentSpending > 0 && spendingChange ? `${spendingChange} vs previous period` : recentSpending > 0 ? 'First time tracking' : 'No spending yet')
        : (recentPOCount > 0 && poCountChange ? `${poCountChange}% vs previous period` : recentPOCount > 0 ? 'First time tracking' : 'No orders yet'),
      positive: showSpendingDollars 
        ? (spendingChange ? parseFloat(spendingChange.replace('%', '')) >= 0 : true)
        : (poCountChange ? parseFloat(poCountChange) >= 0 : true),
      icon: ChartIcon,
      showToggle: true,
      hasData: recentSpending > 0 || recentPOCount > 0
    },
    {
      label: showSalesDollars ? 'WooCommerce Revenue' : 'WooCommerce Units Sold',
      value: showSalesDollars 
        ? formatCurrency(totalSalesAmount) 
        : `${totalUnitsSold} item${totalUnitsSold !== 1 ? 's' : ''}`,
      change: showSalesDollars
        ? (totalSalesAmount > 0 && salesAmountChange !== '0.0' ? `${salesAmountChange}% vs previous period` : totalSalesAmount > 0 ? 'First time tracking' : 'No sales yet')
        : (totalUnitsSold > 0 && unitsChange !== '0.0' ? `${unitsChange}% vs previous period` : totalUnitsSold > 0 ? 'First time tracking' : 'No sales yet'),
      positive: showSalesDollars 
        ? (salesAmountChange !== '0.0' ? parseFloat(salesAmountChange) >= 0 : true)
        : (unitsChange !== '0.0' ? parseFloat(unitsChange) >= 0 : true),
      icon: ShoppingCartIcon,
      showToggle: true,
      hasData: totalSalesAmount > 0 || totalUnitsSold > 0
    }
  ];

  const handleApplyCustomDates = () => {
    if (customStartDate && customEndDate) {
      setShowCustomDatePicker(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header" style={{ position: 'relative' }}>
        <div>
          <h1>Dashboard</h1>
          {lastSalesSyncTime && (
            <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              Last sales sync: {lastSalesSyncTime.toLocaleString()}
            </p>
          )}
        </div>

        {/* Floating Sync Sales Icon */}
        {wooCommerceConfigured && (
          <div style={{ position: 'absolute', top: '50%', right: '0', transform: 'translateY(-50%)', display: 'flex', gap: '8px' }}>
            <button 
              onClick={() => handleSyncSales(60)}
              disabled={isSyncing}
              title={isSyncing ? 'Syncing...' : 'Sync last 60 days of sales'}
              className="sync-sales-float"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: 'rgba(59, 130, 246, 0.15)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isSyncing ? 'not-allowed' : 'pointer',
                transition: 'all 0.3s ease',
                opacity: isSyncing ? 0.6 : 1,
                animation: isSyncing ? 'spin 1s linear infinite' : 'none',
                boxShadow: '0 4px 12px rgba(59, 130, 246, 0.2)'
              }}
              onMouseEnter={(e) => {
                if (!isSyncing) {
                  e.currentTarget.style.background = 'rgba(59, 130, 246, 0.25)';
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(59, 130, 246, 0.3)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(59, 130, 246, 0.15)';
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.2)';
              }}
            >
              <ShoppingCartIcon size={18} color="#60a5fa" />
            </button>
            <button 
              onClick={handleBackfillSales}
              disabled={isSyncing}
              title="Backfill all historical sales"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: 'rgba(34, 197, 94, 0.15)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isSyncing ? 'not-allowed' : 'pointer',
                transition: 'all 0.3s ease',
                opacity: isSyncing ? 0.6 : 1,
                boxShadow: '0 4px 12px rgba(34, 197, 94, 0.2)',
                fontSize: '18px'
              }}
              onMouseEnter={(e) => {
                if (!isSyncing) {
                  e.currentTarget.style.background = 'rgba(34, 197, 94, 0.25)';
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(34, 197, 94, 0.3)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(34, 197, 94, 0.15)';
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(34, 197, 94, 0.2)';
              }}
            >
              📊
            </button>
          </div>
        )}
      </div>

      {/* Time Filter */}
      <div className="glass-card" style={{ marginBottom: '24px', padding: '20px' }}>
        {/* Desktop: Buttons - Hidden on mobile */}
        <div className="time-filter-desktop" style={{ display: 'flex', alignItems: 'center', gap: '12px', overflowX: 'auto' }}>
          <div className="time-period-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
            <CalendarIcon size={18} color="#94a3b8" />
            <span style={{ fontSize: '14px', color: '#94a3b8' }}>Time Period:</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flex: 1 }}>
            <button
              onClick={() => setTimeFilter('today')}
              style={{
                padding: '10px 16px',
                background: timeFilter === 'today' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === 'today' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === 'today' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === 'today' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              Today
            </button>
            <button
              onClick={() => setTimeFilter('7days')}
              style={{
                padding: '10px 16px',
                background: timeFilter === '7days' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === '7days' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === '7days' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === '7days' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => setTimeFilter('30days')}
              style={{
                padding: '10px 16px',
                background: timeFilter === '30days' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === '30days' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === '30days' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === '30days' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              Last 30 Days
            </button>
            <button
              onClick={() => setTimeFilter('thisMonth')}
              style={{
                padding: '10px 16px',
                background: timeFilter === 'thisMonth' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === 'thisMonth' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === 'thisMonth' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === 'thisMonth' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              This Month
            </button>
            <button
              onClick={() => setTimeFilter('lastMonth')}
              style={{
                padding: '10px 16px',
                background: timeFilter === 'lastMonth' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === 'lastMonth' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === 'lastMonth' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === 'lastMonth' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              Last Month
            </button>
            <button
              onClick={() => setTimeFilter('thisYear')}
              style={{
                padding: '10px 16px',
                background: timeFilter === 'thisYear' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === 'thisYear' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === 'thisYear' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === 'thisYear' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              This Year
            </button>
            <button
              onClick={() => setTimeFilter('year')}
              style={{
                padding: '10px 16px',
                background: timeFilter === 'year' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === 'year' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === 'year' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === 'year' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              Last Year
            </button>
            <button
              onClick={() => {
                setTimeFilter('custom');
                setShowCustomDatePicker(true);
              }}
              style={{
                padding: '10px 16px',
                background: timeFilter === 'custom' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(15, 23, 42, 0.6)',
                border: timeFilter === 'custom' ? '1px solid rgba(59, 130, 246, 0.5)' : '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: timeFilter === 'custom' ? '#60a5fa' : '#cbd5e1',
                fontSize: '13px',
                fontWeight: timeFilter === 'custom' ? 600 : 400,
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              Custom Range
            </button>
          </div>
        </div>

        {/* Mobile: Dropdown - Hidden on desktop */}
        <div className="time-filter-mobile" style={{ display: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CalendarIcon size={18} color="#94a3b8" />
            <select
              value={timeFilter}
              onChange={(e) => {
                const value = e.target.value as typeof timeFilter;
                setTimeFilter(value);
                if (value === 'custom') {
                  setShowCustomDatePicker(true);
                } else {
                  setShowCustomDatePicker(false);
                }
              }}
              style={{
                flex: 1,
                padding: '10px 12px',
                background: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                borderRadius: '8px',
                color: '#cbd5e1',
                fontSize: '14px',
                cursor: 'pointer',
                appearance: 'none',
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='12' height='8' viewBox='0 0 12 8' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L6 6L11 1' stroke='%2394a3b8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 12px center',
                paddingRight: '36px'
              }}
            >
              <option value="today">Today</option>
              <option value="7days">Last 7 Days</option>
              <option value="30days">Last 30 Days</option>
              <option value="thisMonth">This Month</option>
              <option value="lastMonth">Last Month</option>
              <option value="thisYear">This Year</option>
              <option value="year">Last Year</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>
        </div>

        {/* Custom Date Range Picker */}
        {showCustomDatePicker && timeFilter === 'custom' && (
          <div style={{ 
            marginTop: '12px', 
            paddingTop: '12px', 
            borderTop: '1px solid rgba(148, 163, 184, 0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: '3px',
            flexWrap: 'nowrap',
            overflowX: 'auto',
            overflowY: 'hidden',
            WebkitOverflowScrolling: 'touch',
            minWidth: 0
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap' }}>From:</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                style={{
                  padding: '4px 6px',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  borderRadius: '6px',
                  color: '#cbd5e1',
                  fontSize: '11px',
                  minWidth: '110px'
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              <label style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap' }}>To:</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                style={{
                  padding: '4px 6px',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  borderRadius: '6px',
                  color: '#cbd5e1',
                  fontSize: '11px',
                  minWidth: '110px'
                }}
              />
            </div>
            <button
              onClick={handleApplyCustomDates}
              disabled={!customStartDate || !customEndDate}
              title="Apply date range"
              style={{
                padding: '6px',
                background: customStartDate && customEndDate ? 'rgba(59, 130, 246, 0.2)' : 'rgba(51, 65, 85, 0.6)',
                border: '1px solid rgba(59, 130, 246, 0.5)',
                borderRadius: '6px',
                color: customStartDate && customEndDate ? '#60a5fa' : '#64748b',
                cursor: customStartDate && customEndDate ? 'pointer' : 'not-allowed',
                opacity: customStartDate && customEndDate ? 1 : 0.6,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <CheckIcon size={16} color={customStartDate && customEndDate ? '#60a5fa' : '#64748b'} />
            </button>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="glass-card" style={{ marginBottom: '24px', padding: '20px' }}>
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
          gap: '12px' 
        }}>
          <button
            onClick={() => onNavigate?.('purchase-orders')}
            style={{
              padding: '16px 20px',
              background: 'rgba(59, 130, 246, 0.1)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              borderRadius: '12px',
              color: '#60a5fa',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              justifyContent: 'center'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
              e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.5)';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)';
              e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.3)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <DocumentIcon size={20} color="#60a5fa" />
            Create Purchase Order
          </button>
          <button
            onClick={() => onNavigate?.('products')}
            style={{
              padding: '16px 20px',
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              borderRadius: '12px',
              color: '#22c55e',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              justifyContent: 'center'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(34, 197, 94, 0.2)';
              e.currentTarget.style.borderColor = 'rgba(34, 197, 94, 0.5)';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(34, 197, 94, 0.1)';
              e.currentTarget.style.borderColor = 'rgba(34, 197, 94, 0.3)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <ProductIcon size={20} color="#22c55e" />
            Add Product
          </button>
          <button
            onClick={() => onNavigate?.('reports')}
            style={{
              padding: '16px 20px',
              background: 'rgba(168, 85, 247, 0.1)',
              border: '1px solid rgba(168, 85, 247, 0.3)',
              borderRadius: '12px',
              color: '#a855f7',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              justifyContent: 'center'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(168, 85, 247, 0.2)';
              e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.5)';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(168, 85, 247, 0.1)';
              e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.3)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <ChartIcon size={20} color="#a855f7" />
            View Reports
          </button>
          {wooCommerceConfigured && (
            <button
              onClick={() => handleSyncSales(60)}
              disabled={isSyncing}
              style={{
                padding: '16px 20px',
                background: isSyncing ? 'rgba(100, 116, 139, 0.1)' : 'rgba(251, 191, 36, 0.1)',
                border: `1px solid ${isSyncing ? 'rgba(100, 116, 139, 0.3)' : 'rgba(251, 191, 36, 0.3)'}`,
                borderRadius: '12px',
                color: isSyncing ? '#64748b' : '#fbbf24',
                fontSize: '14px',
                fontWeight: 600,
                cursor: isSyncing ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                justifyContent: 'center',
                opacity: isSyncing ? 0.6 : 1
              }}
              onMouseEnter={(e) => {
                if (!isSyncing) {
                  e.currentTarget.style.background = 'rgba(251, 191, 36, 0.2)';
                  e.currentTarget.style.borderColor = 'rgba(251, 191, 36, 0.5)';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = isSyncing ? 'rgba(100, 116, 139, 0.1)' : 'rgba(251, 191, 36, 0.1)';
                e.currentTarget.style.borderColor = isSyncing ? 'rgba(100, 116, 139, 0.3)' : 'rgba(251, 191, 36, 0.3)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <ShoppingCartIcon size={20} color={isSyncing ? '#64748b' : '#fbbf24'} />
              {isSyncing ? 'Syncing...' : 'Sync Sales'}
            </button>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="responsive-stats-grid">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const isWooCommerceStat = stat.label.includes('WooCommerce');
          const isPOStat = stat.label === 'Purchase Order Spending' || stat.label === 'Purchase Orders Created';
          const shouldShowToggle = stat.showToggle && (isWooCommerceStat || isPOStat);
          
          return (
            <div 
              key={index} 
              className="stat-card"
              style={{
                border: stat.isUrgent ? '2px solid rgba(239, 68, 68, 0.3)' : undefined,
                background: stat.isUrgent ? 'rgba(239, 68, 68, 0.05)' : undefined
              }}
            >
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'flex-start',
                marginBottom: '12px',
                gap: '8px'
              }}>
                <div style={{ 
                  fontSize: '13px', 
                  color: '#94a3b8', 
                  textTransform: 'uppercase', 
                  letterSpacing: '0.5px',
                  flex: 1,
                  minWidth: 0
                }}>
                  {stat.label}
                </div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexShrink: 0
                }}>
                  {shouldShowToggle && (
                    <div style={{
                      display: 'flex',
                      gap: '4px',
                      background: 'rgba(15, 23, 42, 0.6)',
                      borderRadius: '6px',
                      padding: '2px'
                    }}>
                      <button
                        onClick={() => {
                          if (isWooCommerceStat) setShowSalesDollars(true);
                          if (isPOStat) setShowSpendingDollars(true);
                        }}
                        style={{
                          padding: '4px 8px',
                          background: (isWooCommerceStat && showSalesDollars) || (isPOStat && showSpendingDollars)
                            ? 'rgba(59, 130, 246, 0.2)' 
                            : 'transparent',
                          border: 'none',
                          borderRadius: '4px',
                          color: (isWooCommerceStat && showSalesDollars) || (isPOStat && showSpendingDollars)
                            ? '#60a5fa' 
                            : '#64748b',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                        title="Show dollars"
                      >
                        $
                      </button>
                      <button
                        onClick={() => {
                          if (isWooCommerceStat) setShowSalesDollars(false);
                          if (isPOStat) setShowSpendingDollars(false);
                        }}
                        style={{
                          padding: '4px 8px',
                          background: (isWooCommerceStat && !showSalesDollars) || (isPOStat && !showSpendingDollars)
                            ? 'rgba(59, 130, 246, 0.2)' 
                            : 'transparent',
                          border: 'none',
                          borderRadius: '4px',
                          color: (isWooCommerceStat && !showSalesDollars) || (isPOStat && !showSpendingDollars)
                            ? '#60a5fa' 
                            : '#64748b',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                        title="Show units/orders"
                      >
                        #
                      </button>
                    </div>
                  )}
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '8px',
                    background: stat.isUrgent 
                      ? 'rgba(239, 68, 68, 0.1)' 
                      : 'rgba(59, 130, 246, 0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <Icon size={20} color={stat.isUrgent ? '#ef4444' : '#3b82f6'} />
                  </div>
                </div>
              </div>
              
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}>
                <div style={{ 
                  fontSize: '32px', 
                  fontWeight: 700, 
                  color: stat.isUrgent ? '#ef4444' : '#f1f5f9',
                  lineHeight: '1.2'
                }}>
                  {!stat.hasData && stat.label === 'Total Inventory Value' ? (
                    <span style={{ fontSize: '16px', color: '#94a3b8', fontWeight: 400 }}>
                      Get started
                    </span>
                  ) : !stat.hasData && stat.label === 'Active Products' ? (
                    <span style={{ fontSize: '16px', color: '#94a3b8', fontWeight: 400 }}>
                      Add products
                    </span>
                  ) : (
                    <AnimatedStatValue 
                      value={stat.value} 
                      isCurrency={stat.value.includes('$')}
                    />
                  )}
                </div>
                
                <div style={{ 
                  fontSize: '13px', 
                  color: stat.hasData 
                    ? (stat.positive ? '#10b981' : '#ef4444')
                    : '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  minHeight: '20px',
                  flexWrap: 'wrap'
                }}>
                  {stat.hasData && stat.change && stat.change.includes('%') && (
                    <TrendingIcon size={14} />
                  )}
                  <span>{stat.change}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="responsive-content-grid">
        {/* Low Stock Alerts */}
        <div className="glass-card">
          <div className="card-header warehouse-header-inline" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'nowrap', flexDirection: 'row' }}>
            <WarningIcon size={20} color="#f59e0b" style={{ flexShrink: 0 }} />
            <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0, whiteSpace: 'nowrap', marginBlock: 0, lineHeight: '1.5' }}>Low Stock Alerts</h2>
            {lowStockItems.length > 0 && (
              <span style={{
                marginLeft: 'auto',
                background: 'rgba(251, 191, 36, 0.1)',
                color: '#fbbf24',
                padding: '4px 10px',
                borderRadius: '12px',
                fontSize: '12px',
                fontWeight: 600
              }}>
                {lowStockItems.length}
              </span>
            )}
          </div>
          <div className="card-body">
            {lowStockItems.length === 0 ? (
              <div style={{ 
                padding: '40px 20px', 
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94a3b8' 
              }}>
                <CheckIcon size={48} color="#10b981" style={{ marginBottom: '12px', opacity: 0.7 }} />
                <p style={{ marginBottom: '16px', fontSize: '14px' }}>All products are well stocked</p>
                <button
                  onClick={() => onNavigate?.('products')}
                  style={{
                    padding: '8px 16px',
                    background: 'rgba(59, 130, 246, 0.1)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    borderRadius: '8px',
                    color: '#60a5fa',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)';
                  }}
                >
                  View Products
                </button>
              </div>
            ) : (
              <>
                {/* Desktop table view */}
                <table style={{ width: '100%', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.2)' }}>
                      <th style={{ padding: '6px 0', textAlign: 'left', color: '#94a3b8', fontWeight: 500 }}>SKU</th>
                      <th style={{ padding: '6px 0', textAlign: 'left', color: '#94a3b8', fontWeight: 500 }}>Product</th>
                      <th style={{ padding: '6px 0', textAlign: 'right', color: '#94a3b8', fontWeight: 500 }}>On Hand</th>
                      <th style={{ padding: '6px 0', textAlign: 'right', color: '#94a3b8', fontWeight: 500 }}>Reorder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStockItems.map((item, index) => (
                      <tr key={index} style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.1)' }}>
                        <td style={{ padding: '8px 0' }}>
                          <code style={{ 
                            background: 'rgba(59, 130, 246, 0.1)', 
                            padding: '2px 6px', 
                            borderRadius: '4px', 
                            color: '#60a5fa',
                            fontSize: '12px'
                          }}>
                            {item.sku}
                          </code>
                        </td>
                        <td style={{ padding: '8px 0', color: '#cbd5e1' }}>{item.name}</td>
                        <td style={{ padding: '8px 0', textAlign: 'right' }}>
                          <span style={{ 
                            color: item.onHand === 0 ? '#ef4444' : '#f59e0b', 
                            fontWeight: 600 
                          }}>
                            {item.onHand}
                          </span>
                        </td>
                        <td style={{ padding: '8px 0', textAlign: 'right', color: '#94a3b8' }}>
                          {item.reorder}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Mobile card view */}
                <div className="mobile-alert-card" style={{ display: 'none' }}>
                  {lowStockItems.map((item, index) => (
                    <div key={index} style={{
                      background: 'rgba(15, 23, 42, 0.6)',
                      borderRadius: '8px',
                      padding: '12px',
                      marginBottom: '8px',
                      border: '1px solid rgba(148, 163, 184, 0.1)'
                    }}>
                      <div style={{ fontSize: '10px', color: '#94a3b8', marginBottom: '4px' }}>SKU</div>
                      <div style={{ marginBottom: '8px' }}>
                        <code style={{ 
                          background: 'rgba(59, 130, 246, 0.1)', 
                          padding: '2px 6px', 
                          borderRadius: '4px', 
                          color: '#60a5fa',
                          fontSize: '11px'
                        }}>
                          {item.sku}
                        </code>
                      </div>
                      <div style={{ fontSize: '14px', color: '#cbd5e1', marginBottom: '8px', fontWeight: 500 }}>
                        {item.name}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '9px', color: '#94a3b8', marginBottom: '2px' }}>On Hand</div>
                          <div style={{ 
                            fontSize: '16px', 
                            fontWeight: 700,
                            color: item.onHand === 0 ? '#ef4444' : '#f59e0b'
                          }}>
                            {item.onHand}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '9px', color: '#94a3b8', marginBottom: '2px' }}>Reorder Level</div>
                          <div style={{ fontSize: '16px', fontWeight: 700, color: '#94a3b8' }}>
                            {item.reorder}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Recent Purchase Orders */}
        <div className="glass-card">
          <div className="card-header warehouse-header-inline" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'nowrap', flexDirection: 'row' }}>
            <DocumentIcon size={20} color="#3b82f6" style={{ flexShrink: 0 }} />
            <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0, whiteSpace: 'nowrap', marginBlock: 0, lineHeight: '1.5' }}>Recent Purchase Orders</h2>
          </div>
          <div className="card-body">
            {recentPOsList.length === 0 ? (
              <div style={{ 
                padding: '40px 20px', 
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94a3b8' 
              }}>
                <DocumentIcon size={48} color="#64748b" style={{ marginBottom: '12px', opacity: 0.5 }} />
                <p style={{ marginBottom: '16px', fontSize: '14px' }}>No purchase orders yet</p>
                <p style={{ marginBottom: '20px', fontSize: '12px', textAlign: 'center', maxWidth: '300px' }}>
                  Create purchase orders to track inventory purchases from vendors
                </p>
                <button
                  onClick={() => onNavigate?.('purchase-orders')}
                  style={{
                    padding: '8px 16px',
                    background: 'rgba(59, 130, 246, 0.1)',
                    border: '1px solid rgba(59, 130, 246, 0.3)',
                    borderRadius: '8px',
                    color: '#60a5fa',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)';
                  }}
                >
                  Create Purchase Order
                </button>
              </div>
            ) : (
              <>
                {/* Desktop table view */}
                <div className="desktop-table-view">
                  <table style={{ width: '100%', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.2)' }}>
                        <th style={{ padding: '6px 0', textAlign: 'left', color: '#94a3b8', fontWeight: 500 }}>PO#</th>
                        <th style={{ padding: '6px 0', textAlign: 'left', color: '#94a3b8', fontWeight: 500 }}>Vendor</th>
                        <th style={{ padding: '6px 0', textAlign: 'right', color: '#94a3b8', fontWeight: 500 }}>Amount</th>
                        <th style={{ padding: '6px 0', textAlign: 'center', color: '#94a3b8', fontWeight: 500 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentPOsList.slice(0, showAllPOs ? 10 : 3).map((po, index) => (
                        <tr key={index} style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.1)' }}>
                          <td style={{ padding: '8px 0', fontWeight: 600, color: '#cbd5e1' }}>{po.po}</td>
                          <td style={{ padding: '8px 0', color: '#cbd5e1' }}>{po.vendor}</td>
                          <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 600, color: '#10b981' }}>
                            {po.amount}
                          </td>
                          <td style={{ padding: '8px 0', textAlign: 'center' }}>
                            <span style={{
                              padding: '4px 8px',
                              borderRadius: '12px',
                              fontSize: '11px',
                              fontWeight: 600,
                              background: po.status === 'Delivered' 
                                ? 'rgba(16, 185, 129, 0.1)' 
                                : po.status === 'Confirmed'
                                ? 'rgba(20, 184, 166, 0.1)'
                                : po.status === 'Pending'
                                ? 'rgba(168, 85, 247, 0.1)'
                                : po.status === 'Cancelled'
                                ? 'rgba(239, 68, 68, 0.1)'
                                : 'rgba(100, 116, 139, 0.1)',
                              color: po.status === 'Delivered'
                                ? '#10b981'
                                : po.status === 'Confirmed'
                                ? '#14b8a6'
                                : po.status === 'Pending'
                                ? '#a855f7'
                                : po.status === 'Cancelled'
                                ? '#ef4444'
                                : '#64748b'
                            }}>
                              {po.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card view */}
                <div className="mobile-table-view">
                  {recentPOsList.slice(0, showAllPOs ? 10 : 3).map((po, index) => (
                    <div key={index} style={{
                      background: 'rgba(15, 23, 42, 0.6)',
                      borderRadius: '8px',
                      padding: '12px',
                      marginBottom: '8px',
                      border: '1px solid rgba(148, 163, 184, 0.1)'
                    }}>
                      <div style={{ marginBottom: '8px' }}>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#cbd5e1' }}>{po.po}</div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '9px', color: '#94a3b8', marginBottom: '1px' }}>Vendor</div>
                          <div style={{ fontSize: '12px', color: '#cbd5e1' }}>{po.vendor}</div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                          <div style={{ fontSize: '9px', color: '#94a3b8', marginBottom: '1px' }}>Amount</div>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: '#10b981', marginBottom: '4px' }}>{po.amount}</div>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            fontSize: '10px',
                            fontWeight: 600,
                            background: po.status === 'Delivered' 
                              ? 'rgba(16, 185, 129, 0.1)' 
                              : po.status === 'Confirmed'
                              ? 'rgba(20, 184, 166, 0.1)'
                              : po.status === 'Pending'
                              ? 'rgba(168, 85, 247, 0.1)'
                              : po.status === 'Cancelled'
                              ? 'rgba(239, 68, 68, 0.1)'
                              : 'rgba(100, 116, 139, 0.1)',
                            color: po.status === 'Delivered'
                              ? '#10b981'
                              : po.status === 'Confirmed'
                              ? '#14b8a6'
                              : po.status === 'Pending'
                              ? '#a855f7'
                              : po.status === 'Cancelled'
                              ? '#ef4444'
                              : '#64748b'
                          }}>
                            {po.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* View More / Show Less Button */}
                {recentPOsList.length > 3 && (
                  <div style={{ 
                    marginTop: '16px', 
                    paddingTop: '16px', 
                    borderTop: '1px solid rgba(148, 163, 184, 0.1)',
                    display: 'flex',
                    justifyContent: 'center'
                  }}>
                    <button
                      onClick={() => setShowAllPOs(!showAllPOs)}
                      style={{
                        padding: '8px 20px',
                        background: 'rgba(59, 130, 246, 0.1)',
                        border: '1px solid rgba(59, 130, 246, 0.3)',
                        borderRadius: '8px',
                        color: '#60a5fa',
                        fontSize: '13px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)';
                        e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.5)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)';
                        e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.3)';
                      }}
                    >
                      {showAllPOs ? 'Show Less' : `View More (${Math.min(recentPOsList.length, 10) - 3} more)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Warehouse Summary */}
      <div className="glass-card" style={{ marginTop: '24px' }}>
        <div className="card-header warehouse-header-inline" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'nowrap', flexDirection: 'row' }}>
          <ChartIcon size={20} color="#3b82f6" style={{ flexShrink: 0 }} />
          <h2 style={{ fontSize: '18px', fontWeight: 600, margin: 0, whiteSpace: 'nowrap', marginBlock: 0, lineHeight: '1.5' }}>Warehouse Inventory Summary</h2>
        </div>
        <div className="card-body">
          {warehouses.length === 0 ? (
            <div style={{ 
              padding: '40px 20px', 
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8' 
            }}>
              <ChartIcon size={48} color="#64748b" style={{ marginBottom: '12px', opacity: 0.5 }} />
              <p>No warehouses configured</p>
            </div>
          ) : warehouses.every(warehouse => {
            const totalItems = products.reduce((sum, product) => {
              return sum + (product.warehouses[warehouse.id] || 0);
            }, 0);
            return totalItems === 0;
          }) ? (
            <div style={{ 
              padding: '40px 20px', 
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8' 
            }}>
              <ChartIcon size={48} color="#64748b" style={{ marginBottom: '12px', opacity: 0.5 }} />
              <p>No inventory data available</p>
            </div>
          ) : (
            <div className="responsive-filter-grid">
              {warehouses.map(warehouse => {
                const totalItems = products.reduce((sum, product) => {
                  return sum + (product.warehouses[warehouse.id] || 0);
                }, 0);
                
                const totalValue = products.reduce((sum, product) => {
                  const qty = product.warehouses[warehouse.id] || 0;
                  return sum + (qty * product.buyPrice);
                }, 0);

                return (
                  <div key={warehouse.id} style={{
                    padding: '20px',
                    background: 'rgba(15, 23, 42, 0.5)',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.1)'
                  }}>
                    <div style={{ fontSize: '14px', color: '#94a3b8', marginBottom: '8px' }}>
                      {warehouse.name}
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: 700, color: '#f1f5f9', marginBottom: '4px' }}>
                      {totalItems.toLocaleString()}
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                      units
                    </div>
                    <div style={{ 
                      marginTop: '12px', 
                      paddingTop: '12px', 
                      borderTop: '1px solid rgba(148, 163, 184, 0.1)',
                      fontSize: '13px',
                      color: '#10b981',
                      fontWeight: 600
                    }}>
                      {formatCurrency(totalValue)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
