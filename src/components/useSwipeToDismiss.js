import { useRef } from 'react';

export default function useSwipeToDismiss(onDismiss, enabled = true) {
  const touchStart = useRef(null);

  function handleTouchStart(event) {
    const touch = event.touches[0];
    if (!touch) return;
    touchStart.current = {
      x: Number.isFinite(touch.clientX) ? touch.clientX : 0,
      y: Number.isFinite(touch.clientY) ? touch.clientY : 0,
      canDismiss: enabled && (event.currentTarget.scrollTop === 0 || event.target.closest('.sheet-handle')),
    };
  }

  function handleTouchEnd(event) {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start?.canDismiss || !touch) return;

    const distanceY = (Number.isFinite(touch.clientY) ? touch.clientY : 0) - start.y;
    const distanceX = (Number.isFinite(touch.clientX) ? touch.clientX : 0) - start.x;
    if (distanceY > 90 && distanceY > Math.abs(distanceX) * 1.2) onDismiss();
  }

  return {
    onTouchStart: handleTouchStart,
    onTouchEnd: handleTouchEnd,
    onTouchCancel: () => { touchStart.current = null; },
  };
}
