import type { Ref } from 'react';

/**
 * Elle çizilmiş vektör manzara. Kulenin penceresi tam (0, 0) noktasında;
 * böylece viewBox daraldıkça görüntü her büyütmede keskin kalıyor.
 */
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const n = (v: number) => Math.round(v * 10) / 10;

function city(seed: number, base: number, min: number, max: number, step: number) {
  const r = rng(seed);
  let body = `M-1700 ${base + 400}`;
  let win = '';
  for (let x = -1700; x < 1700; ) {
    const w = step * (0.6 + r() * 0.9);
    const h = min + r() * (max - min);
    const top = base - h;
    body += `L${n(x)} ${n(top)}`;
    if (r() > 0.7) body += `L${n(x + w / 2)} ${n(top - 14 - r() * 14)}`;
    body += `L${n(x + w)} ${n(top)}`;
    for (let wy = top + 14; wy < base + 60; wy += 22)
      for (let wx = x + 9; wx < x + w - 13; wx += 17) if (r() > 0.62) win += `M${n(wx)} ${n(wy)}h7v10h-7z`;
    x += w;
  }
  return { body: `${body}L1700 ${base + 400}Z`, win };
}

const FAR = city(7, 170, 30, 95, 62);
const NEAR = city(23, 330, 50, 150, 96);
const FRONT = city(91, 560, 90, 230, 150);

const STARS = (() => {
  const r = rng(5);
  let d = '';
  for (let i = 0; i < 130; i++) d += `M${n(r() * 3400 - 1700)} ${n(r() * 760 - 900)}h.01`;
  return d;
})();

const STONES = (() => {
  const r = rng(12);
  let d = '';
  for (let row = 0; row < 34; row++) {
    const y = -150 + row * 21;
    d += `M-112 ${y}H112`;
    for (let x = -112 + r() * 30; x < 112; x += 26 + r() * 20) d += `M${n(x)} ${y}v21`;
  }
  return d;
})();

const mosque = (x: number, y: number, s: number) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#3a2f5e">
    <path d="M-70 60V10a70 58 0 0 1 140 0v50z" />
    <path d="M-110 60V28a30 26 0 0 1 60 0v32zM50 60V28a30 26 0 0 1 60 0v32z" />
    <path d="M-3-48h6V-72h-6zM-128 60V-70l5-26 5 26V60zM118 60V-70l5-26 5 26V60z" />
  </g>
);

const gull = (x: number, y: number, s: number) => (
  <path d={`M${x - 14 * s} ${y - 5 * s}q${8 * s} ${-6 * s} ${14 * s} ${5 * s}q${6 * s} ${-11 * s} ${14 * s} ${-5 * s}`} fill="none" stroke="#f4e9ff" strokeWidth={2 * s} strokeLinecap="round" />
);

function Window({ x, y, lit = true, s = 1 }: { x: number; y: number; lit?: boolean; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-19 32V-8a19 21 0 0 1 38 0v40z" fill="#4c3a4c" />
      <path d="M-14 28V-7a14 16 0 0 1 28 0v35z" fill={lit ? 'url(#z-lamp)' : '#231d38'} />
      <path d="M0-23V28M-14 4H14" stroke="#4c3a4c" strokeWidth="2.4" />
    </g>
  );
}

