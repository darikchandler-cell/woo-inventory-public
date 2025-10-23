import { useEffect, useState } from 'react';

/**
 * Hook to animate a number counting up from 0 to its target value
 * @param end - The target number to count up to
 * @param duration - Animation duration in milliseconds (default: 1000)
 * @param start - Starting value (default: 0)
 * @returns The current animated value
 */
export function useCountUp(end: number, duration: number = 1000, start: number = 0): number {
  const [count, setCount] = useState(start);

  useEffect(() => {
    // Reset to start when end value changes
    setCount(start);
    
    const startTime = Date.now();
    const difference = end - start;

    const updateCount = () => {
      const now = Date.now();
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Easing function (easeOutQuad) for smoother animation
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentCount = start + difference * easeProgress;

      setCount(currentCount);

      if (progress < 1) {
        requestAnimationFrame(updateCount);
      } else {
        setCount(end);
      }
    };

    const animationFrame = requestAnimationFrame(updateCount);

    return () => cancelAnimationFrame(animationFrame);
  }, [end, duration, start]);

  return count;
}

/**
 * Hook to animate a currency value counting up
 * @param endValue - The target amount (can be currency string like "$1,234.56" or number)
 * @param duration - Animation duration in milliseconds (default: 1000)
 * @returns The current animated value as a number
 */
export function useCountUpCurrency(endValue: string | number, duration: number = 1000): number {
  // Parse currency string to number
  const parseValue = (value: string | number): number => {
    if (typeof value === 'number') return value;
    // Remove currency symbols, commas, and parse
    return parseFloat(value.replace(/[$,]/g, '')) || 0;
  };

  const targetNumber = parseValue(endValue);
  return useCountUp(targetNumber, duration);
}
