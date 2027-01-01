/**
 * Telefonun koreografisi. Her anahtar kare bir bölüme bağlıdır; konumlar ekran oranı cinsindendir.
 * (ax, ay): telefonun üzerinde sabitlenen nokta (telefon boyu = 1), (x, y): o noktanın ekrandaki yeri (merkez = 0).
 * h: telefon boyunun ekran yüksekliğine oranı.
 */
export type Pose = {
  ax: number;
  ay: number;
  x: number;
  y: number;
  h: number;
  rx: number;
  ry: number;
  rz: number;
  explode: number;
  lineup: number;
  tilt: number;
  /** Girişte telefonun ağır ağır dönmesi. */
  sway: number;
};

const pose = (p: Partial<Pose>): Pose => ({
  ax: 0, ay: 0, x: 0, y: 0, h: 0.8, rx: 0, ry: 0, rz: 0, explode: 0, lineup: 0, tilt: 1, sway: 0, ...p,
});

/** Telefonu iki DOM kutusunun arasındaki boşluğa sığdırır; slack: gereken yükseklik / telefon boyu. */
export type Fit = { top?: string; bottom: string; slack: number; tallOnly?: boolean };
/** below: dikey ekranda telefonun üst kenarı, bölümdeki yazı kutusunun hemen altına oturur. */
export type Key = { id: string; at: number; off?: number; below?: boolean; on?: string; fit?: Fit; wide: Pose; tall: Pose };
const same = (p: Partial<Pose>, tall: Partial<Pose> = {}) => ({ wide: pose(p), tall: pose({ ...p, ...tall }) });

const PI = Math.PI;
/** Ana kameranın telefon üzerindeki yeri. */
const LENS = { ax: 0.1508, ay: 0.2938 };

const lens = same({ ...LENS, x: -0.2, y: -0.03, h: 5.6, rx: 0.05, ry: PI - 0.06, tilt: 0.35 }, { x: 0, y: 0.23, h: 3.1 });
const lineup = same({ x: 0, y: -0.035, h: 0.5, ry: PI, lineup: 1, tilt: 0.5 }, { y: 0.03, h: 0.37 });
const open = same({ x: 0.22, y: -0.035, h: 0.62, rx: 0.16, ry: -0.94, explode: 1, tilt: 0.6 }, { x: 0.09, y: 0.21, h: 0.27 });
const power = same({ x: 0.24, y: -0.045, h: 0.8, ry: -0.3, rx: 0.02 }, { ay: 0.5, x: 0, y: -0.06, h: 0.74, ry: -0.12 });
const island = same({ ay: 0.5, x: 0, y: 0.13, h: 1.75, rx: -0.1, tilt: 0.4 }, { y: 0.17, h: 0.95 });
const siri = same({ x: -0.22, y: -0.045, h: 0.8, ry: 0.32, rx: 0.02 }, { ay: 0.5, x: 0, y: 0, h: 0.74, ry: 0.08 });
const build = same({ x: -0.2, y: -0.045, h: 0.78, ry: PI + 0.42, rx: 0.06 }, { ay: 0.5, x: 0, y: 0.385, h: 0.5 });

const ROW: Fit = { top: '.head-c', bottom: '.design-foot', slack: 1.2 };
const ABOVE: Fit = { bottom: '.copy', slack: 1.3, tallOnly: true };

const AWAY = { y: 1.4, h: 0.5, ry: PI };
const BELOW = { y: -1.4, h: 0.5, ry: PI * 0.3 };

/**
 * at: bölümün içeriği görünürkenki ilerleme (0..1); geçişler iki bölüm arasında, yazılar sönükken olur (LEAVE, ARRIVE).
 * off: ekran boyu cinsinden ek kaydırma. Ekran dışındaki AWAY -> BELOW arası telefon görünmeden yer değiştirir.
 */
export const KEYS: Key[] = [
  { id: 'giris', at: 0, on: '.hero-word', ...same({ h: 0.9, rx: 1.4, ry: PI, rz: PI / 2, tilt: 0.3, sway: 1 }, { rx: 0.03, ry: PI + 1.34, rz: 0 }) },
  { id: 'giris', at: 0, off: 0.34, on: '.hero-word', ...same({ h: 0.9, rx: 1.4, ry: PI, rz: PI / 2, tilt: 0.3, sway: 1 }, { rx: 0.03, ry: PI + 1.34, rz: 0 }) },
  { id: 'giris', at: 0, off: 0.85, ...same({ ...AWAY, h: 0.8, rx: 0.9, rz: PI / 2 }, { rx: 0.1, ry: PI + 0.5, rz: 0, h: 0.5 }) },
  { id: 'tasarim', at: 0, off: -1.02, ...same({ ...AWAY }) },
  { id: 'tasarim', at: 0, off: -1, ...same({ ...BELOW, h: 0.7 }, { h: 0.45 }) },
  { id: 'tasarim', at: 0, off: -0.4, ...same({ x: 0, y: -0.02, h: 0.72, rx: 0.04, ry: PI * 0.75 }, { h: 0.42, y: 0.02 }) },
  { id: 'tasarim', at: 0, off: -0.14, fit: ROW, ...lineup },
  { id: 'tasarim', at: 1, fit: ROW, ...lineup },
  { id: 'diyafram', at: 0, ...lens },
  { id: 'diyafram', at: 1, ...lens },
  { id: 'zoom', at: 0, off: -0.34, ...same({ x: 0, y: -1.5, h: 1.4, rx: -0.4, ry: PI + 0.5 }) },
  { id: 'performans', at: 0, off: -0.84, ...same({ x: 0.2, y: -1.5, h: 0.66 }, { x: 0, h: 0.36 }) },
  { id: 'performans', at: 0, off: -0.82, ...same({ x: 0.2, y: 0.9, h: 0.66, ry: -0.3 }, { x: 0, h: 0.36 }) },
  { id: 'performans', at: 0.02, fit: ABOVE, ...same({ x: 0.2, y: -0.02, h: 0.7, rx: 0.1, ry: -0.6 }, { x: 0, y: 0.18, h: 0.38 }) },
  { id: 'performans', at: 0.3, fit: ABOVE, ...open },
  { id: 'performans', at: 1, fit: ABOVE, ...open },
  { id: 'pil', at: 0, below: true, ...power },
  { id: 'pil', at: 1, below: true, ...power },
  { id: 'ada', at: 0, ...island },
  { id: 'ada', at: 1, ...island },
  { id: 'siri', at: 0, below: true, ...siri },
  { id: 'siri', at: 1, below: true, ...siri },
  { id: 'siri', at: 1, off: 0.75, ...same({ x: -0.22, ...AWAY, ry: 0.9, h: 0.86 }, { x: 0, h: 0.6 }) },
  { id: 'olustur', at: 0, off: -0.92, ...same({ x: -0.2, ...AWAY }, { x: 0 }) },
  { id: 'olustur', at: 0, off: -0.9, ...same({ x: -0.2, y: -1.4, h: 0.8, ry: PI + 1.2 }, { x: 0, h: 0.46 }) },
  { id: 'olustur', at: 0, ...build },
  { id: 'olustur', at: 1, ...build },
  { id: 'olustur', at: 1, off: 0.75, ...same({ x: -0.2, ...AWAY, h: 0.8, ry: PI + 0.9 }, { x: 0, h: 0.46 }) },
];
