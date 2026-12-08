/**
 * Record, listen, send. Used by the student for a mission's audio and by the teacher for
 * a spoken reply; `kind` picks the words, `upload` does the sending.
 *
 * A take lives only in memory until it is sent: nothing reaches the server, or the
 * teacher, until the student chooses to send it.
 */

import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';

import { t } from '../../shared/strings.ts';
import { LIMITS } from '../../shared/wire.ts';
import { canRecordAudio, failureOf, startRecording, type Recording, type Take } from '../recorder.ts';
import { base } from '../theme.ts';
import './player.ts';

type Phase = 'idle' | 'starting' | 'recording' | 'recorded' | 'sending';

export interface ExistingAudio {
  readonly src: string;
  readonly durationMs: number;
}

/** How a recording starts; swapped for a fake in the DOM tier, which has no microphone. */
export type Start = (maxMs: number) => Promise<Recording>;

@customElement('se-recorder')
export class SeRecorder extends LitElement {
  static override styles = [
    base,
    css`
      :host {
        display: grid;
        gap: 12px;
      }

      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
      }

      .row > button {
        flex: 1 1 140px;
      }

      .mic {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .mic button {
        position: relative;
        width: 64px;
        height: 64px;
        padding: 0;
        flex: none;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: var(--c-on-accent);
        background: var(--c-accent);
      }

      @media (hover: hover) and (pointer: fine) {
        .mic button:hover:not(:disabled) {
          background: var(--c-accent-2);
        }
      }

      .mic svg {
        width: 26px;
        height: 26px;
      }

      /* Rings that leave the button while it records: the one sign a glance needs. */
      .mic[data-recording] button::before,
      .mic[data-recording] button::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 50%;
        border: 3px solid var(--c-accent);
        animation: ring 1.6s var(--ease-out) infinite;
      }

      .mic[data-recording] button::after {
        animation-delay: 0.8s;
      }

      @keyframes ring {
        from {
          opacity: 0.7;
          transform: scale(1);
        }
        to {
          opacity: 0;
          transform: scale(1.6);
        }
      }

      .mic .hint {
        display: grid;
        font-size: 14px;
        color: var(--c-muted);
      }

      .mic .hint strong {
        color: var(--c-ink);
        font-size: 16px;
      }

      .timer {
        font: 700 18px/1 var(--font-mono);
        font-variant-numeric: tabular-nums;
        color: var(--c-ink);
      }

      .meter {
        display: flex;
        align-items: center;
        gap: 4px;
        height: 28px;
      }

      .meter i {
        width: 5px;
        height: 100%;
        border-radius: 3px;
        background: var(--c-accent);
        transform-origin: center;
        transform: scaleY(calc(0.15 + var(--level, 0) * var(--k)));
        transition: transform 90ms linear;
      }

      .message {
        margin: 0;
        font-size: 14px;
        color: var(--c-muted);
        min-height: 1.4em;
      }

      .message[data-tone='error'] {
        color: var(--c-danger);
      }

      .message[data-tone='success'] {
        color: var(--c-success);
        font-weight: 700;
      }
    `,
  ];

  @property() kind: 'student' | 'teacher' = 'student';
  @property({ attribute: false }) existing: ExistingAudio | null = null;
  /** The stored audio can no longer be replaced. */
  @property({ type: Boolean }) frozen = false;
  @property({ attribute: false }) upload: ((take: Take) => Promise<void>) | null = null;
  @property({ attribute: false }) fetchAudio: ((path: string) => Promise<Blob>) | null = null;
  @property({ attribute: false }) start: Start = startRecording;
  @property({ attribute: false }) supported: () => boolean = canRecordAudio;

  @state() private phase: Phase = 'idle';
  @state() private take: Take | null = null;
  @state() private elapsed = 0;
  @state() private message = '';
  @state() private tone: 'info' | 'error' | 'success' = 'info';

