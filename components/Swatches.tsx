'use client';

import { COLORS, setColor, useColor } from '@/lib/color';

export default function Swatches({ label = 'Renk seç', small = false }: { label?: string; small?: boolean }) {
  const color = useColor();
  return (
    <div className={`swatches ${small ? 'is-small' : ''}`} role="group" aria-label={label} data-scrub={small ? undefined : 'x'}>
      {COLORS.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.id === color}
          aria-label={c.name}
          title={c.name}
          onClick={() => setColor(c.id)}
          style={{ '--sw': c.swatch } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
