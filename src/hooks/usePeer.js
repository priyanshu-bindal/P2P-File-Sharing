import { useState, useEffect, useRef, useCallback } from 'react';
import PeerModule from 'peerjs';
import { configureRelay } from '../lib/iceServers';
import { generateShortCode, sanitizeCode, isShareCode } from '../utils/formatters';

// Handle both default and named export interop across bundlers
const Peer = PeerModule.Peer || PeerModule.default || PeerModule;

const PEER_PREFIX = 'p2p-drop-';
const PAIR_TIMEOUT_MS = 30_000;
const CHUNK_SIZE = 16 * 1024; // 16 KB chunks as specified
const MAX_BUFFERED_AMOUNT = 64 * 1024; // 64 KB backpressure limit
const IMAGE_EXTENSION_RE = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i;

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

/**
 * Backpressure handler: pauses if data channel buffer is high, awaits 'bufferedamountlow'
 * Supports early abort if transfer is cancelled
 */
function waitForBuffer(dc, maxBuffered = MAX_BUFFERED_AMOUNT, isCancelledFn) {
  if (!dc || dc.bufferedAmount <= maxBuffered) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let resolved = false;

    const cleanup = () => {
      if (resolved) return;
      resolved = true;
      if (dc?.removeEventListener) {
        dc.removeEventListener('bufferedamountlow', onLow);
      }
      clearInterval(pollTimer);
      clearTimeout(safetyTimer);
      resolve();
    };

    const onLow = () => cleanup();

    if (dc?.addEventListener) {
      try {
        dc.bufferedAmountLowThreshold = Math.max(16 * 1024, Math.floor(maxBuffered / 2));
        dc.addEventListener('bufferedamountlow', onLow, { once: true });
      } catch (_e) {
        // Fallback to polling if unsupported
      }
    }

    const pollTimer = setInterval(() => {
      if (isCancelledFn?.() || !dc || dc.bufferedAmount <= maxBuffered) {
        cleanup();
      }
    }, 20);

    const safetyTimer = setTimeout(() => {
      cleanup();
    }, 5000);
  });
}

