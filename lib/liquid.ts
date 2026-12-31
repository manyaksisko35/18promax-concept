/**
 * Liquid glass: öğenin kenarındaki pahı bir yer değiştirme haritasına çevirir ve
 * arkasındaki her şeyi (3D sahne dahil) gerçekten kırar. SVG filtresiyle çalışan
 * backdrop-filter yalnızca Chromium'da var; diğer tarayıcılar CSS'teki buzlu cama düşer.
 */
const NS = 'http://www.w3.org/2000/svg';
let host: SVGSVGElement | null = null;
let count = 0;

type Brand = { brand: string };
export function canRefract() {
  const ua = navigator as Navigator & { userAgentData?: { brands: Brand[]; mobile: boolean } };
  const data = ua.userAgentData;
  if (!data || data.mobile) return false;
  return data.brands.some((b) => b.brand === 'Chromium') && !window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
}

function el(name: string, attrs: Record<string, string | number>, parent: Element) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent.appendChild(n);
  return n;
}

function map(w: number, h: number, r: number, bezel: number) {
  const s = Math.min(1, 420 / Math.max(w, h));
  const cw = Math.max(8, Math.round(w * s));
  const ch = Math.max(8, Math.round(h * s));
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const x = cv.getContext('2d')!;
  const img = x.createImageData(cw, ch);
  const hw = w / 2;
  const hh = h / 2;
  for (let j = 0; j < ch; j++)
    for (let i = 0; i < cw; i++) {
      const px = (i + 0.5) / s - hw;
      const py = (j + 0.5) / s - hh;
      const qx = Math.abs(px) - (hw - r);
      const qy = Math.abs(py) - (hh - r);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const len = Math.hypot(ox, oy);
      const inside = r - (len + Math.min(Math.max(qx, qy), 0));
      let nx = 0;
      let ny = 0;
      if (len > 0.001) {
        nx = (ox / len) * Math.sign(px);
        ny = (oy / len) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      const t = Math.min(1, Math.max(0, 1 - inside / bezel));
      const m = 1 - Math.sqrt(1 - t * t * 0.98);
      const o = (j * cw + i) * 4;
      img.data[o] = Math.round(128 - nx * m * 127);
      img.data[o + 1] = Math.round(128 - ny * m * 127);
      img.data[o + 2] = 128;
      img.data[o + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  return cv.toDataURL();
}

export type LiquidOptions = { bezel: number; strength: number; blur: number };

export function attachLiquid(node: HTMLElement, { bezel, strength, blur }: LiquidOptions) {
  if (!host) {
    host = document.createElementNS(NS, 'svg');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.appendChild(host);
  }
  const id = `lq-${++count}`;
  const filter = el('filter', { id, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB', x: 0, y: 0 }, host);
  let last = '';
  let timer = 0;

  const build = () => {
    const w = node.offsetWidth;
    const h = node.offsetHeight;
    if (w < 8 || h < 8) return;
    const r = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, w / 2, h / 2);
    const key = `${w}|${h}|${r}`;
    if (key === last) return;
    last = key;
    const b = Math.min(bezel, Math.min(w, h) / 2);
    const href = map(w, h, Math.max(r, 1), b);
    filter.replaceChildren();
    filter.setAttribute('width', String(w));
    filter.setAttribute('height', String(h));
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: blur, result: 'soft' }, filter);
    el('feImage', { href, x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }, filter);
    // üç kanal biraz farklı kırılır: camın kenarında ince bir renk saçılması
    const ch: [string, number][] = [
      ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', 1.1],
      ['0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', 1],
      ['0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', 0.9],
    ];
    ch.forEach(([m, k], i) => {
      el('feDisplacementMap', { in: 'soft', in2: 'map', scale: strength * 2 * k, xChannelSelector: 'R', yChannelSelector: 'G', result: `d${i}` }, filter);
      el('feColorMatrix', { in: `d${i}`, type: 'matrix', values: m, result: `c${i}` }, filter);
    });
    el('feBlend', { in: 'c0', in2: 'c1', mode: 'screen', result: 'rg' }, filter);
    el('feBlend', { in: 'rg', in2: 'c2', mode: 'screen', result: 'rgb' }, filter);
    el('feColorMatrix', { in: 'rgb', type: 'saturate', values: 1.35 }, filter);
    node.style.setProperty('backdrop-filter', `url(#${id})`);
  };
  build();
  const ro = new ResizeObserver(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(build, 90);
  });
  ro.observe(node);
  return () => {
    window.clearTimeout(timer);
    ro.disconnect();
    filter.remove();
    node.style.removeProperty('backdrop-filter');
  };
}

/* İmleci izleyen parıltı: her camın kendi --gx/--gy değeri var. */
const glasses = new Set<HTMLElement>();
let listening = false;
let raf = 0;
let mx = 0;
let my = 0;

function sweep() {
  raf = 0;
  const items = [...glasses].map((g) => [g, g.getBoundingClientRect()] as const);
  for (const [g, r] of items) {
    if (r.bottom < -80 || r.top > window.innerHeight + 80) continue;
    g.style.setProperty('--gx', `${Math.round(mx - r.left)}px`);
    g.style.setProperty('--gy', `${Math.round(my - r.top)}px`);
  }
}

export function trackGlass(node: HTMLElement) {
  glasses.add(node);
  if (!listening) {
    listening = true;
    window.addEventListener(
      'pointermove',
      (e) => {
        mx = e.clientX;
        my = e.clientY;
        if (!raf) raf = requestAnimationFrame(sweep);
      },
      { passive: true }
    );
  }
  return () => {
    glasses.delete(node);
  };
}
