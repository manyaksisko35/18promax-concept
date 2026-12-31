import { useSyncExternalStore } from 'react';

/** Dakikada bir değişen gerçek zaman. Sunucuda null döner. */
const minute = () => Math.floor(Date.now() / 60000);
const subscribe = (l: () => void) => {
  const id = window.setInterval(l, 1000);
  return () => window.clearInterval(id);
};
export const useMinute = () => useSyncExternalStore<number | null>(subscribe, minute, () => null);
