import { useSyncExternalStore } from 'react';

// Keep wide touch devices on the desktop layout.
const compact = window.matchMedia('(width < 48rem)');
function subscribeCompact(callback) {
  compact.addEventListener('change', callback);
  return () => compact.removeEventListener('change', callback);
}
export function useCompactLayout() {
  return useSyncExternalStore(subscribeCompact, () => compact.matches);
}

const mobile = window.matchMedia('(max-width: 767px), (hover: none) and (pointer: coarse)');
function subscribe(callback) {
  mobile.addEventListener('change', callback);
  return () => mobile.removeEventListener('change', callback);
}

export function useMobileLayout() {
  return useSyncExternalStore(subscribe, () => mobile.matches);
}
