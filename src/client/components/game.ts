import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';

import { t } from '../../shared/strings.ts';
import { BOSS, FIELD, newGame, step, type Game, type Phase } from '../game/engine.ts';
import { draw, makeStars, viewport, type Assets, type Star, type Viewport } from '../game/render.ts';
import { PHASE_CUES, sharedSound, type Sound } from '../game/sound.ts';
import { BOSS_ART, BOSS_BOX, ROSTER, SHIP_ART, rasterize } from '../game/sprites.ts';
import { sceneStyles } from '../scenes.ts';
import { base } from '../theme.ts';

export type AssetLoader = (root: ShadowRoot, density: number) => Promise<Assets>;

export async function loadAssets(root: ShadowRoot, density: number): Promise<Assets> {
  const enemies = await Promise.all(ROSTER.map((art) => rasterize(art, root, 40, density)));
  const ship = await rasterize(SHIP_ART, root, 40, density);
  const boss = await rasterize(BOSS_ART, root, BOSS.h, density, BOSS_BOX);
  const style = getComputedStyle(root.host);
  const token = (name: string): string => style.getPropertyValue(name).trim();
  return {
    enemies,
    ship,
    boss,
    palette: {
      space: token('--scene-space'),
      star: token('--scene-star'),
      shot: token('--scene-sun'),
      enemyShot: token('--scene-red'),
      enemyCore: token('--scene-cloud'),
      energy: token('--scene-glow'),
      laser: token('--scene-glow'),
      laserCore: token('--scene-cloud'),
    },
  };
}

const coarsePointer = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const BACK_WAIT_MS = 1000;
let leaving: Promise<void> | null = null;

const ownsHistory = (): boolean => (history.state as { seGame?: boolean } | null)?.seGame === true;

function leaveHistory(): void {
  if (!ownsHistory()) return;
  leaving = new Promise<void>((resolve) => {
    const done = (): void => {
      window.removeEventListener('popstate', done);
      clearTimeout(timer);
      leaving = null;
      resolve();
    };
    const timer = setTimeout(done, BACK_WAIT_MS);
    window.addEventListener('popstate', done);
  });
  history.back();
}

@customElement('se-game')
export class SeGame extends LitElement {
  static override styles = [
    base,
    sceneStyles,
    css`
      :host {
        display: contents;
      }

      dialog {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        height: 100dvh;
        max-width: none;
        max-height: none;
        margin: 0;
        padding: 0;
        border: 0;
        overflow: hidden;
        color: var(--scene-star);
        background: var(--scene-space);
        cursor: none;
        touch-action: none;
        overscroll-behavior: contain;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
      }

      dialog[open] {
        animation: fade-in var(--dur-slow) var(--ease-out);
      }

      dialog[data-phase='over'],
      dialog[data-phase='end'] {
        cursor: auto;
      }

      dialog::backdrop {
        background: var(--scene-space);
      }

      @keyframes fade-in {
        from {
          opacity: 0;
        }
      }

      canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
      }

      .banner {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 14px;
        padding: 24px;
        text-align: center;
        pointer-events: none;
      }

      .banner p {
        margin: 0;
      }

      .banner button {
        pointer-events: auto;
      }

      .scrim {
        background: color-mix(in oklab, var(--scene-space) 78%, transparent);
      }

      .big {
        font-size: clamp(28px, 6vw, 48px);
        font-weight: 800;
        letter-spacing: 0.04em;
      }

      .hint {
        font-size: 15px;
        opacity: 0.85;
      }

      .warning {
        max-width: 16ch;
        font-size: clamp(30px, 8vw, 72px);
        font-weight: 900;
        line-height: 1.05;
        text-transform: uppercase;
        color: var(--scene-red);
        animation: blink 0.6s steps(2, jump-none) infinite;
      }

      .warning-rest {
        max-width: 18ch;
        font-size: clamp(22px, 5.5vw, 52px);
        font-weight: 900;
        line-height: 1.1;
        text-transform: uppercase;
        color: var(--scene-red);
        animation:
          enter var(--dur-base) var(--ease-out) both,
          blink 0.6s steps(2, jump-none) infinite;
      }

      @keyframes blink {
        50% {
          opacity: 0.25;
        }
      }

      .thanks {
        font-size: clamp(24px, 5vw, 40px);
        font-weight: 800;
      }

      .end {
        font-size: clamp(40px, 10vw, 88px);
        font-weight: 900;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--scene-sun);
      }

      .notice {
        position: absolute;
        left: max(14px, env(safe-area-inset-left));
        bottom: max(12px, env(safe-area-inset-bottom));
        margin: 0;
        font-size: 13px;
        opacity: 0.75;
        pointer-events: none;
      }

      .close,
      .sound {
        position: absolute;
        top: max(12px, env(safe-area-inset-top));
        right: max(12px, env(safe-area-inset-right));
        width: 48px;
        height: 48px;
        padding: 0;
        font-size: 22px;
        border-radius: 50%;
        color: var(--scene-star);
        background: color-mix(in oklab, var(--scene-star) 16%, transparent);
      }

      .sound[data-beside-close] {
        right: calc(max(12px, env(safe-area-inset-right)) + 58px);
      }

      .measure {
        position: absolute;
        width: 0;
        height: 0;
        overflow: hidden;
        visibility: hidden;
      }

      .measure * {
        animation: none !important;
      }
    `,
  ];

