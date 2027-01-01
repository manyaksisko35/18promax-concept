'use client';

import Glass from './Glass';
import Swatches from './Swatches';
import { colorById, useColor } from '@/lib/color';

export default function Design() {
  const color = colorById(useColor());
  return (
    <section id="tasarim" className="sec" style={{ height: '230svh' }} data-enter="0.35" data-glow="0.5">
      <div className="pin design">
        <header className="head-c">
          <p className="eyebrow">Tasarım</p>
          <h2>Tek blok alüminyum. Dört renk.</h2>
          <p className="lead">Bir renk seç, bütün sayfada telefon ona dönsün.</p>
        </header>
        <div className="design-foot">
          <Glass kind="bar" className="dock">
            <strong aria-live="polite">{color.name}</strong>
            <Swatches />
          </Glass>
          <dl className="facts">
            <div><dt>Boyut</dt><dd>163,4 × 78 × 8,75 mm</dd></div>
            <div><dt>Ağırlık</dt><dd>249 gram</dd></div>
            <div><dt>Ön ve arka</dt><dd>Ceramic Shield</dd></div>
            <div><dt>Dayanıklılık</dt><dd>IP68, 6 metre</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}
