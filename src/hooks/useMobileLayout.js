import { useSyncExternalStore } from 'react';

const mobile = window.matchMedia('(max-width: 767px), (hover: none) and (pointer: coarse)');
function subscribe(callback) {
  mobile.addEventListener('change', callback);
  return () => mobile.removeEventListener('change', callback);
}

export function useMobileLayout() {
  return useSyncExternalStore(subscribe, () => mobile.matches);
}
