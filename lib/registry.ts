export type GlassKind = 'button' | 'bar' | 'panel';
export type GlassEntry = {
  node: HTMLElement;
  canvas: HTMLCanvasElement;
  kind: GlassKind;
  over: boolean;
};
export const glasses = new Set<GlassEntry>();
export function register(e: GlassEntry) {
  glasses.add(e);
  return () => {
    glasses.delete(e);
  };
}
