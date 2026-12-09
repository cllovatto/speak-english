import { describe, expect, test } from 'bun:test';

import {
  BOSS,
  ENEMY_RADIUS,
  FIELD,
  MAX_SHOTS,
  NO_INPUT,
  SHIP_PARTICLE,
  SHIP_Y,
  SPARK_PARTICLE,
  TIMING,
  WALL_GLOW,
  WALL_MARGIN,
  WAVES,
  WAVE_COUNT,
  fire,
  newGame,
  spawnWave,
  step,
  type Enemy,
  type Game,
  type Input,
  type Pattern,
} from '../../src/client/game/engine.ts';
import { ROSTER } from '../../src/client/game/sprites.ts';

const DT = 1 / 60;

function run(g: Game, seconds: number, input: Input = NO_INPUT): void {
  for (let t = 0; t < seconds; t += DT) step(g, input, DT);
}

function runUntil(g: Game, done: (g: Game) => boolean, input: Input = NO_INPUT, limit = 60): void {
  for (let t = 0; t < limit && !done(g); t += DT) step(g, input, DT);
  if (!done(g)) throw new Error(`still in ${g.phase} after ${limit}s`);
}

function inWave(wave: number): Game {
  const g = newGame(7);
  g.wave = wave;
  runUntil(g, (s) => s.phase === 'wave');
  return g;
}

function settled(g: Game): void {
  runUntil(g, (s) => s.enemies.every((e) => e.mode === 'home'));
}

const enemy = (g: Game, pattern: Pattern): Enemy => {
  const e = g.enemies[0]!;
  return { ...e, pattern, x: FIELD.w / 2, y: 100 };
};

describe('the waves', () => {
  test('there are five, each with at least three different characters', () => {
    expect(WAVE_COUNT).toBe(5);
    for (const plan of WAVES) expect(new Set(plan.rows.map((r) => r.kind)).size).toBeGreaterThanOrEqual(3);
  });

  test('every character of the roster appears, and nothing outside it', () => {
    const kinds = WAVES.flatMap((w) => w.rows.map((r) => r.kind));
    expect(new Set(kinds).size).toBe(ROSTER.length);
    expect(Math.max(...kinds)).toBeLessThan(ROSTER.length);
  });

  test('each wave mixes its shooting patterns, and all six are used', () => {
    for (const plan of WAVES) expect(new Set(plan.rows.map((r) => r.pattern)).size).toBeGreaterThanOrEqual(2);
    expect(new Set(WAVES.flatMap((w) => w.rows.map((r) => r.pattern)))).toEqual(
      new Set(['aimed', 'spread', 'burst', 'rain', 'ring', 'wave']),
    );
  });

  test('later waves are bigger and attack more often', () => {
    const sizes = WAVES.map((w) => w.rows.length * w.cols);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(WAVES.at(-1)!.fireEvery).toBeLessThan(WAVES[0]!.fireEvery);
    expect(WAVES.at(-1)!.diveEvery).toBeLessThan(WAVES[0]!.diveEvery);
  });

  test('a wave starts with its banner, then the enemies fly into formation', () => {
    const g = newGame(1);
    expect(g.phase).toBe('banner');
    expect(g.enemies).toEqual([]);
    run(g, TIMING.banner + DT);
    expect(g.phase).toBe('wave');
    expect(g.enemies).toHaveLength(WAVES[0]!.rows.length * WAVES[0]!.cols);
    settled(g);
    for (const e of g.enemies) {
      expect(Math.abs(e.y - e.homeY)).toBeLessThan(3);
      expect(e.x).toBeGreaterThan(0);
      expect(e.x).toBeLessThan(FIELD.w);
    }
  });

  test('clearing a wave brings the next one', () => {
    const g = inWave(0);
    g.enemies = [];
    step(g, NO_INPUT, DT);
    expect(g.phase).toBe('banner');
    expect(g.wave).toBe(1);
  });
});

