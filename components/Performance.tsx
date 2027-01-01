'use client';

import { useRef, useState } from 'react';
import { LAYERS } from '@/lib/data';
import { useProgress } from '@/lib/scroll';

export default function Performance() {
  const sec = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  useProgress(sec, (p) => setStep(Math.min(LAYERS.length - 1, Math.max(0, Math.floor((p - 0.22) * 6.6)))));
  return (
    <section id="performans" className="sec" ref={sec} style={{ height: '400svh' }} data-enter="0.4" data-glow="0.5">
      <div className="pin split is-left perf">
        <div className="copy">
          <h2>A20 Pro, buharla serinliyor.</h2>
          <ol className="layers">
            {LAYERS.map((l, i) => (
              <li key={l.name} className={i === step ? 'is-on' : ''}>
                <strong>{l.name}</strong>
                <p>{l.text}</p>
              </li>
            ))}
          </ol>
          <p className="fine">iPhone 17 Pro’ya kıyasla, “kadar” değerleridir.</p>
        </div>
      </div>
    </section>
  );
}
