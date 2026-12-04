import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import credentials from '../api/ice-servers.js';
import { generateShortCode, sanitizeCode, isShareCode } from '../src/utils/formatters.js';

test('keyboard input and invite codes use the same six-character validation', () => {
  assert.equal(sanitizeCode(' \taB\u00a0c\n123 '), 'ABC123');
  assert.equal(sanitizeCode('ａｂｃ１２３'), 'ABC123');
  for (const value of ['', null, 'AB12', 'ABC1234', 'ABC-123']) {
    assert.equal(isShareCode(sanitizeCode(value)), false);
  }
  assert.ok(isShareCode(generateShortCode()));
});

function request(method, origin) {
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    end() { return this; },
    json(body) { this.body = body; return this; },
  };
  return credentials({ method, headers: { origin, host: 'sixdrop.example' } }, res);
}

test('the credential endpoint issues uncached, temporary coturn credentials', (t) => {
  const secret = 'test-only-relay-key';
  t.mock.method(Date, 'now', () => 1000_000);
  const previous = { secret: process.env.TURN_SHARED_SECRET, urls: process.env.TURN_URLS };
  t.after(() => {
    for (const [key, value] of [['TURN_SHARED_SECRET', previous.secret], ['TURN_URLS', previous.urls]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const origin = 'https://sixdrop.example';
  process.env.TURN_SHARED_SECRET = secret;
  process.env.TURN_URLS = 'turn:relay.example:3478, turns:relay.example:443?transport=tcp';
  const res = request('POST', origin);
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['Cache-Control'], /no-store/);
  const [server] = res.body.iceServers;
  assert.deepEqual(server.urls, ['turn:relay.example:3478', 'turns:relay.example:443?transport=tcp']);
  assert.equal(Number(server.username.split(':')[0]), 1000 + res.body.ttl);
  assert.equal(server.credential, createHmac('sha1', secret).update(server.username).digest('base64'));
  assert.notEqual(request('POST', origin).body.iceServers[0].username, server.username);
  assert.equal(JSON.stringify(res.body).includes(secret), false);
  assert.equal(request('GET', origin).statusCode, 405);
  assert.equal(request('POST', 'https://another.example').statusCode, 403);
  assert.equal(request('POST', undefined).statusCode, 403);
  process.env.TURN_URLS = 'stun:relay.example';
  assert.equal(request('POST', origin).statusCode, 503);
  process.env.TURN_URLS = 'turn:relay.example';
  delete process.env.TURN_SHARED_SECRET;
  assert.equal(request('POST', origin).statusCode, 503);
});
