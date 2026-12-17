import { PEER_PREFIX } from './pairing.js';
import { backoff, diagnose } from './link.js';

export const starting = { transport: 'starting', registeredCode: null };

export function connectionView(service, code, checking, pending, connected, issue) {
  const ready = service.transport === 'online' && service.registeredCode === code;
  const recovering = ['Unstable', 'Reconnecting'].includes(issue?.state);
  const pairing = checking || pending.length > 0;
  const status = checking ? 'Validating code'
    : pairing ? 'Connecting'
    : recovering && ready ? 'Reconnecting'
    : connected.length ? 'Connected'
    : ready ? 'Ready'
    : service.transport === 'starting' ? 'Starting' : 'Service unavailable';
  return { ready, status, pairing: Boolean(pairing) };
}

// Own only the registration socket. PeerJS disconnect() keeps data channels alive.
export function startSignaling({ code, create, onPeer, onReady, onLoss, onCollision, update, signal }) {
  let peer, deadline, retryTimer, stableTimer;
  let retries = 0;
  let stopped = false;
  let registered = false;
  const events = { signal };
  const unavailable = (retryable = false) => update({
    transport: navigator.onLine ? 'unavailable' : 'offline', registeredCode: null, retryable,
  });

  function clearTimers() {
    clearTimeout(deadline);
    clearTimeout(stableTimer);
    clearTimeout(retryTimer);
    deadline = retryTimer = null;
  }

  function lost() {
    if (signal.aborted || stopped || retryTimer) return;
    clearTimers();
    onLoss();
    unavailable(retries >= 3);
    if (!navigator.onLine || retries >= 3) return;
    diagnose('signaling');
    retryTimer = setTimeout(connect, backoff(retries++));
  }

  function bind(current) {
    const active = () => !signal.aborted && !stopped && peer === current;
    onPeer(current);
    current.on('open', id => {
      if (!active() || current.disconnected) return;
      if (id !== PEER_PREFIX + code || !/^\d{6}$/.test(code)) {
        current.disconnect();
        return;
      }
      clearTimers();
      registered = true;
      stableTimer = setTimeout(() => { retries = 0; }, 15000);
      update({ transport: 'online', registeredCode: code });
      onReady();
    });
    current.on('disconnected', () => { if (active()) lost(); });
    current.on('error', err => {
      if (!active()) return;
      if (err.type === 'unavailable-id' && !registered && onCollision()) {
        stopped = true;
        clearTimers();
      } else if (['browser-incompatible', 'invalid-id', 'invalid-key', 'ssl-unavailable'].includes(err.type)) {
        stopped = true;
        clearTimers();
        unavailable();
      }
      // PeerJS emits disconnected after socket errors. A stalled open is
      // bounded by the registration deadline below.
    });
  }

  function connect() {
    retryTimer = null;
    if (signal.aborted || stopped || deadline || peer?.open) return;
    if (!navigator.onLine) return unavailable();
    deadline = setTimeout(() => {
      if (peer && !peer.disconnected) peer.disconnect();
      else lost();
    }, 7000);
    try {
      if (peer && !peer.destroyed && registered) peer.reconnect();
      else {
        peer?.removeAllListeners();
        peer?.destroy();
        peer = create();
        bind(peer);
      }
    } catch { lost(); }
  }

  function restart() {
    if (signal.aborted || stopped || !navigator.onLine || deadline || peer?.open) return;
    clearTimers();
    retries = 0;
    update(starting);
    connect();
  }

  window.addEventListener('offline', () => {
    clearTimers();
    if (peer && !peer.disconnected) peer.disconnect();
    else lost();
  }, events);
  window.addEventListener('online', restart, events);
  signal.addEventListener('abort', () => {
    clearTimers();
    peer?.removeAllListeners();
    peer?.destroy();
  }, { once: true });

  update(starting);
  // StrictMode's setup/cleanup probe must not register a second socket.
  queueMicrotask(connect);
  return restart;
}
