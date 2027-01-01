/**
 * iOS'taki sekme çubuğu hareketi: basılı tutunca cam baloncuk kalkar, parmağı izler,
 * bırakınca altındaki seçeneği açar. [data-scrub="x" | "y" | "xy"] taşıyan her kutuda çalışır.
 */
export const scrub = { box: null as HTMLElement | null, x: 0, y: 0, held: false, item: null as HTMLElement | null };

const HOLD = 170;
const items = (box: HTMLElement) => [...box.querySelectorAll<HTMLElement>('button, a')].filter((n) => n.offsetWidth > 0);

export function startScrub() {
  let id = -1;
  let sx = 0;
  let sy = 0;
  let timer = 0;
  let opener: HTMLElement | null = null;

  const mark = (n: HTMLElement | null) => {
    if (n === scrub.item) return;
    scrub.item?.classList.remove('is-under');
    n?.classList.add('is-under');
    if (n && scrub.item) navigator.vibrate?.(6);
    scrub.item = n;
  };
  const track = () => {
    const box = scrub.box;
    if (!box) return;
    let best: HTMLElement | null = null;
    let far = Infinity;
    const axis = box.dataset.scrub;
    for (const n of items(box)) {
      const r = n.getBoundingClientRect();
      const dx = axis === 'y' ? 0 : Math.max(r.left - scrub.x, 0, scrub.x - r.right);
      const dy = axis === 'x' ? 0 : Math.max(r.top - scrub.y, 0, scrub.y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d < far) {
        far = d;
        best = n;
      }
    }
    mark(best);
  };
  const grab = () => {
    window.clearTimeout(timer);
    if (!scrub.box || scrub.held) return;
    scrub.held = true;
    try {
      scrub.box.setPointerCapture(id);
    } catch {
      /* parmak bu arada kalkmış olabilir */
    }
    document.documentElement.classList.add('is-scrubbing');
    track();
  };
  const reset = () => {
    window.clearTimeout(timer);
    mark(null);
    scrub.held = false;
    scrub.box = null;
    opener = null;
    id = -1;
    document.documentElement.classList.remove('is-scrubbing');
  };
  /** Sürükleme bitince tarayıcının kendi tıklaması ikinci bir seçim yapmasın. */
  const swallow = (then?: () => void) => {
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('click', stop, { capture: true, once: true });
    // touchend, yeni başlayan yumuşak kaydırmayı durdurur; seçim bu yüzden ondan sonra uygulanır
    window.setTimeout(() => {
      window.removeEventListener('click', stop, { capture: true });
      then?.();
    }, 50);
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    reset();
    const t = e.target as Element;
    sx = scrub.x = e.clientX;
    sy = scrub.y = e.clientY;
    const toggle = t.closest<HTMLElement>('[data-hold-opens]');
    if (toggle && toggle.getAttribute('aria-expanded') === 'false') {
      id = e.pointerId;
      timer = window.setTimeout(() => {
        opener = toggle;
        toggle.click();
      }, 240);
      return;
    }
    const box = t.closest<HTMLElement>('[data-scrub]');
    if (!box) return;
    id = e.pointerId;
    scrub.box = box;
    timer = window.setTimeout(grab, HOLD);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    scrub.x = e.clientX;
    scrub.y = e.clientY;
    if (opener && !scrub.held) {
      // basılı tutup açılan menü: parmak listeye inince seçim başlar
      const sheet = document.getElementById(opener.dataset.holdOpens ?? '');
      const r = sheet?.getBoundingClientRect();
      if (sheet && r && scrub.y > r.top) {
        scrub.box = sheet;
        grab();
      }
      return;
    }
    if (scrub.held) {
      track();
      return;
    }
    if (!scrub.box) return;
    const dx = Math.abs(scrub.x - sx);
    const dy = Math.abs(scrub.y - sy);
    const axis = scrub.box.dataset.scrub;
    if ((axis !== 'y' && dx > 7 && dx > dy) || (axis !== 'x' && dy > 7 && dy >= dx)) grab();
    else if (dx > 10 || dy > 10) reset();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    if (scrub.held) {
      const item = scrub.item;
      const r = scrub.box!.getBoundingClientRect();
      const away = Math.max(r.left - scrub.x, scrub.x - r.right, r.top - scrub.y, scrub.y - r.bottom);
      reset();
      swallow(away < 130 ? () => item?.click() : undefined);
    } else {
      if (opener) swallow();
      reset();
    }
  };
  const cancel = (e: PointerEvent) => {
    if (e.pointerId === id) reset();
  };
  const quiet = (e: Event) => {
    if ((e.target as Element).closest?.('[data-scrub], [data-hold-opens]') && (e.type === 'dragstart' || id !== -1)) e.preventDefault();
  };
  window.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('dragstart', quiet);
  window.addEventListener('contextmenu', quiet);
  return () => {
    reset();
    window.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('dragstart', quiet);
    window.removeEventListener('contextmenu', quiet);
  };
}
