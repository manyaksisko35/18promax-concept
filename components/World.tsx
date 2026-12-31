'use client';

import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { Backdrop, WALLPAPER_ORDER, wallpaperUrl } from '@/lib/backdrop';
import { connect, setScreen } from '@/lib/bridge';
import { setLenis, stopTour } from '@/lib/scroll';
import { Stage } from '@/lib/stage';
import type { ScreenState } from '@/lib/screen';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODES: Record<string, ScreenState['mode']> = { pil: 'charge', ada: 'island', siri: 'siri' };

/** Sabit katmanlar: canlı duvar kağıdı ve 3D telefon. */
export default function World() {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<{ s: 'loading' | 'ready' | 'failed'; p: number }>({ s: 'loading', p: 0 });

  useEffect(() => {
    if (!back.current || !front.current) return;
    let backdrop: Backdrop | null = null;
    let stage: Stage | null = null;
    let alive = true;
    try {
      backdrop = new Backdrop(back.current, reduced);
    } catch {
      back.current.classList.add('is-still'); // WebGL yoksa duvar kağıdını CSS gösterir
    }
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
        backdrop?.addWallpaper(id, img);
        stage?.addWallpaper(id, img);
      }
    })();

    let raf = 0;
    const lenis = new Lenis({ lerp: reduced() ? 1 : 0.11, anchors: false });
    setLenis(lenis);
    const tick = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const mode = () => {
      const mid = window.innerHeight * 0.55;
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
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', key);
      setLenis(null);
      lenis.destroy();
      connect(null);
      stage?.dispose();
      backdrop?.dispose();
    };
  }, []);

  return (
    <>
      <canvas ref={back} className="world world-back" aria-hidden="true" />
      <canvas ref={front} className={`world world-front ${state.s === 'ready' ? 'is-ready' : ''}`} aria-hidden="true" />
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
