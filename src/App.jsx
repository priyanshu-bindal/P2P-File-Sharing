import React, { useState, useEffect } from 'react';
import { LiquiGlass, LiquiThemeProvider } from '@liqui-design/glass';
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
  ClipboardType
} from 'lucide-react';
import './App.css';

// Floating Robot Mascot Emblem
function SixdropLogo({ className = "w-[78px] h-[78px] sm:w-[108px] sm:h-[108px] md:w-[138px] md:h-[138px]" }) {
  return (
    <img
      src="/mascot.png"
      alt="Sixdrop Robot Mascot"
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
    <LiquiThemeProvider theme={{ glass: { frost: 0.35 } }}>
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

      {/* Top Floating Liquid Glass Navbar: True optical refraction in Chromium, frosted fallback in Safari/Firefox */}
      <header className="sticky top-4 sm:top-6 z-40 w-full px-4 sm:px-8 flex justify-center pointer-events-none">
        <div className="pointer-events-auto relative w-full max-w-4xl">
          {/* Living Mascot (Far Left, Overlapping Navbar Boundary outside LiquiGlass clip) */}
          <div className="mascot-trigger absolute -left-5 sm:-left-8 md:-left-10 top-1/2 -translate-y-1/2 z-30 flex items-center justify-center pointer-events-auto cursor-default select-none">
            {/* Soft cyan-blue ambient aura behind mascot */}
            <div
              aria-hidden="true"
              className="absolute inset-2 rounded-full bg-gradient-to-tr from-cyan-400/25 via-blue-500/25 to-sky-400/20 blur-xl animate-glow-breathe pointer-events-none"
            />
            <div className="animate-mascot-float">
              <div className="mascot-interactive">
                <SixdropLogo />
              </div>
            </div>
          </div>

          <LiquiGlass
            radius={28}
            refraction={42}
            bezel={14}
            blur={2}
            frost={0.35}
            saturation={1.25}
            elevated
            className="w-full"
            contentClassName="w-full px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2 lq-nest [--lq-inset:8px] [--lq-item-h:32px]"
          >
            {/* Branding */}
            <div className="group/brand relative pl-[58px] sm:pl-[82px] md:pl-[104px] select-none flex flex-col justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[52px] sm:left-[76px] md:left-[98px] -inset-y-1 right-0 rounded-full bg-gradient-to-r from-cyan-400/0 via-sky-400/15 to-indigo-400/0 opacity-0 group-hover/brand:opacity-100 blur-md transition-opacity duration-300"
              />
              <div className="relative flex items-center gap-1.5">
                <span className="text-[16px] sm:text-[19px] font-extrabold tracking-[-0.03em] leading-none text-slate-900 dark:text-white dark:drop-shadow-[0_1px_10px_rgba(255,255,255,0.18)] transition-transform duration-300 group-hover/brand:translate-x-0.5">
                  Six
                  <span className="bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-600 dark:from-cyan-300 dark:via-sky-400 dark:to-indigo-400 bg-clip-text text-transparent animate-brand-gradient drop-shadow-[0_2px_10px_rgba(14,165,233,0.22)] dark:drop-shadow-[0_0_14px_rgba(56,189,248,0.45)]">
                    drop
                  </span>
                </span>
              </div>
              <p className="relative mt-1 hidden sm:flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-sky-200/75 leading-none">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-gradient-to-tr from-blue-500 to-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
                <span>P2P Direct Transfer</span>
              </p>
            </div>

            {/* Interactive Actions (Right) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Live Device Status Pill */}
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--lq-control)] border border-[var(--lq-control-rim)] text-[11px] font-medium text-slate-700 dark:text-neutral-200 shadow-xs transition-all">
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
                    ? 'Ready to share'
                    : 'Initializing...'}
                </span>
              </div>

              <span className="hidden sm:block h-4 w-px bg-slate-400/30 dark:bg-white/15 mx-0.5" />

              {/* Interactive Share / Invite Action */}
              <button
                type="button"
                onClick={handleCopyInvite}
                className="group/btn relative overflow-hidden flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/80 hover:bg-white dark:bg-white/[0.1] dark:hover:bg-white/[0.18] text-slate-700 hover:text-slate-900 dark:text-white dark:hover:text-white border border-white/85 dark:border-white/20 ring-1 ring-slate-200/60 dark:ring-white/10 text-xs font-semibold transition-all duration-200 active:scale-95 shadow-[0_2px_10px_-2px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)] dark:shadow-[0_2px_10px_-2px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.18)] cursor-pointer"
                title="Copy auto-connect invite link"
              >
                {copiedInvite ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-pop" />
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-slate-500 group-hover/btn:text-slate-800 dark:text-slate-200 dark:group-hover/btn:text-white transition-all duration-200 group-hover/btn:-rotate-12" />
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
          </LiquiGlass>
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
          <div key="tab-files" className="space-y-5 animate-tab-enter">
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
          <div key="tab-text" className="animate-tab-enter">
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

      </main>

      {/* 4. SEO & About Section (Below the Fold) */}
      <SeoContent />

      {/* Footer */}
      <footer className="relative z-10 py-4 text-center text-[11px] text-slate-600 dark:text-neutral-600 border-t border-slate-300/70 dark:border-white/[0.04]">
        Files & text never touch a server • Direct Peer-to-Peer Transfer
      </footer>
    </div>
    </LiquiThemeProvider>
  );
}
