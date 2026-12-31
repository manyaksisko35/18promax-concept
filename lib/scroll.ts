import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import type Lenis from 'lenis';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let lenis: Lenis | null = null;
export const setLenis = (l: Lenis | null) => {
  lenis = l;
};

const pageTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

export function scrollToY(y: number) {
  const dist = Math.abs(y - window.scrollY);
  const duration = Math.min(2.4, 0.8 + dist / (window.innerHeight * 7));
  if (lenis) lenis.scrollTo(y, { duration });
  else window.scrollTo({ top: y });
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const enter = Number(el.dataset.enter ?? 0);
  scrollToY(pageTop(el) + enter * Math.max(0, el.offsetHeight - window.innerHeight));
}

/** Yapışkan bir bölümün p (0..1) noktasına kaydırır. */
export function scrollToProgress(el: HTMLElement | null, p: number) {
  if (el) scrollToY(pageTop(el) + p * Math.max(1, el.offsetHeight - window.innerHeight));
}

/* Tur: sayfayı baştan sona sabit hızla gezdirir. */
let touring = false;
const tourListeners = new Set<() => void>();
const setTouring = (v: boolean) => {
  touring = v;
  tourListeners.forEach((l) => l());
};

export function stopTour() {
  if (!touring) return;
  setTouring(false);
  lenis?.stop();
  lenis?.start();
}

export function startTour() {
  if (!lenis) {
    scrollToId('tasarim');
    return;
  }
  const end = document.getElementById('gecis');
  if (!end) return;
  const to = pageTop(end);
  const left = Math.max(0, to - window.scrollY) / window.innerHeight;
  setTouring(true);
  lenis.scrollTo(to, { duration: Math.max(4, left * 3.1), easing: (t) => t, onComplete: () => setTouring(false) });
}

const subscribeTour = (l: () => void) => {
  tourListeners.add(l);
  return () => {
    tourListeners.delete(l);
  };
};
export const useTouring = () => useSyncExternalStore(subscribeTour, () => touring, () => false);

/** Bölüm içindeki ilerlemeyi (0..1) her kaydırmada bildirir. */
export function useProgress(ref: RefObject<HTMLElement | null>, cb: (p: number) => void) {
  const fn = useRef(cb);
  useEffect(() => {
    fn.current = cb;
  });
  useEffect(() => {
    let raf = 0;
    let last = -1;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const p = clamp01(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - window.innerHeight));
      if (p === last) return;
      last = p;
      fn.current(p);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    queue();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
    };
  }, [ref]);
}

const mq = '(prefers-reduced-motion: reduce)';
const subscribeMotion = (l: () => void) => {
  const m = window.matchMedia(mq);
  m.addEventListener('change', l);
  return () => m.removeEventListener('change', l);
};
export const useReducedMotion = () => useSyncExternalStore(subscribeMotion, () => window.matchMedia(mq).matches, () => false);
