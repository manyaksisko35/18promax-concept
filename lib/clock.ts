import { useSyncExternalStore } from 'react';

const minute = () => Math.floor(Date.now() / 60000);
const subscribe = (l: () => void) => {
  const id = window.setInterval(l, 1000);
  return () => window.clearInterval(id);
};
export const useMinute = () => useSyncExternalStore<number | null>(subscribe, minute, () => null);
