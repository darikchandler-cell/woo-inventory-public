import React, { useState } from 'react';
import { WarningIcon, CheckIcon, DocumentIcon, TrashIcon, BellIcon, FilterIcon, RefreshIcon } from './Icons';

interface Notification {
  id: string;
  type: 'warning' | 'success' | 'info' | 'error';
  title: string;
  message: string;
  time: string;
  read: boolean;
  category: 'stock' | 'po' | 'vendor' | 'system';
}

export default function Notifications() {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'stock' | 'po' | 'vendor' | 'system'>('all');
  
  const [notifications, setNotifications] = useState<Notification[]>([
    {
      id: '1',
      type: 'warning',
      title: 'Low Stock Alert',
      message: '3 products below reorder level: Hunter PGP-ADJ, Rachio Rain Sensor, Rain Bird 1800',
      time: '2 hours ago',
      read: false,
      category: 'stock'
    },
    {
      id: '2',
      type: 'success',
      title: 'PO Received',
      message: 'PO-1001 marked as received. Inventory updated for 5 products.',
      time: '5 hours ago',
      read: false,
      category: 'po'
    },
    {
      id: '3',
      type: 'info',
      title: 'New PO Created',
      message: 'PO-1003 created for Rachio with 3 items totaling $1,245.00',
      time: '1 day ago',
      read: true,
      category: 'po'
    },
    {
      id: '4',
      type: 'warning',
      title: 'Critical Stock Alert',
      message: 'Rain Bird 1800 is out of stock at Main Warehouse',
      time: '2 days ago',
      read: false,
      category: 'stock'
    },
    {
      id: '5',
      type: 'success',
      title: 'Vendor Added',
      message: 'New vendor "Toro Company" has been added to your system',
      time: '3 days ago',
      read: true,
      category: 'vendor'
    },
    {
      id: '6',
      type: 'info',
      title: 'System Update',
      message: 'WooCommerce sync completed successfully. 45 products updated.',
      time: '3 days ago',
      read: true,
      category: 'system'
    },
    {
      id: '7',
      type: 'error',
      title: 'Sync Error',
      message: 'WooCommerce API connection failed. Please check your credentials.',
      time: '5 days ago',
      read: true,
      category: 'system'
    },
    {
      id: '8',
      type: 'success',
      title: 'PO Approved',
      message: 'PO-1002 has been approved and sent to vendor Hunter Industries',
      time: '1 week ago',
      read: true,
      category: 'po'
    }
  ]);

  const handleMarkAsRead = (id: string) => {
    setNotifications(notifications.map(n => 
      n.id === id ? { ...n, read: true } : n
    ));
  };

  const handleMarkAllAsRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Are you sure you want to delete this notification?')) {
      setNotifications(notifications.filter(n => n.id !== id));
    }
  };

  const handleClearAll = () => {
    if (window.confirm('Are you sure you want to clear all notifications?')) {
      setNotifications([]);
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
        return <DocumentIcon size={20} color="#3b82f6" />;
    }
  };

  const filteredNotifications = notifications.filter(n => {
    const matchesReadFilter = filter === 'all' || (filter === 'unread' && !n.read);
    const matchesCategoryFilter = categoryFilter === 'all' || n.category === categoryFilter;
    return matchesReadFilter && matchesCategoryFilter;
  });

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="notifications-page">
      <div className="page-header">
        <div className="page-header-content">
          <div>
            <h1 className="page-title">
              <BellIcon size={28} color="#3b82f6" />
              Notifications
            </h1>
            <p className="page-subtitle">
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
            </p>
          </div>
          <div className="page-actions">
            <button className="btn btn-secondary" onClick={handleMarkAllAsRead}>
              <CheckIcon size={18} />
              <span className="btn-text">Mark all read</span>
            </button>
            <button className="btn btn-danger" onClick={handleClearAll}>
              <TrashIcon size={18} />
              <span className="btn-text">Clear all</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="notifications-filters">
        <div className="filter-group">
          <FilterIcon size={18} color="#64748b" />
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
      <div className="notifications-list-page">
        {filteredNotifications.length === 0 ? (
          <div className="empty-state">
            <BellIcon size={48} color="#475569" />
            <p>No notifications to display</p>
          </div>
        ) : (
          filteredNotifications.map(notification => (
            <div 
              key={notification.id} 
              className={`notification-card ${notification.read ? 'read' : 'unread'}`}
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
                      onClick={() => handleMarkAsRead(notification.id)}
                    >
                      Mark as read
                    </button>
                  )}
                  <button 
                    className="notification-action-btn delete"
                    onClick={() => handleDelete(notification.id)}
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
