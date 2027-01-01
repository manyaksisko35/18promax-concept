'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Glass from './Glass';
import { UPGRADES, VERSUS } from '@/lib/data';

export default function Compare() {
  const [id, setId] = useState(UPGRADES[3].id);
  const u = UPGRADES.find((x) => x.id === id)!;
  return (
    <section id="gecis" className="flow" data-glow="0" data-beam="0.6">
      <div className="wrap">
        <p className="eyebrow">Karşılaştır</p>
        <h2 className="reveal">Geçiş yapmaya değer mi?</h2>
        <label className="pick">
          <span>Şu anki iPhone’un:</span>
          <Glass as="span" kind="button" className="pick-box">
            <select value={id} onChange={(e) => setId(e.target.value)}>
              {UPGRADES.map((x) => (
                <option key={x.id}>{x.id}</option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </Glass>
        </label>
        <div className="gains" aria-live="polite">
          <Glass kind="bar"><span>Video oynatma</span><b key={`h${id}`}>{u.hours} saat</b><span>daha uzun</span></Glass>
          <Glass kind="bar"><span>Grafik</span><b key={`g${id}`}>{u.gpu}</b><span>daha hızlı</span></Glass>
          <Glass kind="bar"><span>İşlemci</span><b key={`c${id}`}>%{u.cpu}</b><span>daha hızlı</span></Glass>
        </div>
        <p className="fine">Apple’ın verdiği “kadar” değerleri; pil karşılaştırması iPhone 18 Pro Max içindir.</p>

        <h3>Geçen yılın modeliyle yan yana</h3>
        <Glass className="versus"><table>
          <thead>
            <tr><th scope="col"><span className="sr">Özellik</span></th><th scope="col">18 Pro Max</th><th scope="col">17 Pro Max</th></tr>
          </thead>
          <tbody>
            {VERSUS.map(([k, a, b]) => (
              <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>
            ))}
          </tbody>
        </table></Glass>
      </div>
    </section>
  );
}
