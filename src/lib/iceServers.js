// Without a private relay, retain PeerJS's own ICE configuration.
export async function configureRelay(signal, onConfig, onError) {
  if (import.meta.env.VITE_TURN_ENABLED !== 'true') return;
  let timer;
  let refreshAt = 0;
  let loading = false;

  async function refresh() {
    if (signal.aborted || loading) return;
    loading = true;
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
      if (!iceServers?.length || !Number.isFinite(ttl) || ttl <= 0) throw new Error('Invalid relay configuration');
      if (!signal.aborted) {
        onConfig({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...iceServers] });
        delay = ttl * 800; // Renew at 80% of the credential lifetime.
      }
    } catch (err) {
      if (!signal.aborted) onError(`Could not refresh TURN credentials (${err.message}). Restricted networks may fail to pair.`);
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      loading = false;
      if (!signal.aborted) {
        refreshAt = Date.now() + delay;
        timer = setTimeout(refresh, delay);
      }
    }
  }

  const resume = () => {
    if (!document.hidden && Date.now() >= refreshAt) refresh();
  };
  document.addEventListener('visibilitychange', resume);
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', resume);
  }, { once: true });
  await refresh();
}
