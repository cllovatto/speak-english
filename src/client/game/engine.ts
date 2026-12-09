export const FIELD = { w: 400, h: 600 } as const;
export const SHIP_Y = FIELD.h - 56;
export const SHIP_HIT_RADIUS = 8;
export const ENEMY_RADIUS = 16;
export const MAX_SHOTS = 4;
export const WALL_MARGIN = 18;
export const BOSS = { w: 300, h: 450, mouthY: 426 } as const;

export const TIMING = {
  banner: 1.8,
  dead: 1.4,
  warning: 1.8,
  alert: 4.2,
  bossEnter: 2.4,
  charge: 14,
  laser: 1.4,
  laserKill: 0.35,
  fallen: 2.4,
  shotCooldown: 0.22,
  enter: 1.8,
  dive: 2.4,
  return: 1.1,
} as const;

export type Pattern = 'aimed' | 'spread' | 'burst' | 'rain' | 'ring' | 'wave';

export interface WavePlan {
  readonly rows: readonly { readonly kind: number; readonly pattern: Pattern }[];
  readonly cols: number;
  readonly fireEvery: number;
  readonly diveEvery: number;
}

export const WAVES: readonly WavePlan[] = [
  {
    cols: 4,
    fireEvery: 1.4,
    diveEvery: 5,
    rows: [
      { kind: 0, pattern: 'rain' },
      { kind: 3, pattern: 'aimed' },
      { kind: 4, pattern: 'rain' },
    ],
  },
  {
    cols: 5,
    fireEvery: 1.2,
    diveEvery: 4.2,
    rows: [
      { kind: 8, pattern: 'aimed' },
      { kind: 9, pattern: 'wave' },
      { kind: 7, pattern: 'spread' },
    ],
  },
  {
    cols: 5,
    fireEvery: 1,
    diveEvery: 3.6,
    rows: [
      { kind: 1, pattern: 'spread' },
      { kind: 6, pattern: 'burst' },
      { kind: 16, pattern: 'wave' },
      { kind: 14, pattern: 'aimed' },
    ],
  },
  {
    cols: 6,
    fireEvery: 0.9,
    diveEvery: 3.2,
    rows: [
      { kind: 10, pattern: 'ring' },
      { kind: 11, pattern: 'aimed' },
      { kind: 12, pattern: 'burst' },
      { kind: 2, pattern: 'wave' },
    ],
  },
  {
    cols: 6,
    fireEvery: 0.75,
    diveEvery: 2.6,
    rows: [
      { kind: 15, pattern: 'ring' },
      { kind: 17, pattern: 'spread' },
      { kind: 5, pattern: 'burst' },
      { kind: 13, pattern: 'aimed' },
    ],
  },
];

export const WAVE_COUNT = WAVES.length;

export type Phase =
  'banner' | 'wave' | 'dead' | 'over' | 'warning' | 'alert' | 'bossEnter' | 'charge' | 'laser' | 'fallen' | 'end';

type Path = readonly [number, number, number, number, number, number, number, number];

export interface Enemy {
  readonly id: number;
  readonly kind: number;
  readonly pattern: Pattern;
  readonly homeX: number;
  readonly homeY: number;
  x: number;
  y: number;
  mode: 'enter' | 'home' | 'dive' | 'return';
  t: number;
  delay: number;
  path: Path;
  fired: boolean;
}

export interface Shot {
  x: number;
  y: number;
}

export interface EnemyShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wobble: number;
  t: number;
}

export const SHIP_PARTICLE = -1;
export const SPARK_PARTICLE = -2;
export const ENERGY_PARTICLE = -3;

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly max: number;
  readonly size: number;
  readonly kind: number;
  readonly tone: number;
}

export interface Boss {
  y: number;
  charge: number;
  laser: number;
}

