import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import credentials from '../api/ice-servers.js';
import { generateShortCode, sanitizeCode, isShareCode } from '../src/utils/formatters.js';

test('keyboard input and invite codes use the same six-digit numeric validation', () => {
  assert.equal(sanitizeCode(' \t12\u00a03\n456 '), '123456');
  assert.equal(sanitizeCode('１２３４５６'), '123456');
  assert.equal(sanitizeCode('a1b2c3d4e5f6'), '123456');
  for (const value of ['', null, '1234', '1234567', 'ABCDEF', '12AB34']) {
    assert.equal(isShareCode(sanitizeCode(value)), false);
  }
  const generated = generateShortCode();
  assert.match(generated, /^\d{6}$/);
  assert.ok(isShareCode(generated));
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
