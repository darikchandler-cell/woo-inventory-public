import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import Logo from './Logo';
import { validateEmail, validatePassword } from '../utils/validation';
import { setSession } from '../utils/storage';
import { playWelcomeSounds, initializeVoices } from '../utils/audio';

interface LoginProps {
  onLogin: (email: string, password: string, keepSignedIn?: boolean) => Promise<boolean> | boolean;
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [_keepSignedIn, _setKeepSignedIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Initialize voices on component mount
  useEffect(() => {
    initializeVoices();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate email
    const emailValidation = validateEmail(email);
    if (!emailValidation.isValid) {
      toast.error('Invalid Email', {
        description: emailValidation.errors[0]
      });
      return;
    }
    
    if (isSignUp) {
      // Validate full name
      if (!fullName.trim()) {
        toast.error('Name Required', {
          description: 'Please enter your full name'
        });
        return;
      }
      
      // Validate password strength
      const passwordValidation = validatePassword(password);
      if (!passwordValidation.isValid) {
        toast.error('Weak Password', {
          description: passwordValidation.errors[0],
          duration: 5000
        });
        return;
      }
      
      // Check passwords match
      if (password !== confirmPassword) {
        toast.error('Password Mismatch', {
          description: 'Passwords do not match'
        });
        return;
      }
      
      // In production, integrate with AWS Cognito signup
      // Sign up logging removed for production
      
      // For demo: Store the new user credentials in localStorage
      // In production, this would be handled by AWS Cognito
      const demoUsers = JSON.parse(localStorage.getItem('demo_user_credentials') || '[]');
      demoUsers.push({ email, password, fullName });
      localStorage.setItem('demo_user_credentials', JSON.stringify(demoUsers));
      
      toast.success('Account Created', {
        description: 'You can now sign in with your credentials. Your account starts fresh and ready!'
      });
      setIsSignUp(false);
      setPassword('');
      setConfirmPassword('');
      return;
    }
    
    // Login
    const success = await Promise.resolve(onLogin(email, password, _keepSignedIn));
    if (!success) {
      toast.error('Login Failed', {
        description: 'Invalid email or password. Please check your credentials and try again.',
        duration: 4000
      });
    } else {
      // Set session on successful login
      const token = btoa(email + ':' + Date.now());
      setSession(token, _keepSignedIn);
      
      // Play welcome ding - toast removed to avoid duplicate with App.tsx welcome
      playWelcomeSounds();
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-logo">
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Logo size={80} variant="icon" />
          </div>
          <h1 className="brand-name" style={{ marginTop: '16px', fontSize: '24px', color: 'white', WebkitTextFillColor: 'white' }}>WOO INVENTORY</h1>
          <p style={{ fontSize: '14px', color: '#9ca3af', marginTop: '8px' }}>
            {isSignUp ? 'Create your account' : 'Sign in to your account'}
          </p>
        </div>
        
        <form onSubmit={handleSubmit}>
          {isSignUp && (
            <div className="form-group">
              <input
                type="text"
                className="form-input"
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}
          
          <div className="form-group">
            <div style={{ position: 'relative' }}>
              <input
                type="email"
                className="form-input"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                style={{ paddingRight: '40px' }}
                required
              />
              {email && (
                <button
                  type="button"
                  onClick={() => setEmail('')}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--color-text-disabled)',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'color 0.2s',
                    fontSize: '18px',
                    lineHeight: '1'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-text-muted)'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-text-disabled)'}
                  aria-label="Clear email"
                >
                  ×
                </button>
              )}
            </div>
          </div>
          
          <div className="form-group">
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                style={{ paddingRight: '80px' }}
                required
              />
              <div style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                display: 'flex',
                gap: '8px',
                alignItems: 'center'
              }}>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--color-text-disabled)',
                    cursor: 'pointer',
                    padding: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'color 0.2s',
                    fontSize: '16px',
                    lineHeight: '1'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-text-muted)'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-text-disabled)'}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  )}
                </button>
                {password && (
                  <button
                    type="button"
                    onClick={() => setPassword('')}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--color-text-disabled)',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'color 0.2s',
                      fontSize: '18px',
                      lineHeight: '1'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-text-muted)'}
                    onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-text-disabled)'}
                    aria-label="Clear password"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>
          
          {isSignUp && (
            <div className="form-group">
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ paddingRight: '80px' }}
                  required
                />
                <div style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'center'
                }}>
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--color-text-disabled)',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'color 0.2s',
                      fontSize: '16px',
                      lineHeight: '1'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-text-muted)'}
                    onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-text-disabled)'}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    )}
                  </button>
                  {confirmPassword && (
                    <button
                      type="button"
                      onClick={() => setConfirmPassword('')}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--color-text-disabled)',
                        cursor: 'pointer',
                        padding: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'color 0.2s',
                        fontSize: '18px',
                        lineHeight: '1'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-text-muted)'}
                      onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-text-disabled)'}
                      aria-label="Clear confirm password"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          
          <button type="submit" className="btn btn-primary">
            {isSignUp ? 'Create Account' : 'Sign In'}
          </button>
          
          {!isSignUp && (
            <div className="forgot-password">
              <a href="#forgot">Forgot password?</a>
            </div>
          )}
        </form>
        
        <div style={{
          marginTop: '24px',
          paddingTop: '24px',
          borderTop: '1px solid #374151',
          textAlign: 'center'
        }}>

          <p style={{ fontSize: '14px', color: '#9ca3af' }}>
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}
            <br />
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setIsSignUp(!isSignUp);
              }}
              style={{ color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 500 }}
            >
              {isSignUp ? 'Sign In' : 'Create Account'}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