export function usePeer() {
  const [myCode, setMyCode] = useState(() => generateShortCode());
  const [connectionStatus, setConnectionStatus] = useState('idle'); // 'idle' | 'connecting' | 'connected' | 'disconnected'
  const [connectedPeers, setConnectedPeers] = useState([]); // array of active peer codes: ['ABC123', 'XYZ789']
  const [error, setError] = useState(null);
  const [transfers, setTransfers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [unreadTextCount, setUnreadTextCount] = useState(0);
  const [isReady, setIsReady] = useState(false);

  // Mutable refs to prevent stale closures and unnecessary re-renders
  const peerRef = useRef(null);
  const connectionsRef = useRef(new Map()); // Map<remoteCode, conn>
  const connectionTimers = useRef(new Map());
  const [pendingCodes, setPendingCodes] = useState([]);
  const isReadyRef = useRef(false);
  const myCodeRef = useRef(myCode);
  const cancelledTransfersRef = useRef(new Set());
  const receivingBuffersRef = useRef(new Map());
  const seenTextIds = useRef(new Set());
  const autoConnectAttemptedRef = useRef(false);
  const transfersRef = useRef(transfers);

  // Sequential Send Queue
  const sendQueueRef = useRef([]);
  const isProcessingQueueRef = useRef(false);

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

  // Extract clean 6-char code from full PeerJS ID
  const extractCode = useCallback((peerId) => {
    if (!peerId) return '';
    return peerId.startsWith(PEER_PREFIX) ? peerId.slice(PEER_PREFIX.length) : peerId;
  }, []);

  // Sync connected peers state from active connections map
  const syncConnectedPeers = useCallback(() => {
    const openCodes = [];
    const pending = [];
    connectionsRef.current.forEach((conn, code) => {
      if (conn && conn.open) {
        openCodes.push(code);
      } else {
        pending.push(code);
      }
    });
    setConnectedPeers(openCodes);
    setPendingCodes(pending);
    if (openCodes.length > 0) {
      setConnectionStatus('connected');
    } else {
      setConnectionStatus(pending.length ? 'connecting' : 'idle');
    }
  }, []);

  // Update a transfer by id
  const updateTransfer = useCallback((id, patch) => {
    setTransfers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch) } : t))
    );
  }, []);

  const removeConnection = useCallback((conn, message) => {
    const code = extractCode(conn.peer);
    if (connectionsRef.current.get(code) !== conn) return;
    connectionsRef.current.delete(code);
    clearTimeout(connectionTimers.current.get(conn));
    connectionTimers.current.delete(conn);
    conn.close();
    for (const [id, record] of receivingBuffersRef.current) {
      if (record.connection === conn) {
        receivingBuffersRef.current.delete(id);
        updateTransfer(id, { status: 'failed', speed: 0, error: 'Sender disconnected' });
      }
    }
    syncConnectedPeers();
    if (message) setError(message);
  }, [extractCode, syncConnectedPeers, updateTransfer]);

  const setupConnection = useCallback(
    (conn) => {
      const remoteCode = extractCode(conn.peer);
      const existing = connectionsRef.current.get(remoteCode);
      if (existing === conn) return;
      // Both ends see the same IDs, so crossed offers keep the same channel.
      if (!remoteCode || remoteCode === myCodeRef.current ||
          (existing && (existing.open || existing.connectionId < conn.connectionId))) {
        conn.close();
        return;
      }
      if (existing) removeConnection(existing);
      connectionsRef.current.set(remoteCode, conn);
      syncConnectedPeers();

      const timedOut = () => removeConnection(conn,
        `Connection to ${remoteCode} timed out. Keep both tabs open and retry. This network may require a working TURN relay.`);
      connectionTimers.current.set(conn, setTimeout(timedOut, PAIR_TIMEOUT_MS));

      const clearTimer = () => {
        clearTimeout(connectionTimers.current.get(conn));
        connectionTimers.current.delete(conn);
      };
      const handleOpen = () => {
        if (connectionsRef.current.get(remoteCode) !== conn) return;
        clearTimer();
        syncConnectedPeers();
      };
      if (conn.open) handleOpen();
      else conn.on('open', handleOpen);

      conn.on('iceStateChanged', (state) => {
        if (!conn.open || connectionsRef.current.get(remoteCode) !== conn) return;
        if (state === 'disconnected' && !connectionTimers.current.has(conn)) {
          connectionTimers.current.set(conn, setTimeout(() =>
            removeConnection(conn, `Lost the network connection to ${remoteCode}. Reconnect to retry.`), PAIR_TIMEOUT_MS));
        } else if (state === 'completed' || state === 'connected') {
          clearTimer();
        }
      });
      conn.on('data', (data) => {
        if (connectionsRef.current.get(remoteCode) !== conn || !data || typeof data !== 'object') return;

        switch (data.type) {
          case 'file-meta': {
            const { fileId, name, size, mimeType, totalChunks, senderCode } = data;
            const originCode = senderCode || remoteCode;

            receivingBuffersRef.current.set(fileId, {
              meta: { fileId, name, size, mimeType, totalChunks, senderCode: originCode },
              connection: conn,
              chunks: new Array(totalChunks),
              receivedCount: 0,
              bytesReceived: 0,
              lastTime: performance.now(),
              lastBytes: 0,
              speed: 0,
            });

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
              },
              ...prev,
            ]);
            break;
          }

          case 'file-chunk': {
            const { fileId, chunkIndex, data: chunkBuffer } = data;
            const record = receivingBuffersRef.current.get(fileId);
            if (!record) return;

            if (cancelledTransfersRef.current.has(fileId)) {
              return;
            }

            record.chunks[chunkIndex] = chunkBuffer;
            record.receivedCount += 1;
            record.bytesReceived += chunkBuffer.byteLength || chunkBuffer.size || 0;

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

            updateTransfer(fileId, {
              bytesTransferred: record.bytesReceived,
              progress,
              speed: Math.round(record.speed),
            });
            break;
          }

          case 'file-complete': {
            const { fileId } = data;
            const record = receivingBuffersRef.current.get(fileId);
            if (!record) return;

            try {
              if (record.bytesReceived !== record.meta.size ||
                  (record.meta.size > 0 && record.receivedCount !== record.meta.totalChunks)) {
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
              });
            } catch (assembleErr) {
              console.error('Failed to reconstruct blob:', assembleErr);
              updateTransfer(fileId, {
                status: 'failed',
                error: 'Failed to reconstruct received file',
                speed: 0,
              });
            } finally {
              receivingBuffersRef.current.delete(fileId);
            }
            break;
          }

          case 'file-cancel': {
            const { fileId } = data;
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
              if (otherCode !== remoteCode && otherCode !== originCode && otherConn && otherConn.open) {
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
      });

      conn.on('close', () => removeConnection(conn, `Device ${remoteCode} disconnected.`));
      conn.on('error', (err) => removeConnection(conn,
        `Connection to ${remoteCode} failed: ${err.message || err.type}. Check the network and retry.`));
    },
    [extractCode, rememberText, removeConnection, syncConnectedPeers, updateTransfer]
  );

  const connectToPeer = useCallback((code) => {
    const target = sanitizeCode(code);
    if (!isShareCode(target)) {
      setError('Enter the six-character share code.');
      return;
    }
    if (target === myCodeRef.current) {
      setError("Can't connect to your own code.");
      return;
    }
    const existing = connectionsRef.current.get(target);
    if (existing) {
      if (existing.open) setError(`Already connected to ${target}.`);
      return;
    }
    const peer = peerRef.current;
    if (!peer?.open || !isReadyRef.current) {
      setError('Waiting for the signaling service. Try again when ready.');
      return;
    }
    setError(null);
    try {
      const conn = peer.connect(PEER_PREFIX + target, { reliable: true });
      if (!conn) throw new Error('Signaling is unavailable.');
      setupConnection(conn);
    } catch (err) {
      setError(`Could not connect to ${target}: ${err.message}`);
      syncConnectedPeers();
    }
  }, [setupConnection, syncConnectedPeers]);

  const disconnectPeer = useCallback((code) => {
    const conn = connectionsRef.current.get(code);
    if (conn) removeConnection(conn);
  }, [removeConnection]);

  const disconnect = useCallback(() => {
    connectionsRef.current.forEach((conn) => removeConnection(conn));
    for (const { id } of sendQueueRef.current.splice(0)) {
      updateTransfer(id, { status: 'cancelled', speed: 0, error: 'Disconnected before sending' });
    }
    setConnectionStatus('disconnected');
  }, [removeConnection, updateTransfer]);

  // Cancel a transfer
  const cancelTransfer = useCallback((transferId) => {
    cancelledTransfersRef.current.add(transferId);

    // Remove from pending queue if not yet sending
    sendQueueRef.current = sendQueueRef.current.filter((item) => item.id !== transferId);

    // Broadcast cancel to all active connections
    connectionsRef.current.forEach((conn) => {
      if (conn && conn.open) {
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

      const { id: fileId, name, size, mimeType, _file: file } = item;

      // Skip if cancelled while waiting in queue
      if (cancelledTransfersRef.current.has(fileId)) {
        continue;
      }

      let activeConns = Array.from(connectionsRef.current.values()).filter((c) => c && c.open);
      if (activeConns.length === 0) {
        updateTransfer(fileId, {
          status: 'failed',
          speed: 0,
          error: 'No connected peers available to send',
        });
        continue;
      }

      const recipientCount = activeConns.length;
      const totalChunks = Math.ceil(size / CHUNK_SIZE);
      activeConns = activeConns.filter((conn) => sendPacket(conn, {
        type: 'file-meta', fileId, name, size, mimeType, totalChunks,
        chunkSize: CHUNK_SIZE, senderCode: myCodeRef.current,
      }));

      updateTransfer(fileId, { status: 'sending', progress: 0 });

      let bytesSent = 0;
      let lastTime = performance.now();
      let lastBytes = 0;
      let currentSpeed = 0;
      let isCancelled = false;

      // 2. Stream 16 KB chunks to all connected peers with backpressure
      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
        if (cancelledTransfersRef.current.has(fileId)) {
          isCancelled = true;
          break;
        }

        // Refresh active connections
        activeConns = activeConns.filter((c) => c && c.open);
        if (activeConns.length === 0) {
          updateTransfer(fileId, {
            status: 'failed',
            speed: 0,
            error: 'All connected peers disconnected during transfer',
          });
          isCancelled = true;
          break;
        }

        const start = chunkIndex * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, size);
        const slice = file.slice(start, end);
        let buffer;
        try {
          buffer = await slice.arrayBuffer();
        } catch {
          for (const conn of activeConns) sendPacket(conn, { type: 'file-cancel', fileId });
          updateTransfer(fileId, { status: 'failed', speed: 0, error: 'Could not read the selected file' });
          isCancelled = true;
          break;
        }

        // Broadcast chunk to every connected peer
        for (const conn of activeConns) {
          const dc = conn.dataChannel || conn._dc;
          if (dc && dc.bufferedAmount > MAX_BUFFERED_AMOUNT) {
            await waitForBuffer(dc, MAX_BUFFERED_AMOUNT, () => cancelledTransfersRef.current.has(fileId));
          }

          if (cancelledTransfersRef.current.has(fileId)) {
            isCancelled = true;
            break;
          }

          if (!sendPacket(conn, { type: 'file-chunk', fileId, chunkIndex, data: buffer })) {
            removeConnection(conn, `Lost connection to ${extractCode(conn.peer)} during transfer.`);
          }
        }

        if (isCancelled) {
          break;
        }

        bytesSent += buffer.byteLength;

        // Smooth speed calculations
        const now = performance.now();
        const elapsed = (now - lastTime) / 1000;
        if (elapsed >= 0.2 || chunkIndex === totalChunks - 1) {
          const bytesDelta = bytesSent - lastBytes;
          const instantaneousSpeed = elapsed > 0 ? bytesDelta / elapsed : 0;
          currentSpeed = currentSpeed === 0 ? instantaneousSpeed : currentSpeed * 0.7 + instantaneousSpeed * 0.3;
          lastTime = now;
          lastBytes = bytesSent;

          const progress = size > 0 ? Math.min(100, Math.round((bytesSent / size) * 100)) : 100;
          updateTransfer(fileId, {
            bytesTransferred: bytesSent,
            progress,
            speed: Math.round(currentSpeed),
          });
        }
      }

      if (isCancelled) {
        continue;
      }

      let finished = 0;
      for (const conn of activeConns) {
        if (conn.dataChannel?.bufferedAmount > 0) {
          await waitForBuffer(conn.dataChannel, 0, () => cancelledTransfersRef.current.has(fileId));
        }
        if (!cancelledTransfersRef.current.has(fileId) && sendPacket(conn, { type: 'file-complete', fileId })) finished++;
      }
      if (cancelledTransfersRef.current.has(fileId)) continue;
      if (finished < recipientCount) {
        updateTransfer(fileId, { status: 'failed', speed: 0, error: `Finished sending to ${finished} of ${recipientCount} devices.` });
        continue;
      }
      updateTransfer(fileId, {
        status: 'completed',
        progress: 100,
        bytesTransferred: size,
        speed: 0,
      });
    }

    isProcessingQueueRef.current = false;
  }, [extractCode, removeConnection, updateTransfer]);

  // Send multiple files to ALL currently connected peers
  const sendFiles = useCallback(
    (files) => {
      const activeConns = Array.from(connectionsRef.current.values()).filter((c) => c && c.open);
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
          _file: file,
        };
      });

      setTransfers((prev) => [...newTransfers, ...prev]);
      sendQueueRef.current.push(...newTransfers);
      processSendQueue();
    },
    [extractCode, processSendQueue]
  );

  useEffect(() => {
    const lifetime = new AbortController();
    let peer;
    let reconnectTimer;
    let signalingTimer;
    let retryDelay = 1000;
    let relayConfig;
    let signalingError;
    let fatal = false;
    const connections = connectionsRef.current;
    const ready = (value) => {
      isReadyRef.current = value;
      setIsReady(value);
    };
    ready(false);

    function scheduleRetry() {
      if (fatal || lifetime.signal.aborted || reconnectTimer || !navigator.onLine) return;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (peer?.destroyed || !peer) startPeer();
        else if (peer.disconnected) {
          watchSignaling();
          peer.reconnect();
        }
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 15000);
    }

    function watchSignaling() {
      clearTimeout(signalingTimer);
      signalingTimer = setTimeout(() => {
        if (peer.open) return;
        signalingError = 'Signaling timed out. Check your network. Retrying...';
        setError(signalingError);
        peer.disconnect();
        scheduleRetry();
      }, PAIR_TIMEOUT_MS);
    }

    function startPeer() {
      if (lifetime.signal.aborted) return;
      try {
        peer = new Peer(PEER_PREFIX + myCode, {
          secure: true,
          debug: 1,
          ...(relayConfig && { config: relayConfig }),
        });
      } catch (err) {
        setError(`Could not start WebRTC: ${err.message}`);
        return;
      }
      peerRef.current = peer;
      watchSignaling();
      peer.on('open', () => {
        clearTimeout(signalingTimer);
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
        retryDelay = 1000;
        ready(true);
        const recovered = signalingError;
        signalingError = null;
        setError((current) => current === recovered ? null : current);

        const url = new URL(window.location.href);
        if (!autoConnectAttemptedRef.current && url.searchParams.has('code')) {
          autoConnectAttemptedRef.current = true;
          connectToPeer(url.searchParams.get('code'));
          url.searchParams.delete('code');
          window.history.replaceState(window.history.state, '', url);
        }
      });
      peer.on('connection', setupConnection);
      peer.on('error', (err) => {
        if (['browser-incompatible', 'invalid-id', 'invalid-key', 'ssl-unavailable'].includes(err.type)) {
          fatal = true;
          clearTimeout(signalingTimer);
          setError(err.message);
        } else if (err.type === 'unavailable-id') {
          setMyCode(generateShortCode());
        } else if (err.type === 'peer-unavailable') {
          // PeerJS reports an expired offer on Peer, with the target ID in the message.
          const code = err.message.match(/p2p-drop-([A-Z0-9]{6})$/)?.[1];
          const conn = connectionsRef.current.get(code);
          if (conn && !conn.open) removeConnection(conn, `Device ${code} was not found. Check its code and retry.`);
          else if (!code) setError(err.message);
        } else {
          signalingError = err.message || 'Signaling failed.';
          setError(signalingError);
        }
      });
      peer.on('disconnected', () => {
        clearTimeout(signalingTimer);
        ready(false);
        if (fatal) return;
        signalingError ||= 'Signaling disconnected. Reconnecting...';
        setError(signalingError);
        scheduleRetry();
      });
    }

    // Refresh temporary credentials for future inbound and outbound channels.
    // Established channels and the registered signaling ID stay intact.
    const relay = configureRelay(lifetime.signal, (config) => {
      relayConfig = config;
      if (peer) peer.options.config = config;
    }, setError);
    relay.then(startPeer);
    const resume = () => {
      if (peer?.disconnected || peer?.destroyed) scheduleRetry();
    };
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      lifetime.abort();
      clearTimeout(reconnectTimer);
      clearTimeout(signalingTimer);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
      isReadyRef.current = false;
      peerRef.current = null;
      peer?.removeAllListeners();
      connections.forEach((conn) => removeConnection(conn));
      peer?.destroy();
    };
  }, [myCode, connectToPeer, setupConnection, removeConnection]);

  // Clean up Object URLs when hook unmounts
  useEffect(() => {
    return () => {
      transfersRef.current.forEach(revokeTransferUrls);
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
      return prev.filter((t) => t.status === 'sending' || t.status === 'receiving' || t.status === 'pending');
    });
  }, []);

  const removeTransfer = useCallback((transferId) => {
    setTransfers((prev) => {
      const target = prev.find((t) => t.id === transferId);
      revokeTransferUrls(target);
      return prev.filter((t) => t.id !== transferId);
    });
  }, []);

  // Broadcast text message to ALL connected peers
  const sendText = useCallback(
    (text) => {
      if (!text || !text.trim()) return false;
      const activeConns = Array.from(connectionsRef.current.values()).filter((c) => c && c.open);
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
    disconnect();
    const freshCode = generateShortCode();
    setMyCode(freshCode);
  }, [disconnect]);

  return {
    myCode,
    isReady,
    connectionStatus,
    connectedPeers,
    connectedPeerCode: connectedPeers.length > 1 ? `${connectedPeers.length} devices` : connectedPeers[0] || null,
    pendingCodes,
    error,
    clearError,
    shareableUrl,
    transfers,
    messages,
    unreadTextCount,
    sendText,
    clearMessages,
    removeMessage,
    resetUnreadTextCount,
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
