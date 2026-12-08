/**
 * One mission: a header that opens it, and inside, its scene, questions, the student's
 * text, the recorder and the teacher's feedback.
 *
 * A locked mission shows its title and what unlocks it, and does not open. Its unlock is
 * animated when it happens, so the student sees what sending the last one earned them.
 */

import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { MISSIONS, missionLabel } from '../../shared/missions.ts';
import type { Status } from '../../shared/progress.ts';
import { t } from '../../shared/strings.ts';
import { LIMITS, type MissionState, type Progress, type Role } from '../../shared/wire.ts';
import { audioPath, type Api } from '../api.ts';
import type { Take } from '../recorder.ts';
import { base } from '../theme.ts';
import './feedback.ts';
import './recorder.ts';
import './scene.ts';

/** How long typing has to pause before the text is saved. */
export const DRAFT_DEBOUNCE_MS = 700;

@customElement('se-mission')
export class SeMission extends LitElement {
  static override styles = [
    base,
    css`
      :host {
        display: block;
        scroll-margin: 140px 0 24px;
      }

      .card {
        border-radius: 18px;
        background: var(--c-surface);
        box-shadow: var(--c-shadow);
        transition:
          box-shadow var(--dur-base) ease,
          opacity var(--dur-base) ease,
          transform var(--dur-slow) var(--ease-out);
      }

      .card[data-open] {
        box-shadow: var(--c-shadow-raised);
      }

      .card[data-current]:not([data-open]) {
        box-shadow:
          0 0 0 2px var(--c-accent),
          var(--c-shadow);
      }

      .card[data-status='locked'] {
        opacity: 0.6;
      }

      /* The moment a mission opens up: a lift and a glow, once. */
      .card[data-unlocked] {
        animation: unlock 700ms var(--ease-out);
      }

      @keyframes unlock {
        0% {
          transform: scale(0.97);
          box-shadow: 0 0 0 0 var(--c-accent);
        }
        50% {
          transform: scale(1.02);
          box-shadow: 0 0 0 6px color-mix(in oklab, var(--c-accent) 40%, transparent);
        }
        100% {
          transform: scale(1);
        }
      }

      .head {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px;
        min-height: 64px;
        text-align: left;
        color: var(--c-ink);
        background: transparent;
        border-radius: 18px;
        font-weight: 400;
      }

      .head:disabled {
        opacity: 1;
        cursor: not-allowed;
      }

      @media (hover: hover) and (pointer: fine) {
        .head:hover:not(:disabled) {
          background: transparent;
        }
        .head:hover:not(:disabled) .chevron {
          transform: translateY(2px);
        }
        .card[data-open] .head:hover .chevron {
          transform: rotate(180deg) translateY(2px);
        }
      }

      .num {
        width: 40px;
        height: 40px;
        flex: none;
        border-radius: 12px;
        display: grid;
        place-items: center;
        font: 700 15px/1 var(--font-mono);
        color: var(--c-primary-text);
        background: var(--c-soft-green);
        transition:
          background-color var(--dur-base) ease,
          color var(--dur-base) ease;
      }

      .card[data-status='sent'] .num,
      .card[data-status='reviewed'] .num {
        color: var(--c-on-success);
        background: var(--c-success);
      }

      .card[data-status='locked'] .num {
        color: var(--c-muted);
        background: var(--c-soft-neutral);
      }

      .titles {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 2px;
      }

      .title {
        font-weight: 700;
        font-size: 17px;
        line-height: 1.3;
      }

      .sub {
        font-size: 13px;
        color: var(--c-muted);
      }

      .badge {
        flex: none;
        padding: 4px 10px;
        border-radius: 99px;
        font-size: 12px;
        font-weight: 700;
        color: var(--c-on-accent);
        background: var(--c-accent);
        animation: pop var(--dur-slow) var(--ease-out) both;
      }

      @keyframes pop {
        from {
          opacity: 0;
          transform: scale(0.9);
        }
      }

      .chevron {
        flex: none;
        width: 22px;
        height: 22px;
        color: var(--c-muted);
        transition: transform var(--dur-slow) var(--ease-in-out);
      }

      .card[data-open] .chevron {
        transform: rotate(180deg);
      }

      .body {
        display: grid;
        gap: 18px;
        padding: 0 14px 16px;
      }

      ul {
        margin: 0;
        padding-left: 22px;
        display: grid;
        gap: 4px;
      }

      .model {
        margin: 0;
        padding: 12px 14px;
        border-radius: 12px;
        background: var(--c-soft);
        border-left: 4px solid var(--c-accent);
      }

      .model strong {
        display: block;
        font-size: 12px;
        letter-spacing: 0.08em;
        color: var(--c-primary-text);
      }

      h4 {
        margin: 0 0 8px;
        font-size: 15px;
        color: var(--c-primary-text);
      }

      textarea {
        display: block;
        width: 100%;
        min-height: 160px;
        resize: vertical;
        border: 1px solid var(--c-line);
        border-radius: 12px;
        padding: 12px;
        font: 18px/1.6 var(--font);
        color: var(--c-ink);
        background: var(--c-bg);
        transition: border-color var(--dur-base) ease;
      }

      textarea:focus {
        outline: none;
        border-color: var(--c-accent);
      }

      .draft-read {
        margin: 0;
        padding: 12px;
        border-radius: 12px;
        background: var(--c-bg);
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        font-size: 17px;
      }

      .draft-status {
        display: block;
        min-height: 1.4em;
        margin-top: 6px;
        font-size: 13px;
        color: var(--c-muted);
      }

      .draft-status[data-tone='error'] {
        color: var(--c-danger);
      }

      .muted {
        margin: 0;
        color: var(--c-muted);
      }
    `,
  ];

