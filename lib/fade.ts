import { pageHeight } from './scroll';

/**
 * Yerinde geçiş. Telefonda sayfayı tarayıcı, camları ve 3D telefonu WebGL kaydırır; ikisi aynı karede
 * yetişmediği için hareket eden bir cam yazısından kopar. Bu yüzden yapışkan bölümler üst üste biner,
 * içerikleri hiç kaymaz: eskisi yerinde solar, yenisi yerinde belirir, cam da onlarla birlikte.
 */
export const LEAD = 0.5;

type Pin = { pin: HTMLElement; first: boolean; start: number; end: number; v: number };
let pins: Pin[] = [];
const values = new WeakMap<Element, number>();
const ramp = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export function measurePins() {
  const vh = pageHeight();
  pins = [...document.querySelectorAll<HTMLElement>('.pin')].map((pin, i) => {
    const sec = pin.parentElement!;
    const start = sec.getBoundingClientRect().top + window.scrollY;
    return { pin, first: i === 0, start, end: start + sec.offsetHeight - vh, v: pins[i]?.v ?? -1 };
  });
}

export function updatePins() {
  const y = window.scrollY;
  const vh = pageHeight();
  for (const p of pins) {
    const a = p.first ? 1 : ramp((y - p.start - vh * 0.16) / (vh * 0.26));
    const b = 1 - ramp((y - p.end + vh * 0.48) / (vh * 0.26));
    const v = Math.round(Math.min(a, b) * 200) / 200;
    if (v === p.v) continue;
    p.v = v;
    values.set(p.pin, v);
    p.pin.style.opacity = String(v);
    p.pin.style.visibility = v < 0.01 ? 'hidden' : 'visible';
    p.pin.style.pointerEvents = v < 0.6 ? 'none' : '';
  }
}

/** Bir öğenin içinde durduğu bölümün görünürlüğü; yapışkan bölümde değilse 1. */
export function fadeOf(el: Element) {
  const pin = el.closest('.pin');
  return pin ? (values.get(pin) ?? 1) : 1;
}
