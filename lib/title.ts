import * as THREE from 'three';

/** Giriş başlığı: HTML'deki harflerin yerini ölçüp dokuya çizer, böylece telefon önünden geçer ve cam onu da kırar. */
export class Title {
  readonly scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private mat: THREE.ShaderMaterial;
  private canvas = document.createElement('canvas');
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private age = 0;

  constructor(private el: HTMLElement) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { map: { value: null }, quad: { value: new THREE.Vector4() }, view: { value: new THREE.Vector2(1, 1) }, ink: { value: new THREE.Vector3(1, 1, 1) }, show: { value: 0 } },
      vertexShader: 'uniform vec4 quad; uniform vec2 view; varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; vec2 p = quad.xy + vUv * quad.zw; gl_Position = vec4(p.x / view.x * 2.0 - 1.0, 1.0 - p.y / view.y * 2.0, 0.0, 1.0); }',
      fragmentShader: 'precision highp float; uniform sampler2D map; uniform vec3 ink; uniform float show; varying vec2 vUv; void main(){ gl_FragColor = vec4(ink, texture2D(map, vUv).a * show); }',
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  build(dpr: number) {
    const base = this.el.getBoundingClientRect();
    const pad = 24;
    const cv = this.canvas;
    cv.width = Math.max(2, Math.ceil((base.width + pad * 2) * dpr));
    cv.height = Math.max(2, Math.ceil((base.height + pad * 2) * dpr));
    this.box = { x: -pad, y: -pad, w: cv.width / dpr, h: cv.height / dpr };
    const x = cv.getContext('2d');
    if (!x) return;
    x.scale(dpr, dpr);
    x.fillStyle = '#fff';
    const range = document.createRange();
    const walk = document.createTreeWalker(this.el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const css = getComputedStyle(n.parentElement!);
      x.font = `${css.fontWeight} semi-expanded ${css.fontSize} ${css.fontFamily}`;
      const up = x.measureText('H').fontBoundingBoxAscent;
      const text = n.textContent ?? '';
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const r = range.getBoundingClientRect();
        x.fillText(text[i], r.left - base.left + pad, r.top - base.top + pad + up);
      }
    }
    const old = this.mat.uniforms.map.value as THREE.Texture | null;
    old?.dispose();
    const t = new THREE.CanvasTexture(cv);
    t.flipY = false;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    this.mat.uniforms.map.value = t;
  }

  render(gl: THREE.WebGLRenderer, dt: number, w: number, h: number, light: boolean, calm: boolean) {
    const u = this.mat.uniforms;
    if (!u.map.value) return;
    this.age = calm ? 1 : Math.min(1, this.age + dt / 1.1);
    const r = this.el.getBoundingClientRect();
    if (r.bottom < -20) return;
    const e = 1 - (1 - this.age) ** 4;
    u.show.value = e;
    u.view.value.set(w, h);
    u.quad.value.set(r.left + this.box.x, r.top + this.box.y + (1 - e) * 46, this.box.w, this.box.h);
    const ink = u.ink.value as THREE.Vector3;
    const k = 1 - Math.exp(-5 * dt);
    ink.x += ((light ? 0.07 : 1) - ink.x) * k;
    ink.y += ((light ? 0.09 : 0.96) - ink.y) * k;
    ink.z += ((light ? 0.17 : 0.965) - ink.z) * k;
    gl.render(this.scene, this.cam);
  }

  dispose() {
    (this.mat.uniforms.map.value as THREE.Texture | null)?.dispose();
    this.mat.dispose();
  }
}