  @property({ type: Number }) mission = 0;
  @property({ attribute: false }) state: MissionState | null = null;
  @property() status: Status = 'locked';
  @property() viewer: Role = 'student';
  @property({ type: Boolean, reflect: true }) open = false;
  /** The mission the student should do next; drawn with a ring while closed. */
  @property({ type: Boolean }) current = false;
  @property({ attribute: false }) api: Api | null = null;

  @state() private draft = '';
  @state() private draftStatus = '';
  @state() private draftTone: 'info' | 'error' = 'info';
  @state() private justUnlocked = false;

  private timer: ReturnType<typeof setTimeout> | undefined;
  /** What the server last confirmed, so a progress refresh does not overwrite what is being typed. */
  private savedDraft = '';

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    void this.flush();
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('state')) {
      const incoming = this.state?.draft ?? '';
      /* Only take the server's text when nothing local is waiting to be saved. */
      if (this.timer === undefined && this.draft === this.savedDraft) this.draft = incoming;
      this.savedDraft = incoming;
    }
    if (changed.has('status') && changed.get('status') === 'locked' && this.status !== 'locked') {
      this.justUnlocked = true;
    }
  }

  private emit(progress: Progress): void {
    this.dispatchEvent(new CustomEvent('progress', { detail: progress, bubbles: true, composed: true }));
  }

  private toggle(): void {
    if (this.status === 'locked') return;
    this.dispatchEvent(
      new CustomEvent('toggle-mission', {
        detail: { mission: this.mission, open: !this.open },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onInput(e: Event): void {
    const area = e.target as HTMLTextAreaElement;
    this.draft = area.value;
    this.fit(area);
    this.draftStatus = '';
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), DRAFT_DEBOUNCE_MS);
  }

  /** Grow the text box with its text, so the student reads it whole while recording. */
  private fit(area: HTMLTextAreaElement): void {
    if (!area.clientWidth) return;
    area.style.height = 'auto';
    area.style.height = `${Math.max(160, area.scrollHeight + 2)}px`;
  }

  /** Save the text now, if it changed. */
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    const text = this.draft;
    if (!this.api || text === this.savedDraft) return;
    this.draftTone = 'info';
    this.draftStatus = t.mission.saving;
    try {
      const progress = await this.api.saveDraft(this.mission, text);
      this.savedDraft = text;
      this.draftStatus = t.mission.saved;
      this.emit(progress);
    } catch {
      this.draftTone = 'error';
      this.draftStatus = t.mission.saveFailed;
    }
  }

  private upload = async (take: Take): Promise<void> => {
    if (!this.api) throw new Error('no api');
    await this.flush();
    this.emit(await this.api.sendAudio(this.mission, take.blob, take.durationMs));
  };

  private subtitle(): string {
    switch (this.status) {
      case 'locked':
        return t.mission.locked(this.mission);
      case 'open':
        return t.mission.open;
      case 'sent':
        return t.mission.sent;
      case 'reviewed':
        return t.mission.reviewed;
    }
  }

  private body(content: (typeof MISSIONS)[number]) {
    const s = this.state;
    const student = this.viewer === 'student';
    const submission = s?.submission ?? null;
    const fetchAudio = this.api ? (path: string) => this.api!.audio(path) : null;
    return html`
      <div class="body">
        <se-scene mission=${this.mission} ?playing=${this.open}></se-scene>
        <ul lang="en">
          ${content.questions.map((q) => html`<li>${q}</li>`)}
        </ul>
        ${
          content.model
            ? html`<p class="model" lang="en"><strong>${t.mission.model}</strong>${content.model}</p>`
            : nothing
        }
        <div>
          ${
            student
              ? html`
                  <label for="draft"><h4>${t.mission.draftLabel}</h4></label>
                  <textarea
                    id="draft"
                    data-testid="draft"
                    lang="en-US"
                    spellcheck="true"
                    maxlength=${LIMITS.maxDraftChars}
                    placeholder=${t.mission.draftPlaceholder}
                    .value=${this.draft}
                    @input=${this.onInput}
                    @blur=${() => void this.flush()}
                  ></textarea>
                  <span
                    class="draft-status status"
                    role="status"
                    data-testid="draft-status"
                    data-tone=${this.draftTone}
                    ?data-empty=${this.draftStatus === ''}
                    >${this.draftStatus}</span
                  >
                `
              : html`
                  <h4>${t.mission.draftLabel}</h4>
                  ${
                    this.draft.trim()
                      ? html`<p class="draft-read" lang="en" data-testid="draft-read">${this.draft}</p>`
                      : html`<p class="muted">${t.mission.draftEmpty}</p>`
                  }
                `
          }
        </div>
        <div>
          <h4>${student ? t.recorder.title : t.recorder.studentAudio}</h4>
          ${
            student
              ? html`<se-recorder
                  data-testid="recorder"
                  .existing=${submission ? { src: audioPath.submission(this.mission), durationMs: submission.durationMs } : null}
                  ?frozen=${this.status === 'reviewed'}
                  .upload=${this.upload}
                  .fetchAudio=${fetchAudio}
                ></se-recorder>`
              : submission
                ? html`<se-player
                    data-testid="student-audio"
                    src=${audioPath.submission(this.mission)}
                    duration-ms=${submission.durationMs}
                    .fetchAudio=${fetchAudio}
                  ></se-player>`
                : html`<p class="muted">${t.recorder.noAudio}</p>`
          }
        </div>
        <se-feedback
          mission=${this.mission}
          viewer=${this.viewer}
          ?has-submission=${!!submission}
          .feedback=${s?.feedback ?? null}
          .api=${this.api}
        ></se-feedback>
      </div>
    `;
  }

  protected override render() {
    const content = MISSIONS[this.mission];
    if (!content) return nothing;
    const locked = this.status === 'locked';
    const unseen = this.viewer === 'student' && this.status === 'reviewed' && this.state?.feedback?.seenAt == null;
    return html`
      <article
        class="card"
        data-testid="mission"
        data-mission=${this.mission}
        data-status=${this.status}
        ?data-open=${this.open}
        ?data-current=${this.current}
        ?data-unlocked=${this.justUnlocked}
        @animationend=${(e: AnimationEvent) => {
          if (e.animationName === 'unlock') this.justUnlocked = false;
        }}
      >
        <h3 style="margin:0">
          <button
            class="head"
            type="button"
            data-testid="mission-toggle"
            aria-expanded=${this.open ? 'true' : 'false'}
            aria-controls="panel"
            ?disabled=${locked}
            @click=${this.toggle}
          >
            <span class="num" aria-hidden="true">${locked ? '🔒' : missionLabel(this.mission)}</span>
            <span class="titles">
              <span class="title" lang="en">${content.title}</span>
              <span class="sub" data-testid="mission-sub">${this.subtitle()}</span>
            </span>
            ${unseen ? html`<span class="badge" data-testid="new-feedback">${t.mission.newBadge}</span>` : nothing}
            ${
              locked
                ? nothing
                : html`<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M6 9l6 6 6-6"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                      stroke-linecap="round"
                    />
                  </svg>`
            }
          </button>
        </h3>
        <div id="panel" class="collapse" role="region" aria-label=${content.title} ?data-closed=${!this.open}>
          <div>${locked ? nothing : this.body(content)}</div>
        </div>
      </article>
    `;
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has('open') && this.open) {
      const area = this.renderRoot.querySelector<HTMLTextAreaElement>('textarea#draft');
      if (area) requestAnimationFrame(() => this.fit(area));
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-mission': SeMission;
  }
}
