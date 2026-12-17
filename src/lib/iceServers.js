import { backoff } from './link.js';

export function validateRelay({ iceServers, ttl }, now = Date.now()) {
  if (!Array.isArray(iceServers) || !iceServers.length || !Number.isFinite(ttl)) return 0;
  let remaining = ttl * 1000;
  for (const server of iceServers) {
    const urls = [server.urls].flat();
    const expiry = Number(server.username?.split(':')[0]) * 1000;
    if (!urls.length || !urls.every(url => /^turns?:[^\s]+$/i.test(url)) ||
        typeof server.credential !== 'string' || !server.credential.trim() || !Number.isFinite(expiry)) return 0;
    remaining = Math.min(remaining, expiry - now);
  }
  return remaining > 30000 ? remaining : 0;
}

// Without a private relay, retain PeerJS's own ICE configuration.
export async function configureRelay(signal, onConfig, onError, enabled = import.meta.env?.VITE_TURN_ENABLED === 'true') {
  if (!enabled) return;
  let timer;
  let refreshAt = 0;
  let loading = false;
  let failures = 0;
  let lastRequest = -Infinity;

  async function refresh() {
    if (signal.aborted || loading || !navigator.onLine) return;
    loading = true;
    lastRequest = Date.now();
    clearTimeout(timer);
    const request = new AbortController();
    const abort = () => request.abort();
    signal.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 5000);
    let delay = 30_000;
    try {
      const response = await fetch('/api/ice-servers', {
        method: 'POST', cache: 'no-store', signal: request.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { iceServers, ttl } = await response.json();
      const remaining = validateRelay({ iceServers, ttl });
      if (!remaining) throw new Error('Invalid relay configuration');
      if (!signal.aborted) {
        onConfig({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...iceServers] });
        failures = 0;
        delay = remaining * 0.8;
      }
    } catch {
      delay = backoff(failures++);
      if (!signal.aborted) onError('relay');
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      loading = false;
      if (!signal.aborted) {
        refreshAt = Date.now() + delay;
        if (failures < 5) timer = setTimeout(refresh, delay);
      }
    }
  }

  const resume = (reason) => {
    const rejected = reason === 'auth' && Date.now() - lastRequest >= 60000;
    if (!document.hidden && (rejected || Date.now() >= refreshAt)) return refresh();
  };
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('online', resume, { signal });
  window.addEventListener('pageshow', resume, { signal });
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', resume);
  }, { once: true });
  await refresh();
  return resume;
}
