import React, { useState, useEffect } from 'react';
import { usePeer } from './hooks/usePeer';
import { ConnectCard } from './components/ConnectCard';
import { DropZone } from './components/DropZone';
import { TransferList } from './components/TransferList';
import { TextShare } from './components/TextShare';
import { AnimatedThemeToggler } from './components/AnimatedThemeToggler';
import { SeoContent } from './components/SeoContent';
import { 
  AlertTriangle, 
  X, 
  Share2, 
  Check, 
  Files, 
  ClipboardType,
  Copy
} from 'lucide-react';
import './App.css';

// Floating Robot Mascot Emblem
function BeamDropLogo({ className = "w-[78px] h-[78px] sm:w-[108px] sm:h-[108px] md:w-[138px] md:h-[138px]" }) {
  return (
    <img
      src="/mascot.png"
      alt="BeamDrop Robot Mascot"
      draggable={false}
      className={`${className} object-contain select-none pointer-events-none`}
    />
  );
}

export default function App() {
  const {
    myCode,
    isReady,
    connectionStatus,
    connectedPeers = [],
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
  } = usePeer();

  // Active section tab: 'files' or 'text'
  const [activeTab, setActiveTab] = useState('files');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedNavCode, setCopiedNavCode] = useState(false);

  // Theme Management (light/dark with persistent state)
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved === 'light' || saved === 'dark') return saved;
      return 'dark'; // Dark theme default
    }
    return 'dark';
  });

  // Sync theme to DOM on every theme state change.
  // The view transition callback uses flushSync so this effect fires
  // inside the transition's DOM-update phase — which is exactly right.
  useEffect(() => {
    const root = document.documentElement;
    const metaThemeColor = document.getElementById('theme-color-meta');
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      if (metaThemeColor) metaThemeColor.setAttribute('content', '#050505');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
      if (metaThemeColor) metaThemeColor.setAttribute('content', '#e8ebf2');
    }
    try {
      localStorage.setItem('theme', theme);
    } catch (_) {
      // ignore
    }
  }, [theme]);

  // Auto-dismiss warning pill after 4.5 seconds
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => {
      clearError();
    }, 4500);
    return () => clearTimeout(timer);
  }, [error, clearError]);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch (_err) {
      // ignore
    }
  };

  const handleCopyNavCode = async () => {
    if (!myCode) return;
    try {
      await navigator.clipboard.writeText(myCode);
      setCopiedNavCode(true);
      setTimeout(() => setCopiedNavCode(false), 1800);
    } catch (_err) {
      // ignore
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'text') {
      resetUnreadTextCount();
    }
  };

  const isConnected = connectionStatus === 'connected';
  const isConnecting = connectionStatus === 'connecting';
  const activeTransfersCount = transfers.filter((t) => t.status === 'sending' || t.status === 'receiving').length;

  return (
    <div className="min-h-screen bg-[#e8ebf2] dark:bg-[#050505] text-slate-900 dark:text-white flex flex-col">
      {/* Subtle ambient lighting with GPU-accelerated radial gradients (silky smooth on low-end devices) */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div 
          className="absolute top-[-10%] left-[15%] w-[550px] h-[550px] rounded-full animate-glow-breathe"
          style={{
            background: 'radial-gradient(circle, rgba(37, 99, 235, 0.08) 0%, rgba(14, 165, 233, 0.02) 40%, transparent 70%)',
            transform: 'translate3d(0, 0, 0)',
          }}
        />
        <div 
          className="absolute bottom-[-10%] right-[15%] w-[500px] h-[500px] rounded-full animate-glow-breathe"
          style={{
            background: 'radial-gradient(circle, rgba(6, 182, 212, 0.06) 0%, rgba(6, 182, 212, 0.015) 40%, transparent 70%)',
            animationDelay: '4s',
            transform: 'translate3d(0, 0, 0)',
          }}
        />
      </div>

      {/* Top Floating 3D Glassy Navbar: Fully rounded, compact, floating with smooth depth */}
      <header className="sticky top-4 sm:top-6 z-40 w-full px-4 sm:px-8 flex justify-center pointer-events-none">
        <div className="pointer-events-auto floating-glass-navbar w-full max-w-4xl px-3.5 sm:px-5 py-2 rounded-2xl sm:rounded-full flex items-center justify-between gap-2
          bg-[#f5f7fb]/90 dark:bg-[#0c0c12]/85
          border border-slate-300/80 dark:border-white/[0.12]
          shadow-[0_12px_32px_-6px_rgba(15,23,42,0.09),0_4px_12px_-2px_rgba(15,23,42,0.05),inset_0_1px_1px_0_rgba(255,255,255,0.75),inset_0_-1px_1px_0_rgba(15,23,42,0.04)]
          dark:shadow-[0_16px_40px_-8px_rgba(0,0,0,0.7),0_4px_16px_-2px_rgba(0,0,0,0.5),inset_0_1px_1px_0_rgba(255,255,255,0.2),inset_0_-1px_1px_0_rgba(0,0,0,0.5)]
          hover:shadow-[0_18px_42px_-8px_rgba(37,99,235,0.12),0_4px_14px_-2px_rgba(15,23,42,0.06),inset_0_1px_1px_0_rgba(255,255,255,0.85)]
          dark:hover:shadow-[0_24px_56px_-10px_rgba(0,0,0,0.85),inset_0_1px_1px_0_rgba(255,255,255,0.26)]
          hover:border-blue-300/80 dark:hover:border-white/[0.2]">

          {/* Living Mascot (Far Left, Overlapping Navbar Boundary) + Branding */}
          <div className="mascot-trigger relative flex items-center cursor-default select-none">
            <div className="absolute -left-5 sm:-left-8 md:-left-10 top-1/2 -translate-y-1/2 z-30 flex items-center justify-center pointer-events-auto">
              {/* Soft cyan-blue ambient aura behind mascot */}
              <div
                aria-hidden="true"
                className="absolute inset-2 rounded-full bg-gradient-to-tr from-cyan-400/25 via-blue-500/25 to-sky-400/20 blur-xl animate-glow-breathe pointer-events-none"
              />
              <div className="animate-mascot-float">
                <div className="mascot-interactive">
                  <BeamDropLogo />
                </div>
              </div>
            </div>

            <div className="pl-[58px] sm:pl-[82px] md:pl-[104px]">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight block">
                Beam<span className="bg-gradient-to-r from-blue-600 to-sky-500 dark:from-blue-400 dark:to-cyan-400 bg-clip-text text-transparent">Drop</span>
              </span>
              <p className="text-[10px] text-slate-500 dark:text-neutral-400 font-medium leading-none hidden sm:block tracking-wide">
                P2P Direct Transfer
              </p>
            </div>
          </div>

          {/* Center Quick Room ID Pill (Desktop) */}
          {isReady && myCode && (
            <div className="hidden md:flex items-center p-1 rounded-full bg-[#e6eaf3]/90 dark:bg-white/[0.04] border border-slate-300/75 dark:border-white/[0.08] shadow-inner">
              <button
                type="button"
                onClick={handleCopyNavCode}
                title="Copy your share code"
                className="group/code flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#f8f9fc] hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border border-slate-300/70 dark:border-white/[0.08] text-[11px] font-mono font-bold tracking-wider text-slate-800 dark:text-white transition-all active:scale-95 shadow-xs cursor-pointer"
              >
                <span className="text-blue-600 dark:text-blue-400">#</span>
                <span>{myCode}</span>
                {copiedNavCode ? (
                  <Check className="w-3 h-3 text-emerald-500 animate-pop" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400 group-hover/code:text-blue-600 dark:text-neutral-400 dark:group-hover/code:text-sky-300 transition-colors" />
                )}
              </button>
            </div>
          )}

          {/* Interactive Actions (Right) */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Live Device Status Pill */}
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#e6eaf3]/90 dark:bg-white/[0.05] border border-slate-300/75 dark:border-white/[0.08] text-[11px] font-medium text-slate-700 dark:text-neutral-300 shadow-xs transition-all hover:bg-[#dce1ec] dark:hover:bg-white/[0.08]">
              <div className="relative flex h-2 w-2 items-center justify-center">
                {isConnected ? (
                  <>
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-radar" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                  </>
                ) : isConnecting ? (
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                ) : (
                  <>
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/50 opacity-60 animate-radar" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                  </>
                )}
              </div>
              <span>
                {isConnected 
                  ? connectedPeers.length === 1
                    ? `Paired: ${connectedPeers[0]}`
                    : `${connectedPeers.length} Connected`
                  : isConnecting 
                  ? 'Connecting...' 
                  : isReady 
                  ? 'Discoverable' 
                  : 'Initializing...'}
              </span>
            </div>

            <span className="hidden sm:block h-4 w-px bg-slate-300/70 dark:bg-white/[0.1] mx-0.5" />

            {/* Interactive Share / Invite Action */}
            <button
              type="button"
              onClick={handleCopyInvite}
              className="group/btn relative overflow-hidden flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-500 hover:to-sky-400 text-white dark:from-blue-600/30 dark:to-sky-500/30 dark:hover:from-blue-600/45 dark:hover:to-sky-500/45 dark:text-blue-200 dark:hover:text-white border border-blue-500/40 dark:border-blue-500/35 text-xs font-semibold transition-all duration-200 active:scale-95 shadow-sm shadow-blue-600/25 dark:shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 dark:hover:shadow-blue-600/30 cursor-pointer"
              title="Copy auto-connect invite link"
            >
              {copiedInvite ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white dark:text-emerald-400 animate-pop" />
                  <span className="font-semibold">Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:-rotate-12" />
                  <span className="hidden xs:inline">Invite Friend</span>
                  <span className="xs:hidden">Invite</span>
                </>
              )}
            </button>

            {/* Theme Toggler */}
            <AnimatedThemeToggler
              theme={theme}
              onThemeChange={setTheme}
            />
          </div>
        </div>
      </header>

      {/* Main Workspace (Centered) */}
      <main className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 flex flex-col gap-5 sm:gap-6">
        {/* Compact Error Pill */}
        {error && (
          <div
            role="alert"
            className="mx-auto w-fit max-w-full bg-rose-50/95 dark:bg-rose-950/50 border border-rose-300/80 dark:border-rose-500/30 text-rose-700 dark:text-rose-200 pl-2.5 pr-1.5 py-1 rounded-full flex items-center gap-2 text-[11px] sm:text-xs font-medium shadow-sm backdrop-blur-md animate-in fade-in slide-in-from-top-1 duration-200"
          >
            <span className="w-5 h-5 rounded-full bg-rose-500/15 dark:bg-rose-500/20 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
            </span>
            <span className="leading-snug">{error}</span>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss warning"
              className="text-rose-500 hover:text-rose-700 dark:text-rose-300/75 dark:hover:text-rose-100 p-1 rounded-full hover:bg-rose-200/60 dark:hover:bg-rose-500/25 transition-colors flex-shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* 1. Connect Card: Pair device or enter friend's code */}
        <ConnectCard
          myCode={myCode}
          isReady={isReady}
          connectionStatus={connectionStatus}
          connectedPeers={connectedPeers}
          connectedPeerCode={connectedPeerCode}
          shareableUrl={shareableUrl}
          onConnect={connectToPeer}
          onDisconnect={disconnect}
          onDisconnectPeer={disconnectPeer}
          onRegenerateCode={regenerateCode}
        />

        {/* 2. Mode Selector: Files vs Text & Clipboard (Compact 3D Glassy Segmented Capsule) */}
        <div className="flex justify-center -my-0.5">
          <div className="relative inline-grid grid-cols-2 p-1 rounded-full bg-[#d4dae6] dark:bg-[#0a0a10] border border-slate-300/90 dark:border-white/[0.08] shadow-inner backdrop-blur-md max-w-md w-full sm:w-auto">
            {/* Smooth Animated Sliding Indicator Capsule (GPU Composited) */}
            <span
              className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#f8f9fc] dark:bg-[#1c1c28] border border-blue-400/50 dark:border-white/[0.16] shadow-[0_2px_8px_rgba(15,23,42,0.1),0_1px_3px_rgba(37,99,235,0.14)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.18)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none will-change-transform"
              style={{
                transform: activeTab === 'files' ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
                backfaceVisibility: 'hidden',
              }}
            />

            <button
              type="button"
              onClick={() => handleTabChange('files')}
              className={`relative z-10 flex items-center justify-center gap-2 py-2 px-4 sm:px-6 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer select-none active:scale-95 ${
                activeTab === 'files'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
              }`}
            >
              <Files className={`w-3.5 h-3.5 transition-transform duration-200 ${activeTab === 'files' ? 'scale-110 text-blue-600 dark:text-blue-400' : ''}`} />
              <span className="truncate">Files Transfer</span>
              {activeTransfersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 leading-none">
                  {activeTransfersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('text')}
              className={`relative z-10 flex items-center justify-center gap-2 py-2 px-4 sm:px-6 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer select-none active:scale-95 ${
                activeTab === 'text'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-neutral-200'
              }`}
            >
              <ClipboardType className={`w-3.5 h-3.5 transition-transform duration-200 ${activeTab === 'text' ? 'scale-110 text-emerald-600 dark:text-emerald-400' : ''}`} />
              <span className="truncate">Text & Clipboard</span>
              {unreadTextCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-white animate-pulse leading-none shadow-xs shadow-emerald-500/30">
                  {unreadTextCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 3. Tab Content */}
        {activeTab === 'files' ? (
          <div className="space-y-5 animate-in fade-in-50 duration-200">
            {/* File Drop Section */}
            <DropZone
              isConnected={isConnected}
              connectedPeersCount={connectedPeers.length}
              onSendFiles={sendFiles}
            />

            {/* Transfers Section */}
            <TransferList
              transfers={transfers}
              onCancelTransfer={cancelTransfer}
              onClearCompleted={clearCompletedTransfers}
              onRemoveTransfer={removeTransfer}
            />
          </div>
        ) : (
          <div className="animate-in fade-in-50 duration-200">
            {/* Text & Clipboard Share Section */}
            <TextShare
              isConnected={isConnected}
              connectedPeersCount={connectedPeers.length}
              messages={messages}
              onSendText={sendText}
              onClearMessages={clearMessages}
              onRemoveMessage={removeMessage}
            />
          </div>
        )}

        {/* 4. SEO & About Section (Below the Fold) */}
        <SeoContent />
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-4 text-center text-[11px] text-slate-600 dark:text-neutral-600 border-t border-slate-300/70 dark:border-white/[0.04]">
        Files & text never touch a server • Direct Peer-to-Peer Transfer
      </footer>
    </div>
  );
}