describe('the ship', () => {
  test('follows the pointer and stays on the field', () => {
    const g = inWave(0);
    run(g, 0.5, { x: 300, fire: false });
    expect(g.ship.x).toBeCloseTo(300, 0);
    run(g, 0.5, { x: -500, fire: false });
    expect(g.ship.x).toBeGreaterThan(0);
  });

  test('shoots while the button is held, a few shots at a time', () => {
    const g = inWave(0);
    step(g, { x: null, fire: true }, DT);
    expect(g.shots).toHaveLength(1);
    step(g, { x: null, fire: true }, DT);
    expect(g.shots).toHaveLength(1);
    run(g, 2, { x: null, fire: true });
    expect(g.shots.length).toBeLessThanOrEqual(MAX_SHOTS);
    run(g, 0.5, NO_INPUT);
    expect(g.shots.length).toBeLessThan(MAX_SHOTS);
  });

  test('does not shoot during the banner', () => {
    const g = newGame(1);
    run(g, 0.5, { x: null, fire: true });
    expect(g.shots).toEqual([]);
  });

  test('a hit enemy explodes into many particles', () => {
    const g = inWave(0);
    settled(g);
    const target = g.enemies[0]!;
    g.shots.push({ x: target.x, y: target.y + 4 });
    const before = g.enemies.length;
    step(g, NO_INPUT, 0.001);
    expect(g.enemies).toHaveLength(before - 1);
    expect(g.particles.filter((p) => p.kind === target.kind).length).toBeGreaterThanOrEqual(20);
  });

  test('one hit ends the game, and playing again starts from wave 1', () => {
    const g = inWave(3);
    g.enemyShots.push({ x: g.ship.x, y: SHIP_Y, vx: 0, vy: 0, wobble: 0, t: 0 });
    step(g, NO_INPUT, DT);
    expect(g.ship.alive).toBe(false);
    expect(g.phase).toBe('dead');
    expect(g.particles.some((p) => p.kind === SHIP_PARTICLE)).toBe(true);
    run(g, TIMING.dead);
    expect(g.phase).toBe('over');
    const again = newGame(8);
    expect(again.wave).toBe(0);
    expect(again.phase).toBe('banner');
  });

  test('ramming into a diving enemy is a hit too', () => {
    const g = inWave(0);
    settled(g);
    const e = g.enemies[0]!;
    e.mode = 'dive';
    e.t = 0;
    e.delay = 0;
    e.path = [g.ship.x, SHIP_Y, g.ship.x, SHIP_Y, g.ship.x, SHIP_Y, g.ship.x, SHIP_Y];
    step(g, NO_INPUT, DT);
    expect(g.phase).toBe('dead');
  });
});

describe('the enemies shoot in different ways', () => {
  const cases: [Pattern, number][] = [
    ['aimed', 1],
    ['spread', 3],
    ['rain', 1],
    ['ring', 8],
    ['wave', 1],
  ];
  for (const [pattern, count] of cases) {
    test(`${pattern} fires ${count}`, () => {
      const g = inWave(0);
      g.enemyShots = [];
      fire(g, enemy(g, pattern));
      expect(g.enemyShots).toHaveLength(count);
    });
  }

  test('aimed goes toward the ship, rain straight down, and wave sways', () => {
    const g = inWave(0);
    g.ship.x = 60;
    g.enemyShots = [];
    fire(g, enemy(g, 'aimed'));
    expect(g.enemyShots[0]!.vx).toBeLessThan(0);
    g.enemyShots = [];
    fire(g, enemy(g, 'rain'));
    expect(g.enemyShots[0]!.vx).toBeCloseTo(0);
    g.enemyShots = [];
    fire(g, enemy(g, 'wave'));
    expect(g.enemyShots[0]!.wobble).toBeGreaterThan(0);
  });

  test('burst fires three, one after the other', () => {
    const g = inWave(0);
    settled(g);
    g.enemyShots = [];
    fire(g, { ...g.enemies[0]!, pattern: 'burst' });
    expect(g.enemyShots).toHaveLength(1);
    g.ship.x = 0;
    run(g, 0.35);
    expect(g.enemyShots.length).toBeGreaterThanOrEqual(3);
  });

  test('enemies attack by themselves and dive at the ship', () => {
    const g = inWave(4);
    let shot = false;
    let dived = false;
    for (let t = 0; t < 12 && g.ship.alive && !(shot && dived); t += DT) {
      step(g, NO_INPUT, DT);
      shot ||= g.enemyShots.length > 0;
      dived ||= g.enemies.some((e) => e.mode === 'dive');
      g.enemyShots = [];
    }
    expect(shot).toBe(true);
    expect(dived).toBe(true);
  });
});

