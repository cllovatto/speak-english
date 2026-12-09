import { describe, expect, test } from 'bun:test';

import { RETRY_MS, connectLive, liveUrl, retryDelay, type LiveSocket } from '../../src/client/live.ts';
import type { LiveEvent } from '../../src/shared/wire.ts';

class FakeSocket implements LiveSocket {
  onopen: (() => void) | null = null;
  onmessage: ((message: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  closed = false;
  constructor(readonly url: string) {}
  close(): void {
    this.closed = true;
    this.onclose?.();
  }
}

function harness() {
  const sockets: FakeSocket[] = [];
  const timers: { run: () => void; ms: number; cancelled: boolean }[] = [];
  const events: LiveEvent[] = [];
  let reconnects = 0;
  const connection = connectLive(
    { onEvent: (e) => events.push(e), onReconnect: () => reconnects++ },
    {
      socket: (url) => {
        const s = new FakeSocket(url);
        sockets.push(s);
        return s;
      },
      later: (run, ms) => {
        const timer = { run, ms, cancelled: false };
        timers.push(timer);
        return timer;
      },
      cancel: (timer) => {
        (timer as { cancelled: boolean }).cancelled = true;
      },
      url: () => 'ws://here/api/events',
    },
  );
  return { sockets, timers, events, reconnects: () => reconnects, connection };
}

describe('the live connection', () => {
  test('uses wss behind https', () => {
    expect(liveUrl({ protocol: 'https:', host: 'x.example' })).toBe('wss://x.example/api/events');
    expect(liveUrl({ protocol: 'http:', host: 'localhost:3000' })).toBe('ws://localhost:3000/api/events');
  });

  test('passes on the events it understands, and drops the rest', () => {
    const h = harness();
    const s = h.sockets[0]!;
    s.onopen?.();
    s.onmessage?.({ data: JSON.stringify({ type: 'feedback', mission: 3, by: 'teacher' }) });
    s.onmessage?.({ data: 'garbage' });
    expect(h.events).toEqual([{ type: 'feedback', mission: 3, by: 'teacher' }]);
  });

  test('reconnects after a drop, waiting longer each time, and catches up when back', () => {
    const h = harness();
    h.sockets[0]!.onopen?.();
    expect(h.reconnects()).toBe(0);
    for (let i = 0; i < RETRY_MS.length + 1; i++) {
      h.sockets.at(-1)!.onclose?.();
      expect(h.timers.at(-1)!.ms).toBe(retryDelay(i));
      h.timers.at(-1)!.run();
    }
    expect(h.timers.map((t) => t.ms)).toEqual([...RETRY_MS, RETRY_MS.at(-1)!]);
    h.sockets.at(-1)!.onopen?.();
    expect(h.reconnects()).toBe(1);
    h.sockets.at(-1)!.onclose?.();
    expect(h.timers.at(-1)!.ms).toBe(RETRY_MS[0]!);
  });

  test('closing it stops for good', () => {
    const h = harness();
    h.sockets[0]!.onopen?.();
    h.sockets[0]!.onclose?.();
    h.connection.close();
    expect(h.timers[0]!.cancelled).toBe(true);
    const h2 = harness();
    h2.connection.close();
    expect(h2.sockets[0]!.closed).toBe(true);
    expect(h2.timers).toEqual([]);
  });
});
