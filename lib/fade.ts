import { pageHeight } from './scroll';

/**
 * Yerinde geçiş. Telefonda sayfayı tarayıcı, camları ve 3D telefonu WebGL kaydırır; ikisi aynı karede
 * yetişmediği için hareket eden bir cam yazısından kopar. Bu yüzden yapışkan bölümler üst üste biner,
 * içerikleri hiç kaymaz: eskisi yerinde solar, yenisi yerinde belirir, cam da onlarla birlikte.
 */
export const LEAD = 0.5;
/** Telefon, biten bölümün yazısı sönerken yola çıkar; yeni yazı okunur hale gelmeden yerine oturur (sınırdan uzaklık). */
export const LEAVE = 0.34;
export const ARRIVE = 0.26;

/** in, out: belirmenin başladığı ve solmanın bittiği yer, bölüm sınırından ekran boyu cinsinden uzaklık. Arada telefon yer değiştirir. */
type Pin = { pin: HTMLElement; first: boolean; start: number; end: number; in: number; out: number; v: number; shown: number };
let pins: Pin[] = [];
/** Akan kartların yanında içerikler üst üste binmesin diye pay daha geniş. */
const FLOW = '.flow, .highlights';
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
    const near = (el: Element | null) => !!el?.matches(FLOW);
    return {
      pin, first: i === 0, start, end: start + sec.offsetHeight - vh,
      in: near(sec.previousElementSibling) ? 0.16 : 0.1, out: near(sec.nextElementSibling) ? 0.26 : 0.2,
      v: pins[i]?.v ?? -1, shown: pins[i]?.shown ?? -1,
    };
  });
}

/** dt: saniye; 0 ise geçiş beklemeden yerine oturur. */
export function updatePins(dt = 0) {
  const y = window.scrollY;
  const vh = pageHeight();
  const k = dt ? 1 - Math.exp(-14 * dt) : 1;
  for (const p of pins) {
    const from = (y - p.start) / vh;
    const left = (p.end - y) / vh;
    const goal = Math.min(p.first ? 1 : ramp((from - p.in) / 0.28), ramp((left - p.out) / (0.48 - p.out)));
    // hızlı kaydırınca içerik bir anda yok olmaz; ama bölüm yapışkanlıktan çıkmadan mutlaka kaybolur
    const limit = Math.min(p.first ? 1 : from / p.in, left / p.out, 1);
    let v = p.v < 0 || Math.abs(goal - p.v) < 0.006 ? goal : p.v + (goal - p.v) * k;
    v = Math.max(0, Math.min(v, limit));
    p.v = v;
    const shown = Math.round(v * 200) / 200;
    if (shown === p.shown) continue;
    p.shown = shown;
    values.set(p.pin, shown);
    p.pin.style.opacity = String(shown);
    p.pin.style.visibility = shown < 0.01 ? 'hidden' : 'visible';
    p.pin.style.pointerEvents = shown < 0.6 ? 'none' : '';
  }
}

/** Bir öğenin içinde durduğu bölümün görünürlüğü; yapışkan bölümde değilse 1. */
export function fadeOf(el: Element) {
  const pin = el.closest('.pin');
  return pin ? (values.get(pin) ?? 1) : 1;
}
