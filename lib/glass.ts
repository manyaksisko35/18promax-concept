import * as THREE from 'three';
import { colorById, getColor } from './color';
import { glasses, type GlassEntry, type GlassKind } from './registry';

/**
 * Liquid glass. Sahne (duvar kağıdı, başlık, telefon) çizildikten sonra kareyi dokuya alır,
 * kademeli bulanıklaştırır ve her camı bu dokunun üstünde mercek gibi kırar.
 *
 * Kenar kırılması (across, bend) şu projeden uyarlandı: github.com/Zqysl/liquid-glass-webgl
 * MIT License, Copyright (c) 2025 Qingyu (Zack) Zhang. Tam metin: LICENSES/liquid-glass-webgl.txt
 */
const VERT = /* glsl */ `
uniform vec4 quad; uniform vec2 view; varying vec2 vP;
void main(){ vP = quad.xy + (position.xy * 0.5 + 0.5) * quad.zw; gl_Position = vec4(vP.x / view.x * 2.0 - 1.0, 1.0 - vP.y / view.y * 2.0, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D frame, silk, soft, mist;
uniform vec2 view, ptr, lamp;
uniform vec4 box, drop, lens;
uniform vec3 tint, lensP;
uniform float rad, bezel, curve, frost, body, lit, light, touch;
varying vec2 vP;
const vec3 LUM = vec3(0.299, 0.587, 0.114);

float sd(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float field(vec2 p) {
  float d = sd(p - box.xy, box.zw, rad);
  if (drop.z > 0.5) d = melt(d, length(p - drop.xy) - drop.z, drop.w);
  return d;
}
float bead(vec2 p) { return sd(p - lens.xy, lens.zw, lensP.x); }
float shape(vec2 p, bool inner) { return inner ? bead(p) : field(p); }

vec3 tap(vec2 p, float lod) {
  vec2 uv = clamp(vec2(p.x / view.x, 1.0 - p.y / view.y), 0.001, 0.999);
  if (lod < 0.02) return texture2D(frame, uv).rgb;
  if (lod < 1.0) return mix(texture2D(frame, uv).rgb, texture2D(silk, uv).rgb, lod);
  if (lod < 2.0) return mix(texture2D(silk, uv).rgb, texture2D(soft, uv).rgb, lod - 1.0);
  return mix(texture2D(soft, uv).rgb, texture2D(mist, uv).rgb, min(1.0, lod - 2.0));
}
vec2 normalAt(vec2 p, bool inner) {
  vec2 e = vec2(1.0, 0.0);
  vec2 g = vec2(shape(p + e, inner) - shape(p - e, inner), shape(p + e.yx, inner) - shape(p - e.yx, inner));
  return length(g) > 1e-4 ? normalize(g) : vec2(0.0, 1.0);
}
/** Noktadan içeri doğru gidince camın karşı kenarına kalan mesafe. */
float across(vec2 p, vec2 n, bool inner) {
  float t = 1.0, lo = 0.0, hi = 0.0;
  bool hit = false;
  for (int i = 0; i < 16; i++) {
    float d = shape(p - n * t, inner);
    if (!hit) {
      if (d > 0.0) { hi = t; hit = true; }
      else { lo = t; t += max(1.0, -d); }
    }
  }
  if (!hit) hi = max(lo + 1.0, length(box.zw) * 2.0);
  for (int j = 0; j < 6; j++) {
    float mid = 0.5 * (lo + hi);
    if (shape(p - n * mid, inner) < 0.0) lo = mid; else hi = mid;
  }
  return hi;
}
/** Kenar şeridinde görüntü karşı kenara kadar sıkışır; ortası olduğu gibi kalır. */
vec2 bend(vec2 p, vec2 n, float h, float band, bool inner) {
  float u = clamp((band - h) / band, 0.0, 1.0);
  if (u <= 0.0) return vec2(0.0);
  float t = 1.0 - pow(1.0 - u, inner ? 0.5 : curve);
  // ince uzun camların ucunda bütün boy birkaç piksele sığmasın
  vec2 half2 = inner ? lens.zw : box.zw;
  return -n * min(across(p, n, inner), min(half2.x, half2.y) * 6.0) * t * t;
}

void main() {
  float d = field(vP);
  float aa = max(fwidth(d), 0.001);
  float alpha = smoothstep(aa * 0.5, -aa * 0.5, d);
  if (alpha <= 0.0) discard;
  float h = max(-d, 0.0);
  vec2 n = normalAt(vP, false);
  float t = 1.0 - clamp(h / bezel, 0.0, 1.0);
  vec2 off = bend(vP, n, h, bezel, false);

  float under = dot(tap(vP, 3.0), LUM);
  float near = dot(tap(vP, 2.0), LUM);
  float clash = light > 0.5 ? smoothstep(0.62, 0.2, min(under, near)) : smoothstep(0.4, 0.8, max(under, near));
  float lod = frost + clash * 0.9 * step(0.3, frost) * (1.0 - smoothstep(0.2, 0.8, t));

  // seçili parça: camın içinde ikinci, daha berrak bir mercek
  float bin = 0.0, bd = 1e3;
  vec2 bn = vec2(0.0);
  if (lensP.y > 0.01) {
    bd = bead(vP);
    bin = smoothstep(0.6, -0.6, bd) * lensP.y;
    if (bin > 0.0) {
      bn = normalAt(vP, true);
      off += bend(vP, bn, max(-bd, 0.0), max(6.0, lensP.x * 0.85), true) * bin;
    }
    lod *= 1.0 - 0.5 * bin * lensP.z;
  }

  // çok sıkışan yerde titreme olmasın
  vec2 fw = fwidth(off);
  lod = clamp(max(lod, log2(1.0 + max(fw.x, fw.y)) * 0.34), 0.0, 3.0);
  vec3 c;
  c.r = tap(vP + off * 0.988, lod).r;
  c.g = tap(vP + off, lod).g;
  c.b = tap(vP + off * 1.012, lod).b;

  // renk katmak yok: yalnızca yazının okunmasını bozacak kadar parlak ya da koyu yerler yumuşar
  c = mix(c, tint, body);
  float l = dot(c, LUM);
  float lt = dot(tint, LUM);
  float cap = mix(0.44, 0.74, light);
  float goal = light > 0.5 ? max(l, cap - (cap - l) * 0.2) : min(l, cap + (l - cap) * 0.3);
  float need = clamp((l - goal) / (l - lt + (l > lt ? 1e-3 : -1e-3)), 0.0, 1.0);
  c = mix(c, tint, need * step(0.3, frost) * (1.0 - 0.75 * smoothstep(0.2, 0.8, t)));
  c += lit * mix(0.07, 0.1, light);

  if (lensP.y > 0.01) {
    float shade = smoothstep(12.0, 0.0, bd) * (1.0 - bin) * lensP.y;
    c *= 1.0 - shade * 0.12;
    c = mix(c, mix(c * 1.08 + 0.075, mix(c, vec3(1.0), 0.42), light), bin * (1.0 - 0.6 * lensP.z));
    float bl = smoothstep(-0.2, 0.6, -bd) * (1.0 - smoothstep(0.8, 1.8, -bd));
    c += bl * lensP.y * (0.05 + 0.32 * pow(abs(dot(bn, lamp)), 3.0));
  }

  // çerçeve çizgisi yok; yalnızca ışığın değdiği iki köşede kıl kadar parıltı
  float line = smoothstep(-0.2, 0.6, h) * (1.0 - smoothstep(0.7, 1.7, h));
  c += line * (0.015 + 0.42 * pow(abs(dot(n, lamp)), 5.0));
  vec2 g = (vP - ptr) / 120.0;
  c += touch * exp(-dot(g, g)) * 0.07;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0) * alpha;
}`;

