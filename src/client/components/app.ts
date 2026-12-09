import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';

import { MISSIONS, PER_WEEK, WEEK_COUNT } from '../../shared/missions.ts';
import {
  awaitingFeedback,
  changesBy,
  currentMission,
  percent,
  sentCount,
  statusOf,
  unseenFeedback,
  weekCounts,
  type Status,
} from '../../shared/progress.ts';
import { t } from '../../shared/strings.ts';
import type { LiveEvent, Progress, Role } from '../../shared/wire.ts';
import { missionFromHash, missionHash, withoutHash } from '../anchor.ts';
import { createApi, type Api } from '../api.ts';
import { connectLive, type LiveConnection, type LiveConnector } from '../live.ts';
import { sharedSound } from '../game/sound.ts';
import { base, prefersReducedMotion } from '../theme.ts';
import './confetti.ts';
import './game.ts';
import './header.ts';
import './login.ts';
import './mission.ts';
import type { SeMission } from './mission.ts';

type Phase = 'loading' | 'login' | 'ready' | 'error';

export const ALERT_MS = 12_000;
export const POLL_MS = 60_000;

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> };
};

export function isPending(status: Status, role: Role): boolean {
  return role === 'teacher' ? status === 'sent' : status === 'open' || status === 'locked';
}

@customElement('se-app')
export class SeApp extends LitElement {
  static override styles = [
    base,
    css`
      :host {
        display: block;
      }

      main {
        max-width: 760px;
        margin: 0 auto;
        padding: max(16px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) 24px
          max(14px, env(safe-area-inset-left));
        display: grid;
        gap: 16px;
      }

      .panel {
        border-radius: 20px;
        background: var(--c-surface);
        box-shadow: var(--c-shadow);
      }

      .howto > button {
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
        text-align: left;
        color: var(--c-primary-text);
        background: transparent;
        font-size: 18px;
        border-radius: 20px;
        padding: 16px 18px;
      }

      @media (hover: hover) and (pointer: fine) {
        .howto > button:hover:not(:disabled) {
          background: transparent;
        }
      }

      .howto .chevron {
        width: 22px;
        height: 22px;
        transition: transform var(--dur-slow) var(--ease-in-out);
      }

      .howto[data-open] .chevron {
        transform: rotate(180deg);
      }

      .howto .content {
        padding: 0 18px 16px;
      }

      .howto ol {
        padding-left: 22px;
        display: grid;
        gap: 6px;
      }

      .howto .ai {
        margin-top: 8px;
        padding: 12px 14px;
        border-radius: 12px;
        background: var(--c-soft);
      }

      .howto .ai p {
        margin: 4px 0;
      }

      .toolbar {
        position: sticky;
        top: max(6px, env(safe-area-inset-top));
        z-index: 5;
        padding: 8px 8px 8px 14px;
        display: flex;
        align-items: center;
        gap: 12px;
        background: color-mix(in oklab, var(--c-surface) 88%, transparent);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        box-shadow: var(--c-shadow-raised);
      }

      .progress {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 6px;
      }

      .score {
        font-weight: 700;
        font-size: 14px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .toolbar .next {
        flex: none;
        padding: 10px 16px;
      }

      .bar {
        height: 8px;
        border-radius: 99px;
        overflow: hidden;
        background: var(--c-soft-neutral);
      }

      .bar i {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: linear-gradient(90deg, var(--c-success), var(--c-accent));
        transform-origin: left center;
        transform: scaleX(var(--p));
        transition: transform 600ms var(--ease-out);
      }

      .subbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 10px;
        padding: 0 4px;
      }

      .message {
        flex: 1 1 200px;
        margin: 0;
        font-size: 14px;
        color: var(--c-muted);
      }

      .subbar button {
        padding: 8px 14px;
        font-size: 14px;
      }

      .week {
        display: grid;
        gap: 12px;
      }

      .week h2 {
        margin: 10px 4px 0;
        padding-bottom: 6px;
        font-size: 17px;
        color: var(--c-primary-text);
        border-bottom: 2px solid color-mix(in oklab, var(--c-primary-text) 25%, transparent);
      }

      .slot > div {
        padding: 5px 2px;
        transition: padding var(--dur-slow) var(--ease-in-out);
      }

      .slot[data-closed] > div {
        padding-block: 0;
      }

      .missions {
        display: grid;
      }

      .loading {
        display: grid;
        gap: 10px;
      }

      footer {
        text-align: center;
        color: var(--c-muted);
        padding: 12px 0 calc(12px + env(safe-area-inset-bottom));
      }

      footer p {
        margin: 4px 0;
        font-size: 14px;
      }

      .center {
        padding: 22px;
        display: grid;
        gap: 12px;
        justify-items: start;
      }

      .skeleton {
        height: 68px;
        border-radius: 18px;
        background: var(--c-soft-neutral);
        animation: pulse 1.4s ease-in-out infinite;
      }

      .toast {
        position: fixed;
        left: 50%;
        bottom: max(16px, env(safe-area-inset-bottom));
        z-index: 20;
        width: min(560px, calc(100vw - 28px));
        padding: 10px 10px 10px 16px;
        display: flex;
        align-items: center;
        gap: 10px;
        transform: translate(-50%, 0);
        transition:
          opacity var(--dur-base) var(--ease-out),
          transform var(--dur-base) var(--ease-out);
      }

      .toast[data-hidden] {
        opacity: 0;
        transform: translate(-50%, 12px);
        visibility: hidden;
        pointer-events: none;
        transition:
          opacity var(--dur-base) var(--ease-out),
          transform var(--dur-base) var(--ease-out),
          visibility 0s linear var(--dur-base);
      }

      .toast p {
        flex: 1;
        min-width: 0;
        margin: 0;
        font-size: 15px;
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      .toast button {
        flex: none;
        padding: 10px 14px;
      }

      .toast .dismiss {
        width: 44px;
        padding: 0;
      }

      @keyframes pulse {
        50% {
          opacity: 0.5;
        }
      }
    `,
  ];

