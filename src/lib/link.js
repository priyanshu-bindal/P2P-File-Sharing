export function backoff(n) {
  return Math.min(15000, 900 * 2 ** n) * (0.8 + Math.random() * 0.4);
}

export function diagnose(reason) {
  // Only fixed event categories. Never include SDP, addresses, IDs or payloads.
  console.debug('[SixDrop]', reason);
}

export function monitor(conn, { change, replace, send, initiator, config, refresh, initialFailure }) {
  const pc = conn.peerConnection;
  const events = new AbortController();
  const { signal } = events;
  let timer, probe, grace, restored, pending, previousBytes, handshake;
  let stopped = false;
  let restarting = false;
  let missed = 0;
  let state;
  let stableSince = 0;
  function report(next, reason) {
    if (state === next) return;
    state = next;
    conn.paused = ['Unstable', 'Reconnecting', 'Disconnected'].includes(next);
    if (conn.paused) stableSince = 0;
    else stableSince ||= Date.now();
    change(next, reason);
  }
  function stop() {
    stopped = true;
    events.abort();
    for (const id of [timer, probe, grace, restored, handshake]) clearTimeout(id);
  }
  function fail(reason) {
    if (stopped || timer || conn.exhausted) return;
    if (!conn.verified && !conn.remoteSession) {
      stop();
      initialFailure?.();
      return;
    }
    clearTimeout(handshake);
    clearTimeout(grace);
    clearTimeout(probe);
    grace = null;
    diagnose(reason);
    report('Reconnecting', reason);
    if (!navigator.onLine) return;
    if (conn.attempt >= 5) {
      report('Disconnected', reason);
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      if (navigator.onLine && !stopped) replace();
    }, backoff(conn.attempt) + (initiator ? 0 : 1800));
  }
  function healthy() {
    if (stopped || !navigator.onLine || !conn.open || conn.exhausted) return;
    clearTimeout(timer);
    clearTimeout(grace);
    timer = grace = null;
    restarting = false;
    if (state === 'Unstable' || state === 'Reconnecting' || conn.attempt) {
      report('Recovered');
      clearTimeout(restored);
      restored = setTimeout(() => {
        if (!conn.paused) report('Connected');
      }, 2500);
    } else if (!state) report('Connected');
    schedule();
  }
  function schedule() {
    clearTimeout(probe);
    probe = setTimeout(check, document.hidden ? 45000 : pending ? 6000 : conn.slow ? 8000 : 18000);
  }
  function check() {
    if (stopped || !navigator.onLine || timer || !conn.open) return;
    const dc = conn.dataChannel;
    if (dc?.readyState !== 'open') return fail('channel');
    if (pending && ++missed >= 2 && !document.hidden) {
      if (dc.bufferedAmount > 65536 && missed < 5) {
        conn.slow = true;
        diagnose('congestion');
        return schedule();
      }
      return unstable();
    }
    pending = Date.now();
    if (!send(conn, { type: 'ping', at: pending })) return fail('channel');
    pc?.getStats().then(stats => {
      if (stopped) return;
      stats.forEach(row => {
        if (row.type !== 'candidate-pair' || !row.nominated || row.state !== 'succeeded') return;
        conn.slow = row.currentRoundTripTime > 0.4 || conn.latency > 700 || dc.bufferedAmount > 262144;
        if (dc.bufferedAmount > 262144 && previousBytes === row.bytesSent) diagnose('congestion');
        previousBytes = row.bytesSent;
      });
    }).catch(() => {});
    schedule();
  }

  // Use the existing ordered channel for renegotiation while still viable.
  // A failed/closed PeerJS transport requires a fresh signaled offer instead.
  async function negotiate(description) {
    if (stopped || !pc || !conn.open) return;
    try {
      if (config()) pc.setConfiguration({ ...pc.getConfiguration(), ...config() });
      if (description) await pc.setRemoteDescription(description);
      if (stopped) return;
      // Some browsers stay in "connected" throughout an ICE restart.
      // Confirm the data path instead of waiting for another state event.
      if (description?.type === 'answer') return check();
      if (!description) pc.restartIce();
      const local = description ? await pc.createAnswer() : await pc.createOffer({ iceRestart: true });
      if (stopped) return;
      await pc.setLocalDescription(local);
      // PeerJS stops trickling candidates after its initial ICE completion.
      if (pc.iceGatheringState !== 'complete') await new Promise(resolve => {
        const finish = () => {
          clearTimeout(limit);
          pc.removeEventListener('icegatheringstatechange', gathered);
          signal.removeEventListener('abort', finish);
          resolve();
        };
        const gathered = () => { if (pc.iceGatheringState === 'complete') finish(); };
        const limit = setTimeout(finish, 1800);
        pc.addEventListener('icegatheringstatechange', gathered);
        signal.addEventListener('abort', finish, { once: true });
      });
      if (!stopped) {
        send(conn, { type: 'ice-sdp', description: pc.localDescription.toJSON() });
        if (description && conn.paused) check();
      }
    } catch { fail('negotiation'); }
  }
  function unstable() {
    if (stopped || timer || grace || conn.exhausted || !navigator.onLine) return;
    report('Unstable');
    grace = setTimeout(() => {
      if (initiator && conn.open && !restarting) {
        restarting = true;
        report('Reconnecting', 'ice');
        negotiate();
      } else if (conn.open) check();
      grace = setTimeout(() => fail('ice'), 6500);
    }, 3500);
  }
  function wake() {
    if (stopped || document.hidden || !navigator.onLine || conn.exhausted) return;
    missed = 0;
    pending = null;
    if (conn.open && !conn.verified) opened();
    else if (conn.open) check();
    else if (state && conn.paused) fail('peer');
  }
  window.addEventListener('offline', () => {
    if (conn.exhausted) return;
    if (!conn.verified && !conn.remoteSession) return fail('offline');
    clearTimeout(handshake);
    clearTimeout(timer);
    clearTimeout(grace);
    clearTimeout(probe);
    timer = grace = null;
    report('Unstable', 'offline');
  }, { signal });
  window.addEventListener('online', wake, { signal });
  window.addEventListener('pageshow', wake, { signal });
  document.addEventListener('visibilitychange', wake, { signal });
  navigator.connection?.addEventListener('change', wake, { signal });
  pc?.addEventListener('icecandidateerror', event => {
    if ([401, 438].includes(event.errorCode)) {
      diagnose('relay-auth');
      refresh?.('auth');
    }
  }, { signal });
  conn.on('iceStateChanged', value => {
    if (value === 'disconnected' && conn.verified) unstable();
    if (['completed', 'connected'].includes(value) && conn.verified) healthy();
  });
  conn.on('close', () => fail('peer'));
  conn.on('error', () => fail(pc?.iceConnectionState === 'failed' ? 'ice' : 'channel'));
  function opened() {
    if (stopped || conn.exhausted) return;
    clearTimeout(grace);
    clearTimeout(handshake);
    grace = null;
    handshake = setTimeout(() => fail('handshake'), 8000);
    send(conn, { type: 'hello', session: conn.localSession });
  }
  conn.on('open', opened);
  if (conn.open) opened();
  else grace = setTimeout(() => fail('timeout'), 15000);
  return {
    stop, fail,
    verified() {
      clearTimeout(handshake);
      conn.verified = true;
      healthy();
      if (!conn.paused) check();
    },
    receive(data) {
      if (data.type === 'ice-sdp') {
        if ((initiator && restarting && data.description?.type === 'answer') ||
            (!initiator && data.description?.type === 'offer')) negotiate(data.description);
      } else if (data.type === 'ping') send(conn, { type: 'pong', at: data.at });
      else if (data.type === 'pong' && pending && data.at === pending) {
        conn.latency = Date.now() - pending;
        pending = null;
        missed = 0;
        if (stableSince && Date.now() - stableSince >= 30000) conn.attempt = 0;
        if (conn.paused && !timer) healthy();
        else schedule();
      } else return false;
      return true;
    },
  };
}