export interface Game {
  seed: number;
  phase: Phase;
  phaseT: number;
  wave: number;
  time: number;
  ship: { x: number; alive: boolean };
  cooldown: number;
  shots: Shot[];
  enemyShots: EnemyShot[];
  enemies: Enemy[];
  particles: Particle[];
  bursts: { at: number; id: number }[];
  boss: Boss | null;
  nextFire: number;
  nextDive: number;
  nextId: number;
  events: GameEvent[];
  wall: { left: number; right: number; touching: -1 | 0 | 1 };
}

export type GameEvent = 'shot' | 'enemyShot' | 'kill' | 'shipHit' | 'fizzle' | 'wall';

export interface Input {
  readonly x: number | null;
  readonly fire: boolean;
}

export const NO_INPUT: Input = { x: null, fire: false };

export function random(g: Game): number {
  let t = (g.seed = (g.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function newGame(seed: number): Game {
  return {
    seed,
    phase: 'banner',
    phaseT: 0,
    wave: 0,
    time: 0,
    ship: { x: FIELD.w / 2, alive: true },
    cooldown: 0,
    shots: [],
    enemyShots: [],
    enemies: [],
    particles: [],
    bursts: [],
    boss: null,
    nextFire: 2,
    nextDive: 3,
    nextId: 1,
    events: [],
    wall: { left: 0, right: 0, touching: 0 },
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function bezier(p: Path, u: number): { x: number; y: number } {
  const v = 1 - u;
  const a = v * v * v;
  const b = 3 * v * v * u;
  const c = 3 * v * u * u;
  const d = u * u * u;
  return { x: a * p[0] + b * p[2] + c * p[4] + d * p[6], y: a * p[1] + b * p[3] + c * p[5] + d * p[7] };
}

export const formationOffset = (time: number): number => Math.sin(time * 0.7) * 22;

const durationOf = (mode: Enemy['mode']): number =>
  mode === 'enter' ? TIMING.enter : mode === 'dive' ? TIMING.dive : TIMING.return;

export function spawnWave(g: Game): void {
  const plan = WAVES[g.wave];
  if (!plan) return;
  g.enemies = [];
  plan.rows.forEach((row, r) => {
    const side = r % 2 === 0 ? -1 : 1;
    for (let c = 0; c < plan.cols; c++) {
      const homeX = FIELD.w / 2 + (c - (plan.cols - 1) / 2) * 52;
      const homeY = 70 + r * 44;
      const path: Path = [
        FIELD.w / 2 + side * 60,
        -40,
        FIELD.w / 2 + side * 220,
        260,
        FIELD.w / 2 - side * 160,
        340,
        homeX,
        homeY,
      ];
      g.enemies.push({
        id: g.nextId++,
        kind: row.kind,
        pattern: row.pattern,
        homeX,
        homeY,
        x: path[0],
        y: path[1],
        mode: 'enter',
        t: 0,
        delay: r * 0.45 + c * 0.12,
        path,
        fired: false,
      });
    }
  });
  g.nextFire = 2 + plan.fireEvery;
  g.nextDive = 3 + plan.diveEvery;
}

function shoot(g: Game, x: number, y: number, angle: number, speed: number, wobble = 0): void {
  g.events.push('enemyShot');
  g.enemyShots.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, wobble, t: 0 });
}

const aimAt = (g: Game, e: Pick<Enemy, 'x' | 'y'>): number => Math.atan2(SHIP_Y - e.y, g.ship.x - e.x);

export function fire(g: Game, e: Enemy): void {
  const aim = aimAt(g, e);
  switch (e.pattern) {
    case 'aimed':
      shoot(g, e.x, e.y, aim, 170);
      break;
    case 'spread':
      for (const d of [-0.32, 0, 0.32]) shoot(g, e.x, e.y, aim + d, 150);
      break;
    case 'burst':
      shoot(g, e.x, e.y, aim, 190);
      g.bursts.push({ at: g.time + 0.14, id: e.id }, { at: g.time + 0.28, id: e.id });
      break;
    case 'rain':
      shoot(g, e.x, e.y, Math.PI / 2, 210);
      break;
    case 'ring':
      for (let k = 0; k < 8; k++) shoot(g, e.x, e.y, (k * Math.PI) / 4 + g.time, 115);
      break;
    case 'wave':
      shoot(g, e.x, e.y, Math.PI / 2, 140, 90);
      break;
  }
}

export function explode(g: Game, x: number, y: number, kind: number, count: number, speed = 220): void {
  for (let i = 0; i < count; i++) {
    const a = random(g) * Math.PI * 2;
    const s = speed * (0.2 + random(g) * 0.8);
    const max = 0.5 + random(g) * 0.6;
    g.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: max,
      max,
      size: 1.5 + random(g) * 2.5,
      kind,
      tone: Math.floor(random(g) * 8),
    });
  }
}

function enter(g: Game, phase: Phase): void {
  g.phase = phase;
  g.phaseT = 0;
}

function destroyShip(g: Game): void {
  if (!g.ship.alive) return;
  g.ship.alive = false;
  explode(g, g.ship.x, SHIP_Y, SHIP_PARTICLE, 70, 260);
  g.events.push('shipHit');
}

function kill(g: Game, e: Enemy): void {
  explode(g, e.x, e.y, e.kind, 32);
  g.events.push('kill');
  g.enemies = g.enemies.filter((o) => o !== e);
}

const canFly = (g: Game): boolean => g.ship.alive && g.phase !== 'over' && g.phase !== 'end';

const canShoot = (g: Game): boolean =>
  g.ship.alive && (g.phase === 'wave' || g.phase === 'bossEnter' || g.phase === 'charge' || g.phase === 'laser');

function moveShip(g: Game, input: Input, dt: number): void {
  g.wall.left = Math.max(0, g.wall.left - dt * 2.5);
  g.wall.right = Math.max(0, g.wall.right - dt * 2.5);
  if (!canFly(g) || input.x === null) {
    g.wall.touching = 0;
    return;
  }
  const target = clamp(input.x, WALL_MARGIN, FIELD.w - WALL_MARGIN);
  g.ship.x += (target - g.ship.x) * Math.min(1, dt * 16);
  const left = input.x < WALL_MARGIN && g.ship.x - WALL_MARGIN < 1.5;
  const right = input.x > FIELD.w - WALL_MARGIN && FIELD.w - WALL_MARGIN - g.ship.x < 1.5;
  touchWall(g, left ? -1 : right ? 1 : 0);
}

export const WALL_GLOW = 0.45;

function touchWall(g: Game, side: -1 | 0 | 1): void {
  const was = g.wall.touching;
  g.wall.touching = side;
  if (side === 0) return;
  const key = side < 0 ? 'left' : 'right';
  if (was === side) {
    g.wall[key] = Math.max(g.wall[key], WALL_GLOW);
    return;
  }
  g.wall[key] = 1;
  g.events.push('wall');
  explode(g, side < 0 ? 0 : FIELD.w, SHIP_Y, SPARK_PARTICLE, 12, 160);
}

function moveShots(g: Game, input: Input, dt: number): void {
  g.cooldown = Math.max(0, g.cooldown - dt);
  if (input.fire && canShoot(g) && g.cooldown === 0 && g.shots.length < MAX_SHOTS) {
    g.shots.push({ x: g.ship.x, y: SHIP_Y - 18 });
    g.events.push('shot');
    g.cooldown = TIMING.shotCooldown;
  }
  for (const s of g.shots) s.y -= 560 * dt;
  g.shots = g.shots.filter((s) => s.y > -20);
}

function moveEnemies(g: Game, dt: number): void {
  const offset = formationOffset(g.time);
  for (const e of g.enemies) {
    if (e.mode === 'home') {
      e.x = e.homeX + offset;
      e.y = e.homeY + Math.sin(g.time * 3 + e.id) * 2;
      continue;
    }
    e.t += dt;
    const u = clamp((e.t - e.delay) / durationOf(e.mode), 0, 1);
    const p = bezier(e.path, u);
    const blend = e.mode === 'dive' ? 0 : u;
    e.x = p.x + offset * blend;
    e.y = p.y;
    if (e.mode === 'dive' && !e.fired && u >= 0.35) {
      e.fired = true;
      fire(g, e);
    }
    if (u < 1) continue;
    if (e.mode === 'dive') {
      e.mode = 'return';
      e.t = 0;
      e.delay = 0;
      e.path = [e.homeX, -40, e.homeX, 20, e.homeX, e.homeY - 30, e.homeX, e.homeY];
    } else {
      e.mode = 'home';
    }
  }
}

function dive(g: Game, e: Enemy): void {
  const side = e.x < g.ship.x ? 1 : -1;
  e.mode = 'dive';
  e.t = 0;
  e.delay = 0;
  e.fired = false;
  e.path = [e.x, e.y, e.x - side * 90, e.y - 50, g.ship.x, FIELD.h * 0.55, g.ship.x + side * 40, FIELD.h + 50];
}

function pick(g: Game, from: readonly Enemy[]): Enemy | undefined {
  return from[Math.floor(random(g) * from.length)];
}

function attack(g: Game, dt: number): void {
  const plan = WAVES[g.wave];
  if (!plan || g.phase !== 'wave' || !g.ship.alive) return;
  const home = g.enemies.filter((e) => e.mode === 'home');
  g.nextFire -= dt;
  if (g.nextFire <= 0) {
    const e = pick(g, home);
    if (e) fire(g, e);
    g.nextFire = plan.fireEvery * (0.6 + random(g) * 0.8);
  }
  g.nextDive -= dt;
  if (g.nextDive <= 0) {
    const diving = g.enemies.filter((e) => e.mode === 'dive').length;
    const e = diving < 2 ? pick(g, home) : undefined;
    if (e) dive(g, e);
    g.nextDive = plan.diveEvery * (0.6 + random(g) * 0.8);
  }
  const due = g.bursts.filter((b) => b.at <= g.time);
  g.bursts = g.bursts.filter((b) => b.at > g.time);
  for (const b of due) {
    const e = g.enemies.find((o) => o.id === b.id);
    if (e) shoot(g, e.x, e.y, aimAt(g, e), 190);
  }
}

function moveEnemyShots(g: Game, dt: number): void {
  for (const s of g.enemyShots) {
    s.t += dt;
    s.x += (s.vx + s.wobble * Math.cos(s.t * 6)) * dt;
    s.y += s.vy * dt;
  }
  g.enemyShots = g.enemyShots.filter((s) => s.y > -30 && s.y < FIELD.h + 30 && s.x > -30 && s.x < FIELD.w + 30);
}

const near = (ax: number, ay: number, bx: number, by: number, r: number): boolean =>
  (ax - bx) ** 2 + (ay - by) ** 2 < r * r;

function collide(g: Game): void {
  for (const s of [...g.shots]) {
    const hit = g.enemies.find((e) => near(s.x, s.y, e.x, e.y, ENEMY_RADIUS + 3));
    if (!hit) continue;
    kill(g, hit);
    g.shots = g.shots.filter((o) => o !== s);
  }
  if (!g.ship.alive || g.phase !== 'wave') return;
  const shotHit = g.enemyShots.some((s) => near(s.x, s.y, g.ship.x, SHIP_Y, SHIP_HIT_RADIUS + 4));
  const rammed = g.enemies.find((e) => near(e.x, e.y, g.ship.x, SHIP_Y, ENEMY_RADIUS + 10));
  if (rammed) kill(g, rammed);
  if (shotHit || rammed) {
    destroyShip(g);
    enter(g, 'dead');
  }
}

export const insideBoss = (boss: Boss, x: number, y: number): boolean =>
  Math.abs(x - FIELD.w / 2) < BOSS.w / 2 && y < boss.y + BOSS.h - 10;

function bossFight(g: Game): void {
  const boss = g.boss;
  if (!boss) return;
  for (const s of [...g.shots]) {
    if (!insideBoss(boss, s.x, s.y)) continue;
    explode(g, s.x, s.y, SPARK_PARTICLE, 5, 90);
    g.events.push('fizzle');
    g.shots = g.shots.filter((o) => o !== s);
  }
  if (g.phase === 'bossEnter') {
    const u = clamp(g.phaseT / TIMING.bossEnter, 0, 1);
    boss.y = -BOSS.h + BOSS.h * (1 - (1 - u) ** 3);
  }
  if (g.phase === 'charge') {
    boss.charge = clamp(g.phaseT / TIMING.charge, 0, 1);
    const count = boss.charge > 0.5 ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const a = random(g) * Math.PI * 2;
      const r = 90 + random(g) * 70;
      const life = 0.5;
      g.particles.push({
        x: FIELD.w / 2 + Math.cos(a) * r,
        y: boss.y + BOSS.mouthY + Math.sin(a) * r,
        vx: (-Math.cos(a) * r) / life,
        vy: (-Math.sin(a) * r) / life,
        life,
        max: life,
        size: 1.5 + random(g) * 2,
        kind: ENERGY_PARTICLE,
        tone: Math.floor(random(g) * 8),
      });
    }
  }
  if (g.phase === 'laser') {
    boss.laser = g.phaseT;
    if (g.phaseT >= TIMING.laserKill) destroyShip(g);
  }
}

