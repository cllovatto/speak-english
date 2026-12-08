import { css, unsafeCSS } from 'lit';

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

export const DURATION = { fast: 160, base: 220, slow: 280 } as const;

export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  .status {
    transition: opacity var(--dur-base) var(--ease-out);
  }

  .status[data-empty] {
    opacity: 0;
  }

  @keyframes enter {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.98);
    }
  }

  .enter {
    animation: enter var(--dur-base) var(--ease-out) both;
  }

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
