import { startSignaling, connectionView, starting } from '../lib/signaling';
import { PEER_PREFIX, unavailableTarget, messages as pairingMessages, pairingCode } from '../lib/pairing';
import { monitor, diagnose } from '../lib/link';
import { streamFile, recipient, checksum } from '../lib/stream';
import { useState, useEffect, useRef, useCallback } from 'react';
import PeerModule from 'peerjs';
import { configureRelay } from '../lib/iceServers';
import { generateShortCode, isShareCode } from '../utils/formatters';

// Handle both default and named export interop across bundlers
const Peer = PeerModule.Peer || PeerModule.default || PeerModule;


const IMAGE_EXTENSION_RE = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i;

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function createSliceWorker() {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  let url = null;
  try {
    const code = `
      self.onmessage = async function(e) {
        const { id, slice } = e.data;
        try {
          let buf;
          if (typeof FileReaderSync !== 'undefined') {
            buf = new FileReaderSync().readAsArrayBuffer(slice);
          } else {
            buf = await slice.arrayBuffer();
          }
          self.postMessage({ id, buf }, [buf]);
        } catch (err) {
          self.postMessage({ id, error: err && err.message ? err.message : 'Read error' });
        }
      };
    `;
    url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    return worker;
  } catch {
    if (url) URL.revokeObjectURL(url);
    return null;
  }
}

/** Check whether a File is an image suitable for thumbnail preview. */
function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return Boolean(file.name && IMAGE_EXTENSION_RE.test(file.name));
}

// PeerJS can close a channel synchronously when its underlying send fails.
function sendPacket(conn, packet) {
  if (!conn.open) return false;
  try {
    conn.send(packet);
    return conn.open;
  } catch {
    return false;
  }
}

/** Revoke any object URLs associated with a transfer entry. */
function revokeTransferUrls(transfer) {
  if (!transfer) return;
  if (transfer.downloadUrl) {
    URL.revokeObjectURL(transfer.downloadUrl);
  }
  if (transfer.previewUrl) {
    URL.revokeObjectURL(transfer.previewUrl);
  }
}

