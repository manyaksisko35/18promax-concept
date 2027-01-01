'use client';

import { useEffect, useState } from 'react';
import Glass from './Glass';
import { setScreen } from '@/lib/bridge';
import { useMinute } from '@/lib/clock';

const OPTIONS = [
  { id: 'dolu', tab: 'Dolu pil', label: '43 saat', sub: 'video oynatma', level: 1, text: 'Tam şarjla 43 saate kadar video, 29 saate kadar normal kullanım.' },
  { id: 'bes', tab: '5 dakika', label: '7 saat', sub: '5 dakikalık şarjla', level: 7 / 43, text: 'Kapıdan çıkmadan 5 dakika prize tak, 7 saate kadar video izle.' },
  { id: 'onbes', tab: '15 dakika', label: '%50', sub: 'yaklaşık 15 dakikada', level: 0.5, text: '60 W ve AVS destekli bir adaptörle yaklaşık 15 dakikada yarıya kadar dolar.' },
];
const HOURS = 43;
const end = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
const hour = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });

/** 43 saatlik şerit: gündüz ve geceyi kullanıcının kendi saatine göre boyar. */
function strip(start: number) {
  const stops: string[] = [];
  for (let i = 0; i <= HOURS; i++) {
    const h = new Date(start + i * 3600000).getHours();
    const day = Math.max(0, Math.cos(((h - 13) / 24) * Math.PI * 2));
    stops.push(`color-mix(in oklab, #ffd58a ${Math.round(day * 100)}%, #27306b) ${((i / HOURS) * 100).toFixed(1)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(',')})`;
}

export default function Battery() {
  const [on, setOn] = useState(0);
  const minute = useMinute();
  const now = OPTIONS[on];
  useEffect(() => {
    const o = OPTIONS[on];
    setScreen({ charge: { label: o.label, sub: o.sub, level: o.level } });
  }, [on]);
  const start = minute === null ? null : minute * 60000;
  return (
    <section id="pil" className="sec" style={{ height: '230svh' }} data-enter="0.3" data-glow="0.75" data-beam="0.45">
      <div className="pin split is-left battery">
        <div className="copy">
          <p className="eyebrow">Pil ömrü</p>
          <h2>
            43 saat video. Tek şarjla.
          </h2>
          <Glass className="card">
            <div className="segs" data-scrub="x" role="group" aria-label="Şarj senaryosu" style={{ '--i': on, '--n': 3 } as React.CSSProperties}>
              {OPTIONS.map((o, i) => (
                <button key={o.id} type="button" aria-pressed={i === on} onClick={() => setOn(i)}>
                  {o.tab}
                </button>
              ))}
            </div>
            <p className="card-text" aria-live="polite">{now.text}</p>
          </Glass>
          <div className="strip" hidden={start === null}>
            {start !== null && (
              <>
                <p>
                  Şimdi oynatmaya bassan <strong>{end.format(start + HOURS * 3600000)}</strong> olana kadar sürebilir.
                </p>
                <div className="strip-bar" style={{ background: strip(start) }} aria-hidden="true">
                  <i style={{ width: `${(37 / HOURS) * 100}%` }} />
                </div>
                <div className="strip-legend">
                  <span>{hour.format(start)}, şimdi</span>
                  <span>17 Pro Max burada biter: 37 saat</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
