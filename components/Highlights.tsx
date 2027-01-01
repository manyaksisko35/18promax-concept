'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import Glass from './Glass';
import { useReducedMotion } from '@/lib/scroll';

const CARDS = [
  { id: 'diyafram', alt: 'Ana kameranın içindeki diyafram kanatları', lines: ['Gerçek bir diyafram.', 'Loş ışıkta açılır, ayrıntıda kısılır.'] },
  { id: 'renkler', alt: 'Dört renkte iPhone 18 Pro Max', lines: ['Tek blok alüminyum.', 'Burgonya, Siyah, Buzul ve Gümüş.'] },
  { id: 'cip', alt: 'Katmanlarına ayrılmış telefon ve A20 Pro çip', lines: ['A20 Pro ve buhar haznesi.', 'Yüzde 40’a kadar daha hızlı grafik.'] },
  { id: 'ekran', alt: 'Kilit ekranındaki uzun cam saat', lines: ['6,9 inç Super Retina XDR.', 'Açık havada 3000 nit.'] },
  { id: 'pil', alt: 'Telefonun yandan görünümü', lines: ['43 saate kadar video.', '5 dakikalık şarjla 7 saat daha.'] },
];
const STAY = 5200;

export default function Highlights() {
  const rail = useRef<HTMLUListElement>(null);
  const box = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  const calm = useReducedMotion();
  const run = seen && !paused && !calm;

  const go = (i: number) => {
    const el = rail.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    const el = rail.current;
    if (!el || !box.current) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.45 });
    io.observe(box.current);
    const track = () => {
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let far = Infinity;
      [...el.children].forEach((c, i) => {
        const card = c as HTMLElement;
        const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
        if (d < far) {
          far = d;
          best = i;
        }
      });
      setAt(best);
    };
    el.addEventListener('scroll', track, { passive: true });
    return () => {
      io.disconnect();
      el.removeEventListener('scroll', track);
    };
  }, []);

  useEffect(() => {
    if (!run) return;
    const t = window.setTimeout(() => go((at + 1) % CARDS.length), STAY);
    return () => window.clearTimeout(t);
  });

  return (
    <section id="one-cikan" className="highlights" ref={box} data-glow="0" data-beam="0.5">
      <h2 className="reveal">Öne çıkanlara göz at.</h2>
      <ul className="rail" ref={rail} tabIndex={0} aria-label="Öne çıkanlar" data-lenis-prevent-horizontal onPointerDown={() => setPaused(true)}>
        {CARDS.map((c, i) => (
          <li key={c.id} className={i === at ? 'is-on' : ''}>
            <picture>
              <source media="(max-aspect-ratio: 9/10)" srcSet={`/highlights/${c.id}-m.webp`} />
              {/* Sahnenin kendi kareleri; boyutları hazır olduğu için ek işleme gerek yok */}
              <img src={`/highlights/${c.id}.webp`} alt={c.alt} loading="lazy" decoding="async" width={1600} height={900} />
            </picture>
            <p>{c.lines[0]}<br />{c.lines[1]}</p>
          </li>
        ))}
      </ul>
      <div className="rail-ctl">
        <Glass kind="bar" className="dots" role="group" aria-label="Kart seç">
          {CARDS.map((c, i) => (
            <button key={c.id} type="button" aria-label={`${i + 1}. kart: ${c.lines[0]}`} aria-pressed={i === at} onClick={() => { setPaused(true); go(i); }}>
              <i className={i === at && run ? 'is-running' : ''} key={`${i === at}-${run}`} />
            </button>
          ))}
        </Glass>
        <Glass as="button" kind="button" type="button" className="rail-play" aria-label={run ? 'Duraklat' : 'Oynat'} onClick={() => setPaused(run)}>
          {run ? <Pause size={17} fill="currentColor" strokeWidth={0} /> : <Play size={17} fill="currentColor" strokeWidth={0} />}
        </Glass>
      </div>
    </section>
  );
}
