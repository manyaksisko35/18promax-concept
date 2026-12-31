'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Glass from './Glass';
import { UPGRADES, VERSUS } from '@/lib/data';

export default function Compare() {
  const [id, setId] = useState(UPGRADES[3].id);
  const u = UPGRADES.find((x) => x.id === id)!;
  return (
    <section id="gecis" className="flow" data-dim="0.7">
      <div className="wrap">
        <h2 className="ask">
          Şu an{' '}
          <span className="pick">
            <select value={id} onChange={(e) => setId(e.target.value)} aria-label="Şu anki iPhone modelin">
              {UPGRADES.map((x) => (
                <option key={x.id}>{x.id}</option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>{' '}
          kullanıyorum.
        </h2>
        <div className="gains" aria-live="polite">
          <Glass className="gain" blur={8}><b key={`h${id}`}>{u.hours} saat</b><span>daha uzun video oynatma</span></Glass>
          <Glass className="gain" blur={8}><b key={`g${id}`}>{u.gpu}</b><span>daha hızlı grafik</span></Glass>
          <Glass className="gain" blur={8}><b key={`c${id}`}>%{u.cpu}</b><span>daha hızlı işlemci</span></Glass>
        </div>
        <p className="fine">Apple’ın verdiği “kadar” değerleri; pil karşılaştırması iPhone 18 Pro Max içindir.</p>

        <h3>Geçen yılın modeliyle yan yana</h3>
        <Glass className="versus" bezel={30} strength={40} blur={12}>
          <table>
            <thead>
              <tr><th scope="col"><span className="sr">Özellik</span></th><th scope="col">18 Pro Max</th><th scope="col">17 Pro Max</th></tr>
            </thead>
            <tbody>
              {VERSUS.map(([k, a, b]) => (
                <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>
              ))}
            </tbody>
          </table>
        </Glass>
      </div>
    </section>
  );
}
