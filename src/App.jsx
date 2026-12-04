import React, { useState, useLayoutEffect } from 'react';
import { useMobileLayout } from './hooks/useMobileLayout';
import { usePeer } from './hooks/usePeer';
import { Navbar } from './components/Navbar';
import { ConnectCard } from './components/ConnectCard';
import { DropZone } from './components/DropZone';
import { TransferList } from './components/TransferList';
import { TextShare } from './components/TextShare';
import { SeoContent } from './components/SeoContent';
import { Footer } from './components/Footer';
import { ScrollAwareMascot } from './components/ScrollAwareMascot';
import { DynamicAmbientBackground } from './components/DynamicAmbientBackground';
import { 
  AlertTriangle, 
  X, 
  Files, 
  ClipboardType
} from 'lucide-react';
import './App.css';

export default function App() {
  const isMobileLayout = useMobileLayout();
  const {
    myCode,
    isReady,
    connectionStatus,
    connectedPeers = [],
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

  // Optional setting to disable mascot animations
  const [mascotAnimationsEnabled, setMascotAnimationsEnabled] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('sixdrop_mascot_animations') !== 'false';
      } catch (_) {
        return true;
      }
    }
    return true;
  });

  const handleToggleMascotAnimations = () => {
    setMascotAnimationsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sixdrop_mascot_animations', String(next));
      } catch (_) {
        // ignore
      }
      return next;
    });
  };

  useLayoutEffect(() => {
    const root = document.documentElement;
    const metaThemeColor = document.getElementById('theme-color-meta');
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      if (metaThemeColor) metaThemeColor.setAttribute('content', '#08090B');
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
  const activeTransfersCount = transfers.filter((t) => t.status === 'sending' || t.status === 'receiving').length;
  const isTransferring = activeTransfersCount > 0 || transfers.some((t) => t.status === 'pending');
  const completedCount = transfers.filter((t) => t.status === 'completed').length;

  return (
    <div id="top" className="min-h-screen transition-colors duration-200 bg-[#e8ebf2] dark:bg-[#08090B] text-slate-900 dark:text-[#F5F6FA] flex flex-col">
      {/* Subtle Connection-Aware Dynamic Ambient Background */}
      <DynamicAmbientBackground
        isMobile={isMobileLayout}
        isConnected={isConnected}
        isTransferring={isTransferring}
        completedCount={completedCount}
      />

      {/* Top Floating Minimal Navbar */}
      <Navbar
        staticMascot={isMobileLayout}
        isReady={isReady}
        connectionStatus={connectionStatus}
        connectedPeers={connectedPeers}
        copiedInvite={copiedInvite}
        onCopyInvite={handleCopyInvite}
        theme={theme}
        onThemeChange={setTheme}
      />

      {/* Single Intelligent Scroll-Aware Robot Mascot */}
      {!isMobileLayout && <ScrollAwareMascot
        connectionStatus={connectionStatus}
        connectedPeers={connectedPeers}
        transfers={transfers}
        animationsDisabled={!mascotAnimationsEnabled}
        onToggleAnimations={handleToggleMascotAnimations}
      />}

      {/* Main Workspace (Centered) */}
      <main id="sharing-workspace" className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 flex flex-col gap-5 sm:gap-6">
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
          connectedPeers={connectedPeers}
          pendingCodes={pendingCodes}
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
              aria-pressed={activeTab === 'files'}
              aria-controls="files-pane"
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
              aria-pressed={activeTab === 'text'}
              aria-controls="text-pane"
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
        <div className="sharing-panes">
          <div id="files-pane" className="sharing-pane space-y-5" inert={activeTab !== 'files'}>
            {/* File Drop Section */}
            <DropZone
              isMobileLayout={isMobileLayout}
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
          <div id="text-pane" className="sharing-pane" inert={activeTab !== 'text'}>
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
        </div>

      </main>

      {/* 4. Compact Informational Sections (Below the Fold) */}
      <SeoContent />

      {/* Minimal Footer */}
      <Footer
        mascotAnimationsEnabled={mascotAnimationsEnabled}
        onToggleMascotAnimations={isMobileLayout ? undefined : handleToggleMascotAnimations}
      />
    </div>
  );
}
