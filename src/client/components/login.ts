/**
 * The PIN screen. One field: the PIN says who is signing in, student or teacher.
 */

import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { t } from '../../shared/strings.ts';
import { ApiError, type Api } from '../api.ts';
import { base } from '../theme.ts';

@customElement('se-login')
export class SeLogin extends LitElement {
  static override styles = [
    base,
    css`
      :host {
        display: block;
      }

      form {
        display: grid;
        gap: 14px;
        padding: 22px 20px;
        border-radius: 22px;
        background: var(--c-surface);
        box-shadow: var(--c-shadow-raised);
        animation: enter var(--dur-slow) var(--ease-out) 120ms both;
      }

      form[data-shake] {
        animation: shake 360ms var(--ease-out);
      }

      @keyframes shake {
        20%,
        60% {
          transform: translateX(-6px);
        }
        40%,
        80% {
          transform: translateX(6px);
        }
      }

      h2 {
        margin: 0;
        font-size: 22px;
        color: var(--c-primary-text);
      }

      p {
        margin: 0;
        color: var(--c-muted);
      }

      input {
        width: 100%;
        min-height: 56px;
        padding: 10px 14px;
        border-radius: 14px;
        border: 2px solid var(--c-line);
        background: var(--c-bg);
        color: var(--c-ink);
        font: 700 26px/1 var(--font-mono);
        letter-spacing: 0.4em;
        text-align: center;
        transition: border-color var(--dur-base) ease;
      }

      input:focus {
        outline: none;
        border-color: var(--c-accent);
      }

      .error {
        min-height: 1.4em;
        color: var(--c-danger);
        font-size: 14px;
      }
    `,
  ];

  @property({ attribute: false }) api: Api | null = null;
  /** A line shown above the form, such as a session that ended. */
  @property() notice = '';

  @state() private pin = '';
  @state() private error = '';
  @state() private busy = false;
  @state() private shake = false;

  private async submit(e: Event): Promise<void> {
    e.preventDefault();
    if (!this.api || this.busy || this.pin.length < 4) return;
    this.busy = true;
    this.error = '';
    try {
      const role = await this.api.login(this.pin);
      this.dispatchEvent(new CustomEvent('signed-in', { detail: role, bubbles: true, composed: true }));
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      this.error = status === 401 ? t.login.wrong : status === 429 ? t.login.tooMany : t.login.offline;
      this.pin = '';
      this.shake = true;
    } finally {
      this.busy = false;
    }
  }

  protected override render() {
    return html`
      <form
        data-testid="login"
        ?data-shake=${this.shake}
        @animationend=${(e: AnimationEvent) => {
          if (e.animationName === 'shake') this.shake = false;
        }}
        @submit=${(e: Event) => void this.submit(e)}
      >
        <h2>${t.login.title}</h2>
        <p data-testid="login-notice">${this.notice || t.login.intro}</p>
        <label class="visually-hidden" for="pin">${t.login.pin}</label>
        <input
          id="pin"
          data-testid="pin"
          type="password"
          inputmode="numeric"
          autocomplete="current-password"
          pattern="[0-9]*"
          maxlength="12"
          .value=${this.pin}
          @input=${(e: Event) => {
            this.pin = (e.target as HTMLInputElement).value.replace(/\D/g, '');
            this.error = '';
          }}
        />
        <span class="error status" role="alert" data-testid="login-error" ?data-empty=${!this.error}
          >${this.error}</span
        >
        <button type="submit" data-testid="login-submit" ?disabled=${this.busy || this.pin.length < 4}>
          ${t.login.submit}
        </button>
      </form>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'se-login': SeLogin;
  }
}