describe('the final boss', () => {
  function atBoss(): Game {
    const g = inWave(WAVE_COUNT - 1);
    g.enemies = [];
    step(g, NO_INPUT, DT);
    return g;
  }

  test('after the fifth wave comes the warning, then the rest of the notice, then Zorrossauro', () => {
    const g = atBoss();
    expect(g.phase).toBe('warning');
    expect(g.boss).toBeNull();
    run(g, TIMING.warning);
    expect(g.phase).toBe('alert');
    expect(g.boss).toBeNull();
    run(g, TIMING.alert);
    expect(g.phase).toBe('bossEnter');
    run(g, TIMING.bossEnter);
    expect(g.phase).toBe('charge');
    expect(g.boss!.y).toBeCloseTo(0, 0);
  });

  test('takes three quarters of the screen', () => {
    expect(BOSS.h / FIELD.h).toBe(0.75);
  });

  test('shots fizzle on it without hurting it', () => {
    const g = atBoss();
    runUntil(g, (s) => s.phase === 'charge');
    const boss = { ...g.boss! };
    g.shots.push({ x: FIELD.w / 2, y: 200 });
    step(g, NO_INPUT, DT);
    expect(g.shots).toEqual([]);
    expect(g.particles.some((p) => p.kind === SPARK_PARTICLE)).toBe(true);
    expect(g.boss!.y).toBe(boss.y);
    expect(g.phase).toBe('charge');
  });

  test('gathers energy, then its laser gets the ship wherever it is, and the game ends', () => {
    for (const x of [0, FIELD.w / 2, FIELD.w]) {
      const g = atBoss();
      runUntil(g, (s) => s.phase === 'charge', { x, fire: true });
      run(g, TIMING.charge / 2, { x, fire: true });
      expect(g.boss!.charge).toBeGreaterThan(0.4);
      expect(g.ship.alive).toBe(true);
      runUntil(g, (s) => !s.ship.alive, { x, fire: true });
      expect(g.phase).toBe('laser');
      runUntil(g, (s) => s.phase === 'end');
    }
  });

  test('nobody can die any other way during the fight', () => {
    const g = atBoss();
    runUntil(g, (s) => s.phase === 'laser', { x: 10, fire: true });
    expect(g.enemyShots).toEqual([]);
    expect(g.enemies).toEqual([]);
  });
});

test('a whole game with a wandering, shooting player runs without breaking', () => {
  for (const seed of [1, 2, 3]) {
    const g = newGame(seed);
    for (let t = 0; t < 90 && g.phase !== 'over' && g.phase !== 'end'; t += DT) {
      step(g, { x: FIELD.w / 2 + Math.sin(t * 1.3) * 170, fire: true }, DT);
      for (const e of g.enemies) expect(Number.isFinite(e.x) && Number.isFinite(e.y)).toBe(true);
    }
    expect(g.particles.length).toBeLessThanOrEqual(1600);
  }
});

test('the same seed plays the same game', () => {
  const a = newGame(42);
  const b = newGame(42);
  run(a, 8, { x: 120, fire: true });
  run(b, 8, { x: 120, fire: true });
  expect(a.enemies.map((e) => [e.x, e.y])).toEqual(b.enemies.map((e) => [e.x, e.y]));
});

