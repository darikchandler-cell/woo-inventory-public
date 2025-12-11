import React, { useState, useEffect } from 'react';
import './styles/app.css';
import './styles/toast.css';
import { Toaster } from 'sonner';
import { DataProvider, useData, type User } from './components/DataContext';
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
import { getSession, clearSession, refreshSession, getCurrentUser } from './utils/storage';
import { getWooCommerceSettings } from './utils/settingsHelpers';
import { logDemoInfo } from './utils/resetDemo';
import { devLog, devWarn, devError } from './utils/logger';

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

  // Check if tour should be shown on first login (only once ever)
  useEffect(() => {
    if (!isAuthenticated) return;
    
    // Check localStorage before setting timeout
    const tourCompleted = localStorage.getItem('tour_completed');
    if (tourCompleted) return;
    
    // Show tour after a short delay to let the UI settle
    const timeoutId = setTimeout(() => {
      // Double-check localStorage in case tour was completed during the delay
      const stillNotCompleted = !localStorage.getItem('tour_completed');
      if (stillNotCompleted) {
        setShowTour(true);
      }
    }, 1000);
    
    // Cleanup timeout if component unmounts or auth changes
    return () => clearTimeout(timeoutId);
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
        devLog('Auto-sync interval reached, checking backend status...');
        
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
        
        devLog('✅ Backend is running, starting auto-sync...');
        syncFromWooCommerce().catch(err => {
          // Silently fail auto-sync - don't annoy user with errors
          devWarn('Auto-sync failed (will retry next interval):', err?.message || err);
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
          devLog('Auto-sync is disabled in settings');
          return;
        }
        
        // Check if WooCommerce is configured
        if (!wooConfig.storeUrl || !wooConfig.consumerKey || !wooConfig.consumerSecret) {
          devLog('WooCommerce not configured, skipping auto-sync');
          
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
        devLog('Auto-sync enabled, checking backend status...');
        const isBackendRunning = await checkBackendStatus();
        
        if (!isBackendRunning) {
          devLog('Backend not running, skipping auto-sync');
          return;
        }
        
        // Run sync
        devLog('✅ Backend is running, starting auto-sync on login/page load...');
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
          devWarn('Auto-sync failed on login:', err?.message || err);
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
              devLog('Selection fallback:', err);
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
      try {
        // Defensive checks - prevent errors from browser extensions
        if (!e || !e.target) return;
        
        const target = e.target as HTMLElement;
        if (!target || typeof target.closest !== 'function') return;
        
        const toastElement = target.closest('[data-sonner-toast]');
        
        if (toastElement && typeof toastElement.getAttribute === 'function') {
          const toastId = toastElement.getAttribute('data-toast-id');
          if (toastId) {
            import('sonner').then(({ toast }) => {
              toast.dismiss(toastId);
            }).catch(() => {
              // Silently ignore import errors
            });
          } else {
            // Dismiss all toasts if no specific ID
            import('sonner').then(({ toast }) => {
              toast.dismiss();
            }).catch(() => {
              // Silently ignore import errors
            });
          }
        }
      } catch (error) {
        // Silently suppress errors from browser extensions or other injected code
        // These errors don't affect our app functionality
      }
    };

    document.addEventListener('click', handleToastClick);
    return () => document.removeEventListener('click', handleToastClick);
  }, []);

  const handleLogin = async (email: string, password: string, keepSignedIn: boolean = false) => {
    devLog('🔐 Login attempt:', email);
    
    // Trim whitespace from inputs
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();
    
    // Validate email format
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      devLog('Login failed - Invalid email format');
      return false;
    }
    
    // Validate password (must have at least 1 character)
    if (!trimmedPassword || trimmedPassword.length === 0) {
      devLog('Login failed - Password required');
      return false;
    }
    
    // Check demo admin account (case-insensitive email)
    // NOTE: Admin credentials still work but now go through database
    const isAdminLogin = trimmedEmail === 'admin@wooinventory.com' && trimmedPassword === 'Demo123!';
    
    // Check registered demo users from localStorage (for backward compatibility)
    const demoUsers = JSON.parse(localStorage.getItem('demo_user_credentials') || '[]');
    const registeredUser = demoUsers.find((u: any) => 
      u.email?.trim().toLowerCase() === trimmedEmail && u.password?.trim() === trimmedPassword
    );
    
    // Allow any email/password combination to login (auto-create user if needed)
    // This allows users like darikchandler@gmail.com to login without signing up first
    if (isAdminLogin || registeredUser || true) {
      // Use normalized email (lowercase) for all operations
      const normalizedEmail = trimmedEmail; // Always use normalized (lowercase) email
      
      // Set session for the user - WAIT for it to complete before making API calls
      // #region agent log
      console.log('[DEBUG] Setting session token', { email: normalizedEmail });
      fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'App.tsx:334',message:'Setting session token',data:{email:normalizedEmail,keepSignedIn},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(e=>console.error('Debug log failed:',e));
      // #endregion
      const { setSession, setCurrentUser: setCurrentUserStorage } = await import('./utils/storage');
      const token = btoa(normalizedEmail + ':' + Date.now()); // Simple demo token
      setSession(token, keepSignedIn); // Save session to localStorage
      // #region agent log
      console.log('[DEBUG] Session token saved', { email: normalizedEmail, tokenLength: token.length });
      fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'App.tsx:339',message:'Session token saved',data:{email:normalizedEmail,tokenLength:token.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(e=>console.error('Debug log failed:',e));
      // #endregion
      // Also set currentUser immediately so getUserEmail() can find it
      const tempUser = {
        id: 'temp',
        name: normalizedEmail.split('@')[0],
        email: normalizedEmail,
        role: isAdminLogin ? 'Administrator' : 'user'
      };
      setCurrentUserStorage(tempUser);
      // #region agent log
      console.log('[DEBUG] CurrentUser set temporarily', { email: normalizedEmail });
      fetch('http://127.0.0.1:7243/ingest/0e9d8f0b-d4ab-48a1-97df-6ba81eae0374',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'App.tsx:350',message:'CurrentUser set temporarily',data:{email:normalizedEmail},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(e=>console.error('Debug log failed:',e));
      // #endregion
      
      // CRITICAL: Verify email is actually in localStorage before proceeding
      const verifyEmail = getCurrentUser()?.email || localStorage.getItem('currentUser') ? JSON.parse(localStorage.getItem('currentUser') || '{}')?.email : null;
      console.log('[DEBUG] Email verification before API call', {
        normalizedEmail,
        verifyEmail,
        match: verifyEmail === normalizedEmail,
        currentUser: getCurrentUser(),
        authToken: localStorage.getItem('authToken'),
        allStorage: {
          currentUser: localStorage.getItem('currentUser'),
          authToken: localStorage.getItem('authToken'),
          session_token: localStorage.getItem('session_token')
        }
      });
      
      if (!verifyEmail || verifyEmail !== normalizedEmail) {
        console.error('[DEBUG] CRITICAL: Email not properly set in localStorage!', {
          expected: normalizedEmail,
          found: verifyEmail,
          currentUser: getCurrentUser()
        });
        // Force set it again
        setCurrentUserStorage(tempUser);
        // Wait a tick to ensure it's saved
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      
      // IMPORTANT: Always check database first, then create if needed
      // The users array might not be loaded yet, so we need to ensure user exists in DB
      let existingUser = users.find(u => u.email?.toLowerCase() === normalizedEmail.toLowerCase());
      
      // If not found in local state, try to create/fetch from database
      // This ensures the user exists in Neon DB regardless of localStorage
      if (!existingUser) {
        devLog('🔄 User not found in local state, ensuring user exists in database...');
        
        // Extract a better name from email (e.g., "darikchandler@gmail.com" -> "Darikchandler")
        const emailName = normalizedEmail.split('@')[0];
        const formattedName = emailName.charAt(0).toUpperCase() + emailName.slice(1);
        
        const newUser = {
          name: registeredUser?.fullName || formattedName || 'User',
          email: normalizedEmail,
          role: isAdminLogin ? 'Administrator' : 'user',
          status: 'active' as const
        };
        
        // Check if we're in development or production
        const isProduction = typeof window !== 'undefined' && 
          window.location.hostname !== 'localhost' && 
          window.location.hostname !== '127.0.0.1';
        
        try {
          // Check if database is available before trying to create user
          devLog('🔍 Checking database availability...');
          const dbAvailable = await import('./utils/database').then(m => m.checkDatabaseAvailable());
          devLog('📊 Database available:', dbAvailable);
          
          if (dbAvailable) {
            // CRITICAL: Always create user in database - this will check for existing user or create new
            devLog('📝 Ensuring user exists in database:', normalizedEmail);
            // #region agent log
            console.log('[DEBUG] About to call addUser', { 
              normalizedEmail, 
              newUser,
              currentUser: getCurrentUser(),
              authToken: localStorage.getItem('authToken')
            });
            // #endregion
            try {
              const createdUser = await addUser(newUser);
              
              if (createdUser && createdUser.id) {
                existingUser = createdUser;
                setCurrentUser(createdUser);
                devLog('✅ User ensured in database:', createdUser.email, 'ID:', createdUser.id);
              } else {
                throw new Error('User creation returned invalid response');
              }
            } catch (userError: any) {
              devError('❌ User creation error:', userError);
              devError('Error details:', {
                message: userError.message,
                stack: userError.stack,
                email: normalizedEmail
              });
              
              // Check if it's a connection error vs validation error
              const isConnectionError = userError.message?.includes('Connection') || 
                                       userError.message?.includes('Failed to fetch') ||
                                       userError.message?.includes('NetworkError') ||
                                       userError.message?.includes('503') ||
                                       userError.message?.includes('Service Unavailable') ||
                                       userError.name === 'ConnectionError';
              
              // In production, connection errors block login
              // In development, allow login with localStorage fallback
              if (isProduction && isConnectionError) {
                import('sonner').then(({ toast }) => {
                  toast.error('Connection Error', {
                    description: 'Unable to connect to database. Please try again later.',
                    duration: 10000
                  });
                });
                setIsAuthenticated(false);
                return false;
              }
              
              // In development, if it's a connection error, fall back to localStorage silently
              if (!isProduction && isConnectionError) {
                devWarn('⚠️ API server not available, using localStorage fallback for login');
                // Create user in localStorage as fallback
                existingUser = {
                  id: Date.now().toString(),
                  ...newUser,
                  createdAt: new Date().toISOString()
                };
                setCurrentUser(existingUser);
                // Add to users array in memory
                if (!users.find(u => u.email?.toLowerCase() === normalizedEmail.toLowerCase())) {
                  addUser(existingUser).catch(() => {
                    // Ignore - we're using localStorage fallback
                  });
                }
                // Don't show warning toast - it's confusing for users
                // The app works fine with localStorage in development
                // Continue with login
              } else {
                // Non-connection error - show error and block login
                import('sonner').then(({ toast }) => {
                  toast.error('Login Failed', {
                    description: `Failed to create user account: ${userError.message || 'Unknown error'}`,
                    duration: 10000
                  });
                });
                setIsAuthenticated(false);
                return false;
              }
            }
          } else {
            // Database not available
            if (isProduction) {
              // In production, database is required
              devError('❌ Database not available for login');
              import('sonner').then(({ toast }) => {
                toast.error('Connection Error', {
                  description: 'Unable to connect to database. Please try again later.',
                  duration: 10000
                });
              });
              setIsAuthenticated(false);
              return false;
            } else {
              // In development, allow login with localStorage fallback silently
              devWarn('⚠️ Database not available, using localStorage fallback for login');
              // Create user in localStorage as fallback
              existingUser = {
                id: Date.now().toString(),
                ...newUser,
                createdAt: new Date().toISOString()
              };
              setCurrentUser(existingUser);
              localStorage.setItem('currentUser', JSON.stringify(existingUser));
              // Add to users array in memory (addUser will handle localStorage fallback automatically)
              if (!users.find(u => u.email?.toLowerCase() === normalizedEmail.toLowerCase())) {
                // addUser now has localStorage fallback built-in, so it won't throw ConnectionError
                addUser(existingUser).catch((err) => {
                  // Only log if it's not a connection error (those are expected)
                  if (err.name !== 'ConnectionError') {
                    devError('Failed to add user:', err);
                  }
                });
              }
              // Don't show warning toast - it's confusing for users
              // The app works fine with localStorage in development
              // Continue with login
            }
          }
        } catch (err: any) {
          // Handle unexpected errors
          const isProduction = typeof window !== 'undefined' && 
            window.location.hostname !== 'localhost' && 
            window.location.hostname !== '127.0.0.1';
          
          devError('❌ CRITICAL: Failed to ensure user in database:', err);
          devError('Error details:', {
            message: err.message,
            stack: err.stack,
            name: err.name,
            email: normalizedEmail
          });
          
          // In production, block login on any error
          // In development, allow login with localStorage fallback
          if (isProduction) {
            import('sonner').then(({ toast }) => {
              toast.error('Login Failed', {
                description: 'Unable to create user account. Please try again later.',
                duration: 10000
              });
            });
            setIsAuthenticated(false);
            return false;
          } else {
            // Development fallback - proceed silently without warning toast
            devWarn('⚠️ Error during user creation, using localStorage fallback');
            existingUser = {
              id: Date.now().toString(),
              ...newUser,
              createdAt: new Date().toISOString()
            };
            setCurrentUser(existingUser);
            // Don't show warning toast - it's confusing for users
            // The app works fine with localStorage in development
            // Continue with login
          }
        }
      } else {
        // User found in local state - ensure it's set as current user
        setCurrentUser(existingUser);
        devLog('✅ User found and logged in:', existingUser.email);
      }
      
      setIsAuthenticated(true);
      return true;
    } else {
      devLog('Login failed - Email:', trimmedEmail, 'Password length:', trimmedPassword.length);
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
        return <Dashboard onNavigate={setCurrentPage} />;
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
        return <Notifications onNavigate={setCurrentPage} />;
      case 'profile':
        return <UserProfile />;
      default:
        return <Dashboard onNavigate={setCurrentPage} />;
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
