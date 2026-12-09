import { TIMING, type GameEvent, type Phase } from './engine.ts';

export type Cue = GameEvent | 'wave' | 'warning' | 'charge' | 'laser' | 'over' | 'end' | 'confetti';

export const CUES: readonly Cue[] = [
  'shot',
  'enemyShot',
  'kill',
  'shipHit',
  'fizzle',
  'wall',
  'wave',
  'warning',
  'charge',
  'laser',
  'over',
  'end',
  'confetti',
];

export const PHASE_CUES: Partial<Record<Phase, Cue>> = {
  banner: 'wave',
  warning: 'warning',
  charge: 'charge',
  laser: 'laser',
  over: 'over',
  end: 'end',
};

export interface Sound {
  readonly muted: boolean;
  readonly state: string;
  play(cue: Cue): void;
  setMuted(muted: boolean): void;
  unlock(): void;
  stop(): void;
}

export type AudioLike = Pick<
  AudioContext,
  | 'currentTime'
  | 'destination'
  | 'state'
  | 'sampleRate'
  | 'resume'
  | 'createOscillator'
  | 'createGain'
  | 'createBiquadFilter'
  | 'createBuffer'
  | 'createBufferSource'
>;

export type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const MUTED_KEY = 'se-game-muted';
const VOLUME = 0.5;
const ENEMY_SHOT_GAP = 0.07;
const SILENT = 0.0001;
const SIREN_ROTORS = [1, 1.19] as const;
const SIREN_WAIL: readonly (readonly [number, number])[] = [
  [0, 90],
  [1.6, 520],
  [2.8, 400],
  [4, 520],
];

interface Tone {
  readonly type: OscillatorType;
  readonly from: number;
  readonly to?: number;
  readonly at?: number;
  readonly dur: number;
  readonly gain: number;
  readonly attack?: number;
  readonly hold?: boolean;
}

interface Hiss {
  readonly at?: number;
  readonly dur: number;
  readonly gain: number;
  readonly from: number;
  readonly to?: number;
  readonly filter?: BiquadFilterType;
  readonly hold?: boolean;
}

