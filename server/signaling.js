import { WebSocketServer, WebSocket } from 'ws';

const valid = id => typeof id === 'string' && /^p2p-drop-\d{6}$/.test(id);
const send = (socket, data) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
};

// One signaling process owns the live namespace. Never return a peer list.
export function attachSignaling(server) {
  const ws = new WebSocketServer({ noServer: true, maxPayload: 65536 });
  const peers = new Map(), recent = new Map(), budgets = new Map(), routes = new Map();
  function allow(key, limit) {
    let bucket = budgets.get(key);
    if (!bucket || bucket.until <= Date.now()) {
      bucket = { until: Date.now() + 60000, count: 0 };
      budgets.set(key, bucket);
    }
    return ++bucket.count <= limit;
  }
  function upgrade(req, socket, head) {
    if (req.url.split('?')[0] !== '/signal/peerjs') return;
    const id = new URL(req.url, 'http://localhost').searchParams.get('id');
    const ip = process.env.TRUST_SIGNAL_PROXY === 'true'
      ? req.headers['x-real-ip'] || req.socket.remoteAddress
      : req.socket.remoteAddress;
    if (!valid(id) || !allow('register:' + ip, 60)) return socket.destroy();
    ws.handleUpgrade(req, socket, head, client => {
      client.on('error', () => client.terminate());
      if (peers.has(id)) {
        send(client, { type: 'ID-TAKEN' });
        return client.close();
      }
      peers.set(id, client);
      recent.delete(id);
      client.alive = true;
      client.on('pong', () => { client.alive = true; });
      client.on('close', () => {
        if (peers.get(id) !== client) return;
        peers.delete(id);
        recent.set(id, { status: client.retired ? 'expired' : 'offline', until: Date.now() + 300000 });
        for (const [key, route] of routes) {
          if (route.from === client || route.to === client) routes.delete(key);
        }
      });
      client.on('message', raw => {
        let msg;
        try { msg = JSON.parse(raw.toString()); } catch { return; }
        if (msg?.type === 'RETIRE') {
          client.retired = true;
          return client.close();
        }
        if (!valid(msg?.dst) || msg.dst === id) return;
        const { type, dst, payload } = msg;
        const key = payload?.connectionId;
        if (typeof key !== 'string' || !/^[a-f0-9-]{36}$/.test(key)) return;
        const target = peers.get(dst);
        if (type === 'CHECK') {
          const reply = status => send(client, { type: 'RESULT', request: key, status });
          if (!allow('check:' + ip, 30)) return reply('limited');
          if (!target) {
            const last = recent.get(dst);
            return reply(last?.until > Date.now() ? last.status : 'invalid');
          }
          if (target.retired || target.readyState !== WebSocket.OPEN) return reply('offline');
          // Several devices may join. Only reserve one negotiation per ordered pair.
          for (const route of routes.values()) {
            if (route.from === client && route.to === target && route.pending && route.until > Date.now()) return reply('occupied');
          }
          if (routes.has(key)) return reply('occupied');
          routes.set(key, { from: client, to: target, pending: true, until: Date.now() + 25000 });
          return reply('active');
        }
        const route = routes.get(key);
        if (!route || route.until <= Date.now()) return;
        const forward = route.from === client && route.to === target;
        const reverse = route.to === client && route.from === target;
        if (!forward && !reverse) return;
        if (type === 'CANCEL') {
          routes.delete(key);
          return send(target, { type: 'CANCELLED', src: id, request: key });
        }
        if (type === 'OFFER' && forward && !route.offered && payload.type === 'data') route.offered = true;
        else if (type === 'ANSWER' && reverse && route.offered) route.pending = false;
        else if (type !== 'CANDIDATE') return;
        send(target, { type, src: id, payload });
      });
      send(client, { type: 'OPEN' });
    });
  }
  server.on('upgrade', upgrade);
  const sweep = setInterval(() => {
    for (const client of peers.values()) {
      if (!client.alive) client.terminate();
      else { client.alive = false; client.ping(); }
    }
    for (const map of [recent, budgets, routes]) {
      for (const [key, entry] of map) if (entry.until <= Date.now()) map.delete(key);
    }
  }, 15000);
  sweep.unref();
  server.once('close', () => {
    clearInterval(sweep);
    server.off('upgrade', upgrade);
    for (const client of ws.clients) client.terminate();
    ws.close();
  });
}
