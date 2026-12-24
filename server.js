const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3000);
const CAPTCHA_SECRET = process.env.CAPTCHA_SECRET || crypto.randomBytes(32).toString('hex');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const PUBLIC_DIR = __dirname;

const challenges = new Map();
const CHALLENGE_TTL_MS = 5 * 60 * 1000;

function randomId() {
  return crypto.randomBytes(18).toString('base64url');
}

function sign(value) {
  return crypto.createHmac('sha256', CAPTCHA_SECRET).update(value).digest('base64url');
}

function issueChallenge() {
  const left = crypto.randomInt(2, 12);
  const right = crypto.randomInt(2, 12);
  const id = randomId();
  const expiresAt = Date.now() + CHALLENGE_TTL_MS;
  challenges.set(id, { answer: String(left + right), expiresAt });
  return { id, question: `What is ${left} + ${right}?`, expiresAt };
}

function createToken(id) {
  const payload = Buffer.from(JSON.stringify({ id, exp: Date.now() + 10 * 60 * 1000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function cleanChallenges() {
  const now = Date.now();
  for (const [id, challenge] of challenges) {
    if (challenge.expiresAt <= now) challenges.delete(id);
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

function corsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 16_384) throw new Error('Request too large');
  }
  return JSON.parse(body || '{}');
}

async function serveStatic(req, res) {
  const requested = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.resolve(PUBLIC_DIR, `.${requested}`);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  corsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const pathname = req.url.split('?')[0];
  if (req.method === 'GET' && pathname === '/api/challenge') {
    cleanChallenges();
    sendJson(res, 200, issueChallenge());
    return;
  }

  if (req.method === 'POST' && pathname === '/api/verify') {
    try {
      const { id, answer } = await readJson(req);
      cleanChallenges();
      const challenge = challenges.get(id);
      if (!challenge || typeof answer !== 'string' || answer.trim() !== challenge.answer) {
        sendJson(res, 400, { success: false, error: 'The answer is incorrect or expired.' });
        return;
      }
      challenges.delete(id);
      sendJson(res, 200, { success: true, token: createToken(id) });
    } catch {
      sendJson(res, 400, { success: false, error: 'Invalid request.' });
    }
    return;
  }

  if (req.method === 'GET' && pathname === '/api/verify') {
    sendJson(res, 405, { error: 'Use POST to verify a challenge.' });
    return;
  }

  await serveStatic(req, res);
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Embed CAPTCHA running at http://localhost:${PORT}`);
  });
}

module.exports = { server, sign };