  private recording: Recording | null = null;
  private frame = 0;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.recording?.stop();
    cancelAnimationFrame(this.frame);
  }

  private say(message: string, tone: 'info' | 'error' | 'success' = 'info'): void {
    this.message = message;
    this.tone = tone;
  }

  private async begin(): Promise<void> {
    if (!this.supported()) {
      this.say(t.recorder.unsupported, 'error');
      return;
    }
    this.say('');
    this.phase = 'starting';
    try {
      this.recording = await this.start(LIMITS.maxRecordingMs);
    } catch (error) {
      this.phase = this.take ? 'recorded' : 'idle';
      const failure = failureOf(error);
      this.say(
        failure === 'denied'
          ? t.recorder.denied
          : failure === 'unsupported'
            ? t.recorder.unsupported
            : t.recorder.failed,
        'error',
      );
      return;
    }
    this.phase = 'recording';
    this.elapsed = 0;
    this.meter();
    try {
      this.take = await this.recording.done;
      this.phase = 'recorded';
    } catch {
      this.phase = 'idle';
      this.say(t.recorder.failed, 'error');
    } finally {
      this.recording = null;
      cancelAnimationFrame(this.frame);
    }
  }

  /* The meter and the clock are written straight to the elements each frame: through
     Lit state they would re-render the whole recorder sixty times a second. */
  private meter = (): void => {
    const recording = this.recording;
    if (!recording) return;
    const level = recording.level();
    this.renderRoot.querySelector<HTMLElement>('.meter')?.style.setProperty('--level', level.toFixed(2));
    const seconds = Math.floor(recording.elapsed() / 1000);
    if (seconds !== Math.floor(this.elapsed / 1000)) this.elapsed = recording.elapsed();
    this.frame = requestAnimationFrame(this.meter);
  };

  private stop(): void {
    this.recording?.stop();
  }

  private async send(): Promise<void> {
    if (!this.take || !this.upload) return;
    this.phase = 'sending';
    this.say(t.recorder.sending);
    try {
      await this.upload(this.take);
      this.take = null;
      this.phase = 'idle';
      this.say(this.kind === 'student' ? t.recorder.sent : t.recorder.replySaved, 'success');
    } catch {
      this.phase = 'recorded';
      this.say(t.recorder.failed, 'error');
    }
  }

  private micButton(recording: boolean) {
    const label = recording ? t.recorder.stop : this.existing || this.take ? t.recorder.retake : t.recorder.start;
    /* Keyed by the state, so going from ready to recording is new DOM and arrives with .enter
       rather than swapping an icon in place. */
    return keyed(
      recording,
      html`
        <div class="mic enter" ?data-recording=${recording}>
          <button
            type="button"
            data-testid=${recording ? 'stop' : 'record'}
            aria-label=${label}
            ?disabled=${this.phase === 'starting'}
            @click=${() => (recording ? this.stop() : void this.begin())}
          >
            ${
              recording
                ? html`<svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
                  </svg>`
                : html`<svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
                    <path
                      d="M6 11a6 6 0 0 0 12 0M12 17v4"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>`
            }
          </button>
          ${
            recording
              ? html`<span class="timer" data-testid="timer">${t.seconds(this.elapsed)}</span>
                  <span class="meter" aria-hidden="true">
                    ${[0.5, 0.8, 1, 0.8, 0.5].map((k) => html`<i style="--k:${k}"></i>`)}
                  </span>
                  <span class="visually-hidden">${t.recorder.recording}</span>`
              : html`<span class="hint"
                  ><strong>${label}</strong>${t.recorder.limit(LIMITS.maxRecordingMs / 1000)}</span
                >`
          }
        </div>
      `,
    );
  }

  protected override render() {
    const { phase } = this;
    const busy = phase === 'sending';
    const sendLabel =
      this.kind === 'teacher' ? t.recorder.saveReply : this.existing ? t.recorder.resend : t.recorder.send;

    let body;
    if (phase === 'recording' || phase === 'starting') {
      body = this.micButton(phase === 'recording');
    } else if (this.take) {
      body = html`
        <se-player
          class="enter"
          data-testid="take"
          .blob=${this.take.blob}
          duration-ms=${this.take.durationMs}
        ></se-player>
        <div class="row enter">
          <button
            type="button"
            class="secondary"
            data-testid="retake"
            ?disabled=${busy}
            @click=${() => void this.begin()}
          >
            ${t.recorder.retake}
          </button>
          <button type="button" data-testid="send" ?disabled=${busy} @click=${() => void this.send()}>
            ${sendLabel}
          </button>
        </div>
      `;
    } else if (this.existing) {
      body = html`
        <se-player
          class="enter"
          data-testid="sent-audio"
          src=${this.existing.src}
          duration-ms=${this.existing.durationMs}
          .fetchAudio=${this.fetchAudio}
        ></se-player>
        ${this.frozen ? html`<p class="message enter" data-testid="frozen">${t.recorder.frozen}</p>` : this.micButton(false)}
      `;
    } else {
      body = this.frozen ? nothing : this.micButton(false);
    }

    return html`
      ${body}
      <p
        class="message status"
        role="status"
        data-testid="recorder-message"
        data-tone=${this.tone}
        ?data-empty=${this.message === ''}
      >
        ${this.message}
      </p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-recorder': SeRecorder;
  }
}
