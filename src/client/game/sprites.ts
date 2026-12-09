import { render, svg, type SVGTemplateResult } from 'lit';

import { ART } from '../scenes.ts';

export const ROSTER: readonly SVGTemplateResult[] = [
  ART.controller,
  ART.dino,
  ART.turtle,
  ART.clock,
  ART.headphones,
  ART.robot,
  ART.pufferfish,
  ART.trophy,
  ART.chick,
  ART.kite,
  ART.bat,
  ART.owl,
  ART.drone,
  ART.hero,
  ART.plane,
  ART.ufo,
  ART.frog,
  ART.alien,
];

export const SHIP_ART = svg`
  <path class="f-sun" d="M15 36h10l-5 12z" />
  <path class="f-primary" d="M20 12l19 22v7l-19-6-19 6v-7z" />
  <path class="f-metal" d="M20 0q9 10 9 25v11h-18v-11q0-15 9-25z" />
  <ellipse class="f-glow" cx="20" cy="19" rx="4.5" ry="7" />
  <rect class="f-red" x="17" y="31" width="6" height="4" rx="1.5" />
`;

export const BOSS_BOX = { x: 0, y: 0, w: 200, h: 300 } as const;

export const BOSS_ART = svg`
  <rect class="f-dog" x="52" y="-40" width="96" height="230" rx="48" />
  <path class="f-primary2" d="M100 0l-9 16h18zM100 30l-9 16h18zM100 60l-9 16h18zM100 90l-9 16h18zM100 120l-9 16h18z" />
  <ellipse class="f-dog2" cx="40" cy="198" rx="20" ry="30" />
  <ellipse class="f-dog2" cx="160" cy="198" rx="20" ry="30" />
  <rect class="f-red" x="56" y="160" width="88" height="14" rx="7" />
  <circle class="f-sun" cx="100" cy="180" r="8" />
  <ellipse class="f-dog" cx="100" cy="226" rx="64" ry="56" />
  <ellipse class="f-dog2" cx="36" cy="236" rx="18" ry="48" transform="rotate(14 36 236)" />
  <ellipse class="f-dog2" cx="164" cy="236" rx="18" ry="48" transform="rotate(-14 164 236)" />
  <ellipse class="f-dog" cx="100" cy="266" rx="34" ry="28" />
  <ellipse class="f-trunk2" cx="100" cy="272" rx="26" ry="20" />
  <ellipse class="f-ink" cx="100" cy="256" rx="13" ry="8" />
  <path class="s-ink" d="M86 282q14 9 28 0" />
  <circle class="f-cloud" cx="76" cy="212" r="12" />
  <circle class="f-cloud" cx="124" cy="212" r="12" />
  <circle class="f-red" cx="78" cy="214" r="6" />
  <circle class="f-red" cx="122" cy="214" r="6" />
  <path class="s-ink" d="M58 192l28 10M142 192l-28 10" />
`;

export interface Sprite {
  readonly image: CanvasImageSource;
  readonly w: number;
  readonly h: number;
}

export interface Rendered {
  readonly sprite: Sprite;
  readonly colors: readonly string[];
}

const NS = 'http://www.w3.org/2000/svg';
const PAINT = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
] as const;

const isPaint = (v: string): boolean => v !== '' && v !== 'none' && !v.startsWith('rgba(0, 0, 0, 0)');

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export async function rasterize(
  art: SVGTemplateResult,
  host: Element | ShadowRoot,
  size: number,
  density: number,
  box?: Box,
): Promise<Rendered> {
  const holder = document.createElementNS(NS, 'svg');
  holder.setAttribute('class', 'measure');
  const g = document.createElementNS(NS, 'g');
  holder.append(g);
  host.append(holder);
  try {
    render(art, g);
    const colors = new Set<string>();
    for (const el of g.querySelectorAll('*')) {
      const style = getComputedStyle(el);
      for (const prop of PAINT) {
        const value = style.getPropertyValue(prop);
        if (value) el.setAttribute(prop, value);
      }
      el.removeAttribute('class');
      const fill = style.getPropertyValue('fill');
      if (el.tagName !== 'g' && isPaint(fill)) colors.add(fill);
    }
    const measured = g.getBBox();
    const pad = 3;
    const area = box ?? {
      x: measured.x - pad,
      y: measured.y - pad,
      w: measured.width + pad * 2,
      h: measured.height + pad * 2,
    };
    const scale = size / Math.max(area.w, area.h);
    const w = area.w * scale;
    const h = area.h * scale;
    const cw = Math.ceil(w * density);
    const ch = Math.ceil(h * density);
    const markup = new XMLSerializer().serializeToString(g);
    const doc = `<svg xmlns="${NS}" viewBox="${area.x} ${area.y} ${area.w} ${area.h}" width="${cw}" height="${ch}">${markup}</svg>`;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(doc)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    canvas.getContext('2d')?.drawImage(image, 0, 0, cw, ch);
    return { sprite: { image: canvas, w, h }, colors: [...colors] };
  } finally {
    holder.remove();
  }
}
