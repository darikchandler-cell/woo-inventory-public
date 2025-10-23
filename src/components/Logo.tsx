import React from 'react';

interface LogoProps {
  size?: number;
  variant?: 'full' | 'icon';
  websiteUrl?: string;
}

export default function Logo({ size = 40, variant = 'icon', websiteUrl }: LogoProps) {
  const logoContent = (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="rotating-logo"
      >
        {/* Warehouse icon with glass effect */}
        
        {/* Roof shadow for depth */}
        <path
          d="M50 15 L90 40 L85 40 L50 20 L15 40 L10 40 Z"
          fill="rgba(0, 0, 0, 0.2)"
        />
        
        {/* Roof with red gradient */}
        <path
          d="M50 15 L90 38 L10 38 Z"
          fill="url(#roofGradient)"
        />
        
        {/* Main building body with glass effect */}
        <rect
          x="15"
          y="38"
          width="70"
          height="50"
          fill="url(#buildingGradient)"
        />
        
        {/* Glass overlay for transparency effect */}
        <rect
          x="15"
          y="38"
          width="70"
          height="50"
          fill="url(#glassOverlay)"
          opacity="0.4"
        />
        
        {/* Loading dock doors */}
        <rect
          x="25"
          y="55"
          width="18"
          height="28"
          rx="2"
          fill="rgba(0, 0, 0, 0.3)"
        />
        <rect
          x="57"
          y="55"
          width="18"
          height="28"
          rx="2"
          fill="rgba(0, 0, 0, 0.3)"
        />
        
        {/* Door highlights for glass effect */}
        <rect
          x="25"
          y="55"
          width="18"
          height="8"
          rx="2"
          fill="rgba(255, 255, 255, 0.2)"
        />
        <rect
          x="57"
          y="55"
          width="18"
          height="8"
          rx="2"
          fill="rgba(255, 255, 255, 0.2)"
        />
        
        {/* Horizontal door panels */}
        <line x1="25" y1="63" x2="43" y2="63" stroke="rgba(0, 0, 0, 0.2)" strokeWidth="1" />
        <line x1="25" y1="71" x2="43" y2="71" stroke="rgba(0, 0, 0, 0.2)" strokeWidth="1" />
        <line x1="57" y1="63" x2="75" y2="63" stroke="rgba(0, 0, 0, 0.2)" strokeWidth="1" />
        <line x1="57" y1="71" x2="75" y2="71" stroke="rgba(0, 0, 0, 0.2)" strokeWidth="1" />
        
        {/* Window on top */}
        <rect
          x="42"
          y="48"
          width="16"
          height="10"
          rx="1"
          fill="rgba(255, 255, 255, 0.3)"
        />
        <line x1="50" y1="48" x2="50" y2="58" stroke="rgba(0, 0, 0, 0.2)" strokeWidth="1" />
        
        {/* Roof edge highlight */}
        <path
          d="M50 15 L90 38 L85 38 L50 18 Z"
          fill="rgba(255, 255, 255, 0.15)"
        />
        
        {/* Building edge shine */}
        <rect
          x="15"
          y="38"
          width="5"
          height="50"
          fill="rgba(255, 255, 255, 0.1)"
        />
        
        <defs>
          {/* Roof gradient - red */}
          <linearGradient id="roofGradient" x1="50" y1="15" x2="50" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#b91c1c" />
          </linearGradient>
          
          {/* Building gradient - darker red */}
          <linearGradient id="buildingGradient" x1="50" y1="38" x2="50" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#991b1b" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>
          
          {/* Glass overlay for transparency effect */}
          <linearGradient id="glassOverlay" x1="50" y1="38" x2="50" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="50%" stopColor="transparent" />
            <stop offset="100%" stopColor="#000000" />
          </linearGradient>
        </defs>
      </svg>
      
      {variant === 'full' && (
        <div>
          <h1 style={{
            fontSize: size * 0.5,
            fontWeight: 700,
            color: '#dc2626',
            margin: 0,
            lineHeight: 1
          }}>
            Woo Inventory
          </h1>
        </div>
      )}
    </div>
  );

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
