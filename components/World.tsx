'use client';

import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { WALLPAPER_ORDER, wallpaperUrl } from '@/lib/backdrop';
import { connect, setScreen } from '@/lib/bridge';
import { pageHeight, setLenis, stopTour } from '@/lib/scroll';
import { measurePins, updatePins } from '@/lib/fade';
import { startScrub } from '@/lib/scrub';
import { Stage } from '@/lib/stage';
import type { ScreenState } from '@/lib/screen';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODES: Record<string, ScreenState['mode']> = { pil: 'charge', ada: 'island', siri: 'siri' };

/** Sabit katman: duvar kağıdı, 3D telefon ve camlar tek WebGL sahnesinde. */
export default function World() {
  const front = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<{ s: 'loading' | 'ready' | 'failed'; p: number }>({ s: 'loading', p: 0 });

  useEffect(() => {
    if (!front.current) return;
    let stage: Stage | null = null;
    let alive = true;
    try {
      stage = new Stage(front.current, reduced, (s, p) => alive && setState({ s, p }));
      connect(stage);
    } catch {
      queueMicrotask(() => alive && setState({ s: 'failed', p: 1 }));
    }
    // önce seçili renk, sonra diğerleri
    void (async () => {
      for (const id of WALLPAPER_ORDER()) {
        const img = new Image();
        img.src = wallpaperUrl(id);
        try {
          await img.decode();
        } catch {
          continue;
        }
        if (!alive) return;
        stage?.addWallpaper(id, img);
      }
    })();

    let raf = 0;
    const lenis = new Lenis({ lerp: reduced() ? 1 : 0.14, anchors: false });
    setLenis(lenis);
    let past = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      lenis.raf(t); // önce sayfa kayar, sonra sahne aynı karede çizilir
      updatePins(past && !reduced() ? Math.min(0.05, (t - past) / 1000) : 0);
      past = t;
      stage?.frame(t);
    };
    raf = requestAnimationFrame(tick);

    const endScrub = startScrub();
    measurePins();
    const ro = new ResizeObserver(measurePins);
    ro.observe(document.body);

    const mode = () => {
      const mid = pageHeight() * 0.1;
      let next: ScreenState['mode'] = 'lock';
      for (const [id, m] of Object.entries(MODES)) {
        const r = document.getElementById(id)?.getBoundingClientRect();
        if (r && r.top < mid && r.bottom > mid) next = m;
      }
      setScreen({ mode: next });
    };
    let last = '';
    const onScroll = () => {
      const mid = Math.round(window.scrollY / 24);
      if (String(mid) === last) return;
      last = String(mid);
      mode();
    };
    mode();
    window.addEventListener('scroll', onScroll, { passive: true });
    const stop = () => stopTour();
    const key = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].includes(e.key)) stopTour();
    };
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', key);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      endScrub();
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', key);
      setLenis(null);
      lenis.destroy();
      connect(null);
      stage?.dispose();
    };
  }, []);

  return (
    <>
      <div className="world world-back" aria-hidden="true" />
      <canvas ref={front} className={`world world-front ${state.s === 'ready' ? 'is-ready' : ''}`} aria-hidden="true" />
      <canvas className="scroll-edge" aria-hidden="true" />
      {state.s !== 'ready' && (
        <div className="loader" role="status">
          {state.s === 'failed' ? (
            <span>3D görünüm bu tarayıcıda açılamadı. Sayfanın geri kalanı çalışıyor.</span>
          ) : (
            <>
              <span className="sr">Telefon yükleniyor</span>
              <i style={{ transform: `scaleX(${Math.max(0.04, state.p)})` }} />
            </>
          )}
        </div>
      )}
    </>
  );
}
