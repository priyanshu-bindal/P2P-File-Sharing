import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { connectionView, startSignaling, starting } from '../src/lib/signaling.js';
import { monitor } from '../src/lib/link.js';
import { PEER_PREFIX, pairingCode, unavailableTarget } from '../src/lib/pairing.js';

const code = '001234';
const registered = { transport: 'online', registeredCode: code };

test('cloud destinations preserve zeros and unrelated errors cannot reject a pairing', () => {
  assert.equal(pairingCode('001 234'), code);
  const message = 'Could not connect to peer ' + PEER_PREFIX + code;
  assert.equal(unavailableTarget({ type: 'peer-unavailable', message }), code);
  assert.equal(unavailableTarget({ type: 'network', message }), null);
  assert.equal(unavailableTarget({ type: 'peer-unavailable', message: message + '0' }), null);
  assert.equal(unavailableTarget({ type: 'peer-unavailable', message: 'another-app-001234' }), null);
});

test('registration, pairing and peer recovery have independent status', () => {
  const view = (service, checking = '', pending = [], connected = [], issue) =>
    connectionView(service, code, checking, pending, connected, issue);
  assert.equal(view(starting).status, 'Starting');
  assert.equal(view({ transport: 'unavailable' }).status, 'Service unavailable');
  assert.equal(view({ ...registered, registeredCode: '654321' }).ready, false);
  assert.equal(view(registered).status, 'Ready');
  assert.equal(view(registered, '654321').status, 'Validating code');
  assert.equal(view(registered, '', ['654321']).status, 'Connecting');
  const live = view({ transport: 'unavailable' }, '', [], ['654321']);
  assert.equal(live.status, 'Connected');
  assert.equal(live.ready, false);
  assert.equal(view(registered, '', [], [], { state: 'Reconnecting' }).status, 'Reconnecting');
});

function browser(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const [name, value] of Object.entries({
    window: new EventTarget(), document: new EventTarget(), navigator: { onLine: true },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  return t.mock.timers;
}

test('an initial cloud ID collision requests a fresh code without peer recovery', async t => {
  const clock = browser(t);
  const peer = Object.assign(new EventEmitter(), { destroy() {} });
  const lifetime = new AbortController();
  let collisions = 0;
  startSignaling({
    code, create: () => peer, signal: lifetime.signal,
    onPeer() {}, update() {}, onReady: assert.fail, onLoss: assert.fail,
    onCollision() { collisions++; return true; },
  });
  await Promise.resolve();
  peer.emit('error', { type: 'unavailable-id' });
  peer.emit('disconnected');
  clock.tick(30000);
  assert.equal(collisions, 1);
  lifetime.abort();
});

test('startup cleanup, registration deadlines, bounded retries and manual recovery', async t => {
  const clock = browser(t);
  const sockets = [];
  let service;
  const options = {
    code,
    create() {
      const socket = Object.assign(new EventEmitter(), {
        disconnect() { this.disconnected = true; this.emit('disconnected'); },
        destroy() { this.destroyed = true; },
      });
      sockets.push(socket);
      return socket;
    },
    onPeer() {}, onLoss() {}, onReady() {},
    update(value) { service = value; },
  };
  const probe = new AbortController();
  startSignaling({ ...options, signal: probe.signal });
  probe.abort();
  const controller = new AbortController();
  const retry = startSignaling({ ...options, signal: controller.signal });
  await Promise.resolve();
  assert.equal(sockets.length, 1);
  for (let i = 0; i < 10; i++) clock.tick(8000);
  assert.equal(sockets.length, 4);
  assert.equal(service.transport, 'unavailable');
  assert.equal(service.retryable, true);
  retry();
  sockets[0].emit('open', 'sixdrop-v2-' + code);
  assert.equal(service.transport, 'starting');
  sockets.at(-1).emit('open', 'sixdrop-v2-' + code);
  assert.deepEqual(service, registered);
  controller.abort();
  clock.tick(60000);
  assert.equal(sockets.length, 5);
  assert.equal(sockets.at(-1).listenerCount('disconnected'), 0);
});

test('a channel closing before session verification never schedules peer recovery', t => {
  const clock = browser(t);
  const conn = Object.assign(new EventEmitter(), { open: false, attempt: 0 });
  let failures = 0;
  monitor(conn, {
    initialFailure() { failures++; },
    replace: () => assert.fail('unexpected replacement'),
    change: () => assert.fail('unexpected recovery notification'),
  });
  conn.emit('close');
  conn.emit('error');
  clock.tick(60000);
  assert.equal(failures, 1);
});
