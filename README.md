# Embed CAPTCHA

A dependency-free, embeddable CAPTCHA widget with a Node.js demo server.

## Run locally

```bash
npm start
```

Open `http://localhost:3000`.

## Embed it

Host `captcha.js` on your CAPTCHA server, then add:

```html
<embed-captcha
  endpoint="https://captcha.example.com/api"
  name="captcha-token"
  theme="light"
></embed-captcha>
<script src="https://captcha.example.com/captcha.js"></script>
```

After verification, the widget dispatches `captcha:verified` and creates a hidden input named by `name` (default `captcha-token`). Submit that token to your server.

## Server API

- `GET /api/challenge` returns `{ id, question, expiresAt }`.
- `POST /api/verify` accepts `{ id, answer }` and returns `{ success, token }`.

The demo uses short-lived in-memory challenges and signed, single-use verification tokens. For production, use a persistent store and validate the HMAC-signed token server-side. Set `CAPTCHA_SECRET` and `CORS_ORIGIN` in production; the demo generates a random secret at startup if one is not supplied.

## Test

```bash
npm test
```

## Security note

This demo is designed as a lightweight bot check, not as a replacement for bot risk analysis or rate limiting. Arithmetic challenges are easier for automated solvers than adaptive visual challenges.
