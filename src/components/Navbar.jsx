import React from 'react';
import { Share2, Check } from 'lucide-react';
import { AnimatedThemeToggler } from './AnimatedThemeToggler';

const NAV_LINKS = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'faq', label: 'FAQ' },
];

/**
 * Scroll smoothly to a section without changing URL hash or disrupting active transfers.
 */
function scrollToSection(id) {
  if (typeof document === 'undefined') return;
  const target = document.getElementById(id);
  if (!target) return;

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  target.scrollIntoView({
    behavior: prefersReduced ? 'auto' : 'smooth',
    block: 'start',
  });
}

/**
 * Floating minimal application navbar inspired by Linear, Raycast, and Apple.
 */
export function Navbar({
  staticMascot,
  isReady,
  connectionStatus,
  connectedPeers = [],
  copiedInvite,
  onCopyInvite,
  theme,
  onThemeChange,
}) {
  const isConnected = connectionStatus === 'connected';
  const isConnecting = connectionStatus === 'connecting';

  const statusText = isConnected
    ? `${connectedPeers.length} connected`
    : isConnecting
    ? 'Connecting'
    : isReady
    ? 'Ready'
    : 'Starting';

  const statusTitle = isConnected
    ? `${connectedPeers.length} device${connectedPeers.length === 1 ? '' : 's'} connected (${connectedPeers.join(', ')})`
    : isConnecting
    ? 'Connecting to peer...'
    : isReady
    ? 'Ready to share'
    : 'Initializing P2P...';

  return (
    <header className="app-header sticky top-3 sm:top-5 z-40 w-full px-4 sm:px-6 flex justify-center pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto relative w-full max-w-4xl"
      >
        {/* Mascot Anchor Slot — Reserves exact navbar space for the single ScrollAwareMascot */}
        <div
          data-mascot-anchor
          aria-hidden="true"
          className="absolute -left-2 sm:-left-3 md:-left-3 min-[1040px]:-left-8 top-1/2 -translate-y-1/2 z-20 w-[50px] h-[50px] sm:w-[74px] sm:h-[74px] md:w-[90px] md:h-[90px] pointer-events-none select-none"
        >
          {staticMascot && <img src="/mascot.png" alt="" draggable={false} className="w-full h-full object-contain" />}
        </div>

        {/* Floating OLED Surface Bar */}
        <div className="w-full h-[52px] sm:h-[62px] pl-[44px] sm:pl-[56px] md:pl-[70px] min-[1040px]:pl-[74px] pr-2.5 sm:pr-4 rounded-[20px] bg-white/85 dark:bg-[#111318]/88 backdrop-blur-md border border-slate-200/90 dark:border-[#252A33] shadow-[0_8px_28px_rgba(15,23,42,0.06)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)] flex items-center justify-between gap-2 transition-[background-color,border-color] duration-200">
          {/* Left: Brand Name */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
              window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
            }}
            className="group/brand inline-flex items-center select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5295FF] rounded-lg px-1 py-0.5"
          >
            <span className="text-[17px] sm:text-[18px] font-bold tracking-[-0.03em] leading-none text-slate-900 dark:text-[#F5F6FA]">
              Six
              <span className="text-blue-600 dark:text-[#5295FF] transition-colors duration-200">
                drop
              </span>
            </span>
          </a>

          {/* Center: Minimal Navigation Links (Desktop) */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(id);
                }}
                className="sixdrop-nav-link relative px-3 py-1.5 rounded-xl text-[13px] font-medium text-slate-600 hover:text-slate-900 dark:text-[#9CA3AF] dark:hover:text-[#F5F6FA] hover:bg-slate-100/80 dark:hover:bg-[#171A21] transition-[color,background-color,transform] duration-150 active:scale-[0.97]"
              >
                <span>{label}</span>
                <span className="sixdrop-nav-indicator" aria-hidden="true" />
              </a>
            ))}
          </div>

          {/* Right: Real-Time Connection Indicator, Invite & Theme Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Desktop Connection Status Pill */}
            <div
              title={statusTitle}
              className="hidden sm:inline-flex items-center gap-2 h-8 px-2.5 rounded-full bg-slate-100/80 dark:bg-[#171A21] border border-slate-200/80 dark:border-[#252A33] text-[12px] font-medium text-slate-700 dark:text-[#F5F6FA] transition-colors duration-200"
            >
              <span className="relative flex h-2 w-2 items-center justify-center shrink-0">
                {isConnected && (
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#34C99A] opacity-75 animate-radar" />
                )}
                <span
                  className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                    isConnected
                      ? 'bg-emerald-500 dark:bg-[#34C99A]'
                      : isConnecting
                      ? 'bg-amber-500 animate-pulse'
                      : isReady
                      ? 'bg-emerald-500/70 dark:bg-[#34C99A]/70'
                      : 'bg-slate-400 dark:bg-[#9CA3AF]'
                  }`}
                />
              </span>
              <span className="leading-none whitespace-nowrap">{statusText}</span>
            </div>

            {/* Mobile Connection Status Dot Only */}
            <div
              title={statusTitle}
              aria-label={statusTitle}
              className="sm:hidden inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-100/80 dark:bg-[#171A21] border border-slate-200/80 dark:border-[#252A33]"
            >
              <span className="relative flex h-2 w-2 items-center justify-center">
                {isConnected && (
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#34C99A] opacity-75 animate-radar" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    isConnected
                      ? 'bg-emerald-500 dark:bg-[#34C99A]'
                      : isConnecting
                      ? 'bg-amber-500 animate-pulse'
                      : isReady
                      ? 'bg-emerald-500/75 dark:bg-[#34C99A]/75'
                      : 'bg-slate-400 dark:bg-[#9CA3AF]'
                  }`}
                />
              </span>
            </div>

            {/* Invite Button (Icon-only on mobile, Icon + Label on sm+) */}
            <button
              type="button"
              onClick={onCopyInvite}
              title={copiedInvite ? 'Invite link copied' : 'Copy invite link'}
              aria-label={copiedInvite ? 'Invite link copied' : 'Copy invite link'}
              className="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-3 rounded-full bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#171A21] dark:hover:bg-[#1F242D] border border-slate-200/90 dark:border-[#252A33] text-[12px] font-medium text-slate-700 hover:text-slate-900 dark:text-[#F5F6FA] dark:hover:text-white transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer touch-manipulation select-none"
            >
              {copiedInvite ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34C99A] animate-pop shrink-0" />
                  <span className="hidden sm:inline text-emerald-700 dark:text-[#34C99A]">
                    Copied
                  </span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-slate-600 dark:text-[#9CA3AF] shrink-0" />
                  <span className="hidden sm:inline">Invite</span>
                </>
              )}
            </button>

            {/* Minimal Theme Switcher */}
            <AnimatedThemeToggler
              theme={theme}
              onThemeChange={onThemeChange}
              className="h-8 w-8 bg-slate-100/90 hover:bg-slate-200/80 dark:bg-[#171A21] dark:hover:bg-[#1F242D] border-slate-200/90 dark:border-[#252A33] shadow-none dark:shadow-none transition-[background-color,transform] duration-150"
            />
          </div>
        </div>
      </nav>
    </header>
  );
}
