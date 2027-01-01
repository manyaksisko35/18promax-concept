'use client';

import { useState } from 'react';
import { Layers, Music, Navigation, Timer } from 'lucide-react';
import Glass from './Glass';
import { setScreen } from '@/lib/bridge';
import type { Activity } from '@/lib/screen';

const ITEMS: { id: Activity; label: string; Icon: typeof Music; text: string }[] = [
  { id: 'three', label: 'Üçü birden', Icon: Layers, text: 'Müzik, yol tarifi ve zamanlayıcı yan yana.' },
  { id: 'music', label: 'Müzik', Icon: Music, text: 'Çalan parça ve ilerleme çubuğu.' },
  { id: 'nav', label: 'Yol tarifi', Icon: Navigation, text: 'Sıradaki dönüşe kalan mesafe.' },
  { id: 'timer', label: 'Çay', Icon: Timer, text: 'Demlenmeye başladı, gerçekten geri sayıyor.' },
];

export default function Island() {
  const [on, setOn] = useState<Activity>('three');
  const i = ITEMS.findIndex((x) => x.id === on);
  return (
    <section id="ada" className="sec" style={{ height: '210svh' }} data-enter="0.3" data-glow="0.6">
      <div className="pin island">
        <header className="head-c">
          <p className="eyebrow">Dynamic Island</p>
          <h2>Aynı anda üç canlı etkinlik.</h2>
          <p className="lead">Yeniden tasarlanan Dynamic Island’a dokun, büyüsün.</p>
        </header>
        <Glass kind="bar" className="island-ctl">
          <div className="segs has-icons" data-scrub="x" role="group" aria-label="Canlı etkinlik" style={{ '--i': i, '--n': 4 } as React.CSSProperties}>
            {ITEMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === on}
                onClick={() => {
                  setOn(id);
                  setScreen({ activity: id });
                }}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <p aria-live="polite">{ITEMS[i].text}</p>
        </Glass>
      </div>
    </section>
  );
}
