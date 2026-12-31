import { clamp01, lerp } from './scroll';

/** Boğaz'da bir gece ve net bir çay bardağı: arkadaki ışıklar diyaframa göre şekil değiştirir. */
type Light = { x: number; y: number; c: number; i: number; ph: number };
const TINTS = ['255,196,120', '255,150,84', '255,236,204', '132,186,255', '255,108,112', '150,240,214'];

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const LIGHTS: Light[] = (() => {
  const r = rng(41);
  const out: Light[] = [];
  const add = (x: number, y: number, c: number, i: number) => out.push({ x, y, c, i, ph: r() * 7 });
  // köprü: askı kablosu ve tabliye
  for (let k = 0; k <= 22; k++) {
    const t = k / 22;
    const s = (t - 0.5) * 2;
    add(0.08 + t * 0.84, 0.2 + 0.2 * s * s * -1 + 0.2, 3, 0.55);
    if (k % 2 === 0) add(0.02 + t * 0.96, 0.435, 0, 0.8);
  }
  for (let k = 0; k < 46; k++) add(r(), 0.47 + r() * 0.13, Math.floor(r() * 6), 0.35 + r() * 0.65);
  for (let k = 0; k < 16; k++) add(r(), 0.62 + r() * 0.12, r() > 0.5 ? 0 : 1, 0.16 + r() * 0.2);
  return out;
})();

export class BokehScene {
  private x: CanvasRenderingContext2D;
  private back = document.createElement('canvas');
  private sprites: HTMLCanvasElement[] = [];
  private spriteKey = '';

  constructor(private cv: HTMLCanvasElement) {
    this.x = cv.getContext('2d')!;
  }

  private sprite(R: number, round: number) {
    const key = `${R.toFixed(1)}|${round.toFixed(2)}`;
    if (key === this.spriteKey) return;
    this.spriteKey = key;
    const s = Math.ceil(R * 2 + 6);
    this.sprites = TINTS.map((c, i) => {
      const cv = this.sprites[i] ?? document.createElement('canvas');
      cv.width = s;
      cv.height = s;
      const x = cv.getContext('2d')!;
      x.translate(s / 2, s / 2);
      x.beginPath();
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2;
        const m = ((a + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6;
        const rad = R * lerp(1, Math.cos(Math.PI / 6) / Math.cos(m), round);
        x.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      x.closePath();
      const g = x.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, `rgba(${c},.62)`);
      g.addColorStop(0.8, `rgba(${c},.74)`);
      g.addColorStop(1, `rgba(${c},1)`);
      x.fillStyle = g;
      x.fill();
      return cv;
    });
  }

  draw(f: number, time: number) {
    const { x, cv } = this;
    const W = cv.width;
    const H = cv.height;
    if (!W || !H) return;
    const u = Math.max(W, H * 1.2);
    const open = Math.pow(1.48 / f, 1.55);
    const R = u * 0.05 * open;
    const star = clamp01((f - 2.3) / 1.7);
    this.scenery(W, H, R);
    x.globalCompositeOperation = 'source-over';
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(this.back, 0, 0, W, H);

    this.sprite(R, clamp01((f - 1.6) / 1.1));
    x.globalCompositeOperation = 'lighter';
    // aynı ışık daha küçük bir alana toplanır
    const gain = lerp(0.95, 0.42, open);
    const half = this.sprites[0].width / 2;
    for (const l of LIGHTS) {
      const px = l.x * W;
      const py = l.y * H;
      const tw = 0.86 + 0.14 * Math.sin(time * 1.7 + l.ph);
      x.globalAlpha = Math.min(1, l.i * gain * tw);
      x.drawImage(this.sprites[l.c], px - half, py - half);
      if (star > 0.02 && l.i > 0.5) {
        const len = u * 0.075 * star * l.i * tw;
        x.strokeStyle = `rgba(${TINTS[l.c]},1)`;
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3 + Math.PI / 2;
          const dx = Math.cos(a) * len;
          const dy = Math.sin(a) * len;
          x.globalAlpha = 0.55 * star * tw;
          x.lineWidth = Math.max(1, u * 0.0014);
          x.beginPath();
          x.moveTo(px - dx, py - dy);
          x.lineTo(px + dx, py + dy);
          x.stroke();
          x.globalAlpha = 0.8 * star * tw;
          x.lineWidth = Math.max(1.4, u * 0.0028);
          x.beginPath();
          x.moveTo(px - dx * 0.4, py - dy * 0.4);
          x.lineTo(px + dx * 0.4, py + dy * 0.4);
          x.stroke();
        }
      }
    }
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    this.tea(W, H, time);
  }

