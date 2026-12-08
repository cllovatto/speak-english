/**
 * Motion and the styles every component shares.
 *
 * The colours are not here: they are custom properties on :root in public/index.html,
 * light and dark, and custom properties inherit into every shadow root, so one
 * definition themes the page and all the components together.
 */

import { css, unsafeCSS } from 'lit';

/**
 * The two easing curves, from Emil Kowalski's design-engineering rules. The browser's
 * own `ease-out` and `ease-in-out` are too weak to read as deliberate.
 *
 * - `EASE_OUT`: anything appearing or leaving, and the answer to an input. It starts
 *   fast, so the student sees movement the moment they tap.
 * - `EASE_IN_OUT`: something already on screen moving or resizing.
 *
 * Colour changes use plain `ease`, and constant loops their own curve. Never `ease-in`
 * on interface motion: it starts slow, at the moment the eye is on the element.
 * Exported for the Web Animations API, which cannot read a custom property.
 */
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

/** Interface motion stays under 300ms; these are the steps it uses. */
export const DURATION = { fast: 160, base: 220, slow: 280 } as const;

/** True when the reader asked the system for less motion. */
export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Pulled into every component's styles.
 *
 * The reduced-motion block keeps transitions but makes them instant, rather than
 * removing them: a state change still lands, and `transitionend` listeners still fire.
 */
export const base = css`
  :host {
    --ease-out: ${unsafeCSS(EASE_OUT)};
    --ease-in-out: ${unsafeCSS(EASE_IN_OUT)};
    --dur-fast: ${DURATION.fast}ms;
    --dur-base: ${DURATION.base}ms;
    --dur-slow: ${DURATION.slow}ms;
    color: var(--c-ink);
    -webkit-tap-highlight-color: transparent;
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  :focus-visible {
    outline: 3px solid var(--c-focus);
    outline-offset: 2px;
    border-radius: 8px;
  }

  button {
    font: inherit;
    cursor: pointer;
    border: 0;
    border-radius: 12px;
    padding: 12px 18px;
    min-height: 44px;
    font-weight: 700;
    color: var(--c-on-primary);
    background: var(--c-primary);
    transition:
      transform var(--dur-fast) var(--ease-out),
      background-color var(--dur-base) ease,
      color var(--dur-base) ease,
      opacity var(--dur-base) ease;
  }

  button:active:not(:disabled) {
    transform: scale(0.97);
  }

  button:disabled {
    cursor: default;
    opacity: 0.5;
  }

  button.secondary {
    color: var(--c-ink);
    background: var(--c-soft-neutral);
  }

  button.accent {
    color: var(--c-on-accent);
    background: var(--c-accent);
  }

  @media (hover: hover) and (pointer: fine) {
    button:hover:not(:disabled) {
      background: var(--c-primary-2);
    }
    button.secondary:hover:not(:disabled) {
      background: var(--c-soft-neutral-2);
    }
    button.accent:hover:not(:disabled) {
      background: var(--c-accent-2);
    }
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* A line of status text that fades between messages instead of jumping. */
  .status {
    transition: opacity var(--dur-base) var(--ease-out);
  }

  .status[data-empty] {
    opacity: 0;
  }

  /*
   * Anything Lit inserts carries .enter, so it arrives instead of appearing: a template
   * swapped on a state change is new DOM, and new DOM starts its animation. From 0.98, not
   * from nothing; nothing in the world appears from a point.
   */
  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.98);
    }
  }

  .enter {
    animation: enter var(--dur-base) var(--ease-out) both;
  }

  /*
   * Opening and closing a region: its row grows from 0fr to 1fr, which animates to the
   * content's real height without measuring it. Closed content is made invisible once the
   * row has shut, so neither a screen reader nor Tab can reach into it; opening shows it at
   * once, so it is there for the whole of the slide.
   */
  .collapse {
    display: grid;
    grid-template-rows: 1fr;
    transition:
      grid-template-rows var(--dur-slow) var(--ease-in-out),
      opacity var(--dur-base) var(--ease-out);
  }

  .collapse > * {
    min-height: 0;
    overflow: hidden;
  }

  .collapse[data-closed] {
    grid-template-rows: 0fr;
    opacity: 0;
  }

  .collapse[data-closed] > * {
    visibility: hidden;
    transition: visibility 0s linear var(--dur-slow);
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 1ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 1ms !important;
    }
  }
`;
