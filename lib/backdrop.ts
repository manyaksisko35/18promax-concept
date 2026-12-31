import * as THREE from 'three';
import { COLORS, colorById, getColor, subscribeColor, type ColorId } from './color';

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D a, b;
uniform float mixv, time, scroll, dim;
uniform vec2 res, ptr;
uniform vec3 tint;
varying vec2 vUv;

vec3 wall(sampler2D t, vec2 p) { return texture2D(t, p).rgb; }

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
  vec3 c = mix(wall(a, uv), wall(b, uv), smoothstep(0.0, 1.0, clamp(mixv * 1.6 - (1.0 - p.x) * 0.6, 0.0, 1.0)));
  c = mix(c, tint, dim);
  gl_FragColor = vec4(c, 1.0);
}`;

const TINT: Record<ColorId, [number, number, number]> = {
  burgundy: [0.075, 0.028, 0.038],
  black: [0.035, 0.035, 0.04],
  glacier: [0.86, 0.895, 0.975],
  silver: [0.925, 0.92, 0.905],
};

/** Sayfanın zemini: seçili rengin duvar kağıdı, hafifçe akan bir sıvı gibi. */
export class Backdrop {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private tex = new Map<ColorId, THREE.Texture>();
  private raf = 0;
  private last = 0;
  private prev = 0;
  private want: ColorId = getColor();
  private tint = new THREE.Vector3(...TINT[getColor()]);
  private ptr = new THREE.Vector2(0, -3);
  private off: () => void;

  constructor(private canvas: HTMLCanvasElement, private reduced: () => boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const blank = new THREE.DataTexture(new Uint8Array(TINT[this.want].map((v) => v * 255).concat(255)), 1, 1);
    blank.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FRAG,
      depthTest: false,
      uniforms: {
        a: { value: blank }, b: { value: blank }, mixv: { value: 1 }, time: { value: 0 }, scroll: { value: 0 },
        dim: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, ptr: { value: new THREE.Vector2(0, -3) }, tint: { value: this.tint },
      },
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.resize();
    const unsub = subscribeColor(() => this.show(getColor()));
    const resize = () => this.resize();
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') this.ptr.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    const vis = () => {
      cancelAnimationFrame(this.raf);
      if (!document.hidden) this.raf = requestAnimationFrame(this.tick);
    };
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('visibilitychange', vis);
    this.off = () => {
      unsub();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', vis);
    };
    this.raf = requestAnimationFrame(this.tick);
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

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.mat.uniforms.res.value.set(w, h);
  }

  private tick = (t: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (t - this.last < 30) return;
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    const u = this.mat.uniforms;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (!this.reduced()) u.time.value += dt;
    this.prev += (window.scrollY / max - this.prev) * (1 - Math.exp(-6 * dt));
    u.scroll.value = this.prev;
    u.mixv.value = Math.min(1, u.mixv.value + dt / 1.1);
    u.ptr.value.lerp(this.ptr, 1 - Math.exp(-4 * dt));
    const goal = TINT[this.want];
    const k = 1 - Math.exp(-4 * dt);
    this.tint.x += (goal[0] - this.tint.x) * k;
    this.tint.y += (goal[1] - this.tint.y) * k;
    this.tint.z += (goal[2] - this.tint.z) * k;
    // yazı yoğun bölümlerde zemin sakinleşir
    const mid = window.innerHeight / 2;
    let dim = 0.3;
    document.querySelectorAll<HTMLElement>('[data-dim]').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < mid && r.bottom > mid) dim = Number(el.dataset.dim);
    });
    u.dim.value += (dim - u.dim.value) * (1 - Math.exp(-3 * dt));
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.off();
    this.tex.forEach((t) => t.dispose());
    this.mat.dispose();
    this.renderer.dispose();
  }
}

export const wallpaperUrl = (id: ColorId) => `/wallpapers/${colorById(id).id}.webp`;
export const WALLPAPER_ORDER = () => {
  const now = getColor();
  return [now, ...COLORS.map((c) => c.id).filter((c) => c !== now)];
};