function readMuted(store: Store | null): boolean {
  try {
    return store?.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(store: Store | null, muted: boolean): void {
  try {
    store?.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {}
}

export function createSound(make: (() => AudioLike) | null, store: Store | null): Sound {
  let factory = make;
  let ctx: AudioLike | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let muted = readMuted(store);
  let lastEnemyShot = -1;
  const live = new Set<AudioScheduledSourceNode>();

  function open(): { ctx: AudioLike; master: GainNode } | null {
    if (!ctx && factory) {
      try {
        ctx = factory();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : VOLUME;
        master.connect(ctx.destination);
      } catch {
        factory = null;
        ctx = null;
      }
    }
    if (!ctx || !master) return null;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return { ctx, master };
  }

  function track(node: AudioScheduledSourceNode): void {
    live.add(node);
    node.onended = () => live.delete(node);
  }

  function envelope(gain: GainNode, t0: number, dur: number, peak: number, attack: number, hold: boolean): void {
    gain.gain.setValueAtTime(SILENT, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    if (hold) gain.gain.setValueAtTime(peak, t0 + Math.max(attack, dur - 0.08));
    gain.gain.exponentialRampToValueAtTime(SILENT, t0 + dur);
  }

  function tone(c: AudioLike, out: GainNode, t: Tone): void {
    const t0 = c.currentTime + (t.at ?? 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = t.type;
    osc.frequency.setValueAtTime(t.from, t0);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, t0 + t.dur);
    envelope(gain, t0, t.dur, t.gain, t.attack ?? 0.005, t.hold ?? false);
    osc.connect(gain).connect(out);
    osc.start(t0);
    osc.stop(t0 + t.dur + 0.02);
    track(osc);
  }

  function hiss(c: AudioLike, out: GainNode, h: Hiss): void {
    if (!noise) {
      noise = c.createBuffer(1, Math.round(c.sampleRate), c.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t0 = c.currentTime + (h.at ?? 0);
    const src = c.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = h.filter ?? 'lowpass';
    filter.frequency.setValueAtTime(h.from, t0);
    if (h.to) filter.frequency.exponentialRampToValueAtTime(h.to, t0 + h.dur);
    const gain = c.createGain();
    envelope(gain, t0, h.dur, h.gain, 0.005, h.hold ?? false);
    src.connect(filter).connect(gain).connect(out);
    src.start(t0);
    src.stop(t0 + h.dur + 0.02);
    track(src);
  }

  function siren(c: AudioLike, out: GainNode, dur: number): void {
    const t0 = c.currentTime;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, t0);
    const gain = c.createGain();
    gain.gain.setValueAtTime(SILENT, t0);
    gain.gain.exponentialRampToValueAtTime(0.09, t0 + 1.2);
    gain.gain.setValueAtTime(0.09, t0 + dur - 1.4);
    gain.gain.exponentialRampToValueAtTime(SILENT, t0 + dur);
    filter.connect(gain).connect(out);
    for (const ratio of SIREN_ROTORS) {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(SIREN_WAIL[0]![1] * ratio, t0);
      for (const [at, hz] of SIREN_WAIL.slice(1)) {
        osc.frequency.linearRampToValueAtTime(hz * ratio, t0 + Math.min(at, dur));
      }
      osc.frequency.linearRampToValueAtTime(110 * ratio, t0 + dur);
      osc.connect(filter);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
      track(osc);
    }
  }

  const notes = (c: AudioLike, out: GainNode, freqs: readonly number[], step: number, rest: Omit<Tone, 'from'>) =>
    freqs.forEach((from, i) => tone(c, out, { ...rest, from, at: (rest.at ?? 0) + i * step }));

  const CUE_PLAYERS: Record<Cue, (c: AudioLike, out: GainNode) => void> = {
    shot: (c, o) => tone(c, o, { type: 'square', from: 900, to: 420, dur: 0.09, gain: 0.05 }),
    enemyShot: (c, o) => tone(c, o, { type: 'triangle', from: 420, to: 180, dur: 0.12, gain: 0.04 }),
    kill: (c, o) => {
      hiss(c, o, { dur: 0.35, gain: 0.25, from: 2400, to: 200 });
      tone(c, o, { type: 'sine', from: 220, to: 55, dur: 0.3, gain: 0.2 });
    },
    shipHit: (c, o) => {
      hiss(c, o, { dur: 1, gain: 0.4, from: 1800, to: 80 });
      tone(c, o, { type: 'sawtooth', from: 160, to: 30, dur: 0.9, gain: 0.15 });
    },
    fizzle: (c, o) => {
      hiss(c, o, { dur: 0.06, gain: 0.08, from: 3500, filter: 'bandpass' });
      tone(c, o, { type: 'sine', from: 1400, to: 700, dur: 0.06, gain: 0.03 });
    },
    wall: (c, o) => {
      tone(c, o, { type: 'sine', from: 150, to: 70, dur: 0.14, gain: 0.14 });
      hiss(c, o, { dur: 0.06, gain: 0.06, from: 900, filter: 'bandpass' });
    },
    wave: (c, o) => notes(c, o, [523, 659, 784, 1047], 0.085, { type: 'square', dur: 0.09, gain: 0.06 }),
    warning: (c, o) => siren(c, o, TIMING.warning + TIMING.alert),
    charge: (c, o) => {
      tone(c, o, { type: 'sawtooth', from: 55, to: 880, dur: TIMING.charge, gain: 0.08, attack: TIMING.charge * 0.95 });
      tone(c, o, { type: 'sine', from: 110, to: 1760, dur: TIMING.charge, gain: 0.06, attack: TIMING.charge * 0.95 });
    },
    laser: (c, o) => {
      tone(c, o, { type: 'sawtooth', from: 90, to: 60, dur: TIMING.laser, gain: 0.18, hold: true });
      hiss(c, o, { dur: TIMING.laser, gain: 0.3, from: 6000, to: 600, hold: true });
      tone(c, o, { type: 'square', from: 1800, to: 200, dur: 0.5, gain: 0.06 });
    },
    over: (c, o) => {
      notes(c, o, [392, 330, 262], 0.2, { type: 'triangle', dur: 0.22, gain: 0.1 });
      tone(c, o, { type: 'triangle', from: 196, at: 0.6, dur: 0.6, gain: 0.1, hold: true });
    },
    end: (c, o) => {
      notes(c, o, [523, 659, 784], 0.13, { type: 'triangle', dur: 0.12, gain: 0.08 });
      for (const from of [523, 659, 784, 1047]) {
        tone(c, o, { type: 'triangle', from, at: 0.45, dur: 1.4, gain: 0.06, hold: true });
      }
    },
    confetti: (c, o) => {
      for (const at of [0, 0.05, 0.11, 0.16, 0.24]) {
        hiss(c, o, { at, dur: 0.05, gain: 0.2, from: 1200, filter: 'bandpass' });
      }
      notes(c, o, [784, 1047], 0.1, { type: 'square', at: 0.3, dur: 0.1, gain: 0.05 });
      for (const from of [1047, 1319, 1568]) {
        tone(c, o, { type: 'triangle', from, at: 0.5, dur: 0.8, gain: 0.05, hold: true });
      }
    },
  };

  return {
    get muted() {
      return muted;
    },
    get state() {
      return ctx ? ctx.state : 'off';
    },
    play(cue) {
      if (muted) return;
      const audio = open();
      if (!audio) return;
      if (cue === 'enemyShot') {
        if (audio.ctx.currentTime - lastEnemyShot < ENEMY_SHOT_GAP) return;
        lastEnemyShot = audio.ctx.currentTime;
      }
      CUE_PLAYERS[cue](audio.ctx, audio.master);
    },
    setMuted(next) {
      muted = next;
      writeMuted(store, next);
      if (master && ctx) master.gain.setValueAtTime(next ? 0 : VOLUME, ctx.currentTime);
      if (next) this.stop();
    },
    unlock() {
      open();
    },
    stop() {
      for (const node of live) {
        try {
          node.stop();
        } catch {}
      }
      live.clear();
    },
  };
}

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let shared: Sound | null = null;

export function sharedSound(): Sound {
  shared ??= createSound(typeof AudioContext === 'function' ? () => new AudioContext() : null, browserStore());
  return shared;
}