export const laserSpread = (laser: number): number => clamp(laser / TIMING.laserKill, 0, 1);

function moveParticles(g: Game, dt: number): void {
  for (const p of g.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind !== ENERGY_PARTICLE) {
      p.vx *= 1 - dt * 1.5;
      p.vy = p.vy * (1 - dt * 1.5) + 60 * dt;
    }
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  if (g.particles.length > 1600) g.particles.splice(0, g.particles.length - 1600);
}

function advance(g: Game): void {
  switch (g.phase) {
    case 'banner':
      if (g.phaseT >= TIMING.banner) {
        enter(g, 'wave');
        spawnWave(g);
      }
      break;
    case 'wave':
      if (g.enemies.length > 0) break;
      g.enemyShots = [];
      g.bursts = [];
      if (g.wave < WAVE_COUNT - 1) {
        g.wave++;
        enter(g, 'banner');
      } else {
        enter(g, 'warning');
      }
      break;
    case 'dead':
      if (g.phaseT >= TIMING.dead) enter(g, 'over');
      break;
    case 'warning':
      if (g.phaseT >= TIMING.warning) enter(g, 'alert');
      break;
    case 'alert':
      if (g.phaseT >= TIMING.alert) {
        g.boss = { y: -BOSS.h, charge: 0, laser: 0 };
        enter(g, 'bossEnter');
      }
      break;
    case 'bossEnter':
      if (g.phaseT >= TIMING.bossEnter) enter(g, 'charge');
      break;
    case 'charge':
      if (g.phaseT >= TIMING.charge) enter(g, 'laser');
      break;
    case 'laser':
      if (g.phaseT >= TIMING.laser) enter(g, 'fallen');
      break;
    case 'fallen':
      if (g.phaseT >= TIMING.fallen) enter(g, 'end');
      break;
    case 'over':
    case 'end':
      break;
  }
}

export function step(g: Game, input: Input, dt: number): void {
  g.events = [];
  g.time += dt;
  g.phaseT += dt;
  moveShip(g, input, dt);
  moveShots(g, input, dt);
  moveEnemies(g, dt);
  attack(g, dt);
  moveEnemyShots(g, dt);
  collide(g);
  bossFight(g);
  moveParticles(g, dt);
  advance(g);
}
