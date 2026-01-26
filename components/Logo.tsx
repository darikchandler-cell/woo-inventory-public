import React from 'react';

interface LogoProps {
  size?: number;
  variant?: 'full' | 'icon';
  websiteUrl?: string;
  onClick?: () => void;
}

export default function Logo({ size = 40, variant = 'icon', websiteUrl, onClick }: LogoProps) {
  const logoContent = (
    <div className="logo-pinch-animation" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* White list/document icon with corner brackets */}
        
        {/* Three bullet points on the left */}
        <circle cx="25" cy="30" r="4" fill="#ffffff" />
        <circle cx="25" cy="50" r="4" fill="#ffffff" />
        <circle cx="25" cy="70" r="4" fill="#ffffff" />
        
        {/* Three horizontal lines on the right */}
        <rect x="40" y="26" width="35" height="8" rx="2" fill="#ffffff" />
        <rect x="40" y="46" width="35" height="8" rx="2" fill="#ffffff" />
        <rect x="40" y="66" width="35" height="8" rx="2" fill="#ffffff" />
        
        {/* Corner brackets (L-shaped) */}
        {/* Top-left bracket */}
        <path d="M 15 20 L 15 15 L 20 15" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" />
        
        {/* Top-right bracket */}
        <path d="M 85 15 L 90 15 L 90 20" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" />
        
        {/* Bottom-left bracket */}
        <path d="M 15 80 L 15 85 L 20 85" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" />
        
        {/* Bottom-right bracket */}
        <path d="M 90 80 L 90 85 L 85 85" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      
      {variant === 'full' && (
        <div>
          <h1 style={{
            fontSize: size * 0.5,
            fontWeight: 700,
            color: '#ffffff',
            margin: 0,
            lineHeight: 1
          }}>
            Woo Inventory
          </h1>
        </div>
      )}
    </div>
  );

  // If onClick is provided, use it for navigation (e.g., to home page)
  if (onClick) {
    return (
      <div
        onClick={onClick}
        style={{
          display: 'inline-flex',
          cursor: 'pointer',
          transition: 'opacity 0.2s'
        }}
        onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
        onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
        title="Go to home page"
        aria-label="Go to home page"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
      >
        {logoContent}
      </div>
    );
  }

  // If websiteUrl is provided, link to external website
  if (websiteUrl) {
    return (
      <a
        href={websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          cursor: 'pointer',
          textDecoration: 'none',
          transition: 'opacity 0.2s'
        }}
        onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
        onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
        title="Visit website"
        aria-label="Visit company website"
      >
        {logoContent}
      </a>
    );
  }

  return logoContent;
}
