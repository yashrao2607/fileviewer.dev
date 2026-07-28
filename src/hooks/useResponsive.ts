import { useEffect, useState } from 'react';
import { BREAKPOINTS } from '@/lib/constants';

export type Breakpoint = 'mobile' | 'tablet' | 'desktop';

function currentBreakpoint(): Breakpoint {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width < BREAKPOINTS.mobile) return 'mobile';
  if (width < BREAKPOINTS.tablet) return 'tablet';
  return 'desktop';
}

/**
 * Viewport class, updated on resize.
 *
 * The listener is passive and only calls `setState` when the *bucket* changes,
 * so dragging a window edge does not re-render the tree on every pixel.
 */
export function useResponsive(): {
  breakpoint: Breakpoint;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
} {
  const [breakpoint, setBreakpoint] = useState<Breakpoint>(currentBreakpoint);

  useEffect(() => {
    const handleResize = () => {
      setBreakpoint((previous) => {
        const next = currentBreakpoint();
        return next === previous ? previous : next;
      });
    };

    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return {
    breakpoint,
    isMobile: breakpoint === 'mobile',
    isTablet: breakpoint === 'tablet',
    isDesktop: breakpoint === 'desktop',
  };
}
