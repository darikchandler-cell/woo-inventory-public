import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/globals.css';
import './styles/app.css';
import './styles/toast.css';
import { devError } from './utils/logger';

// Global error handler for unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  const isDev = typeof window !== 'undefined' && 
                (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  
  // Filter out expected errors that we handle elsewhere
  const errorMessage = event.reason?.message || String(event.reason || '');
  const errorString = String(event.reason || '');
  const isExpectedError = 
    errorMessage.includes('API server not running') ||
    errorMessage.includes('vercel dev') ||
    errorMessage.includes('Connection refused') ||
    errorMessage.includes('Failed to fetch') ||
    errorMessage.includes('ERR_EMPTY_RESPONSE') ||
    errorMessage.includes('ERR_CONNECTION_REFUSED') ||
    errorMessage.includes('ERR_NETWORK') ||
    errorMessage.includes('502') ||
    errorMessage.includes('503') ||
    errorMessage.includes('Bad Gateway') ||
    errorMessage.includes('ConnectionError') ||
    errorMessage.includes('Connection timeout') ||
    errorMessage.includes('HTML instead of JSON') ||
    errorMessage.includes('Unexpected token') ||
    errorMessage.includes('Health check returned') ||
    errorMessage.includes('Database not available') ||
    errorMessage.includes('DATABASE_URL not configured') ||
    // Browser extension errors (suppress these - they're not from our code)
    errorMessage.includes('className.split is not a function') ||
    errorMessage.includes('className.split') ||
    errorString.includes('className.split is not a function') ||
    errorString.includes('VM') && errorString.includes('clickListener') ||
    errorMessage.includes('clickListener') && errorMessage.includes('anonymous');
  
  // Only log unexpected errors in development
  // In production, suppress all expected errors
  if (!isExpectedError && isDev) {
    devError('Unhandled promise rejection:', event.reason);
  }
  
  // Prevent default browser error logging for expected errors
  if (isExpectedError) {
    event.preventDefault();
  }
  
  // Prevent default browser error logging in production
  if (!isDev) {
    event.preventDefault();
  }
});

// Global error handler for uncaught errors
window.addEventListener('error', (event) => {
  const isDev = typeof window !== 'undefined' && 
                (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  
  // Filter out expected errors
  const errorMessage = event.error?.message || event.message || '';
  const errorString = String(event.error || event.message || '');
  const isExpectedError = 
    errorMessage.includes('API server not running') ||
    errorMessage.includes('vercel dev') ||
    errorMessage.includes('Connection refused') ||
    errorMessage.includes('Failed to fetch') ||
    errorMessage.includes('ERR_EMPTY_RESPONSE') ||
    errorMessage.includes('ERR_CONNECTION_REFUSED') ||
    errorMessage.includes('ERR_NETWORK') ||
    errorMessage.includes('502') ||
    errorMessage.includes('503') ||
    errorMessage.includes('Bad Gateway') ||
    errorMessage.includes('ConnectionError') ||
    errorMessage.includes('Health check returned') ||
    errorMessage.includes('Database not available') ||
    errorMessage.includes('DATABASE_URL not configured') ||
    // Browser extension errors (suppress these - they're not from our code)
    errorMessage.includes('className.split is not a function') ||
    errorMessage.includes('className.split') ||
    errorString.includes('className.split is not a function') ||
    (errorString.includes('VM') && errorString.includes('clickListener')) ||
    (errorMessage.includes('clickListener') && errorMessage.includes('anonymous'));
  
  // Only log unexpected errors in development
  // In production, suppress all expected errors
  if (!isExpectedError && isDev) {
    devError('Uncaught error:', event.error || event.message);
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