test('spawning places the formation inside the field', () => {
  for (let w = 0; w < WAVE_COUNT; w++) {
    const g = newGame(1);
    g.wave = w;
    spawnWave(g);
    for (const e of g.enemies) {
      expect(e.homeX - ENEMY_RADIUS - 22).toBeGreaterThan(0);
      expect(e.homeX + ENEMY_RADIUS + 22).toBeLessThan(FIELD.w);
    }
  }
});

describe('what the game reports for its sounds', () => {
  test('a shot, an enemy volley, a hit enemy, the ship going down', () => {
    const g = inWave(0);
    settled(g);
    step(g, { x: null, fire: true }, DT);
    expect(g.events).toContain('shot');
    fire(g, enemy(g, 'spread'));
    expect(g.events.filter((e) => e === 'enemyShot')).toHaveLength(3);
    const target = g.enemies[0]!;
    g.shots.push({ x: target.x, y: target.y });
    step(g, NO_INPUT, 0.001);
    expect(g.events).toContain('kill');
    g.enemyShots.push({ x: g.ship.x, y: SHIP_Y, vx: 0, vy: 0, wobble: 0, t: 0 });
    step(g, NO_INPUT, DT);
    expect(g.events).toContain('shipHit');
  });

  test('a shot fizzling on the boss', () => {
    const g = inWave(WAVE_COUNT - 1);
    g.enemies = [];
    runUntil(g, (s) => s.phase === 'charge');
    g.shots.push({ x: FIELD.w / 2, y: 200 });
    step(g, NO_INPUT, DT);
    expect(g.events).toEqual(['fizzle']);
  });

  test('each step starts with an empty list, so nothing piles up', () => {
    const g = inWave(0);
    step(g, { x: null, fire: true }, DT);
    expect(g.events.length).toBeGreaterThan(0);
    step(g, NO_INPUT, DT);
    expect(g.events).toEqual([]);
  });
});

test('Zorrossauro gathers energy for 14 seconds', () => {
  expect(TIMING.charge).toBe(14);
});

describe('the invisible walls', () => {
  test('flying into one lights it up, throws sparks, and reports it once', () => {
    for (const [x, side] of [
      [-200, 'left'],
      [FIELD.w + 200, 'right'],
    ] as const) {
      const g = inWave(0);
      runUntil(g, (s) => s.wall[side] > 0, { x, fire: false }, 3);
      expect(g.wall[side]).toBe(1);
      expect(g.events).toEqual(['wall']);
      expect(g.particles.filter((p) => p.kind === SPARK_PARTICLE).length).toBeGreaterThanOrEqual(10);
      expect(Math.abs(g.ship.x - (side === 'left' ? WALL_MARGIN : FIELD.w - WALL_MARGIN))).toBeLessThan(1.5);
      let reports = 0;
      for (let t = 0; t < 1; t += DT) {
        step(g, { x, fire: false }, DT);
        reports += g.events.filter((e) => e === 'wall').length;
      }
      expect(reports).toBe(0);
      expect(g.wall[side]).toBeGreaterThanOrEqual(WALL_GLOW);
      run(g, 1, { x: FIELD.w / 2, fire: false });
      expect(g.wall[side]).toBe(0);
      expect(g.wall.touching).toBe(0);
    }
  });

  test('moving near a wall without reaching it does nothing', () => {
    const g = inWave(0);
    run(g, 1, { x: WALL_MARGIN + 6, fire: false });
    expect(g.wall).toEqual({ left: 0, right: 0, touching: 0 });
  });

  test('leaving and coming back lights it again', () => {
    const g = inWave(0);
    runUntil(g, (s) => s.wall.left === 1, { x: -50, fire: false }, 3);
    run(g, 0.3, { x: 120, fire: false });
    let again = false;
    for (let t = 0; t < 2 && !again; t += DT) {
      step(g, { x: -50, fire: false }, DT);
      again = g.events.includes('wall');
    }
    expect(again).toBe(true);
  });
});
