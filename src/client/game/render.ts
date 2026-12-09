import {
  BOSS,
  ENERGY_PARTICLE,
  FIELD,
  SHIP_PARTICLE,
  SHIP_Y,
  SPARK_PARTICLE,
  laserSpread,
  type Game,
} from './engine.ts';
import type { Rendered, Sprite } from './sprites.ts';

export interface Palette {
  readonly space: string;
  readonly star: string;
  readonly shot: string;
  readonly enemyShot: string;
  readonly enemyCore: string;
  readonly energy: string;
  readonly laser: string;
  readonly laserCore: string;
}

export interface Assets {
  readonly enemies: readonly Rendered[];
  readonly ship: Rendered;
  readonly boss: Rendered;
  readonly palette: Palette;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly ox: number;
  readonly oy: number;
}

export function viewport(width: number, height: number): Viewport {
  const scale = Math.min(width / FIELD.w, height / FIELD.h);
  return { width, height, scale, ox: (width - FIELD.w * scale) / 2, oy: (height - FIELD.h * scale) / 2 };
}

export interface Star {
  readonly x: number;
  readonly y: number;
  readonly speed: number;
  readonly size: number;
}

export const makeStars = (count: number, rand: () => number): Star[] =>
  Array.from({ length: count }, () => ({
    x: rand(),
    y: rand(),
    speed: 0.02 + rand() * 0.08,
    size: 0.6 + rand() * 1.6,
  }));

function drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.drawImage(s.image, x - s.w / 2, y - s.h / 2, s.w, s.h);
  ctx.globalAlpha = 1;
}

function particleColor(a: Assets, kind: number, tone: number): string {
  if (kind === SHIP_PARTICLE) return pickColor(a.ship.colors, tone, a.palette.shot);
  if (kind === SPARK_PARTICLE) return a.palette.shot;
  if (kind === ENERGY_PARTICLE) return tone % 2 ? a.palette.energy : a.palette.laserCore;
  return pickColor(a.enemies[kind]?.colors ?? [], tone, a.palette.star);
}

const pickColor = (colors: readonly string[], tone: number, fallback: string): string =>
  colors.length ? (colors[tone % colors.length] ?? fallback) : fallback;

function drawStars(ctx: CanvasRenderingContext2D, v: Viewport, stars: readonly Star[], time: number, a: Assets): void {
  ctx.fillStyle = a.palette.star;
  for (const s of stars) {
    const y = ((s.y + time * s.speed) % 1) * v.height;
    ctx.globalAlpha = 0.35 + s.size / 3;
    ctx.fillRect(s.x * v.width, y, s.size, s.size * 2);
  }
  ctx.globalAlpha = 1;
}

function beam(
  ctx: CanvasRenderingContext2D,
  cx: number,
  top: number,
  mouth: number,
  spread: number,
  v: Viewport,
): void {
  const left = -v.ox / v.scale;
  const right = (v.width - v.ox) / v.scale;
  const bottom = (v.height - v.oy) / v.scale;
  const flare = SHIP_Y - 40;
  ctx.beginPath();
  ctx.moveTo(cx - mouth, top);
  ctx.lineTo(cx + mouth, top);
  ctx.lineTo(cx + mouth + (right - cx - mouth) * spread, flare);
  ctx.lineTo(cx + mouth + (right - cx - mouth) * spread, bottom);
  ctx.lineTo(cx - mouth - (cx - mouth - left) * spread, bottom);
  ctx.lineTo(cx - mouth - (cx - mouth - left) * spread, flare);
  ctx.closePath();
  ctx.fill();
}

function drawBoss(ctx: CanvasRenderingContext2D, g: Game, a: Assets, v: Viewport): void {
  const boss = g.boss;
  if (!boss) return;
  const cx = FIELD.w / 2;
  ctx.drawImage(a.boss.sprite.image, cx - BOSS.w / 2, boss.y, BOSS.w, BOSS.h);
  const mouthY = boss.y + BOSS.mouthY;
  if (g.phase === 'charge' || g.phase === 'laser') {
    const r = 6 + boss.charge * 34 + Math.sin(g.time * 30) * 2;
    const glow = ctx.createRadialGradient(cx, mouthY, 0, cx, mouthY, r * 2);
    glow.addColorStop(0, a.palette.laserCore);
    glow.addColorStop(0.35, a.palette.energy);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, mouthY, r * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (g.phase === 'laser' || g.phase === 'fallen') {
    const fade = g.phase === 'fallen' ? Math.max(0, 1 - g.phaseT / 0.6) : 1;
    if (fade <= 0) return;
    const spread = laserSpread(boss.laser);
    const flicker = 0.92 + Math.sin(g.time * 40) * 0.08;
    ctx.globalAlpha = fade;
    ctx.fillStyle = a.palette.laser;
    beam(ctx, cx, mouthY, 22 * flicker, spread * flicker, v);
    ctx.fillStyle = a.palette.laserCore;
    beam(ctx, cx, mouthY, 10 * flicker, spread * 0.55 * flicker, v);
    ctx.globalAlpha = 1;
  }
}

function drawWalls(ctx: CanvasRenderingContext2D, g: Game, a: Assets): void {
  const sides = [
    [0, g.wall.left, 1],
    [FIELD.w, g.wall.right, -1],
  ] as const;
  for (const [x, level, inward] of sides) {
    if (level <= 0) continue;
    const glow = ctx.createLinearGradient(x, 0, x + inward * 28, 0);
    glow.addColorStop(0, a.palette.energy);
    glow.addColorStop(1, 'transparent');
    for (let k = -6; k <= 6; k++) {
      const y = SHIP_Y + k * 20 + ((g.time * 40) % 20);
      ctx.globalAlpha = Math.min(1, level * 1.3) * (1 - Math.abs(k) / 7);
      ctx.fillStyle = glow;
      ctx.fillRect(inward > 0 ? x : x - 28, y - 9, 28, 17);
      ctx.fillStyle = a.palette.laserCore;
      ctx.fillRect(inward > 0 ? x : x - 3.5, y - 9, 3.5, 17);
    }
  }
  ctx.globalAlpha = 1;
}

export const recoil = (g: Game): number => (g.wall.left - g.wall.right) * 4;

export function draw(
  ctx: CanvasRenderingContext2D,
  g: Game,
  v: Viewport,
  dpr: number,
  stars: readonly Star[],
  a: Assets,
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = a.palette.space;
  ctx.fillRect(0, 0, v.width, v.height);
  drawStars(ctx, v, stars, g.time, a);

  ctx.setTransform(dpr * v.scale, 0, 0, dpr * v.scale, dpr * v.ox, dpr * v.oy);
  drawBoss(ctx, g, a, v);

  for (const e of g.enemies) {
    const art = a.enemies[e.kind];
    if (art) drawSprite(ctx, art.sprite, e.x, e.y);
  }

  ctx.fillStyle = a.palette.shot;
  for (const s of g.shots) ctx.fillRect(s.x - 1.5, s.y - 7, 3, 14);

  for (const s of g.enemyShots) {
    ctx.fillStyle = a.palette.enemyShot;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = a.palette.enemyCore;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWalls(ctx, g, a);
  if (g.ship.alive) drawSprite(ctx, a.ship.sprite, g.ship.x + recoil(g), SHIP_Y);

  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = particleColor(a, p.kind, p.tone);
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}
