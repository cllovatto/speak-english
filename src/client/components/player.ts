/**
 * A play/pause button and a progress track for one recording.
 *
 * Not the browser's <audio controls>: those are a different widget on every phone, too
 * small to tap on some, and cannot send the session cookie on a range request in Safari.
 * The audio is fetched once, on the first tap, and played from a blob URL.
 */

import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { t } from '../../shared/strings.ts';
import { base } from '../theme.ts';

@customElement('se-player')
export class SePlayer extends LitElement {
  static override styles = [
    base,
    css`
      :host {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 12px 8px 8px;
        border-radius: 14px;
        background: var(--c-soft-green);
      }

      button {
        width: 44px;
        height: 44px;
        padding: 0;
        border-radius: 50%;
        flex: none;
        display: grid;
        place-items: center;
        background: var(--c-success);
        color: var(--c-on-success);
      }

      @media (hover: hover) and (pointer: fine) {
        button:hover:not(:disabled) {
          background: var(--c-primary-2);
        }
      }

      svg {
        width: 18px;
        height: 18px;
      }

      .track {
        flex: 1;
        height: 8px;
        border-radius: 99px;
        overflow: hidden;
        background: color-mix(in oklab, var(--c-success) 20%, transparent);
      }

      .fill {
        height: 100%;
        background: var(--c-success);
        transform-origin: left center;
        transform: scaleX(var(--progress, 0));
        transition: transform 120ms linear;
      }

      .time {
        font: 600 13px/1 var(--font-mono);
        color: var(--c-muted);
        min-width: 38px;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }

      .label {
        font-size: 13px;
        color: var(--c-muted);
      }
    `,
  ];

  /** Where to fetch the recording from, on first play. */
  @property() src = '';
  /** A recording already in memory, such as a take not yet sent. Wins over `src`. */
  @property({ attribute: false }) blob: Blob | null = null;
  @property({ type: Number, attribute: 'duration-ms' }) durationMs = 0;
  @property() label = '';
  /** How to fetch `src`; the app passes the API's, which carries the session. */
  @property({ attribute: false }) fetchAudio: ((path: string) => Promise<Blob>) | null = null;

  @state() private playing = false;
  @state() private loading = false;
  @state() private position = 0;

  private audio: HTMLAudioElement | null = null;
  private url: string | null = null;
  private frame = 0;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.reset();
  }

  protected override willUpdate(changed: Map<string, unknown>): void {
    /* A new recording replaces the old one; the old blob URL would leak otherwise. */
    if (changed.has('src') || changed.has('blob')) this.reset();
  }

  private reset(): void {
    this.audio?.pause();
    this.audio = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    cancelAnimationFrame(this.frame);
    this.playing = false;
    this.position = 0;
  }

  private async load(): Promise<HTMLAudioElement> {
    if (this.audio) return this.audio;
    const blob = this.blob ?? (this.fetchAudio && this.src ? await this.fetchAudio(this.src) : null);
    if (!blob) throw new Error('nothing to play');
    this.url = URL.createObjectURL(blob);
    const audio = new Audio(this.url);
    audio.addEventListener('ended', () => {
      this.playing = false;
      this.position = 0;
      cancelAnimationFrame(this.frame);
    });
    audio.addEventListener('pause', () => {
      this.playing = false;
    });
    this.audio = audio;
    return audio;
  }

  private tick = (): void => {
    if (!this.audio) return;
    this.position = this.audio.currentTime * 1000;
    if (this.playing) this.frame = requestAnimationFrame(this.tick);
  };

  private async toggle(): Promise<void> {
    if (this.playing) {
      this.audio?.pause();
      return;
    }
    this.loading = true;
    try {
      const audio = await this.load();
      await audio.play();
      this.playing = true;
      this.frame = requestAnimationFrame(this.tick);
    } catch {
      this.playing = false;
    } finally {
      this.loading = false;
    }
  }

  protected override render() {
    const duration =
      this.durationMs || (this.audio && Number.isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0);
    const progress = duration > 0 ? Math.min(1, this.position / duration) : 0;
    return html`
      <button
        type="button"
        data-testid="play"
        aria-label=${this.playing ? t.player.pause : t.player.play}
        ?disabled=${this.loading}
        @click=${() => void this.toggle()}
      >
        ${
          this.playing
            ? html`<svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M6 4h4v16H6zm8 0h4v16h-4z" />
              </svg>`
            : html`<svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M7 4.5v15l12.5-7.5z" />
              </svg>`
        }
      </button>
      ${this.label ? html`<span class="label">${this.label}</span>` : null}
      <div class="track" aria-hidden="true"><div class="fill" style="--progress:${progress}"></div></div>
      <span class="time" data-testid="duration"
        >${t.seconds(this.playing || this.position > 0 ? this.position : duration)}</span
      >
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-player': SePlayer;
  }
}