export function usePeer() {
  const [myCode, setMyCode] = useState(() => generateShortCode());
  const [connectedPeers, setConnectedPeers] = useState([]); // array of active peer codes: ['482910', '915042']
  const [error, setError] = useState(null);
  const [transfers, setTransfers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [unreadTextCount, setUnreadTextCount] = useState(0);
  const [unreadTransferCount, setUnreadTransferCount] = useState(0);


  // Mutable refs to prevent stale closures and unnecessary re-renders
  const peerRef = useRef(null);
  const connectionsRef = useRef(new Map()); // Map<remoteCode, conn>
  const cancelledOffers = useRef(new Map());
  const [health, setHealth] = useState({});
  const [service, setService] = useState(starting);
  const collisions = useRef(0);
  const ensureRelay = useRef(null);
  const retrySignal = useRef(null);
  const refreshRelay = useRef(null);
  const completed = useRef(new Map());
  const publish = useCallback((code, state, reason) => {
    setHealth(prev => {
      const next = { ...prev };
      if (state) next[code] = { state, reason };
      else delete next[code];
      return next;
    });
  }, []);
  const [pendingCodes, setPendingCodes] = useState([]);
  const request = useRef(null);
  const [checking, setChecking] = useState('');
  const [pairError, setPairError] = useState('');

  const myCodeRef = useRef(myCode);
  const cancelledTransfersRef = useRef(new Set());
  const receivingBuffersRef = useRef(new Map());
  const pendingDeliveryAcksRef = useRef(new Map());
  const unreadTransferIdsRef = useRef(new Set());
  const seenTextIds = useRef(new Set());
  const autoConnectAttemptedRef = useRef(false);
  const transfersRef = useRef(transfers);

  // Sequential Send Queue & Batched Progress/Worker Refs
  const sendQueueRef = useRef([]);
  const isProcessingQueueRef = useRef(false);
  const pendingProgressRef = useRef(new Map());
  const progressFlushHandleRef = useRef(null);
  const progressFlushIsTimerRef = useRef(false);
  const sliceWorkerRef = useRef(null);
  const workerReqIdRef = useRef(0);
  const workerCallbacksRef = useRef(new Map());

  // Keep refs synced via effect instead of during render
  useEffect(() => {
    myCodeRef.current = myCode;
  }, [myCode]);

  useEffect(() => {
    transfersRef.current = transfers;
  }, [transfers]);

  // A peer can receive the same text along multiple paths in a group.
  const rememberText = useCallback((id) => {
    const seen = seenTextIds.current;
    if (seen.has(id)) return false;
    seen.add(id);
    if (seen.size > 4096) seen.delete(seen.values().next().value);
    return true;
  }, []);

  // Extract clean 6-digit code from full PeerJS ID
  const extractCode = useCallback((peerId) => {
    if (!peerId) return '';
    return peerId.startsWith(PEER_PREFIX) ? peerId.slice(PEER_PREFIX.length) : peerId;
  }, []);

  // Sync connected peers state from active connections map (preserving stable refs)
  const syncConnectedPeers = useCallback(() => {
    const openCodes = [];
    const pending = [];
    connectionsRef.current.forEach((conn, code) => {
      if (conn && conn.open && !conn.paused) {
        openCodes.push(code);
      } else if (!conn.remoteSession && !conn.exhausted) {
        pending.push(code);
      }
    });
    setConnectedPeers((prev) => (arraysEqual(prev, openCodes) ? prev : openCodes));
    setPendingCodes((prev) => (arraysEqual(prev, pending) ? prev : pending));
  }, []);

  // Flush batched transfer progress patches once per frame
  const flushProgressUpdates = useCallback(() => {
    progressFlushHandleRef.current = null;
    progressFlushIsTimerRef.current = false;
    const patches = pendingProgressRef.current;
    if (patches.size === 0) return;

    const snapshot = new Map(patches);
    patches.clear();

    setTransfers((prev) => {
      let changed = false;
      const next = prev.map((t) => {
        const patch = snapshot.get(t.id);
        if (!patch) return t;
        changed = true;
        return { ...t, ...patch };
      });
      return changed ? next : prev;
    });
  }, []);

  const scheduleProgressUpdate = useCallback(
    (id, patch) => {
      pendingProgressRef.current.set(id, patch);
      if (progressFlushHandleRef.current !== null) return;

      if (typeof document !== 'undefined' && !document.hidden && typeof requestAnimationFrame === 'function') {
        progressFlushIsTimerRef.current = false;
        progressFlushHandleRef.current = requestAnimationFrame(flushProgressUpdates);
      } else {
        progressFlushIsTimerRef.current = true;
        progressFlushHandleRef.current = setTimeout(flushProgressUpdates, 16);
      }
    },
    [flushProgressUpdates]
  );

  // Update a transfer by id (clearing any stale batched progress for that transfer)
  const updateTransfer = useCallback((id, patch) => {
    pendingProgressRef.current.delete(id);
    setTransfers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch) } : t))
    );
  }, []);

  // Read a file slice off the main thread when Worker is available, with main-thread fallback
  const readFileBatch = useCallback((slice) => {
    if (!sliceWorkerRef.current) {
      const w = createSliceWorker();
      if (w) {
        w.onmessage = (e) => {
          const { id, buf, error: errMsg } = e.data || {};
          const cb = workerCallbacksRef.current.get(id);
          if (!cb) return;
          workerCallbacksRef.current.delete(id);
          if (errMsg) cb.reject(new Error(errMsg));
          else cb.resolve(buf);
        };
        w.onerror = () => {
          workerCallbacksRef.current.forEach((cb) => cb.reject(new Error('Worker read failed')));
          workerCallbacksRef.current.clear();
          w.terminate();
          if (sliceWorkerRef.current === w) sliceWorkerRef.current = null;
        };
        sliceWorkerRef.current = w;
      }
    }

    const worker = sliceWorkerRef.current;
    if (!worker) {
      return slice.arrayBuffer();
    }

    return new Promise((resolve, reject) => {
      const id = ++workerReqIdRef.current;
      workerCallbacksRef.current.set(id, { resolve, reject });
      try {
        worker.postMessage({ id, slice });
      } catch {
        workerCallbacksRef.current.delete(id);
        slice.arrayBuffer().then(resolve, reject);
      }
    });
  }, []);

  const removeConnection = useCallback((conn, message) => {
    const code = extractCode(conn.peer);
    if (connectionsRef.current.get(code) !== conn) return;
    connectionsRef.current.delete(code);
    clearTimeout(conn.pairDeadline);
    if (!conn.open && conn.outbound && !conn.remoteSession && !conn.expired) {
      // Cloud EXPIRE identifies a peer, not an individual offer.
      const now = Date.now();
      const recent = cancelledOffers.current;
      for (const [key, until] of recent) if (until <= now) recent.delete(key);
      recent.set(code, now + 8000);
    }
    for (const links of pendingDeliveryAcksRef.current.values()) links.get(code)?.wake();
    conn.watch?.stop();
    publish(code);
    conn.close();
    for (const [id, record] of receivingBuffersRef.current) {
      if (record.meta.senderCode === code) {
        receivingBuffersRef.current.delete(id);
        updateTransfer(id, { status: 'failed', speed: 0, error: 'Sender disconnected' });
      }
    }
    syncConnectedPeers();
    if (message) setError(message);
  }, [extractCode, publish, syncConnectedPeers, updateTransfer]);

  const setupConnection = useCallback(
    function attach(conn, outbound = false, attempt = 0) {
      const remoteCode = extractCode(conn.peer);
      const existing = connectionsRef.current.get(remoteCode);
      if (existing === conn) return;
      if (conn.peer !== PEER_PREFIX + remoteCode || !isShareCode(remoteCode) || remoteCode === myCodeRef.current ||
          (!existing && conn.metadata?.resume) ||
          (existing && !existing.replacing && (existing.open || existing.connectionId < conn.connectionId))) {
        conn.close();
        return;
      }
      if (!outbound) ensureRelay.current?.();
      conn.attempt = attempt || (existing?.remoteSession ? Math.min(5, existing.attempt + 1) : 0);
      conn.outbound = outbound;
      conn.localSession = existing?.localSession || crypto.randomUUID();
      conn.remoteSession = existing?.remoteSession;
      conn.paused = true;
      connectionsRef.current.set(remoteCode, conn);
      clearTimeout(existing?.pairDeadline);
      existing?.watch?.stop();
      existing?.close();
      syncConnectedPeers();
      const active = () => connectionsRef.current.get(remoteCode) === conn;
      function failInitial() {
        if (!active() || conn.verified) return;
        if (outbound) setPairError(pairingMessages.network);
        removeConnection(conn);
      }
      if (!conn.remoteSession) conn.pairDeadline = setTimeout(failInitial, 16000);
      const replace = () => {
        if (!active() || !conn.remoteSession || !conn.paused || conn.exhausted) return;
        const peer = peerRef.current;
        if (!peer?.open) {
          conn.awaitingSignal = true;
          return;
        }
        conn.awaitingSignal = false;
        refreshRelay.current?.();
        conn.attempt++;
        try {
          const options = peer.options.config;
          const relay = options?.iceServers?.some(server => /turns?:/.test(String(server.urls)));
          // PeerJS constructs the RTCPeerConnection synchronously.
          if (relay && conn.attempt === 2) peer.options.config = { ...options, iceTransportPolicy: 'relay' };
          let next;
          try {
            next = peer.connect(conn.peer, { reliable: true, metadata: { resume: !!conn.remoteSession } });
          } finally { peer.options.config = options; }
          if (next) return attach(next, true, conn.attempt);
        } catch { diagnose('offer'); }
        conn.watch.fail('signaling');
      };
      conn.resumeSignaling = () => {
        if (conn.awaitingSignal && active()) replace();
      };
      conn.retry = () => {
        conn.attempt = 0;
        conn.exhausted = false;
        publish(remoteCode, 'Reconnecting');
        replace();
      };
      conn.watch = monitor(conn, {
        initiator: outbound, replace, send: sendPacket,
        refresh: reason => refreshRelay.current?.(reason),
        initialFailure: failInitial,
        config: () => peerRef.current?.options.config,
        change(state, reason) {
          if (!active()) return;
          if (state !== 'Connected' || !conn.announced) {
            for (const links of pendingDeliveryAcksRef.current.values()) links.get(remoteCode)?.wake();
          }
          conn.announced = true;
          conn.replacing = state === 'Reconnecting' || state === 'Disconnected';
          conn.exhausted = state === 'Disconnected';
          if (conn.exhausted) conn.close();
          publish(remoteCode, state, reason);
          syncConnectedPeers();
        },
      });
      let chain = Promise.resolve();
      conn.on('data', data => {
        if (!active() || !data || typeof data !== 'object') return;
        if (data.type === 'hello') {
          if (conn.verified) return;
          if (typeof data.session !== 'string' || (conn.remoteSession && conn.remoteSession !== data.session)) {
            removeConnection(conn, 'Device session changed. Pair again.');
            return;
          }
          conn.remoteSession = data.session;
          clearTimeout(conn.pairDeadline);
          setPairError('');
          conn.watch.verified();
          return;
        }
        if (data.type === 'leave') return removeConnection(conn);
        if (conn.watch.receive(data) || !conn.verified) return;
        if (['checkpoint', 'file-received-ack', 'file-receive-failed'].includes(data.type)) {
          pendingDeliveryAcksRef.current.get(data.fileId)?.get(remoteCode)?.wake(data);
          return;
        }
        chain = chain.then(() => handle(data)).catch(() => {
          diagnose('receive');
          sendPacket(conn, { type: 'file-receive-failed', fileId: data.fileId });
        });
      });
      async function handle(data) {
        if (!active()) return;
        const checkpoint = offset => sendPacket(conn, { type: 'checkpoint', fileId: data.fileId, offset });
        switch (data.type) {
          case 'file-meta': {
            const { fileId, name, size, mimeType } = data;
            const originCode = remoteCode;
            if (data.version !== 2 || !Number.isSafeInteger(size) || size < 0 || typeof fileId !== 'string') return;
            if (completed.current.get(fileId) === conn.remoteSession) {
              sendPacket(conn, { type: 'file-received-ack', fileId });
              return;
            }
            if (cancelledTransfersRef.current.has(fileId)) {
              sendPacket(conn, { type: 'file-cancel', fileId });
              return;
            }
            const old = receivingBuffersRef.current.get(fileId);
            if (old) {
              if (old.meta.senderCode !== remoteCode || old.meta.size !== size || old.meta.name !== name) return;
              old.connection = conn;
              old.parts = [];
              old.pending = 0;
              checkpoint(old.bytesReceived);
              return;
            }
            checkpoint(0);
            receivingBuffersRef.current.set(fileId, {
              meta: { fileId, name, size, mimeType, senderCode: originCode },
              connection: conn, chunks: [], parts: [], pending: 0,
              bytesReceived: 0,
              lastTime: performance.now(),
              lastBytes: 0,
              speed: 0,
            });

            unreadTransferIdsRef.current.add(fileId);
            setUnreadTransferCount(unreadTransferIdsRef.current.size);

            setTransfers((prev) => [
              {
                id: fileId,
                name,
                size,
                mimeType,
                senderCode: originCode,
                direction: 'receive',
                status: 'receiving',
                progress: 0,
                bytesTransferred: 0,
                totalBytes: size,
                speed: 0,
                downloadUrl: null,
                createdAt: Date.now(),
              },
              ...prev,
            ]);
            break;
          }

          case 'file-chunk': {
            const record = receivingBuffersRef.current.get(data.fileId);
            if (record?.connection !== conn || data.offset !== record.bytesReceived + record.pending ||
                !(data.data instanceof ArrayBuffer) || !data.data.byteLength ||
                record.pending + data.data.byteLength > 524288) return;
            record.parts.push(data.data);
            record.pending += data.data.byteLength;
            break;
          }
          case 'verify': {
            const { fileId } = data;
            const record = receivingBuffersRef.current.get(fileId);
            if (record?.connection !== conn || record.bytesReceived !== data.offset) return;
            const block = new Blob(record.parts);
            const digest = await checksum(await block.arrayBuffer());
            if (!active() || receivingBuffersRef.current.get(fileId) !== record) return;
            if (!block.size || record.bytesReceived + block.size > record.meta.size || digest !== data.digest) {
              receivingBuffersRef.current.delete(fileId);
              cancelledTransfersRef.current.add(fileId);
              updateTransfer(fileId, { status: 'failed', speed: 0, error: 'File verification failed' });
              sendPacket(conn, { type: 'file-receive-failed', fileId });
              return;
            }
            record.chunks.push(block);
            record.parts = [];
            record.pending = 0;
            record.bytesReceived += block.size;
            checkpoint(record.bytesReceived);

            // Compute receiving speed with exponential smoothing
            const now = performance.now();
            const elapsed = (now - record.lastTime) / 1000;
            if (elapsed < 0.15) break;
            const bytesDelta = record.bytesReceived - record.lastBytes;
            const currentSpeed = elapsed > 0 ? bytesDelta / elapsed : 0;
            record.speed = record.speed === 0 ? currentSpeed : record.speed * 0.7 + currentSpeed * 0.3;
            record.lastTime = now;
            record.lastBytes = record.bytesReceived;

            const progress =
              record.meta.size > 0
                ? Math.min(100, Math.round((record.bytesReceived / record.meta.size) * 100))
                : 100;

            scheduleProgressUpdate(fileId, {
              bytesTransferred: record.bytesReceived,
              progress,
              speed: Math.round(record.speed),
            });
            break;
          }

          case 'file-complete': {
            const { fileId } = data;
            const record = receivingBuffersRef.current.get(fileId);
            if (record?.connection !== conn) return;
            try {
              if (record.bytesReceived !== record.meta.size || record.pending) {
                throw new Error('Incomplete file');
              }
              // Reconstruct blob from ordered chunks
              const blob = new Blob(record.meta.size === 0 ? [] : record.chunks, {
                type: record.meta.mimeType || 'application/octet-stream',
              });
              const downloadUrl = URL.createObjectURL(blob);

              updateTransfer(fileId, {
                status: 'completed',
                progress: 100,
                bytesTransferred: record.meta.size,
                speed: 0,
                downloadUrl,
                blob,
                completedAt: Date.now(),
              });
              completed.current.set(fileId, conn.remoteSession);
              if (completed.current.size > 4096) completed.current.delete(completed.current.keys().next().value);
              // Confirm receipt back to sender so sender only marks delivered after confirmation
              sendPacket(conn, { type: 'file-received-ack', fileId });
            } catch {
              diagnose('assembly');
              updateTransfer(fileId, {
                status: 'failed',
                error: 'Failed to reconstruct received file',
                speed: 0,
              });
              sendPacket(conn, {
                type: 'file-receive-failed',
                fileId,
                error: 'Failed to reconstruct received file',
              });
            } finally {
              receivingBuffersRef.current.delete(fileId);
            }
            break;
          }

          case 'file-cancel': {
            const { fileId } = data;
            const links = pendingDeliveryAcksRef.current.get(fileId);
            if (!links?.has(remoteCode) && receivingBuffersRef.current.get(fileId)?.connection !== conn) return;
            links?.forEach(link => link.cancel());
            receivingBuffersRef.current.delete(fileId);
            cancelledTransfersRef.current.add(fileId);
            updateTransfer(fileId, {
              status: 'cancelled',
              speed: 0,
              error: `Transfer was cancelled by peer ${remoteCode}`,
            });
            break;
          }

          case 'text-message': {
            const { id = crypto.randomUUID?.() || Math.random().toString(36), text, timestamp, senderCode } = data;
            if (!text || !rememberText(id)) break;
            const originCode = senderCode || remoteCode;

            setMessages((prev) => {
              if (prev.some((m) => m.id === id)) return prev;
              return [
                {
                  id,
                  text,
                  sender: 'peer',
                  senderCode: originCode,
                  timestamp: timestamp || Date.now(),
                },
                ...prev,
              ];
            });
            setUnreadTextCount((c) => c + 1);

            // Relay message to other connected peers (excluding origin) for group room mesh
            connectionsRef.current.forEach((otherConn, otherCode) => {
              if (otherCode !== remoteCode && otherCode !== originCode && otherConn?.open && !otherConn.paused) {
                try {
                  otherConn.send({
                    type: 'text-message',
                    id,
                    text,
                    timestamp,
                    senderCode: originCode,
                  });
                } catch (_) {
                  // ignore relay error
                }
              }
            });
            break;
          }

          default:
            break;
        }
      }
    },
    [extractCode, rememberText, removeConnection, scheduleProgressUpdate, syncConnectedPeers, updateTransfer, publish]
  );

  const stopChecking = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setChecking('');
  }, []);

  const connectToPeer = useCallback(async code => {
    const target = pairingCode(code);
    if (request.current) return;
    setPairError('');
    if (!isShareCode(target)) return setPairError(pairingMessages.invalid);
    if (target === myCodeRef.current) return setPairError(pairingMessages.own);
    const existing = connectionsRef.current.get(target);
    if (existing) {
      if (existing.exhausted) existing.retry();
      else setPairError(pairingMessages.occupied);
      return;
    }
    const peer = peerRef.current;
    if (!peer?.open || !navigator.onLine) return setPairError(pairingMessages.network);
    const controller = new AbortController();
    request.current = controller;
    setChecking(target);
    try {
      await ensureRelay.current?.();
      if (request.current !== controller || peer !== peerRef.current) return;
      if (connectionsRef.current.has(target)) return;
      if (!peer.open || !navigator.onLine) return setPairError(pairingMessages.network);
      const conn = peer.connect(PEER_PREFIX + target, { reliable: true });
      if (!conn) throw Error();
      setupConnection(conn, true);
    } catch {
      if (request.current === controller) setPairError(pairingMessages.network);
    } finally {
      if (request.current === controller) stopChecking();
    }
  }, [setupConnection, stopChecking]);

  const disconnectPeer = useCallback((code) => {
    if (request.current) stopChecking();
    const conn = connectionsRef.current.get(code);
    if (conn) {
      sendPacket(conn, { type: 'leave' });
      removeConnection(conn);
    }
  }, [removeConnection, stopChecking]);

  const disconnect = useCallback(() => {
    stopChecking();
    setPairError('');
    connectionsRef.current.forEach((_, code) => disconnectPeer(code));
    for (const { id } of sendQueueRef.current.splice(0)) {
      updateTransfer(id, { status: 'cancelled', speed: 0, error: 'Disconnected before sending' });
    }

  }, [disconnectPeer, stopChecking, updateTransfer]);

  // Cancel a transfer
  const cancelTransfer = useCallback((transferId) => {
    cancelledTransfersRef.current.add(transferId);

    // Remove from pending queue if not yet sending
    sendQueueRef.current = sendQueueRef.current.filter((item) => item.id !== transferId);

    // Broadcast cancel to all active connections
    connectionsRef.current.forEach((conn) => {
      if (conn && conn.open && !conn.paused) {
        try {
          conn.send({
            type: 'file-cancel',
            fileId: transferId,
          });
        } catch (_sendErr) {
          // ignore
        }
      }
    });

    receivingBuffersRef.current.delete(transferId);
    pendingDeliveryAcksRef.current.get(transferId)?.forEach(link => link.cancel());

    updateTransfer(transferId, {
      status: 'cancelled',
      speed: 0,
      error: 'Cancelled by you',
    });
  }, [updateTransfer]);

  // Process sequential send queue across ALL connected peers
  const processSendQueue = useCallback(async () => {
    if (isProcessingQueueRef.current) return;
    isProcessingQueueRef.current = true;

    while (sendQueueRef.current.length > 0) {
      const item = sendQueueRef.current.shift();
      if (!item) continue;

      const { id: fileId, size } = item;

      // Skip if cancelled while waiting in queue
      if (cancelledTransfersRef.current.has(fileId)) {
        continue;
      }

      const links = new Map(item.recipientCodes.map(code =>
        [code, recipient(() => {
          const current = connectionsRef.current.get(code);
          return current?.remoteSession === item.sessions.get(code) ? current : null;
        })]));
      pendingDeliveryAcksRef.current.set(fileId, links);
      updateTransfer(fileId, { status: 'sending' });
      const offsets = new Map(item.recipientCodes.map(code => [code, 0]));
      let last = performance.now(), bytes = 0;
      try {
        await Promise.all(Array.from(links, ([code, link]) =>
          streamFile(item, link, readFileBatch, sendPacket, offset => {
            offsets.set(code, offset);
            const now = performance.now();
            if (now - last < 150) return;
            const sent = Math.min(...offsets.values());
            scheduleProgressUpdate(fileId, {
              bytesTransferred: sent, progress: Math.floor(100 * sent / size),
              speed: Math.round(1000 * (sent - bytes) / (now - last)),
            });
            last = now;
            bytes = sent;
          })));
        if (!cancelledTransfersRef.current.has(fileId)) updateTransfer(fileId, {
          status: 'completed', speed: 0, progress: 100, bytesTransferred: size, completedAt: Date.now(),
        });
      } catch {
        links.forEach(link => {
          link.cancel();
          const conn = link.current();
          if (conn?.open) sendPacket(conn, { type: 'file-cancel', fileId });
        });
        updateTransfer(fileId, { status: 'failed', speed: 0, error: 'Delivery could not be verified' });
      } finally {
        pendingDeliveryAcksRef.current.delete(fileId);
      }
    }
    isProcessingQueueRef.current = false;
  }, [readFileBatch, scheduleProgressUpdate, updateTransfer]);

  // Send multiple files to ALL currently connected peers
  const sendFiles = useCallback(
    (files) => {
      const activeConns = Array.from(connectionsRef.current.values()).filter((c) => c && c.open && !c.paused);
      if (activeConns.length === 0) {
        setError('Connect to a device first.');
        return;
      }

      const fileList = Array.from(files);
      if (fileList.length === 0) return;

      const recipientCodes = activeConns.map((c) => extractCode(c.peer));

      const newTransfers = fileList.map((file) => {
        const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        let previewUrl = null;
        if (isImageFile(file)) {
          try {
            previewUrl = URL.createObjectURL(file);
          } catch (_urlErr) {
            previewUrl = null;
          }
        }
        return {
          id: fileId,
          name: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          direction: 'send',
          status: 'pending',
          progress: 0,
          bytesTransferred: 0,
          totalBytes: file.size,
          speed: 0,
          recipientCount: recipientCodes.length,
          recipientCodes,
          previewUrl,
          createdAt: Date.now(),
          _file: file,
        };
      });

      setTransfers((prev) => [...newTransfers, ...prev]);
      const sessions = new Map(activeConns.map(c => [extractCode(c.peer), c.remoteSession]));
      sendQueueRef.current.push(...newTransfers.map(item => ({ ...item, sessions })));
      processSendQueue();
    },
    [extractCode, processSendQueue]
  );

  useEffect(() => {
    const lifetime = new AbortController();
    let peer, relay, relayConfig;
    const connections = connectionsRef.current;
    const signal = lifetime.signal;

    function abortInitial() {
      if (request.current) {
        stopChecking();
        setPairError(pairingMessages.network);
      }
      connections.forEach(conn => {
        if (conn.remoteSession) return;
        removeConnection(conn);
        setPairError(pairingMessages.network);
      });
    }

    // Load optional private TURN credentials only for a pairing attempt.
    ensureRelay.current = () => {
      relay ??= configureRelay(signal, config => {
        relayConfig = config;
        if (peer) peer.options.config = config;
        for (const conn of connections.values()) {
          const pc = conn.peerConnection;
          if (!pc || pc.signalingState === 'closed') continue;
          try { pc.setConfiguration({ ...pc.getConfiguration(), ...config }); }
          catch { diagnose('relay-config'); }
        }
      }, diagnose).then(refresh => {
        if (!signal.aborted) refreshRelay.current = refresh;
      });
      return relay;
    };

    retrySignal.current = startSignaling({
      code: myCode, signal, update: setService, onLoss: abortInitial,
      create() {
        // Omitting host, path and key uses PeerJS Cloud over TLS.
        return new Peer(PEER_PREFIX + myCode, {
          secure: true, debug: 0,
          ...(relayConfig && { config: relayConfig }),
        });
      },
      onCollision() {
        if (++collisions.current > 3) return false;
        setMyCode(generateShortCode());
        return true;
      },
      onPeer(current) {
        peer = peerRef.current = current;
        current.on('error', error => {
          if (signal.aborted || peer !== current) return;
          const target = unavailableTarget(error);
          const conn = connections.get(target);
          if (!conn?.outbound || conn.open || conn.verified) return;
          if (cancelledOffers.current.get(target) > Date.now()) return;
          if (conn.remoteSession) {
            conn.watch.fail('peer');
          } else {
            conn.expired = true;
            removeConnection(conn);
            setPairError(pairingMessages.unavailable);
          }
        });
        current.on('connection', conn => {
          if (signal.aborted || peer !== current) conn.close();
          else setupConnection(conn);
        });
      },
      onReady() {
        collisions.current = 0;
        connections.forEach(conn => conn.resumeSignaling?.());
        const url = new URL(window.location.href);
        if (!autoConnectAttemptedRef.current && url.searchParams.has('code')) {
          autoConnectAttemptedRef.current = true;
          connectToPeer(url.searchParams.get('code'));
          url.searchParams.delete('code');
          window.history.replaceState(window.history.state, '', url);
        }
      },
    });
    return () => {
      stopChecking();
      retrySignal.current = null;
      refreshRelay.current = null;
      ensureRelay.current = null;
      peerRef.current = null;
      connections.forEach(conn => removeConnection(conn));
      lifetime.abort();
    };
  }, [myCode, connectToPeer, setupConnection, removeConnection, stopChecking]);

  // Clean up Object URLs, pending progress flush, and slice worker when hook unmounts
  useEffect(() => {
    const pendingAcks = pendingDeliveryAcksRef.current;
    const workerCallbacks = workerCallbacksRef.current;
    const pendingProgress = pendingProgressRef.current;
    return () => {
      transfersRef.current.forEach(revokeTransferUrls);
      pendingAcks.forEach(links => links.forEach(link => link.cancel()));
      pendingAcks.clear();
      pendingProgress.clear();
      if (progressFlushHandleRef.current !== null) {
        if (progressFlushIsTimerRef.current) clearTimeout(progressFlushHandleRef.current);
        else cancelAnimationFrame(progressFlushHandleRef.current);
        progressFlushHandleRef.current = null;
      }
      if (sliceWorkerRef.current) {
        sliceWorkerRef.current.terminate();
        sliceWorkerRef.current = null;
      }
      workerCallbacks.clear();
    };
  }, []);

  const shareableUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?code=${myCode}`
      : `?code=${myCode}`;

  const clearError = useCallback(() => setError(null), []);

  const clearCompletedTransfers = useCallback(() => {
    setTransfers((prev) => {
      prev.forEach((t) => {
        if (t.status === 'completed' || t.status === 'cancelled' || t.status === 'failed') {
          revokeTransferUrls(t);
        }
      });
      return prev.filter((t) =>
        t.status === 'sending' ||
        t.status === 'receiving' ||
        t.status === 'pending' ||
        t.status === 'confirming'
      );
    });
  }, []);

  const markTransferRead = useCallback((transferId) => {
    if (!transferId) return;
    if (unreadTransferIdsRef.current.delete(transferId)) {
      setUnreadTransferCount(unreadTransferIdsRef.current.size);
    }
  }, []);

  const resetUnreadTransferCount = useCallback(() => {
    if (unreadTransferIdsRef.current.size > 0) {
      unreadTransferIdsRef.current.clear();
      setUnreadTransferCount(0);
    }
  }, []);

  const removeTransfer = useCallback((transferId) => {
    markTransferRead(transferId);
    pendingDeliveryAcksRef.current.get(transferId)?.forEach(link => link.cancel());
    setTransfers((prev) => {
      const target = prev.find((t) => t.id === transferId);
      revokeTransferUrls(target);
      return prev.filter((t) => t.id !== transferId);
    });
  }, [markTransferRead]);

  // Broadcast text message to ALL connected peers
  const sendText = useCallback(
    (text) => {
      if (!text || !text.trim()) return false;
      const activeConns = Array.from(connectionsRef.current.values()).filter((c) => c && c.open && !c.paused);
      if (activeConns.length === 0) {
        setError('Connect to a device first.');
        return false;
      }

      const trimmed = text.trim();
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const timestamp = Date.now();
      rememberText(id);
      const packet = { type: 'text-message', id, text: trimmed, senderCode: myCodeRef.current, timestamp };
      const recipientCodes = activeConns.filter((conn) => sendPacket(conn, packet)).map((conn) => extractCode(conn.peer));
      if (recipientCodes.length < activeConns.length) {
        setError(`Sent text to ${recipientCodes.length} of ${activeConns.length} devices. Check the connection.`);
      }
      if (!recipientCodes.length) return false;

      setMessages((prev) => [
        {
          id,
          text: trimmed,
          sender: 'me',
          recipientCount: recipientCodes.length,
          recipientCodes,
          timestamp,
        },
        ...prev,
      ]);

      return true;
    },
    [extractCode, rememberText]
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const removeMessage = useCallback((id) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const resetUnreadTextCount = useCallback(() => {
    setUnreadTextCount(0);
  }, []);

  const regenerateCode = useCallback(() => {
    clearError();
    disconnect();
    const freshCode = generateShortCode();
    setMyCode(freshCode);
  }, [clearError, disconnect]);

  const states = Object.values(health).filter(Boolean);
  const issue = ['Disconnected', 'Reconnecting', 'Unstable', 'Recovered']
    .map(state => states.find(item => item.state === state)).find(Boolean);
  const view = connectionView(service, myCode, checking, pendingCodes, connectedPeers, issue);
  const failed = issue?.state === 'Disconnected';
  const busy = transfers.some(t => ['sending', 'receiving'].includes(t.status));
  const unavailable = ['unavailable', 'offline'].includes(service.transport);
  const notice = unavailable ? (service.transport === 'offline'
      ? 'Your internet connection is unavailable.' : 'Pairing service unavailable.')
    : view.pairing ? ''
    : failed ? 'Unable to connect. Try reconnecting.' + (busy ? ' Refreshing could interrupt your transfer.' : '')
    : issue?.state === 'Unstable' ? 'Connection unstable. Optimizing...'
    : issue?.state === 'Reconnecting' && busy ? 'Transfer paused. Reconnecting...'
    : issue?.state === 'Reconnecting' && view.ready ? 'Reconnecting automatically...'
    : issue?.state === 'Recovered' ? 'Connection restored.' : '';
  return {
    notice,
    retryLabel: unavailable ? 'Retry service' : 'Reconnect',
    reconnect: unavailable ? (service.retryable && service.transport !== 'offline' ? () => retrySignal.current?.() : null)
      : failed ? () => {
        connectionsRef.current.forEach(conn => { if (conn.exhausted) conn.retry(); });
      } : null,
    myCode,
    isReady: view.ready,
    status: view.status,
    connectionStatus: connectedPeers.length ? 'connected' : view.pairing ? 'connecting' : 'idle',
    connectedPeers,
    connectedPeerCode: connectedPeers.length > 1 ? `${connectedPeers.length} devices` : connectedPeers[0] || null,
    pendingCodes: checking ? [...new Set([...pendingCodes, checking])] : pendingCodes,
    pairError, checking, clearPairError: () => setPairError(''),
    error,
    clearError,
    shareableUrl,
    transfers,
    messages,
    unreadTextCount,
    unreadTransferCount,
    sendText,
    clearMessages,
    removeMessage,
    resetUnreadTextCount,
    markTransferRead,
    resetUnreadTransferCount,
    connectToPeer,
    disconnect,
    disconnectPeer,
    sendFiles,
    cancelTransfer,
    clearCompletedTransfers,
    removeTransfer,
    regenerateCode,
  };
}
