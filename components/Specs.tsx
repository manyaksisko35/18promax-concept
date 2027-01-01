import Glass from './Glass';
import { APPLE, SPECS } from '@/lib/data';

export default function Specs() {
  return (
    <>
      <section id="teknik" className="flow" data-glow="0" data-beam="0.55">
        <div className="wrap">
          <h2 className="reveal">Teknik özellikler</h2>
          <div className="specs">
            {SPECS.map((g) => (
              <Glass key={g.title} className="spec">
                <h3>{g.title}</h3>
                <dl>
                  {g.rows.map(([k, v]) => (
                    <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                  ))}
                </dl>
              </Glass>
            ))}
          </div>
        </div>
      </section>
      <footer className="foot">
        <div className="wrap">
          <p>
            <strong>Bu bir hayran konseptidir; Apple ile bağlantısı yoktur.</strong> Özellikler ve fiyatlar{' '}
            <a href={APPLE} target="_blank" rel="noopener noreferrer">apple.com/tr</a> üzerinden 31 Aralık 2026’da alındı.
            Süreler ve hızlar Apple’ın “kadar” değerleridir; kullanıma göre değişir.
          </p>
          <p>
            Apple, iPhone, Dynamic Island ve Siri, Apple Inc.’in ticari markalarıdır. 3D model Apple’ın AR dosyasından, duvar kağıtları iOS 27’den uyarlandı; hakları Apple Inc.’e aittir.
          </p>
          <p>Tasarım ve geliştirme: Hasan Alp Güngör</p>
        </div>
      </footer>
    </>
  );
}
