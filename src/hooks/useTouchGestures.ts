import { type RefObject, useEffect, useRef } from 'react';

export interface TouchGestureHandlers {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  /** Relative scale since the last move; 1 is unchanged. */
  onPinch?: (scale: number) => void;
  onLongPress?: (point: { x: number; y: number }) => void;
}

/** Travel that separates a swipe from a tap with a shaky thumb. */
const SWIPE_DISTANCE = 50;

/** A swipe is a flick; slower than this is a drag the view should own. */
const SWIPE_MAX_MS = 500;

/** Hold time before a press becomes a long press. */
const LONG_PRESS_MS = 500;

/** Movement that cancels a long press. */
const LONG_PRESS_TOLERANCE = 10;

/**
 * Touch gestures on an element.
 *
 * Listeners are passive: a recogniser that *can* call `preventDefault` forces
 * the browser to wait for JavaScript before scrolling, which turns every scroll
 * into a stutter. Anything that genuinely needs to block scrolling uses
 * `touch-action` in CSS, which the compositor honours on its own.
 */
export function useTouchGestures(
  ref: RefObject<HTMLElement | null>,
  handlers: TouchGestureHandlers,
): void {
  // Handlers change identity on every render; a ref keeps the listeners stable
  // so they are not torn down and rebuilt between touches.
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let pinchDistance = 0;
    let longPressTimer: ReturnType<typeof setTimeout> | null = null;

    const clearLongPress = () => {
      if (longPressTimer === null) return;
      clearTimeout(longPressTimer);
      longPressTimer = null;
    };

    const handleTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;

      startX = touch.clientX;
      startY = touch.clientY;
      startTime = Date.now();

      if (event.touches.length === 2) {
        const second = event.touches[1];
        if (second) {
          pinchDistance = Math.hypot(
            second.clientX - touch.clientX,
            second.clientY - touch.clientY,
          );
        }
        clearLongPress();
        return;
      }

      if (handlersRef.current.onLongPress) {
        longPressTimer = setTimeout(() => {
          longPressTimer = null;
          handlersRef.current.onLongPress?.({ x: startX, y: startY });
        }, LONG_PRESS_MS);
      }
    };

    const handleTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) {
        const moved =
          Math.abs(touch.clientX - startX) > LONG_PRESS_TOLERANCE ||
          Math.abs(touch.clientY - startY) > LONG_PRESS_TOLERANCE;
        if (moved) clearLongPress();
      }

      if (event.touches.length !== 2 || !handlersRef.current.onPinch) return;

      const second = event.touches[1];
      if (!touch || !second || pinchDistance === 0) return;

      const distance = Math.hypot(second.clientX - touch.clientX, second.clientY - touch.clientY);
      handlersRef.current.onPinch(distance / pinchDistance);
      pinchDistance = distance;
    };

    const handleTouchEnd = (event: TouchEvent) => {
      clearLongPress();
      pinchDistance = 0;

      const touch = event.changedTouches[0];
      if (!touch) return;

      const elapsed = Date.now() - startTime;
      if (elapsed > SWIPE_MAX_MS) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      // The dominant axis wins, so a diagonal flick never fires both.
      if (absX > SWIPE_DISTANCE && absX > absY) {
        if (dx > 0) handlersRef.current.onSwipeRight?.();
        else handlersRef.current.onSwipeLeft?.();
        return;
      }

      if (absY > SWIPE_DISTANCE && absY > absX) {
        if (dy > 0) handlersRef.current.onSwipeDown?.();
        else handlersRef.current.onSwipeUp?.();
      }
    };

    element.addEventListener('touchstart', handleTouchStart, { passive: true });
    element.addEventListener('touchmove', handleTouchMove, { passive: true });
    element.addEventListener('touchend', handleTouchEnd, { passive: true });
    element.addEventListener('touchcancel', clearLongPress, { passive: true });

    return () => {
      clearLongPress();
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('touchcancel', clearLongPress);
    };
  }, [ref]);
}
