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
    <section id="giris" className="hero" ref={ref} data-dim="0.12">
      <h1 className="hero-title">
        <span>iPhone</span> <span>18 Pro Max</span>
      </h1>
      <div className="hero-foot">
        <p className="hero-line">Gerçek bir diyafram. 43{'\u00a0'}saatlik{'\u00a0'}video. Tek{'\u00a0'}blok{'\u00a0'}alüminyum.</p>
        <div className="hero-cta">
          <Glass as="button" type="button" className="btn" bezel={20} strength={26} blur={3} onClick={startTour}>
            <Play size={16} fill="currentColor" /> Turu başlat
          </Glass>
          <Glass
            as="a"
            href="#olustur"
            className="btn"
            bezel={20}
            strength={26}
            blur={3}
            onClick={(e: React.MouseEvent) => {
              e.preventDefault();
              scrollToId('olustur');
            }}
          >
            Kendininkini kur
          </Glass>
        </div>
      </div>
    </section>
  );
}
