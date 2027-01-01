import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';
import type Lenis from 'lenis';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let svh = 0;
let svhFor = '';
/**
 * Yapışkan bölümlerin gerçek boyu (100svh). window.innerHeight kullanılmaz: telefonda adres çubuğu
 * açılıp kapandıkça değişir ve telefonla sayfa birbirinden kayar.
 */
export function pageHeight() {
  const key = `${window.innerWidth}|${window.screen.height}|${window.matchMedia('(pointer: coarse)').matches ? '' : window.innerHeight}`;
  if (key !== svhFor || !svh) {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:100vh;height:100svh';
    document.body.append(probe);
    svh = probe.offsetHeight || window.innerHeight;
    probe.remove();
    svhFor = key;
  }
  return svh;
}

let lenis: Lenis | null = null;
export const setLenis = (l: Lenis | null) => {
  lenis = l;
};

const pageTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

export function scrollToY(y: number) {
  const dist = Math.abs(y - window.scrollY);
  const duration = Math.min(2.4, 0.8 + dist / (pageHeight() * 7));
  if (lenis) lenis.scrollTo(y, { duration });
  else window.scrollTo({ top: y });
}

/** Bölümün içeriğinin tam göründüğü kaydırma aralığı: yapışkan bölümlerin iki ucunda yarımşar ekran geçişe ayrılır. */
function span(el: HTMLElement): [number, number] {
  const vh = pageHeight();
  const top = pageTop(el);
  const lead = el.id !== 'giris' && el.querySelector(':scope > .pin') ? vh / 2 : 0;
  return [top + lead, Math.max(1, el.offsetHeight - vh - lead * 2)];
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const [from, len] = span(el);
  scrollToY(from + Number(el.dataset.enter ?? 0) * len);
}

/** Yapışkan bir bölümün p (0..1) noktasına kaydırır. */
export function scrollToProgress(el: HTMLElement | null, p: number) {
  if (!el) return;
  const [from, len] = span(el);
  scrollToY(from + p * len);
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
  const left = Math.max(0, to - window.scrollY) / pageHeight();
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
      const [from, len] = span(el);
      const p = clamp01((window.scrollY - from) / len);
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
