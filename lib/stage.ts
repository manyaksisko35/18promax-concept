import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { COLORS, colorById, getColor, subscribeColor, type ColorId, type PhoneColor } from './color';
import { KEYS, type Pose } from './choreo';
import { PhoneScreen, type ScreenState } from './screen';
import { clamp01, lerp, pageHeight, smooth } from './scroll';
import { Backdrop } from './backdrop';
import { GlassLayer } from './glass';
import { Chrome } from './chrome';
import { ARRIVE, LEAD, LEAVE, fadeOf, measurePins } from './fade';
import { ZoomView } from './view';
import { scrub } from './scrub';

const FOV = 30;
const CAM_Z = 6;
const VIEW_H = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const TAU = Math.PI * 2;
const ACCENT: Record<ColorId, string> = { burgundy: '#ffc4ce', black: '#cfcfd6', glacier: '#ffffff', silver: '#ffffff' };

/** f değeri → kanat açısı (derece). Modeldeki kanat geometrisinden ölçüldü. */
const APERTURE: [number, number][] = [
  [1.48, -12],
  [1.8, -4],
  [2.8, 5.4],
  [4, 9.7],
];
export function bladeAngle(f: number) {
  for (let i = 1; i < APERTURE.length; i++) {
    const [f0, a0] = APERTURE[i - 1];
    const [f1, a1] = APERTURE[i];
    if (f <= f1) return lerp(a0, a1, clamp01((f - f0) / (f1 - f0)));
  }
  return APERTURE[APERTURE.length - 1][1];
}

type Blade = { node: THREE.Object3D; origin: THREE.Vector3; pivot: THREE.Vector3 };
type Unit = {
  color: PhoneColor;
  /** Konum + dönüş */
  root: THREE.Group;
  model: THREE.Object3D;
  blades: Blade[];
  layers: { node: THREE.Object3D; z: number; shift: number }[];
};

/** Ekranın UV'sini kendi sınırlarına oturtur: canvas dokusu ekranı tam kaplar. */
let screenGeo: THREE.BufferGeometry | null = null;
function screenGeometry(src: THREE.BufferGeometry) {
  if (screenGeo?.userData.src === src.uuid) return screenGeo;
  const g = src.clone();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - min.x) / (max.x - min.x);
    uv[i * 2 + 1] = 1 - (pos.getY(i) - min.y) / (max.y - min.y);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.userData.src = src.uuid;
  screenGeo = g;
  return g;
}

