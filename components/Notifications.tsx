import React, { useState, useMemo } from 'react';
import { WarningIcon, CheckIcon, DocumentIcon, TrashIcon, BellIcon, FilterIcon } from './Icons';
import { useData } from './DataContext';
import { generateNotifications, type Notification } from '../utils/notifications';

interface NotificationPageProps {
  onNavigate?: (page: string) => void;
}

export default function Notifications({ onNavigate }: NotificationPageProps) {
  const { 
    products, 
    purchaseOrders, 
    inventoryAdjustments, 
    vendors, 
    warehouses,
    getProductInventory 
  } = useData();
  
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'stock' | 'po' | 'vendor' | 'system'>('all');
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  
  // Generate notifications from real data
  const generatedNotifications = useMemo(() => {
    return generateNotifications({
      products,
      purchaseOrders,
      inventoryAdjustments,
      vendors,
      warehouses,
      getProductInventory
    });
  }, [products, purchaseOrders, inventoryAdjustments, vendors, warehouses, getProductInventory]);
  
  // Apply local state (dismissed/read) to generated notifications
  const notifications = useMemo(() => {
    return generatedNotifications
      .filter(n => !dismissedIds.has(n.id))
      .map(n => ({
        ...n,
        read: n.read || readIds.has(n.id)
      }));
  }, [generatedNotifications, dismissedIds, readIds]);

  const handleMarkAsRead = (id: string) => {
    setReadIds(prev => new Set([...prev, id]));
  };

  const handleMarkAllAsRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadIds(prev => new Set([...prev, ...allIds]));
  };

  const handleDelete = (id: string) => {
    setDismissedIds(prev => new Set([...prev, id]));
  };

  const handleClearAll = () => {
    if (window.confirm('Are you sure you want to clear all notifications?')) {
      const allIds = notifications.map(n => n.id);
      setDismissedIds(prev => new Set([...prev, ...allIds]));
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'warning':
        return <WarningIcon size={20} color="#fbbf24" />;
      case 'success':
        return <CheckIcon size={20} color="#10b981" />;
      case 'error':
        return <WarningIcon size={20} color="#ef4444" />;
      default:
        return <DocumentIcon size={20} color="var(--color-primary)" />;
    }
  };

  const filteredNotifications = notifications.filter(n => {
    const matchesReadFilter = filter === 'all' || (filter === 'unread' && !n.read);
    const matchesCategoryFilter = categoryFilter === 'all' || n.category === categoryFilter;
    return matchesReadFilter && matchesCategoryFilter;
  });

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <BellIcon size={24} color="var(--color-primary)" />
            Notifications
          </h1>
          <p>
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={handleMarkAllAsRead}>
            <CheckIcon size={16} />
            <span className="btn-text">Mark all read</span>
          </button>
          <button className="btn btn-secondary" onClick={handleClearAll} style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}>
            <TrashIcon size={16} />
            <span className="btn-text">Clear all</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="notifications-filters">
        <div className="filter-group">
          <FilterIcon size={18} color="var(--color-text-disabled)" />
          <select 
            className="filter-select"
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'unread')}
          >
            <option value="all">All notifications</option>
            <option value="unread">Unread only</option>
          </select>
        </div>
        <div className="filter-group">
          <select 
            className="filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as any)}
          >
            <option value="all">All categories</option>
            <option value="stock">Stock Alerts</option>
            <option value="po">Purchase Orders</option>
            <option value="vendor">Vendors</option>
            <option value="system">System</option>
          </select>
        </div>
      </div>

      {/* Notifications List */}
      <div className="notifications-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {filteredNotifications.length === 0 ? (
          <div className="empty-state">
            <BellIcon size={48} color="#475569" />
            <p>
              {notifications.length === 0 
                ? 'No notifications yet. Notifications will appear here when there are stock alerts, PO updates, or system events.'
                : 'No notifications match your current filters'}
            </p>
          </div>
        ) : (
          filteredNotifications.map(notification => (
            <div 
              key={notification.id} 
              className={`notification-card ${notification.read ? 'read' : 'unread'}`}
              onClick={() => {
                if (notification.link && onNavigate) {
                  handleMarkAsRead(notification.id);
                  onNavigate(notification.link);
                }
              }}
              style={{ cursor: notification.link && onNavigate ? 'pointer' : 'default' }}
            >
              <div className="notification-card-icon">
                {getIcon(notification.type)}
              </div>
              <div className="notification-card-content">
                <div className="notification-card-header">
                  <h3 className="notification-card-title">{notification.title}</h3>
                  <span className="notification-card-time">{notification.time}</span>
                </div>
                <p className="notification-card-message">{notification.message}</p>
                <div className="notification-card-footer">
                  <span className={`notification-badge ${notification.category}`}>
                    {notification.category}
                  </span>
                  {!notification.read && (
                    <button 
                      className="notification-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkAsRead(notification.id);
                      }}
                    >
                      Mark as read
                    </button>
                  )}
                  <button 
                    className="notification-action-btn delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(notification.id);
                    }}
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
