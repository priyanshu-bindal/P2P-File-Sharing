import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  Copy, 
  Check, 
  QrCode, 
  RefreshCw, 
  Link2, 
  ArrowRight,
  X
} from 'lucide-react';
import { sanitizeCode } from '../utils/formatters';
import { useCardSpotlight } from '../hooks/useCardSpotlight';

export function ConnectCard({
  myCode,
  isReady,
  connectionStatus,
  connectedPeers = [],
  shareableUrl,
  onConnect,
  onDisconnect,
  onDisconnectPeer,
  onRegenerateCode,
}) {
  const [friendCode, setFriendCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [isRotating, setIsRotating] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(myCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (_err) {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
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
    if (friendCode.trim()) {
      onConnect(friendCode);
      setFriendCode('');
    }
  };

  const isConnecting = connectionStatus === 'connecting';
  const spotlight = useCardSpotlight({ tilt: true, maxTilt: 1.5 });

  return (
    <div
      {...spotlight}
      className="aesthetic-card w-full bg-gradient-to-b from-[#f6f8fc] via-[#f4f6fa] to-[#eef1f7] dark:from-[#111118] dark:via-[#0c0c11] dark:to-[#09090d] border border-slate-300/80 dark:border-white/[0.12] rounded-2xl p-4 sm:p-6 shadow-[0_12px_32px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.16)] transition-all duration-300"
    >
      {/* Live Status Bar */}
      <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-200/80 dark:border-white/[0.06]">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
          Connection Status
        </span>

        {connectedPeers.length > 0 ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="relative flex h-2 w-2 items-center justify-center flex-shrink-0 mr-0.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-radar" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
            </div>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold mr-0.5">
              Connected ({connectedPeers.length}):
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {connectedPeers.map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-mono font-bold"
                >
                  <span>{code}</span>
                  {onDisconnectPeer && (
                    <button
                      type="button"
                      onClick={() => onDisconnectPeer(code)}
                      className="hover:text-rose-500 dark:hover:text-rose-400 p-0.5 rounded transition-colors cursor-pointer"
                      title={`Disconnect device ${code}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={onDisconnect}
              className="ml-1 text-[11px] underline text-slate-400 hover:text-rose-500 dark:text-neutral-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
              title="Disconnect all devices"
            >
              Disconnect All
            </button>
          </div>
        ) : isConnecting ? (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-medium transition-all animate-in fade-in duration-200 shadow-xs">
            <div className="relative flex h-2 w-2 items-center justify-center">
              <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-radar" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
            </div>
            <span>Connecting...</span>
            <button
              onClick={onDisconnect}
              className="ml-1 text-[11px] underline text-amber-700 dark:text-amber-200 hover:text-amber-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>{isReady ? 'Discoverable' : 'Initializing...'}</span>
          </div>
        )}
      </div>

      {/* Code & Connect Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Left: Your Code */}
        <div className="group flex flex-col justify-between bg-[#eaedf5]/85 dark:bg-[#14141c] border border-slate-300/75 dark:border-white/[0.08] hover:border-slate-400/70 dark:hover:border-violet-500/40 rounded-xl p-4 transition-all duration-300 shadow-xs dark:shadow-none hover:shadow-md dark:hover:shadow-violet-950/20 hover:-translate-y-0.5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium flex items-center gap-1.5">
                <span>Your Share Code</span>
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500 dark:bg-violet-500 animate-pulse" />
              </span>
              <button
                onClick={handleRegenerate}
                title="Generate fresh code"
                className="text-slate-400 hover:text-slate-700 dark:text-neutral-500 dark:hover:text-neutral-200 p-1 rounded-md transition-all duration-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] active:scale-90 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 transition-transform duration-500 ${isRotating ? 'rotate-180 text-blue-500 dark:text-violet-400' : ''}`} />
              </button>
            </div>

            {/* Glowing Hero Code Container */}
            <div className="flex items-center justify-between bg-gradient-to-r from-blue-500/[0.09] via-[#f4f6fa] to-sky-500/[0.07] dark:from-violet-950/40 dark:via-[#09090e] dark:to-cyan-950/25 border border-blue-500/30 dark:border-violet-500/40 rounded-xl px-4 py-3 transition-all shadow-xs dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]">
              <span className="font-mono text-2xl sm:text-3xl font-extrabold tracking-widest text-slate-900 dark:text-white select-all">
                {myCode}
              </span>
              <button
                onClick={handleCopyCode}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 text-white dark:from-white/[0.08] dark:to-white/[0.08] dark:hover:from-white/[0.14] dark:hover:to-white/[0.14] text-xs font-semibold transition-all duration-150 active:scale-95 shadow-sm shadow-blue-600/20 dark:shadow-none cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-white dark:text-emerald-400 animate-pop" />
                    <span className="text-white dark:text-emerald-400 font-semibold">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick share options */}
          <div className="flex gap-2 mt-3 pt-3 border-t border-slate-300/60 dark:border-neutral-800/70">
            <button
              onClick={handleCopyLink}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-[#dfe4ee] hover:bg-[#d4dbe8] dark:bg-neutral-800/90 dark:hover:bg-neutral-700 text-slate-700 dark:text-neutral-200 text-xs font-medium transition-all duration-150 active:scale-95 border border-slate-300/70 dark:border-transparent cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500 animate-pop" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">Link Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5 text-blue-500 dark:text-violet-400" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
            <button
              onClick={() => setShowQr((p) => !p)}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium transition-all duration-150 active:scale-95 cursor-pointer border ${
                showQr 
                  ? 'bg-blue-100/80 dark:bg-violet-600/30 text-blue-700 dark:text-violet-300 border-blue-300 dark:border-violet-500/40 shadow-sm' 
                  : 'bg-[#dfe4ee] hover:bg-[#d4dbe8] dark:bg-neutral-800/90 dark:hover:bg-neutral-700 text-slate-700 dark:text-neutral-200 border-slate-300/70 dark:border-transparent'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{showQr ? 'Hide' : 'QR'}</span>
            </button>
          </div>
        </div>

        {/* Right: Connect to peer */}
        <div className="group flex flex-col justify-between bg-[#eaedf5]/85 dark:bg-[#14141c] border border-slate-300/75 dark:border-white/[0.08] hover:border-slate-400/70 dark:hover:border-violet-500/40 rounded-xl p-4 transition-all duration-300 shadow-xs dark:shadow-none hover:shadow-md dark:hover:shadow-violet-950/20 hover:-translate-y-0.5">
          <div>
            <span className="text-xs text-slate-500 dark:text-neutral-400 font-medium block mb-1.5">
              {connectedPeers.length > 0 ? "Connect Another Device" : "Enter Friend's Code"}
            </span>
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <input
                type="text"
                value={friendCode}
                onChange={(e) => setFriendCode(sanitizeCode(e.target.value))}
                placeholder={connectedPeers.length > 0 ? "ADD ANOTHER CODE" : "6-LETTER CODE"}
                maxLength={8}
                disabled={isConnecting || !isReady}
                className="w-full bg-[#f6f8fc] dark:bg-[#08080a] border border-slate-300/80 dark:border-neutral-800 focus:border-blue-500 dark:focus:border-violet-500 focus:ring-1 focus:ring-blue-500/40 dark:focus:ring-violet-500/40 text-slate-900 dark:text-white font-mono text-center sm:text-left text-lg font-bold tracking-widest uppercase rounded-lg px-3.5 py-2 placeholder:text-slate-400 dark:placeholder:text-neutral-600 outline-none transition-all disabled:opacity-40 shadow-xs dark:shadow-none"
              />

              <button
                type="submit"
                disabled={!friendCode.trim() || isConnecting || !isReady}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 dark:from-violet-600 dark:to-indigo-600 dark:hover:from-violet-500 dark:hover:to-indigo-500 text-white text-xs font-semibold rounded-lg px-4 py-2.5 transition-all duration-150 active:scale-[0.98] shadow-md shadow-blue-600/20 dark:shadow-violet-600/20 disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none cursor-pointer"
              >
                <span>{isConnecting ? 'Connecting...' : connectedPeers.length > 0 ? '+ Connect Another Device' : 'Connect'}</span>
                {!isConnecting && <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />}
              </button>
            </form>
          </div>

          <div className="text-[11px] text-slate-400 dark:text-neutral-500 mt-2 text-center sm:text-left">
            Direct Peer-to-Peer • No uploads
          </div>
        </div>
      </div>

      {/* QR Code toggle with smooth entry animation */}
      {showQr && (
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-neutral-800 flex flex-col items-center gap-2.5 animate-in fade-in-0 zoom-in-95 duration-200">
          <div className="bg-white p-3.5 rounded-2xl shadow-lg border border-slate-200 dark:border-transparent transition-transform hover:scale-105 duration-200">
            <QRCodeSVG value={shareableUrl} size={150} level="M" />
          </div>
          <span className="text-xs text-slate-600 dark:text-neutral-300 font-medium">Scan with phone to auto-connect</span>
          <button
            onClick={() => setShowQr(false)}
            className="text-[11px] text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white flex items-center gap-1 transition-colors px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer"
          >
            <X className="w-3 h-3" /> Close
          </button>
        </div>
      )}
    </div>
  );
}