  @property({ attribute: false }) api: Api = createApi({
    onUnauthorized: () => {
      if (this.phase === 'ready') this.signedOut(t.sessionExpired);
    },
  });

  @state() phase: Phase = 'loading';
  @state() viewer: Role = 'student';
  @state() progress: Progress | null = null;
  @state() private open = new Set<number>();
  @state() private pendingOnly = false;
  @state() private howToOpen = false;
  @state() private notice = '';
  @property({ attribute: false }) live: LiveConnector = connectLive;
  @property({ type: Number }) alertMs = ALERT_MS;
  @property({ type: Number }) pollMs = POLL_MS;

  @state() alert: LiveEvent | null = null;
  @state() alertOpen = false;
  private alertSeq = 0;
  @state() confetti = false;
  @state() playing = false;

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('hashchange', this.onHashChange);
    void this.load();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('hashchange', this.onHashChange);
    this.stopListening();
  }

  private connection: LiveConnection | null = null;
  private alertTimer: ReturnType<typeof setTimeout> | undefined;
  private poll: ReturnType<typeof setInterval> | undefined;

  private listen(): void {
    this.connection ??= this.live({
      onEvent: () => void this.refresh(),
      onCatchUp: () => void this.refresh(),
    });
    this.poll ??= setInterval(() => {
      if (document.visibilityState === 'visible') void this.refresh();
    }, this.pollMs);
  }

  private stopListening(): void {
    this.connection?.close();
    this.connection = null;
    clearInterval(this.poll);
    this.poll = undefined;
    clearTimeout(this.alertTimer);
  }

  private announce(event: LiveEvent): void {
    this.alertSeq++;
    this.alert = event;
    this.alertOpen = true;
    clearTimeout(this.alertTimer);
    this.alertTimer = setTimeout(() => (this.alertOpen = false), this.alertMs);
  }

  private async refresh(): Promise<void> {
    if (this.phase !== 'ready') return;
    try {
      this.accept(await this.api.progress());
    } catch {}
  }

  private dismissAlert(): void {
    clearTimeout(this.alertTimer);
    this.alertOpen = false;
  }

  private async goToAlert(): Promise<void> {
    const mission = this.alert?.mission;
    this.dismissAlert();
    if (mission !== undefined) await this.reveal(mission);
  }

  private onHashChange = (): void => void this.followHash();

  private async followHash(): Promise<void> {
    const target = missionFromHash(location.hash);
    if (target !== null && this.phase === 'ready') await this.reveal(target);
  }

  private async transition(update: () => void): Promise<void> {
    const doc = document as ViewTransitionDocument;
    if (!doc.startViewTransition || prefersReducedMotion() || !this.isConnected) {
      update();
      return;
    }
    await doc
      .startViewTransition(async () => {
        update();
        await this.updateComplete;
      })
      .finished.catch(() => {});
  }

  async load(): Promise<void> {
    try {
      const progress = await this.api.progress();
      await this.transition(() => this.accept(progress, true));
      this.listen();
      await this.followHash();
    } catch (error) {
      const status = (error as { status?: number }).status;
      await this.transition(() => {
        this.phase = status === 401 ? 'login' : 'error';
      });
    }
  }

  private accept(progress: Progress, first = false): void {
    const before = first ? null : this.progress;
    this.progress = progress;
    this.viewer = progress.role;
    this.phase = 'ready';
    if (first) this.howToOpen = progress.role === 'student' && sentCount(progress.missions) === 0;
    if (!before || before.role !== progress.role) return;
    const other: Role = progress.role === 'student' ? 'teacher' : 'student';
    const latest = changesBy(other, before.missions, progress.missions).at(-1);
    if (latest) this.announce(latest);
  }

  private signedOut(notice = ''): void {
    if (missionFromHash(location.hash) !== null) history.replaceState(history.state, '', withoutHash(location));
    this.stopListening();
    this.alertOpen = false;
    void this.transition(() => {
      this.notice = notice;
      this.phase = 'login';
      this.progress = null;
      this.open = new Set();
    });
  }

  private async logout(): Promise<void> {
    try {
      await this.api.logout();
    } finally {
      this.signedOut();
    }
  }

  private onProgress = (e: Event): void => {
    const progress = (e as CustomEvent<Progress>).detail;
    const before = this.progress ? sentCount(this.progress.missions) : 0;
    this.accept(progress);
    const total = progress.missions.length;
    if (this.viewer === 'student' && before < total && sentCount(progress.missions) === total) this.celebrate();
  };

  private onPointerDown = (): void => {
    const missions = this.progress?.missions;
    if (this.viewer === 'student' && missions && sentCount(missions) >= missions.length - 1) sharedSound().unlock();
  };

  private celebrate(): void {
    if (prefersReducedMotion()) this.playing = true;
    else this.confetti = true;
  }

  private onConfettiDone = (): void => {
    this.confetti = false;
    this.playing = true;
  };

  private onToggle = (e: Event): void => {
    const { mission, open } = (e as CustomEvent<{ mission: number; open: boolean }>).detail;
    this.setOpen(mission, open);
  };

  private setOpen(mission: number, open: boolean): void {
    const next = new Set(this.open);
    if (open) next.add(mission);
    else next.delete(mission);
    this.open = next;
    const hash = missionHash(mission);
    if (open && location.hash !== hash) history.replaceState(history.state, '', hash);
    if (!open && location.hash === hash) history.replaceState(history.state, '', withoutHash(location));
    if (open) void this.markSeen(mission);
  }

  private async markSeen(mission: number): Promise<void> {
    if (this.viewer !== 'student' || !this.progress) return;
    if (!unseenFeedback(this.progress.missions).includes(mission)) return;
    try {
      this.accept(await this.api.markSeen(mission));
    } catch {}
  }

  private async goToNext(): Promise<void> {
    if (!this.progress) return;
    const target =
      this.viewer === 'teacher'
        ? (awaitingFeedback(this.progress.missions)[0] ?? null)
        : currentMission(this.progress.missions);
    if (target !== null) await this.reveal(target);
  }

  private async reveal(mission: number): Promise<void> {
    if (!this.progress) return;
    const status = statusOf(mission, this.progress.missions);
    if (this.pendingOnly && !isPending(status, this.viewer)) this.pendingOnly = false;
    if (status !== 'locked') this.setOpen(mission, true);
    await this.updateComplete;
    const el = this.renderRoot.querySelector<SeMission>(`se-mission[data-mission="${mission}"]`);
    el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  private howTo() {
    return html`
      <section class="panel howto enter" ?data-open=${this.howToOpen}>
        <button
          type="button"
          data-testid="howto-toggle"
          aria-expanded=${this.howToOpen ? 'true' : 'false'}
          aria-controls="howto"
          @click=${() => (this.howToOpen = !this.howToOpen)}
        >
          ${t.howTo.title}
          <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
          </svg>
        </button>
        <div id="howto" class="collapse" ?data-closed=${!this.howToOpen}>
          <div>
            <div class="content">
              <p style="margin:0">${t.howTo.intro}</p>
              <ol>
                ${t.howTo.steps.map((step) => html`<li>${step}</li>`)}
              </ol>
              <div class="ai">
                <strong>${t.howTo.aiTitle}</strong>
                ${t.howTo.aiPrompts.map((p) => html`<p>${p}</p>`)}
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  private toolbar(progress: Progress) {
    const { missions } = progress;
    const sent = sentCount(missions);
    const pct = percent(missions);
    const teacher = this.viewer === 'teacher';
    const left = missions.length - sent;
    const unseen = unseenFeedback(missions).length;
    const message = teacher
      ? t.progress.awaiting(awaitingFeedback(missions).length)
      : [left === 0 ? t.progress.allDone : t.progress.keepGoing(left), unseen ? t.progress.newFeedback(unseen) : '']
          .filter(Boolean)
          .join(' ');
    const nextDisabled = teacher ? awaitingFeedback(missions).length === 0 : currentMission(missions) === null;
    const finished = !teacher && left === 0;
    return html`
      <section class="panel toolbar enter" data-testid="toolbar">
        <div class="progress">
          <span class="score" data-testid="score">${t.progress.score(sent, pct)}</span>
          <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax=${missions.length} aria-valuenow=${sent}>
            <i data-testid="bar" style="--p:${sent / missions.length}"></i>
          </div>
        </div>
        ${keyed(
          finished,
          finished
            ? html`<button
                type="button"
                class="accent next enter"
                data-testid="play"
                aria-label=${t.game.playLabel}
                @click=${() => (this.playing = true)}
              >
                ${t.game.play}
              </button>`
            : html`<button
                type="button"
                class="accent next"
                data-testid="next"
                ?disabled=${nextDisabled}
                @click=${() => void this.goToNext()}
              >
                ${teacher ? t.nextTeacher : t.next}
              </button>`,
        )}
      </section>
      <div class="subbar enter">
        ${keyed(message, html`<p class="message enter" aria-live="polite" data-testid="message">${message}</p>`)}
        <button
          type="button"
          class="secondary"
          data-testid="filter"
          aria-pressed=${this.pendingOnly ? 'true' : 'false'}
          @click=${() => (this.pendingOnly = !this.pendingOnly)}
        >
          ${this.pendingOnly ? t.filterAll : t.filterPending}
        </button>
        <button type="button" class="secondary" data-testid="logout" @click=${() => void this.logout()}>
          ${t.logout}
        </button>
      </div>
    `;
  }

  private weeks(progress: Progress) {
    const { missions } = progress;
    const counts = weekCounts(missions);
    const current = this.viewer === 'student' ? currentMission(missions) : (awaitingFeedback(missions)[0] ?? null);
    return Array.from({ length: WEEK_COUNT }, (_, week) => {
      const indexes = Array.from({ length: PER_WEEK }, (_, i) => week * PER_WEEK + i).filter(
        (i) => i < MISSIONS.length,
      );
      const statuses = indexes.map((i) => statusOf(i, missions));
      const shown = indexes.map((_, k) => !this.pendingOnly || isPending(statuses[k] ?? 'locked', this.viewer));
      const weekShown = shown.some(Boolean);
      return html`
        <div class="slot collapse" data-testid="week-slot" data-week=${week} ?data-closed=${!weekShown}>
          <div>
            <section class="week" aria-labelledby="week-${week}">
              <h2 id="week-${week}" data-testid="week">${t.week(week, counts[week] ?? 0, indexes.length)}</h2>
              <div class="missions">
                ${indexes.map(
                  (i, k) => html`
                    <div class="slot collapse" data-testid="mission-slot" data-mission=${i} ?data-closed=${!shown[k]}>
                      <div>
                        <se-mission
                          data-mission=${i}
                          mission=${i}
                          viewer=${this.viewer}
                          status=${statuses[k] ?? 'locked'}
                          ?open=${this.open.has(i)}
                          ?current=${current === i}
                          .state=${missions[i] ?? null}
                          .api=${this.api}
                        ></se-mission>
                      </div>
                    </div>
                  `,
                )}
              </div>
            </section>
          </div>
        </div>
      `;
    });
  }

  private screen() {
    switch (this.phase) {
      case 'loading':
        return html`<div class="loading" aria-busy="true" data-testid="loading">
          ${[0, 1, 2].map(() => html`<div class="skeleton"></div>`)}
        </div>`;
      case 'login':
        return html`<se-login
          class="enter"
          .api=${this.api}
          notice=${this.notice}
          @signed-in=${() => void this.load()}
        ></se-login>`;
      case 'error':
        return html`<section class="panel center enter" data-testid="load-error">
          <p style="margin:0">${t.loadFailed}</p>
          <button type="button" @click=${() => void this.load()}>${t.retry}</button>
        </section>`;
      case 'ready': {
        const progress = this.progress;
        if (!progress) return nothing;
        return html`
          ${this.howTo()} ${this.toolbar(progress)}
          <div
            class="missions enter"
            data-testid="missions"
            @progress=${this.onProgress}
            @toggle-mission=${this.onToggle}
          >
            ${this.weeks(progress)}
          </div>
        `;
      }
    }
  }

  private toast() {
    const alert = this.alert;
    return html`<div
      class="panel toast"
      role="status"
      aria-live="polite"
      data-testid="toast"
      ?data-hidden=${!this.alertOpen}
    >
      ${
        alert
          ? keyed(
              this.alertSeq,
              html`<p class="enter" data-testid="toast-text">
                ${alert.type === 'submitted' ? t.live.submitted(alert.mission) : t.live.feedback(alert.mission)}
              </p>`,
            )
          : nothing
      }
      <button type="button" class="accent" data-testid="toast-go" @click=${() => void this.goToAlert()}>
        ${t.live.go}
      </button>
      <button
        type="button"
        class="secondary dismiss"
        data-testid="toast-close"
        aria-label=${t.live.closeLabel}
        @click=${() => this.dismissAlert()}
      >
        ${t.live.close}
      </button>
    </div>`;
  }

  protected override render() {
    return html`
      <main @pointerdown=${this.onPointerDown}>
        <se-header viewer=${this.phase === 'ready' ? this.viewer : 'student'}></se-header>
        ${this.screen()}
        <footer>
          <p lang="en">${t.footer}</p>
          ${this.phase === 'ready' ? html`<p class="enter">${t.footerNote}</p>` : nothing}
        </footer>
      </main>
      ${this.phase === 'ready' ? this.toast() : nothing}
      ${this.confetti ? html`<se-confetti @confetti-done=${this.onConfettiDone}></se-confetti>` : nothing}
      ${
        this.playing && this.phase === 'ready'
          ? html`<se-game @game-close=${() => (this.playing = false)}></se-game>`
          : nothing
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-app': SeApp;
  }
}
