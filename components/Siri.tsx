'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Glass from './Glass';
import { setScreen } from '@/lib/bridge';
import type { SiriLine } from '@/lib/screen';

const TALKS: (SiriLine & { kind: string; about: string })[] = [
  {
    kind: 'Kişisel',
    about: 'Mail, not ve fotoğraflarının içinden aradığını bulur.',
    ask: 'Annemin gönderdiği kurabiye tarifi neredeydi?',
    answer: 'Mail’de buldum, konusu “Kurabiye”. İki bardak un ve bir paket tereyağı gerekiyor. Notlar’a ekleyeyim mi?',
    source: 'Mail’den',
  },
  {
    kind: 'Uygulama içinde',
    about: 'Mesajlar, Müzik ve Anımsatıcılar gibi uygulamalarda işi senin yerine yapar.',
    ask: 'Az önceki mesajıma “10 dakikaya oradayım” ekle.',
    answer: 'Mesajını düzenledim: “Vapurdan indim, 10 dakikaya oradayım.”',
    source: 'Mesajlar’da düzenlendi',
  },
  {
    kind: 'Genel bilgi',
    about: 'Merak ettiğini kaynaklarıyla birlikte anlatır.',
    ask: 'Gökyüzü neden mavi?',
    answer: 'Güneş ışığı havadaki moleküllere çarpınca mavi, kırmızıdan çok daha fazla saçılır. Buna Rayleigh saçılması denir.',
    source: 'Kaynakları göster',
  },
];

export default function Siri() {
  const [on, setOn] = useState(0);
  const sec = useRef<HTMLElement>(null);
  const play = useCallback((i: number) => {
    const { ask, answer, source } = TALKS[i];
    setScreen({ siri: { ask, answer, source } });
  }, []);

  // bölüme girildiğinde ilk konuşma baştan başlar
  useEffect(() => {
    const node = sec.current;
    if (!node) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && play(0), { rootMargin: '-55% 0px -40% 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, [play]);

  return (
    <section id="siri" className="sec" ref={sec} style={{ height: '220svh' }} data-enter="0.3" data-dim="0.6">
      <div className="pin split siri">
        <div className="copy">
          <h2>Siri AI. Sor, istersen yapsın.</h2>
          <p className="lead">Türkçe konuşuyor ve uygulamalarının içinde iş görüyor. Birini seç, telefonda izle.</p>
          <div className="talks" role="group" aria-label="Örnek konuşmalar">
            {TALKS.map((t, i) => (
              <Glass
                as="button"
                key={t.kind}
                type="button"
                className={`talk ${i === on ? 'is-on' : ''}`}
                aria-pressed={i === on}
                bezel={24}
                strength={32}
                blur={6}
                onClick={() => {
                  setOn(i);
                  play(i);
                }}
              >
                <strong>“{t.ask.replace(/[“”]/g, '’')}”</strong>
                <span>{t.about}</span>
              </Glass>
            ))}
          </div>
          <p className="sr" aria-live="polite">{TALKS[on].answer}</p>
          <p className="fine">Konuşmalar temsilîdir. Siri AI, iOS 27.3’te beta olarak sunuluyor.</p>
        </div>
      </div>
    </section>
  );
}
