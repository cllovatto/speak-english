/**
 * The feedback space, for each viewer. DOM tier: one component from its properties.
 */

import { afterEach, describe, expect, test } from 'bun:test';

import '../../src/client/components/feedback.ts';
import type { SeFeedback } from '../../src/client/components/feedback.ts';
import { t } from '../../src/shared/strings.ts';
import { $, fakeApi, feedback, mount, progress, settled, text } from './fakes.ts';

afterEach(() => {
  document.body.innerHTML = '';
});

async function space(props: Partial<SeFeedback>): Promise<SeFeedback> {
  const el = mount<SeFeedback>('se-feedback', props);
  await settled(el);
  return el;
}

describe('before the audio', () => {
  test('says feedback comes after it, to both', async () => {
    for (const viewer of ['student', 'teacher'] as const) {
      const el = await space({ viewer, hasSubmission: false });
      expect(text($(el, '[data-testid="feedback"]'))).toContain(t.feedback.needsSubmission);
      expect($(el, 'textarea')).toBeNull();
    }
  });
});

describe('for the student', () => {
  test('waiting, then given', async () => {
    const waiting = await space({ viewer: 'student', hasSubmission: true, feedback: null });
    expect(text($(waiting, '[data-testid="feedback"]'))).toContain(t.feedback.waiting);
    expect($(waiting, '[data-testid="feedback"]')!.dataset['state']).toBe('waiting');

    const given = await space({
      viewer: 'student',
      hasSubmission: true,
      feedback: feedback({ text: 'Lovely!', audio: { mime: 'audio/mp4', durationMs: 7_000 } }),
    });
    expect(text($(given, '[data-testid="feedback-shown"]'))).toBe('Lovely!');
    expect($(given, '[data-testid="feedback-audio"]')).not.toBeNull();
    expect($(given, '[data-testid="feedback"]')!.dataset['state']).toBe('given');
    expect($(given, 'textarea')).toBeNull();
  });
});

describe('for the teacher', () => {
  test('saving is offered only once the comment changed', async () => {
    const api = fakeApi(progress('teacher', 1));
    const el = await space({
      viewer: 'teacher',
      hasSubmission: true,
      mission: 0,
      api,
      feedback: feedback({ text: 'Old' }),
    });
    const save = $<HTMLButtonElement>(el, '[data-testid="feedback-save"]')!;
    const area = $<HTMLTextAreaElement>(el, '[data-testid="feedback-text"]')!;
    expect(area.value).toBe('Old');
    expect(save.disabled).toBe(true);

    let reported = false;
    el.addEventListener('progress', () => (reported = true));
    area.value = 'New comment';
    area.dispatchEvent(new Event('input'));
    await settled(el);
    expect(save.disabled).toBe(false);
    save.click();
    await settled(el);
    expect(api.calls).toEqual([{ method: 'saveFeedback', args: [0, 'New comment'] }]);
    expect(reported).toBe(true);
  });

  test('a failed save says so', async () => {
    const api = fakeApi(progress('teacher', 1));
    api.failWith = 500;
    const el = await space({ viewer: 'teacher', hasSubmission: true, mission: 0, api });
    const area = $<HTMLTextAreaElement>(el, '[data-testid="feedback-text"]')!;
    area.value = 'x';
    area.dispatchEvent(new Event('input'));
    await settled(el);
    $<HTMLButtonElement>(el, '[data-testid="feedback-save"]')!.click();
    await settled(el);
    expect(text(el.shadowRoot!.querySelector('.status'))).toBe(t.feedback.failed);
  });

  test('a spoken reply can be recorded, and removed once there is one', async () => {
    const api = fakeApi(progress('teacher', 1));
    const without = await space({ viewer: 'teacher', hasSubmission: true, mission: 0, api });
    expect($(without, '[data-testid="feedback-recorder"]')).not.toBeNull();
    expect($(without, '[data-testid="feedback-remove-audio"]')).toBeNull();

    const withAudio = await space({
      viewer: 'teacher',
      hasSubmission: true,
      mission: 0,
      api,
      feedback: feedback({ audio: { mime: 'audio/webm', durationMs: 3_000 } }),
    });
    $<HTMLButtonElement>(withAudio, '[data-testid="feedback-remove-audio"]')!.click();
    await settled(withAudio);
    expect(api.calls.map((c) => c.method)).toEqual(['removeFeedbackAudio']);
  });
});
