/**
 * A mission's animated illustration.
 *
 * Still until `playing` is set: forty scenes looping at once would keep a phone's GPU
 * busy for a page the student is only scrolling, so the mission card turns its scene on
 * when it opens. Under reduced motion it never moves, and the reader gets the frame the
 * scene is drawn at.
 */

import { LitElement, css, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';

import { SCENES, sceneStyles } from '../scenes.ts';
import { base } from '../theme.ts';

@customElement('se-scene')
export class SeScene extends LitElement {
  static override styles = [
    base,
    sceneStyles,
    css`
      :host {
        display: block;
        width: 100%;
        aspect-ratio: 2 / 1;
        border-radius: 14px;
        overflow: hidden;
        background: var(--scene-sky);
      }

      svg {
        display: block;
        width: 100%;
        height: 100%;
      }

      /* Important, because each loop's animation shorthand would otherwise reset the play state. */
      svg * {
        animation-play-state: paused !important;
      }

      :host([playing]) svg * {
        animation-play-state: running !important;
      }

      @media (prefers-reduced-motion: reduce) {
        svg * {
          animation: none !important;
        }
      }
    `,
  ];

  @property({ type: Number }) mission = 0;

  @property({ type: Boolean, reflect: true }) playing = false;

  override render() {
    return html`<svg
      viewBox="0 0 240 120"
      aria-hidden="true"
      focusable="false"
      data-testid="scene"
      data-mission=${this.mission}
    >
      ${SCENES[this.mission]}
    </svg>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-scene': SeScene;
  }
}
