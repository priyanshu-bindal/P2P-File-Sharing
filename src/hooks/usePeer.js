import { useState, useEffect, useRef, useCallback } from 'react';
import PeerModule from 'peerjs';
import { generateShortCode, sanitizeCode } from '../utils/formatters';

// Handle both default and named export interop across bundlers
const Peer = PeerModule.Peer || PeerModule.default || PeerModule;

const PEER_PREFIX = 'p2p-drop-';
const CHUNK_SIZE = 16 * 1024; // 16 KB chunks as specified
const MAX_BUFFERED_AMOUNT = 64 * 1024; // 64 KB backpressure limit
const IMAGE_EXTENSION_RE = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i;

/** Check whether a File is an image suitable for thumbnail preview. */
function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return Boolean(file.name && IMAGE_EXTENSION_RE.test(file.name));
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
  const [connectedPeerCode, setConnectedPeerCode] = useState(null); // backwards-compatible representation
  const [error, setError] = useState(null);
  const [transfers, setTransfers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [unreadTextCount, setUnreadTextCount] = useState(0);
  const [isReady, setIsReady] = useState(false);

  // Mutable refs to prevent stale closures and unnecessary re-renders
  const peerRef = useRef(null);
  const connectionsRef = useRef(new Map()); // Map<remoteCode, conn>
  const isReadyRef = useRef(false);
  const myCodeRef = useRef(myCode);
  const cancelledTransfersRef = useRef(new Set());
  const receivingBuffersRef = useRef(new Map());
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

  // Extract clean 6-char code from full PeerJS ID
  const extractCode = useCallback((peerId) => {
    if (!peerId) return '';
    return peerId.startsWith(PEER_PREFIX) ? peerId.slice(PEER_PREFIX.length) : peerId;
  }, []);

  // Sync connected peers state from active connections map
  const syncConnectedPeers = useCallback(() => {
    const openCodes = [];
    connectionsRef.current.forEach((conn, code) => {
      if (conn && conn.open) {
        openCodes.push(code);
      }
    });
    setConnectedPeers(openCodes);
    if (openCodes.length > 0) {
      setConnectionStatus('connected');
      setConnectedPeerCode(openCodes.length === 1 ? openCodes[0] : `${openCodes.length} devices`);
    } else {
      setConnectionStatus('idle');
      setConnectedPeerCode(null);
    }
  }, []);

  // Update a transfer by id
  const updateTransfer = useCallback((id, patch) => {
    setTransfers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch) } : t))
    );
  }, []);

  // Register data channel listeners on PeerJS connection
  const setupConnection = useCallback(
    (conn) => {
      if (!conn) return;
      const remoteCode = extractCode(conn.peer);
      if (!remoteCode || remoteCode === myCodeRef.current) return;

      connectionsRef.current.set(remoteCode, conn);

      const handleOpen = () => {
        syncConnectedPeers();
        setError(null);
      };

      if (conn.open) {
        handleOpen();
      } else {
        conn.on('open', handleOpen);
      }

      conn.on('data', (data) => {
        if (!data || typeof data !== 'object') return;

        switch (data.type) {
          case 'file-meta': {
            const { fileId, name, size, mimeType, totalChunks, senderCode } = data;
            const originCode = senderCode || remoteCode;

            receivingBuffersRef.current.set(fileId, {
              meta: { fileId, name, size, mimeType, totalChunks, senderCode: originCode },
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
            if (elapsed >= 0.2) {
              const bytesDelta = record.bytesReceived - record.lastBytes;
              const currentSpeed = elapsed > 0 ? bytesDelta / elapsed : 0;
              record.speed = record.speed === 0 ? currentSpeed : record.speed * 0.7 + currentSpeed * 0.3;
              record.lastTime = now;
              record.lastBytes = record.bytesReceived;
            }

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
              // Reconstruct blob from ordered chunks
              const blob = new Blob(record.chunks, {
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
            const { id, text, timestamp, senderCode } = data;
            if (!text) break;
            const originCode = senderCode || remoteCode;

            setMessages((prev) => {
              if (prev.some((m) => m.id === id)) return prev;
              return [
                {
                  id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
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

      conn.on('close', () => {
        connectionsRef.current.delete(remoteCode);
        syncConnectedPeers();
      });

      conn.on('error', (connErr) => {
        console.warn(`Connection error on peer ${remoteCode}:`, connErr);
        connectionsRef.current.delete(remoteCode);
        syncConnectedPeers();
      });
    },
    [extractCode, syncConnectedPeers, updateTransfer]
  );

  // Connect to another peer with 6-char code without dropping existing connections
  const connectToPeer = useCallback(
    (codeToConnect) => {
      const sanitized = sanitizeCode(codeToConnect);
      if (!sanitized) {
        setError('Enter a valid 6-letter code.');
        return;
      }
      if (sanitized === myCodeRef.current) {
        setError("Can't connect to your own code.");
        return;
      }
      const existing = connectionsRef.current.get(sanitized);
      if (existing && existing.open) {
        setError(`Already connected to ${sanitized}.`);
        return;
      }
      if (!peerRef.current || !isReadyRef.current) {
        setError('Still connecting — try again in a second.');
        return;
      }

      setConnectionStatus((curr) => (curr === 'connected' ? 'connected' : 'connecting'));
      setError(null);

      const fullTargetId = `${PEER_PREFIX}${sanitized}`;
      try {
        const conn = peerRef.current.connect(fullTargetId, {
          reliable: true,
        });

        setupConnection(conn);

        // Timeout watchdog for this specific connection
        const timer = setTimeout(() => {
          const c = connectionsRef.current.get(sanitized);
          if (!c || !c.open) {
            setError(`Connection to ${sanitized} timed out — please try again.`);
            syncConnectedPeers();
          }
        }, 15000);

        conn.on('open', () => clearTimeout(timer));
        conn.on('error', () => clearTimeout(timer));
      } catch (connectErr) {
        console.error('Failed to initiate connection:', connectErr);
        setError(`Couldn't connect to ${sanitized}.`);
      }
    },
    [setupConnection, syncConnectedPeers]
  );

  // Keep refs synced via effect (not during render) to satisfy React rules
  const connectToPeerRef = useRef(connectToPeer);
  const setupConnectionRef = useRef(setupConnection);

  useEffect(() => {
    connectToPeerRef.current = connectToPeer;
  }, [connectToPeer]);

  useEffect(() => {
    setupConnectionRef.current = setupConnection;
  }, [setupConnection]);

  // Disconnect from a specific connected peer
  const disconnectPeer = useCallback(
    (peerCode) => {
      const conn = connectionsRef.current.get(peerCode);
      if (conn) {
        try {
          conn.close();
        } catch (_closeErr) {
          // ignore
        }
        connectionsRef.current.delete(peerCode);
        syncConnectedPeers();
      }
    },
    [syncConnectedPeers]
  );

  // Disconnect from ALL connected peers
  const disconnect = useCallback(() => {
    connectionsRef.current.forEach((conn) => {
      try {
        conn.close();
      } catch (_closeErr) {
        // ignore
      }
    });
    connectionsRef.current.clear();
    sendQueueRef.current = [];
    setConnectedPeers([]);
    setConnectedPeerCode(null);
    setConnectionStatus('disconnected');
  }, []);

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

      const totalChunks = Math.max(1, Math.ceil(size / CHUNK_SIZE));

      // 1. Send file metadata header to all active connections
      for (const conn of activeConns) {
        try {
          conn.send({
            type: 'file-meta',
            fileId,
            name,
            size,
            mimeType,
            totalChunks,
            chunkSize: CHUNK_SIZE,
            senderCode: myCodeRef.current,
          });
        } catch (_metaErr) {
          // continue with others
        }
      }

      updateTransfer(fileId, { status: 'sending', progress: 0 });

      let bytesSent = 0;
      let lastTime = performance.now();
      let lastBytes = 0;
      let currentSpeed = 0;
      let isCancelled = false;

      // Handle 0-byte file edge case
      if (size === 0) {
        updateTransfer(fileId, { status: 'completed', progress: 100, bytesTransferred: 0, speed: 0 });
        for (const conn of activeConns) {
          try {
            conn.send({ type: 'file-complete', fileId });
          } catch (_compErr) {
            // ignore
          }
        }
        continue;
      }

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
        const buffer = await slice.arrayBuffer();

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

          try {
            conn.send({
              type: 'file-chunk',
              fileId,
              chunkIndex,
              data: buffer,
            });
          } catch (_chunkErr) {
            // ignore individual failure, continue with others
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

      // 3. Complete transfer across all connections
      activeConns = activeConns.filter((c) => c && c.open);
      for (const conn of activeConns) {
        const dc = conn.dataChannel || conn._dc;
        if (dc && dc.bufferedAmount > 0) {
          await waitForBuffer(dc, 0, () => cancelledTransfersRef.current.has(fileId));
        }

        try {
          conn.send({
            type: 'file-complete',
            fileId,
          });
        } catch (_compErr) {
          // ignore
        }
      }

      updateTransfer(fileId, {
        status: 'completed',
        progress: 100,
        bytesTransferred: size,
        speed: 0,
      });
    }

    isProcessingQueueRef.current = false;
  }, [updateTransfer]);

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

  // PeerJS Lifecycle Effect
  useEffect(() => {
    let peerInstance = null;
    let isDisposed = false;
    let initError = null;

    const fullId = `${PEER_PREFIX}${myCode}`;

    try {
      peerInstance = new Peer(fullId, {
        debug: 1,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:global.stun.twilio.com:3478' },
          ],
        },
      });

      peerRef.current = peerInstance;

      peerInstance.on('open', () => {
        if (isDisposed) return;
        setIsReady(true);
        isReadyRef.current = true;
        setError(null);

        // Check for URL query param auto-connect (?code=XXXXXX)
        if (!autoConnectAttemptedRef.current) {
          autoConnectAttemptedRef.current = true;
          const params = new URLSearchParams(window.location.search);
          const autoCode = sanitizeCode(params.get('code'));

          if (autoCode && autoCode !== myCode) {
            setTimeout(() => {
              if (!isDisposed) {
                connectToPeerRef.current(autoCode);
                // Clean the URL param so refreshing doesn't cause a re-connect loop
                try {
                  const cleanUrl = window.location.pathname;
                  window.history.replaceState({}, document.title, cleanUrl);
                } catch (_urlErr) {
                  // ignore
                }
              }
            }, 600);
          }
        }
      });

      peerInstance.on('connection', (incomingConn) => {
        if (isDisposed) return;
        setupConnectionRef.current(incomingConn);
      });

      peerInstance.on('error', (err) => {
        if (isDisposed) return;
        console.error('Peer error event:', err.type, err.message);

        if (err.type === 'unavailable-id') {
          // If code collision during peer discovery, regenerate and reload peer
          const newCode = generateShortCode();
          setMyCode(newCode);
          return;
        }

        if (err.type === 'peer-unavailable') {
          setError('Device not found — check the code & try again.');
        } else {
          setError(err.message || 'P2P network error occurred.');
        }
      });

      peerInstance.on('disconnected', () => {
        if (isDisposed) return;
        try {
          peerInstance.reconnect();
        } catch (_reconnectErr) {
          // Signaling server may be unreachable
        }
      });
    } catch (peerErr) {
      console.error('Peer instantiation error:', peerErr);
      initError = 'Failed to initialize direct P2P connection.';
    }

    // Defer error state update so it runs after render, not synchronously inside the effect body
    if (initError) {
      const errorTimer = setTimeout(() => {
        if (!isDisposed) setError(initError);
      }, 0);

      return () => {
        isDisposed = true;
        clearTimeout(errorTimer);
        isReadyRef.current = false;
        if (peerInstance) {
          peerInstance.destroy();
        }
      };
    }

    return () => {
      isDisposed = true;
      isReadyRef.current = false;
      if (peerInstance) {
        peerInstance.destroy();
      }
    };
  }, [myCode]);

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
      const recipientCodes = activeConns.map((c) => extractCode(c.peer));

      activeConns.forEach((conn) => {
        try {
          conn.send({
            type: 'text-message',
            id,
            text: trimmed,
            timestamp,
            senderCode: myCodeRef.current,
          });
        } catch (_sendErr) {
          // ignore individual error
        }
      });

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
    [extractCode]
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
    connectedPeerCode,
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
