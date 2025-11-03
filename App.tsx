import React, { useState, useEffect } from 'react';
import './styles/app.css';
import './styles/toast.css';
import { Toaster } from 'sonner';
import { DataProvider, useData } from './components/DataContext';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './components/Login';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Products from './components/Products';
import PurchaseOrders from './components/PurchaseOrders';
import Vendors from './components/Vendors';
import Reports from './components/Reports';
import Settings from './components/Settings';
import Notifications from './components/Notifications';
import UserProfile from './components/UserProfile';
import AppTour from './components/AppTour';
import { getSession, clearSession, refreshSession } from './utils/storage';
import { getWooCommerceSettings } from './utils/settingsHelpers';
import { logDemoInfo } from './utils/resetDemo';

// Separate component to access useData
function AppContent() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    // Check session validity on initial load
    return getSession() !== null;
  });
  const [currentPage, setCurrentPage] = useState('dashboard');
  const { syncFromWooCommerce, lastSyncTime, checkBackendStatus, settings, setCurrentUser, users, addUser } = useData();
  const [hasInitialSync, setHasInitialSync] = useState(false);
  const [showTour, setShowTour] = useState(false);

  // Re-check session on mount (handles hot reloads)
  useEffect(() => {
    const session = getSession();
    if (session !== null && !isAuthenticated) {
      setIsAuthenticated(true);
    }
  }, []);

  // Check if tour should be shown on first login
  useEffect(() => {
    if (isAuthenticated) {
      const tourCompleted = localStorage.getItem('tour_completed');
      if (!tourCompleted) {
        // Show tour after a short delay to let the UI settle
        setTimeout(() => {
          setShowTour(true);
        }, 1000);
      }
    }
  }, [isAuthenticated]);

  // Session timeout - check every minute
  useEffect(() => {
    if (!isAuthenticated) return;

    const checkSession = () => {
      if (getSession() === null) {
        setIsAuthenticated(false);
        alert('Your session has expired. Please log in again.');
      }
    };

    const interval = setInterval(checkSession, 60 * 1000); // Check every minute
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // Refresh session on user activity
  useEffect(() => {
    if (!isAuthenticated) return;

    const refreshOnActivity = () => {
      refreshSession();
    };

    window.addEventListener('mousedown', refreshOnActivity);
    window.addEventListener('keydown', refreshOnActivity);
    window.addEventListener('scroll', refreshOnActivity);

    return () => {
      window.removeEventListener('mousedown', refreshOnActivity);
      window.removeEventListener('keydown', refreshOnActivity);
      window.removeEventListener('scroll', refreshOnActivity);
    };
  }, [isAuthenticated]);

  // Daily auto-sync: Check every hour if 24 hours have passed
  useEffect(() => {
    if (!isAuthenticated) return;

    const checkDailySync = async () => {
      if (!lastSyncTime) return;
      
      const now = new Date();
      const hoursSinceLastSync = (now.getTime() - lastSyncTime.getTime()) / (1000 * 60 * 60);
      
      // If more than 24 hours have passed, sync
      if (hoursSinceLastSync >= 24) {
        console.log('Auto-sync interval reached, checking backend status...');
        
        // Check if backend is available before attempting sync
        const isBackendRunning = await checkBackendStatus();
        
        if (!isBackendRunning) {
          // Backend not running - skip sync silently (status shown in UI)
          return;
        }
        
        // Check if WooCommerce is configured
        const wooConfig = getWooCommerceSettings(settings);
        if (!wooConfig.storeUrl || !wooConfig.consumerKey) {
          // WooCommerce not configured - skip sync silently
          return;
        }
        
        console.log('✅ Backend is running, starting auto-sync...');
        syncFromWooCommerce().catch(err => {
          // Silently fail auto-sync - don't annoy user with errors
          console.warn('Auto-sync failed (will retry next interval):', err?.message || err);
        });
      }
    };

    // Check immediately
    checkDailySync();

    // Then check every hour
    const interval = setInterval(checkDailySync, 60 * 60 * 1000); // 1 hour

    return () => clearInterval(interval);
  }, [isAuthenticated, lastSyncTime, syncFromWooCommerce, checkBackendStatus, settings]);

  // Auto-sync on login and page load
  useEffect(() => {
    if (isAuthenticated && !hasInitialSync) {
      setHasInitialSync(true);
      
      // Log demo info to console
      logDemoInfo();
      
      // Run auto-sync if enabled in settings
      const runAutoSync = async () => {
        const wooConfig = getWooCommerceSettings(settings);
        // Check if WooCommerce auto-sync is enabled
        if (!wooConfig.autoSync) {
          console.log('Auto-sync is disabled in settings');
          return;
        }
        
        // Check if WooCommerce is configured
        if (!wooConfig.storeUrl || !wooConfig.consumerKey || !wooConfig.consumerSecret) {
          console.log('WooCommerce not configured, skipping auto-sync');
          
          // Check if this is first login (no products or vendors yet)
          const hasData = localStorage.getItem('inventory_products') || localStorage.getItem('inventory_vendors');
          if (!hasData) {
            // Show welcome message for first-time users
            import('sonner').then(({ toast }) => {
              toast.info('Welcome to Woo Inventory', {
                description: 'Start by adding products or configure WooCommerce in Settings to sync your store.',
                duration: 8000
              });
            });
          }
          return;
        }
        
        // Check if backend is available before attempting sync
        console.log('Auto-sync enabled, checking backend status...');
        const isBackendRunning = await checkBackendStatus();
        
        if (!isBackendRunning) {
          console.log('Backend not running, skipping auto-sync');
          return;
        }
        
        // Run sync
        console.log('✅ Backend is running, starting auto-sync on login/page load...');
        try {
          await syncFromWooCommerce();
          import('sonner').then(({ toast }) => {
            toast.success('WooCommerce Synced', {
              description: 'Products updated from your store',
              duration: 3000
            });
          });
        } catch (err: any) {
          // Silently log error - don't annoy user on login
          console.warn('Auto-sync failed on login:', err?.message || err);
        }
      };
      
      // Run auto-sync after a short delay to avoid blocking login UI
      setTimeout(runAutoSync, 1000);
    }
  }, [isAuthenticated, hasInitialSync, settings, syncFromWooCommerce, checkBackendStatus]);

  // FORCE Cmd+A / Ctrl+A to work by implementing it ourselves
  useEffect(() => {
    const forceSelectAll = (e: KeyboardEvent) => {
      // Check for Cmd+A (Mac) or Ctrl+A (Windows/Linux)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        const target = e.target as HTMLInputElement | HTMLTextAreaElement;
        
        // For input and textarea elements, programmatically select all text
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
          // Stop the event from being blocked by anything else
          e.stopPropagation();
          e.stopImmediatePropagation();
          
          // Programmatically select all text in the field
          setTimeout(() => {
            try {
              // First try the simple select() method which works on most inputs
              target.select();
              
              // For inputs that support setSelectionRange (text, password, search, tel, url)
              // Skip email, number, date, etc. as they don't support setSelectionRange
              if (target.tagName === 'TEXTAREA' || 
                  (target.tagName === 'INPUT' && 
                   ['text', 'password', 'search', 'tel', 'url'].includes((target as HTMLInputElement).type))) {
                if (target.value) {
                  target.setSelectionRange(0, target.value.length);
                }
              }
            } catch (err) {
              // If any method fails, at least we tried select()
              console.debug('Selection fallback:', err);
            }
          }, 0);
          
          return;
        }
      }
    };

    // Use capture phase and run before anything else
    document.addEventListener('keydown', forceSelectAll, {
      capture: true
    });

    return () => {
      document.removeEventListener('keydown', forceSelectAll, {
        capture: true
      });
    };
  }, []);

  // Make toasts clickable to dismiss
  useEffect(() => {
    const handleToastClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const toastElement = target.closest('[data-sonner-toast]');
      
      if (toastElement) {
        const toastId = toastElement.getAttribute('data-toast-id');
        if (toastId) {
          import('sonner').then(({ toast }) => {
            toast.dismiss(toastId);
          });
        } else {
          // Dismiss all toasts if no specific ID
          import('sonner').then(({ toast }) => {
            toast.dismiss();
          });
        }
      }
    };

    document.addEventListener('click', handleToastClick);
    return () => document.removeEventListener('click', handleToastClick);
  }, []);

  const handleLogin = async (email: string, password: string, keepSignedIn: boolean = false) => {
    // In production, integrate with AWS Cognito
    // Test credentials: admin@wooinventory.com / Demo123!
    console.log('Login attempt:', email);
    
    // Trim whitespace from inputs
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();
    
    // Check demo admin account (case-insensitive email)
    const isAdminLogin = trimmedEmail === 'admin@wooinventory.com' && trimmedPassword === 'Demo123!';
    
    // Check registered demo users
    const demoUsers = JSON.parse(localStorage.getItem('demo_user_credentials') || '[]');
    const registeredUser = demoUsers.find((u: any) => 
      u.email?.trim().toLowerCase() === trimmedEmail && u.password?.trim() === trimmedPassword
    );
    
    if (isAdminLogin || registeredUser) {
      // Use the original email (before trimming) for display, but normalize for storage
      const normalizedEmail = isAdminLogin ? 'admin@wooinventory.com' : (registeredUser?.email || trimmedEmail);
      
      // Set session for the user
      import('./utils/storage').then(({ setSession }) => {
        const token = btoa(normalizedEmail + ':' + Date.now()); // Simple demo token
        setSession(token, keepSignedIn); // Save session to localStorage
      });
      
      // Find existing user or create new user in database
      const existingUser = users.find(u => u.email?.toLowerCase() === normalizedEmail.toLowerCase());
      
      if (existingUser) {
        setCurrentUser(existingUser);
        // Ensure currentUser is stored in localStorage for API calls
        localStorage.setItem('currentUser', JSON.stringify(existingUser));
        console.log('✅ User found and logged in:', existingUser.email);
      } else {
        // Create user in database if using database, otherwise create in memory
        const newUser = {
          name: registeredUser?.fullName || normalizedEmail.split('@')[0],
          email: normalizedEmail,
          role: isAdminLogin ? 'Administrator' : 'user',
          status: 'active' as const
        };
        
        // Set user in memory immediately for UI
        const tempUser = {
          id: Date.now().toString(),
          ...newUser
        };
        setCurrentUser(tempUser);
        // Store in localStorage immediately so API calls can find it
        localStorage.setItem('currentUser', JSON.stringify(tempUser));
        
        // Create user in database asynchronously - CRITICAL: This must succeed
        console.log('🔄 Creating user in database:', normalizedEmail);
        try {
          const createdUser = await addUser(newUser);
          // Update currentUser with the actual database user (with real ID)
          if (createdUser && createdUser.id) {
            setCurrentUser(createdUser);
            localStorage.setItem('currentUser', JSON.stringify(createdUser));
            console.log('✅ User created in database:', createdUser.email, 'ID:', createdUser.id);
          } else {
            console.error('❌ User creation failed: Invalid response', createdUser);
            throw new Error('Invalid user response from database');
          }
        } catch (err: any) {
          console.error('❌ Failed to create user in database:', err);
          // Show error to user - this is critical
          import('sonner').then(({ toast }) => {
            toast.error('Failed to create user account', {
              description: err.message || 'Please try logging in again'
            });
          });
          // Don't allow login if user creation fails - we need the user in the DB
          setIsAuthenticated(false);
          return false;
        }
      }
      
      setIsAuthenticated(true);
      return true;
    } else {
      console.log('Login failed - Email:', trimmedEmail, 'Password length:', trimmedPassword.length);
      return false;
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    clearSession();
    setCurrentUser(null); // Clear current user on logout
    setCurrentPage('dashboard');
    setHasInitialSync(false); // Reset so next login will sync
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'products':
        return <Products />;
      case 'purchase-orders':
        return <PurchaseOrders />;
      case 'vendors':
        return <Vendors />;
      case 'reports':
        return <Reports />;
      case 'settings':
        return <Settings />;
      case 'notifications':
        return <Notifications />;
      case 'profile':
        return <UserProfile />;
      default:
        return <Dashboard />;
    }
  };

  if (!isAuthenticated) {
    return (
      <>
        <Login onLogin={handleLogin} />
        <Toaster position="top-right" theme="dark" richColors />
      </>
    );
  }

  return (
    <>
      <Layout
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        onLogout={handleLogout}
      >
        {renderPage()}
      </Layout>
      <Toaster position="top-right" theme="dark" richColors />
      {showTour && <AppTour onComplete={() => setShowTour(false)} />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DataProvider>
        <AppContent />
      </DataProvider>
    </ErrorBoundary>
  );
}