const depthOnly = (side: THREE.Side) => new THREE.MeshBasicMaterial({ colorWrite: false, side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
const DEPTH = depthOnly(THREE.FrontSide);
const DEPTH_BOTH = depthOnly(THREE.DoubleSide);

/** Ekran dokusu sRGB değerler taşır; ışığa eklenmeden önce doğrusala çevrilir. */
const decodeScreen = (s: { fragmentShader: string }) => {
  s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= sRGBTransferEOTF(texture2D(emissiveMap, vEmissiveMapUv)).rgb;');
};

/** İki poz da ekranın dışında ve karşı uçlarda mı. */
const across = (a: Pose, b: Pose) => a.y * b.y < 0 && [a, b].every((p) => Math.abs(p.y) > 0.5 + p.h * 0.55);

export type StageStatus = 'loading' | 'ready' | 'failed';

export class Stage {
  readonly screen = new PhoneScreen();
  aperture = 1.48;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  private env: THREE.Texture;
  private units: Unit[] = [];
  private phones = new THREE.Group();
  private shells: THREE.Mesh[] = [];
  /** Arka camın saydam kaplaması: yakın çekimde telefonda çizilmez. */
  private coats: THREE.Material[] = [];
  private internals = new THREE.Group();
  private screenTex: THREE.Texture<HTMLCanvasElement | ImageBitmap | null>;
  private active: ColorId = getColor();
  private swap: { from: ColorId; to: ColorId; t: number } | null = null;
  private keys: { y: number; pose: Pose }[] = [];
  private now: Pose | null = null;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  private spin = { yaw: 0, vel: 0, drag: false };
  private apertureNow = 1.48;
  private dpr = 1;
  private quality = 1;
  private slow = 0;
  private frames = 0;
  private last = 0;
  private readyAt = Infinity;
  private busyUntil = 0;
  private wasBusy = false;
  private painted = '';
  private overlay = '';
  private scrollAt = -1;
  private buffer: THREE.WebGLRenderTarget | null = null;
  private drawn = false;
  private live = false;
  private touch = window.matchMedia('(pointer: coarse)').matches;
  private intro = 0;
  private w = 1;
  /** Tuvalin boyu (adres çubuğu kapalıyken tam ekran). */
  private h = 1;
  /** Görünen sayfanın boyu; pozlar buna oranlıdır. Telefonda tuvalden kısadır. */
  private page = 1;
  private backdrop: Backdrop;
  private zoom = new ZoomView();
  private chrome: Chrome | null = null;
  private word: HTMLElement | null = null;
  private glass: GlassLayer | null = null;
  private disposed = false;
  private cleanups: (() => void)[] = [];
  private tall = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private reduced: () => boolean,
    private onStatus: (s: StageStatus, progress: number) => void
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.autoClear = false;
    this.camera.position.set(0, 0, CAM_Z);
    this.backdrop = new Backdrop();
    const word = document.querySelector<HTMLElement>('.hero-word');
    this.word = word;
    if (word) this.chrome = new Chrome(word);
    this.scene.add(this.backdrop.mesh, this.phones);
    if (this.chrome) this.scene.add(this.chrome.mesh);
    if (!window.matchMedia('(prefers-reduced-transparency: reduce)').matches) this.glass = new GlassLayer(this.renderer, reduced);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    // kameranın iki yanında yumuşak kutular: öne bakan metal yüzeyler karanlıkta kalmasın
    for (const side of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.PlaneGeometry(9, 15), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.6), side: THREE.DoubleSide }));
      box.position.set(side * 11, 3, 11);
      box.lookAt(0, 0, 0);
      room.add(box);
    }
    this.env = pmrem.fromScene(room, 0.03).texture;
    room.dispose();
    pmrem.dispose();
    const key = new THREE.DirectionalLight('#ffffff', 0.55);
    key.position.set(-5, 6, 1.5);
    const rim = new THREE.DirectionalLight('#ffffff', 1.5);
    rim.position.set(4, 2.4, -2);
    this.scene.add(key, rim);

    // renk uzayı bilerek işaretsiz: sRGB dokuya hızlı GPU kopyası yapılamıyor, dönüşüm gölgelendiricide (decodeScreen)
    this.screenTex = new THREE.Texture<HTMLCanvasElement | ImageBitmap | null>(null);
    this.screenTex.flipY = false;
    this.screenTex.anisotropy = 8;

    this.applyScreenColor();
    this.cleanups.push(subscribeColor(() => this.changeColor(getColor())));
    this.listen();
    this.resize();
    void this.load();
    void this.start();
  }

  /** Yazı tipi hazır olunca başlığı dokuya alıp canlı katmanı açar; o ana kadar sayfa CSS ile görünür. */
  private async start() {
    await document.fonts.ready;
    if (this.disposed) return;
    const root = document.documentElement;
    root.classList.add('gl');
    if (this.glass) root.classList.add('gl-glass');
    this.chrome?.build();
    this.live = true;
    const lost = () => root.classList.remove('gl', 'gl-glass');
    const back = () => {
      root.classList.add('gl');
      if (this.glass) root.classList.add('gl-glass');
    };
    this.canvas.addEventListener('webglcontextlost', lost);
    this.canvas.addEventListener('webglcontextrestored', back);
    this.cleanups.push(() => {
      lost();
      this.canvas.removeEventListener('webglcontextlost', lost);
      this.canvas.removeEventListener('webglcontextrestored', back);
    });
  }

  dispose() {
    this.disposed = true;
    this.backdrop.dispose();
    this.zoom.dispose();
    this.chrome?.dispose();
    this.glass?.dispose();
    this.buffer?.dispose();
    this.cleanups.forEach((f) => f());
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
    });
    if (this.screenTex.image instanceof ImageBitmap) this.screenTex.image.close();
    this.screenTex.dispose();
    this.env.dispose();
    this.renderer.dispose();
  }

  setScreen(patch: Partial<ScreenState>) {
    this.screen.set(patch);
  }

  addWallpaper(id: ColorId, img: HTMLImageElement) {
    this.screen.addWallpaper(id, img);
  }

  /** Bir DOM öğesinin üzerinden telefonu parmakla / fareyle döndürür. */
  bindDrag(el: HTMLElement) {
    let id = -1;
    let x = 0;
    let t = 0;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest('a,button,input,select,label')) return;
      id = e.pointerId;
      x = e.clientX;
      t = e.timeStamp;
      this.spin.drag = true;
      this.spin.vel = 0;
      if (e.pointerType === 'mouse') el.setPointerCapture(id);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const d = (e.clientX - x) * 0.011;
      const dt = Math.max(1, e.timeStamp - t) / 1000;
      this.spin.yaw += d;
      this.spin.vel = THREE.MathUtils.clamp(lerp(this.spin.vel, d / dt, 0.5), -14, 14);
      x = e.clientX;
      t = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      this.spin.drag = false;
      if (e.timeStamp - t > 90) this.spin.vel = 0;
    };
    // sürüklerken yandaki yazılar seçilmesin; düğme ve bağlantılar etkilenmez
    const hold = (e: MouseEvent) => {
      if (!(e.target as Element).closest('button, a, input, select, .glass')) e.preventDefault();
    };
    el.addEventListener('mousedown', hold);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('mousedown', hold);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }

  private listen() {
    const onResize = () => this.resize();
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(() => this.measure());
    ro.observe(document.body);
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      this.wake(700);
    };
    window.addEventListener('pointermove', move, { passive: true });
    const vis = () => {
      this.last = 0;
      this.frames = this.slow = 0;
    };
    document.addEventListener('visibilitychange', vis);
    this.cleanups.push(() => {
      window.removeEventListener('resize', onResize);
      ro.disconnect();
      window.removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', vis);
    });
  }

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    // adres çubuğu açılıp kapanınca boyut olayı gelir ama tuval değişmez: sahneyi baştan kurma
    if (this.live && w === this.w && h === this.h) {
      if (pageHeight() !== this.page) this.measure();
      return;
    }
    this.renderer.setSize(w, h, false);
    this.w = w;
    this.h = h;
    this.sharpen();
    if (this.live) this.chrome?.build();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.tall = w / h < 0.9;
    this.now = null;
    this.measure();
    this.wake(600);
    if (this.drawn) void this.zoom.prepare(this.renderer, this.tall);
  }

  private measure() {
    const vh = (this.page = pageHeight());
    measurePins();
    this.keys = KEYS.flatMap((k) => {
      const el = document.getElementById(k.id);
      if (!el) return [];
      const top = el.getBoundingClientRect().top + window.scrollY;
      const held = k.id !== 'giris' && !!el.querySelector(':scope > .pin');
      // off verilen ara kareler bölümün içerik aralığına, diğerleri telefonun varış ve kalkışına bağlıdır
      const a = held ? (k.off === undefined ? ARRIVE : LEAD) * vh : 0;
      const b = held ? (k.off === undefined ? LEAVE : LEAD) * vh : 0;
      const y = top + a + k.at * Math.max(0, el.offsetHeight - vh - a - b) + (k.off ?? 0) * vh;
      let pose = this.tall ? k.tall : k.wide;
      if (k.on) {
        // girişte telefon krom harflerin tam ortasında durur ve onlarla büyür
        const word = document.querySelector<HTMLElement>(k.on);
        const r = word && { top: word.offsetTop, height: word.offsetHeight, width: word.offsetWidth };
        if (r) pose = { ...pose, y: 0.5 - (r.top + r.height / 2) / vh, h: ((this.tall ? r.height * 0.94 : r.width * 0.9) / vh) };
      }
      const copy = this.tall && k.below ? el.querySelector<HTMLElement>('.copy') : null;
      if (copy) pose = { ...pose, y: 0.5 - (copy.offsetTop + copy.offsetHeight + 16) / vh };
      if (k.fit && (this.tall || !k.fit.tallOnly)) {
        const pin = el.querySelector('.pin')?.getBoundingClientRect().top ?? 0;
        const edge = (s: string | undefined, side: 'top' | 'bottom', or: number) => {
          const r = s ? el.querySelector(s)?.getBoundingClientRect() : null;
          return r ? r[side] - pin : or;
        };
        const a = edge(k.fit.top, 'bottom', 76);
        const b = edge(k.fit.bottom, 'top', vh);
        pose = { ...pose, h: Math.min(pose.h, (b - a) / vh / k.fit.slack), y: 0.5 - (a + b) / 2 / vh };
      }
      return [{ y, pose }];
    }).sort((a, b) => a.y - b.y);
  }

  private target(y: number): Pose | null {
    const k = this.keys;
    if (!k.length) return null;
    if (y <= k[0].y) return { ...k[0].pose };
    for (let i = 1; i < k.length; i++) {
      if (y > k[i].y) continue;
      const a = k[i - 1];
      const b = k[i];
      // ekranın bir ucundan öbürüne: ara konumlar yok, yoksa telefon sahnenin içinden geçer
      if (across(a.pose, b.pose)) return { ...(y - a.y < b.y - y ? a : b).pose };
      const t = smooth((y - a.y) / Math.max(1, b.y - a.y));
      const out = { ...a.pose };
      (Object.keys(out) as (keyof Pose)[]).forEach((p) => {
        out[p] = lerp(a.pose[p], b.pose[p], t);
      });
      return out;
    }
    return { ...k[k.length - 1].pose };
  }

  private async load() {
    try {
      const draco = new DRACOLoader();
      draco.setDecoderPath('/draco/');
      const gltf = await new GLTFLoader()
        .setDRACOLoader(draco)
        .loadAsync('/model/iphone18promax.glb', (e) => this.onStatus('loading', e.total ? (e.loaded / e.total) * 0.9 : 0.4));
      draco.dispose();
      if (this.disposed) return;
      const loader = new THREE.TextureLoader();
      const tex = async (url: string) => {
        const t = await loader.loadAsync(url);
        t.flipY = false;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      };
      const [dark, light, ...per] = await Promise.all([
        tex('/textures/flash-dark.webp'),
        tex('/textures/flash-light.webp'),
        ...COLORS.flatMap((c) => [tex(`/textures/back-${c.id}.webp`), tex(`/textures/band-${c.id}.webp`)]),
      ]);
      if (this.disposed) return;
      this.units = COLORS.map((c, i) => this.build(gltf.scene, c, per[i * 2], per[i * 2 + 1], c.light ? light : dark));
      this.buildInternals();
      this.units.forEach((u) => this.phones.add(u.root));
      this.measure();
      this.place(0);
      this.paintScreen(performance.now());
      this.units.forEach((u) => (u.root.visible = true));
      await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
      if (this.disposed) return;
      this.warm();
      this.drawn = true;
      this.readyAt = performance.now();
      this.onStatus('ready', 1);
      window.setTimeout(() => !this.disposed && void this.zoom.prepare(this.renderer, this.tall), 900);
    } catch (e) {
      console.warn('3D model yüklenemedi', e);
      if (!this.disposed) this.onStatus('failed', 1);
    }
  }

  /**
   * Yükleme çizgisi ekrandayken her parça bir kez çizilir. Yoksa diğer renklerin dokuları ve iç parçalar
   * ilk göründükleri anda, yani kaydırmanın ortasında GPU'ya yüklenip kareyi 30-50 ms tutuyordu.
   */
  private warm() {
    if (!this.buffer) return;
    const shown = new Map<THREE.Object3D, [boolean, boolean]>();
    this.phones.traverse((o) => {
      shown.set(o, [o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    this.renderer.setRenderTarget(this.buffer);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    shown.forEach(([visible, culled], o) => {
      o.visible = visible;
      o.frustumCulled = culled;
    });
    this.painted = '';
  }

  private build(src: THREE.Object3D, c: PhoneColor, back: THREE.Texture, band: THREE.Texture, flash: THREE.Texture): Unit {
    const model = src.clone(true);
    const made = new Map<string, THREE.Material>();
    const material = (m: THREE.Material) => {
      const hit = made.get(m.name);
      if (hit) return hit;
      let out = m.clone() as THREE.MeshPhysicalMaterial;
      const rgb = (v: [number, number, number]) => out.color.setRGB(...v);
      switch (m.name) {
        case 'aluminum': rgb(c.aluminum.c); out.metalness = c.aluminum.m; break;
        case 'glassBack': out.map = back; out.metalness = c.glassMetal; out.roughness = 0.42; break;
        case 'glassCoat': out.map = back; out.depthWrite = false; break;
        case 'logo': rgb(c.logo.c); out.metalness = c.logo.m; out.roughness = c.logo.r; break;
        case 'screw': rgb(c.screw); break;
        case 'grill': out.map = null; rgb(c.port); break;
        case 'port': rgb(c.port); break;
        case 'brushed': rgb(c.brushed); break;
        case 'portRim': rgb(c.portRim); break;
        case 'ccGlass': rgb(c.ccGlass); break;
        case 'ccRim': rgb(c.ccRim); break;
        case 'ccBase': rgb(c.ccBase); break;
        case 'flashRing': rgb(c.flashRing); break;
        case 'flashRim': rgb(c.flashRim); break;
        case 'flashLens': out.map = flash; break;
        case 'band': out.map = band; out.metalness = c.bandMetal; break;
        case 'screen':
          out.dispose();
          out = new THREE.MeshPhysicalMaterial({
            name: 'screen', color: 0x000000, emissive: 0xffffff, emissiveMap: this.screenTex,
            roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.08, envMapIntensity: 0.05,
          });
          out.onBeforeCompile = decodeScreen;
          break;
      }
      // Apple dosyasındaki pürüz haritası yakında lekeli duruyor; gerçek gövde gibi pürüzsüz mat metal
      if (['aluminum', 'ccBase', 'ccGlass', 'glassCoat', 'flashGlass'].includes(m.name)) out.normalMap = null;
      if (['aluminum', 'ccBase', 'ccGlass'].includes(m.name)) {
        out.roughnessMap = out.metalnessMap = null;
        out.roughness = 0.44;
      }
      // scene.environment malzeme başına yoğunluğu yok sayar; harita bu yüzden doğrudan bağlanıyor
      out.envMap = this.env;
      if (m.name !== 'screen') out.envMapIntensity = c.id === 'silver' ? 0.72 : c.light ? 0.8 : 1.15;
      if (['glassBack', 'glassCoat', 'logo'].includes(m.name)) out.side = THREE.DoubleSide;
      if (['bezel', 'island', 'fcGlass'].includes(m.name)) {
        out.clearcoat = 0.1;
        out.envMapIntensity = 0.06;
      }
      if (this.touch) {
        // telefonda ikinci vernik katmanı hesaplanmaz; ekranda ayırt edilmez
        if (out.clearcoat) out.clearcoat = 0;
        if (m.name === 'glassCoat') this.coats.push(out);
      }
      made.set(m.name, out);
      return out;
    };
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(material) : material(mesh.material);
      mesh.frustumCulled = false;
      if ((mesh.material as THREE.Material).name === 'screen') mesh.geometry = screenGeometry(mesh.geometry);
    });

    // önce yalnızca derinlik: üst üste binen parçaların görünmeyen pikselleri boyanmaz
    const solid: THREE.Mesh[] = [];
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !Array.isArray(mesh.material) && !mesh.material.transparent) solid.push(mesh);
    });
    for (const mesh of solid) {
      const pre = new THREE.Mesh(mesh.geometry, (mesh.material as THREE.Material).side === THREE.DoubleSide ? DEPTH_BOTH : DEPTH);
      pre.renderOrder = -10;
      pre.frustumCulled = false;
      mesh.add(pre);
      this.shells.push(pre);
    }

    const get = (n: string) => model.getObjectByName(n);
    const lens = get('lensMain')?.position ?? new THREE.Vector3(0.1508, 0.2938, -0.04);
    const blades: Blade[] = [];
    for (let i = 0; i < 6; i++) {
      const node = get(`blade${i}`);
      if (!node) continue;
      const a = ((-141.3 - 60 * i) * Math.PI) / 180;
      const r = 0.551 / 16.34;
      blades.push({
        node,
        origin: node.position.clone(),
        pivot: new THREE.Vector3(Math.cos(a) * r + lens.x, Math.sin(a) * r + lens.y, 0),
      });
    }
    const shifts: [string[], number][] = [
      [['display', 'island'], 0.74],
      [['back', 'logo'], -0.24],
      [['lensMain', 'lensMid', 'lensTop', 'blade0', 'blade1', 'blade2', 'blade3', 'blade4', 'blade5'], -0.4],
      [['flash', 'lidar', 'mic'], -0.34],
    ];
    const layers = shifts.flatMap(([names, shift]) =>
      names.flatMap((n) => {
        const node = get(n);
        return node ? [{ node, z: node.position.z, shift }] : [];
      })
    );
    const root = new THREE.Group();
    root.add(model);
    return { color: c, root, model, blades, layers };
  }

  /** Patlatılmış görünümdeki iç parçalar: buhar haznesi, pil ve A20 Pro kartı. */
  private buildInternals() {
    const g = this.internals;
    const slab = (w: number, h: number, r: number, d: number, bevel = 0.0012) => {
      const s = new THREE.Shape();
      const x = -w / 2;
      const y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
      s.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
      s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
      return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });
    };
    const label = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const x = cv.getContext('2d')!;
      draw(x);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    const metal = (color: string, roughness: number, metalness = 1) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: this.env, envMapIntensity: 1.1 });
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const plate = (w: number, h: number, map: THREE.Texture, x: number, y: number, z: number, parent: THREE.Object3D) =>
      put(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }), x, y, z, parent);

    // buhar haznesi
    const vapor = new THREE.Group();
    vapor.name = 'vapor';
    const steel = metal('#c9b29b', 0.34);
    put(slab(0.4, 0.3, 0.03, 0.004), steel, 0, 0.21, 0, vapor);
    put(slab(0.2, 0.42, 0.024, 0.004), steel, -0.1, -0.1, 0, vapor);
    const dot = new THREE.CylinderGeometry(0.0034, 0.0042, 0.0022, 14).rotateX(Math.PI / 2);
    const spots: [number, number][] = [];
    for (let i = -8; i <= 8; i++)
      for (let j = -13; j <= 15; j++) {
        const x = i * 0.0215;
        const y = j * 0.0215;
        if (y > 0.085 || (x < -0.022 && x > -0.182)) spots.push([x, y]);
      }
    const dots = new THREE.InstancedMesh(dot, metal('#a88e74', 0.42), spots.length);
    const mx = new THREE.Matrix4();
    spots.forEach(([x, y], i) => dots.setMatrixAt(i, mx.makeTranslation(x, y, 0.0068)));
    dots.frustumCulled = false;
    vapor.add(dots);

    // kart ve pil
    const core = new THREE.Group();
    core.name = 'core';
    put(slab(0.27, 0.62, 0.022, 0.018), metal('#34363c', 0.5, 0.6), -0.075, -0.13, 0, core);
    plate(0.22, 0.44, label(440, 880, (x) => {
      x.fillStyle = 'rgba(255,255,255,.92)';
      x.font = '600 60px "Inter Variable", system-ui';
      x.fillText('Li‑ion', 24, 96);
      x.font = '500 34px "Inter Variable", system-ui';
      x.fillStyle = 'rgba(255,255,255,.6)';
      x.fillText('43 saate kadar video', 24, 150);
      x.fillText('%100 geri dönüştürülmüş kobalt', 24, 820);
    }), -0.075, -0.13, 0.0206, core);
    put(slab(0.12, 0.62, 0.014, 0.004), metal('#1b2029', 0.5, 0.55), 0.145, -0.13, 0.004, core);
    put(slab(0.4, 0.24, 0.02, 0.004), metal('#1b2029', 0.5, 0.55), 0, 0.325, 0.004, core);
    put(slab(0.13, 0.13, 0.008, 0.009), metal('#0c0d10', 0.24, 0.85), 0.09, 0.325, 0.009, core);
    plate(0.13, 0.13, label(512, 512, (x) => {
      const gr = x.createLinearGradient(0, 0, 512, 512);
      gr.addColorStop(0, '#ffd6a8');
      gr.addColorStop(0.5, '#ff8fb0');
      gr.addColorStop(1, '#8f9bff');
      x.fillStyle = gr;
      x.textAlign = 'center';
      x.font = '700 150px "Inter Variable", system-ui';
      x.fillText('A20', 256, 268);
      x.font = '600 84px "Inter Variable", system-ui';
      x.fillText('Pro', 256, 362);
    }), 0.09, 0.325, 0.0198, core);
    put(slab(0.075, 0.13, 0.006, 0.007), metal('#1c1e23', 0.4, 0.7), -0.03, 0.325, 0.009, core);
    const cap = new THREE.BoxGeometry(0.009, 0.005, 0.005);
    const caps = new THREE.InstancedMesh(cap, metal('#c8b68e', 0.35), 46);
    for (let i = 0; i < 46; i++) {
      const top = i < 24;
      const x = top ? -0.17 + (i % 4) * 0.022 : 0.105 + (i % 4) * 0.025;
      const y = top ? 0.245 + Math.floor(i / 4) * 0.029 : 0.12 - Math.floor((i - 24) / 4) * 0.095;
      caps.setMatrixAt(i, mx.makeTranslation(x, y, 0.012));
    }
    caps.frustumCulled = false;
    core.add(caps);
    g.add(vapor, core);
    g.visible = false;
  }

  private applyScreenColor() {
    const c = colorById(this.active);
    this.screen.setColor(c.id, c.light, ACCENT[c.id]);
  }

  private changeColor(id: ColorId) {
    this.wake(1600);
    const p = this.now;
    if (!p || p.lineup > 0.35 || p.h > 2 || p.explode > 0.2 || this.reduced()) {
      this.swap = null;
      this.active = id;
      this.applyScreenColor();
    } else {
      this.swap = { from: this.active, to: id, t: 0 };
    }
  }

  private stamp = 0;
  /** Sahnede görünen her şeyin durumu. */
  private signature(zoomed: boolean) {
    const p = this.now;
    const n = (v: number) => Math.round(v * 2000);
    const phone = p && this.phones.visible ? [...Object.values(p).map(n), n(this.pointer.sx), n(this.pointer.sy), n(this.spin.yaw), n(this.apertureNow * 4), this.swap ? this.swap.t : '', this.active, this.intro].join() : '';
    const sway = this.phones.visible && p && p.sway > 0.01 ? performance.now() : '';
    return [phone, sway, this.stamp, this.chrome?.mesh.visible ? performance.now() : '', zoomed ? this.zoom.key() : ''].join('|');
  }

  /** Kısa süre tam hızda çizer; sonra sahne sakinse saniyede 30 kareye iner. */
  private wake(ms: number) {
    this.busyUntil = Math.max(this.busyUntil, performance.now() + ms);
  }

  /** Çözünürlük: ekranın kendi yoğunluğu, çok büyük ekranlarda piksel bütçesiyle. 1'in altına inmez. */
  private sharpen() {
    const touch = this.touch;
    const own = Math.min(window.devicePixelRatio || 1, 2);
    const budget = Math.sqrt((touch ? 1.1e6 : 4e6) / (this.w * this.h));
    this.dpr = Math.max(Math.min(touch ? 1.3 : 1, own), Math.min(own, budget) * this.quality);
    this.renderer.setPixelRatio(this.dpr);
    const { width, height } = this.canvas;
    if (this.buffer?.width === width && this.buffer.height === height) return;
    this.buffer?.dispose();
    const rt = new THREE.WebGLRenderTarget(width, height, { samples: touch ? 2 : 4, colorSpace: THREE.SRGBColorSpace });
    rt.texture.internalFormat = 'RGBA8';
    // three, ton eşlemesini ve sRGB çıkışını yalnızca ekrana ya da bu işareti taşıyan hedefe uygular
    (rt as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    this.buffer = rt;
  }

  /** Her ekran karesinde, sayfa kaydırıldıktan hemen sonra World tarafından çağrılır. */
  frame(t: number) {
    if (!this.live || !this.buffer || document.hidden) return;
    const now = performance.now();
    if (window.scrollY !== this.scrollAt) {
      this.scrollAt = window.scrollY;
      this.wake(450);
    }
    const s = this.spin;
    const calm0 = this.reduced();
    const busy = now < this.busyUntil || scrub.held || !!this.glass?.moving || !!this.swap || s.drag || Math.abs(s.vel) > 0.05 || (!calm0 && !this.touch && (this.now?.sway ?? 0) > 0.05 && window.scrollY < this.h) || this.intro < 1;
    // telefon sahnede değilken ve sayfa dururken zeminde yalnızca ağır bir ışık gezer. Kaydırırken her kare
    // çizilir: yoksa üst camdaki kırılma ve ışık, akan sayfanın gerisinde kesik kesik kalır
    const still = !!this.now && Math.abs(this.now.y) > 1.3 && !this.zoom.near && !this.glass?.moving && !scrub.held;
    if (!busy && t - this.last < (still && this.touch ? 62 : 31)) return;
    if (this.retune && !busy) {
      this.retune = false;
      this.sharpen();
    }
    const gap = t - this.last;
    const dt = this.last ? Math.min(0.05, gap / 1000) : 0.016;
    if (busy && !still && this.wasBusy) this.adapt(gap, now);
    this.wasBusy = busy && !still;
    this.last = t;

    const gl = this.renderer;
    const { w, h } = this;
    const calm = this.reduced();
    const zoom = this.zoom.place(h);
    const posed = this.drawn && this.place(dt);
    const at = this.now;
    this.backdrop.update(dt, w, h, [(0.5 + (at?.x ?? 0)) * w, (0.5 - (at ? at.y - at.ay * at.h : 0)) * this.page], calm);
    this.chrome?.update(dt, w, h, calm, this.pointer.sx, this.word ? fadeOf(this.word) : 1);
    this.phones.visible = posed;
    if (posed && this.facing()) this.paintScreen(now);
    // değişmeyen sahne yeniden çizilmez; saklanan kare kullanılır
    const key = posed || zoom !== 'none' || this.chrome?.mesh.visible ? this.signature(zoom !== 'none') : '-';
    const look = `${key}|${this.backdrop.key}|${this.buffer.width}`;
    const same = look === this.painted;
    if (!same) {
      this.painted = look;
      gl.setRenderTarget(this.buffer);
      gl.clear();
      gl.render(this.scene, this.camera);
      if (zoom !== 'none') this.zoom.render(gl, w, h, calm);
    }
    const over = `${window.scrollY}|${w}|${h}`;
    if (same && over === this.overlay && !this.glass?.moving && !scrub.held && now > this.busyUntil) return;
    this.overlay = over;
    gl.setRenderTarget(null);
    this.glass?.render(this.buffer.texture, dt, w, h);
    if (!this.glass) this.blit(this.buffer.texture);
  }

  private plain: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  /** Saydamlık azaltılmışsa cam katmanı yoktur; kare doğrudan basılır. */
  private blit(map: THREE.Texture) {
    this.plain ??= new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false,
      uniforms: { map: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vUv); }',
    }));
    this.plain.frustumCulled = false;
    this.plain.material.uniforms.map.value = map;
    this.renderer.render(this.plain, this.camera);
  }

  private sum = 0;
  /** Yeni çözünürlük sayfa durunca uygulanır: tuvali kaydırırken yeniden ayırmak 70-100 ms'lik bir takılma yapıyordu. */
  private retune = false;
  /** Son düşürmeden önceki ortalama kare süresi; düşürmek işe yaramadıysa karar geri alınır. */
  private before = 0;
  private fixed = false;
  /**
   * Cihaz sürekli yetişemiyorsa çözünürlüğü hafifçe düşürür. Pil tasarrufunda tarayıcı kareyi 30'a
   * sabitler; orada düşürmek hızlandırmaz, yalnızca görüntüyü bozar. Bu yüzden sonuç ölçülür.
   */
  private adapt(ms: number, now: number) {
    if (this.fixed || this.retune || now - this.readyAt < 2500 || ms > 250) return;
    this.frames++;
    this.sum += ms;
    if (ms > 25) this.slow++;
    if (this.frames < 80) return;
    const mean = this.sum / this.frames;
    const slow = this.slow > 48;
    this.frames = this.slow = this.sum = 0;
    if (this.before && mean > this.before * 0.9) {
      this.quality = Math.min(1, this.quality > 0.8 ? 1 : 0.82);
      this.fixed = true;
      this.retune = true;
      return;
    }
    this.before = 0;
    if (!slow) return;
    if (this.quality <= 0.7) {
      this.fixed = true;
      return;
    }
    this.before = mean;
    this.quality = this.quality > 0.9 ? 0.82 : 0.68;
    this.retune = true;
  }

  private paintScreen(now: number) {
    if (!this.screen.update(now)) return;
    const old = this.screenTex.image;
    this.screenTex.image = this.screen.grab();
    this.screenTex.needsUpdate = true;
    if (old instanceof ImageBitmap) old.close();
    this.stamp++;
  }

  private toCam = new THREE.Vector3();
  private front = new THREE.Vector3();
  /** Ekran kameraya bakıyor mu; arkası dönükken ekranı çizip GPU'ya yüklemeye gerek yok. */
  private facing() {
    const root = this.units.find((u) => u.color.id === this.active)?.root;
    if (!root) return false;
    this.toCam.copy(this.camera.position).sub(root.position).normalize();
    return this.front.set(0, 0, 1).applyEuler(root.rotation).dot(this.toCam) > -0.15;
  }

  private place(dt: number): boolean {
    const goal = this.target(window.scrollY);
    if (!goal || !this.units.length) return false;
    const calm = this.reduced();
    const k = calm || !this.now || !dt ? 1 : 1 - Math.exp(-9 * dt);
    // ekran dışından ekran dışına: aradan geçmeden yer değiştir
    if (!this.now || Math.abs(goal.y - this.now.y) > 2.3 || across(this.now, goal)) this.now = goal;
    else for (const p of Object.keys(goal) as (keyof Pose)[]) this.now[p] = lerp(this.now[p], goal[p], k);
    const p = this.now;

    if (Math.abs(p.y) > 1.3) return false;
    this.intro = calm ? 1 : Math.min(1, this.intro + dt / 1.5);
    const rise = (1 - this.intro) ** 4;

    // imleç ve sürükleme
    const ptr = this.pointer;
    const close = p.h > 1.6 && p.explode < 0.05;
    if (this.shells[0]?.visible !== close) {
      this.shells.forEach((m) => (m.visible = close));
      this.coats.forEach((m) => (m.visible = !close));
    }
    ptr.sx = lerp(ptr.sx, ptr.x, 1 - Math.exp(-5 * dt));
    ptr.sy = lerp(ptr.sy, ptr.y, 1 - Math.exp(-5 * dt));
    const s = this.spin;
    if (!s.drag) {
      s.yaw += s.vel * dt;
      s.vel *= Math.exp(-2.6 * dt);
      if (Math.abs(s.vel) < 0.5) s.yaw = lerp(s.yaw, Math.round(s.yaw / TAU) * TAU, 1 - Math.exp(-3 * dt));
    }

    let extra = 0;
    if (this.swap) {
      this.swap.t += dt / 0.95;
      extra = TAU * smooth(this.swap.t);
      if (this.swap.t >= 0.5 && this.active !== this.swap.to) {
        this.active = this.swap.to;
        this.applyScreenColor();
      }
      if (this.swap.t >= 1) {
        extra = 0;
        this.swap = null;
      }
    }

    this.apertureNow = lerp(this.apertureNow, this.aperture, calm ? 1 : 1 - Math.exp(-10 * dt));
    const theta = (bladeAngle(this.apertureNow) * Math.PI) / 180;
    const time = performance.now() / 1000;
    const sway = calm ? 0 : Math.sin(time * 0.55) * 0.1 * p.sway;
    const bob = calm || this.touch ? 0 : Math.sin(time * 0.9) * 0.006 * p.tilt;
    const viewW = VIEW_H * this.camera.aspect;
    // sayfa oranlarını tuvale çevir: birim yükseklik ve sayfa ortasının tuvaldeki yeri
    const unit = VIEW_H * (this.page / this.h);
    const lift = (VIEW_H - unit) / 2;
    // dar ekranda telefonlar iskambil gibi üst üste biner, seçili olan öne çıkar
    const size = p.h * unit;
    const gap = Math.min(0.58, (viewW * 0.9 - 0.52 * size) / (3 * size));
    const front = this.units.findIndex((u) => u.color.id === this.active);

    // sıralama yalnızca telefonlar uzaktayken açılır; yakın çekime diğerleri karışmaz
    const row = smooth((p.lineup - 0.3) / 0.7);
    this.units.forEach((u, i) => {
      const on = u.color.id === this.active;
      const show = on || row > 0.01;
      u.root.visible = show;
      if (!show) return;
      const pop = on ? 0.09 * row : 0;
      const h = p.h * unit * (1 + pop) * (on ? 1 : 0.7 + 0.3 * row);
      const rx = p.rx + (this.tall ? 0 : sway) + (calm ? 0 : ptr.sy * 0.07 * p.tilt);
      const ry = p.ry + (this.tall ? sway : 0) + (calm ? 0 : ptr.sx * 0.12 * p.tilt) + s.yaw * (1 - row) + extra - rise * 1.6;
      u.root.rotation.set(rx, ry, p.rz);
      u.root.scale.setScalar(h);
      const slot = (i - (this.units.length - 1) / 2) * gap * p.h * unit * row;
      const a = new THREE.Vector3(p.ax * h, p.ay * h, 0).applyEuler(u.root.rotation);
      u.root.position.set(
        p.x * viewW + slot - a.x,
        (p.y + bob + pop * 0.12 - rise * 1.1) * unit + lift - a.y,
        -a.z + (on ? 0.22 * row : -0.25 * (1 - row) - Math.abs(i - front) * 0.11 * size * row)
      );
      if (!on) return;
      for (const l of u.layers) l.node.position.z = l.z + l.shift * p.explode;
      for (const b of u.blades) {
        const c = Math.cos(theta);
        const sn = Math.sin(theta);
        const dx = b.origin.x - b.pivot.x;
        const dy = b.origin.y - b.pivot.y;
        b.node.rotation.z = theta;
        b.node.position.x = b.pivot.x + dx * c - dy * sn;
        b.node.position.y = b.pivot.y + dx * sn + dy * c;
      }
      if (this.internals.parent !== u.model) u.model.add(this.internals);
      this.internals.visible = p.explode > 0.03;
      const [vapor, core] = this.internals.children;
      vapor.position.z = 0.42 * p.explode;
      core.position.z = 0.15 * p.explode;
    });
    return true;
  }
}
