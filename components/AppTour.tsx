import React, { useState, useEffect } from 'react';

interface TourStep {
  target: string;
  title: string;
  content: string;
  position: 'top' | 'bottom' | 'left' | 'right';
}

const tourSteps: TourStep[] = [
  {
    target: '[data-tour="dashboard"]',
    title: 'Welcome to Woo Inventory!',
    content: 'This is your dashboard where you can see an overview of your inventory, purchase orders, and sales metrics at a glance.',
    position: 'bottom'
  },
  {
    target: '[data-tour="products"]',
    title: 'Products & Inventory',
    content: 'Manage your entire product catalog here. Track inventory levels, set reorder points, and get low stock alerts.',
    position: 'right'
  },
  {
    target: '[data-tour="purchase-orders"]',
    title: 'Purchase Orders',
    content: 'Create and manage purchase orders with your vendors. Automatically send PO emails and track order status.',
    position: 'right'
  },
  {
    target: '[data-tour="vendors"]',
    title: 'Vendor Management',
    content: 'Keep track of all your suppliers, their contact information, payment terms, and order history.',
    position: 'right'
  },
  {
    target: '[data-tour="reports"]',
    title: 'Reports & Analytics',
    content: 'Get insights into your business with detailed reports on inventory value, sales trends, and vendor performance.',
    position: 'right'
  },
  {
    target: '[data-tour="settings"]',
    title: 'Settings & Configuration',
    content: 'Customize your experience, manage warehouses, users, and integrate with WooCommerce for automatic syncing.',
    position: 'right'
  }
];

interface AppTourProps {
  onComplete: () => void;
}

export default function AppTour({ onComplete }: AppTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [tooltipPosition, setTooltipPosition] = useState<'top' | 'bottom' | 'left' | 'right'>('bottom');

  useEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [currentStep]);

  const updatePosition = () => {
    const step = tourSteps[currentStep];
    const element = document.querySelector(step.target);
    
    if (element) {
      const rect = element.getBoundingClientRect();
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
      
      setPosition({
        top: rect.top + scrollTop,
        left: rect.left + scrollLeft
      });
      
      // Smart positioning based on available space
      let smartPosition = step.position;
      const tooltipHeight = 200;
      const tooltipWidth = 320;
      const padding = 20;
      
      // Check if we need to adjust position for better visibility
      if (step.position === 'bottom' && window.innerHeight - rect.bottom < tooltipHeight + padding) {
        smartPosition = 'top';
      } else if (step.position === 'top' && rect.top < tooltipHeight + padding) {
        smartPosition = 'bottom';
      } else if (step.position === 'right' && window.innerWidth - rect.right < tooltipWidth + padding) {
        smartPosition = 'left';
      } else if (step.position === 'left' && rect.left < tooltipWidth + padding) {
        smartPosition = 'right';
      }
      
      setTooltipPosition(smartPosition);
      
      // Scroll element into view with better positioning
      element.scrollIntoView({ 
        behavior: 'smooth', 
        block: smartPosition === 'top' ? 'start' : smartPosition === 'bottom' ? 'end' : 'center',
        inline: 'center'
      });
    }
  };

  const handleNext = () => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = () => {
    localStorage.setItem('tour_completed', 'true');
    onComplete();
  };

  const handleSkip = () => {
    handleComplete();
  };

  const step = tourSteps[currentStep];
  const element = document.querySelector(step.target);
  
  if (!element) {
    return null;
  }

  const rect = element.getBoundingClientRect();
  const _scrollTop = window.pageYOffset || document.documentElement.scrollTop;
  const _scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

  const getTooltipStyle = () => {
    // Center the tooltip on screen like the login page
    return {
      position: 'fixed' as const,
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      zIndex: 10002,
      maxWidth: '420px',
      width: '100%',
      padding: '0 20px'
    };
  };

  return (
    <>
      {/* Overlay */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.75)',
        zIndex: 10000,
        backdropFilter: 'blur(2px)'
      }} onClick={handleSkip} />

      {/* Highlight */}
      <div style={{
        position: 'absolute',
        top: `${position.top - 8}px`,
        left: `${position.left - 8}px`,
        width: `${rect.width + 16}px`,
        height: `${rect.height + 16}px`,
        border: '3px solid #3b82f6',
        borderRadius: '8px',
        zIndex: 10001,
        pointerEvents: 'none',
        boxShadow: '0 0 0 4px rgba(59, 130, 246, 0.2), 0 0 20px rgba(59, 130, 246, 0.4)',
        animation: 'tour-pulse 2s ease-in-out infinite'
      }} />

      {/* Tooltip */}
      <div style={getTooltipStyle()}>
        <div style={{
          background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          border: '1px solid rgba(59, 130, 246, 0.3)',
          borderRadius: '12px',
          padding: '20px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
          backdropFilter: 'blur(10px)'
        }}>
          {/* Progress */}
          <div style={{
            display: 'flex',
            gap: '4px',
            marginBottom: '16px'
          }}>
            {tourSteps.map((_, index) => (
              <div
                key={index}
                style={{
                  flex: 1,
                  height: '3px',
                  background: index <= currentStep 
                    ? 'linear-gradient(90deg, #3b82f6, #2563eb)' 
                    : 'rgba(255, 255, 255, 0.1)',
                  borderRadius: '2px',
                  transition: 'background 0.3s'
                }}
              />
            ))}
          </div>

          {/* Content */}
          <h3 style={{
            margin: '0 0 12px 0',
            color: '#fff',
            fontSize: '18px',
            fontWeight: '600'
          }}>
            {step.title}
          </h3>
          
          <p style={{
            margin: '0 0 20px 0',
            color: '#cbd5e1',
            fontSize: '14px',
            lineHeight: '1.6'
          }}>
            {step.content}
          </p>

          {/* Actions */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px'
          }}>
            <button
              onClick={handleSkip}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: '13px',
                cursor: 'pointer',
                padding: '8px 12px',
                borderRadius: '6px',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                e.currentTarget.style.color = '#cbd5e1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = '#94a3b8';
              }}
            >
              Skip Tour
            </button>

            <div style={{ display: 'flex', gap: '8px' }}>
              {currentStep > 0 && (
                <button
                  onClick={handlePrevious}
                  style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    color: '#fff',
                    fontSize: '13px',
                    fontWeight: '500',
                    cursor: 'pointer',
                    padding: '8px 16px',
                    borderRadius: '6px',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.15)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                  }}
                >
                  Previous
                </button>
              )}

              <button
                onClick={handleNext}
                style={{
                  background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                  border: 'none',
                  color: '#fff',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  padding: '8px 20px',
                  borderRadius: '6px',
                  transition: 'all 0.2s',
                  boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(59, 130, 246, 0.4)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.3)';
                }}
              >
                {currentStep === tourSteps.length - 1 ? "Let's Start! 🚀" : 'Next'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Animation Styles */}
      <style>{`
        @keyframes tour-pulse {
          0%, 100% {
            box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.2), 0 0 20px rgba(59, 130, 246, 0.4);
          }
          50% {
            box-shadow: 0 0 0 8px rgba(59, 130, 246, 0.1), 0 0 30px rgba(59, 130, 246, 0.6);
          }
        }
      `}</style>
    </>
  );
}
