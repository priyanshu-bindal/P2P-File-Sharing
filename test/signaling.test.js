import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { EventEmitter, once } from 'node:events';
import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import { attachSignaling } from '../server/signaling.js';
import { checkPeer, pairingCode } from '../src/lib/pairing.js';

async function service(t) {
  const server = createServer();
  attachSignaling(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const clients = [];
  t.after(() => {
    for (const client of clients) client.terminate();
    server.close();
  });
  return async code => {
    const socket = new WebSocket('ws://127.0.0.1:' + server.address().port + '/signal/peerjs?id=p2p-drop-' + code);
    clients.push(socket);
    assert.equal(JSON.parse((await once(socket, 'message'))[0]).type, 'OPEN');
    const send = (type, target, key) => socket.send(JSON.stringify({
      type, dst: 'p2p-drop-' + target, payload: { connectionId: key },
    }));
    return {
      async check(target, key = randomUUID()) {
        send('CHECK', target, key);
        const result = JSON.parse((await once(socket, 'message'))[0]);
        assert.equal(result.request, key);
        return result.status;
      },
      send,
      async close(retire = false) {
        if (retire) send('RETIRE');
        else socket.close();
        await once(socket, 'close');
      },
    };
  };
}

test('live signaling distinguishes missing, active, occupied, retired and disconnected codes', async t => {
  const open = await service(t);
  const sender = await open('123456');
  assert.equal(pairingCode(' 000 012 '), '000012');
  assert.equal(await sender.check('000012'), 'invalid');
  const receiver = await open('000012');
  const key = randomUUID();
  assert.equal(await sender.check('000012', key), 'active');
  assert.equal(await sender.check('000012'), 'occupied');
  sender.send('CANCEL', '000012', key);
  assert.equal(await sender.check('000012'), 'active');
  await receiver.close(true);
  assert.equal(await sender.check('000012'), 'expired');
  const another = await open('555555');
  await another.close();
  assert.equal(await sender.check('555555'), 'offline');
});

test('server limits lookups across sockets from the same address', async t => {
  const open = await service(t);
  const first = await open('123456');
  const second = await open('654321');
  for (let i = 0; i < 30; i++) assert.equal(await first.check('000000'), 'invalid');
  assert.equal(await second.check('000000'), 'limited');
});

test('cancelled and timed-out requests release listeners and ignore stale replies', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const socket = new EventEmitter();
  const packets = [];
  socket.send = packet => packets.push(packet);
  const peer = { open: true, socket };
  const first = new AbortController();
  const pending = checkPeer(peer, 'p2p-drop-000012', first.signal);
  first.abort();
  assert.equal((await pending).status, 'cancelled');
  assert.equal(packets.at(-1).type, 'CANCEL');
  const second = checkPeer(peer, 'p2p-drop-000012', new AbortController().signal);
  socket.emit('message', { type: 'RESULT', request: packets[0].payload.connectionId, status: 'active' });
  t.mock.timers.tick(4500);
  assert.equal((await second).status, 'network');
  assert.equal(socket.listenerCount('message'), 0);
});
