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
  /** Manzarayı yuvarlak köşeli bir fotoğraf karesine çevirir. */
  private frame = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { box: { value: new THREE.Vector4() }, res: { value: new THREE.Vector2() }, rad: { value: 28 }, dark: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform vec4 box; uniform vec2 res; uniform float rad, dark; varying vec2 vUv;
      void main(){ vec2 p = vec2(vUv.x, 1.0 - vUv.y) * res - box.xy; vec2 q = abs(p) - box.zw + rad; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
      gl_FragColor = vec4(0.0, 0.0, 0.0, max(dark, smoothstep(-0.6, 0.6, d))); }`,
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
    this.cam.left = -(r.left + r.width / 2) / s;
    this.cam.right = this.cam.left + w / s;
    this.cam.top = cy - (r.top + r.height / 2) / s;
    this.cam.bottom = this.cam.top + h / s;
    this.cam.updateProjectionMatrix();
    // yalnızca iki komşu adım gerekli
    const at = Math.log2(z / 0.5);
    this.planes.forEach((m, i) => (m.visible = i === Math.floor(at + 0.001) || i === Math.ceil(at - 0.001)));
    this.wink!.visible = this.winking(calm);
    const top = Math.max(0, r.top) / h;
    const low = Math.min(h, r.bottom) / h;
    const rt = gl.getRenderTarget()!;
    rt.scissor.set(Math.round((r.left / w) * rt.width), Math.floor((1 - low) * rt.height), Math.round((r.width / w) * rt.width), Math.ceil((low - top) * rt.height));
    rt.scissorTest = true;
    gl.setRenderTarget(rt);
    gl.render(this.scene, this.cam);
    const u = this.frame.material.uniforms;
    u.box.value.set(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2);
    u.res.value.set(w, h);
    u.rad.value = Math.min(36, r.width * 0.06);
    u.dark.value = 1 - fadeOf(this.box!);
    gl.render(this.frame, this.cam);
    rt.scissorTest = false;
    gl.setRenderTarget(rt);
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
