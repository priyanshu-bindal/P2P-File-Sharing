export const messages = {
  invalid: 'No device found. Check the code.',
  own: 'You cannot connect to your own device.',
  expired: 'Ask for a new pairing code.',
  offline: 'The other device is unavailable.',
  occupied: 'This device is already paired or pairing.',
  limited: 'Too many attempts. Try again in a minute.',
  network: 'Connection unavailable. Try again.',
};

export function pairingCode(value) {
  return String(value ?? '').normalize('NFKC').replace(/\s/g, '');
}

export function checkPeer(peer, target, signal) {
  const connectionId = crypto.randomUUID();
  const socket = peer.socket;
  const packet = { dst: target, payload: { connectionId } };
  return new Promise(resolve => {
    const timer = setTimeout(() => cancel('network'), 4500);
    function finish(status) {
      clearTimeout(timer);
      socket.off('message', receive);
      signal.removeEventListener('abort', cancel);
      resolve({ status, connectionId });
    }
    function cancel(reason) {
      finish(reason === 'network' ? 'network' : 'cancelled');
      if (peer.open) socket.send({ ...packet, type: 'CANCEL' });
    }
    function receive(data) {
      if (data.type === 'RESULT' && data.request === connectionId) finish(data.status);
    }
    socket.on('message', receive);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) return cancel();
    try { socket.send({ ...packet, type: 'CHECK' }); }
    catch { finish('network'); }
  });
}
