'use client';

import { useCallback, useRef, useState } from 'react';
import Glass from './Glass';
import { setScreen } from '@/lib/bridge';
import { useProgress } from '@/lib/scroll';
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

  // bölüm belirirken ilk konuşma baştan başlar
  const live = useRef(false);
  useProgress(sec, (p) => {
    const now = p > 0 && p < 1;
    if (now && !live.current) play(on);
    live.current = now;
  });

  return (
    <section id="siri" className="sec" ref={sec} style={{ height: '270svh' }} data-enter="0.3" data-glow="0.75" data-beam="0.5">
      <div className="pin split siri">
        <div className="copy">
          <p className="eyebrow">Siri AI</p>
          <h2>Sor. İstersen yapsın.</h2>
          <p className="lead">Türkçe konuşuyor ve uygulamalarının içinde iş görüyor. Birini seç, telefonda izle.</p>
          <div className="talks" role="group" aria-label="Örnek konuşmalar">
            {TALKS.map((t, i) => (
              <Glass
                as="button"
                kind="bar"
                key={t.kind}
                type="button"
                className={`talk ${i === on ? 'is-on' : ''}`}
                aria-pressed={i === on}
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
