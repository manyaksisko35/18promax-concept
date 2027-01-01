import * as THREE from 'three';

/**
 * Zoom bölümü. Vektör manzarayı her karede yeniden çizmek tarayıcıyı yoruyordu; bunun yerine
 * her büyütme adımı ekran çözünürlüğünde bir kez dokuya alınır, yakınlaşma GPU'da yapılır.
 */
const LEVELS = [0.5, 1, 2, 4, 8];
const W = 1600;
const H = 900;
export const zoomBox = (z: number) => [-W / z / 2, (-H / z) * 0.44, W / z, H / z] as const;

/** Zoom bileşeni buraya yazar; dokular hazır değilken SVG'nin kendisi görünür. */
export const zoomState = { z: 0.5, ready: false };

type Plane = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

export class ZoomView {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
  private planes: Plane[] = [];
  private wink: Plane | null = null;
  /** Manzarayı yuvarlak köşeli bir fotoğraf karesine çevirir. */
  private frame = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { box: { value: new THREE.Vector4() }, res: { value: new THREE.Vector2() }, rad: { value: 28 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float; uniform vec4 box; uniform vec2 res; uniform float rad; varying vec2 vUv;
      void main(){ vec2 p = vec2(vUv.x, 1.0 - vUv.y) * res - box.xy; vec2 q = abs(p) - box.zw + rad; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
      gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(-0.6, 0.6, d)); }`,
  }));
  private svg = document.querySelector<SVGSVGElement>('.zoom-scene');
  private job = 0;
  /** Kare son çizimde ekrandaydı. */
  near = false;
  private aspect = 0;
  private width = 0;

  private async raster(gl: THREE.WebGLRenderer, z: number, vw: number, vh: number, blink: boolean) {
    const [x, y, w, h] = zoomBox(z);
    const s = Math.max(vw / w, vh / h);
    // görünen alan ve küçük bir pay; ekranın oranına göre kesilir
    const rw = Math.min(w, (vw / s) * 1.06);
    const rh = Math.min(h, (vh / s) * 1.12);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const k = Math.min(Math.min(window.devicePixelRatio || 1, 2) * s, 2600 / rw, 2600 / rh);
    const copy = this.svg!.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('viewBox', `${cx - rw / 2} ${cy - rh / 2} ${rw} ${rh}`);
    copy.setAttribute('width', String(Math.round(rw * k)));
    copy.setAttribute('height', String(Math.round(rh * k)));
    copy.removeAttribute('class');
    if (blink) copy.querySelector('.cat-eyes')?.setAttribute('transform', 'translate(0 5.7) scale(1 0.08)');
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      t.anisotropy = 4;
      t.needsUpdate = true;
      gl.initTexture(t);
      const m: Plane = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(cx, cy, 0);
      return m;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Boşta kalınan anlarda sırayla hazırlar; ekran oranı değişince yeniler. */
  async prepare(gl: THREE.WebGLRenderer) {
    const vw = this.svg?.clientWidth ?? 0;
    const vh = this.svg?.clientHeight ?? 0;
    if (!this.svg || !vw || !vh || (Math.abs(vw / vh - this.aspect) < 0.06 && Math.abs(vw - this.width) < 80)) return;
    this.aspect = vw / vh;
    this.width = vw;
    const job = ++this.job;
    const made: Plane[] = [];
    const rest = () => new Promise<void>((r) => ('requestIdleCallback' in window ? window.requestIdleCallback(() => r(), { timeout: 500 }) : setTimeout(r, 90)));
    try {
      for (const [i, z] of [...LEVELS, 8].entries()) {
        await rest();
        if (job !== this.job) throw new Error('eski');
        const m = await this.raster(gl, z, vw, vh, i === LEVELS.length);
        m.renderOrder = i;
        made.push(m);
      }
      if (job !== this.job) throw new Error('eski');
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

  /** Kare ekranda mı? */
  place(h: number): 'none' | 'part' {
    const r = this.svg?.getBoundingClientRect();
    this.near = !!r && r.top < h && r.bottom > 0;
    return this.near && zoomState.ready ? 'part' : 'none';
  }

  render(gl: THREE.WebGLRenderer, w: number, h: number, calm: boolean) {
    const r = this.svg!.getBoundingClientRect();
    const [x, y, vw, vh] = zoomBox(zoomState.z);
    const s = Math.max(r.width / vw, r.height / vh);
    this.cam.left = x + vw / 2 - (r.left + r.width / 2) / s;
    this.cam.right = this.cam.left + w / s;
    this.cam.top = y + vh / 2 - (r.top + r.height / 2) / s;
    this.cam.bottom = this.cam.top + h / s;
    this.cam.updateProjectionMatrix();
    // yalnızca iki komşu adım gerekli
    const at = Math.log2(zoomState.z / 0.5);
    this.planes.forEach((m, i) => (m.visible = i === Math.floor(at + 0.001) || i === Math.ceil(at - 0.001)));
    this.wink!.visible = !calm && zoomState.z > 3 && performance.now() % 4700 < 130;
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
    this.frame.frustumCulled = false;
    gl.render(this.frame, this.cam);
    rt.scissorTest = false;
    gl.setRenderTarget(rt);
  }

  /** Görüntüyü belirleyen her şey: büyütme, göz kırpma ve karenin yeri. */
  key() {
    const r = this.svg!.getBoundingClientRect();
    return `${zoomState.z.toFixed(4)},${Math.round(r.top * 2)},${zoomState.z > 3 && performance.now() % 4700 < 130},${this.job}`;
  }

  private clear() {
    [...this.planes, ...(this.wink ? [this.wink] : [])].forEach(drop);
    this.planes = [];
    this.wink = null;
  }

  dispose() {
    this.job++;
    this.clear();
    zoomState.ready = false;
    document.documentElement.classList.remove('gl-zoom');
  }
}
function drop(m: Plane) {
  m.removeFromParent();
  m.material.map?.dispose();
  m.material.dispose();
  m.geometry.dispose();
}
