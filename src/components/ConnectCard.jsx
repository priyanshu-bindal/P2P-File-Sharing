import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  QrCode,
  RefreshCw,
  Link2,
  ArrowRight,
  X,
  Zap,
  Loader2,
  Radio,
  ArrowLeftRight
} from 'lucide-react';
import { sanitizeCode, isShareCode } from '../utils/formatters';
import { useCardSpotlight } from '../hooks/useCardSpotlight';

export const ConnectCard = React.memo(function ConnectCard({
  myCode,
  isReady,
  pendingCodes,
  connectedPeers = [],
  shareableUrl,
  onConnect,
  onDisconnect,
  onDisconnectPeer,
  onRegenerateCode,
}) {
  const [friendCode, setFriendCode] = useState(() => sanitizeCode(new URLSearchParams(location.search).get('code')));
  const submittedCode = useRef(friendCode);
  useEffect(() => {
    const code = submittedCode.current;
    if (code && connectedPeers.includes(code)) {
      submittedCode.current = null;
      setFriendCode((value) => value === code ? '' : value);
    }
  }, [connectedPeers]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const qrToggleRef = useRef(null);
  const [isRotating, setIsRotating] = useState(false);

  const handleCopyCode = async () => {
    if (!myCode) return;
    try {
      await navigator.clipboard.writeText(myCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch (_err) {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch (_err) {
      // ignore
    }
  };

  const handleRegenerate = () => {
    setIsRotating(true);
    onRegenerateCode();
    setTimeout(() => setIsRotating(false), 500);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isReady || isConnecting || !isShareCode(friendCode)) return;
    submittedCode.current = friendCode;
    onConnect(friendCode);
  };

  const isConnected = connectedPeers.length > 0;
  const isConnecting = pendingCodes.length > 0;
  const spotlight = useCardSpotlight({ tilt: true, maxTilt: 1.5 });

  return (
    <div
      {...spotlight}
      className="aesthetic-card w-full bg-gradient-to-b from-[#f6f8fc] via-[#f4f6fa] to-[#eef1f7] dark:from-[#10121a] dark:via-[#0b0d13] dark:to-[#08090e] border border-slate-300/80 dark:border-white/[0.11] rounded-3xl p-4 sm:p-6 shadow-[0_14px_36px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.12)] transition-all duration-300"
    >
      {/* Top Bar: Pairing Status */}
      <div className="flex items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-200/80 dark:border-white/[0.07]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-blue-500/10 dark:bg-blue-500/15 border border-blue-500/20 dark:border-blue-400/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <Radio className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-neutral-300">
            Peer Pairing
          </span>
        </div>

        {isConnected ? (
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <span className="relative flex h-2 w-2 items-center justify-center flex-shrink-0">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-radar" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              </span>
              <span>{connectedPeers.length} Linked</span>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              {connectedPeers.map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/[0.06] border border-slate-300/80 dark:border-white/[0.1] text-slate-800 dark:text-neutral-200 text-[11px] font-mono font-bold shadow-xs"
                >
                  <span>{code}</span>
                  {onDisconnectPeer && (
                    <button
                      type="button"
                      onClick={() => onDisconnectPeer(code)}
                      className="text-slate-400 hover:text-rose-500 dark:text-neutral-500 dark:hover:text-rose-400 p-0.5 rounded-full transition-colors cursor-pointer"
                      title={`Disconnect ${code}`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={onDisconnect}
              className="ml-0.5 text-[11px] font-medium text-slate-500 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 px-1.5 py-0.5 rounded-md hover:bg-rose-500/10 transition-colors cursor-pointer"
              title="Disconnect all devices"
            >
              Disconnect All
            </button>
          </div>
        ) : isConnecting ? (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-medium animate-in fade-in duration-200">
            <span className="relative flex h-2 w-2 items-center justify-center">
              <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-radar" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
            </span>
            <span>Connecting...</span>
            <button
              onClick={onDisconnect}
              className="ml-0.5 text-[11px] underline text-amber-700 dark:text-amber-200 hover:text-amber-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <span className="relative flex h-2 w-2 items-center justify-center">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/70 animate-radar" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
            </span>
            <span>{isReady ? 'Ready to share' : 'Initializing...'}</span>
          </div>
        )}
      </div>

      {/* Unified Split-Panel Layout with Center P2P Bridge */}
      <div className="relative grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-5 md:gap-4 items-center">
        {/* LEFT: Your Share Code */}
        <div className="flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-neutral-300 flex items-center gap-1.5">
              <span>Your Share Code</span>
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500 dark:bg-blue-400 animate-pulse" />
            </span>
            <button
              type="button"
              onClick={handleRegenerate}
              title="Generate fresh code"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium text-slate-500 hover:text-blue-600 dark:text-neutral-400 dark:hover:text-blue-300 hover:bg-blue-500/10 transition-all active:scale-95 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 transition-transform duration-500 ${isRotating ? 'rotate-180 text-blue-500 dark:text-blue-400' : ''}`} />
              <span>New</span>
            </button>
          </div>

          {/* Click-to-Copy Interactive Hero Code Pill */}
          <div
            onClick={handleCopyCode}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCopyCode();
              }
            }}
            title="Click to copy your share code"
            className="group/code relative overflow-hidden flex items-center justify-between gap-3 bg-[#eaedf5]/95 dark:bg-[#07090f] border border-blue-500/25 dark:border-blue-500/30 hover:border-blue-500/55 dark:hover:border-blue-400/55 rounded-2xl px-4 py-3.5 transition-all duration-300 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.06),0_0_24px_-8px_rgba(37,99,235,0.25)] hover:shadow-[0_8px_24px_-6px_rgba(37,99,235,0.2)] cursor-pointer select-none"
          >
            {/* Subtle ambient gradient wash */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-blue-500/[0.06] via-transparent to-cyan-500/[0.06] dark:from-blue-600/[0.12] dark:via-transparent dark:to-cyan-500/[0.08] pointer-events-none"
            />

            <span className="relative z-10 font-mono text-2xl sm:text-[26px] font-extrabold tracking-[0.18em] text-slate-900 dark:text-white transition-transform duration-200 group-hover/code:translate-x-0.5">
              {myCode || '------'}
            </span>

            <span
              className={`relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md transition-all duration-300 ${
                copiedCode
                  ? 'bg-emerald-50/85 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-400/30 shadow-[0_4px_16px_-2px_rgba(16,185,129,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)] scale-[1.02]'
                  : 'bg-white/75 group-hover/code:bg-white/95 dark:bg-white/[0.08] dark:group-hover/code:bg-white/[0.15] text-slate-700 group-hover/code:text-slate-900 dark:text-white dark:group-hover/code:text-white border border-white/85 dark:border-white/15 ring-1 ring-slate-200/70 dark:ring-white/10 shadow-[0_4px_16px_-4px_rgba(148,163,184,0.28),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_4px_16px_-4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.18)] group-hover/code:shadow-[0_6px_22px_-3px_rgba(148,163,184,0.38),inset_0_1px_1px_rgba(255,255,255,1)]'
              }`}
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 animate-pop" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500 group-hover/code:text-slate-800 dark:text-slate-200 dark:group-hover/code:text-white transition-colors" />
                  <span>Copy</span>
                </>
              )}
            </span>
          </div>

          {/* Quick Share Actions */}
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="group/link flex items-center justify-center gap-1.5 py-2 px-4 rounded-full bg-white/70 hover:bg-white/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.13] backdrop-blur-md text-slate-700 hover:text-slate-900 dark:text-white dark:hover:text-white text-xs font-semibold transition-all duration-300 active:scale-[0.98] border border-white/85 dark:border-white/15 ring-1 ring-slate-200/75 dark:ring-white/10 shadow-[0_4px_20px_-4px_rgba(148,163,184,0.26),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.15)] hover:shadow-[0_8px_24px_-4px_rgba(148,163,184,0.36),inset_0_1px_1px_rgba(255,255,255,1)] cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-pop" />
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Link Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5 text-slate-500 group-hover/link:text-slate-800 dark:text-slate-200 dark:group-hover/link:text-white transition-colors" />
                  <span>Copy Invite Link</span>
                </>
              )}
            </button>

            <button
              ref={qrToggleRef}
              type="button"
              aria-expanded={showQr}
              aria-controls="invite-qr"
              onClick={() => setShowQr((p) => !p)}
              className={`flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-semibold backdrop-blur-md transition-all duration-300 active:scale-[0.98] cursor-pointer border ${
                showQr
                  ? 'bg-slate-800/90 text-white border-slate-700/80 shadow-[0_4px_18px_-3px_rgba(30,41,59,0.28),inset_0_1px_1px_rgba(255,255,255,0.2)] dark:bg-white/20 dark:border-white/30'
                  : 'bg-white/70 hover:bg-white/90 dark:bg-white/[0.07] dark:hover:bg-white/[0.13] text-slate-700 hover:text-slate-900 dark:text-white dark:hover:text-white border-white/85 dark:border-white/15 ring-1 ring-slate-200/75 dark:ring-white/10 shadow-[0_4px_20px_-4px_rgba(148,163,184,0.26),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.15)]'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="min-w-7">{showQr ? 'Hide' : 'QR'}</span>
            </button>
          </div>
        </div>

        {/* CENTER: P2P Bridge Divider */}
        <div className="flex md:flex-col items-center justify-center gap-2 py-0.5 md:px-1">
          <div className="h-px flex-1 md:h-12 md:w-px md:flex-none bg-gradient-to-r md:bg-gradient-to-b from-transparent via-slate-300 dark:via-white/[0.12] to-transparent" />
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-300 ${
              isConnected
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.25)]'
                : isConnecting
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400 animate-pulse'
                : 'bg-[#e6eaf3] dark:bg-white/[0.05] border-slate-300/80 dark:border-white/[0.1] text-blue-600 dark:text-blue-400'
            }`}
            title="Direct Peer-to-Peer Bridge"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </div>
          <div className="h-px flex-1 md:h-12 md:w-px md:flex-none bg-gradient-to-r md:bg-gradient-to-b from-transparent via-slate-300 dark:via-white/[0.12] to-transparent" />
        </div>

        {/* RIGHT: Enter Friend's Code */}
        <div className="flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 dark:text-neutral-300">
              {isConnected ? 'Connect Another Device' : "Enter Friend's Code"}
            </span>
            <span className="text-[10px] font-mono font-medium text-slate-400 dark:text-neutral-500">
              6-CHAR ID
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div className="relative">
              <input
                type="text"
                value={friendCode}
                onChange={(e) => setFriendCode(sanitizeCode(e.target.value))}
                placeholder={isConnected ? 'ADD ANOTHER CODE' : 'E.G. A1B2C3'}
                aria-label="Friend's six-character code"
                aria-invalid={friendCode.length >= 6 && !isShareCode(friendCode)}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                onFocus={(e) => e.target.select()}
                disabled={isConnecting || !isReady}
                className="w-full bg-[#f8f9fc] dark:bg-[#07090f] border border-slate-300/85 dark:border-white/[0.1] focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-500/25 text-slate-900 dark:text-white font-mono text-center sm:text-left text-lg sm:text-xl font-extrabold tracking-[0.2em] uppercase rounded-2xl px-4 py-3 placeholder:text-slate-400/80 dark:placeholder:text-neutral-600 placeholder:tracking-widest placeholder:text-sm placeholder:font-semibold outline-none transition-all duration-200 disabled:opacity-40 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none"
              />
              {friendCode && !isConnecting && (
                <button
                  type="button"
                  onClick={() => setFriendCode('')}
                  aria-label="Clear code"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:text-neutral-500 dark:hover:text-neutral-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {friendCode.length >= 6 && !isShareCode(friendCode) && (
              <p className="text-xs text-rose-700 dark:text-rose-200" role="status">Use exactly six letters or digits.</p>
            )}
            <button
              type="submit"
              disabled={!isShareCode(friendCode) || isConnecting || !isReady}
              className="group/connect relative overflow-hidden w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 hover:from-blue-500 hover:via-sky-500 hover:to-cyan-400 text-white text-[13px] font-bold tracking-wide rounded-2xl px-4 py-3 border border-blue-400/40 shadow-[0_8px_20px_-4px_rgba(37,99,235,0.45),inset_0_1px_1px_rgba(255,255,255,0.35),inset_0_-2px_4px_rgba(0,0,0,0.12)] hover:shadow-[0_12px_26px_-4px_rgba(14,165,233,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none disabled:translate-y-0 cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 -translate-x-full group-hover/connect:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none"
              />

              {isConnecting ? (
                <Loader2 className="w-4 h-4 animate-spin relative z-10" />
              ) : (
                <Zap className="w-3.5 h-3.5 fill-current opacity-90 transition-transform duration-200 group-hover/connect:scale-110 group-hover/connect:-rotate-6 relative z-10" />
              )}

              <span className="relative z-10">
                {isConnecting ? 'Connecting...' : isConnected ? 'Connect Another Device' : 'Connect Now'}
              </span>

              {!isConnecting && (
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover/connect:translate-x-1 relative z-10" />
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Smooth QR Code Drawer */}
      <div id="invite-qr" className="qr-drawer" inert={!showQr} aria-hidden={!showQr}>
        <div className="min-h-0 overflow-hidden">
          <div className="qr-drawer-content mt-5 pt-5 border-t border-slate-200/80 dark:border-white/[0.07] flex flex-col items-center gap-3">
            <div className="relative group/qr">
              <div
                aria-hidden="true"
                className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-blue-500/20 to-cyan-400/20 blur-lg opacity-75 group-hover/qr:opacity-100 transition-opacity"
              />
              <div className="relative bg-white p-3.5 rounded-2xl shadow-lg border border-slate-200/90 dark:border-white/10 transition-transform duration-300 group-hover/qr:scale-[1.03]">
                <QRCodeSVG value={shareableUrl} size={148} level="M" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-600 dark:text-neutral-300 font-medium">
                Scan with phone camera to pair instantly
              </span>
              <button
                type="button"
                onClick={() => {
                  qrToggleRef.current?.focus({ preventScroll: true });
                  setShowQr(false);
                }}
                className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white flex items-center gap-1 transition-colors px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-white/[0.06] hover:bg-slate-300/70 dark:hover:bg-white/[0.12] cursor-pointer"
              >
                <X className="w-3 h-3" /> Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
