import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { configureRelay, validateRelay } from '../src/lib/iceServers.js';
import { monitor } from '../src/lib/link.js';
import { streamFile, recipient, checksum } from '../src/lib/stream.js';

test('TURN renewal uses actual expiry and rejects expired or malformed credentials', () => {
  const server = { urls: ['turns:relay.example:443'], username: '2000:id', credential: 'test' };
  const validate = now => validateRelay({ ttl: 3600, iceServers: [server] }, now);
  assert.equal(validate(1000000), 1000000);
  assert.equal(validate(2000000), 0);
  server.credential = '';
  assert.equal(validate(1000000), 0);
});

function browserEvents(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const clock = t.mock.timers;
  const previous = new Map();
  for (const [key, value] of Object.entries({
    window: new EventTarget(), document: new EventTarget(),
    navigator: { onLine: true, connection: new EventTarget() },
  })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true });
  }
  t.after(() => {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  return clock;
}

test('expired credentials are rejected, renewed once and cleaned up', async t => {
  const clock = browserEvents(t);
  const lifetime = new AbortController();
  t.after(() => lifetime.abort());
  let requests = 0;
  const configs = [], errors = [];
  t.mock.method(globalThis, 'fetch', async () => {
    const expiry = Math.floor(Date.now() / 1000) + (++requests === 1 ? -1 : 3600);
    return { ok: true, json: async () => ({
      ttl: 3600, iceServers: [{ urls: 'turn:relay.example', username: expiry + ':test', credential: 'test' }],
    }) };
  });
  await configureRelay(lifetime.signal, config => configs.push(config), error => errors.push(error), true);
  assert.deepEqual(errors, ['relay']);
  assert.equal(configs.length, 0);
  clock.tick(2000);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(configs.length, 1);
  lifetime.abort();
  clock.tick(3600000);
  assert.equal(requests, 2);
});

test('network switch, sleep, offline, repeated failure and retry exhaustion', t => {
  const clock = browserEvents(t);
  const conn = Object.assign(new EventEmitter(), {
    open: true, attempt: 0, dataChannel: { readyState: 'open', bufferedAmount: 0 },
  });
  const states = [], packets = [];
  let replacements = 0;
  const watch = monitor(conn, {
    initiator: true, send: (_, packet) => packets.push(packet),
    change: state => states.push(state), replace: () => replacements++,
  });
  watch.verified();
  conn.emit('iceStateChanged', 'disconnected');
  clock.tick(1500);
  conn.emit('iceStateChanged', 'connected');
  assert.deepEqual(states, ['Connected', 'Unstable', 'Recovered']);
  document.hidden = true;
  clock.tick(60000);
  assert.equal(replacements, 0);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  navigator.connection.dispatchEvent(new Event('change'));
  assert.equal(packets.at(-1).type, 'ping');
  navigator.onLine = false;
  window.dispatchEvent(new Event('offline'));
  conn.open = false;
  conn.emit('close');
  clock.tick(60000);
  assert.equal(replacements, 0);
  navigator.onLine = true;
  window.dispatchEvent(new Event('online'));
  conn.emit('close');
  clock.tick(5000);
  assert.equal(replacements, 1);
  conn.attempt = 5;
  watch.fail('ice');
  assert.equal(states.at(-1), 'Disconnected');
  watch.stop();
  clock.tick(60000);
  assert.equal(replacements, 1);
});

test('slow transfer resumes at verified offset after replacement and lost final ACK', async () => {
  let conn = { slow: true, open: true, dataChannel: { bufferedAmount: 0 } };
  const link = recipient(() => conn);
  const file = new Blob([new Uint8Array(180000).fill(5)]);
  let offset = 0, completed = false, switched = false;
  const headers = [], chunks = [];
  async function handle(packet) {
    if (packet.type === 'file-meta') {
      headers.push(offset);
      link.wake(completed ? { type: 'file-received-ack' } : { type: 'checkpoint', offset });
    } else if (packet.type === 'verify') {
      const bytes = await new Blob(chunks.splice(0)).arrayBuffer();
      assert.equal(packet.digest, await checksum(bytes));
      offset += bytes.byteLength;
      if (!switched) {
        switched = true;
        conn = { ...conn };
        link.wake();
      } else link.wake({ type: 'checkpoint', offset });
    } else {
      completed = true;
      link.wake();
    }
  }
  await streamFile({ id: 'file', size: file.size, _file: file }, link, slice => slice.arrayBuffer(),
    (_, packet) => {
      if (packet.type === 'file-chunk') {
        assert.ok(packet.data.byteLength <= 4096);
        chunks.push(packet.data);
      } else setTimeout(() => handle(packet), 10);
      return true;
    }, () => {});
  assert.deepEqual(headers, [0, 65536, file.size]);
  assert.equal(offset, file.size);
  assert.notEqual(await checksum(new Uint8Array([1])), await checksum(new Uint8Array([2])));
});
