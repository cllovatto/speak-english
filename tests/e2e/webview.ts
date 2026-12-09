export type View = InstanceType<typeof Bun.WebView>;

export interface Size {
  readonly width: number;
  readonly height: number;
}

export const PHONE: Size = { width: 390, height: 844 };
export const SMALL_PHONE: Size = { width: 320, height: 640 };
export const DESKTOP: Size = { width: 1280, height: 900 };

const FETCH_TRACKER = `(() => {
  let pending = 0;
  const native = window.fetch;
  window.fetch = function (...args) {
    pending++;
    return native.apply(this, args).finally(() => { pending--; });
  };
  Object.defineProperty(window, '__sePending', { get: () => pending });
})()`;

export const RUNNING = (under = 'document') => `(() => {
  const roots = [${under} === document ? document : (${under}.shadowRoot || ${under})];
  for (let i = 0; i < roots.length; i++) {
    for (const el of roots[i].querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
  }
  const found = [];
  for (const root of roots) {
    for (const a of root.getAnimations()) {
      if (a.playState !== 'running') continue;
      const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
      found.push({
        name: a.animationName || a.transitionProperty || '?',
        infinite: !!t && t.iterations === Infinity,
        target: a.effect && a.effect.target ? a.effect.target.tagName.toLowerCase() + '.' + String(a.effect.target.className || '').split(' ')[0] : '?',
      });
    }
  }
  return found;
})()`;

const QUIET = `(() => {
  if (window.__sePending) return false;
  if (document.querySelector('se-app')?.phase === 'loading') return false;
  return ${RUNNING()}.every((a) => a.infinite);
})()`;

export async function waitUntil(
  view: View,
  expr: string,
  { timeout = 8000, interval = 25, stable = 1 } = {},
): Promise<void> {
  const deadline = Date.now() + timeout;
  let run = 0;
  for (;;) {
    let ok = false;
    try {
      ok = Boolean(await view.evaluate(expr));
    } catch {}
    run = ok ? run + 1 : 0;
    if (run >= stable) return;
    if (Date.now() >= deadline)
      throw new Error(`waitUntil timed out after ${timeout}ms: ${expr.replace(/\s+/g, ' ').slice(0, 200)}`);
    await Bun.sleep(interval);
  }
}

export async function settle(view: View): Promise<void> {
  await Bun.sleep(32);
  try {
    await waitUntil(view, QUIET, { stable: 2 });
  } catch {
    const running = await view.evaluate(RUNNING()).catch(() => '?');
    throw new Error(`page did not settle: ${JSON.stringify(running)}`);
  }
  await Bun.sleep(16);
}

export interface ConsoleLog {
  readonly type: string;
  readonly text: string;
}

const logs = new WeakMap<View, ConsoleLog[]>();

export interface OpenOptions {
  readonly size?: Size;
  readonly reducedMotion?: boolean;
}

export async function emulate(view: View, size: Size): Promise<void> {
  const mobile = size.width < 768;
  await view.cdp('Emulation.setDeviceMetricsOverride', {
    width: size.width,
    height: size.height,
    deviceScaleFactor: mobile ? 3 : 1,
    mobile,
  });
  await view.cdp(
    'Emulation.setTouchEmulationEnabled',
    mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false },
  );
}

export async function open(url: string, options: OpenOptions = {}): Promise<View> {
  const captured: ConsoleLog[] = [];
  const size = options.size ?? PHONE;
  const view = new Bun.WebView({
    backend: { type: 'chrome', argv: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
    headless: true,
    width: Math.max(size.width, 500),
    height: size.height,
    console: (type: string, ...args: unknown[]) => {
      captured.push({ type, text: args.map(String).join(' ') });
    },
  });
  logs.set(view, captured);

  view.addEventListener('Network.responseReceived', (event: Event) => {
    const d = (event as unknown as { data?: { response?: { status?: number; url?: string } } }).data;
    const status = d?.response?.status ?? 0;
    if (status >= 400 && status !== 401)
      captured.push({ type: 'error', text: `HTTP ${status} ${d?.response?.url ?? ''}` });
  });
  view.addEventListener('Network.loadingFailed', (event: Event) => {
    const d = (event as unknown as { data?: { errorText?: string } }).data;
    captured.push({ type: 'error', text: `loadingFailed ${d?.errorText ?? ''}` });
  });

  await view.navigate('about:blank');
  await view.cdp('Network.enable', {});
  await view.cdp('Page.enable', {});
  await view.cdp('Page.addScriptToEvaluateOnNewDocument', { source: FETCH_TRACKER });
  await view.cdp('Network.clearBrowserCookies', {});
  await emulate(view, size);
  if (options.reducedMotion) {
    await view.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  }
  await view.navigate(url);
  await waitUntil(view, `!!document.querySelector('se-app')?.shadowRoot`);
  await settle(view);
  return view;
}

export const consoleErrors = (view: View): string[] =>
  (logs.get(view) ?? []).filter((l) => l.type === 'error').map((l) => l.text);

export async function centreOf(view: View, locator: string): Promise<{ x: number; y: number }> {
  const exists = await view.evaluate(`!!(${locator})`);
  if (!exists) throw new Error(`no element: ${locator}`);
  await view.evaluate(`${locator}.scrollIntoView({ block: 'center', behavior: 'instant' })`);
  await waitUntil(
    view,
    `(() => { const r = ${locator}.getBoundingClientRect(); const k = Math.round(r.top) + ':' + Math.round(r.left);
       const same = window.__seRect === k; window.__seRect = k; return same; })()`,
    { stable: 2 },
  );
  return (await view.evaluate(
    `(() => { const r = ${locator}.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
  )) as { x: number; y: number };
}

export async function tap(view: View, locator: string): Promise<void> {
  const { x, y } = await centreOf(view, locator);
  await view.cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, buttons: 1 });
  await view.cdp('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    clickCount: 1,
    buttons: 0,
  });
}

export async function click(view: View, locator: string): Promise<void> {
  await tap(view, locator);
  await settle(view);
}

export async function typeInto(view: View, locator: string, text: string): Promise<void> {
  await view.evaluate(`${locator}.focus()`);
  await view.cdp('Input.insertText', { text });
}

export async function evaluate<T>(view: View, expr: string): Promise<T> {
  return (await view.evaluate(expr)) as T;
}

export const textOf = (view: View, locator: string): Promise<string> =>
  evaluate<string>(view, `((${locator})?.textContent ?? '').replace(/\\s+/g, ' ').trim()`);

export const hasHorizontalOverflow = (view: View): Promise<boolean> =>
  evaluate<boolean>(view, 'document.documentElement.scrollWidth > window.innerWidth + 1');

const KEY_CODES = { Escape: 27 } as const;

export async function press(view: View, key: keyof typeof KEY_CODES): Promise<void> {
  const base = { key, code: key, windowsVirtualKeyCode: KEY_CODES[key] };
  await view.cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
  await view.cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

export async function touch(view: View, type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) {
  await view.cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
}
