'use client';

import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import Glass from './Glass';
import Swatches from './Swatches';
import { NAV } from '@/lib/data';
import { scrollToId, scrollToY, stopTour, useTouring } from '@/lib/scroll';

export default function Nav() {
  const [active, setActive] = useState('');
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const touring = useTouring();

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.5;
      let now = '';
      for (const n of NAV) {
        const r = document.getElementById(n.id)?.getBoundingClientRect();
        if (r && r.top <= line && r.bottom > line) now = n.id;
      }
      setActive(now);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    queue();
    window.addEventListener('scroll', queue, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', queue);
    };
  }, []);

  useEffect(() => {
    const place = () => {
      const b = bubble.current;
      const a = list.current?.querySelector<HTMLElement>(`[data-id="${active}"]`);
      if (!b) return;
      b.style.opacity = a ? '1' : '0';
      if (a) {
        b.style.width = `${a.offsetWidth}px`;
        b.style.transform = `translateX(${a.offsetLeft}px)`;
      }
    };
    place();
    window.addEventListener('resize', place);
    document.fonts?.ready.then(place);
    return () => window.removeEventListener('resize', place);
  }, [active]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);

  const go = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    stopTour();
    setOpen(false);
    history.replaceState(null, '', `#${id}`);
    scrollToId(id);
  };

  return (
    <header className="nav">
      <Glass as="nav" kind="bar" className="nav-bar" aria-label="Ana menü">
        <a
          href="#giris"
          className="nav-mark"
          onClick={(e) => {
            e.preventDefault();
            stopTour();
            setOpen(false);
            history.replaceState(null, '', window.location.pathname);
            scrollToY(0);
          }}
        >
          18 Pro Max
        </a>
        <ul className="nav-links" ref={list} data-scrub="x">
          <span ref={bubble} className="nav-bubble" aria-hidden="true" />
          {NAV.map((n) => (
            <li key={n.id} data-id={n.id}>
              <a href={`#${n.id}`} aria-current={active === n.id ? 'location' : undefined} onClick={(e) => go(e, n.id)}>
                {n.label}
              </a>
            </li>
          ))}
        </ul>
        <Swatches small />
        <button ref={toggle} type="button" className="nav-toggle" data-hold-opens="nav-sheet" aria-expanded={open} aria-controls="nav-sheet" aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'} onClick={() => setOpen((v) => !v)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </Glass>
      {open && (
        <Glass over className="nav-sheet" id="nav-sheet" data-scrub="y">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} aria-current={active === n.id ? 'location' : undefined} onClick={(e) => go(e, n.id)}>
              {n.label}
            </a>
          ))}
        </Glass>
      )}
      {touring && (
        <Glass as="button" kind="button" over type="button" className="btn tour-stop" onClick={stopTour}>
          Turu durdur
        </Glass>
      )}
    </header>
  );
}
