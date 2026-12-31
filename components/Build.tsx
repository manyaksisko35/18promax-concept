'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowUpRight, Box } from 'lucide-react';
import Glass from './Glass';
import Swatches from './Swatches';
import { draggable } from '@/lib/bridge';
import { colorById, useColor, type ColorId } from '@/lib/color';
import { APPLE_STORE, APPLE_USDZ, STORAGE } from '@/lib/data';

const tl = new Intl.NumberFormat('tr-TR');
type AR = 'quicklook' | 'sceneviewer' | null;
const none = () => () => {};
function detectAR(): AR {
  const a = document.createElement('a');
  if (a.relList?.supports?.('ar')) return 'quicklook';
  return /Android/i.test(navigator.userAgent) ? 'sceneviewer' : null;
}

function arLink(kind: Exclude<AR, null>, color: ColorId) {
  if (kind === 'quicklook') return APPLE_USDZ;
  const file = `${window.location.origin}/ar/${color}.glb`;
  const back = encodeURIComponent(window.location.href);
  return `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(file)}&mode=ar_preferred&title=${encodeURIComponent('iPhone 18 Pro Max')}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${back};end;`;
}

export default function Build() {
  const ref = useRef<HTMLElement>(null);
  const colorId = useColor();
  const color = colorById(colorId);
  const [size, setSize] = useState(0);
  const ar = useSyncExternalStore<AR>(none, detectAR, () => null);
  useEffect(() => (ref.current ? draggable(ref.current) : undefined), []);
  const s = STORAGE[size];
  return (
    <section id="olustur" className="sec build" ref={ref} style={{ height: '150svh' }} data-dim="0.3">
      <div className="pin split">
        <Glass className="panel" bezel={34} strength={46} blur={9}>
          <h2>Kendi 18 Pro Max’ini kur.</h2>
          <fieldset>
            <legend>Renk: <strong>{color.name}</strong></legend>
            <Swatches />
          </fieldset>
          <fieldset>
            <legend>Kapasite</legend>
            <div className="sizes">
              {STORAGE.map((x, i) => (
                <button key={x.id} type="button" aria-pressed={i === size} onClick={() => setSize(i)}>
                  <strong>{x.id}</strong>
                  <span>{tl.format(x.price)} TL</span>
                </button>
              ))}
            </div>
          </fieldset>
          <p className="price" aria-live="polite">
            <b key={s.price}>{tl.format(s.price)} TL</b>
            <span>{color.name}, {s.id}</span>
          </p>
          <div className="row">
            <a className="btn solid" href={APPLE_STORE} target="_blank" rel="noopener noreferrer">
              Apple’da gör <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            {ar && (
              <a className="btn outline" href={arLink(ar, colorId)} rel="ar">
                {/* Quick Look, bağlantının tek çocuğunun görsel olmasını ister */}
                {ar === 'quicklook' ? <img src="/ar-badge.svg" alt="Odanda gör" width={118} height={22} /> : <><Box size={17} aria-hidden="true" /> Odanda gör</>}
              </a>
            )}
          </div>
          <p className="fine">Telefonu sürükleyerek çevirebilirsin. Fiyatlar Apple Store Türkiye, 31 Aralık 2026.</p>
        </Glass>
      </div>
    </section>
  );
}
