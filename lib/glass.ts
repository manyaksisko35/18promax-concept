import * as THREE from 'three';
import { colorById, getColor } from './color';
import { glasses, type GlassEntry, type GlassKind } from './registry';

/**
 * Liquid glass. Sahne (duvar kağıdı, başlık, telefon) çizildikten sonra kareyi dokuya alır,
 * iki kademe bulanıklaştırır ve her camı dışbükey bir mercek gibi bu dokunun üstünde kırar.
 */
const VERT = /* glsl */ `
uniform vec4 quad; uniform vec2 view; varying vec2 vP;
void main(){ vP = quad.xy + (position.xy * 0.5 + 0.5) * quad.zw; gl_Position = vec4(vP.x / view.x * 2.0 - 1.0, 1.0 - vP.y / view.y * 2.0, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D frame, soft, mist;
uniform vec2 view, ptr, lamp;
uniform vec4 box, drop, lens;
uniform vec3 tint, lensP;
uniform float rad, bezel, depth, frost, body, lit, light, touch, fade;
varying vec2 vP;

float sd(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float field(vec2 p) {
  float d = sd(p - box.xy, box.zw, rad);
  if (drop.z > 0.5) d = melt(d, length(p - drop.xy) - drop.z, drop.w);
  return d;
}
float bead(vec2 p) { return sd(p - lens.xy, lens.zw, lensP.x); }

vec3 tap(vec2 p, float lod) {
  vec2 uv = clamp(vec2(p.x / view.x, 1.0 - p.y / view.y), 0.001, 0.999);
  if (lod < 0.02) return texture2D(frame, uv).rgb;
  if (lod < 1.0) return mix(texture2D(frame, uv).rgb, texture2D(soft, uv).rgb, lod);
  return mix(texture2D(soft, uv).rgb, texture2D(mist, uv).rgb, min(1.0, lod - 1.0));
}
/** Dışbükey (squircle) kenarda Snell kırılması; dönen değer ışının tabanda kaydığı mesafe. */
vec2 bend(vec2 n, float h, float bz, float dp) {
  float x = clamp(h / bz, 0.0, 1.0);
  float q = pow(1.0 - x, 4.0);
  float rise = pow(max(1.0 - q, 0.0), 0.25);
  float slope = pow(1.0 - x, 3.0) / pow(max(1.0 - q, 0.002), 0.75) * dp / bz;
  vec3 r = refract(vec3(0.0, 0.0, -1.0), normalize(vec3(n * slope, 1.0)), 0.64);
  return r.xy / -r.z * (rise * 0.8 + 0.75) * dp;
}

void main() {
  float d = field(vP);
  float aa = max(fwidth(d), 0.001);
  float alpha = smoothstep(aa * 0.5, -aa * 0.5, d);
  if (alpha <= 0.0) discard;
  float h = -d;
  vec2 e = vec2(0.75, 0.0);
  vec2 n = vec2(field(vP + e) - field(vP - e), field(vP + e.yx) - field(vP - e.yx));
  n = length(n) > 1e-4 ? normalize(n) : vec2(0.0);
  float t = 1.0 - clamp(h / bezel, 0.0, 1.0);

  vec2 off = bend(n, h, bezel, depth);
  float lod = frost * mix(1.0, 0.12, smoothstep(0.05, 0.75, t));

  // yazı hep okunsun: arkası temaya ters düştükçe cam buğulanır
  vec3 LUM = vec3(0.299, 0.587, 0.114);
  float under = dot(tap(vP + off * 0.4, 2.0), LUM);
  float near = dot(tap(vP + off * 0.4, 1.0), LUM);
  under = light > 0.5 ? min(under, near) : max(under, near);
  float clash = light > 0.5 ? smoothstep(0.78, 0.25, under) : smoothstep(0.26, 0.72, under);
  float fog = max(lod, clash * 1.7 * (1.0 - smoothstep(0.2, 0.8, t)));

  // seçili parçanın altındaki ikinci mercek
  float bd = 1e3, bt = 0.0, bin = 0.0;
  vec2 bn = vec2(0.0);
  if (lensP.y > 0.01) {
    bd = bead(vP);
    bin = smoothstep(0.6, -0.6, bd) * lensP.y;
    bn = vec2(bead(vP + e) - bead(vP - e), bead(vP + e.yx) - bead(vP - e.yx));
    bn = length(bn) > 1e-4 ? normalize(bn) : vec2(0.0);
    float bz = min(min(lens.z, lens.w), 18.0);
    bt = 1.0 - clamp(-bd / bz, 0.0, 1.0);
    off += bend(bn, max(-bd, 0.0), bz, 20.0 + 16.0 * lensP.z) * bin;
    lod *= 1.0 - bin * (0.35 + 0.6 * lensP.z);
  }
  lod = max(lod, fog * (1.0 - 0.6 * bin * lensP.z));

  vec3 c;
  c.r = tap(vP + off * 0.90, lod).r;
  c.g = tap(vP + off, lod).g;
  c.b = tap(vP + off * 1.10, lod).b;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = max(mix(vec3(l), c, 1.32), 0.0);

  c = mix(c, tint, body * mix(1.0, 0.5, t * t));
  // parlaklığı sınıra doğru yumuşakça sıkıştır; sıra bozulmadığı için alttaki şekiller doğal kalır
  l = dot(c, LUM);
  float lt = dot(tint, LUM);
  float cap = mix(0.33, 0.7, light);
  float goal = light > 0.5 ? max(l, cap - (cap - l) * 0.3) : min(l, cap + (l - cap) * 0.16);
  float need = clamp((l - goal) / (l - lt + (l > lt ? 1e-3 : -1e-3)), 0.0, 1.0);
  c = mix(c, tint, need * mix(1.0, 0.35, smoothstep(0.15, 0.8, t)));
  c += (1.0 - light) * 0.035 + lit * mix(0.09, 0.05, light);

  // kenar: çevrenin yansıması, iki yönden parlama, ince ışık çizgisi
  float side = dot(n, lamp);
  float shine = pow(abs(side), 4.0) * (side > 0.0 ? 1.0 : 0.7);
  c = mix(c, tap(vP + n * 46.0, 1.6) * 1.18 + 0.05, pow(t, 3.0) * 0.32);
  c *= 1.0 - pow(t, 2.4) * (1.0 - shine) * mix(0.26, 0.17, light);
  float line = smoothstep(-0.2, 0.7, h) * (1.0 - smoothstep(1.1, 2.6, h));
  c += line * (0.1 + 0.9 * shine) + pow(t, 3.0) * shine * 0.34;
  float ring = smoothstep(2.5, 5.0, h) * (1.0 - smoothstep(5.0, 9.0, h));
  c += ring * (0.02 + shine * 0.12);

  if (lensP.y > 0.01) {
    float bs = dot(bn, lamp);
    float bshine = pow(abs(bs), 3.4) * (bs > 0.0 ? 1.0 : 0.72);
    c *= 1.0 - smoothstep(14.0, 0.0, bd) * (1.0 - bin) * 0.16 * lensP.y;
    c = mix(c, mix(c * 1.12 + 0.105, mix(c, vec3(1.0), 0.62), light), bin * (1.0 - 0.55 * lensP.z));
    c *= 1.0 - bin * pow(bt, 2.5) * (1.0 - bshine) * 0.2;
    float bl = smoothstep(-0.2, 0.7, -bd) * (1.0 - smoothstep(1.0, 2.4, -bd));
    c += lensP.y * (bl * (0.1 + 0.8 * bshine) + bin * pow(bt, 3.5) * bshine * 0.26);
  }

  // dokunulan yerden cama yayılan ışık
  vec2 g = (vP - ptr) / 120.0;
  c += touch * exp(-dot(g, g)) * mix(0.15, 0.1, light);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0) * alpha * fade;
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

const LOOK: Record<GlassKind, { bezel: number; depth: number; frost: number; body: number; lean: number }> = {
  button: { bezel: 28, depth: 40, frost: 0.12, body: 0.04, lean: 7 },
  bar: { bezel: 30, depth: 46, frost: 0.4, body: 0.1, lean: 3 },
  panel: { bezel: 44, depth: 78, frost: 1.0, body: 0.2, lean: 0 },
};
const PICK = '.segs [aria-pressed="true"], .nav-links [aria-current], .sizes [aria-pressed="true"], .layers .is-on';
/** Şeklin dışına taşan damla için cam tuvalinin kenar payı. */
const PAD = 40;
const DROP = 21;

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
  private drop = { x: spring(-999), y: spring(-999), r: spring(0) };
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
        frame: { value: null }, soft: { value: null }, mist: { value: null }, view: { value: this.view }, quad: V4(), box: V4(), drop: V4(), lens: V4(),
        lensP: { value: new THREE.Vector3() }, tint: { value: new THREE.Vector3() }, ptr: V(), lamp: V(),
        rad: N(), bezel: N(), depth: N(), frost: N(), body: N(), lit: N(), light: N(), touch: N(), fade: { value: 1 },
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
    this.rts = [rt(3), rt(3), rt(9), rt(9)];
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
    const [a, soft, b, mist] = this.rts;
    this.view.set(w, h);
    gl.copyFramebufferToTexture(frame);
    this.smear(frame, a, 1 / a.width, 0);
    this.smear(a.texture, soft, 0, 1 / a.height);
    this.smear(soft.texture, b, 1 / b.width, 0);
    this.smear(b.texture, mist, 0, 1 / b.height);
    gl.setRenderTarget(null);

    const c = colorById(getColor());
    this.light += ((c.light ? 1 : 0) - this.light) * (1 - Math.exp(-7 * dt));
    this.tint.lerpVectors(new THREE.Vector3(c.id === 'black' ? 0.045 : 0.1, 0.03, 0.045), c.id === 'silver' ? new THREE.Vector3(0.97, 0.965, 0.95) : new THREE.Vector3(0.93, 0.955, 1), this.light);
    const u = this.glass.uniforms;
    u.frame.value = frame;
    u.soft.value = soft.texture;
    u.mist.value = mist.texture;

    const calm = this.reduced();
    const m = this.mouse;
    const drop = this.drop;
    const zoom = document.getElementById('zoom')?.getBoundingClientRect();
    const list = [...glasses].map((g) => ({ g, r: g.node.getBoundingClientRect() })).filter(({ r }) => r.width > 8 && r.bottom > -PAD && r.top < h + PAD);

    // imleç damlası: camlara yaklaşınca eriyip karışır, içindeyken kaybolur
    const inside = list.some(({ r }) => m.x > r.left && m.x < r.right && m.y > r.top && m.y < r.bottom);
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < steps; i++) {
      const q = dt / steps;
      pull(drop.x, m.x, 210, 21, q);
      pull(drop.y, m.y, 210, 21, q);
      pull(drop.r, this.fine && m.in && !calm && !inside ? DROP * (m.down ? 1.35 : 1) : 0, 190, 17, q);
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
      const wide = Math.abs(drop.x.v) > Math.abs(drop.y.v) ? 1 : -1;
      const rx = wet * (1 + pace * wide);
      const ry = wet * (1 - pace * wide);
      this.set(x, y, rx, ry, Math.min(rx, ry), { bezel: wet, depth: 26, frost: 0, body: 0 }, false);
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

  private set(cx: number, cy: number, hw: number, hh: number, r: number, look: { bezel: number; depth: number; frost: number; body: number }, dark: boolean) {
    const u = this.glass.uniforms;
    u.quad.value.set(cx - hw - PAD, cy - hh - PAD, (hw + PAD) * 2, (hh + PAD) * 2);
    u.box.value.set(cx, cy, hw, hh);
    u.rad.value = r;
    u.bezel.value = Math.min(look.bezel, Math.min(hw, hh));
    u.depth.value = look.depth;
    u.frost.value = look.frost;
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
