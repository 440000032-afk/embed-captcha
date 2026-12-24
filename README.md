# Embed CAPTCHA

A dependency-free embeddable widget and Node.js verification API. The GitHub Pages site hosts the widget and an interactive **demo-only** client-side challenge. A static Pages site cannot securely verify CAPTCHA answers, so use the Node API (or your own server integration) to protect real forms.

## GitHub Pages

The `Deploy to GitHub Pages` workflow tests the Node API, then deploys the static site and `captcha.js` whenever `main` is updated. In the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source if it is not already selected. The site URL is `https://440000032-afk.github.io/embed-captcha/`.

The embedded demo uses `<embed-captcha demo>` and intentionally returns the placeholder token `demo-only`; never accept it as proof of verification.

## Run the API locally

```bash
npm start
```

Open `http://localhost:3000` for the local demo. The default local widget uses the API at `/api`.

## Embed with a verification API

Host `captcha.js` (for example via GitHub Pages) and point the element at a separately hosted API:

```html
<embed-captcha
  endpoint="https://captcha.example.com/api"
  name="captcha-token"
  theme="light"
></embed-captcha>
<script src="https://440000032-afk.github.io/embed-captcha/captcha.js" defer></script>
```

The API must allow CORS from your site. On success, the widget dispatches `captcha:verified` and creates a hidden input named by `name` (default `captcha-token`). Send that token to your server and validate it server-side; never trust a token merely because it was submitted by the browser.

## Server API

- `GET /api/challenge` returns `{ id, question, expiresAt }`.
- `POST /api/verify` accepts `{ id, answer }` and returns `{ success, token }`.

The demo server keeps short-lived challenges in memory, signs verification tokens with HMAC-SHA256, and consumes each challenge once. Set a stable random `CAPTCHA_SECRET` and a restrictive `CORS_ORIGIN` in production. Challenges and tokens are lost when the process restarts. Add rate limiting and persistent challenge storage before production use.

## Test

```bash
npm test
```

Arithmetic challenges are easy for automated solvers; use this as a lightweight example, not a complete bot-mitigation system.
