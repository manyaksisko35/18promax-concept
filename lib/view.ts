import * as THREE from 'three';
import { fadeOf } from './fade';

/** Zoom bölümü: her büyütme adımı hazır bir görsel; aradaki yakınlaşma GPU'da yapılır (kaynak: art/zoom-manzara.svg). */
const LEVELS = [0.5, 1, 2, 4, 8];
const W = 1600;
const H = 900;
export const zoomState = { z: 0.5, ready: false };

type Plane = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

export class ZoomView {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
  private planes: Plane[] = [];
  private wink: Plane | null = null;
  private box = document.querySelector<HTMLElement>('.zoom-scene');
  private set = '';
  private dead = false;
  near = false;
  /** Manzaranın çizildiği ara doku: ekranla aynı piksellerde, böylece keskinlik kaybolmaz. */
  private shot: THREE.WebGLRenderTarget | null = null;
  /** Manzarayı yuvarlak köşeli bir kare olarak sahnenin üstüne basar; solarken arkası görünür. */
  private frame = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: null }, at: { value: new THREE.Vector4() }, box: { value: new THREE.Vector4() }, res: { value: new THREE.Vector2() }, rad: { value: 28 }, fade: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform sampler2D map; uniform vec4 at, box; uniform vec2 res; uniform float rad, fade; varying vec2 vUv;
      void main(){ vec2 p = vec2(vUv.x, 1.0 - vUv.y) * res - box.xy; vec2 q = abs(p) - box.zw + rad; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
      gl_FragColor = vec4(texture2D(map, (gl_FragCoord.xy - at.xy) / at.zw).rgb, (1.0 - smoothstep(-0.6, 0.6, d)) * fade); }`,
  }));

  constructor() {
    this.frame.frustumCulled = false;
  }

  /** Görseller iş parçacığında çözülür; sayfa takılmaz. */
  async prepare(gl: THREE.WebGLRenderer, tall: boolean) {
    const set = tall ? 'd' : 'g';
    if (!this.box || set === this.set) return;
    this.set = set;
    const loader = new THREE.ImageBitmapLoader();
    const made: Plane[] = [];
    try {
      const maps = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => loader.loadAsync(`/zoom/${set}${i}.webp`)));
      for (const [i, img] of maps.entries()) {
        if (this.dead || set !== this.set) throw new Error('eski');
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.flipY = false;
        t.needsUpdate = true;
        gl.initTexture(t);
        const z = i === 5 ? 8 : LEVELS[i];
        const h = H / z;
        const w = tall ? h * 0.95 : W / z;
        const m: Plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
        m.position.set(0, -h * 0.44 + h / 2, 0);
        m.renderOrder = i;
        made.push(m);
        // her doku ayrı karede yüklenir
        await new Promise((r) => requestAnimationFrame(r));
      }
    } catch {
      made.forEach(drop);
      return;
    }
    this.clear();
    this.wink = made.pop()!;
    this.planes = made;
    this.scene.add(...made, this.wink);
    zoomState.ready = true;
    document.documentElement.classList.add('gl-zoom');
  }

  place(h: number): 'none' | 'part' {
    if (!this.box) return 'none';
    const r = this.box.getBoundingClientRect();
    this.near = r.top < h && r.bottom > 0 && fadeOf(this.box) > 0.01;
    return this.near && zoomState.ready ? 'part' : 'none';
  }

  render(gl: THREE.WebGLRenderer, w: number, h: number, calm: boolean) {
    const r = this.box!.getBoundingClientRect();
    const z = zoomState.z;
    const vh = H / z;
    const s = Math.max(r.width / (W / z), r.height / vh);
    const cy = vh * 0.06;
    // kutunun ekrandaki pikselleri (y yukarıdan)
    const rt = gl.getRenderTarget()!;
    const k = rt.width / w;
    const x0 = Math.max(0, Math.floor(r.left * k));
    const x1 = Math.min(rt.width, Math.ceil(r.right * k));
    const y0 = Math.max(0, Math.floor(r.top * k));
    const y1 = Math.min(rt.height, Math.ceil(r.bottom * k));
    if (x1 <= x0 || y1 <= y0) return;
    const across = (x: number) => (x / k - r.left - r.width / 2) / s;
    const down = (y: number) => cy + (y / k - r.top - r.height / 2) / s;
    this.cam.left = across(x0);
    this.cam.right = across(x1);
    this.cam.top = down(y0);
    this.cam.bottom = down(y1);
    this.cam.updateProjectionMatrix();
    // yalnızca iki komşu adım gerekli
    const at = Math.log2(z / 0.5);
    this.planes.forEach((m, i) => (m.visible = i === Math.floor(at + 0.001) || i === Math.ceil(at - 0.001)));
    this.wink!.visible = this.winking(calm);
    const shot = this.shotFor(x1 - x0, y1 - y0);
    gl.setRenderTarget(shot);
    gl.clear();
    gl.render(this.scene, this.cam);
    const u = this.frame.material.uniforms;
    u.map.value = shot.texture;
    u.at.value.set(x0, rt.height - y1, x1 - x0, y1 - y0);
    u.box.value.set(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2);
    u.res.value.set(w, h);
    u.rad.value = Math.min(36, r.width * 0.06);
    u.fade.value = fadeOf(this.box!);
    rt.scissor.set(x0, rt.height - y1, x1 - x0, y1 - y0);
    rt.scissorTest = true;
    gl.setRenderTarget(rt);
    gl.render(this.frame, this.cam);
    rt.scissorTest = false;
    gl.setRenderTarget(rt);
  }

  private shotFor(w: number, h: number) {
    if (this.shot?.width === w && this.shot.height === h) return this.shot;
    this.shot?.dispose();
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace });
    rt.texture.internalFormat = 'RGBA8';
    // sahne tamponundaki gibi: renkler sRGB olarak yazılır (bkz. Stage.sharpen)
    (rt as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    this.shot = rt;
    return rt;
  }

  private winking(calm: boolean) {
    return !calm && zoomState.z > 3 && performance.now() % 4700 < 130;
  }

  /** Görüntüyü belirleyen her şey: büyütme, göz kırpma, karenin yeri ve solması. */
  key() {
    const r = this.box!.getBoundingClientRect();
    return `${zoomState.z.toFixed(4)},${Math.round(r.top * 2)},${this.winking(false)},${this.set},${fadeOf(this.box!)}`;
  }

  private clear() {
    [...this.planes, ...(this.wink ? [this.wink] : [])].forEach(drop);
    this.planes = [];
    this.wink = null;
  }

  dispose() {
    this.dead = true;
    this.clear();
    this.shot?.dispose();
    this.frame.geometry.dispose();
    this.frame.material.dispose();
    zoomState.ready = false;
    document.documentElement.classList.remove('gl-zoom');
  }
}
function drop(m: Plane) {
  m.removeFromParent();
  const map = m.material.map;
  (map?.image as ImageBitmap | undefined)?.close?.();
  map?.dispose();
  m.material.dispose();
  m.geometry.dispose();
}
