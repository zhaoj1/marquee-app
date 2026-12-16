import { useId } from 'react';
import type { MovieBase } from '../types';

// Stand-in for the real poster at image_bucket: a drawn scene per movie.
// Swap the <svg> for <img src={signedUrl(movie.image_bucket)} /> once posters live in S3.
interface Palette { sky: [string, string]; sun: string; hill: [string, string]; sx: number; sy: number; r: number }

const PALETTES: Record<string, Palette> = {
  's3://marquee-posters/night-harbor.jpg': { sky: ['#0f2a4a', '#e86a3a'], sun: '#ffd27a', hill: ['#2b1f45', '#1b1430'], sx: 140, sy: 150, r: 34 },
  's3://marquee-posters/glass-orchard.jpg': { sky: ['#f4b6c2', '#fde8c8'], sun: '#fff6e0', hill: ['#6b8f5e', '#3f5f3a'], sx: 60, sy: 110, r: 28 },
  's3://marquee-posters/red-comet.jpg': { sky: ['#120a2a', '#5a1a6a'], sun: '#ff5a3c', hill: ['#24123d', '#0c0718'], sx: 150, sy: 80, r: 22 },
  's3://marquee-posters/paper-kingdoms.jpg': { sky: ['#ffe3a3', '#ffb36b'], sun: '#ffffff', hill: ['#c0563a', '#7a2a2a'], sx: 100, sy: 95, r: 40 },
  's3://marquee-posters/low-tide.jpg': { sky: ['#9fd3e6', '#e9f4f7'], sun: '#ffffff', hill: ['#2f6f8a', '#1d4a5e'], sx: 50, sy: 70, r: 26 },
  's3://marquee-posters/saturns-children.jpg': { sky: ['#0b2238', '#3a8fb7'], sun: '#f1e4c3', hill: ['#0e1a2a', '#06101a'], sx: 120, sy: 120, r: 46 },
};

// Any movie added later still gets a stable, distinct poster.
function fromKey(key: string): Palette {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return {
    sky: [`hsl(${hue} 55% 16%)`, `hsl(${(hue + 40) % 360} 70% 55%)`],
    sun: `hsl(${(hue + 180) % 360} 90% 82%)`,
    hill: [`hsl(${hue} 40% 14%)`, `hsl(${hue} 45% 8%)`],
    sx: 50 + (h % 100), sy: 70 + (h % 60), r: 22 + (h % 22),
  };
}

interface Props { movie: Pick<MovieBase, 'name' | 'image_bucket'>; big?: boolean; label?: boolean }

export function Poster({ movie, big = false, label = true }: Props) {
  const gid = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const p = PALETTES[movie.image_bucket] ?? fromKey(movie.image_bucket);
  return (
    <div className={big ? 'poster big' : 'poster'}>
      <svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Poster for ${movie.name}`}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.sky[0]} />
            <stop offset="1" stopColor={p.sky[1]} />
          </linearGradient>
        </defs>
        <rect width="200" height="300" fill={`url(#${gid})`} />
        <circle cx={p.sx} cy={p.sy} r={p.r + 10} fill={p.sun} opacity={0.25} />
        <circle cx={p.sx} cy={p.sy} r={p.r} fill={p.sun} />
        <path d="M0 205 C40 170 85 200 125 178 S180 158 200 172 V300 H0Z" fill={p.hill[0]} />
        <path d="M0 240 C60 214 120 246 200 222 V300 H0Z" fill={p.hill[1]} />
      </svg>
      {label && <span className="pt">{movie.name}</span>}
    </div>
  );
}
