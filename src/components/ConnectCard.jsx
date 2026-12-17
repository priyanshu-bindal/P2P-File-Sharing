import React, { useEffect, useRef, useState } from 'react';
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
  ChevronDown,
  ArrowLeftRight
} from 'lucide-react';
import { isShareCode } from '../utils/formatters';
import { pairingCode } from '../lib/pairing';
import { useCardSpotlight } from '../hooks/useCardSpotlight';

export const ConnectCard = React.memo(function ConnectCard({
  compact,
  myCode,
  isReady,
  pendingCodes,
  pairError,
  checking,
  clearPairError,
  connectedPeers = [],
  shareableUrl,
  isQrOpen = false,
  onToggleQr,
  onConnect,
  onDisconnect,
  onDisconnectPeer,
  onRegenerateCode,
}) {
  const [friendCode, setFriendCode] = useState(() => {
    const value = pairingCode(new URLSearchParams(location.search).get('code'));
    return isShareCode(value) ? value : '';
  });
  const [formatError, setFormatError] = useState(false);
  const feedback = formatError ? 'Enter exactly six digits.' : pairError;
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

  const handleCancelPairing = (event) => {
    // The same button can become a submit control during this click.
    event.preventDefault();
    // Leave established data channels alone when cancelling a new pairing.
    pendingCodes.forEach(onDisconnectPeer);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isReady || isConnecting || !isShareCode(friendCode)) return;
    submittedCode.current = friendCode;
    onConnect(friendCode);
  };

  const isConnected = connectedPeers.length > 0;
  const isConnecting = pendingCodes.length > 0;
  const [pairingOpen, setPairingOpen] = useState(false);
  const expanded = !compact || !isConnected || pairingOpen || isQrOpen;
  const previousCount = useRef(connectedPeers.length);
  useEffect(() => {
    if (connectedPeers.length > previousCount.current || !connectedPeers.length) setPairingOpen(false);
    previousCount.current = connectedPeers.length;
  }, [connectedPeers.length]);
  const isCodeComplete = isShareCode(friendCode);
  const formattedMyCode =
    myCode && myCode.length === 6 ? [myCode.slice(0, 3), myCode.slice(3, 6)] : [myCode || '------'];
  const spotlight = useCardSpotlight({ tilt: true, maxTilt: 1.5 });

  return (
    <div
      {...spotlight}
      className="pair-card aesthetic-card w-full bg-[#FFFFFF] dark:bg-gradient-to-b dark:from-[#10121a] dark:via-[#0b0d13] dark:to-[#08090e] border border-[#DCE3ED] dark:border-white/[0.11] rounded-3xl p-3.5 sm:px-5 sm:py-4 shadow-[0_10px_30px_rgba(17,24,39,0.05),0_1px_3px_rgba(17,24,39,0.04)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.12)] transition-all duration-300"
    >
      {compact && isConnected && (
        <button
          type="button"
          className="device-summary"
          aria-expanded={expanded}
          aria-controls="pair-options"
          aria-label={`Connected to ${connectedPeers.join(', ')}. Manage devices and share code`}
          onClick={() => setPairingOpen(!pairingOpen)}
        >
          <span className="flex items-center gap-2 text-[#059669] dark:text-emerald-400">
            <span className="size-2 rounded-full bg-current" />
            Connected
          </span>
          <span className="font-mono font-semibold">{connectedPeers[0]}</span>
          {connectedPeers.length > 1 && <span>+{connectedPeers.length - 1}</span>}
          <ChevronDown className="size-4" />
        </button>
      )}
      <div id="pair-options" inert={!expanded} className="md:contents">
        <div className="pair-body md:contents">
          {(!compact || !isReady) && (
            <div className="pair-heading md:relative md:z-[2] flex items-center justify-between gap-2.5 pb-2.5 mb-3 border-b border-[#DCE3ED] dark:border-white/[0.07]">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-[#EAF1FF] dark:bg-blue-500/15 border border-[#C7DAFF] dark:border-blue-400/20 flex items-center justify-center text-[#2563EB] dark:text-blue-400 flex-shrink-0">
                  <Radio className="w-3.5 h-3.5" />
                </div>
                <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[#111827] dark:text-neutral-100 truncate">
                  {compact ? 'Peer pairing' : 'Pair devices'}
                </h2>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {isConnected && !isConnecting ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/10 border border-[#A7F3D0] dark:border-emerald-500/25 text-[#059669] dark:text-emerald-300 text-[11.5px] font-medium">
                    <span className="relative flex h-2 w-2 items-center justify-center flex-shrink-0">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-[#059669] dark:bg-emerald-400 opacity-60 animate-radar" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-emerald-400" />
                    </span>
                    <span className="tabular-nums">
                      {connectedPeers.length} {connectedPeers.length === 1 ? 'device' : 'devices'}
                    </span>
                  </div>
                ) : isConnecting ? (
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11.5px] font-medium animate-in fade-in duration-200">
                    <span className="relative flex h-2 w-2 items-center justify-center">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-radar" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                    </span>
                    <span>{checking ? 'Checking...' : 'Connecting...'}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/10 border border-[#A7F3D0] dark:border-emerald-500/20 text-[11.5px] font-medium text-[#059669] dark:text-emerald-300">
                    <span className="relative flex h-2 w-2 items-center justify-center">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-[#059669]/60 dark:bg-emerald-400/70 animate-radar" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#059669] dark:bg-emerald-400" />
                    </span>
                    <span>{isReady ? 'Ready to pair' : 'Starting…'}</span>
                  </div>
                )}
              </div>
            </div>

          )}
          {/* Compact Two-Column Pairing Grid */}
          <div className="pair-grid relative md:z-[2] grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 md:gap-3.5 items-stretch">
            {/* LEFT: Share Your Code */}
            {!compact ? (
            <div className="share-code relative isolate flex flex-col justify-between gap-2 min-w-0">
              <svg aria-hidden="true" viewBox="0 0 180 180" className="absolute -z-10 -right-12 -top-6 w-48 pointer-events-none" fill="none" stroke="white">
                <g transform="rotate(-28 90 90)" opacity=".23" strokeWidth=".85" strokeDasharray="1 3" strokeLinecap="round">
                  <circle cx="90" cy="90" r="72" />
                  {[18, 36, 52, 65].map(rx => <ellipse key={rx} cx="90" cy="90" rx={rx} ry="72" />)}
                  {[-54,-36,-18,0,18,36,54].map(y => <ellipse key={y} cx="90" cy={90+y} rx={Math.sqrt(5184-y*y)} ry="8" />)}
                </g>
                <ellipse cx="90" cy="90" rx="88" ry="24" transform="rotate(-27 90 90)" opacity=".34" />
                <circle cx="123" cy="51" r="3" fill="white" />
              </svg>
              <div className="code-label flex items-center justify-between gap-2 min-h-[22px]">
                <span role={compact ? "heading" : undefined} aria-level={compact ? 2 : undefined} className="text-xs font-semibold text-white">Your share code</span>
                <button
                  type="button"
                  onClick={handleRegenerate}
                  title="Generate a new numeric code"
                  className="inline-flex items-center gap-1 text-xs font-medium text-white/90 hover:text-white"
                >
                  <RefreshCw className={`w-3 h-3 transition-transform duration-500 ${isRotating ? 'rotate-180 text-[#2563EB] dark:text-blue-400' : ''}`} />
                  <span>New</span>
                </button>
              </div>
              {/* Click-to-Copy Prominent Numeric Code Display */}
              <div
                onClick={handleCopyCode}
                role="button"
                tabIndex={0}
                aria-label={`Your share code is ${myCode || 'loading'}. Click to copy`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCopyCode();
                  }
                }}
                aria-live={compact ? "polite" : undefined}
                title="Click to copy your 6-digit code"
                className="group/code flex w-fit max-w-full items-center gap-3 rounded-lg text-white focus-visible:outline-2"
              >
                <span className="inline-flex gap-3 font-mono text-[clamp(26px,8vw,34px)] leading-tight font-bold tracking-[.06em] select-text">
                  {formattedMyCode.map((chunk, idx) => <span key={idx}>{chunk}</span>)}
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-white/15 group-hover/code:bg-white/30 transition-colors" title={copiedCode ? 'Copied' : 'Copy code'}>
                  {copiedCode ? <Check size={17} /> : <Copy size={15} />}
                  <span className="sr-only" aria-live="polite">{copiedCode ? 'Copied' : 'Copy'}</span>
                </span>
              </div>
              {/* Secondary Share Actions */}
              <div className="share-actions grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  aria-live={compact ? "polite" : undefined}
                  onClick={handleCopyLink}
                  className="ticket-action"
                >
                  {copiedLink ? (
                    <>
                    <Check size={16} /> Link copied
                    </>
                  ) : (
                    <>
                    <Link2 size={16} />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-qr-toggle="true"
                  aria-expanded={isQrOpen}
                  aria-controls="invite-qr"
                  onClick={onToggleQr}
                  className="ticket-action aria-expanded:bg-white/30"
                >
                  <QrCode size={16} />
                  <span>{isQrOpen ? 'Hide' : compact ? 'QR code' : 'QR'}</span>
                </button>
              </div>
            </div>
            ) : (
            <div className="share-code flex flex-col justify-between gap-2 min-w-0">
              <div className="code-label flex items-center justify-between gap-2 min-h-[22px]">
                <span role={compact ? "heading" : undefined} aria-level={compact ? 2 : undefined} className="text-xs font-medium text-[#111827] dark:text-neutral-200 flex items-center gap-1.5">
                  <span>Your share code</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB] dark:bg-blue-400 animate-pulse" />
                </span>
                <button
                  type="button"
                  onClick={handleRegenerate}
                  title="Generate a new numeric code"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium text-[#64748B] hover:text-[#2563EB] dark:text-neutral-400 dark:hover:text-blue-300 hover:bg-[#EAF1FF] dark:hover:bg-blue-500/10 transition-all duration-200 active:scale-95 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 transition-transform duration-500 ${isRotating ? 'rotate-180 text-[#2563EB] dark:text-blue-400' : ''}`} />
                  <span>New</span>
                </button>
              </div>

              {/* Click-to-Copy Prominent Numeric Code Display */}
              <div
                onClick={handleCopyCode}
                role="button"
                tabIndex={0}
                aria-label={`Your share code is ${myCode || 'loading'}. Click to copy`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCopyCode();
                  }
                }}
                aria-live={compact ? "polite" : undefined}
                title="Click to copy your 6-digit code"
                className="group/code relative overflow-hidden h-12 flex items-center justify-between gap-2.5 bg-[#EAF1FF] dark:bg-[#07090f] border border-[#C5D8FF] dark:border-blue-500/30 hover:border-[#2563EB]/60 dark:hover:border-blue-400/55 rounded-2xl px-3.5 transition-all duration-300 shadow-[inset_0_1px_2px_rgba(37,99,235,0.06)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.06),0_0_24px_-8px_rgba(37,99,235,0.25)] hover:shadow-[0_6px_18px_-6px_rgba(37,99,235,0.2)] cursor-pointer select-none"
              >
                <div
                  aria-hidden="true"
                  className="hidden dark:block absolute inset-0 bg-gradient-to-r from-blue-600/[0.12] via-transparent to-cyan-500/[0.08] pointer-events-none"
                />

                <span className="relative z-10 inline-flex items-center gap-2 font-mono tabular-nums text-[22px] sm:text-2xl font-bold tracking-[0.14em] text-[#111827] dark:text-white transition-transform duration-200 group-hover/code:translate-x-0.5 select-text">
                  {formattedMyCode.map((chunk, idx) => (
                    <span key={idx}>{chunk}</span>
                  ))}
                </span>

                <span
                  className={`relative z-10 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-semibold transition-all duration-300 flex-shrink-0 ${
                    copiedCode
                      ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-400/30 shadow-[0_2px_8px_rgba(5,150,105,0.12)] dark:shadow-[0_4px_16px_-2px_rgba(16,185,129,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)] scale-[1.02]'
                      : 'bg-[#FFFFFF] dark:bg-white/[0.08] dark:group-hover/code:bg-white/[0.15] text-[#111827] dark:text-white border border-[#DCE3ED] dark:border-white/15 dark:ring-1 dark:ring-white/10 shadow-[0_1px_3px_rgba(17,24,39,0.08)] dark:shadow-[0_4px_16px_-4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.18)]'
                  }`}
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 animate-pop" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#64748B] group-hover/code:text-[#2563EB] dark:text-slate-200 dark:group-hover/code:text-white transition-colors" />
                      <span>Copy</span>
                    </>
                  )}
                </span>
              </div>

              {/* Secondary Share Actions */}
              <div className="share-actions grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  aria-live={compact ? "polite" : undefined}
                  onClick={handleCopyLink}
                  className="group/link h-10 flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-[#F5F7FB] hover:bg-[#EAF1FF] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] text-[#111827] dark:text-neutral-100 dark:hover:text-white text-[13px] font-semibold transition-all duration-200 active:scale-[0.98] border border-[#DCE3ED] hover:border-[#2563EB]/35 dark:border-white/15 dark:ring-1 dark:ring-white/10 shadow-[0_1px_2px_rgba(17,24,39,0.04)] dark:shadow-[0_4px_16px_-4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.14)] cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#059669] dark:text-emerald-400 animate-pop" />
                      <span className="text-[#059669] dark:text-emerald-300">Link copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5 text-[#64748B] group-hover/link:text-[#2563EB] dark:text-slate-300 dark:group-hover/link:text-white transition-colors" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-qr-toggle="true"
                  aria-expanded={isQrOpen}
                  aria-controls="invite-qr"
                  onClick={onToggleQr}
                  className={`h-10 min-w-[78px] flex items-center justify-center gap-1.5 px-3.5 rounded-xl text-[13px] font-semibold transition-all duration-200 active:scale-[0.98] cursor-pointer border ${
                    isQrOpen
                      ? 'bg-[#111827] text-white border-[#111827] shadow-[0_2px_8px_rgba(17,24,39,0.16)] dark:bg-white/20 dark:border-white/30'
                      : 'bg-[#F5F7FB] hover:bg-[#EAF1FF] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] text-[#111827] dark:text-neutral-100 dark:hover:text-white border-[#DCE3ED] hover:border-[#2563EB]/35 dark:border-white/15 dark:ring-1 dark:ring-white/10 shadow-[0_1px_2px_rgba(17,24,39,0.04)] dark:shadow-[0_4px_16px_-4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.14)]'
                  }`}
                >
                  <QrCode className={`w-3.5 h-3.5 ${isQrOpen ? '' : 'text-[#64748B] dark:text-slate-300'}`} />
                  <span>{isQrOpen ? 'Hide' : compact ? 'QR code' : 'QR'}</span>
                </button>
              </div>
            </div>

            )}

            {/* CENTER: P2P Bridge Divider */}
            <div className="hidden md:flex md:flex-col items-center justify-center gap-2 md:px-0.5">
              <div className="h-px flex-1 md:h-12 md:w-px md:flex-none bg-gradient-to-r md:bg-gradient-to-b from-transparent via-[#DCE3ED] dark:via-white/[0.12] to-transparent" />
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all duration-300 ${
                  isConnected
                    ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/40 text-[#059669] dark:text-emerald-400 shadow-[0_0_14px_rgba(5,150,105,0.18)]'
                    : isConnecting
                    ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/40 text-amber-600 dark:text-amber-400 animate-pulse'
                    : 'bg-[#F5F7FB] dark:bg-white/[0.05] border-[#DCE3ED] dark:border-white/[0.1] text-[#2563EB] dark:text-blue-400'
                }`}
                title="Direct peer-to-peer connection"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </div>
              <div className="h-px flex-1 md:h-12 md:w-px md:flex-none bg-gradient-to-r md:bg-gradient-to-b from-transparent via-[#DCE3ED] dark:via-white/[0.12] to-transparent" />
            </div>

            {/* RIGHT: Connect to Peer */}
            <form onSubmit={handleSubmit} className="flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center justify-between gap-2 min-h-[22px]">
                <label htmlFor="peer-code-input" className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {isConnected ? 'Add another device' : 'Connect to a peer'}
                </label>
                {friendCode && !isConnecting ? (
                  <button type="button" className="text-xs text-blue-600 dark:text-blue-300 hover:underline"
                    onClick={() => {
                      clearPairError();
                      setFormatError(false);
                      setFriendCode('');
                      document.getElementById('peer-code-input')?.focus();
                    }}>Clear</button>
                ) : (
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{friendCode.length}/6 digits</span>
                )}
              </div>

              <div className="relative">
                <div aria-hidden="true" className="peer-slots">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className={friendCode[i] ? 'filled' : i === friendCode.length ? 'next' : ''}>
                      {friendCode[i] ? <b key={friendCode[i]}>{friendCode[i]}</b> : <i />}
                    </span>
                  ))}
                </div>
                <input
                  id="peer-code-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={friendCode}
                  onChange={(e) => {
                    const value = pairingCode(e.target.value);
                    clearPairError();
                    const valid = /^\d{0,6}$/.test(value);
                    setFormatError(!valid);
                    setFriendCode(valid ? value : '');
                  }}
                  placeholder={compact ? '6-digit code' : isConnected ? 'Add 6-digit code' : 'Enter 6-digit code'}
                  aria-label="6-digit peer share code"
                  aria-invalid={!!feedback}
                  aria-describedby={feedback || isConnecting ? 'pair-feedback' : undefined}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  onBlur={() => { if (friendCode && !isCodeComplete) setFormatError(true); }}
                  onFocus={(e) => e.target.select()}
                  disabled={isConnecting || !isReady}
                  className="w-full h-12 bg-[#F5F7FB] focus:bg-[#FFFFFF] dark:bg-[#07090f] dark:focus:bg-[#07090f] border border-[#DCE3ED] dark:border-white/[0.1] focus:border-[#2563EB] dark:focus:border-blue-400 focus:ring-2 focus:ring-[#2563EB]/15 dark:focus:ring-blue-500/25 text-[#111827] dark:text-white font-mono tabular-nums text-center sm:text-left text-lg sm:text-xl font-bold tracking-[0.2em] rounded-2xl px-3.5 pr-9 placeholder:font-sans placeholder:text-[13px] placeholder:font-medium placeholder:tracking-[-0.01em] placeholder:text-[#64748B]/75 dark:placeholder:text-neutral-400/65 outline-none transition-all duration-200 disabled:opacity-40 shadow-[inset_0_1px_2px_rgba(17,24,39,0.03)] dark:shadow-none"
                />
              </div>

              {(feedback || isConnecting) && (
                <p id="pair-feedback" role="status" className={feedback ? 'text-xs text-rose-600 dark:text-rose-400' : 'text-xs text-blue-600 dark:text-blue-300'}>
                  {feedback || (checking ? 'Checking code…' : 'Connecting securely...')}
                </p>
              )}
              {isConnecting ? (
                <button type="button" className="cancel-pair flex items-center gap-2 text-sm font-semibold" onClick={handleCancelPairing}>
                  <Loader2 className="size-4 animate-spin" />
                  Cancel
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!isCodeComplete || isConnecting || !isReady}
                  className="group/connect relative overflow-hidden w-full h-10 flex items-center justify-center gap-2 bg-gradient-to-r from-[#2563EB] to-[#087DAF] hover:from-[#1D4ED8] hover:to-[#076C98] dark:from-blue-600 dark:via-blue-500 dark:to-sky-500 dark:hover:from-blue-500 dark:hover:via-sky-500 dark:hover:to-cyan-400 text-white text-[13px] font-semibold tracking-[0.01em] rounded-xl px-4 border border-[#2563EB]/25 dark:border-blue-400/40 shadow-[0_6px_18px_-4px_rgba(37,99,235,0.4)] dark:shadow-[0_8px_20px_-4px_rgba(37,99,235,0.45),inset_0_1px_1px_rgba(255,255,255,0.35),inset_0_-2px_4px_rgba(0,0,0,0.12)] hover:shadow-[0_10px_22px_-4px_rgba(8,125,175,0.45)] dark:hover:shadow-[0_12px_26px_-4px_rgba(14,165,233,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 disabled:opacity-45 disabled:pointer-events-none disabled:shadow-none disabled:translate-y-0 cursor-pointer"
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
                    {isConnecting ? 'Connecting…' : isConnected ? 'Add device' : 'Connect'}
                  </span>

                  {!isConnecting && (
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover/connect:translate-x-1 relative z-10" />
                  )}
                </button>
              )}
            </form>
          </div>

          {/* Connected Devices Strip */}
          {isConnected && (
            <div className="peer-strip md:relative md:z-[2] mt-3 pt-2.5 border-t border-[#DCE3ED] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2 animate-card-enter">
              {(!compact || connectedPeers.length > 1) && <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-xs font-medium text-[#64748B] dark:text-neutral-400">
                  Connected
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {connectedPeers.map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1.5 h-7 pl-2.5 pr-1 rounded-full bg-[#F5F7FB] dark:bg-white/[0.06] border border-[#DCE3ED] dark:border-white/[0.1] text-[#111827] dark:text-neutral-100 text-xs font-mono tabular-nums font-semibold shadow-xs animate-pop"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-emerald-400 flex-shrink-0" />
                      <span>{code}</span>
                      {onDisconnectPeer && (
                        <button
                          type="button"
                          onClick={() => onDisconnectPeer(code)}
                          className="w-5 h-5 flex items-center justify-center text-[#64748B] hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 rounded-full hover:bg-rose-500/10 transition-colors cursor-pointer"
                          aria-label={`Disconnect ${code}`}
                          title={`Disconnect ${code}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>}

              <button
                type="button"
                onClick={onDisconnect}
                className="text-xs font-medium text-[#64748B] hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400 px-2.5 py-1 rounded-full hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Disconnect all devices"
              >
                {connectedPeers.length > 1 ? 'Disconnect all' : 'Disconnect'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
