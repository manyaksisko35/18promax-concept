import { ClockFace, panelMask } from './clockface';
import { clamp01, lerp, smooth } from './scroll';

/** Telefonun ekranı: 942 × 2048'lik canlı bir canvas. Saat gerçek, etkinlikler gerçekten çalışıyor. */
export const SCREEN_W = 942;
export const SCREEN_H = 2048;

export type Activity = 'three' | 'music' | 'timer' | 'nav';
export type SiriLine = { ask: string; answer: string; source: string };
export type ScreenState = {
  mode: 'lock' | 'charge' | 'island' | 'siri';
  charge: { label: string; sub: string; level: number };
  activity: Activity;
  siri: SiriLine | null;
};

/** Sayfayla aynı yazı tipi: Safari'de SF Pro, diğerlerinde Inter. */
let face = '';
const CX = SCREEN_W / 2;
const ISLAND = { y: 31, w: 212, h: 78 };
const TIMER_LEN = 12 * 60;

const font = (size: number, weight = 500) => {
  face ||= getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'system-ui';
  return `${weight} ${size}px ${face}`;
};
const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dayName = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function rr(x: Ctx, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  // açılıp kapanırken ara boyutlar eksiye düşebilir; eksi yarıçap tarayıcıda hata fırlatır
  x.roundRect(l, t, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
}

function wrap(x: Ctx, text: string, max: number) {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (x.measureText(next).width > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export class PhoneScreen {
  private canvas: HTMLCanvasElement | OffscreenCanvas;
  private x: Ctx;
  private clock = new ClockFace();
  private panel = panelMask();
  private walls = new Map<string, HTMLImageElement>();
  private wall = 'burgundy';
  private light = false;
  private accent = '#ffb9c6';
  private state: ScreenState = {
    mode: 'lock',
    charge: { label: '%100', sub: '43 saate kadar video', level: 1 },
    activity: 'three',
    siri: null,
  };
  private weights = { charge: 0, island: 0, siri: 0 };
  private level = 1;
  private island = { w: ISLAND.w, h: ISLAND.h, open: 0 };
  private shown: Activity = 'three';
  private siriStart = 0;
  private t0 = performance.now();
  private lastMinute = -1;
  private dirty = true;
  private touch = window.matchMedia('(pointer: coarse)').matches;
  private last = 0;

  constructor() {
    // telefonda ekran en çok ~700 piksel genişlikte görünür; küçük doku GPU'ya çok daha hızlı gider
    const k = this.touch ? 0.75 : 1;
    const w = Math.round(SCREEN_W * k);
    const h = Math.round(SCREEN_H * k);
    const off = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(w, h);
    const ctx = off?.getContext('2d', { alpha: false });
    if (off && ctx) {
      this.canvas = off;
      this.x = ctx;
    } else {
      this.canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
      this.x = this.canvas.getContext('2d', { alpha: false })!;
    }
    this.x.scale(k, k);
    document.fonts?.ready.then(() => {
      this.dirty = true;
    });
  }

  /**
   * Son çizilen ekran. ImageBitmap, GPU'dan hiç çıkmadan dokuya kopyalanır: telefonda 34 ms yerine 5 ms.
   * Her çizim tuvali baştan boyadığı için tuvalin boşalması sorun olmaz.
   */
  grab(): HTMLCanvasElement | ImageBitmap {
    return 'transferToImageBitmap' in this.canvas ? this.canvas.transferToImageBitmap() : this.canvas;
  }

  addWallpaper(id: string, img: HTMLImageElement) {
    this.walls.set(id, img);
    this.dirty = true;
  }

  setColor(id: string, light: boolean, accent: string) {
    this.wall = id;
    this.light = light;
    this.accent = accent;
    this.dirty = true;
  }

  set(patch: Partial<ScreenState>) {
    // kaydırma aynı kipi defalarca bildirir; değişmeyen ekranı çizip GPU'ya yüklemek kareyi üç katına çıkarıyordu
    if ((Object.keys(patch) as (keyof ScreenState)[]).every((k) => patch[k] === this.state[k])) return;
    if (patch.siri && patch.siri !== this.state.siri) this.siriStart = performance.now();
    this.state = { ...this.state, ...patch };
    this.dirty = true;
  }

  /** Çizim yapıldıysa true döner; böylece doku yalnızca gerektiğinde GPU'ya yüklenir. */
  update(now: number): boolean {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    const minute = new Date().getMinutes();
    let moving = false;
    const go = (v: number, to: number, k = 9) => {
      if (Math.abs(to - v) < 0.002) return to;
      moving = true;
      return lerp(v, to, 1 - Math.exp(-k * dt));
    };
    const { mode, charge, activity } = this.state;
    const w = this.weights;
    w.charge = go(w.charge, mode === 'charge' ? 1 : 0);
    w.island = go(w.island, mode === 'island' ? 1 : 0);
    w.siri = go(w.siri, mode === 'siri' ? 1 : 0);
    this.level = go(this.level, charge.level, 4);

    const size = { three: [640, 92], music: [862, 372], timer: [862, 176], nav: [862, 196] }[activity];
    const on = mode === 'island';
    const settled = this.shown === activity;
    this.island.open = go(this.island.open, on && settled ? 1 : 0, settled ? 8 : 22);
    if (!settled && this.island.open < 0.08) this.shown = activity;
    const px = (v: number, to: number) => (Math.abs(to - v) < 0.4 ? to : ((moving = true), lerp(v, to, 1 - Math.exp(-11 * dt))));
    this.island.w = px(this.island.w, on ? size[0] : ISLAND.w);
    this.island.h = px(this.island.h, on ? size[1] : ISLAND.h);

    // dokuyu GPU'ya yüklemek pahalı: duran ekran hiç, canlı ekran telefonda saniyede 15 kez yenilenir
    const live = w.island > 0.01 || (w.siri > 0.01 && now - this.siriStart < 9000);
    const due = now - this.last > (moving ? (this.touch ? 32 : 24) : this.touch ? 66 : 40);
    if (!(this.dirty || minute !== this.lastMinute || ((moving || live) && due))) {
      return false;
    }
    this.last = now;
    this.lastMinute = minute;
    this.dirty = false;
    this.draw(now);
    return true;
  }

  private ink(a: number) {
    return this.light ? `rgba(24,32,56,${a})` : `rgba(255,255,255,${a})`;
  }

  private draw(now: number) {
    const x = this.x;
    const w = this.weights;
    x.globalAlpha = 1;
    const img = this.walls.get(this.wall);
    if (img) x.drawImage(img, 0, 0, SCREEN_W, SCREEN_H);
    else {
      x.fillStyle = this.light ? '#cfd6e6' : '#1d1013';
      x.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }
    x.textBaseline = 'alphabetic';
    const lock = clamp01(1 - w.siri * 1.6);
    if (lock > 0.01) this.drawLock(lock, 1 - w.charge);
    if (w.charge > 0.01) this.drawCharge(w.charge, now);
    if (w.siri > 0.01) this.drawSiri(w.siri, now);
    this.drawStatus();
    this.drawIsland(now);
    x.globalAlpha = 0.9;
    x.fillStyle = this.ink(0.85);
    rr(x, CX - 150, SCREEN_H - 30, 300, 11, 6);
    x.fill();
    x.globalAlpha = 1;
  }

  private drawStatus() {
    const x = this.x;
    const a = 1 - this.weights.island * 0.999;
    x.globalAlpha = 1;
    x.fillStyle = this.ink(0.95);
    x.textAlign = 'center';
    if (this.weights.siri > 0.5) {
      x.font = font(40, 650);
      x.fillText(hhmm(new Date()), 165, 86);
    }
    x.globalAlpha = Math.max(0, a);
    // sinyal, Wi-Fi, pil
    const r = SCREEN_W - 70;
    for (let i = 0; i < 4; i++) {
      const h = 11 + i * 6;
      rr(x, r - 176 + i * 11, 86 - h, 8, h, 3);
      x.fill();
    }
    x.lineCap = 'round';
    x.strokeStyle = this.ink(0.95);
    x.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      x.beginPath();
      x.arc(r - 100, 85, 5 + i * 10, -Math.PI * 0.76, -Math.PI * 0.24);
      x.stroke();
    }
    x.lineWidth = 3;
    x.strokeStyle = this.ink(0.5);
    rr(x, r - 62, 58, 56, 28, 9);
    x.stroke();
    rr(x, r - 57, 63, 46, 18, 5);
    x.fill();
    x.globalAlpha = 1;
  }

  private drawLock(alpha: number, controls: number) {
    const x = this.x;
    const d = new Date();
    const isl = this.weights.island;
    x.globalAlpha = alpha * (1 - isl);
    x.textAlign = 'center';
    x.fillStyle = this.ink(0.92);
    x.font = font(48, 620);
    x.fillText(dayName.format(d), CX, 228);

    // uzun cam rakamlar; ada açılınca panelin arkasına doğru iner
    x.save();
    x.clip(this.panel, 'evenodd');
    x.globalAlpha = alpha * (1 - this.weights.charge);
    x.drawImage(this.clock.draw(hhmm(d), this.walls.get(this.wall), this.wall, this.light, this.accent), 0, 210 * isl);
    x.restore();

    if (controls > 0.01) {
      x.globalAlpha = alpha * controls;
      this.glass(70, SCREEN_H - 230, 128, 128, 64);
      this.glass(SCREEN_W - 198, SCREEN_H - 230, 128, 128, 64);
      x.fillStyle = this.ink(0.95);
      // fener
      const fx = 134;
      const fy = SCREEN_H - 166;
      rr(x, fx - 15, fy - 36, 30, 12, 4);
      x.fill();
      x.beginPath();
      x.moveTo(fx - 15, fy - 20);
      x.lineTo(fx + 15, fy - 20);
      x.lineTo(fx + 9, fy - 6);
      x.lineTo(fx + 9, fy + 34);
      x.lineTo(fx - 9, fy + 34);
      x.lineTo(fx - 9, fy - 6);
      x.closePath();
      x.fill();
      // kamera
      const cx = SCREEN_W - 134;
      x.lineWidth = 7;
      x.strokeStyle = this.ink(0.95);
      rr(x, cx - 34, fy - 22, 68, 48, 13);
      x.stroke();
      x.beginPath();
      x.arc(cx, fy + 2, 13, 0, 7);
      x.stroke();
      rr(x, cx - 13, fy - 34, 26, 12, 5);
      x.fill();
    }
    x.globalAlpha = 1;
  }

  private glass(l: number, t: number, w: number, h: number, r: number, fill = this.light ? 0.42 : 0.16) {
    const x = this.x;
    x.save();
    rr(x, l, t, w, h, r);
    x.fillStyle = `rgba(255,255,255,${fill})`;
    x.fill();
    const g = x.createLinearGradient(l, t, l + w * 0.4, t + h);
    g.addColorStop(0, 'rgba(255,255,255,.75)');
    g.addColorStop(0.45, 'rgba(255,255,255,.08)');
    g.addColorStop(1, 'rgba(255,255,255,.4)');
    x.strokeStyle = g;
    x.lineWidth = 3;
    x.stroke();
    x.restore();
  }

  private drawCharge(a: number, now: number) {
    const x = this.x;
    const y = 590;
    const R = 270;
    x.globalAlpha = a;
    x.lineCap = 'round';
    x.lineWidth = 34;
    x.strokeStyle = this.ink(0.16);
    x.beginPath();
    x.arc(CX, y, R, 0, Math.PI * 2);
    x.stroke();
    const end = -Math.PI / 2 + Math.PI * 2 * Math.max(0.004, this.level);
    x.strokeStyle = '#34d158';
    x.beginPath();
    x.arc(CX, y, R, -Math.PI / 2, end);
    x.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(now / 380);
    x.globalAlpha = a * 0.5 * pulse;
    x.fillStyle = '#d6ffe0';
    x.beginPath();
    x.arc(CX + Math.cos(end) * R, y + Math.sin(end) * R, 15, 0, 7);
    x.fill();
    x.globalAlpha = a;
    x.fillStyle = this.ink(0.97);
    x.textAlign = 'center';
    let size = 124;
    x.font = font(size, 650);
    while (x.measureText(this.state.charge.label).width > 370) {
      size -= 6;
      x.font = font(size, 650);
    }
    x.fillText(this.state.charge.label, CX, y + 34);
    x.font = font(34, 550);
    x.fillStyle = this.ink(0.78);
    x.fillText(this.state.charge.sub, CX, y + 94);
    // şimşek
    x.fillStyle = '#34d158';
    x.beginPath();
    x.moveTo(CX + 10, y - 176);
    x.lineTo(CX - 24, y - 118);
    x.lineTo(CX - 2, y - 118);
    x.lineTo(CX - 10, y - 76);
    x.lineTo(CX + 24, y - 134);
    x.lineTo(CX + 2, y - 134);
    x.closePath();
    x.fill();
    x.globalAlpha = 1;
  }

  private drawSiri(a: number, now: number) {
    const x = this.x;
    x.globalAlpha = a * (this.light ? 0.55 : 0.5);
    x.fillStyle = this.light ? '#eef2fb' : '#0c0608';
    x.fillRect(0, 0, SCREEN_W, SCREEN_H);
    x.globalAlpha = a;
    const line = this.state.siri;
    const t = (now - this.siriStart) / 1000;

    // altta nefes alan ışık
    const by = SCREEN_H - 190;
    const hue = ['#ff7ab8', '#8f7bff', '#47c8ff', '#ffb35c'];
    hue.forEach((c, i) => {
      const k = now / 900 + (i * Math.PI) / 2;
      const ex = CX + Math.cos(k) * 84;
      const ey = by + Math.sin(k * 1.3) * 16;
      const g = x.createRadialGradient(ex, ey, 0, ex, ey, 170);
      g.addColorStop(0, `${c}cc`);
      g.addColorStop(1, `${c}00`);
      x.fillStyle = g;
      x.fillRect(ex - 170, ey - 170, 340, 340);
    });
    this.glass(CX - 190, by - 62, 380, 124, 62, this.light ? 0.5 : 0.2);

    if (line) {
      x.textAlign = 'left';
      x.font = font(46, 520);
      const askLines = wrap(x, line.ask, 560);
      const aw = Math.max(...askLines.map((l) => x.measureText(l).width)) + 84;
      const ah = askLines.length * 60 + 58;
      const ap = smooth(t / 0.45);
      x.globalAlpha = a * ap;
      x.fillStyle = '#1f7cf4';
      const ay = 250 + (1 - ap) * 40;
      rr(x, SCREEN_W - 56 - aw, ay, aw, ah, 52);
      x.fill();
      x.fillStyle = '#fff';
      askLines.forEach((l, i) => x.fillText(l, SCREEN_W - 56 - aw + 42, ay + 74 + i * 60));

      const top = 250 + ah + 56;
      if (t < 1.35) {
        x.globalAlpha = a * smooth((t - 0.5) / 0.3);
        for (let i = 0; i < 3; i++) {
          x.fillStyle = this.ink(0.35 + 0.45 * Math.max(0, Math.sin(now / 160 - i * 0.9)));
          x.beginPath();
          x.arc(92 + i * 38, top + 40, 11, 0, 7);
          x.fill();
        }
      } else {
        x.globalAlpha = a;
        x.font = font(50, 540);
        const all = wrap(x, line.answer, 800);
        let left = Math.floor((t - 1.35) * 46);
        x.fillStyle = this.ink(0.97);
        all.forEach((l, i) => {
          if (left > 0) x.fillText(l.slice(0, left), 64, top + 56 + i * 68);
          left -= l.length;
        });
        if (left > 0) {
          const cy = top + 56 + all.length * 68 + 4;
          x.globalAlpha = a * smooth(left / 20);
          x.font = font(36, 560);
          const cw = x.measureText(line.source).width + 72;
          this.glass(60, cy, cw, 78, 39);
          x.fillStyle = this.ink(0.85);
          x.fillText(line.source, 96, cy + 52);
        }
      }
    }
    x.globalAlpha = 1;
  }

  private drawIsland(now: number) {
    const x = this.x;
    const { w, h, open } = this.island;
    if (this.weights.island < 0.01 && w <= ISLAND.w + 1) return;
    x.globalAlpha = 1;
    x.fillStyle = '#000';
    const l = CX - w / 2;
    const t = ISLAND.y - Math.min(8, (h - ISLAND.h) * 0.4);
    rr(x, l, t, w, h, h < 130 ? h / 2 : 82);
    x.fill();
    if (open < 0.02) return;
    x.save();
    rr(x, l, t, w, h, h < 130 ? h / 2 : 82);
    x.clip();
    x.globalAlpha = smooth(open);
    const secs = (now - this.t0) / 1000;
    const remain = TIMER_LEN - (secs % TIMER_LEN);
    const clock = `${Math.floor(remain / 60)}:${pad(Math.floor(remain % 60))}`;
    const mid = t + h / 2;

    if (this.shown === 'three') {
      this.cover(l + 18, mid - 28, 56, 15);
      this.bars(l + 92, mid, now, 4);
      this.arrow(l + w - 172, mid, 0.6);
      x.font = font(34, 650);
      x.fillStyle = '#ff9f0a';
      x.textAlign = 'right';
      x.fillText(clock, l + w - 30, mid + 12);
    } else if (this.shown === 'music') {
      const len = 214;
      const pos = secs % len;
      this.cover(l + 46, t + 100, 128, 30);
      x.textAlign = 'left';
      x.fillStyle = '#fff';
      x.font = font(42, 650);
      x.fillText('Gece Vapuru', l + 200, t + 152);
      x.fillStyle = 'rgba(255,255,255,.6)';
      x.font = font(36, 500);
      x.fillText('Kadıköy – Karaköy', l + 200, t + 202);
      this.bars(l + w - 116, t + 160, now, 5);
      const bx = l + 128;
      const bw = w - 256;
      x.fillStyle = 'rgba(255,255,255,.25)';
      rr(x, bx, t + 262, bw, 11, 6);
      x.fill();
      x.fillStyle = '#fff';
      rr(x, bx, t + 262, Math.max(11, (bw * pos) / len), 11, 6);
      x.fill();
      x.font = font(26, 550);
      x.fillStyle = 'rgba(255,255,255,.6)';
      x.textAlign = 'right';
      x.fillText(`${Math.floor(pos / 60)}:${pad(Math.floor(pos % 60))}`, bx - 16, t + 276);
      x.textAlign = 'left';
      x.fillText(`-${Math.floor((len - pos) / 60)}:${pad(Math.floor((len - pos) % 60))}`, bx + bw + 16, t + 276);
      x.fillStyle = '#fff';
      const cy = t + 326;
      rr(x, CX - 17, cy - 21, 12, 42, 4);
      x.fill();
      rr(x, CX + 5, cy - 21, 12, 42, 4);
      x.fill();
      for (const s of [-1, 1])
        for (const o of [0, 26]) {
          const ox = CX + s * (104 + o);
          x.beginPath();
          x.moveTo(ox, cy - 17);
          x.lineTo(ox + s * 26, cy);
          x.lineTo(ox, cy + 17);
          x.closePath();
          x.fill();
        }
    } else if (this.shown === 'timer') {
      x.lineWidth = 9;
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(255,159,10,.3)';
      x.beginPath();
      x.arc(l + 104, mid + 22, 40, 0, 7);
      x.stroke();
      x.strokeStyle = '#ff9f0a';
      x.beginPath();
      x.arc(l + 104, mid + 22, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (remain / TIMER_LEN));
      x.stroke();
      x.fillStyle = 'rgba(255,255,255,.65)';
      x.font = font(34, 520);
      x.textAlign = 'left';
      x.fillText('Çay demleniyor', l + 176, mid + 34);
      x.textAlign = 'right';
      x.fillStyle = '#ff9f0a';
      x.font = font(76, 560);
      x.fillText(clock, l + w - 50, mid + 50);
    } else {
      this.arrow(l + 108, mid + 24, 1.25);
      x.textAlign = 'left';
      x.fillStyle = '#fff';
      x.font = font(48, 650);
      x.fillText(`${Math.max(20, 350 - Math.floor(secs * 1.4) % 330)} m`, l + 196, mid + 22);
      x.fillStyle = 'rgba(255,255,255,.65)';
      x.font = font(34, 520);
      x.fillText('Galata Kulesi için sağa dön', l + 196, mid + 68);
    }
    x.restore();
    x.globalAlpha = 1;
  }

  private cover(l: number, t: number, s: number, r: number) {
    const x = this.x;
    const g = x.createLinearGradient(l, t, l + s, t + s);
    g.addColorStop(0, '#1d3b72');
    g.addColorStop(0.55, '#e2785d');
    g.addColorStop(1, '#ffd08a');
    x.fillStyle = g;
    rr(x, l, t, s, s, r);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,.9)';
    x.beginPath();
    x.arc(l + s * 0.68, t + s * 0.32, s * 0.1, 0, 7);
    x.fill();
  }

  private bars(l: number, y: number, now: number, n: number) {
    const x = this.x;
    x.fillStyle = '#ffb07d';
    for (let i = 0; i < n; i++) {
      const h = 12 + 26 * Math.abs(Math.sin(now / (210 + i * 47) + i * 1.7));
      rr(x, l + i * 13, y - h / 2, 8, h, 4);
      x.fill();
    }
  }

  private arrow(cx: number, cy: number, s: number) {
    const x = this.x;
    x.save();
    x.translate(cx, cy);
    x.scale(s, s);
    x.strokeStyle = '#4da3ff';
    x.lineWidth = 11;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(-22, 32);
    x.lineTo(-22, 4);
    x.quadraticCurveTo(-22, -14, -4, -14);
    x.lineTo(28, -14);
    x.moveTo(12, -32);
    x.lineTo(30, -14);
    x.lineTo(12, 4);
    x.stroke();
    x.restore();
  }
}