  @property({ attribute: false }) loadAssets: AssetLoader = loadAssets;
  @property({ attribute: false }) seed = Date.now();
  @property({ attribute: false }) sound: Sound = sharedSound();

  @state() phase: Phase = 'banner';
  @state() wave = 0;
  @state() touch = coarsePointer();
  @state() muted = false;

  game: Game = newGame(this.seed);
  assets: Assets | null = null;

  @query('dialog') private dialog!: HTMLDialogElement;
  @query('canvas') private canvas!: HTMLCanvasElement;

  private input: { x: number | null; fire: boolean } = { x: null, fire: false };
  private raf = 0;
  private last = 0;
  private dpr = 1;
  private view: Viewport = viewport(FIELD.w, FIELD.h);
  private stars: Star[] = makeStars(90, Math.random);
  private resizer: ResizeObserver | null = null;
  private closed = false;

  protected override firstUpdated(): void {
    this.game = newGame(this.seed);
    this.dialog.showModal();
    void this.enterHistory();
    this.measure();
    if (typeof ResizeObserver === 'function') {
      this.resizer = new ResizeObserver(() => this.measure());
      this.resizer.observe(this.dialog);
    }
    void this.start();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.muted = this.sound.muted;
    this.sound.unlock();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.sound.stop();
    cancelAnimationFrame(this.raf);
    this.resizer?.disconnect();
    window.removeEventListener('popstate', this.onPopState);
    leaveHistory();
  }

  private async enterHistory(): Promise<void> {
    await leaving;
    if (!this.isConnected || this.closed) return;
    history.pushState({ seGame: true }, '');
    window.addEventListener('popstate', this.onPopState);
  }

  private async start(): Promise<void> {
    const root = this.renderRoot as ShadowRoot;
    const density = Math.min(4, Math.max(1.5, this.dpr * this.view.scale));
    try {
      this.assets = await this.loadAssets(root, density);
    } catch (error) {
      console.error(error);
    }
    if (!this.isConnected || this.closed) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  private measure(): void {
    const canvas = this.canvas;
    const width = canvas.clientWidth || FIELD.w;
    const height = canvas.clientHeight || FIELD.h;
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * this.dpr);
    canvas.height = Math.round(height * this.dpr);
    this.view = viewport(width, height);
  }

  private frame = (now: number): void => {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    step(this.game, { x: this.input.x, fire: this.input.fire || this.touch }, dt);
    for (const event of this.game.events) this.sound.play(event);
    if (this.game.phase !== this.phase) this.phase = this.game.phase;
    if (this.game.wave !== this.wave) this.wave = this.game.wave;
    const ctx = this.canvas.getContext('2d');
    if (ctx && this.assets) draw(ctx, this.game, this.view, this.dpr, this.stars, this.assets);
    this.raf = requestAnimationFrame(this.frame);
  };

  restart(): void {
    this.seed = (this.seed * 1103515245 + 12345) | 0;
    this.game = newGame(this.seed);
    this.sound.stop();
    this.phase = this.game.phase;
    this.wave = this.game.wave;
    this.input.fire = false;
  }

