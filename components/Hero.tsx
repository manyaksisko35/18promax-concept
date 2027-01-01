'use client';

import { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import Glass from './Glass';
import { draggable } from '@/lib/bridge';
import { scrollToId, startTour } from '@/lib/scroll';

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (ref.current ? draggable(ref.current) : undefined), []);
  return (
    <section id="giris" className="hero" ref={ref} data-glow="0.55">
      <div className="pin hero-pin">
      <div className="hero-word" aria-hidden="true">MAX</div>
      <h1 className="hero-title">
        <span>iPhone 18 Pro Max</span>
        <strong>Maksimum Pro.</strong>
      </h1>
      <div className="hero-cta">
        <a
          href="#olustur"
          className="btn blue"
          onClick={(e) => {
            e.preventDefault();
            scrollToId('olustur');
          }}
        >
          Satın Al
        </a>
        <Glass as="button" kind="button" type="button" className="btn" onClick={startTour}>
          <Play size={15} fill="currentColor" /> Turu başlat
        </Glass>
      </div>
      </div>
    </section>
  );
}
