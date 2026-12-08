/**
 * The page header: who it is for, what the challenge is, and a microphone that is
 * listening.
 *
 * Two kinds of motion. An entrance, once per visit: the card rises in and its lines
 * follow one after another. And a loop that never asks for attention: an equaliser
 * breathing, rings leaving the microphone, a light drifting across. The loop is paused
 * for anyone who asked their system for less motion.
 */

import { LitElement, css, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';

import { t } from '../../shared/strings.ts';
import type { Role } from '../../shared/wire.ts';
import { base } from '../theme.ts';

const BARS = [0.45, 0.8, 0.6, 1, 0.7, 0.9, 0.5];

@customElement('se-header')
export class SeHeader extends LitElement {
  static override styles = [
    base,
    css`
      :host {
        display: block;
      }

      header {
        position: relative;
        overflow: hidden;
        isolation: isolate;
        padding: 24px 20px 22px;
        border-radius: 24px;
        color: var(--c-on-primary);
        background: linear-gradient(135deg, var(--c-primary) 0%, var(--c-primary-2) 100%);
        box-shadow: var(--c-shadow-raised);
        animation: rise 500ms var(--ease-out) both;
      }

      @keyframes rise {
        from {
          opacity: 0;
          transform: translateY(16px) scale(0.98);
        }
      }

      /* A warm light drifting behind the text. */
      .glow {
        position: absolute;
        z-index: -1;
        width: 220px;
        height: 220px;
        right: -60px;
        top: -80px;
        border-radius: 50%;
        background: radial-gradient(circle, var(--c-accent) 0%, transparent 70%);
        opacity: 0.45;
        animation: drift 9s ease-in-out infinite alternate;
      }

      @keyframes drift {
        to {
          transform: translate(-40px, 30px) scale(1.15);
        }
      }

      .line {
        margin: 0;
        animation: enter var(--dur-slow) var(--ease-out) both;
        animation-delay: calc(150ms + var(--i) * 70ms);
      }

      .kicker {
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.14em;
        opacity: 0.9;
      }

      h1 {
        font-size: clamp(26px, 7vw, 34px);
        line-height: 1.15;
        margin: 6px 0 6px;
        padding-right: 84px;
        text-wrap: balance;
      }

      .subtitle {
        font-size: 15px;
        opacity: 0.92;
      }

      .teacher {
        display: inline-block;
        margin-top: 10px;
        padding: 4px 10px;
        border-radius: 99px;
        font-size: 12px;
        font-weight: 700;
        color: var(--c-on-accent);
        background: var(--c-accent);
      }

      /* The microphone, top right, with rings leaving it. */
      .mic {
        position: absolute;
        right: 18px;
        top: 22px;
        width: 64px;
        height: 64px;
        animation: enter var(--dur-slow) var(--ease-out) 350ms both;
      }

      .mic .ring {
        position: absolute;
        inset: 6px;
        border-radius: 50%;
        border: 2px solid var(--c-accent);
        animation: ring 2.4s var(--ease-out) infinite;
      }

      .mic .ring:nth-child(2) {
        animation-delay: 1.2s;
      }

      @keyframes ring {
        from {
          opacity: 0.8;
          transform: scale(0.9);
        }
        to {
          opacity: 0;
          transform: scale(1.7);
        }
      }

      .mic .body {
        position: absolute;
        inset: 10px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--c-accent);
        color: var(--c-on-accent);
        animation: bob 3s ease-in-out infinite;
      }

      @keyframes bob {
        50% {
          transform: translateY(-3px) rotate(-4deg);
        }
      }

      .mic svg {
        width: 24px;
        height: 24px;
      }

      /* An equaliser along the bottom edge: the sound of a voice, in bars. */
      .eq {
        display: flex;
        align-items: flex-end;
        gap: 5px;
        height: 26px;
        margin-top: 16px;
      }

      .eq i {
        width: 6px;
        height: 100%;
        border-radius: 3px;
        background: color-mix(in oklab, var(--c-on-primary) 70%, transparent);
        transform-origin: bottom;
        transform: scaleY(var(--h));
        animation: eq 1.4s ease-in-out infinite alternate;
        animation-delay: calc(var(--i) * -0.23s);
      }

      @keyframes eq {
        from {
          transform: scaleY(0.2);
        }
        to {
          transform: scaleY(var(--h));
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .glow,
        .mic .ring,
        .mic .body,
        .eq i {
          animation: none;
        }
      }
    `,
  ];

  @property() viewer: Role = 'student';

  protected override render() {
    return html`
      <header data-testid="header">
        <div class="glow" aria-hidden="true"></div>
        <div class="mic" aria-hidden="true">
          <span class="ring"></span><span class="ring"></span>
          <span class="body">
            <svg viewBox="0 0 24 24">
              <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
              <path
                d="M6 11a6 6 0 0 0 12 0M12 17v4"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
          </span>
        </div>
        <p class="line kicker" style="--i:0">${t.kicker}</p>
        <h1 class="line" style="--i:1" lang="en">${t.headline} 🎙️</h1>
        <p class="line subtitle" style="--i:2" lang="en">${t.subtitle}</p>
        ${this.viewer === 'teacher' ? html`<span class="teacher line" style="--i:3">${t.teacherBadge}</span>` : null}
        <div class="eq" aria-hidden="true">${BARS.map((h, i) => html`<i style="--h:${h};--i:${i}"></i>`)}</div>
      </header>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-header': SeHeader;
  }
}
