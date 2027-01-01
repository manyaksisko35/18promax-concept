'use client';

import { useEffect, useRef, useState } from 'react';
import Glass from './Glass';
import { BokehScene } from '@/lib/bokeh';
import { setAperture } from '@/lib/bridge';
import { STOPS } from '@/lib/data';
import { lerp, scrollToProgress, smooth, useProgress } from '@/lib/scroll';

/** Kaydırmayı f değerine çevirir; her durakta kısa bir bekleme var. */
function fAt(p: number) {
  const s = Math.min(2.999, p * 3);
  const i = Math.floor(s);
  return lerp(STOPS[i].f, STOPS[i + 1].f, smooth((s - i - 0.25) / 0.5));
}

export default function Aperture() {
  const sec = useRef<HTMLElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const read = useRef<HTMLSpanElement>(null);
  const goal = useRef(1.48);
  const [stop, setStop] = useState(0);

  useProgress(sec, (p) => {
    const f = fAt(p);
    goal.current = f;
    setAperture(f);
    setStop(Math.round(p * 3));
  });

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    const scene = new BokehScene(canvas);
    let raf = 0;
    let f = goal.current;
    let last = 0;
    let shown = '';
    const size = () => {
      const d = Math.min(1.75, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * d);
      canvas.height = Math.round(canvas.clientHeight * d);
      scene.draw(f, last / 1000);
    };
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      // değer değişmiyorsa yalnızca çayın buharı kıpırdar
      if (t - last < (Math.abs(goal.current - f) > 0.004 ? 30 : 90)) return;
      f = lerp(f, goal.current, 1 - Math.exp((-9 * Math.min(60, t - last)) / 1000));
      last = t;
      scene.draw(f, t / 1000);
      const text = f.toFixed(f < 1.6 ? 2 : 1);
      if (text !== shown && read.current) {
        shown = text;
        read.current.textContent = `ƒ/${text}`;
      }
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const now = STOPS[stop];
  return (
    <section id="diyafram" className="sec" ref={sec} style={{ height: '480svh' }} data-glow="0">
      <div className="pin split aperture">
        <Glass className="panel">
          <p className="eyebrow">Pro kamera</p>
          <h2>Bu telefonun diyaframı gerçekten kapanıyor.</h2>
          <p className="lead">48 MP Fusion Ana kameranın içindeki kanatlar hareket ediyor. Kaydır, hem lensi hem ışıkları izle.</p>
          <figure className="finder">
            <canvas ref={cv} role="img" aria-label="Boğaz ışıkları önünde bir çay bardağı; ışıklar seçili diyaframa göre büyüyüp küçülüyor" />
            <figcaption>
              <span ref={read}>ƒ/1.48</span>
              <span>24 mm</span>
            </figcaption>
          </figure>
          <div className="segs" data-scrub="x" role="group" aria-label="Diyafram değeri" style={{ '--i': stop, '--n': 4 } as React.CSSProperties}>
            {STOPS.map((s, i) => (
              <button key={s.f} type="button" aria-pressed={i === stop} onClick={() => scrollToProgress(sec.current, i / 3)}>
                {s.label}
              </button>
            ))}
          </div>
          <p className="stop-text" key={stop} aria-live="polite">
            <strong>{now.title}.</strong> {now.text}
          </p>
        </Glass>
      </div>
    </section>
  );
}