  private toggleSound(): void {
    this.sound.setMuted(!this.sound.muted);
    this.muted = this.sound.muted;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.sound.stop();
    if (this.dialog.open) this.dialog.close();
    this.dispatchEvent(new CustomEvent('game-close', { bubbles: true, composed: true }));
  }

  private onPopState = (): void => this.close();

  private onCancel = (e: Event): void => {
    e.preventDefault();
    this.close();
  };

  private onPointer = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') this.touch = true;
    if (e.type === 'pointerdown') this.sound.unlock();
    const rect = this.canvas.getBoundingClientRect();
    this.input.x = (e.clientX - rect.left - this.view.ox) / this.view.scale;
    const onButton = e.composedPath().some((n) => n instanceof HTMLButtonElement);
    if (e.type === 'pointerdown' && e.pointerType === 'mouse' && e.button === 0 && !onButton) this.input.fire = true;
  };

  private onPointerUp = (): void => {
    this.input.fire = false;
  };

  protected override updated(changed: Map<PropertyKey, unknown>): void {
    const cue = changed.has('phase') || changed.has('wave') ? PHASE_CUES[this.phase] : undefined;
    if (cue) this.sound.play(cue);
    if (this.phase === 'over' || this.phase === 'end') {
      this.renderRoot.querySelector<HTMLButtonElement>('[data-testid="game-restart"]')?.focus();
    }
  }

  private overlay() {
    switch (this.phase) {
      case 'banner':
        return html`<div class="banner enter" data-testid="game-banner">
          <p class="big">${t.game.wave(this.wave + 1)}</p>
          ${this.wave === 0 ? html`<p class="hint">${this.touch ? t.game.hintTouch : t.game.hint}</p>` : nothing}
        </div>`;
      case 'warning':
      case 'alert':
        return html`<div class="banner enter">
          <p class="warning" data-testid="game-warning">${t.game.warning}</p>
          ${
            this.phase === 'alert'
              ? html`<p class="warning-rest" data-testid="game-warning-rest">${t.game.warningRest}</p>`
              : nothing
          }
        </div>`;
      case 'over':
        return html`<div class="banner scrim enter">
          <p class="big" data-testid="game-over">${t.game.gameOver}</p>
          <button type="button" class="accent" data-testid="game-restart" @click=${() => this.restart()}>
            ${t.game.playAgain}
          </button>
        </div>`;
      case 'end':
        return html`<div class="banner scrim enter">
          <p class="thanks" data-testid="game-thanks">${t.game.thanks}</p>
          <p class="end" data-testid="game-end">${t.game.theEnd}</p>
          <button type="button" class="accent" data-testid="game-restart" @click=${() => this.restart()}>
            ${t.game.playAgain}
          </button>
        </div>`;
      default:
        return nothing;
    }
  }

  protected override render() {
    return html`
      <dialog
        data-testid="game"
        autofocus
        data-phase=${this.phase}
        data-wave=${this.wave}
        aria-label=${t.game.title}
        @cancel=${this.onCancel}
        @close=${() => this.close()}
        @pointermove=${this.onPointer}
        @pointerdown=${this.onPointer}
        @pointerup=${this.onPointerUp}
        @pointercancel=${this.onPointerUp}
        @contextmenu=${(e: Event) => e.preventDefault()}
      >
        <canvas aria-hidden="true" data-testid="game-canvas"></canvas>
        ${keyed(`${this.phase === 'alert' ? 'warning' : this.phase}:${this.wave}`, this.overlay())}
        <p class="notice enter" data-testid="game-notice">${this.touch ? t.game.leaveTouch : t.game.leave}</p>
        <button
          type="button"
          class="sound"
          data-testid="game-sound"
          ?data-beside-close=${this.touch}
          aria-label=${t.game.mute}
          aria-pressed=${this.muted ? 'true' : 'false'}
          @click=${() => this.toggleSound()}
        >
          ${this.muted ? t.game.soundOff : t.game.soundOn}
        </button>
        ${
          this.touch
            ? html`<button
                type="button"
                class="close enter"
                data-testid="game-close"
                aria-label=${t.game.closeLabel}
                @click=${() => this.close()}
              >
                ${t.game.close}
              </button>`
            : nothing
        }
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-game': SeGame;
  }
}
