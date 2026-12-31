/**
 * Kilit ekranının uzun cam saati. Rakamlar yazı tipi değil, eşit kalınlıkta çizilmiş yollardır;
 * böylece boyları uzarken çizgileri kalınlaşmaz. Alt uçları duvar kağıdındaki panelin arkasına girer.
 */
const TOP = 276;
const LOW = 1128;
const LEFT = 88;
const RIGHT = 854;
const STROKE = 52;
const GAP = 22;
const COLON = 98;

type Ctx = CanvasRenderingContext2D;
type Pen = (p: Path2D, x: number, y: number, w: number, h: number) => void;

const loop = (p: Path2D, x: number, y: number, w: number, h: number) => p.roundRect(x, y, w, h, Math.min(w, h) / 2);
const PENS: Record<string, Pen> = {
  0: loop,
  1: (p, x, y, w, h) => {
    p.moveTo(x + w * 0.02, y + w * 0.78);
    p.lineTo(x + w * 0.66, y + 4);
    p.lineTo(x + w * 0.66, y + h);
  },
  2: (p, x, y, w, h) => {
    const r = w / 2;
    p.moveTo(x, y + r + 60);
    p.lineTo(x, y + r);
    p.arc(x + r, y + r, r, Math.PI, 0);
    p.lineTo(x + w, y + h * 0.27);
    p.bezierCurveTo(x + w, y + h * 0.47, x, y + h * 0.5, x, y + h * 0.69);
    p.lineTo(x, y + h * 0.79);
    p.lineTo(x + w + 10, y + h * 0.79);
  },
  3: (p, x, y, w, h) => {
    const r = w / 2;
    const m = h * 0.44;
    p.moveTo(x, y + r + 60);
    p.lineTo(x, y + r);
    p.arc(x + r, y + r, r, Math.PI, 0);
    p.lineTo(x + w, y + m - r);
    p.arc(x + r, y + m - r, r, 0, Math.PI / 2);
    p.lineTo(x + r * 0.55, y + m);
    p.moveTo(x + r, y + m);
    p.arc(x + r, y + m + r, r, -Math.PI / 2, 0);
    p.lineTo(x + w, y + h - r);
    p.arc(x + r, y + h - r, r, 0, Math.PI);
    p.lineTo(x, y + h - r - 90);
  },
  4: (p, x, y, w, h) => {
    p.moveTo(x + w * 0.74, y + h);
    p.lineTo(x + w * 0.74, y);
    p.lineTo(x + w * 0.52, y);
    p.lineTo(x - 2, y + h * 0.72);
    p.lineTo(x + w + 22, y + h * 0.72);
  },
  5: (p, x, y, w, h) => {
    const r = w / 2;
    p.moveTo(x + w + 6, y);
    p.lineTo(x, y);
    p.lineTo(x, y + h * 0.4);
    p.moveTo(x, y + h * 0.36 + r);
    p.arc(x + r, y + h * 0.36 + r, r, Math.PI, 0);
    p.lineTo(x + w, y + h - r);
    p.arc(x + r, y + h - r, r, 0, Math.PI);
    p.lineTo(x, y + h - r - 90);
  },
  6: (p, x, y, w, h) => {
    const r = w / 2;
    p.moveTo(x + w, y + r + 60);
    p.lineTo(x + w, y + r);
    p.arc(x + r, y + r, r, 0, Math.PI, true);
    p.lineTo(x, y + h - r);
    loop(p, x, y + h * 0.36, w, h * 0.64);
  },
  7: (p, x, y, w, h) => {
    p.moveTo(x - 6, y);
    p.lineTo(x + w, y);
    p.lineTo(x + w * 0.3, y + h);
  },
  8: (p, x, y, w, h) => {
    loop(p, x, y, w, h * 0.43);
    loop(p, x, y + h * 0.43, w, h * 0.57);
  },
  9: (p, x, y, w, h) => {
    const r = w / 2;
    loop(p, x, y, w, h * 0.55);
    p.moveTo(x + w, y + r);
    p.lineTo(x + w, y + h - r);
    p.arc(x + r, y + h - r, r, 0, Math.PI);
    p.lineTo(x, y + h * 0.72);
  },
};

