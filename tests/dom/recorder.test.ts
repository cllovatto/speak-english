/**
 * The recorder's states, driven by a fake microphone. DOM tier: HappyDOM has no
 * MediaRecorder, so `start` is replaced; recording with a real (fake-device) microphone
 * is in tests/e2e.
 */

import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/recorder.ts';
import type { SeRecorder } from '../../src/client/components/recorder.ts';
import { t } from '../../src/shared/strings.ts';
import { $, fakeRecording, mount, settled, text } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

const click = async (el: SeRecorder, testid: string): Promise<void> => {
  const button = $<HTMLButtonElement>(el, `[data-testid="${testid}"]`);
  if (!button) throw new Error(`no ${testid} button`);
  button.click();
  await settled(el);
};

function recorder(props: Partial<SeRecorder> = {}) {
  /* A new recording per start, as the real microphone gives: a retake must not get the old, finished one. */
  const takes: ReturnType<typeof fakeRecording>[] = [];
  const uploads: number[] = [];
  const el = mount<SeRecorder>('se-recorder', {
    start: async () => {
      const recording = fakeRecording();
      takes.push(recording);
      return recording;
    },
    supported: () => true,
    upload: async (take) => {
      uploads.push(take.durationMs);
    },
    ...props,
  });
  return { el, takes, uploads };
}

describe('the recorder', () => {
  test('record, stop, listen, send', async () => {
    const { el, takes, uploads } = recorder();
    await settled(el);
    expect($(el, '[data-testid="record"]')).not.toBeNull();

    await click(el, 'record');
    expect($(el, '[data-testid="stop"]')).not.toBeNull();
    expect($(el, '[data-testid="timer"]')).not.toBeNull();

    await click(el, 'stop');
    expect(takes.map((r) => r.stopped)).toEqual([true]);
    expect($(el, '[data-testid="take"]')).not.toBeNull();
    expect(text($(el, '[data-testid="send"]'))).toBe(t.recorder.send);

    await click(el, 'send');
    expect(uploads).toEqual([4_000]);
    expect(text($(el, '[data-testid="recorder-message"]'))).toBe(t.recorder.sent);
    expect($(el, '[data-testid="take"]')).toBeNull();
  });

  test('a take can be thrown away and recorded again', async () => {
    const { el } = recorder();
    await settled(el);
    await click(el, 'record');
    await click(el, 'stop');
    await click(el, 'retake');
    expect($(el, '[data-testid="stop"]')).not.toBeNull();
    await click(el, 'stop');
    expect($(el, '[data-testid="take"]')).not.toBeNull();
  });

  test('a failed upload keeps the take and says so', async () => {
    const { el } = recorder({
      upload: async () => {
        throw new Error('offline');
      },
    });
    await settled(el);
    await click(el, 'record');
    await click(el, 'stop');
    await click(el, 'send');
    expect($(el, '[data-testid="take"]')).not.toBeNull();
    expect(text($(el, '[data-testid="recorder-message"]'))).toBe(t.recorder.failed);
  });

  test('a blocked microphone says how to allow it', async () => {
    const { el } = recorder({
      start: async () => {
        throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
      },
    });
    await settled(el);
    await click(el, 'record');
    expect(text($(el, '[data-testid="recorder-message"]'))).toBe(t.recorder.denied);
    expect($(el, '[data-testid="record"]')).not.toBeNull();
  });

  test('a browser that cannot record says so', async () => {
    const { el } = recorder({ supported: () => false });
    await settled(el);
    await click(el, 'record');
    expect(text($(el, '[data-testid="recorder-message"]'))).toBe(t.recorder.unsupported);
  });

  test('sent audio is playable and can be replaced', async () => {
    const { el } = recorder({ existing: { src: '/api/missions/0/audio', durationMs: 42_000 } });
    await settled(el);
    expect($(el, '[data-testid="sent-audio"]')).not.toBeNull();
    expect($(el, '[data-testid="record"]')!.getAttribute('aria-label')).toBe(t.recorder.retake);
    await click(el, 'record');
    await click(el, 'stop');
    expect(text($(el, '[data-testid="send"]'))).toBe(t.recorder.resend);
  });

  test('frozen audio is playable, not replaceable', async () => {
    const { el } = recorder({ existing: { src: '/api/missions/0/audio', durationMs: 42_000 }, frozen: true });
    await settled(el);
    expect($(el, '[data-testid="sent-audio"]')).not.toBeNull();
    expect($(el, '[data-testid="record"]')).toBeNull();
    expect(text($(el, '[data-testid="frozen"]'))).toBe(t.recorder.frozen);
  });

  test('the teacher’s recorder saves a reply', async () => {
    const { el } = recorder({ kind: 'teacher' });
    await settled(el);
    await click(el, 'record');
    await click(el, 'stop');
    expect(text($(el, '[data-testid="send"]'))).toBe(t.recorder.saveReply);
    await click(el, 'send');
    expect(text($(el, '[data-testid="recorder-message"]'))).toBe(t.recorder.replySaved);
  });
});