  private scenery(W: number, H: number, R: number) {
    // küçük bir tuvale çizip büyütmek, her tarayıcıda çalışan ucuz bir bulanıklık
    const k = Math.min(1, 1.6 / Math.max(1.6, R * 0.55));
    const b = this.back;
    const w = Math.max(24, Math.round(W * k));
    const h = Math.max(24, Math.round(H * k));
    if (b.width !== w || b.height !== h) {
      b.width = w;
      b.height = h;
    }
    const x = b.getContext('2d')!;
    const sky = x.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b1230');
    sky.addColorStop(0.34, '#2b2350');
    sky.addColorStop(0.5, '#6e3557');
    sky.addColorStop(0.62, '#1c1c3c');
    sky.addColorStop(1, '#0a0d1e');
    x.fillStyle = sky;
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#150f26';
    x.beginPath();
    x.moveTo(0, h * 0.6);
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      x.lineTo(t * w, h * (0.5 - 0.035 * Math.sin(t * 5.2 + 0.6) - 0.02 * Math.sin(t * 13)));
    }
    x.lineTo(w, h * 0.6);
    x.fill();
    x.strokeStyle = '#1a1430';
    x.lineWidth = Math.max(1, h * 0.012);
    x.beginPath();
    x.moveTo(0, h * 0.445);
    x.lineTo(w, h * 0.445);
    x.stroke();
    x.fillStyle = '#1a1430';
    for (const p of [0.1, 0.9]) x.fillRect(p * w - w * 0.008, h * 0.19, w * 0.016, h * 0.3);
  }

  private tea(W: number, H: number, time: number) {
    const x = this.x;
    const s = Math.min(H * 0.62, W * 0.78);
    x.save();
    // masa
    const ty = H * 0.86;
    const t = x.createLinearGradient(0, ty, 0, H);
    t.addColorStop(0, '#3a2018');
    t.addColorStop(1, '#170b09');
    x.fillStyle = t;
    x.fillRect(0, ty, W, H - ty);
    x.fillStyle = 'rgba(255,190,130,.35)';
    x.fillRect(0, ty, W, Math.max(1, H * 0.003));

    x.translate(W * 0.5, ty + s * 0.055);
    // tabak
    const ell = (cy: number, rx: number, ry: number, fill: string | CanvasGradient) => {
      x.fillStyle = fill;
      x.beginPath();
      x.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
      x.fill();
    };
    ell(s * 0.035, s * 0.36, s * 0.06, 'rgba(0,0,0,.45)');
    const pl = x.createLinearGradient(-s * 0.33, 0, s * 0.33, 0);
    pl.addColorStop(0, '#f6efe8');
    pl.addColorStop(0.5, '#cfc3ba');
    pl.addColorStop(1, '#8d7f78');
    ell(0.012 * s, s * 0.33, s * 0.055, pl);
    ell(0.002 * s, s * 0.29, s * 0.043, '#b23a3a');
    ell(0, s * 0.275, s * 0.04, '#e9dfd6');
    ell(0, s * 0.15, s * 0.024, 'rgba(120,40,10,.5)');

    // ince belli bardak
    const prof: [number, number][] = [
      [0, 0.115], [0.03, 0.135], [0.12, 0.148], [0.24, 0.128], [0.34, 0.108], [0.42, 0.108], [0.54, 0.13], [0.66, 0.158], [0.72, 0.168],
    ];
    const side = (top: number, inset: number) => {
      const pts = prof.filter(([y]) => y <= top);
      x.beginPath();
      pts.forEach(([y, r], i) => {
        const px = (r - inset) * s;
        if (!i) x.moveTo(px, -y * s - inset * s);
        else {
          const [y0, r0] = pts[i - 1];
          x.bezierCurveTo((r0 - inset) * s, -(y0 + (y - y0) * 0.5) * s, px, -(y0 + (y - y0) * 0.5) * s, px, -y * s);
        }
      });
      [...pts].reverse().forEach(([y, r], i, all) => {
        const px = -(r - inset) * s;
        if (!i) x.lineTo(px, -y * s);
        else {
          const [y0, r0] = all[i - 1];
          x.bezierCurveTo(-(r0 - inset) * s, -(y0 + (y - y0) * 0.5) * s, px, -(y0 + (y - y0) * 0.5) * s, px, -y * s - (i === all.length - 1 ? inset * s : 0));
        }
      });
      x.closePath();
    };
    side(0.72, 0);
    x.fillStyle = 'rgba(210,226,255,.1)';
    x.fill();
    const top = 0.54;
    const tg = x.createLinearGradient(-s * 0.15, 0, s * 0.15, 0);
    tg.addColorStop(0, '#5c1204');
    tg.addColorStop(0.28, '#c23c0a');
    tg.addColorStop(0.55, '#f08a24');
    tg.addColorStop(0.78, '#b93408');
    tg.addColorStop(1, '#4a0d03');
    side(top, 0.012);
    x.fillStyle = tg;
    x.fill();
    x.fillStyle = '#d9621a';
    x.beginPath();
    x.ellipse(0, -top * s, s * 0.118, s * 0.02, 0, 0, 7);
    x.fill();
    x.fillStyle = 'rgba(255,214,150,.55)';
    x.beginPath();
    x.ellipse(-s * 0.02, -top * s, s * 0.07, s * 0.009, 0, 0, 7);
    x.fill();
    side(0.72, 0);
    x.lineWidth = Math.max(1, s * 0.005);
    x.strokeStyle = 'rgba(255,255,255,.42)';
    x.stroke();
    x.beginPath();
    x.ellipse(0, -0.72 * s, s * 0.168, s * 0.026, 0, 0, 7);
    x.strokeStyle = 'rgba(255,255,255,.75)';
    x.stroke();
    // yansımalar
    x.lineCap = 'round';
    x.strokeStyle = 'rgba(255,255,255,.72)';
    x.lineWidth = s * 0.012;
    x.beginPath();
    x.moveTo(-s * 0.128, -s * 0.65);
    x.quadraticCurveTo(-s * 0.09, -s * 0.5, -s * 0.083, -s * 0.4);
    x.stroke();
    x.beginPath();
    x.moveTo(-s * 0.1, -s * 0.24);
    x.quadraticCurveTo(-s * 0.125, -s * 0.15, -s * 0.108, -s * 0.07);
    x.stroke();
    x.strokeStyle = 'rgba(255,210,160,.5)';
    x.lineWidth = s * 0.006;
    x.beginPath();
    x.moveTo(s * 0.13, -s * 0.62);
    x.quadraticCurveTo(s * 0.092, -s * 0.48, s * 0.088, -s * 0.38);
    x.stroke();
    // buhar
    for (let i = 0; i < 3; i++) {
      x.beginPath();
      for (let k = 0; k <= 22; k++) {
        const q = k / 22;
        const px = (i - 1) * s * 0.06 + Math.sin(q * 5 + time * 1.1 + i * 2) * s * 0.028 * q;
        x[k ? 'lineTo' : 'moveTo'](px, -s * (0.76 + q * 0.3));
      }
      const g = x.createLinearGradient(0, -s * 0.76, 0, -s * 1.06);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.35, 'rgba(255,255,255,.13)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.strokeStyle = g;
      x.lineWidth = s * 0.03;
      x.stroke();
    }
    x.restore();
  }
}
