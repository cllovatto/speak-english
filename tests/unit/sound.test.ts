import { describe, expect, test } from 'bun:test';

import { TIMING } from '../../src/client/game/engine.ts';
import { CUES, MUTED_KEY, PHASE_CUES, createSound, type AudioLike, type Store } from '../../src/client/game/sound.ts';

interface Param {
  value: number;
  events: [string, number, number][];
  setValueAtTime(v: number, t: number): void;
  exponentialRampToValueAtTime(v: number, t: number): void;
  linearRampToValueAtTime(v: number, t: number): void;
}

const param = (value = 0): Param => ({
  value,
  events: [],
  setValueAtTime(v, t) {
    this.events.push(['set', v, t]);
  },
  exponentialRampToValueAtTime(v, t) {
    this.events.push(['exp', v, t]);
  },
  linearRampToValueAtTime(v, t) {
    this.events.push(['lin', v, t]);
  },
});

class FakeAudio {
  currentTime = 0;
  sampleRate = 8000;
  state: AudioContextState = 'suspended';
  resumed = 0;
  sources: { kind: string; started: number; stopped: number; ended: boolean; stop(): void }[] = [];
  gains: { gain: Param }[] = [];
  destination = {};

  resume(): Promise<void> {
    this.resumed++;
    this.state = 'running';
    return Promise.resolve();
  }

  private node<T extends object>(extra: T) {
    const n = {
      ...extra,
      connect: (target: unknown) => target,
    };
    return n;
  }

  private source(kind: string) {
    const s = this.node({
      kind,
      started: -1,
      stopped: -1,
      ended: false,
      onended: null as null | (() => void),
      start(t = 0) {
        s.started = t;
      },
      stop(t = 0) {
        s.stopped = t;
        s.ended = true;
      },
    });
    this.sources.push(s);
    return s;
  }

  createOscillator() {
    return Object.assign(this.source('osc'), { frequency: param(440) });
  }

  createBufferSource() {
    return Object.assign(this.source('noise'), { buffer: null as unknown, loop: false });
  }

  createGain() {
    const g = this.node({ gain: param(1) });
    this.gains.push(g);
    return g;
  }

  createBiquadFilter() {
    return this.node({ type: 'lowpass', frequency: param(350) });
  }

  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
}

function memory(initial: Record<string, string> = {}): Store & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

function setup(store: Store | null = memory()) {
  const audio = new FakeAudio();
  let made = 0;
  const sound = createSound(() => {
    made++;
    return audio as unknown as AudioLike;
  }, store);
  return { audio, sound, made: () => made };
}

describe('the game sounds', () => {
  test('nothing is created until something plays, then the context is resumed once it exists', () => {
    const { audio, sound, made } = setup();
    expect(made()).toBe(0);
    expect(sound.state).toBe('off');
    sound.unlock();
    expect(made()).toBe(1);
    expect(audio.resumed).toBe(1);
    expect(sound.state).toBe('running');
    sound.play('shot');
    expect(made()).toBe(1);
  });

  test('every cue makes a sound that ends by itself', () => {
    for (const cue of CUES) {
      const { audio, sound } = setup();
      sound.play(cue);
      expect(audio.sources.length).toBeGreaterThan(0);
      for (const s of audio.sources) {
        expect(s.started).toBeGreaterThanOrEqual(0);
        expect(s.ended).toBe(true);
      }
    }
  });

  test('the charge lasts as long as Zorrossauro gathers energy, and grows louder', () => {
    const { audio, sound } = setup();
    sound.play('charge');
    const longest = Math.max(...audio.sources.map((s) => s.stopped));
    expect(longest).toBeGreaterThanOrEqual(TIMING.charge);
    const ramps = audio.gains.slice(1).map((g) => g.gain.events.find((e) => e[0] === 'exp')!);
    for (const ramp of ramps) expect(ramp[2]).toBeGreaterThan(TIMING.charge / 2);
  });

  test('the warning is an air-raid siren: two rotors winding up, wailing, then winding down', () => {
    const { audio, sound } = setup();
    sound.play('warning');
    const rotors = audio.sources as unknown as { frequency: Param; stopped: number }[];
    expect(rotors).toHaveLength(2);
    for (const r of rotors) {
      const hz = r.frequency.events.map((e) => e[1]);
      const peak = Math.max(...hz);
      expect(peak).toBeGreaterThan(hz[0]! * 4);
      expect(hz.at(-1)!).toBeLessThan(peak / 3);
      const falls = hz.slice(1).filter((v, i) => v < hz[i]!).length;
      expect(falls).toBeGreaterThanOrEqual(2);
      expect(r.stopped).toBeGreaterThanOrEqual(TIMING.warning + TIMING.alert);
    }
    const [low, high] = rotors.map((r) => r.frequency.events[1]![1]);
    expect(high! / low!).toBeCloseTo(1.19, 2);
  });

  test('enemy shots that come together make one sound', () => {
    const { audio, sound } = setup();
    sound.play('enemyShot');
    sound.play('enemyShot');
    expect(audio.sources).toHaveLength(1);
    audio.currentTime = 0.2;
    sound.play('enemyShot');
    expect(audio.sources).toHaveLength(2);
  });

  test('muting silences it, stops what is playing, and is remembered', () => {
    const store = memory();
    const { audio, sound } = setup(store);
    sound.play('laser');
    sound.setMuted(true);
    expect(sound.muted).toBe(true);
    expect(store.data[MUTED_KEY]).toBe('1');
    expect(audio.gains[0]!.gain.events.at(-1)).toEqual(['set', 0, 0]);
    const before = audio.sources.length;
    sound.play('shot');
    expect(audio.sources).toHaveLength(before);
    expect(setup(store).sound.muted).toBe(true);
    sound.setMuted(false);
    expect(store.data[MUTED_KEY]).toBe('0');
  });

  test('stop cuts every sound that is still playing', () => {
    const { audio, sound } = setup();
    sound.play('warning');
    for (const s of audio.sources) s.ended = false;
    sound.stop();
    expect(audio.sources.every((s) => s.ended)).toBe(true);
  });

  test('without audio or storage it stays quiet instead of failing', () => {
    const none = createSound(null, null);
    expect(() => CUES.forEach((c) => none.play(c))).not.toThrow();
    expect(none.state).toBe('off');
    const broken = createSound(() => {
      throw new Error('no audio');
    }, null);
    expect(() => broken.play('shot')).not.toThrow();
    const locked: Store = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const sound = createSound(null, locked);
    expect(sound.muted).toBe(false);
    expect(() => sound.setMuted(true)).not.toThrow();
  });

  test('the phases that announce themselves', () => {
    expect(PHASE_CUES).toEqual({
      banner: 'wave',
      warning: 'warning',
      charge: 'charge',
      laser: 'laser',
      over: 'over',
      end: 'end',
    });
  });
});
