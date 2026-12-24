const test = require('node:test');
const assert = require('node:assert/strict');

const { server } = require('../server.js');

async function withServer(run) {
  await new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1');
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    await run(origin);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('serves the demo and issues a challenge', async () => {
  await withServer(async (origin) => {
    const page = await fetch(origin + '/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /embed-captcha/);

    const challengeResponse = await fetch(origin + '/api/challenge');
    assert.equal(challengeResponse.status, 200);
    const challenge = await challengeResponse.json();
    assert.ok(challenge.id);
    assert.match(challenge.question, /What is \d+ \+ \d\d?/);
  });
});

test('verifies only the correct answer and returns a token', async () => {
  await withServer(async (origin) => {
    const challenge = await (await fetch(origin + '/api/challenge')).json();
    const numbers = challenge.question.match(/\d+/g).map(Number);
    const correctAnswer = String(numbers[0] + numbers[1]);

    const rejected = await fetch(origin + '/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: challenge.id, answer: String(Number(correctAnswer) + 1) })
    });
    assert.equal(rejected.status, 400);

    const accepted = await fetch(origin + '/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: challenge.id, answer: correctAnswer })
    });
    assert.equal(accepted.status, 200);
    const result = await accepted.json();
    assert.equal(result.success, true);
    assert.match(result.token, /^[\w-]+\.[\w-]+$/);

    const replay = await fetch(origin + '/api/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: challenge.id, answer: correctAnswer })
    });
    assert.equal(replay.status, 400);
  });
});
