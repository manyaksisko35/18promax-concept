import * as THREE from 'three';

/**
 * Girişteki krom harfler. Harfler bir kez çizilip uzaklık haritasına çevrilir; kenar pahı, parlaklık
 * ve üstünde gezen ışık bu haritadan GPU'da hesaplanır. Telefon önlerinden geçer.
 */
const PAD = 56;
const WORD = 'MAX';

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D map;
uniform vec2 size;
uniform float time, show, rows, shift;
varying vec2 vUv;
float bell(float x, float w) { return exp(-x * x / (w * w)); }
void main() {
  vec2 p = vUv * size;
  float d = texture2D(map, vUv).r;
  float aa = max(fwidth(d), 0.001);
  float a = smoothstep(-aa * 0.6, aa * 0.6, d);
  vec2 inner = (p - ${PAD}.0) / (size - ${PAD * 2}.0);
  float v = fract(clamp(inner.y, 0.0, 0.999) * rows);

  // metal: üstte koyu, altta aydınlık; stüdyo ışığının yumuşak yansıması
  vec3 c = mix(vec3(0.3, 0.305, 0.325), vec3(0.9, 0.895, 0.915), pow(v, 1.5));
  c *= 1.0 - 0.3 * bell(v - 0.3, 0.16);

  // iki ışık huzmesi harflerin üstünden geçer; kenarlarında tayf renkleri açılır
  float q = (rows > 1.5 ? inner.x * 0.42 + inner.y * 1.05 : inner.x * 1.15 + inner.y * 0.4) + shift;
  vec3 beam = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float x = fract(q * 0.72 - time * 0.055 + float(i) * 0.52) - 0.5;
    float w = i == 0 ? 0.11 : 0.07;
    beam += vec3(bell(x + 0.034, w), bell(x, w * 0.96), bell(x - 0.036, w)) * (i == 0 ? 1.0 : 0.75);
  }
  c = mix(c * 0.86, c * 0.35 + beam * 0.92, clamp(max(beam.r, max(beam.g, beam.b)), 0.0, 1.0));

  // pah ve ince ışık çizgisi
  vec2 g = vec2(dFdx(d), -dFdy(d));
  vec2 n = length(g) > 1e-4 ? normalize(g) : vec2(0.0);
  float edge = smoothstep(9.0, 0.0, d);
  c += edge * dot(n, vec2(0.5, 0.86)) * 0.28;
  float line = smoothstep(0.0, 0.8, d) * (1.0 - smoothstep(1.1, 2.6, d));
  float glow = clamp(dot(beam, vec3(0.34)), 0.0, 1.0);
  c += line * (0.22 + 0.6 * glow);

  float open = smoothstep(0.0, 0.35, show * 1.5 - (rows > 1.5 ? inner.y : inner.x));
  vec3 halo = beam * exp(min(d, 0.0) / 13.0) * (1.0 - a) * 0.16;
  gl_FragColor = vec4((clamp(c, 0.0, 1.0) * a + halo) * open, a * open);
}`;

/** Tek boyutlu kareli uzaklık dönüşümü (Felzenszwalb). */
function pass(f: Float32Array, n: number, off: number, step: number, buf: Float32Array, v: Int32Array, z: Float32Array) {
  for (let i = 0; i < n; i++) buf[i] = f[off + i * step];
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = (buf[q] + q * q - buf[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
    while (s <= z[k]) {
      k--;
      s = (buf[q] + q * q - buf[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    f[off + q * step] = (q - v[k]) * (q - v[k]) + buf[v[k]];
  }
}
function field(src: Uint8ClampedArray, w: number, h: number, inside: boolean) {
  const f = new Float32Array(w * h);
  for (let i = 0; i < f.length; i++) {
    const a = src[i * 4 + 3] / 255;
    const c = inside ? a : 1 - a;
    f[i] = c >= 0.999 ? 1e10 : c > 0.5 ? (c - 0.5) ** 2 : 0;
  }
  const n = Math.max(w, h);
  const buf = new Float32Array(n);
  const v = new Int32Array(n);
  const z = new Float32Array(n + 1);
  for (let x = 0; x < w; x++) pass(f, h, x, w, buf, v, z);
  for (let y = 0; y < h; y++) pass(f, w, y * w, 1, buf, v, z);
  return f;
}

export class Chrome {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private key = '';
  private age = 0;

  constructor(private el: HTMLElement) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        map: { value: null }, quad: { value: new THREE.Vector4() }, view: { value: new THREE.Vector2(1, 1) }, size: { value: new THREE.Vector2(1, 1) },
        time: { value: 0 }, show: { value: 0 }, rows: { value: 1 }, shift: { value: 0 },
      },
      vertexShader: 'uniform vec4 quad; uniform vec2 view; varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; vec2 p = quad.xy + vUv * quad.zw; gl_Position = vec4(p.x / view.x * 2.0 - 1.0, 1.0 - p.y / view.y * 2.0, 1.0, 1.0); }',
      fragmentShader: FRAG,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -50;
  }

  build() {
    const bw = this.el.offsetWidth;
    const bh = this.el.offsetHeight;
    const key = `${bw}|${bh}`;
    if (key === this.key || bw < 10) return;
    this.key = key;
    const fw = bw + PAD * 2;
    const fh = bh + PAD * 2;
    const s = Math.min(1.6, 1150 / Math.max(fw, fh));
    const cv = document.createElement('canvas');
    const w = (cv.width = Math.round(fw * s));
    const h = (cv.height = Math.round(fh * s));
    const x = cv.getContext('2d', { willReadFrequently: true });
    if (!x) return;
    const tall = bh > bw;
    const gap = tall ? bh * 0.032 : bw * 0.014;
    const n = WORD.length;
    // M daha geniş durur, harfler kutuyu tam doldurur
    const share = tall ? [1, 1, 1] : [1.14, 1, 0.98];
    const sum = share.reduce((a, b) => a + b, 0);
    let at = 0;
    for (let i = 0; i < n; i++) {
      const tw = tall ? bw : ((bw - gap * (n - 1)) * share[i]) / sum;
      const th = tall ? (bh - gap * (n - 1)) / n : bh;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.font = '900 expanded 400px "Mona Sans Variable", sans-serif';
      const m = x.measureText(WORD[i]);
      const gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      const gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      x.setTransform((tw / gw) * s, 0, 0, (th / gh) * s, (PAD + (tall ? 0 : at)) * s, (PAD + (tall ? at : 0)) * s);
      x.fillText(WORD[i], m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
      at += (tall ? th : tw) + gap;
    }
    const px = x.getImageData(0, 0, w, h).data;
    const pos = field(px, w, h, true);
    const neg = field(px, w, h, false);
    const out = new Uint16Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = THREE.DataUtils.toHalfFloat((Math.sqrt(pos[i]) - Math.sqrt(neg[i])) / s);
    const t = new THREE.DataTexture(out, w, h, THREE.RedFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    const u = this.mat.uniforms;
    (u.map.value as THREE.Texture | null)?.dispose();
    u.map.value = t;
    u.size.value.set(fw, fh);
    u.rows.value = tall ? n : 1;
  }

  update(dt: number, w: number, h: number, calm: boolean, drift: number) {
    const u = this.mat.uniforms;
    const r = this.el.getBoundingClientRect();
    this.mesh.visible = !!u.map.value && r.bottom > -PAD;
    if (!this.mesh.visible) return;
    this.age = calm ? 1 : Math.min(1, this.age + dt / 1.7);
    u.show.value = 1 - (1 - this.age) ** 2;
    if (!calm) u.time.value += dt;
    u.shift.value = window.scrollY / h * 0.5 + drift * 0.06;
    u.view.value.set(w, h);
    u.quad.value.set(r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2);
  }

  dispose() {
    (this.mat.uniforms.map.value as THREE.Texture | null)?.dispose();
    this.mat.dispose();
    this.mesh.geometry.dispose();
  }
}