const FULL = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BLUR = /* glsl */ `
precision highp float; uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(src, vUv).rgb * 0.1964826;
  c += (texture2D(src, vUv + dir * 1.4117647).rgb + texture2D(src, vUv - dir * 1.4117647).rgb) * 0.2969069;
  c += (texture2D(src, vUv + dir * 3.2941176).rgb + texture2D(src, vUv - dir * 3.2941176).rgb) * 0.0944703;
  c += (texture2D(src, vUv + dir * 5.1764706).rgb + texture2D(src, vUv - dir * 5.1764706).rgb) * 0.0103814;
  gl_FragColor = vec4(c, 1.0);
}`;
/** Menünün altından geçen yazıyı eriten üst kenar: kareyi olduğu gibi, aşağı doğru silinerek çizer. */
const COPY = /* glsl */ `
precision highp float; uniform sampler2D src; uniform float edge, high; varying vec2 vUv;
void main(){
  float y = (1.0 - vUv.y) * high;
  float a = edge > 0.0 ? 1.0 - smoothstep(edge * 0.5, edge, y) : 1.0;
  gl_FragColor = vec4(texture2D(src, vUv).rgb, 1.0) * a;
}`;

const LOOK: Record<GlassKind, { frost: number; body: number; lean: number; curve: number }> = {
  button: { frost: 0.3, body: 0, lean: 7, curve: 0.55 },
  bar: { frost: 0.75, body: 0.03, lean: 3, curve: 0.5 },
  panel: { frost: 1.1, body: 0.05, lean: 0, curve: 0.38 },
};
const PICK = '.segs [aria-pressed="true"], .nav-links [aria-current], .sizes [aria-pressed="true"], .layers .is-on';
/** Şeklin dışına taşan damla için cam tuvalinin kenar payı. */
const PAD = 40;
const DROP = 21;
/** Camlardan uzakta damla, içinden bakılan büyük bir kapsüle açılır. */
const POD = { w: 112, h: 56 };

