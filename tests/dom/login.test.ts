/**
 * The PIN screen. DOM tier: one component, with a fake API.
 */

import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/login.ts';
import type { SeLogin } from '../../src/client/components/login.ts';
import { t } from '../../src/shared/strings.ts';
import { $, fakeApi, mount, progress, settled, text } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

async function type(el: SeLogin, value: string): Promise<void> {
  const input = $<HTMLInputElement>(el, '[data-testid="pin"]')!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  await settled(el);
}

const submit = async (el: SeLogin): Promise<void> => {
  $<HTMLFormElement>(el, 'form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await settled(el);
};

describe('the PIN screen', () => {
  test('takes digits only, and needs four', async () => {
    const el = mount<SeLogin>('se-login', { api: fakeApi() });
    await settled(el);
    const button = $<HTMLButtonElement>(el, '[data-testid="login-submit"]')!;
    expect(button.disabled).toBe(true);
    await type(el, '12a');
    expect($<HTMLInputElement>(el, '[data-testid="pin"]')!.value).toBe('12');
    await type(el, '1234');
    expect(button.disabled).toBe(false);
  });

  test('a right PIN announces who signed in', async () => {
    const api = fakeApi(progress('teacher'));
    const el = mount<SeLogin>('se-login', { api });
    await settled(el);
    let role: unknown;
    el.addEventListener('signed-in', (e) => (role = (e as CustomEvent).detail));
    await type(el, '2222');
    await submit(el);
    expect(api.calls).toEqual([{ method: 'login', args: ['2222'] }]);
    expect(role).toBe('teacher');
  });

  test('a wrong PIN, too many, and no connection each say so, and clear the field', async () => {
    for (const [status, message] of [
      [401, t.login.wrong],
      [429, t.login.tooMany],
      [503, t.login.offline],
    ] as const) {
      const api = fakeApi();
      api.failWith = status;
      const el = mount<SeLogin>('se-login', { api });
      await settled(el);
      await type(el, '0000');
      await submit(el);
      expect(text($(el, '[data-testid="login-error"]'))).toBe(message);
      expect($<HTMLInputElement>(el, '[data-testid="pin"]')!.value).toBe('');
      expect($(el, 'form')!.hasAttribute('data-shake')).toBe(true);
      el.remove();
    }
  });

  test('a notice replaces the introduction', async () => {
    const el = mount<SeLogin>('se-login', { api: fakeApi(), notice: t.sessionExpired });
    await settled(el);
    expect(text($(el, '[data-testid="login-notice"]'))).toBe(t.sessionExpired);
  });
});
