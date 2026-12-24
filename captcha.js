(function () {
  'use strict';

  class EmbedCaptcha extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this.challenge = null;
      this.demoAnswer = null;
      this.busy = false;
    }

    connectedCallback() {
      this.endpoint = (this.getAttribute('endpoint') || './api').replace(/\/$/, '');
      this.theme = this.getAttribute('theme') || 'light';
      this.renderShell();
      this.loadChallenge();
    }

    renderShell() {
      this.shadowRoot.innerHTML = `
        <style>
          :host { --ec-accent: #2563eb; --ec-bg: #fff; --ec-text: #172033; --ec-border: #d8deea; --ec-muted: #667085; display:block; max-width:420px; font:14px/1.4 Inter,system-ui,sans-serif; color:var(--ec-text); }
          :host([theme="dark"]){ --ec-accent:#60a5fa; --ec-bg:#111827; --ec-text:#f9fafb; --ec-border:#374151; --ec-muted:#9ca3af; }
          .box{box-sizing:border-box;width:100%;border:1px solid var(--ec-border);border-radius:12px;background:var(--ec-bg);padding:16px;box-shadow:0 2px 8px rgba(15,23,42,.06)}
          .top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}.brand{display:flex;align-items:center;gap:9px;font-weight:700}.shield{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:color-mix(in srgb,var(--ec-accent) 12%,transparent);color:var(--ec-accent)}
          button.icon{border:0;background:transparent;color:var(--ec-muted);cursor:pointer;font-size:18px;padding:4px}.challenge{font-size:18px;font-weight:700;margin:0 0 12px}.row{display:flex;gap:8px}.answer{min-width:0;flex:1;box-sizing:border-box;border:1px solid var(--ec-border);border-radius:8px;background:var(--ec-bg);color:var(--ec-text);padding:10px 12px;font:inherit}.answer:focus{outline:3px solid color-mix(in srgb,var(--ec-accent) 18%,transparent);border-color:var(--ec-accent)}
          .verify{border:0;border-radius:8px;background:var(--ec-accent);color:white;font-weight:700;padding:10px 14px;cursor:pointer}.verify:disabled,.answer:disabled{opacity:.65;cursor:not-allowed}.status{min-height:18px;margin:10px 0 0;color:var(--ec-muted);font-size:12px}.status.error{color:#dc2626}.status.success{color:#15803d}.success-box{display:flex;align-items:center;gap:10px;color:#15803d;font-weight:700}
        </style>
        <div class="box" id="box">
          <div class="top"><div class="brand"><span class="shield" aria-hidden="true">✓</span><span>Human check</span></div><button class="icon" id="refresh" title="Get another challenge" aria-label="Get another challenge">↻</button></div>
          <div id="content"><p class="challenge">Loading challenge…</p></div>
        </div>
      `;
      this.shadowRoot.getElementById('refresh').addEventListener('click', () => this.loadChallenge());
    }

    async loadChallenge() {
      if (this.busy) return;
      this.busy = true;
      const content = this.shadowRoot.getElementById('content');
      content.innerHTML = '<p class="challenge">Loading challenge…</p>';
      try {
        if (this.hasAttribute('demo')) {
          const left = Math.floor(Math.random() * 10) + 2;
          const right = Math.floor(Math.random() * 10) + 2;
          this.demoAnswer = String(left + right);
          this.challenge = { id: 'demo', question: `What is ${left} + ${right}?` };
        } else {
          const response = await fetch(`${this.endpoint}/challenge`, { headers: { 'Accept': 'application/json' } });
          if (!response.ok) throw new Error('Challenge unavailable');
          this.challenge = await response.json();
        }
        content.innerHTML = `
          <p class="challenge" id="question"></p>
          <form id="form"><div class="row"><input class="answer" id="answer" name="captcha-answer" autocomplete="off" inputmode="numeric" aria-label="Answer" placeholder="Type answer" required><button class="verify" type="submit">Verify</button></div><p class="status" id="status" aria-live="polite"></p></form>
        `;
        content.querySelector('#question').textContent = this.challenge.question;
        content.querySelector('#answer').focus();
        content.querySelector('#form').addEventListener('submit', (event) => this.verify(event));
      } catch (error) {
        content.innerHTML = '<p class="challenge">Could not load challenge</p><p class="status error"></p>';
        content.querySelector('.status').textContent = error.message;
      } finally {
        this.busy = false;
      }
    }

    async verify(event) {
      event.preventDefault();
      if (this.busy) return;
      this.busy = true;
      const form = event.currentTarget;
      const answer = form.querySelector('#answer');
      const status = form.querySelector('#status');
      const button = form.querySelector('.verify');
      answer.disabled = true;
      button.disabled = true;
      status.className = 'status';
      status.textContent = 'Checking…';
      try {
        let token;
        if (this.hasAttribute('demo')) {
          if (answer.value.trim() !== this.demoAnswer) throw new Error('The answer is incorrect.');
          token = 'demo-only';
        } else {
          const response = await fetch(`${this.endpoint}/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: this.challenge.id, answer: answer.value })
          });
          const data = await response.json();
          if (!response.ok || !data.success) throw new Error(data.error || 'Verification failed');
          token = data.token;
        }
        this.setAttribute('verified', '');
        this.setAttribute('token', token);
        let input = this.querySelector('input[type="hidden"]');
        if (!input) {
          input = document.createElement('input');
          input.type = 'hidden';
          input.name = this.getAttribute('name') || 'captcha-token';
          this.appendChild(input);
        }
        input.value = token;
        this.shadowRoot.getElementById('content').innerHTML = '<div class="success-box"><span aria-hidden="true">✓</span><span>Verification complete</span></div>';
        this.dispatchEvent(new CustomEvent('captcha:verified', { detail: { token }, bubbles: true, composed: true }));
      } catch (error) {
        status.className = 'status error';
        status.textContent = error.message;
        answer.disabled = false;
        button.disabled = false;
        answer.select();
      } finally {
        this.busy = false;
      }
    }
  }

  if (!customElements.get('embed-captcha')) customElements.define('embed-captcha', EmbedCaptcha);
})();
