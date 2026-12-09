import { LIVE_PATH, parseLiveEvent, type LiveEvent } from '../shared/wire.ts';

export interface LiveHandlers {
  readonly onEvent: (event: LiveEvent) => void;
  readonly onReconnect: () => void;
}

export interface LiveConnection {
  close(): void;
}

export type LiveConnector = (handlers: LiveHandlers) => LiveConnection;

export interface LiveSocket {
  onopen: (() => void) | null;
  onmessage: ((message: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  close(): void;
}

export const RETRY_MS: readonly number[] = [1_000, 2_000, 5_000, 10_000, 30_000];

export const retryDelay = (attempt: number): number => RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)] ?? 30_000;

export const liveUrl = (where: Pick<Location, 'protocol' | 'host'>): string =>
  `${where.protocol === 'https:' ? 'wss' : 'ws'}://${where.host}${LIVE_PATH}`;

export interface LiveDeps {
  readonly socket: (url: string) => LiveSocket;
  readonly later: (run: () => void, ms: number) => unknown;
  readonly cancel: (timer: unknown) => void;
  readonly url: () => string;
}

const browser: LiveDeps = {
  socket: (url) => new WebSocket(url) as unknown as LiveSocket,
  later: (run, ms) => setTimeout(run, ms),
  cancel: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
  url: () => liveUrl(location),
};

export function connectLive(handlers: LiveHandlers, deps: LiveDeps = browser): LiveConnection {
  let closed = false;
  let attempt = 0;
  let everOpened = false;
  let socket: LiveSocket | null = null;
  let timer: unknown = null;

  const open = (): void => {
    if (closed) return;
    const ws = deps.socket(deps.url());
    socket = ws;
    ws.onopen = () => {
      attempt = 0;
      if (everOpened) handlers.onReconnect();
      everOpened = true;
    };
    ws.onmessage = (message) => {
      const event = parseLiveEvent(message.data);
      if (event) handlers.onEvent(event);
    };
    ws.onclose = () => {
      socket = null;
      if (!closed) timer = deps.later(open, retryDelay(attempt++));
    };
  };

  open();
  return {
    close() {
      closed = true;
      if (timer !== null) deps.cancel(timer);
      socket?.close();
    },
  };
}
