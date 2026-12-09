import { LitElement, css, html } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';

import { sharedSound, type Sound } from '../game/sound.ts';

export const CONFETTI_MS = 2200;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  readonly w: number;
  readonly h: number;
  readonly color: string;
}

const TOKENS = ['--c-primary', '--c-accent', '--c-success', '--c-primary-2', '--c-focus'] as const;

export function burst(count: number, width: number, height: number, colors: readonly string[]): Piece[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 260 + Math.random() * 720;
    return {
      x: width / 2,
      y: height / 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 260,
      spin: (Math.random() - 0.5) * 18,
      angle: Math.random() * Math.PI,
      w: 6 + Math.random() * 6,
      h: 10 + Math.random() * 8,
      color: colors[i % colors.length] ?? 'gold',
    };
  });
}

@customElement('se-confetti')
export class SeConfetti extends LitElement {
  static override styles = css`
    :host {
      position: fixed;
      inset: 0;
      z-index: 50;
      pointer-events: none;
    }

    canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
  `;

  @property({ type: Number }) duration = CONFETTI_MS;
  @property({ attribute: false }) sound: Sound = sharedSound();

  @query('canvas') private canvas!: HTMLCanvasElement;

  private raf = 0;
  private timer = 0;

  protected override firstUpdated(): void {
    this.sound.play('confetti');
    const width = this.canvas.clientWidth || innerWidth;
    const height = this.canvas.clientHeight || innerHeight;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    const style = getComputedStyle(document.documentElement);
    const colors = TOKENS.map((name) => style.getPropertyValue(name).trim()).filter(Boolean);
    const pieces = burst(180, width, height, colors);
    const ctx = this.canvas.getContext('2d');
    let start = 0;
    let last = 0;
    const frame = (now: number): void => {
      start ||= now;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const elapsed = now - start;
      const fade = Math.min(1, Math.max(0, (this.duration - elapsed) / 500));
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        ctx.globalAlpha = fade;
        for (const p of pieces) {
          p.vx *= 1 - dt * 1.2;
          p.vy = p.vy * (1 - dt * 1.2) + 900 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.angle += p.spin * dt;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.angle * 1.7)));
          ctx.restore();
        }
      }
      if (elapsed < this.duration) this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
    this.timer = window.setTimeout(() => this.dispatchEvent(new CustomEvent('confetti-done')), this.duration);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
  }

  protected override render() {
    return html`<canvas aria-hidden="true" data-testid="confetti"></canvas>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-confetti': SeConfetti;
  }
}
