import { LIMITS } from '../shared/wire.ts';

export const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'] as const;

export function pickMimeType(isTypeSupported: (type: string) => boolean): string {
  return PREFERRED_TYPES.find((type) => isTypeSupported(type)) ?? '';
}

export type RecorderFailure = 'unsupported' | 'denied' | 'failed';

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
  readonly done: Promise<Take>;
  stop(): void;
  level(): number;
  elapsed(): number;
}

export async function startRecording(maxMs: number = LIMITS.maxRecordingMs): Promise<Recording> {
  if (!canRecordAudio()) throw Object.assign(new Error('MediaRecorder unavailable'), { name: 'NotSupportedError' });
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
  const chunks: Blob[] = [];
  const started = performance.now();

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
