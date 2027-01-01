import * as THREE from 'three';
import { fadeOf } from './fade';
import { glasses, type GlassEntry, type GlassKind } from './registry';
import { scrub } from './scrub';

/**
 * Liquid glass. Sahne (duvar kağıdı, başlık, telefon) bir dokuya çizilir, küçük boylarda
 * bulanıklaştırılır ve her cam bu dokunun üstünde mercek gibi kırılır.
 *
 * Kenar kırılması (bend) şu projeden uyarlandı: github.com/Zqysl/liquid-glass-webgl
 * MIT License, Copyright (c) 2025 Qingyu (Zack) Zhang. Tam metin: LICENSES/liquid-glass-webgl.txt
 */
const VERT = /* glsl */ `
uniform vec4 quad; uniform vec2 view; varying vec2 vP;
void main(){ vP = quad.xy + (position.xy * 0.5 + 0.5) * quad.zw; gl_Position = vec4(vP.x / view.x * 2.0 - 1.0, 1.0 - vP.y / view.y * 2.0, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D frame, silk, soft, mist;
uniform vec2 view;
uniform vec4 box, lens;
uniform vec3 tint, lensP;
uniform float rad, bezel, curve, frost, body, lit, light, press, fade;
varying vec2 vP;
const vec3 LUM = vec3(0.299, 0.587, 0.114);
const vec2 LAMP = vec2(-0.66, -0.75);

/** Yuvarlatılmış dikdörtgen: xy dışa bakan yön, z kenara işaretli uzaklık. */
vec3 shape(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  vec2 m = max(q, 0.0);
  float len = length(m);
  vec2 n = len > 1e-4 ? m / len : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return vec3(n * vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0), len + min(max(q.x, q.y), 0.0) - r);
}
vec3 tap(vec2 p, float lod) {
  vec2 uv = clamp(vec2(p.x / view.x, 1.0 - p.y / view.y), 0.001, 0.999);
  if (lod < 0.02) return texture2D(frame, uv).rgb;
  if (lod < 1.0) return mix(texture2D(frame, uv).rgb, texture2D(silk, uv).rgb, lod);
  if (lod < 2.0) return mix(texture2D(silk, uv).rgb, texture2D(soft, uv).rgb, lod - 1.0);
  return mix(texture2D(soft, uv).rgb, texture2D(mist, uv).rgb, min(1.0, lod - 2.0));
}
/** Kenar şeridinde görüntü camın karşı kenarına kadar sıkışır; ortası olduğu gibi kalır. */
vec2 bend(vec2 p, vec2 b, vec3 s, float band, float k) {
  float u = clamp((band + s.z) / band, 0.0, 1.0);
  if (u <= 0.0) return vec2(0.0);
  float t = 1.0 - pow(1.0 - u, k);
  vec2 a = max(abs(s.xy), 1e-3);
  vec2 far = (b + p * sign(s.xy)) / a;
  return -s.xy * min(min(far.x, far.y), min(b.x, b.y) * 6.0) * t * t;
}

void main() {
  vec2 p = vP - box.xy;
  vec3 s = shape(p, box.zw, rad);
  float aa = max(fwidth(vP.x), 1e-3);
  float inside = smoothstep(aa * 0.6, -aa * 0.6, s.z);

  // seçimin altındaki ikinci mercek; basılı tutulunca camın dışına da taşar
  vec3 z = vec3(0.0, 0.0, 1e3);
  float bin = 0.0;
  vec2 lp = vP - lens.xy;
  if (lensP.y > 0.01) {
    z = shape(lp, lens.zw, lensP.x);
    bin = smoothstep(aa * 0.6, -aa * 0.6, z.z) * lensP.y;
  }
  float alpha = max(inside, bin * lensP.z);
  if (alpha <= 0.0) discard;

  float h = max(-s.z, 0.0);
  float t = (1.0 - clamp(h / bezel, 0.0, 1.0)) * inside;
  float lift = lensP.z * bin;
  vec2 off = bend(p, box.zw, s, bezel, curve) * inside * (1.0 - lift);
  if (bin > 0.0) off += bend(lp, lens.zw, z, max(6.0, lensP.x * 0.9), mix(0.42, 0.6, lensP.z)) * bin - lp * 0.1 * lift;

  float under = dot(tap(vP, 2.6), LUM);
  float clash = light > 0.5 ? smoothstep(0.62, 0.2, under) : smoothstep(0.4, 0.8, under);
  float lod = frost + clash * 0.7 * (1.0 - smoothstep(0.2, 0.8, t));
  lod *= 1.0 - 0.55 * lift;
  vec2 fw = fwidth(off) / aa;
  lod = clamp(max(lod, log2(1.0 + max(fw.x, fw.y)) * 0.5), 0.0, 3.0);

  vec3 c = tap(vP + off, lod);
  if (t + lift > 0.05) {
    c.r = tap(vP + off * 0.985, lod).r;
    c.b = tap(vP + off * 1.015, lod).b;
  }

  // renk katmak yok: yalnızca yazının okunmasını bozacak kadar parlak ya da koyu yerler yumuşar
  c = mix(c, tint, body);
  float l = dot(c, LUM);
  float lt = dot(tint, LUM);
  float cap = mix(0.35, 0.74, light);
  float goal = light > 0.5 ? max(l, cap - (cap - l) * 0.2) : min(l, cap + (l - cap) * 0.3);
  float need = clamp((l - goal) / (l - lt + (l > lt ? 1e-3 : -1e-3)), 0.0, 1.0);
  c = mix(c, tint, need * (1.0 - 0.75 * smoothstep(0.2, 0.8, t)));
  // siyah zeminde cam, çok hafif bir aydınlıkla ayrılır
  c += vec3(0.062, 0.062, 0.067) + lit * 0.07 + press * 0.05;

  if (lensP.y > 0.01) {
    c *= 1.0 - smoothstep(12.0, 0.0, z.z) * (1.0 - bin) * lensP.y * mix(0.12, 0.2, lensP.z);
    c = mix(c, mix(c * 1.08 + 0.075, mix(c, vec3(1.0), 0.42), light), bin * (1.0 - 0.5 * lensP.z));
    float bl = smoothstep(-0.2, 0.6, -z.z) * (1.0 - smoothstep(0.8, 1.9, -z.z));
    c += bl * lensP.y * (0.05 + (0.32 + 0.4 * lensP.z) * pow(abs(dot(z.xy, LAMP)), 3.0));
  }
  float line = smoothstep(-0.2, 0.6, h) * (1.0 - smoothstep(0.7, 1.7, h)) * inside * (1.0 - lift);
  c += line * (0.07 + 0.42 * pow(abs(dot(s.xy, LAMP)), 5.0));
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
const DOWN = /* glsl */ `
precision highp float; uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(src, vUv).rgb * 0.36;
  c += (texture2D(src, vUv + dir).rgb + texture2D(src, vUv - dir).rgb + texture2D(src, vUv + vec2(dir.x, -dir.y)).rgb + texture2D(src, vUv + vec2(-dir.x, dir.y)).rgb) * 0.16;
  gl_FragColor = vec4(c, 1.0);
}`;
const COPY = 'precision highp float; uniform sampler2D src; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(src, vUv).rgb, 1.0); }';

const LOOK: Record<GlassKind, { frost: number; body: number; curve: number }> = {
  button: { frost: 0.6, body: 0, curve: 0.55 },
  bar: { frost: 1.15, body: 0.03, curve: 0.5 },
  panel: { frost: 1.6, body: 0.05, curve: 0.38 },
};
const PICK = '.segs [aria-pressed="true"], .nav-links [aria-current], .sizes [aria-pressed="true"], .layers .is-on, .dock .swatches [aria-pressed="true"], a[aria-current]';
/** Kalkan mercek camın dışına taşabilsin diye çizim payı. */
const PAD = 18;

type Spring = { x: number; v: number };
const spring = (x = 0): Spring => ({ x, v: 0 });
function pull(s: Spring, to: number, k: number, c: number, dt: number) {
  s.v += ((to - s.x) * k - s.v * c) * dt;
  s.x += s.v * dt;
}
type State = { lens: Spring[] | null; on: number; lift: number; squash: Spring; press: number; key: string; rad: number; pick: HTMLElement | null; pickRad: number };

export class GlassLayer {
  private cam = new THREE.Camera();
  private scene = new THREE.Scene();
  private mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private glass: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private down: THREE.ShaderMaterial;
  private copy: THREE.ShaderMaterial;
  private rts: THREE.WebGLRenderTarget[] = [];
  private rtKey = '';
  private bands: [number, number][] = [];
  private states = new WeakMap<HTMLElement, State>();
  private view = new THREE.Vector2(1, 1);
  private tint = new THREE.Vector3(0.085, 0.085, 0.092);
  private pressed: Element | null = null;
  private edge = document.querySelector<HTMLCanvasElement>('.scroll-edge');
  private edgeOn = false;
  private flows = [...document.querySelectorAll<HTMLElement>('.flow, .foot, .highlights')];
  private bar = document.querySelector<HTMLElement>('.nav-bar');
  private off: () => void;
  /** Dokunmatikte akan bölümlerin kartları CSS camı kullanır: parmakla kaydırırken yerlerinden oynamazlar. */
  private touch = window.matchMedia('(pointer: coarse)').matches;
  /** Yaylardan biri hâlâ hareketliyse true. */
  moving = false;

  constructor(private gl: THREE.WebGLRenderer, private reduced: () => boolean) {
    const V4 = () => ({ value: new THREE.Vector4() });
    const N = () => ({ value: 0 });
    const flat = { depthTest: false, depthWrite: false, toneMapped: false } as const;
    this.glass = new THREE.ShaderMaterial({
      ...flat,
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        frame: { value: null }, silk: { value: null }, soft: { value: null }, mist: { value: null }, view: { value: this.view }, quad: V4(), box: V4(), lens: V4(),
        lensP: { value: new THREE.Vector3() }, tint: { value: new THREE.Vector3() },
        rad: N(), bezel: N(), curve: N(), frost: N(), body: N(), lit: N(), light: N(), press: N(), fade: { value: 1 },
      },
    });
    const pass = (fragmentShader: string) => new THREE.ShaderMaterial({ ...flat, vertexShader: FULL, fragmentShader, uniforms: { src: { value: null }, dir: { value: new THREE.Vector2() } } });
    this.blur = pass(BLUR);
    this.down = pass(DOWN);
    this.copy = pass(COPY);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.glass);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    const press = (e: PointerEvent) => {
      this.pressed = e.target as Element;
      for (const g of glasses) {
        const s = this.states.get(g.node);
        if (s && g.kind !== 'panel' && g.node.contains(this.pressed)) s.squash.v -= 80;
      }
    };
    const free = () => {
      this.pressed = null;
    };
    window.addEventListener('pointerdown', press, { passive: true });
    window.addEventListener('pointerup', free, { passive: true });
    window.addEventListener('pointercancel', free, { passive: true });
    this.off = () => {
      window.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', free);
      window.removeEventListener('pointercancel', free);
    };
  }

  dispose() {
    this.off();
    this.rts.forEach((r) => r.dispose());
    [this.glass, this.blur, this.down, this.copy].forEach((m) => m.dispose());
    this.mesh.geometry.dispose();
  }

  /** Bulanık kopyalar CSS pikseline göre boyutlanır: her ekranda aynı yumuşaklık, düşük maliyet. */
  private fit(w: number, h: number) {
    const key = `${w}|${h}`;
    if (key === this.rtKey) return;
    this.rtKey = key;
    this.rts.forEach((r) => r.dispose());
    const rt = (k: number) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)), { depthBuffer: false });
    this.rts = [rt(1.35), rt(2.4), rt(2.4), rt(7), rt(7)];
  }

  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.mesh.material = mat;
    this.gl.setRenderTarget(to);
    this.gl.render(this.scene, this.cam);
  }

  /** Ekranın yalnızca cam bulunan yatay şeritlerini işler. */
  private smear(mat: THREE.ShaderMaterial, src: THREE.Texture, to: THREE.WebGLRenderTarget, x: number, y: number) {
    mat.uniforms.src.value = src;
    mat.uniforms.dir.value.set(x, y);
    to.scissorTest = true;
    for (const [top, low] of this.bands) {
      const a = Math.max(0, Math.floor((1 - low / this.view.y) * to.height));
      const b = Math.min(to.height, Math.ceil((1 - top / this.view.y) * to.height));
      if (b <= a) continue;
      to.scissor.set(0, a, to.width, b - a);
      this.pass(mat, to);
    }
  }

  /** Sahne dokusunu ekrana basar ve üstüne camları çizer. */
  render(frame: THREE.Texture, dt: number, w: number, h: number) {
    this.fit(w, h);
    const [silk, a, soft, b, mist] = this.rts;
    this.view.set(w, h);
    const list: { g: GlassEntry; r: DOMRect; f: number }[] = [];
    for (const g of glasses) {
      if (this.touch && g.node.closest('.flow, .highlights')) continue;
      const f = fadeOf(g.node);
      if (f < 0.01) continue;
      const r = g.node.getBoundingClientRect();
      if (r.width >= 8 && r.bottom > -PAD && r.top < h + PAD) list.push({ g, r, f });
    }
    // üst çubuk ve menü en son çizilir: altlarından geçen kartlar camlarını kesmez
    const top = (x: { g: GlassEntry }) => (x.g.node.closest('.nav') ? 1 : 0);
    list.sort((p, q) => top(p) - top(q));
    this.bands = [];
    for (const { r } of [...list].sort((p, q) => p.r.top - q.r.top)) {
      const last = this.bands[this.bands.length - 1];
      if (last && r.top - 44 <= last[1]) last[1] = Math.max(last[1], r.bottom + 44);
      else this.bands.push([r.top - 44, r.bottom + 44]);
    }
    this.smear(this.down, frame, silk, 0.75 / silk.width, 0.75 / silk.height);
    this.smear(this.blur, silk.texture, a, 1 / a.width, 0);
    this.smear(this.blur, a.texture, soft, 0, 1 / a.height);
    this.smear(this.blur, soft.texture, b, 1 / b.width, 0);
    this.smear(this.blur, b.texture, mist, 0, 1 / b.height);
    this.copy.uniforms.src.value = frame;
    this.pass(this.copy, null);

    const u = this.glass.uniforms;
    u.frame.value = frame;
    u.silk.value = silk.texture;
    u.soft.value = soft.texture;
    u.mist.value = mist.texture;

    this.moving = scrub.held;
    const calm = this.reduced();
    const src = this.gl.domElement;
    const k = src.width / w;
    const later: { g: GlassEntry; r: DOMRect }[] = [];
    for (const { g, r, f } of list) {
      u.fade.value = f;
      this.draw(g, r, dt, calm);
      if (g.over) later.push({ g, r });
    }

    // yalnızca altından yazı geçerken: üst şerit ve açık menü kendi tuvaline kopyalanır
    if (this.edge) {
      const low = (this.bar?.getBoundingClientRect().bottom ?? 68) + 14;
      const busy = this.flows.some((f) => {
        const r = f.getBoundingClientRect();
        return r.top < low && r.bottom > 0;
      });
      if (busy !== this.edgeOn) {
        this.edgeOn = busy;
        this.edge.style.visibility = busy ? 'visible' : 'hidden';
      }
      if (busy) this.stamp(this.edge, 0, 0, w, low, k);
    }
    for (const { g, r } of later) {
      this.stamp(g.canvas, r.left, r.top, r.width, r.height, k);
      if (g.canvas.style.display !== 'block') g.canvas.style.display = 'block';
    }
  }

  private stamp(cv: HTMLCanvasElement, x: number, y: number, w: number, h: number, k: number) {
    const pw = Math.round(w * k);
    const ph = Math.round(h * k);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
      if (cv === this.edge) {
        // sahne tuvali kaydırma çubuğunun altına da uzanır; şerit aynı ende olmazsa camlar yazılardan kayar
        cv.style.width = `${w}px`;
        cv.style.height = `${h}px`;
      }
    }
    const ctx = cv.getContext('2d', { alpha: false });
    ctx?.drawImage(this.gl.domElement, Math.round(x * k), Math.round(y * k), pw, ph, 0, 0, pw, ph);
  }

  private draw(g: GlassEntry, r: DOMRect, dt: number, calm: boolean) {
    let s = this.states.get(g.node);
    if (!s) {
      s = { lens: null, on: 0, lift: 0, squash: spring(), press: 0, key: '', rad: 0, pick: null, pickRad: 0 };
      this.states.set(g.node, s);
    }
    const key = `${Math.round(r.width)}|${Math.round(r.height)}`;
    if (key !== s.key) {
      s.key = key;
      s.rad = parseFloat(getComputedStyle(g.node).borderTopLeftRadius) || 0;
      s.pick = null;
    }
    const held = scrub.held && !!scrub.box && g.node.contains(scrub.box);
    const pick = (held ? scrub.item : null) ?? g.node.querySelector<HTMLElement>(PICK);
    if (pick && pick !== s.pick) {
      s.pick = pick;
      s.pickRad = parseFloat(getComputedStyle(pick).borderTopLeftRadius) || 0;
    }
    let goal: number[] | null = null;
    if (pick && pick.offsetWidth > 4) {
      const q = pick.getBoundingClientRect();
      // büyüyen yazı ölçümü oynatmasın diye boyut düzenden, merkez ekrandan
      const pad = pick.closest('.swatches') ? 7 : 0;
      goal = [q.left - r.left + q.width / 2, q.top - r.top + q.height / 2, pick.offsetWidth / 2 + pad, pick.offsetHeight / 2 + pad];
      if (held) {
        const area = scrub.box!.getBoundingClientRect();
        const axis = scrub.box!.dataset.scrub;
        const fit = (v: number, lo: number, hi: number) => (hi < lo ? (lo + hi) / 2 : THREE.MathUtils.clamp(v, lo, hi));
        if (axis !== 'y') goal[0] = fit(scrub.x, area.left + goal[2], area.right - goal[2]) - r.left;
        if (axis !== 'x') goal[1] = fit(scrub.y, area.top + goal[3], area.bottom - goal[3]) - r.top;
      }
    }
    if (goal && !s.lens) s.lens = goal.map((v) => spring(v));
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const [sk, sc] = held ? [620, 40] : [260, 23];
    for (let i = 0; i < steps; i++) {
      const q = dt / steps;
      pull(s.squash, 0, 420, 15, q);
      if (goal && s.lens) for (let j = 0; j < 4; j++) pull(s.lens[j], goal[j], j < 2 ? sk : 260, j < 2 ? sc : 23, q);
    }
    if (calm) {
      s.squash = spring();
      if (goal) s.lens = goal.map((v) => spring(v));
    }
    s.on += ((goal ? 1 : 0) - s.on) * (1 - Math.exp(-12 * dt));
    s.press += ((this.pressed && g.kind === 'button' && g.node.contains(this.pressed) ? 1 : 0) - s.press) * (1 - Math.exp(-12 * dt));

    const hw = r.width / 2 + s.squash.x;
    const hh = r.height / 2 + s.squash.x * 0.6;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const rad = Math.min(s.rad, hw, hh);
    const look = LOOK[g.kind];
    const u = this.glass.uniforms;
    u.quad.value.set(cx - hw - PAD, cy - hh - PAD, (hw + PAD) * 2, (hh + PAD) * 2);
    u.box.value.set(cx, cy, hw, hh);
    u.rad.value = rad;
    u.bezel.value = Math.max(8, rad * (look.curve > 0.4 ? 0.96 : 0.85));
    u.frost.value = look.frost;
    u.curve.value = look.curve;
    u.body.value = look.body;
    u.tint.value.copy(this.tint);
    u.press.value = s.press;
    u.lit.value = g.node.getAttribute('aria-pressed') === 'true' ? 1 : 0;
    if (s.lens && s.on > 0.01) {
      const [x, y, w, h] = s.lens;
      const speed = Math.hypot(x.v, y.v);
      s.lift += ((held ? 1 : Math.min(0.6, speed / 1100)) - s.lift) * (1 - Math.exp(-13 * dt));
      const grow = 8 * s.lift;
      const flow = Math.min(0.14, Math.abs(x.v) / 7000);
      const bw = Math.max(4, w.x * (1 + flow) + grow);
      const bh = Math.max(4, h.x * (1 - flow * 0.6) + grow);
      const pr = s.pickRad >= 40 ? 999 : s.pickRad + grow;
      u.lens.value.set(r.left + x.x, r.top + y.x, bw, bh);
      u.lensP.value.set(Math.min(pr, bw, bh), s.on, s.lift);
      if (speed > 2 || s.lift > 0.02) this.moving = true;
    } else u.lensP.value.set(0, 0, 0);
    if (Math.abs(s.squash.v) > 1 || s.press > 0.02) this.moving = true;
    this.pass(this.glass, null);
  }
}
