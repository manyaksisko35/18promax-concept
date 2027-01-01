'use client';

import { useRef, useState } from 'react';
import Glass from './Glass';
import { LENSES } from '@/lib/data';
import { zoomState } from '@/lib/view';
import { scrollToProgress, smooth, useProgress } from '@/lib/scroll';

function zoomAt(p: number) {
  const s = Math.min(3.999, p * 4);
  const i = Math.floor(s);
  return 0.5 * 2 ** (i + smooth((s - i - 0.2) / 0.6));
}

export default function Zoom() {
  const sec = useRef<HTMLElement>(null);
  const read = useRef<HTMLSpanElement>(null);
  const [lens, setLens] = useState(0);

  useProgress(sec, (p) => {
    const z = zoomAt(p);
    zoomState.z = z;
    if (read.current) read.current.textContent = `${z.toFixed(z < 10 ? 1 : 0).replace('.', ',')}x`;
    setLens(Math.round(p * 4));
  });

  const now = LENSES[lens];
  return (
    <section id="zoom" className="sec" ref={sec} style={{ height: '480svh' }} data-glow="0">
      <div className="pin zoom">
        <div className="zoom-scene" role="img" aria-label="Akşam vakti İstanbul silueti; ortada Galata Kulesi, penceresinde bir kedi" style={{ '--g': `url(/zoom/g${lens}.webp)`, '--d': `url(/zoom/d${lens}.webp)` } as React.CSSProperties} />
        <header className="zoom-head">
          <p className="eyebrow">Pro kamera</p>
          <h2>0,5’ten 8 kata, hepsi optik kalitede.</h2>
          <p>{lens < 4 ? 'Kulenin penceresine doğru kaydır.' : 'Penceredeki de seni izliyormuş.'}</p>
        </header>
        <div className="zoom-foot">
          <Glass kind="bar" className="zoom-card">
            <div className="zoom-read">
              <span ref={read} className="zoom-x">0,5x</span>
              <dl>
                <div><dt>Kamera</dt><dd>{now.name}</dd></div>
                <div><dt>Odak</dt><dd>{now.mm}</dd></div>
                <div><dt>Diyafram</dt><dd>{now.ap}</dd></div>
              </dl>
            </div>
            <div className="segs" data-scrub="x" role="group" aria-label="Yakınlaştırma" style={{ '--i': lens, '--n': 5 } as React.CSSProperties}>
              {LENSES.map((l, i) => (
                <button key={l.zoom} type="button" aria-pressed={i === lens} aria-label={`${l.label} kat`} onClick={() => scrollToProgress(sec.current, i / 4)}>
                  {l.label}x
                </button>
              ))}
            </div>
          </Glass>
        </div>
      </div>
    </section>
  );
}
