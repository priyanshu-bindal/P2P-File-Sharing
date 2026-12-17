export const PEER_PREFIX = 'sixdrop-v2-';

export const messages = {
  invalid: 'No device found. Check the code.',
  own: 'You cannot connect to your own device.',
  unavailable: 'No device found. Check the code and keep both tabs open.',
  occupied: 'This device is already paired or pairing.',
  network: 'Connection unavailable. Try again.',
};

export function pairingCode(value) {
  return String(value ?? '').normalize('NFKC').replace(/\s/g, '');
}

// PeerJS 1.5 exposes the destination in the peer-unavailable message.
export function unavailableTarget(error) {
  if (error.type !== 'peer-unavailable') return null;
  const id = error.message?.split(' ').at(-1);
  if (!id?.startsWith(PEER_PREFIX)) return null;
  const code = id.slice(PEER_PREFIX.length);
  return /^\d{6}$/.test(code) ? code : null;
}
