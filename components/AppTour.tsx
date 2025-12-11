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
  const [highlightSize, setHighlightSize] = useState({ width: 0, height: 0 });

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
      
      setHighlightSize({
        width: rect.width,
        height: rect.height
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

  return (
    <>
      {/* Overlay */}
      <div className="tour-overlay" onClick={handleSkip} />

      {/* Highlight - uses CSS custom properties for dynamic positioning */}
      <div 
        className="tour-highlight"
        ref={(el) => {
          if (el) {
            el.style.setProperty('--tour-top', `${position.top - 8}px`);
            el.style.setProperty('--tour-left', `${position.left - 8}px`);
            el.style.setProperty('--tour-width', `${highlightSize.width + 16}px`);
            el.style.setProperty('--tour-height', `${highlightSize.height + 16}px`);
          }
        }}
      />

      {/* Tooltip */}
      <div className="tour-tooltip-wrapper">
        <div className="tour-tooltip">
          {/* Progress */}
          <div className="tour-progress">
            {tourSteps.map((_, index) => (
              <div
                key={index}
                className={`tour-progress-dot ${index <= currentStep ? 'active' : ''}`}
              />
            ))}
          </div>

          {/* Content */}
          <h3 className="tour-title">{step.title}</h3>
          <p className="tour-content">{step.content}</p>

          {/* Actions */}
          <div className="tour-actions">
            <button onClick={handleSkip} className="tour-btn-skip">
              Skip Tour
            </button>

            <div className="tour-btn-group">
              {currentStep > 0 && (
                <button onClick={handlePrevious} className="tour-btn-prev">
                  Previous
                </button>
              )}

              <button onClick={handleNext} className="tour-btn-next">
                {currentStep === tourSteps.length - 1 ? "Let's Start! 🚀" : 'Next'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