function build(text: string) {
  const lines = new Path2D();
  const dots = new Path2D();
  const outer = (RIGHT - LEFT - COLON - GAP * 2) / 4;
  const w = outer - STROKE;
  let x = LEFT + STROKE / 2;
  for (const [i, ch] of [...text.replace(':', '')].entries()) {
    PENS[ch](lines, x, TOP + STROKE / 2, w, LOW - TOP - STROKE);
    x += outer + (i === 1 ? COLON : GAP);
  }
  const cx = LEFT + outer * 2 + GAP + COLON / 2;
  for (const y of [520, 846]) {
    dots.moveTo(cx + 31, y);
    dots.arc(cx, y, 31, 0, Math.PI * 2);
  }
  return { lines, dots };
}

/** Rakamların arkasına girdiği panel: duvar kağıdındaki parlak çizginin tam üstünden geçer. */
export function panelMask() {
  const p = new Path2D();
  p.rect(-10, -10, 962, 2100);
  p.moveTo(0, 1190);
  p.bezierCurveTo(8, 1090, 62, 1024, 172, 1023);
  p.lineTo(765, 1022);
  p.bezierCurveTo(862, 1024, 918, 1062, 942, 1128);
  p.lineTo(942, 2100);
  p.lineTo(0, 2100);
  p.closePath();
  return p;
}

export class ClockFace {
  readonly canvas = document.createElement('canvas');
  private work = document.createElement('canvas');
  private key = '';

  constructor() {
    this.canvas.width = this.work.width = 942;
    this.canvas.height = this.work.height = LOW + 60;
  }

  /** Yalnızca dakika ya da duvar kağıdı değişince yeniden çizilir. */
  draw(text: string, wall: HTMLImageElement | undefined, id: string, light: boolean, accent: string) {
    const key = `${text}|${id}|${!!wall}`;
    if (key === this.key) return this.canvas;
    this.key = key;
    const { lines, dots } = build(text);
    const { width: W, height: H } = this.canvas;
    const out = this.canvas.getContext('2d')!;
    const x = this.work.getContext('2d')!;
    const ink = (c: Ctx) => {
      // sivri birleşimler rakam boyunu aşmasın, tepeler düz bitsin
      c.save();
      c.beginPath();
      c.rect(0, TOP, W, H);
      c.clip();
      c.lineWidth = STROKE;
      c.lineJoin = 'miter';
      c.lineCap = 'butt';
      c.stroke(lines);
      c.fill(dots);
      c.restore();
    };
    const fresh = (c: Ctx) => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.shadowColor = 'transparent';
      c.clearRect(0, 0, W, H);
      c.strokeStyle = c.fillStyle = '#fff';
    };

    // camın zemine düşen gölgesi; rakamın içi sonra oyulur
    fresh(out);
    out.shadowColor = light ? 'rgba(46,62,112,.42)' : 'rgba(20,0,8,.5)';
    out.shadowBlur = 26;
    out.shadowOffsetY = 8;
    ink(out);
    out.shadowColor = 'transparent';
    out.globalCompositeOperation = 'destination-out';
    ink(out);
    out.globalCompositeOperation = 'source-over';

    // gövde: arkadaki duvar kağıdı büyüyüp kayarak kırılır, üstüne ince bir renk gelir
    fresh(x);
    ink(x);
    x.globalCompositeOperation = 'source-in';
    if (wall) x.drawImage(wall, -46, -58, 1034, 2248);
    x.globalCompositeOperation = 'source-atop';
    const tone = x.createLinearGradient(0, TOP, 0, 1030);
    tone.addColorStop(0, light ? 'rgba(255,255,255,.78)' : 'rgba(255,255,255,.3)');
    tone.addColorStop(1, light ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.12)');
    x.fillStyle = tone;
    x.fillRect(0, 0, W, H);
    x.globalAlpha = light ? 0.05 : 0.34;
    x.fillStyle = accent;
    x.fillRect(0, 0, W, H);
    out.drawImage(this.work, 0, 0);

    // kenar: ışık soldan yukarıdan vurur, karşı kenar daha sönük parlar
    for (const [dx, dy, a] of [[2.2, 3, light ? 1 : 0.8], [-1.8, -2.4, light ? 0.7 : 0.38]]) {
      fresh(x);
      ink(x);
      x.globalCompositeOperation = 'destination-out';
      x.translate(dx, dy);
      ink(x);
      x.setTransform(1, 0, 0, 1, 0, 0);
      out.globalAlpha = a;
      out.drawImage(this.work, 0, 0);
    }
    out.globalAlpha = 1;
    return this.canvas;
  }
}
