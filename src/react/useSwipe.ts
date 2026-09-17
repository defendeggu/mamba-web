import { useEffect } from 'react';
import type { Dir } from '../engine';

/** Below this distance a touch is a tap, not a swipe. */
const MIN_DISTANCE_PX = 24;

export function useSwipe(
  targetRef: React.RefObject<HTMLElement | null>,
  onSwipe: (dir: Dir) => void,
): void {
  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    let startX = 0;
    let startY = 0;
    let tracking = false;

    const onTouchStart = (event: TouchEvent): void => {
      const touch = event.changedTouches[0];
      if (!touch) return;
      startX = touch.clientX;
      startY = touch.clientY;
      tracking = true;
    };

    const onTouchEnd = (event: TouchEvent): void => {
      if (!tracking) return;
      tracking = false;

      const touch = event.changedTouches[0];
      if (!touch) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.hypot(dx, dy) < MIN_DISTANCE_PX) return;

      // The dominant axis wins; diagonal swipes resolve to the larger component.
      if (Math.abs(dx) > Math.abs(dy)) {
        onSwipe(dx > 0 ? 1 : 3);
      } else {
        onSwipe(dy > 0 ? 2 : 0);
      }
    };

    target.addEventListener('touchstart', onTouchStart, { passive: true });
    target.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      target.removeEventListener('touchstart', onTouchStart);
      target.removeEventListener('touchend', onTouchEnd);
    };
  }, [targetRef, onSwipe]);
}