type Spring = { x: number; v: number };
const spring = (x = 0): Spring => ({ x, v: 0 });
function pull(s: Spring, to: number, k: number, c: number, dt: number) {
  s.v += ((to - s.x) * k - s.v * c) * dt;
  s.x += s.v * dt;
}
type State = { lens: Spring[] | null; on: number; lift: number; lx: Spring; ly: Spring; squash: Spring; touch: number; ctx: CanvasRenderingContext2D | null };

export class GlassLayer {
  private cam = new THREE.Camera();
  private scene = new THREE.Scene();
  private mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private glass: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private copy: THREE.ShaderMaterial;
  private frame: THREE.FramebufferTexture | null = null;
  private rts: THREE.WebGLRenderTarget[] = [];
  private states = new WeakMap<HTMLElement, State>();
  private size = new THREE.Vector2();
  private view = new THREE.Vector2(1, 1);
  private tint = new THREE.Vector3();
  private light = 0;
  private mouse = { x: -999, y: -999, in: false, down: false };
  private drop = { x: spring(-999), y: spring(-999), r: spring(0), open: spring(0) };
  private clock = 0;
  private moved = false;
  private fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  private edge: HTMLCanvasElement | null = document.querySelector('.scroll-edge');
  private off: () => void;

  constructor(private gl: THREE.WebGLRenderer, private reduced: () => boolean) {
    const V = () => ({ value: new THREE.Vector2() });
    const V4 = () => ({ value: new THREE.Vector4() });
    const N = () => ({ value: 0 });
    const flat = { depthTest: false, depthWrite: false, toneMapped: false } as const;
    const over = { ...flat, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    this.glass = new THREE.ShaderMaterial({
      ...over,
      side: THREE.DoubleSide,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        frame: { value: null }, silk: { value: null }, soft: { value: null }, mist: { value: null }, view: { value: this.view }, quad: V4(), box: V4(), drop: V4(), lens: V4(),
        lensP: { value: new THREE.Vector3() }, tint: { value: new THREE.Vector3() }, ptr: V(), lamp: V(),
        rad: N(), bezel: N(), curve: N(), frost: N(), body: N(), lit: N(), light: N(), touch: N(),
      },
    });
    this.blur = new THREE.ShaderMaterial({ ...flat, vertexShader: FULL, fragmentShader: BLUR, uniforms: { src: { value: null }, dir: V() } });
    this.copy = new THREE.ShaderMaterial({ ...over, vertexShader: FULL, fragmentShader: COPY, uniforms: { src: { value: null }, edge: N(), high: N() } });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.glass);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    const m = this.mouse;
    const move = (e: PointerEvent) => {
      if (!m.in && this.drop.r.x < 1) {
        this.drop.x.x = e.clientX;
        this.drop.y.x = e.clientY;
      }
      m.x = e.clientX;
      m.y = e.clientY;
      m.in = true;
      if (e.pointerType === 'mouse') this.moved = true;
    };
    const down = (e: PointerEvent) => {
      move(e);
      m.down = true;
      for (const g of glasses) {
        const s = this.states.get(g.node);
        if (s && g.kind !== 'panel' && g.node.contains(e.target as Node)) s.squash.v -= 95;
      }
    };
    const up = (e: PointerEvent) => {
      m.down = false;
      if (e.pointerType !== 'mouse') m.in = false;
    };
    const leave = () => {
      m.in = false;
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    window.addEventListener('pointerup', up, { passive: true });
    window.addEventListener('pointercancel', up, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    this.off = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }

  dispose() {
    this.off();
    this.frame?.dispose();
    this.rts.forEach((r) => r.dispose());
    [this.glass, this.blur, this.copy].forEach((m) => m.dispose());
    this.mesh.geometry.dispose();
  }

  private fit() {
    this.gl.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    if (this.frame && this.frame.image.width === w && this.frame.image.height === h) return;
    this.frame?.dispose();
    this.rts.forEach((r) => r.dispose());
    this.frame = new THREE.FramebufferTexture(w, h);
    this.frame.minFilter = this.frame.magFilter = THREE.LinearFilter;
    const rt = (k: number) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { depthBuffer: false });
    this.rts = [rt(1.5), rt(1.5), rt(4), rt(4), rt(10), rt(10)];
  }

  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.mesh.material = mat;
    this.gl.setRenderTarget(to);
    this.gl.render(this.scene, this.cam);
  }

  private smear(src: THREE.Texture, to: THREE.WebGLRenderTarget, x: number, y: number) {
    const u = this.blur.uniforms;
    u.src.value = src;
    u.dir.value.set(x, y);
    this.pass(this.blur, to);
  }

  /** Sahne ekrana çizildikten hemen sonra çağrılır. */
  render(dt: number, w: number, h: number) {
    this.fit();
    const gl = this.gl;
    const frame = this.frame!;
    const [a, silk, b, soft, e, mist] = this.rts;
    this.view.set(w, h);
    gl.copyFramebufferToTexture(frame);
    this.smear(frame, a, 1 / a.width, 0);
    this.smear(a.texture, silk, 0, 1 / a.height);
    this.smear(silk.texture, b, 1 / b.width, 0);
    this.smear(b.texture, soft, 0, 1 / b.height);
    this.smear(soft.texture, e, 1 / e.width, 0);
    this.smear(e.texture, mist, 0, 1 / e.height);
    gl.setRenderTarget(null);

    const c = colorById(getColor());
    this.light += ((c.light ? 1 : 0) - this.light) * (1 - Math.exp(-7 * dt));
    this.tint.lerpVectors(new THREE.Vector3(c.id === 'black' ? 0.045 : 0.1, 0.03, 0.045), c.id === 'silver' ? new THREE.Vector3(0.97, 0.965, 0.95) : new THREE.Vector3(0.93, 0.955, 1), this.light);
    const u = this.glass.uniforms;
    u.frame.value = frame;
    u.silk.value = silk.texture;
    u.soft.value = soft.texture;
    u.mist.value = mist.texture;

    const calm = this.reduced();
    const m = this.mouse;
    const drop = this.drop;
    const zoom = document.getElementById('zoom')?.getBoundingClientRect();
    const list = [...glasses].map((g) => ({ g, r: g.node.getBoundingClientRect() })).filter(({ r }) => r.width > 8 && r.bottom > -PAD && r.top < h + PAD);

    // imleç yokken (telefonda ve sayfa ilk açıldığında) kapsül girişte kendi kendine süzülür
    this.clock += dt;
    const top = window.scrollY < h * 0.25;
    const idle = !m.in && !this.moved && top && !calm;
    if (idle) {
      m.x = w / 2 + Math.max(0, Math.min(150, w / 2 - POD.w - 14)) * Math.sin(this.clock * 0.55);
      m.y = h * (0.5 + 0.075 * Math.sin(this.clock * 0.83 + 1));
      if (drop.x.x < -900) {
        drop.x.x = m.x;
        drop.y.x = m.y;
      }
    }
    const awake = idle || (this.fine && m.in && !calm);
    // imleç damlası: camlara yaklaşınca eriyip karışır, içindeyken kaybolur
    const inside = list.some(({ r }) => m.x > r.left && m.x < r.right && m.y > r.top && m.y < r.bottom);
    const gap = Math.min(999, ...list.map(({ r }) => Math.hypot(Math.max(r.left - m.x, 0, m.x - r.right), Math.max(r.top - m.y, 0, m.y - r.bottom))));
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < steps; i++) {
      const q = dt / steps;
      pull(drop.open, awake && gap > 62 ? 1 : 0, 150, 17, q);
      pull(drop.x, m.x, 210, 21, q);
      pull(drop.y, m.y, 210, 21, q);
      pull(drop.r, awake && !inside ? DROP * (m.down ? 1.35 : 1) : 0, 190, 17, q);
    }
    const wet = drop.r.x > 2 ? drop.r.x : 0;

    const nearest = !wet ? null : list.reduce<{ e: GlassEntry | null; d: number }>((best, { g, r }) => {
      const dx = Math.max(r.left - drop.x.x, 0, drop.x.x - r.right);
      const dy = Math.max(r.top - drop.y.x, 0, drop.y.x - r.bottom);
      const d = Math.hypot(dx, dy);
      return d < best.d ? { e: g, d } : best;
    }, { e: null, d: PAD - 2 }).e;

    const own = list.filter(({ g }) => g.over || !this.fine);
    if (own.length || this.edge) {
      gl.setClearColor(0x000000, 0);
      const src = gl.domElement;
      const k = src.width / w;
      if (this.edge) {
        const bar = document.querySelector('.nav-bar')?.getBoundingClientRect();
        const eh = Math.round((bar?.bottom ?? 68) + 16);
        gl.clear();
        this.copy.uniforms.src.value = frame;
        this.copy.uniforms.edge.value = eh;
        this.copy.uniforms.high.value = h;
        this.pass(this.copy, null);
        this.stamp(this.edge, 0, 0, w, eh, k);
      }
      for (const { g, r } of own) {
        gl.clear();
        const dark = g.node.classList.contains('zoom-card') || (!!g.node.closest('.nav') && !!zoom && zoom.top < 40 && zoom.bottom > 40);
        g.node.classList.toggle('on-dark', dark);
        this.draw(g, r, dt, calm, g === nearest ? wet : 0, dark);
        this.stamp(g.canvas, r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2, k);
        g.canvas.style.display = 'block';
      }
      this.copy.uniforms.src.value = frame;
      this.copy.uniforms.edge.value = 0;
      this.pass(this.copy, null);
    }
    for (const { g, r } of list) if (!g.over && this.fine) this.draw(g, r, dt, calm, g === nearest ? wet : 0, false);

    if (wet && !nearest) {
      const x = drop.x.x;
      const y = drop.y.x;
      const pace = Math.min(0.32, Math.hypot(drop.x.v, drop.y.v) / 4200);
      const wide = Math.abs(drop.x.v) > Math.abs(drop.y.v) ? 1 : -1; // hız yönünde uzar
      const open = Math.max(0, drop.open.x) * (wet / DROP);
      const rx = (wet + (POD.w - DROP) * open) * (1 + pace * wide * 0.7);
      const ry = (wet + (POD.h - DROP) * open) * (1 - pace * wide * 0.7);
      this.set(x, y, rx, ry, Math.min(rx, ry), { frost: 0.12, body: 0, curve: 0.55 }, false);
      u.lensP.value.set(0, 0, 0);
      u.drop.value.set(0, 0, 0, 1);
      u.touch.value = 0;
      u.lit.value = 0;
      this.pass(this.glass, null);
    }
  }

  private stamp(cv: HTMLCanvasElement, x: number, y: number, w: number, h: number, k: number) {
    const pw = Math.round(w * k);
    const ph = Math.round(h * k);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(this.gl.domElement, Math.round(x * k), Math.round(y * k), pw, ph, 0, 0, pw, ph);
  }

  private set(cx: number, cy: number, hw: number, hh: number, r: number, look: { frost: number; body: number; curve: number }, dark: boolean) {
    const u = this.glass.uniforms;
    u.quad.value.set(cx - hw - PAD, cy - hh - PAD, (hw + PAD) * 2, (hh + PAD) * 2);
    u.box.value.set(cx, cy, hw, hh);
    u.rad.value = r;
    u.bezel.value = Math.max(8, r * (look.curve > 0.4 ? 0.96 : 0.85));
    u.frost.value = look.frost;
    u.curve.value = look.curve;
    u.body.value = look.body;
    u.light.value = dark ? 0 : this.light;
    if (dark) u.tint.value.set(0.07, 0.055, 0.17);
    else u.tint.value.copy(this.tint);
    u.ptr.value.set(this.mouse.x, this.mouse.y);
    // ışık hep soldan yukarıdan gelir, imleç onu biraz çevirir
    const dx = this.mouse.in ? THREE.MathUtils.clamp((this.mouse.x - cx) / 500, -0.6, 0.6) : 0;
    const dy = this.mouse.in ? THREE.MathUtils.clamp((this.mouse.y - cy) / 500, -0.3, 0.3) : 0;
    u.lamp.value.set(-0.66 + dx, -0.75 + dy).normalize();
  }

  private draw(g: GlassEntry, r: DOMRect, dt: number, calm: boolean, wet: number, dark: boolean) {
    let s = this.states.get(g.node);
    if (!s) {
      s = { lens: null, on: 0, lift: 0, lx: spring(), ly: spring(), squash: spring(), touch: 0, ctx: null };
      this.states.set(g.node, s);
    }
    const look = LOOK[g.kind];
    const m = this.mouse;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const over = m.in && m.x > r.left && m.x < r.right && m.y > r.top && m.y < r.bottom;
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const lean = over && !calm ? look.lean : 0;
    s.touch += ((over ? (m.down ? 1.7 : 1) : 0) - s.touch) * (1 - Math.exp(-9 * dt));

    const pick = g.node.querySelector<HTMLElement>(PICK);
    const pr = pick?.getBoundingClientRect();
    const has = !!pr && pr.width > 4;
    const goal = has ? [pr.left - r.left + pr.width / 2, pr.top - r.top + pr.height / 2, pr.width / 2, pr.height / 2] : null;
    if (goal && !s.lens) s.lens = goal.map((v) => spring(v));
    for (let i = 0; i < steps; i++) {
      const q = dt / steps;
      pull(s.lx, ((m.x - cx) / (r.width / 2)) * lean, 260, 15, q);
      pull(s.ly, ((m.y - cy) / (r.height / 2)) * lean, 260, 15, q);
      pull(s.squash, 0, 420, 14, q);
      if (goal && s.lens) goal.forEach((v, j) => pull(s.lens![j], v, 230, 21, q));
    }
    if (calm && goal && s.lens) goal.forEach((v, j) => (s.lens![j] = spring(v)));
    s.on += ((has ? 1 : 0) - s.on) * (1 - Math.exp(-10 * dt));

    const sx = Math.abs(s.lx.x) * 0.55 + s.squash.x;
    const sy = Math.abs(s.ly.x) * 0.55 + s.squash.x * 0.6;
    const hw = r.width / 2 + sx;
    const hh = r.height / 2 + sy;
    const radius = Math.min(parseFloat(getComputedStyle(g.node).borderTopLeftRadius) || 0, hw, hh);
    this.set(cx + s.lx.x * 0.6, cy + s.ly.x * 0.6, hw, hh, radius, look, dark);
    const u = this.glass.uniforms;
    u.touch.value = s.touch;
    u.lit.value = g.node.getAttribute('aria-pressed') === 'true' ? 1 : 0;
    if (s.lens && s.on > 0.01 && pick) {
      const [x, y, w, h] = s.lens;
      const go = Math.min(1, Math.hypot(x.v, y.v) / 700);
      s.lift += (go - s.lift) * (1 - Math.exp(-14 * dt));
      const grow = 5 * s.lift;
      const flow = Math.min(0.16, Math.abs(x.v) / 6000);
      const bw = Math.max(4, w.x * (1 + flow) + grow);
      const bh = Math.max(4, h.x * (1 - flow * 0.7) + grow);
      const br = Math.min(parseFloat(getComputedStyle(pick).borderTopLeftRadius) || 0, bw, bh);
      u.lens.value.set(r.left + x.x, r.top + y.x, bw, bh);
      u.lensP.value.set(br, s.on, s.lift);
    } else u.lensP.value.set(0, 0, 0);
    u.drop.value.set(this.drop.x.x, this.drop.y.x, wet, 34);
    this.pass(this.glass, null);
  }
}
