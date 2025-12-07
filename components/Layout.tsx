import React, { useState, useEffect } from 'react';
import { getVersionString } from '../utils/version';
import Logo from './Logo';
import { DashboardIcon, ProductIcon, DocumentIcon, BuildingIcon, ChartIcon, SettingsIcon, BellIcon, LogoutIcon, MenuIcon, SearchIcon, WarningIcon, CheckIcon, UserIcon, CloseIcon } from './Icons';
import { useData } from './DataContext';
import { getGeneralSettings } from '../utils/settingsHelpers';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: string;
  onNavigate: (page: string) => void;
  onLogout: () => void;
}

export default function Layout({ children, currentPage, onNavigate, onLogout }: LayoutProps) {
  const { currentUser, searchQuery, setSearchQuery, settings, checkBackendStatus } = useData();
  const [notifications] = useState(3);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAppLogo, setShowAppLogo] = useState(false);
  const [showTechStack, setShowTechStack] = useState(false);

  // Mobile logo rotation effect - every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setShowAppLogo(prev => !prev);
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, []);

  // Check backend status on mount and periodically
  useEffect(() => {
    // Check immediately
    checkBackendStatus();

    // Then check every 30 seconds
    const interval = setInterval(() => {
      checkBackendStatus();
    }, 30000);

    return () => clearInterval(interval);
  }, [checkBackendStatus]);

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
          height: '70px',
          minHeight: '70px',
          maxHeight: '70px',
          padding: '0 12px',
          paddingTop: 0,
          marginTop: '-20px',
          marginBottom: 0
        }}>
          <Logo size={32} variant="icon" websiteUrl={getGeneralSettings(settings).websiteUrl} />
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
        <div className="topbar" style={{ height: '70px', maxHeight: '70px', minHeight: '70px', overflow: 'hidden', padding: '0 16px' }}>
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

          <div className="topbar-left">
            <button
              className="menu-toggle desktop-menu-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              <MenuIcon size={20} color="#cbd5e1" />
            </button>

            {/* Logo Section */}
            <div className="mobile-header-logo">
              <div className="mobile-only-header" style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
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
                  {getGeneralSettings(settings).companyLogo ? (
                    <a 
                      href={getGeneralSettings(settings).websiteUrl || 'https://backyardlandscapesupply.com'} 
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
                        src={getGeneralSettings(settings).companyLogo} 
                        alt="Company Logo" 
                        style={{ 
                          height: '36px', 
                          width: 'auto',
                          objectFit: 'contain',
                          display: 'block'
                        }} 
                      />
                    </a>
                  ) : (
                    <Logo size={36} variant="icon" websiteUrl={getGeneralSettings(settings).websiteUrl} />
                  )}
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
                    fontSize: '17px', 
                    letterSpacing: '0.5px', 
                    whiteSpace: 'nowrap'
                  }}>
                    Woo Inventory
                  </div>
                </div>
              </div>
            </div>

            {/* Brand Header - Desktop Only */}
            <div className="brand-header-desktop">
              <span className="brand-name">WOO INVENTORY</span>
              {getGeneralSettings(settings).companyLogo && (
                <>
                  <span className="brand-separator">|</span>
                  <a 
                    href={getGeneralSettings(settings).websiteUrl || 'https://backyardlandscapesupply.com'} 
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
                      src={getGeneralSettings(settings).companyLogo} 
                      alt="Company Logo" 
                      className="brand-logo"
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
              <SearchIcon size={18} color="#64748b" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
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
                  <CloseIcon size={16} color="#94a3b8" />
                </button>
              )}
            </div>

            {/* Backend Status Indicator */}


            <button 
              className="notification-bell"
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <BellIcon size={20} color="#cbd5e1" />
              {notifications > 0 && <span className="notification-count-badge">{notifications}</span>}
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
          borderTop: '1px solid rgba(148, 163, 184, 0.1)',
          background: 'rgba(15, 23, 42, 0.4)',
          backdropFilter: 'blur(10px)',
          fontSize: '12px',
          color: '#64748b',
          marginTop: '32px'
        }}>
          <div 
            onClick={() => setShowTechStack(true)}
            style={{ 
              cursor: 'pointer',
              transition: 'color 0.2s',
              display: 'inline-block'
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = '#3b82f6'}
            onMouseLeave={(e) => e.currentTarget.style.color = '#64748b'}
          >
            Woo Inventory {getVersionString()}
          </div>
          <div style={{ fontSize: '11px', marginTop: '4px', opacity: 0.7 }}>
            © {new Date().getFullYear()} All rights reserved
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
              <span className="notifications-count">{notifications}</span>
            </div>
            <div className="notifications-list">
              <div className="notification-item">
                <div className="notification-icon warning">
                  <WarningIcon size={16} color="#fbbf24" />
                </div>
                <div className="notification-content">
                  <p className="notification-title">Low Stock Alert</p>
                  <p className="notification-text">3 products below reorder level</p>
                  <p className="notification-time">2 hours ago</p>
                </div>
              </div>
              <div className="notification-item">
                <div className="notification-icon success">
                  <CheckIcon size={16} color="#10b981" />
                </div>
                <div className="notification-content">
                  <p className="notification-title">PO Received</p>
                  <p className="notification-text">PO-1001 marked as received</p>
                  <p className="notification-time">5 hours ago</p>
                </div>
              </div>
              <div className="notification-item">
                <div className="notification-icon info">
                  <DocumentIcon size={16} color="#3b82f6" />
                </div>
                <div className="notification-content">
                  <p className="notification-title">New PO Created</p>
                  <p className="notification-text">PO-1003 created for Rachio</p>
                  <p className="notification-time">1 day ago</p>
                </div>
              </div>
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
                <div style={{ fontWeight: 600, color: '#f1f5f9', marginBottom: '2px' }}>
                  {currentUser?.name || 'User'}
                </div>
                <div style={{ fontSize: '13px', color: '#94a3b8' }}>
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
              background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
              backdropFilter: 'blur(10px)',
              padding: '24px',
              borderBottom: '1px solid rgba(148, 163, 184, 0.2)',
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
                  background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px',
                  boxShadow: '0 8px 16px rgba(59, 130, 246, 0.3)'
                }}>
                  🚀
                </div>
                <div>
                  <h3 style={{ 
                    margin: 0,
                    fontSize: '22px',
                    fontWeight: 700,
                    color: '#f1f5f9',
                    letterSpacing: '-0.5px'
                  }}>
                    Technology Stack
                  </h3>
                  <p style={{ 
                    margin: 0,
                    fontSize: '13px',
                    color: '#94a3b8',
                    marginTop: '2px'
                  }}>
                    Woo Inventory {getVersionString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowTechStack(false)}
                style={{
                  background: 'rgba(148, 163, 184, 0.1)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  color: '#94a3b8',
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
                  e.currentTarget.style.background = 'rgba(148, 163, 184, 0.1)';
                  e.currentTarget.style.borderColor = 'rgba(148, 163, 184, 0.2)';
                  e.currentTarget.style.color = '#94a3b8';
                }}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            {/* Content */}
            <div style={{ padding: '24px' }}>
              {/* Frontend Section */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{ 
                    width: '4px', 
                    height: '16px', 
                    background: 'linear-gradient(180deg, #3b82f6 0%, #8b5cf6 100%)',
                    borderRadius: '2px'
                  }} />
                  Frontend
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: '12px'
                }}>
                  <div style={{
                    padding: '16px',
                    background: 'rgba(59, 130, 246, 0.08)',
                    border: '1px solid rgba(59, 130, 246, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>⚛️</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          React 18.2
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(59, 130, 246, 0.3)',
                            border: '1px solid rgba(59, 130, 246, 0.4)',
                            borderRadius: '4px',
                            color: '#93c5fd'
                          }}>CORE</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          Modern UI framework with hooks and functional components
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • Component-based architecture<br/>
                          • State management with Context API<br/>
                          • Optimized rendering performance
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{
                    padding: '16px',
                    background: 'rgba(59, 130, 246, 0.08)',
                    border: '1px solid rgba(59, 130, 246, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(59, 130, 246, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>📘</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          TypeScript 5.2
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(59, 130, 246, 0.3)',
                            border: '1px solid rgba(59, 130, 246, 0.4)',
                            borderRadius: '4px',
                            color: '#93c5fd'
                          }}>STRICT</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          Type-safe development with full type checking
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • Strict mode enabled<br/>
                          • Interface-driven design<br/>
                          • Compile-time error detection
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Backend & Infrastructure */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{ 
                    width: '4px', 
                    height: '16px', 
                    background: 'linear-gradient(180deg, #10b981 0%, #059669 100%)',
                    borderRadius: '2px'
                  }} />
                  Backend & Database
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: '12px'
                }}>
                  <div style={{
                    padding: '16px',
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(16, 185, 129, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(16, 185, 129, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>🗄️</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          Supabase
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(16, 185, 129, 0.3)',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            borderRadius: '4px',
                            color: '#6ee7b7'
                          }}>BaaS</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          PostgreSQL database with real-time capabilities
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • Row Level Security (RLS) policies<br/>
                          • Authentication & user management<br/>
                          • RESTful API with auto-generated types
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{
                    padding: '16px',
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(16, 185, 129, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(16, 185, 129, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>🛒</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          WooCommerce API
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(16, 185, 129, 0.3)',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            borderRadius: '4px',
                            color: '#6ee7b7'
                          }}>REST</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          Direct integration with WooCommerce stores
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • Product sync & inventory updates<br/>
                          • Serverless proxy functions<br/>
                          • OAuth authentication support
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Build & Deployment */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{ 
                    width: '4px', 
                    height: '16px', 
                    background: 'linear-gradient(180deg, #8b5cf6 0%, #6366f1 100%)',
                    borderRadius: '2px'
                  }} />
                  Build & Deployment
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: '12px'
                }}>
                  <div style={{
                    padding: '16px',
                    background: 'rgba(139, 92, 246, 0.08)',
                    border: '1px solid rgba(139, 92, 246, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(139, 92, 246, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(139, 92, 246, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>⚡</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          Vite 5.0
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(139, 92, 246, 0.3)',
                            border: '1px solid rgba(139, 92, 246, 0.4)',
                            borderRadius: '4px',
                            color: '#c4b5fd'
                          }}>FAST</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          Next-generation frontend build tool
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • Lightning-fast HMR (Hot Module Replacement)<br/>
                          • Optimized production builds<br/>
                          • Native ES modules support
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{
                    padding: '16px',
                    background: 'rgba(139, 92, 246, 0.08)',
                    border: '1px solid rgba(139, 92, 246, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(139, 92, 246, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(139, 92, 246, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>▲</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          Vercel
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(139, 92, 246, 0.3)',
                            border: '1px solid rgba(139, 92, 246, 0.4)',
                            borderRadius: '4px',
                            color: '#c4b5fd'
                          }}>EDGE</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          Global edge network deployment platform
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • Serverless functions for API proxying<br/>
                          • Automatic HTTPS & CDN<br/>
                          • Zero-config deployments
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Design & UX */}
              <div style={{ marginBottom: '16px' }}>
                <h4 style={{ 
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{ 
                    width: '4px', 
                    height: '16px', 
                    background: 'linear-gradient(180deg, #ec4899 0%, #d946ef 100%)',
                    borderRadius: '2px'
                  }} />
                  Design & Styling
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: '12px'
                }}>
                  <div style={{
                    padding: '16px',
                    background: 'rgba(236, 72, 153, 0.08)',
                    border: '1px solid rgba(236, 72, 153, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(236, 72, 153, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(236, 72, 153, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>💎</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          Pure CSS
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(236, 72, 153, 0.3)',
                            border: '1px solid rgba(236, 72, 153, 0.4)',
                            borderRadius: '4px',
                            color: '#f9a8d4'
                          }}>CUSTOM</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          100% vanilla CSS with glassmorphism effects
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • No framework dependencies (Tailwind-free)<br/>
                          • Liquid glass/glassmorphic design system<br/>
                          • Dark mode optimized with blur effects
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{
                    padding: '16px',
                    background: 'rgba(236, 72, 153, 0.08)',
                    border: '1px solid rgba(236, 72, 153, 0.25)',
                    borderRadius: '12px',
                    transition: 'all 0.3s',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(236, 72, 153, 0.12)';
                    e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.4)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(236, 72, 153, 0.08)';
                    e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.25)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <span style={{ fontSize: '28px', lineHeight: 1 }}>🎨</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '16px', 
                          fontWeight: 600, 
                          color: '#f1f5f9',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}>
                          Custom Icons
                          <span style={{
                            fontSize: '10px',
                            padding: '2px 6px',
                            background: 'rgba(236, 72, 153, 0.3)',
                            border: '1px solid rgba(236, 72, 153, 0.4)',
                            borderRadius: '4px',
                            color: '#f9a8d4'
                          }}>SVG</span>
                        </div>
                        <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '8px' }}>
                          Professional flat SVG icon system
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                          • 90+ custom-designed icons<br/>
                          • Fully scalable vector graphics<br/>
                          • Consistent design language
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Features */}
              <div style={{
                padding: '16px',
                background: 'rgba(148, 163, 184, 0.05)',
                border: '1px solid rgba(148, 163, 184, 0.15)',
                borderRadius: '12px',
                marginBottom: '16px'
              }}>
                <h4 style={{ 
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  marginBottom: '12px'
                }}>
                  Additional Libraries
                </h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '8px',
                  fontSize: '12px',
                  color: '#cbd5e1'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: '#10b981' }}>✓</span> Sonner (Toasts)
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: '#10b981' }}>✓</span> date-fns
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: '#10b981' }}>✓</span> jsPDF
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: '#10b981' }}>✓</span> Axios
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: '#10b981' }}>✓</span> Web Speech API
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: '#10b981' }}>✓</span> ShadCN UI
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div style={{
                marginTop: '16px',
                paddingTop: '16px',
                borderTop: '1px solid rgba(148, 163, 184, 0.15)',
                textAlign: 'center'
              }}>
                <div style={{
                  fontSize: '13px',
                  color: '#64748b',
                  marginBottom: '8px'
                }}>
                  Built with ❤️ for WooCommerce inventory management
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '16px',
                  fontSize: '11px',
                  color: '#475569'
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
