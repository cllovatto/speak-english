import { LIVE_PATH, LIVE_PING, parseLiveEvent, type LiveEvent } from '../shared/wire.ts';

export interface LiveHandlers {
  readonly onEvent: (event: LiveEvent) => void;
  readonly onCatchUp: () => void;
}

export interface LiveConnection {
  close(): void;
}

export type LiveConnector = (handlers: LiveHandlers) => LiveConnection;

export interface LiveSocket {
  onopen: (() => void) | null;
  onmessage: ((message: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  send(data: string): void;
  close(): void;
}

export const RETRY_MS: readonly number[] = [1_000, 2_000, 5_000, 10_000, 30_000];
export const HEARTBEAT_MS = 25_000;
export const SILENCE_MS = 45_000;
export const PROBE_MS = 5_000;

export const retryDelay = (attempt: number): number => RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)] ?? 30_000;

export const liveUrl = (where: Pick<Location, 'protocol' | 'host'>): string =>
  `${where.protocol === 'https:' ? 'wss' : 'ws'}://${where.host}${LIVE_PATH}`;

export interface LiveDeps {
  readonly socket: (url: string) => LiveSocket;
  readonly later: (run: () => void, ms: number) => unknown;
  readonly cancel: (timer: unknown) => void;
  readonly now: () => number;
  readonly url: () => string;
  readonly onWake: (wake: () => void) => () => void;
}

function watchWake(wake: () => void): () => void {
  const visible = (): void => {
    if (document.visibilityState === 'visible') wake();
  };
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('online', wake);
  return () => {
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('online', wake);
  };
}

const browser: LiveDeps = {
  socket: (url) => new WebSocket(url) as unknown as LiveSocket,
  later: (run, ms) => setTimeout(run, ms),
  cancel: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
  url: () => liveUrl(location),
  onWake: watchWake,
};

export function connectLive(handlers: LiveHandlers, deps: LiveDeps = browser): LiveConnection {
  let closed = false;
  let attempt = 0;
  let everOpened = false;
  let socket: LiveSocket | null = null;
  let open = false;
  let lastHeard = 0;
  let retry: unknown = null;
  let beat: unknown = null;
  let probe: unknown = null;

  const stopTimers = (): void => {
    for (const timer of [retry, beat, probe]) if (timer !== null) deps.cancel(timer);
    retry = beat = probe = null;
  };

  const drop = (): void => {
    const ws = socket;
    socket = null;
    open = false;
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onclose = null;
    ws.close();
  };

  const heartbeat = (): void => {
    beat = null;
    if (!socket || !open) return;
    if (deps.now() - lastHeard > SILENCE_MS) {
      restart();
      return;
    }
    socket.send(LIVE_PING);
    beat = deps.later(heartbeat, HEARTBEAT_MS);
  };

  const connect = (): void => {
    retry = null;
    if (closed) return;
    const ws = deps.socket(deps.url());
    socket = ws;
    ws.onopen = () => {
      open = true;
      attempt = 0;
      lastHeard = deps.now();
      if (everOpened) handlers.onCatchUp();
      everOpened = true;
      beat = deps.later(heartbeat, HEARTBEAT_MS);
    };
    ws.onmessage = (message) => {
      lastHeard = deps.now();
      const event = parseLiveEvent(message.data);
      if (event) handlers.onEvent(event);
    };
    ws.onclose = () => {
      socket = null;
      open = false;
      stopTimers();
      if (!closed) retry = deps.later(connect, retryDelay(attempt++));
    };
  };

  function restart(): void {
    drop();
    stopTimers();
    attempt = 0;
    connect();
  }

  const wake = (): void => {
    if (closed) return;
    handlers.onCatchUp();
    if (!socket) {
      restart();
      return;
    }
    if (!open) return;
    const askedAt = deps.now();
    socket.send(LIVE_PING);
    if (probe !== null) deps.cancel(probe);
    probe = deps.later(() => {
      probe = null;
      if (lastHeard < askedAt) restart();
    }, PROBE_MS);
  };

  const unwatch = deps.onWake(wake);
  connect();
  return {
    close() {
      closed = true;
      unwatch();
      stopTimers();
      drop();
    },
  };
}
