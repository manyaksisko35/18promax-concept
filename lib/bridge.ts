import type { Stage } from './stage';
import type { ScreenState } from './screen';

/** DOM bölümleri ile 3D sahne arasındaki köprü; sahne geç yüklense de istekler kaybolmaz. */
let stage: Stage | null = null;
let pending: Partial<ScreenState> = {};
let f = 1.48;
const drags = new Map<HTMLElement, (() => void) | null>();

export function connect(s: Stage | null) {
  stage = s;
  drags.forEach((off, el) => {
    off?.();
    drags.set(el, s ? s.bindDrag(el) : null);
  });
  if (!s) return;
  s.setScreen(pending);
  s.aperture = f;
}

export function setScreen(patch: Partial<ScreenState>) {
  pending = { ...pending, ...patch };
  stage?.setScreen(patch);
}

export function setAperture(v: number) {
  f = v;
  if (stage) stage.aperture = v;
}

export function draggable(el: HTMLElement) {
  drags.set(el, stage ? stage.bindDrag(el) : null);
  return () => {
    drags.get(el)?.();
    drags.delete(el);
  };
}
