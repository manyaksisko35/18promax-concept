import * as THREE from 'three';
import { COLORS, colorById, getColor, subscribeColor, type ColorId } from './color';

/** Stüdyo zemini: siyah, telefonun arkasında kendi renginde çok hafif bir ışık ve cam kartların arkasından geçen huzme. */
const FRAG = /* glsl */ `
precision highp float;
uniform vec2 res, spot;
uniform vec3 glow;
uniform float power, beam, time;
float bell(float x, float w) { return exp(-x * x / (w * w)); }
varying vec2 vUv;
void main() {
  vec2 p = vec2(vUv.x * res.x, (1.0 - vUv.y) * res.y);
  vec2 d = (p - spot) / (max(res.x, res.y) * 0.5);
  float g = exp(-dot(d, d) * 5.5) * 0.62 + exp(-dot(d, d) * 1.6) * 0.22;
  vec3 c = glow * g * power;
  // camların arkasından ağır ağır geçen yumuşak stüdyo ışığı
  if (beam > 0.002) {
    vec2 q = p / max(res.x, res.y);
    for (int i = 0; i < 2; i++) {
      float k = float(i);
      float x = fract(q.x * 0.62 + q.y * (0.44 - k * 0.2) - time * (0.018 + k * 0.007) + k * 0.47) - 0.5 + sin(q.y * 4.0 + time * 0.2 + k * 2.0) * 0.022;
      float w = 0.1 - k * 0.03;
      c += (glow * 0.75 + vec3(0.1, 0.103, 0.114)) * (bell(x, w) + 0.3 * bell(x, w * 2.1)) * beam;
    }
  }
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;

const GLOW: Record<ColorId, [number, number, number]> = {
  burgundy: [0.36, 0.1, 0.15],
  black: [0.2, 0.205, 0.225],
  glacier: [0.15, 0.2, 0.33],
  silver: [0.23, 0.225, 0.215],
};

export class Backdrop {
  /** En uzak derinlikte durur: telefonun kapattığı pikseller hiç hesaplanmaz. */
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private zones = [...document.querySelectorAll<HTMLElement>('[data-glow]')];
  private want = new THREE.Vector3(...GLOW[getColor()]);
  private off: () => void;
  private touch = window.matchMedia('(pointer: coarse)').matches;
  /** Zeminin son durumu; sahne değişmediyse kare yeniden çizilmez. */
  key = '';

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: FRAG,
      depthWrite: false,
      uniforms: { res: { value: new THREE.Vector2(1, 1) }, spot: { value: new THREE.Vector2() }, glow: { value: this.want.clone() }, power: { value: 0 }, beam: { value: 0 }, time: { value: 0 } },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
    this.off = subscribeColor(() => this.want.set(...GLOW[getColor()]));
  }

  /** spot: telefonun ekrandaki merkezi (piksel). */
  update(dt: number, w: number, h: number, spot: [number, number], calm: boolean) {
    const u = this.mat.uniforms;
    u.res.value.set(w, h);
    u.spot.value.set(...spot);
    u.glow.value.lerp(this.want, 1 - Math.exp(-4 * dt));
    // telefonda ışık kendi kendine değil, sayfa kaydıkça gezer
    if (this.touch) u.time.value = (window.scrollY / h) * 2.6;
    else if (!calm) u.time.value += dt;
    let goal = 0;
    let beam = 0;
    for (const el of this.zones) {
      const r = el.getBoundingClientRect();
      if (r.top < h / 2 && r.bottom > h / 2) {
        goal = Number(el.dataset.glow);
        beam = Number(el.dataset.beam ?? 0);
      }
    }
    u.power.value += (goal - u.power.value) * (1 - Math.exp(-3.5 * dt));
    u.beam.value += (beam - u.beam.value) * (1 - Math.exp(-2.5 * dt));
    const g = u.glow.value as THREE.Vector3;
    const on = u.beam.value > 0.004;
    this.key = [u.power.value.toFixed(3), on ? u.beam.value.toFixed(3) : 0, on ? u.time.value.toFixed(3) : 0, g.x.toFixed(3), g.y.toFixed(3), g.z.toFixed(3)].join();
  }

  dispose() {
    this.off();
    this.mat.dispose();
    this.mesh.geometry.dispose();
  }
}

export const wallpaperUrl = (id: ColorId) => `/wallpapers/${colorById(id).id}.webp`;
export const WALLPAPER_ORDER = () => {
  const now = getColor();
  return [now, ...COLORS.map((c) => c.id).filter((c) => c !== now)];
};
