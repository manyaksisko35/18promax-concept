import * as THREE from 'three';
import { COLORS, colorById, getColor, subscribeColor, type ColorId } from './color';

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D a, b;
uniform float mixv, time, scroll, dim, light;
uniform vec3 glow[3];
uniform vec2 res, ptr;
uniform vec3 tint;
varying vec2 vUv;

// kübik örnekleme: duvar kağıdı geniş ekrana büyürken kare kare görünmez
vec3 wall(sampler2D t, vec2 p) {
  const vec2 size = vec2(942.0, 2048.0);
  vec2 x = p * size - 0.5;
  vec2 f = fract(x);
  x -= f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a0 = (x - 0.5 + w1 / g0) / size, a1 = (x + 1.5 + w3 / g1) / size;
  return (texture2D(t, a0).rgb * g0.x + texture2D(t, vec2(a1.x, a0.y)).rgb * g1.x) * g0.y
       + (texture2D(t, vec2(a0.x, a1.y)).rgb * g0.x + texture2D(t, a1).rgb * g1.x) * g1.y;
}

void main() {
  vec2 p = vUv;
  float aspect = res.x / res.y;
  // duvar kağıdı 942:2048; genişliğe oturt, dikeyde kaydırmayla gez
  float span = min(1.0, (942.0 / 2048.0) / aspect);
  float wide = min(1.0, aspect / (942.0 / 2048.0));
  vec2 uv = vec2(0.5 + (p.x - 0.5) * wide * 0.9, mix(1.0 - span * 0.5, span * 0.5, scroll) + (p.y - 0.5) * span * 0.94);
  vec2 q = vec2(p.x * aspect, p.y);
  vec2 flow = vec2(
    sin(q.y * 3.1 + time * 0.31) + 0.6 * sin(q.x * 2.3 - time * 0.23 + q.y * 1.7),
    cos(q.x * 2.7 - time * 0.27) + 0.6 * cos(q.y * 2.1 + time * 0.19 + q.x * 1.3));
  uv += flow * vec2(0.012, 0.0075);
  float d = distance(q, vec2((ptr.x * 0.5 + 0.5) * aspect, 0.5 - ptr.y * 0.5));
  uv += normalize(q - vec2((ptr.x * 0.5 + 0.5) * aspect, 0.5 - ptr.y * 0.5) + 1e-4) * exp(-d * d * 14.0) * vec2(0.012, 0.007);
  uv = clamp(uv, 0.002, 0.998);
  vec3 c = wall(b, uv);
  if (mixv < 0.999) c = mix(wall(a, uv), c, smoothstep(0.0, 1.0, clamp(mixv * 1.6 - (1.0 - p.x) * 0.6, 0.0, 1.0)));
  // yavaşça gezen renkli ışıklar ve ince su parıltısı
  vec2 g0 = vec2(aspect * (0.18 + 0.16 * sin(time * 0.17)), 0.76 + 0.16 * cos(time * 0.21));
  vec2 g1 = vec2(aspect * (0.84 + 0.12 * cos(time * 0.13)), 0.3 + 0.2 * sin(time * 0.19));
  vec2 g2 = vec2(aspect * (0.5 + 0.3 * sin(time * 0.11 + 2.0)), 0.08 + 0.12 * cos(time * 0.16));
  vec2 bq = q + flow * 0.05;
  vec3 w = vec3(exp(-dot(bq - g0, bq - g0) * 5.0), exp(-dot(bq - g1, bq - g1) * 4.4), exp(-dot(bq - g2, bq - g2) * 5.0));
  vec3 lamp = glow[0] * w.x + glow[1] * w.y + glow[2] * w.z;
  float sum = min(1.0, w.x + w.y + w.z);
  c = mix(1.0 - (1.0 - c) * (1.0 - lamp * 0.36), mix(c, c * (lamp / max(sum, 0.001)) * 1.12, sum * 0.62), light);
  float wave = sin(bq.x * 7.0 + sin(bq.y * 5.0 + time * 0.4) * 1.6 + time * 0.25) + sin(bq.y * 8.0 - bq.x * 4.0 + sin(bq.x * 6.0 - time * 0.3) * 1.4);
  float thread = pow(1.0 - min(1.0, abs(wave) * 0.9), 9.0);
  c += thread * mix(0.09, 0.12, light) * mix(mix(vec3(1.0), glow[0], 0.45), vec3(1.0), light) * (0.35 + 0.65 * sum);
  c = mix(c, tint, dim);
  // renk geçişlerinde bant oluşmasın
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;

const TINT: Record<ColorId, [number, number, number]> = {
  burgundy: [0.075, 0.028, 0.038],
  black: [0.035, 0.035, 0.04],
  glacier: [0.86, 0.895, 0.975],
  silver: [0.925, 0.92, 0.905],
};

/** Camın kıracağı canlı renkler: her telefon rengi için üç ışık. */
const GLOW: Record<ColorId, [string, string, string]> = {
  burgundy: ['#ff3d6a', '#ff8a4c', '#8a35ff'],
  black: ['#5f74ff', '#b9c3e6', '#ff7a4d'],
  glacier: ['#4d9bff', '#a27bff', '#5fe3ff'],
  silver: ['#ffbe7a', '#9fc0ff', '#f3a6e6'],
};
const raw = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** Sayfanın zemini: seçili rengin duvar kağıdı, içinden renkli ışık geçen akan bir sıvı gibi. */
export class Backdrop {
  /** En uzak derinlikte durur: telefonun kapattığı pikseller hiç hesaplanmaz. */
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private tex = new Map<ColorId, THREE.Texture>();
  private prev = 0;
  private want: ColorId = getColor();
  private tint = new THREE.Vector3(...TINT[getColor()]);
  private ptr = new THREE.Vector2(0, -3);
  private zones = [...document.querySelectorAll<HTMLElement>('[data-dim]')];
  private off: () => void;

  constructor(private reduced: () => boolean) {
    const blank = new THREE.DataTexture(new Uint8Array(TINT[this.want].map((v) => v * 255).concat(255)), 1, 1);
    blank.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: FRAG,
      depthWrite: false,
      uniforms: {
        a: { value: blank }, b: { value: blank }, mixv: { value: 1 }, time: { value: 0 }, scroll: { value: 0 },
        dim: { value: 0.1 }, res: { value: new THREE.Vector2(1, 1) }, ptr: { value: new THREE.Vector2(0, -3) }, tint: { value: this.tint },
        glow: { value: GLOW[this.want].map(raw) }, light: { value: colorById(this.want).light ? 1 : 0 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
    const unsub = subscribeColor(() => this.show(getColor()));
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') this.ptr.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', move, { passive: true });
    this.off = () => {
      unsub();
      window.removeEventListener('pointermove', move);
    };
  }

  addWallpaper(id: ColorId, img: HTMLImageElement) {
    const t = new THREE.Texture(img);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.tex.set(id, t);
    if (id === this.want) this.show(id, this.tex.size === 1);
  }

  private show(id: ColorId, instant = false) {
    this.want = id;
    const t = this.tex.get(id);
    if (!t) return;
    const u = this.mat.uniforms;
    u.a.value = instant ? t : u.b.value;
    u.b.value = t;
    u.mixv.value = instant ? 1 : 0;
  }

  update(dt: number, w: number, h: number) {
    const u = this.mat.uniforms;
    u.res.value.set(w, h);
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (!this.reduced()) u.time.value += dt;
    this.prev += (window.scrollY / max - this.prev) * (1 - Math.exp(-6 * dt));
    u.scroll.value = this.prev;
    u.mixv.value = Math.min(1, u.mixv.value + dt / 1.1);
    u.ptr.value.lerp(this.ptr, 1 - Math.exp(-4 * dt));
    const k = 1 - Math.exp(-4 * dt);
    this.tint.lerp(new THREE.Vector3(...TINT[this.want]), k);
    GLOW[this.want].forEach((c, i) => (u.glow.value[i] as THREE.Vector3).lerp(raw(c), k));
    u.light.value += ((colorById(this.want).light ? 1 : 0) - u.light.value) * k;
    // cam dışında yazı olan bölümlerde zemin sakinleşir
    const mid = window.innerHeight / 2;
    let dim = 0.15;
    this.zones.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < mid && r.bottom > mid) dim = Number(el.dataset.dim);
    });
    u.dim.value += (dim - u.dim.value) * (1 - Math.exp(-3 * dt));
  }

  dispose() {
    this.off();
    this.tex.forEach((t) => t.dispose());
    this.mat.dispose();
  }
}

export const wallpaperUrl = (id: ColorId) => `/wallpapers/${colorById(id).id}.webp`;
export const WALLPAPER_ORDER = () => {
  const now = getColor();
  return [now, ...COLORS.map((c) => c.id).filter((c) => c !== now)];
};
