import React, { Component, ErrorInfo, ReactNode } from 'react';
import { devError } from '../utils/logger';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    // During hot reload, "useData must be used within a DataProvider" can happen temporarily
    // Don't show error boundary for this - let React recover
    const isHotReloadError = error.message?.includes('useData must be used within a DataProvider') ||
                            (error as any)?.isHotReloadError;
    
    if (isHotReloadError) {
      // In development, this is usually a hot reload issue that resolves itself
      const isDev = typeof window !== 'undefined' && 
                    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
      
      if (isDev) {
        // Silently suppress - don't even log to avoid console noise
        // Return no error state - let React try to recover
        return { hasError: false, error: null, errorInfo: null };
      }
    }
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Skip logging for hot reload errors
    const isHotReloadError = error.message?.includes('useData must be used within a DataProvider') ||
                            (error as any)?.isHotReloadError;
    
    if (!isHotReloadError) {
      // Log error boundary errors in development (but not hot reload errors)
      devError('Uncaught error:', error, errorInfo);
    }
    
    this.setState({
      error,
      errorInfo
    });
  }

  private handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--color-bg-primary)',
          padding: '20px'
        }}>
          <div style={{
            maxWidth: '600px',
            width: '100%',
            background: 'rgba(var(--color-surface-rgb), 0.95)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '12px',
            padding: '32px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
          }}>
            <div style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              background: 'rgba(239, 68, 68, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 24px'
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>

            <h1 style={{
              fontSize: '24px',
              fontWeight: 600,
              color: 'var(--color-text-primary)',
              textAlign: 'center',
              marginBottom: '12px'
            }}>
              Something went wrong
            </h1>

            <p style={{
              fontSize: '14px',
              color: 'var(--color-text-muted)',
              textAlign: 'center',
              marginBottom: '24px',
              lineHeight: 1.6
            }}>
              We encountered an unexpected error. This has been logged and our team will investigate.
            </p>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <div style={{
                background: 'rgba(var(--color-surface-strong-rgb), 0.8)',
                border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '24px',
                maxHeight: '200px',
                overflow: 'auto'
              }}>
                <p style={{
                  fontSize: '12px',
                  color: '#ef4444',
                  fontFamily: 'monospace',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  margin: 0
                }}>
                  {this.state.error.toString()}
                  {this.state.errorInfo && this.state.errorInfo.componentStack}
                </p>
              </div>
            )}

            <div style={{
              display: 'flex',
              gap: '12px',
              justifyContent: 'center'
            }}>
              <button
                onClick={this.handleReset}
                style={{
                  padding: '12px 24px',
                  background: 'var(--color-primary)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-primary-dark)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'var(--color-primary)'}
              >
                Return to Dashboard
              </button>
              <button
                onClick={() => window.location.reload()}
                style={{
                  padding: '12px 24px',
                  background: 'rgba(var(--color-border-rgb), 0.1)',
                  color: 'var(--color-text-primary)',
                  border: '1px solid rgba(var(--color-border-rgb), 0.2)',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(var(--color-border-rgb), 0.2)';
                  e.currentTarget.style.borderColor = 'rgba(var(--color-border-rgb), 0.3)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(var(--color-border-rgb), 0.1)';
                  e.currentTarget.style.borderColor = 'rgba(var(--color-border-rgb), 0.2)';
                }}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
