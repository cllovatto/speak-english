import { describe, expect, test } from 'bun:test';

import {
  HEARTBEAT_MS,
  PROBE_MS,
  RETRY_MS,
  SILENCE_MS,
  connectLive,
  liveUrl,
  retryDelay,
  type LiveSocket,
} from '../../src/client/live.ts';
import { LIVE_PING, LIVE_PONG, type LiveEvent } from '../../src/shared/wire.ts';

class FakeSocket implements LiveSocket {
  onopen: (() => void) | null = null;
  onmessage: ((message: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  sent: string[] = [];
  closed = false;
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.closed = true;
    this.onclose?.();
  }
}

function harness() {
  let now = 0;
  const timers: { at: number; run: () => void; done: boolean }[] = [];
  const sockets: FakeSocket[] = [];
  const events: LiveEvent[] = [];
  let catchUps = 0;
  let wake: () => void = () => {};
  let watching = false;
  const connection = connectLive(
    { onEvent: (e) => events.push(e), onCatchUp: () => catchUps++ },
    {
      socket: () => {
        const s = new FakeSocket();
        sockets.push(s);
        return s;
      },
      later: (run, ms) => {
        const timer = { at: now + ms, run, done: false };
        timers.push(timer);
        return timer;
      },
      cancel: (timer) => {
        (timer as { done: boolean }).done = true;
      },
      now: () => now,
      url: () => 'ws://here/api/events',
      onWake: (w) => {
        wake = w;
        watching = true;
        return () => {
          watching = false;
        };
      },
    },
  );
  const advance = (ms: number): void => {
    const until = now + ms;
    for (;;) {
      const next = timers.filter((t) => !t.done && t.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      now = next.at;
      next.done = true;
      next.run();
    }
    now = until;
  };
  return {
    sockets,
    events,
    connection,
    advance,
    wake: () => wake(),
    watching: () => watching,
    catchUps: () => catchUps,
    current: () => sockets.at(-1)!,
    pending: () => timers.filter((t) => !t.done).length,
  };
}

describe('the live connection', () => {
  test('uses wss behind https', () => {
    expect(liveUrl({ protocol: 'https:', host: 'x.example' })).toBe('wss://x.example/api/events');
    expect(liveUrl({ protocol: 'http:', host: 'localhost:3000' })).toBe('ws://localhost:3000/api/events');
  });

  test('passes on the events it understands, and drops the rest', () => {
    const h = harness();
    h.current().onopen?.();
    h.current().onmessage?.({ data: JSON.stringify({ type: 'feedback', mission: 3, by: 'teacher' }) });
    h.current().onmessage?.({ data: 'garbage' });
    h.current().onmessage?.({ data: LIVE_PONG });
    expect(h.events).toEqual([{ type: 'feedback', mission: 3, by: 'teacher' }]);
  });

  test('reconnects after a drop, waiting longer each time, and catches up when back', () => {
    const h = harness();
    h.current().onopen?.();
    expect(h.catchUps()).toBe(0);
    for (let i = 0; i <= RETRY_MS.length; i++) {
      const before = h.sockets.length;
      h.current().onclose?.();
      h.advance(retryDelay(i) - 1);
      expect(h.sockets).toHaveLength(before);
      h.advance(1);
      expect(h.sockets).toHaveLength(before + 1);
    }
    h.current().onopen?.();
    expect(h.catchUps()).toBe(1);
  });

  test('pings while open, and stays when answered', () => {
    const h = harness();
    h.current().onopen?.();
    h.advance(HEARTBEAT_MS);
    expect(h.current().sent).toEqual([LIVE_PING]);
    for (let i = 0; i < 4; i++) {
      h.current().onmessage?.({ data: LIVE_PONG });
      h.advance(HEARTBEAT_MS);
    }
    expect(h.sockets).toHaveLength(1);
    expect(h.current().sent).toHaveLength(5);
  });

  test('a line that went quiet is replaced at once', () => {
    const h = harness();
    const first = h.current();
    first.onopen?.();
    h.advance(SILENCE_MS + HEARTBEAT_MS);
    expect(first.closed).toBe(true);
    expect(h.sockets).toHaveLength(2);
    h.current().onopen?.();
    expect(h.catchUps()).toBe(1);
  });

  test('coming back to the tab catches up and checks the line', () => {
    const h = harness();
    h.current().onopen?.();
    h.wake();
    expect(h.catchUps()).toBe(1);
    expect(h.current().sent).toEqual([LIVE_PING]);
    h.current().onmessage?.({ data: LIVE_PONG });
    h.advance(PROBE_MS);
    expect(h.sockets).toHaveLength(1);
    h.wake();
    h.advance(PROBE_MS);
    expect(h.sockets).toHaveLength(2);
  });

  test('coming back while waiting to retry connects right away', () => {
    const h = harness();
    h.current().onopen?.();
    h.current().onclose?.();
    for (let i = 0; i < 3; i++) {
      h.advance(retryDelay(i));
      h.current().onclose?.();
    }
    const before = h.sockets.length;
    h.wake();
    expect(h.sockets).toHaveLength(before + 1);
  });

  test('closing it stops everything for good', () => {
    const h = harness();
    h.current().onopen?.();
    h.connection.close();
    expect(h.current().closed).toBe(true);
    expect(h.watching()).toBe(false);
    expect(h.pending()).toBe(0);
    h.advance(60_000);
    h.wake();
    expect(h.sockets).toHaveLength(1);
  });
});
