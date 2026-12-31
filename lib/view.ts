import * as THREE from 'three';

/** Zoom bölümündeki vektör manzaranın dokuları: üstündeki cam da kuleyi ve kediyi kırabilsin. */
const LEVELS = [0.5, 1, 2, 4, 8];
const W = 1600;
const H = 900;

export class ZoomView {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
  private planes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private busy = false;
  private dead = false;
  private back = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ color: '#2c2160', toneMapped: false, depthTest: false, side: THREE.DoubleSide }));

  constructor() {
    this.scene.add(this.back);
  }

  private async paint(svg: SVGSVGElement) {
    if (this.busy) return;
    this.busy = true;
    for (const [i, z] of LEVELS.entries()) {
      const w = W / z;
      const h = H / z;
      const copy = svg.cloneNode(true) as SVGSVGElement;
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      copy.setAttribute('viewBox', `${-w / 2} ${-h * 0.44} ${w} ${h}`);
      copy.setAttribute('width', '1280');
      copy.setAttribute('height', '720');
      copy.removeAttribute('class');
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
      } catch {
        URL.revokeObjectURL(url);
        continue;
      }
      URL.revokeObjectURL(url);
      if (this.dead) return;
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.flipY = false;
      t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, depthTest: false, side: THREE.DoubleSide }));
      m.position.set(0, -h * 0.44 + h / 2, 0);
      m.renderOrder = i + 1;
      this.planes.push(m);
      this.scene.add(m);
      await new Promise((r) => window.setTimeout(r, 60));
    }
  }

  /** Bölüm ekrandaysa çizer; ekranı tamamen kaplıyorsa true döner. */
  render(gl: THREE.WebGLRenderer, w: number, h: number): 'none' | 'part' | 'full' {
    const svg = document.querySelector<SVGSVGElement>('.zoom-scene');
    const r = svg?.getBoundingClientRect();
    if (!svg || !r) return 'none';
    if (r.top < h * 2.5 && r.bottom > -h) void this.paint(svg);
    if (r.top >= h || r.bottom <= 0) return 'none';
    const vb = svg.viewBox.baseVal;
    const s = Math.max(r.width / vb.width, r.height / vb.height);
    const cx = vb.x + vb.width / 2;
    const cy = vb.y + vb.height / 2;
    this.cam.left = cx - (r.left + r.width / 2) / s;
    this.cam.right = this.cam.left + w / s;
    this.cam.top = cy - (r.top + r.height / 2) / s;
    this.cam.bottom = this.cam.top + h / s;
    this.cam.updateProjectionMatrix();
    const top = Math.max(0, r.top);
    const low = Math.min(h, r.bottom);
    gl.setScissor(0, h - low, w, low - top);
    gl.setScissorTest(true);
    gl.render(this.scene, this.cam);
    gl.setScissorTest(false);
    return top <= 0 && low >= Math.min(h, window.innerHeight) ? 'full' : 'part';
  }

  dispose() {
    this.dead = true;
    [...this.planes, this.back].forEach((m) => {
      m.material.map?.dispose();
      m.material.dispose();
      m.geometry.dispose();
    });
  }
}
