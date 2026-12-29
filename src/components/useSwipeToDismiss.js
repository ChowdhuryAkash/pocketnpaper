import { useEffect, useRef } from 'react';

let activeDismissableSheets = 0;

export default function useSwipeToDismiss(onDismiss, enabled = true) {
  const touchStart = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;

    activeDismissableSheets += 1;
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');

    function preventPullToRefresh(event) {
      const start = touchStart.current;
      const touch = event.touches[0];
      if (!start?.canDismiss || !touch) return;

      const distanceY = (Number.isFinite(touch.clientY) ? touch.clientY : 0) - start.y;
      const distanceX = (Number.isFinite(touch.clientX) ? touch.clientX : 0) - start.x;
      if (distanceY > 8 && distanceY > Math.abs(distanceX) * 1.2 && event.cancelable) {
        event.preventDefault();
      }
    }

    document.addEventListener('touchmove', preventPullToRefresh, { capture: true, passive: false });

    return () => {
      document.removeEventListener('touchmove', preventPullToRefresh, true);
      activeDismissableSheets -= 1;
      if (activeDismissableSheets === 0) {
        document.documentElement.classList.remove('modal-open');
        document.body.classList.remove('modal-open');
      }
    };
  }, [enabled]);

  function handleTouchStart(event) {
    const touch = event.touches[0];
    if (!touch) return;
    const startedOnHandle = event.target?.closest?.('.sheet-handle');
    touchStart.current = {
      x: Number.isFinite(touch.clientX) ? touch.clientX : 0,
      y: Number.isFinite(touch.clientY) ? touch.clientY : 0,
      canDismiss: enabled && (event.currentTarget.scrollTop <= 0 || startedOnHandle),
    };
  }

  function handleTouchEnd(event) {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start?.canDismiss || !touch) return;

    const distanceY = (Number.isFinite(touch.clientY) ? touch.clientY : 0) - start.y;
    const distanceX = (Number.isFinite(touch.clientX) ? touch.clientX : 0) - start.x;
    if (distanceY > 90 && distanceY > Math.abs(distanceX) * 1.2) {
      onDismiss();
    }
  }

  return {
    onTouchStartCapture: handleTouchStart,
    onTouchEndCapture: handleTouchEnd,
    onTouchCancelCapture: () => { touchStart.current = null; },
  };
}
