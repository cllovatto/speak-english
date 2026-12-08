/**
 * Microphone recording over MediaRecorder, apart from any component so its choices can
 * be tested without a browser.
 *
 * Browsers disagree on what they can record: Chrome and Firefox make WebM/Opus, Safari
 * (every browser on an iPhone) makes MP4/AAC. The recording is kept in whatever the
 * browser made, and the server stores the type beside the bytes, so it plays back on
 * the device that recorded it and on the teacher's.
 */

import { LIMITS } from '../shared/wire.ts';

/** In order of preference: Opus is smaller for speech, MP4 is what Safari has. */
export const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'] as const;

/** The first type the browser can record, or '' to let it pick its own default. */
export function pickMimeType(isTypeSupported: (type: string) => boolean): string {
  return PREFERRED_TYPES.find((type) => isTypeSupported(type)) ?? '';
}

export type RecorderFailure = 'unsupported' | 'denied' | 'failed';

/** What a failure to start means to the student, from the error the browser threw. */
export function failureOf(error: unknown): RecorderFailure {
  const name =
    error instanceof Error || (typeof error === 'object' && error !== null) ? (error as { name?: string }).name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'NotSupportedError' || name === 'TypeError') return 'unsupported';
  return 'failed';
}

export const canRecordAudio = (): boolean =>
  typeof MediaRecorder !== 'undefined' && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export interface Take {
  readonly blob: Blob;
  readonly durationMs: number;
}

export interface Recording {
  /** Resolves with the take when stopped, by `stop()` or by reaching the length limit. */
  readonly done: Promise<Take>;
  stop(): void;
  /** 0 to 1, the loudness right now, for the level meter. */
  level(): number;
  /** Milliseconds since recording started. */
  elapsed(): number;
}

/** Ask for the microphone and start recording. Rejects with the browser's error when it cannot. */
export async function startRecording(maxMs: number = LIMITS.maxRecordingMs): Promise<Recording> {
  if (!canRecordAudio()) throw Object.assign(new Error('MediaRecorder unavailable'), { name: 'NotSupportedError' });
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
  const chunks: Blob[] = [];
  const started = performance.now();

  /* The meter is optional: a browser without Web Audio still records. */
  let analyser: AnalyserNode | null = null;
  let context: AudioContext | null = null;
  try {
    context = new AudioContext();
    analyser = context.createAnalyser();
    analyser.fftSize = 256;
    context.createMediaStreamSource(stream).connect(analyser);
  } catch {
    analyser = null;
  }
  const samples = new Uint8Array(analyser?.fftSize ?? 0);

  const release = (): void => {
    for (const track of stream.getTracks()) track.stop();
    void context?.close().catch(() => {});
  };

  const done = new Promise<Take>((resolve, reject) => {
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    });
    recorder.addEventListener('stop', () => {
      release();
      const durationMs = Math.min(performance.now() - started, maxMs);
      resolve({ blob: new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }), durationMs });
    });
    recorder.addEventListener('error', (event) => {
      release();
      reject((event as ErrorEvent).error ?? new Error('recording failed'));
    });
  });

  /* A timeslice, so a long take is gathered as it goes rather than all at the stop. */
  recorder.start(1000);
  const limit = setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), maxMs);
  void done.finally(() => clearTimeout(limit)).catch(() => {});

  return {
    done,
    stop: () => {
      if (recorder.state !== 'inactive') recorder.stop();
    },
    level: () => {
      if (!analyser) return 0;
      analyser.getByteTimeDomainData(samples);
      let peak = 0;
      for (const v of samples) peak = Math.max(peak, Math.abs(v - 128));
      return Math.min(1, peak / 64);
    },
    elapsed: () => performance.now() - started,
  };
}
