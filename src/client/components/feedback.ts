/**
 * The teacher's space in a mission: a comment and an optional spoken reply.
 *
 * The teacher edits it; the student reads it. Before the student has sent audio there is
 * nothing to give feedback on, and both see a line saying so.
 */

import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { t } from '../../shared/strings.ts';
import type { FeedbackInfo, Progress, Role } from '../../shared/wire.ts';
import { audioPath, type Api } from '../api.ts';
import type { Take } from '../recorder.ts';
import { base } from '../theme.ts';
import './player.ts';
import './recorder.ts';

@customElement('se-feedback')
export class SeFeedback extends LitElement {
  static override styles = [
    base,
    css`
      :host {
        display: block;
      }

      .box {
        display: grid;
        gap: 12px;
        padding: 14px;
        border-radius: 14px;
        background: var(--c-soft);
        border-left: 4px solid var(--c-accent);
        transition:
          background-color var(--dur-base) ease,
          border-color var(--dur-base) ease;
      }

      .box[data-state='given'] {
        background: var(--c-soft-green);
        border-left-color: var(--c-success);
      }

      h4 {
        margin: 0;
        font-size: 15px;
        color: var(--c-primary-text);
      }

      .text {
        margin: 0;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .muted {
        margin: 0;
        color: var(--c-muted);
        font-size: 14px;
      }

      textarea {
        display: block;
        width: 100%;
        min-height: 110px;
        resize: vertical;
        border: 1px solid var(--c-line);
        border-radius: 12px;
        padding: 12px;
        font: 16px/1.5 var(--font);
        color: var(--c-ink);
        background: var(--c-surface);
        transition: border-color var(--dur-base) ease;
      }

      textarea:focus {
        outline: none;
        border-color: var(--c-accent);
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: center;
      }

      h5 {
        margin: 4px 0 0;
        font-size: 14px;
        color: var(--c-muted);
      }

      .status {
        margin: 0;
        font-size: 14px;
        color: var(--c-muted);
      }

      .status[data-tone='error'] {
        color: var(--c-danger);
      }
    `,
  ];

  @property({ type: Number }) mission = 0;
  @property() viewer: Role = 'student';
  @property({ attribute: false }) feedback: FeedbackInfo | null = null;
  /** Whether the student has sent audio; feedback is about that audio. */
  @property({ type: Boolean, attribute: 'has-submission' }) hasSubmission = false;
  @property({ attribute: false }) api: Api | null = null;

  @state() private draft: string | null = null;
  @state() private status = '';
  @state() private tone: 'info' | 'error' = 'info';
  @state() private saving = false;

  private emit(progress: Progress): void {
    this.dispatchEvent(new CustomEvent('progress', { detail: progress, bubbles: true, composed: true }));
  }

  private async save(): Promise<void> {
    if (!this.api || this.draft === null) return;
    this.saving = true;
    this.tone = 'info';
    this.status = t.feedback.saving;
    try {
      this.emit(await this.api.saveFeedback(this.mission, this.draft));
      this.draft = null;
      this.status = t.feedback.saved;
    } catch {
      this.tone = 'error';
      this.status = t.feedback.failed;
    } finally {
      this.saving = false;
    }
  }

  private uploadReply = async (take: Take): Promise<void> => {
    if (!this.api) throw new Error('no api');
    this.emit(await this.api.sendFeedbackAudio(this.mission, take.blob, take.durationMs));
  };

  private async removeReply(): Promise<void> {
    if (!this.api) return;
    try {
      this.emit(await this.api.removeFeedbackAudio(this.mission));
    } catch {
      this.tone = 'error';
      this.status = t.feedback.failed;
    }
  }

  private teacherView() {
    const saved = this.feedback?.text ?? '';
    const value = this.draft ?? saved;
    const audio = this.feedback?.audio ?? null;
    return html`
      <label for="feedback-text"><h4>${t.feedback.title}</h4></label>
      <textarea
        id="feedback-text"
        data-testid="feedback-text"
        placeholder=${t.feedback.placeholder}
        maxlength="5000"
        .value=${value}
        @input=${(e: Event) => {
          this.draft = (e.target as HTMLTextAreaElement).value;
          this.status = '';
        }}
      ></textarea>
      <div class="actions">
        <button
          type="button"
          data-testid="feedback-save"
          ?disabled=${this.saving || this.draft === null || this.draft === saved}
          @click=${() => void this.save()}
        >
          ${t.feedback.save}
        </button>
        <p class="status" role="status" data-tone=${this.tone} ?data-empty=${this.status === ''}>${this.status}</p>
      </div>
      <h5>${t.feedback.audioTitle}</h5>
      <se-recorder
        kind="teacher"
        data-testid="feedback-recorder"
        .existing=${audio ? { src: audioPath.feedback(this.mission), durationMs: audio.durationMs } : null}
        .upload=${this.uploadReply}
        .fetchAudio=${this.api ? (path: string) => this.api!.audio(path) : null}
      ></se-recorder>
      ${
        audio
          ? html`<div class="actions enter">
              <button
                type="button"
                class="secondary"
                data-testid="feedback-remove-audio"
                @click=${() => void this.removeReply()}
              >
                ${t.feedback.removeAudio}
              </button>
            </div>`
          : null
      }
    `;
  }

  private studentView() {
    const f = this.feedback;
    const given = f && (f.text.trim() !== '' || f.audio);
    if (!given)
      return html`<h4>${t.feedback.title}</h4>
        <p class="muted enter">${t.feedback.waiting}</p>`;
    return html`
      <h4>${t.feedback.title}</h4>
      ${f.text.trim() ? html`<p class="text enter" lang="en" data-testid="feedback-shown">${f.text}</p>` : null}
      ${
        f.audio
          ? html`<se-player
              class="enter"
              data-testid="feedback-audio"
              src=${audioPath.feedback(this.mission)}
              duration-ms=${f.audio.durationMs}
              .fetchAudio=${this.api ? (path: string) => this.api!.audio(path) : null}
            ></se-player>`
          : null
      }
    `;
  }

  protected override render() {
    const given = !!this.feedback && (this.feedback.text.trim() !== '' || !!this.feedback.audio);
    if (!this.hasSubmission) {
      return html`<div class="box" data-testid="feedback" data-state="none">
        <h4>${t.feedback.title}</h4>
        <p class="muted">${t.feedback.needsSubmission}</p>
      </div>`;
    }
    return html`
      <div class="box" data-testid="feedback" data-state=${given ? 'given' : 'waiting'}>
        ${this.viewer === 'teacher' ? this.teacherView() : this.studentView()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-feedback': SeFeedback;
  }
}
