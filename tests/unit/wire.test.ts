import { describe, expect, test } from 'bun:test';

import { PREFERRED_TYPES, failureOf, pickMimeType } from '../../src/client/recorder.ts';
import { CONTENT_SECURITY_POLICY, securityHeaders } from '../../src/server/headers.ts';
import { LIMITS, baseType, isAudioType, parseLiveEvent } from '../../src/shared/wire.ts';

describe('audio types', () => {
  test('what MediaRecorder makes is accepted, with or without codecs', () => {
    for (const type of ['audio/webm;codecs=opus', 'audio/mp4', 'AUDIO/OGG; codecs=opus', 'audio/wav']) {
      expect(isAudioType(type)).toBe(true);
    }
  });

  test('anything else is refused', () => {
    for (const type of ['', 'text/plain', 'video/webm', 'application/octet-stream', 'audio/x-evil']) {
      expect(isAudioType(type)).toBe(false);
    }
  });

  test('baseType drops parameters and case', () => {
    expect(baseType('Audio/WebM; codecs=opus')).toBe('audio/webm');
  });

  test('a recording can hold the 30 to 60 seconds the challenge asks for, with room', () => {
    expect(LIMITS.maxRecordingMs).toBeGreaterThanOrEqual(120_000);
  });
});

describe('the recorder', () => {
  test('prefers Opus, and falls back to MP4 for Safari', () => {
    expect(pickMimeType(() => true)).toBe(PREFERRED_TYPES[0]);
    expect(pickMimeType((t) => t === 'audio/mp4')).toBe('audio/mp4');
    expect(pickMimeType(() => false)).toBe('');
  });

  test('says why it could not start', () => {
    expect(failureOf(Object.assign(new Error('x'), { name: 'NotAllowedError' }))).toBe('denied');
    expect(failureOf({ name: 'SecurityError' })).toBe('denied');
    expect(failureOf({ name: 'NotFoundError' })).toBe('unsupported');
    expect(failureOf(new TypeError('x'))).toBe('unsupported');
    expect(failureOf(new Error('x'))).toBe('failed');
    expect(failureOf('weird')).toBe('failed');
  });
});

describe('response headers', () => {
  test('the policy allows only this origin, plus blob: audio for the player', () => {
    expect(CONTENT_SECURITY_POLICY).toContain("script-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("media-src 'self' blob:");
    expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
    expect(CONTENT_SECURITY_POLICY).not.toContain('unsafe-eval');
  });

  test('the microphone is allowed for this origin, and HSTS only in production', () => {
    expect(securityHeaders(false)['Permissions-Policy']).toContain('microphone=(self)');
    expect(securityHeaders(false)['Strict-Transport-Security']).toBeUndefined();
    expect(securityHeaders(true)['Strict-Transport-Security']).toBeDefined();
  });
});

describe('live events', () => {
  test('read back what the server sends', () => {
    const event = { type: 'submitted', mission: 4, by: 'student' } as const;
    expect(parseLiveEvent(JSON.stringify(event))).toEqual(event);
    expect(parseLiveEvent(JSON.stringify({ type: 'feedback', mission: 0, by: 'teacher' }))).toEqual({
      type: 'feedback',
      mission: 0,
      by: 'teacher',
    });
  });

  test('ignore anything else', () => {
    for (const data of [
      'nope',
      '{',
      'null',
      '[]',
      JSON.stringify({ type: 'deleted', mission: 1, by: 'student' }),
      JSON.stringify({ type: 'submitted', mission: -1, by: 'student' }),
      JSON.stringify({ type: 'submitted', mission: 1.5, by: 'student' }),
      JSON.stringify({ type: 'submitted', mission: 1, by: 'admin' }),
      JSON.stringify({ type: 'submitted', by: 'student' }),
    ]) {
      expect(parseLiveEvent(data)).toBeNull();
    }
    expect(parseLiveEvent(new ArrayBuffer(2))).toBeNull();
  });
});
