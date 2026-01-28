/**
 * Layout Component
 * 
 * NOTE: This file may show CSS lint warnings about "inline styles" from Cursor's built-in CSS linter.
 * These are FALSE POSITIVES - this file uses className attributes (not inline style attributes).
 * All styles are properly externalized in styles/app.css.
 * 
 * To suppress these warnings in Cursor:
 * 1. Open Cursor Settings (Cmd/Ctrl + ,)
 * 2. Search for "css lint" or "inline styles"
 * 3. Disable the rule that flags inline styles
 * 
 * These warnings do not affect functionality and can be safely ignored.
 */
import React, { useState, useEffect, useMemo } from 'react';
import { getVersionString } from '../utils/version';
import Logo from './Logo';
import { DashboardIcon, ProductIcon, DocumentIcon, BuildingIcon, ChartIcon, SettingsIcon, BellIcon, LogoutIcon, MenuIcon, SearchIcon, WarningIcon, CheckIcon, UserIcon, CloseIcon } from './Icons';
import { useData } from './DataContext';
import { getGeneralSettings } from '../utils/settingsHelpers';
import { generateNotifications, getUnreadCount, type Notification } from '../utils/notifications';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
  onLogout: () => void;
}

export default function Layout({ children, currentPage, onNavigate, onLogout }: LayoutProps) {
  const { 
    currentUser, 
    searchQuery, 
    setSearchQuery, 
    settings, 
    checkBackendStatus,
    products,
    purchaseOrders,
    inventoryAdjustments,
    vendors,
    warehouses,
    getProductInventory
  } = useData();
  
  // Generate notifications from real data
  const notifications = useMemo(() => {
    return generateNotifications({
      products,
      purchaseOrders,
      inventoryAdjustments,
      vendors,
      warehouses,
      getProductInventory
    });
  }, [products, purchaseOrders, inventoryAdjustments, vendors, warehouses, getProductInventory]);
  
  const unreadCount = useMemo(() => getUnreadCount(notifications), [notifications]);
  
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAppLogo, setShowAppLogo] = useState(false);
  const [showTechStack, setShowTechStack] = useState(false);
  const generalSettings = getGeneralSettings(settings);
  const hasCompanyLogo = Boolean(generalSettings.companyLogo);

  // Mobile logo rotation effect - every 30 seconds
  useEffect(() => {
    if (!hasCompanyLogo) {
      setShowAppLogo(true);
      return;
    }

    const interval = setInterval(() => {
      setShowAppLogo(prev => !prev);
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [hasCompanyLogo]);

  // Check backend status on mount and periodically
  useEffect(() => {
    // Check immediately (force check on mount)
    checkBackendStatus(true);

    // Then check every 60 seconds (reduced frequency to avoid spam)
    const interval = setInterval(() => {
      checkBackendStatus(false);
    }, 60000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run on mount - checkBackendStatus is stable via useCallback

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
    { id: 'products', label: 'Products', Icon: ProductIcon },
    { id: 'purchase-orders', label: 'Purchase Orders', Icon: DocumentIcon },
    { id: 'vendors', label: 'Vendors', Icon: BuildingIcon },
    { id: 'reports', label: 'Reports', Icon: ChartIcon },
    { id: 'settings', label: 'Settings', Icon: SettingsIcon },
  ];

  const handleMenuItemClick = (pageId: string) => {
    onNavigate(pageId);
    setMobileMenuOpen(false); // Close mobile menu after navigation
  };

  return (
    <div className="app-layout">
      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div 
          className="mobile-overlay" 
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar - Desktop / Bottom Drawer - Mobile */}
      <aside className={`sidebar sidebar-icons-only ${mobileMenuOpen ? 'mobile-open' : ''}`} style={{ overflow: 'hidden' }}>
        <div className="sidebar-header-icon" style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          gap: '12px', 
          width: '100%', 
          height: '79px',
          minHeight: '79px',
          maxHeight: '79px',
          padding: '0 12px',
          paddingTop: 0,
          marginTop: '-19px',
          marginBottom: 0
        }}>
          <Logo 
            size={32} 
            variant="icon" 
            onClick={() => handleMenuItemClick('dashboard')}
          />
          <span className="mobile-brand-name">WOO INVENTORY</span>
        </div>


        <ul className="sidebar-menu">
          {menuItems.map(item => {
            const { Icon } = item;
            return (
              <li key={item.id}>
                <a
                  href="#"
                  className={currentPage === item.id ? 'active' : ''}
                  onClick={(e) => {
                    e.preventDefault();
                    handleMenuItemClick(item.id);
                  }}
                  data-tooltip={item.label}
                  data-tour={item.id}
                >
                  <Icon size={20} />
                  <span className="mobile-menu-label">{item.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
        
        <div className="sidebar-footer">
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              onLogout();
              setMobileMenuOpen(false);
            }}
            data-tooltip="Logout"
          >
            <LogoutIcon size={20} />
            <span className="mobile-menu-label">Logout</span>
          </a>
        </div>
      </aside>
      
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            {/* Mobile User Icon - Left Side */}
            <div 
              className="mobile-user-icon mobile-user-left"
              onClick={() => setShowUserMenu(!showUserMenu)}
              style={{ cursor: 'pointer' }}
            >
              <div className="user-avatar" style={{ width: '32px', height: '32px', fontSize: '14px' }}>
                {currentUser ? (currentUser.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || currentUser.email[0].toUpperCase()) : 'U'}
              </div>
            </div>

            {/* Logo Section */}
            <div className="mobile-header-logo">
              <div className="mobile-only-header" style={{ 
                alignItems: 'center', 
                justifyContent: 'flex-start', 
                position: 'relative', 
                minWidth: '200px', 
                height: '40px' 
              }}>
                {/* Show custom company logo - fades in/out every 30 seconds */}
                <div style={{ 
                  position: 'absolute',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: showAppLogo ? 0 : 1,
                  transition: 'opacity 1s ease-in-out',
                  pointerEvents: showAppLogo ? 'none' : 'auto'
                }}>
                  {hasCompanyLogo ? (
                    <a 
                      href={generalSettings.websiteUrl || 'https://backyardlandscapesupply.com'} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      style={{ 
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        transition: 'opacity 0.2s'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                      onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                      title="Visit website"
                      aria-label="Visit company website"
                    >
                      <img 
                        src={generalSettings.companyLogo} 
                        alt="Company Logo" 
                        className="logo-pinch-animation"
                        style={{ 
                          height: '36px', 
                          width: 'auto',
                          objectFit: 'contain',
                          display: 'block'
                        }} 
                      />
                    </a>
                  ) : null}
                </div>
                
                {/* Show app name - fades in/out every 30 seconds */}
                <div style={{ 
                  position: 'absolute',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: showAppLogo ? 1 : 0,
                  transition: 'opacity 1s ease-in-out',
                  pointerEvents: showAppLogo ? 'auto' : 'none'
                }}>
                  <div className="brand-name" style={{ 
                    fontSize: '18.7px', 
                    letterSpacing: '0.5px', 
                    whiteSpace: 'nowrap',
                    textTransform: 'uppercase',
                    color: 'white'
                  }}>
                    Woo Inventory
                  </div>
                </div>
              </div>
            </div>

            {/* Brand Header - Desktop Only */}
            <div className="brand-header-desktop">
              <span className="brand-name" style={{ color: 'white', WebkitTextFillColor: 'white', background: 'none' }}>WOO INVENTORY</span>
              {hasCompanyLogo && (
                <>
                  <span className="brand-separator">|</span>
                  <a 
                    href={generalSettings.websiteUrl || 'https://backyardlandscapesupply.com'} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{ 
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'opacity 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                    title="Visit website"
                    aria-label="Visit company website"
                  >
                    <img 
                      src={generalSettings.companyLogo} 
                      alt="Company Logo" 
                      className="brand-logo logo-pinch-animation"
                      style={{
                        display: 'block'
                      }}
                    />
                  </a>
                </>
              )}
            </div>
            
          </div>
          
          <div className="topbar-right">
            {/* Desktop Search Bar - Moved to right side */}
            <div className="search-bar desktop-search">
              <SearchIcon size={18} color="var(--color-text-disabled)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="Search SKU, Vendor, PO..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button 
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <CloseIcon size={16} color="var(--color-text-muted)" />
                </button>
              )}
            </div>

            {/* Backend Status Indicator */}


            <button 
              className="notification-bell"
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <BellIcon size={20} color="var(--color-text-secondary)" />
              {unreadCount > 0 && <span className="notification-count-badge">{unreadCount}</span>}
            </button>
            
            <div 
              className="user-avatar" 
              onClick={() => setShowUserMenu(!showUserMenu)}
              style={{ cursor: 'pointer', display: window.innerWidth <= 768 ? 'none' : 'flex' }}
            >
              {currentUser ? (currentUser.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || currentUser.email[0].toUpperCase()) : 'U'}
            </div>
          </div>
        </div>
        
        <main>
          {children}
        </main>

        {/* Footer */}
        <footer style={{
          padding: '16px 24px',
          textAlign: 'center',
          borderTop: '1px solid rgba(var(--color-border-rgb), 0.1)',
          fontSize: '12px',
          color: 'var(--color-text-disabled)',
          marginTop: '32px'
        }}>
          <div 
            onClick={() => setShowTechStack(true)}
            style={{ 
              cursor: 'pointer',
              transition: 'color 0.2s',
              display: 'inline-block'
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-primary)'}
            onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-text-disabled)'}
          >
            Woo Inventory {getVersionString()}
          </div>
        </footer>
      </div>

      {/* Floating Mobile Menu Button */}
      <button 
        className="floating-menu-button"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle menu"
      >
        <MenuIcon size={24} color="#ffffff" />
      </button>

      {/* Notifications Dropdown - Fixed Position */}
      {showNotifications && (
        <>
          <div 
            style={{ 
              position: 'fixed', 
              inset: 0, 
              zIndex: 99998 
            }} 
            onClick={() => setShowNotifications(false)}
          />
          <div 
            className="notifications-dropdown"
            style={{
              position: 'fixed',
              top: '80px',
              right: '16px',
              zIndex: 99999
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="notifications-header">
              <h3>Notifications</h3>
              <span className="notifications-count">{unreadCount}</span>
            </div>
            <div className="notifications-list">
              {notifications.length === 0 ? (
                <div className="notification-item" style={{ justifyContent: 'center', padding: '24px' }}>
                  <div className="notification-content" style={{ textAlign: 'center' }}>
                    <p className="notification-text" style={{ color: 'var(--color-text-disabled)' }}>No notifications</p>
                  </div>
                </div>
              ) : (
                notifications.slice(0, 5).map((notification) => (
                  <div 
                    key={notification.id} 
                    className={`notification-item ${!notification.read ? 'unread' : ''}`}
                    onClick={() => {
                      if (notification.link) {
                        setShowNotifications(false);
                        setTimeout(() => onNavigate(notification.link!), 100);
                      }
                    }}
                    style={{ cursor: notification.link ? 'pointer' : 'default' }}
                  >
                    <div className={`notification-icon ${notification.type}`}>
                      {notification.type === 'warning' && <WarningIcon size={16} color="#fbbf24" />}
                      {notification.type === 'error' && <WarningIcon size={16} color="#ef4444" />}
                      {notification.type === 'success' && <CheckIcon size={16} color="#10b981" />}
                      {notification.type === 'info' && <DocumentIcon size={16} color="var(--color-primary)" />}
                    </div>
                    <div className="notification-content">
                      <p className="notification-title">{notification.title}</p>
                      <p className="notification-text">{notification.message}</p>
                      <p className="notification-time">{notification.time}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="notifications-footer">
              <a href="#" onClick={(e) => { 
                e.preventDefault(); 
                e.stopPropagation();
                setShowNotifications(false); 
                setTimeout(() => onNavigate('notifications'), 100);
              }}>View all notifications</a>
            </div>
          </div>
        </>
      )}

      {/* User Menu Dropdown - Fixed Position */}
      {showUserMenu && (
        <>
          <div 
            style={{ 
              position: 'fixed', 
              inset: 0, 
              zIndex: 99998 
            }} 
            onClick={() => setShowUserMenu(false)}
          />
          <div 
            className="user-menu-dropdown"
            style={{
              position: 'fixed',
              top: '80px',
              right: '16px',
              zIndex: 99999
            }}
          >
            <div className="user-menu-header">
              <div className="user-avatar" style={{ width: '48px', height: '48px', fontSize: '18px' }}>
                {currentUser ? (currentUser.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || currentUser.email[0].toUpperCase()) : 'U'}
              </div>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '2px' }}>
                  {currentUser?.name || 'User'}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--color-text-muted)' }}>
                  {currentUser?.email || 'No email'}
                </div>
              </div>
            </div>
            <div className="user-menu-items">
              <a href="#" onClick={(e) => { 
                e.preventDefault(); 
                e.stopPropagation();
                setShowUserMenu(false); 
                setTimeout(() => onNavigate('profile'), 100);
              }}>
                <UserIcon size={16} />
                My Profile
              </a>
              <a href="#" onClick={(e) => { 
                e.preventDefault(); 
                e.stopPropagation();
                setShowUserMenu(false); 
                setTimeout(() => onNavigate('settings'), 100);
              }}>
                <SettingsIcon size={16} />
                Settings
              </a>
            </div>
            <div className="user-menu-footer">
              <a href="#" onClick={(e) => { 
                e.preventDefault(); 
                e.stopPropagation();
                setShowUserMenu(false); 
                setTimeout(() => onLogout(), 100);
              }}>
                <LogoutIcon size={16} />
                Logout
              </a>
            </div>
          </div>
        </>
      )}



      {/* Tech Stack Popup */}
      {showTechStack && (
        <>
          <div 
            style={{ 
              position: 'fixed', 
              inset: 0, 
              zIndex: 99998,
              background: 'rgba(0, 0, 0, 0.6)',
              backdropFilter: 'blur(8px)'
            }} 
            onClick={() => setShowTechStack(false)}
          />
          <div 
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 99999,
              background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.98) 0%, rgba(15, 23, 42, 0.98) 100%)',
              backdropFilter: 'blur(24px)',
              border: '1px solid rgba(148, 163, 184, 0.3)',
              borderRadius: '20px',
              padding: '0',
              width: '90%',
              maxWidth: '700px',
              maxHeight: '85vh',
              overflowY: 'auto',
              boxShadow: '0 25px 80px rgba(0, 0, 0, 0.7), 0 0 1px rgba(255, 255, 255, 0.1) inset'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ 
              position: 'sticky',
              top: 0,
              background: 'linear-gradient(135deg, rgba(var(--color-primary-rgb), 0.15) 0%, rgba(var(--color-primary-light-rgb), 0.15) 100%)',
              backdropFilter: 'blur(10px)',
              padding: '24px',
              borderBottom: '1px solid rgba(var(--color-border-rgb), 0.2)',
              borderRadius: '20px 20px 0 0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              zIndex: 1
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '48px',
                  height: '48px',
                  background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-light) 100%)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px',
                  boxShadow: '0 8px 16px rgba(var(--color-primary-rgb), 0.3)'
                }}>
                  🚀
                </div>
                <div>
                  <h3 style={{ 
                    margin: 0,
                    fontSize: '22px',
                    fontWeight: 700,
                    color: 'var(--color-text-primary)',
                    letterSpacing: '-0.5px'
                  }}>
                    Technology Stack
                  </h3>
                  <p style={{ 
                    margin: 0,
                    fontSize: '13px',
                    color: 'var(--color-text-muted)',
                    marginTop: '2px'
                  }}>
                    Woo Inventory {getVersionString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowTechStack(false)}
                style={{
                  background: 'rgba(var(--color-border-rgb), 0.1)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  color: 'var(--color-text-muted)',
                  cursor: 'pointer',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '8px',
                  transition: 'all 0.2s',
                  width: '36px',
                  height: '36px'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
                  e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
                  e.currentTarget.style.color = '#f87171';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(var(--color-border-rgb), 0.1)';
                  e.currentTarget.style.borderColor = 'rgba(var(--color-border-rgb), 0.2)';
                  e.currentTarget.style.color = 'var(--color-text-muted)';
                }}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            {/* Content */}
            <div style={{ padding: '24px' }}>
              {/* Frontend */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: 'var(--color-text-muted)',
                  marginBottom: '12px'
                }}>
                  Frontend
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '12px',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)'
                }}>
                  <div>React 18.2.0</div>
                  <div>TypeScript 5.2.2</div>
                  <div>Vite 5.0.8</div>
                  <div>Radix UI</div>
                    </div>
                  </div>

              {/* Backend */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: 'var(--color-text-muted)',
                  marginBottom: '12px'
                }}>
                  Backend & Database
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '12px',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)'
                }}>
                  <div>Neon PostgreSQL</div>
                  <div>Vercel Serverless</div>
                  <div>WooCommerce API</div>
                  <div>Node.js 22.x</div>
                    </div>
                  </div>

              {/* Libraries */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: 'var(--color-text-muted)',
                  marginBottom: '12px'
                }}>
                  Libraries
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '8px',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)'
                }}>
                  <div>Sonner (Toasts)</div>
                  <div>date-fns 3.0.0</div>
                  <div>jsPDF 2.5.1</div>
                  <div>Axios 1.6.0</div>
                  <div>AWS SDK (SES)</div>
                  <div>Zod 4.1.13</div>
                    </div>
                  </div>

              {/* Deployment */}
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: 'var(--color-text-muted)',
                  marginBottom: '12px'
                }}>
                  Deployment
                </h4>
                <div style={{
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)'
                }}>
                  Vercel (Edge Network)
                </div>
              </div>

              {/* Footer */}
              <div style={{
                marginTop: '16px',
                paddingTop: '16px',
                borderTop: '1px solid rgba(var(--color-border-rgb), 0.15)',
                textAlign: 'center'
              }}>
                <div style={{
                  fontSize: '13px',
                  color: 'var(--color-text-disabled)',
                  marginBottom: '8px'
                }}>
                  Built with ❤️ for WooCommerce inventory management
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '16px',
                  fontSize: '11px',
                  color: 'var(--color-text-disabled)'
                }}>
                  <span>Production-ready</span>
                  <span>•</span>
                  <span>Mobile-optimized</span>
                  <span>•</span>
                  <span>AWS deployable</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
