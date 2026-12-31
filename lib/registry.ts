/** Sayfadaki cam öğelerin listesi. Bileşenler kaydolur, GlassLayer her karede çizer. */
export type GlassKind = 'button' | 'bar' | 'panel';
export type GlassEntry = {
  node: HTMLElement;
  canvas: HTMLCanvasElement;
  kind: GlassKind;
  /** Altından HTML içerik geçen camlar (menü, zoom kartı) kendi tuvaline çizilir. */
  over: boolean;
};
export const glasses = new Set<GlassEntry>();
export function register(e: GlassEntry) {
  glasses.add(e);
  return () => {
    glasses.delete(e);
  };
}