export default function ZoomScene({ ref }: { ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} className="zoom-scene" viewBox="-1600 -792 3200 1800" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Akşam vakti İstanbul silueti; ortada Galata Kulesi, penceresinde bir kedi">
      <defs>
        <linearGradient id="z-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#161a45" />
          <stop offset=".42" stopColor="#5a3a7c" />
          <stop offset=".62" stopColor="#e0708a" />
          <stop offset=".72" stopColor="#ffb27a" />
        </linearGradient>
        <linearGradient id="z-tower" x1="0" x2="1">
          <stop offset="0" stopColor="#6e5468" />
          <stop offset=".35" stopColor="#c79a8b" />
          <stop offset=".62" stopColor="#a67c7c" />
          <stop offset="1" stopColor="#4d3c58" />
        </linearGradient>
        <linearGradient id="z-roof" x1="0" x2="1">
          <stop offset="0" stopColor="#3f3a5c" />
          <stop offset=".4" stopColor="#8a86a8" />
          <stop offset="1" stopColor="#2b2745" />
        </linearGradient>
        <radialGradient id="z-lamp" cx=".5" cy=".35" r=".8">
          <stop offset="0" stopColor="#ffe9b0" />
          <stop offset=".6" stopColor="#ffbf62" />
          <stop offset="1" stopColor="#e88a3c" />
        </radialGradient>
        <linearGradient id="z-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f59a7c" />
          <stop offset=".5" stopColor="#6b477f" />
          <stop offset="1" stopColor="#2e2a5a" />
        </linearGradient>
      </defs>
      <rect x="-1800" y="-1000" width="3600" height="2400" fill="url(#z-sky)" />
      <path d={STARS} stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".7" />
      <circle cx="860" cy="-520" r="82" fill="#ffeed2" />
      <circle cx="826" cy="-540" r="76" fill="#3b2f66" opacity=".9" />
      <g opacity=".95">
        <path d={FAR.body} fill="#6a4a80" />
        {mosque(-560, 96, 1.25)}
        {mosque(640, 92, 1.5)}
        <path d={FAR.win} fill="#ffcf8f" opacity=".55" />
      </g>
      <rect x="-1800" y="196" width="3600" height="150" fill="url(#z-sea)" />
      <path d="M-1500 238h240M-900 262h180M320 232h260M760 276h320M-420 288h200M1180 246h200" stroke="#ffd9b8" strokeWidth="3" strokeLinecap="round" opacity=".5" />
      <g transform="translate(-640 250)">
        <path d="M-110 0h220l-22 26H-92z" fill="#f4ece4" />
        <path d="M-78 0v-22H70V0zM-48-22v-18h84v18z" fill="#fff" />
        <path d="M-14-40h22v-20h-22z" fill="#d6493f" />
        <path d="M-66-14h12M-44-14h12M-22-14h12M0-14h12M22-14h12M44-14h12" stroke="#ffb65c" strokeWidth="8" />
      </g>
      {gull(-300, -250, 1.6)}
      {gull(-226, -300, 1.2)}
      {gull(330, -180, 1.4)}
      {gull(-170, -34, 0.7)}
      <path d={NEAR.body} fill="#3c2c58" />
      <path d={NEAR.win} fill="#ffc36f" opacity=".85" />

      {/* Galata Kulesi */}
      <g>
        <path d="M-118 720L-104-120H104L118 720z" fill="url(#z-tower)" />
        <path d={STONES} stroke="#3e2c40" strokeWidth="1.4" opacity=".32" fill="none" />
        <path d="M-126-120h252v-20h-252z" fill="#7d6070" />
        <path d="M-134-140h268l-6-16h-256z" fill="#c9a090" />
        <path d="M-120-156v-26M-96-156v-26M-72-156v-26M-48-156v-26M-24-156v-26M0-156v-26M24-156v-26M48-156v-26M72-156v-26M96-156v-26M120-156v-26" stroke="#4b3a56" strokeWidth="4" />
        <path d="M-126-182h252" stroke="#4b3a56" strokeWidth="5" />
        <path d="M-92-156V-262H92V-156z" fill="url(#z-tower)" />
        {[-66, -33, 0, 33, 66].map((x) => (
          <path key={x} d={`M${x - 10}-168v-52a10 11 0 0 1 20 0v52z`} fill="url(#z-lamp)" />
        ))}
        <path d="M-108-262h216l-10-14H-98z" fill="#d8b09a" />
        <path d="M-98-276L0-520 98-276z" fill="url(#z-roof)" />
        <path d="M-60-276L0-520M-20-276L0-520M24-276L0-520M64-276L0-520" stroke="#1f1b38" strokeWidth="1.6" opacity=".5" />
        <path d="M0-520v-50" stroke="#f1d8a8" strokeWidth="4" />
        <circle cx="0" cy="-536" r="7" fill="#f1d8a8" />
        <Window x={-66} y={-4} lit={false} s={0.86} />
        <Window x={66} y={-4} s={0.86} />
        <Window x={0} y={158} lit={false} />
        <Window x={-62} y={300} />
        <Window x={62} y={300} lit={false} />
        <Window x={0} y={440} />
      </g>

      {/* 8 kata saklanan ayrıntı */}
      <g>
        <path d="M-37 42V-14a37 39 0 0 1 74 0v56z" fill="#5a4356" />
        <path d="M-37 42V-14a37 39 0 0 1 74 0v56" fill="none" stroke="#e0b8a2" strokeWidth="2.6" opacity=".7" />
        <path d="M-30 37V-13a30 32 0 0 1 60 0v50z" fill="url(#z-lamp)" />
        <path d="M-30 37V-13c1-16 9-26 18-30-2 30-4 58-12 80zM30 37V-13C29-29 21-39 12-43c2 30 4 58 12 80z" fill="#b5475a" />
        <path d="M-24 34c5-20 8-44 9-72M24 34c-5-20-8-44-9-72" stroke="#7f2c40" strokeWidth="1" fill="none" />
        <path d="M0-45v15" stroke="#6b3a28" strokeWidth=".8" />
        <path d="M-7-24a7 7 0 0 1 14 0z" fill="#fff3cf" stroke="#c98a3a" strokeWidth=".7" />
        <g className="cat">
          <path className="cat-tail" d="M9 32c10 1 13-6 11-13" fill="none" stroke="#262033" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M-10 34c-3-13 1-22 8-24h5c7 3 10 12 7 24z" fill="#262033" />
          <path d="M-9.500 2l-1.200-9 6 3.600a12 12 0 0 1 9.400 0l6-3.600-1.200 9a9.600 8.600 0 0 1-19 0z" fill="#262033" transform="translate(-.2 4)" />
          <g className="cat-eyes" fill="#ffe27a">
            <ellipse cx="-4" cy="6.200" rx="2" ry="2.300" />
            <ellipse cx="4" cy="6.200" rx="2" ry="2.300" />
          </g>
          <g fill="#17121f">
            <ellipse cx="-4" cy="6.200" rx=".6" ry="1.900" />
            <ellipse cx="4" cy="6.200" rx=".6" ry="1.900" />
          </g>
          <path d="M-.9 9.300h1.800L0 10.400z" fill="#ff9aa8" />
          <path d="M-6 10.400l-7-1M-6 11.400l-7 .8M6 10.400l7-1M6 11.400l7 .8" stroke="#d9cfe6" strokeWidth=".35" />
          <path d="M-5.200 17.200q5 2.600 10 0" stroke="#e0504f" strokeWidth="1.700" fill="none" />
          <circle cx="0" cy="19.300" r="1.300" fill="#ffd45c" />
        </g>
        <path d="M-41 36h82v7h-82z" fill="#d8b09a" />
        <path d="M-41 43h82v2.400h-82z" fill="#4b3a56" />
        <g transform="translate(-22 36)">
          <path d="M-5-9H5L3.600 0h-7.200z" fill="#c8623c" />
          <path d="M0-9c-1-6-5-8-8-8 0 5 3 8 8 8zM0-9c1-7 5-9 8-9 0 6-3 9-8 9zM0-9v-11" stroke="#2f6b4a" strokeWidth=".8" fill="#4e9c68" />
          <circle cx="0" cy="-21" r="2.600" fill="#ff7f8f" />
        </g>
      </g>

      <path d={FRONT.body} fill="#1d1636" />
      <path d="M-1800 940h3600v800h-3600z" fill="#1d1636" />
      <path d={FRONT.win} fill="#ffb55e" opacity=".9" />
    </svg>
  );
}
