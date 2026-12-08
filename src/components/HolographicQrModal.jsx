import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { X, QrCode } from 'lucide-react';

const ANIM_OPEN_MS = 220;
const ANIM_CLOSE_MS = 200;
const DESKTOP_PANEL_WIDTH = 196;
const DESKTOP_PANEL_EST_HEIGHT = 236;
const MIN_LEFT_MARGIN_FOR_DOCK = 198;

/**
 * Memoized QR code SVG generator — only recomputes QR matrix when shareableUrl changes.
 */
const MemoizedQrSvg = React.memo(function MemoizedQrSvg({ value, size }) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      level="M"
      bgColor="#FFFFFF"
      fgColor="#111827"
      marginSize={0}
    />
  );
});

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduced(e.matches);
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

/**
 * Measure mascot and workspace bounds to position the holographic QR panel
 * directly below the desktop robot mascot without overlapping cards or navbar.
 */
function computeDesktopQrPlacement() {
  if (typeof window === 'undefined') {
    return { mode: 'docked', left: 32, top: 120, width: DESKTOP_PANEL_WIDTH, beamTop: 88, beamHeight: 32, mascotCenterX: 130 };
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const mascotEl =
    document.querySelector('[data-mascot-root]') ||
    document.querySelector('[data-mascot-anchor]');
  const cardEl = document.querySelector('#sharing-workspace > .aesthetic-card');
  const workspaceEl = document.getElementById('sharing-workspace');

  const mascotRect = mascotEl?.getBoundingClientRect();
  const cardRect = cardEl?.getBoundingClientRect() || workspaceEl?.getBoundingClientRect();

  // Left boundary of the main workspace cards
  const cardLeft = cardRect ? cardRect.left : Math.max(0, (vw - 672) / 2);

  // If viewport doesn't have enough left margin to avoid overlapping the pairing card,
  // fall back cleanly to the centered modal so content is never obscured.
  if (!mascotRect || mascotRect.width === 0 || cardLeft < MIN_LEFT_MARGIN_FOR_DOCK) {
    return { mode: 'modal' };
  }

  const panelWidth = Math.min(DESKTOP_PANEL_WIDTH, Math.max(176, Math.floor(cardLeft - 26)));
  const mascotCenterX = mascotRect.left + mascotRect.width / 2;

  // Center directly under the mascot, clamped so it stays inside the viewport and clear of the card
  const desiredLeft = mascotCenterX - panelWidth / 2;
  const left = Math.max(12, Math.min(desiredLeft, cardLeft - panelWidth - 16));

  // Beam originates from the robot's lower chest emitter and projects down onto the panel
  const beamOriginY = Math.max(16, mascotRect.bottom - 10);
  const desiredTop = beamOriginY + 28;
  const maxTop = Math.max(88, vh - DESKTOP_PANEL_EST_HEIGHT - 16);
  const top = Math.min(maxTop, Math.max(desiredTop, 96));

  // Keep beam short and elegant (clamped if mascot scrolled near bottom edge)
  const rawBeamHeight = top - beamOriginY;
  const beamTop = rawBeamHeight > 12 ? beamOriginY : Math.max(12, top - 34);
  const beamHeight = Math.max(18, Math.min(54, top - beamTop));

  return {
    mode: 'docked',
    left: Math.round(left),
    top: Math.round(top),
    width: Math.round(panelWidth),
    beamTop: Math.round(beamTop),
    beamHeight: Math.round(beamHeight),
    mascotCenterX: Math.round(mascotCenterX),
  };
}

/**
 * Responsive QR reveal:
 * - Desktop: Floating holographic QR panel directly below the robot mascot with blue-cyan light beam
 *   and reverse holographic retraction on close.
 * - Mobile (and narrow viewports without margin space): Compact centered popup modal with dimmed backdrop
 *   and smooth scale-and-fade entrance.
 */
export const HolographicQrModal = React.memo(function HolographicQrModal({
  isOpen,
  isMobileLayout,
  myCode,
  shareableUrl,
  onClose,
}) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [placement, setPlacement] = useState(() =>
    isMobileLayout ? { mode: 'modal' } : computeDesktopQrPlacement()
  );

  const panelRef = useRef(null);
  const previousFocusRef = useRef(null);
  const closeTimerRef = useRef(null);
  const rafOpenRef = useRef(null);
  const rafMeasureRef = useRef(null);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setIsExiting(false);
      setPlacement(isMobileLayout ? { mode: 'modal' } : computeDesktopQrPlacement());
    } else {
      setIsVisible(false);
      setIsExiting(!prefersReducedMotion);
    }
  }

  const isMounted = isOpen || isExiting;
  const revealed = prefersReducedMotion ? isOpen : isOpen && isVisible;
  const isModalMode = isMobileLayout || placement.mode === 'modal';

  // Memoize QR SVG element per URL + size so toggling open/close never recomputes QR matrices
  const qrSize = isModalMode ? 168 : 136;
  const qrCodeElement = useMemo(
    () => <MemoizedQrSvg value={shareableUrl} size={qrSize} />,
    [shareableUrl, qrSize]
  );

  const formattedCode = useMemo(() => {
    if (!myCode) return '------';
    return myCode.length === 6 ? `${myCode.slice(0, 3)} ${myCode.slice(3, 6)}` : myCode;
  }, [myCode]);

  // Open/close animation lifecycle (180-250ms GPU transitions)
  useEffect(() => {
    clearTimeout(closeTimerRef.current);
    if (rafOpenRef.current) {
      cancelAnimationFrame(rafOpenRef.current);
      rafOpenRef.current = null;
    }

    if (isOpen) {
      if (!prefersReducedMotion) {
        rafOpenRef.current = requestAnimationFrame(() => {
          rafOpenRef.current = requestAnimationFrame(() => {
            setIsVisible(true);
          });
        });
      }
    } else if (isExiting) {
      closeTimerRef.current = setTimeout(() => {
        setIsExiting(false);
      }, ANIM_CLOSE_MS);
    }

    return () => {
      clearTimeout(closeTimerRef.current);
      if (rafOpenRef.current) {
        cancelAnimationFrame(rafOpenRef.current);
      }
    };
  }, [isOpen, isExiting, prefersReducedMotion]);

  // Synchronize desktop placement on mount, scroll, and resize (throttled with rAF)
  useLayoutEffect(() => {
    if (!isMounted || isMobileLayout) return;

    const updatePlacement = () => {
      rafMeasureRef.current = null;
      const next = computeDesktopQrPlacement();
      setPlacement((prev) =>
        prev.mode === next.mode &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.beamTop === next.beamTop &&
        prev.beamHeight === next.beamHeight &&
        prev.mascotCenterX === next.mascotCenterX
          ? prev
          : next
      );
    };

    const scheduleUpdate = () => {
      if (!rafMeasureRef.current) {
        rafMeasureRef.current = requestAnimationFrame(updatePlacement);
      }
    };

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('scroll', scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate);
      if (rafMeasureRef.current) {
        cancelAnimationFrame(rafMeasureRef.current);
        rafMeasureRef.current = null;
      }
    };
  }, [isMounted, isMobileLayout]);

  // Focus modal on open and restore previous focus on close
  useEffect(() => {
    if (isOpen && isModalMode) {
      previousFocusRef.current = document.activeElement;
    } else if (!isOpen && previousFocusRef.current) {
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    }
  }, [isOpen, isModalMode]);

  useEffect(() => {
    if (revealed && isModalMode && panelRef.current) {
      panelRef.current.focus({ preventScroll: true });
    }
  }, [revealed, isModalMode]);

  // Escape key & desktop outside-click dismissal (ignoring the QR toggle button itself)
  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };

    const handlePointerDown = (e) => {
      if (isModalMode) return;
      if (panelRef.current?.contains(e.target)) return;
      if (e.target.closest?.('[data-qr-toggle]')) return;
      handleClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, isModalMode, handleClose]);

  // Mobile body scroll lock only while modal is open (unlocks immediately on close)
  useEffect(() => {
    if (!isOpen || !isModalMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, isModalMode]);

  if (typeof document === 'undefined') {
    return null;
  }

  // Pre-generate and retain memoized QR SVG while closed for instant zero-flicker reveal
  if (!isMounted) {
    return createPortal(
      <div hidden aria-hidden="true">
        {qrCodeElement}
      </div>,
      document.body
    );
  }

  const transitionTiming = revealed
    ? `${ANIM_OPEN_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
    : `${ANIM_CLOSE_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`;

  // MOBILE (and narrow viewports without side margin): Centered Popup Modal
  if (isModalMode) {
    return createPortal(
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="presentation"
      >
        {/* Subtle Dimmed Backdrop */}
        <div
          aria-hidden="true"
          onClick={handleClose}
          className="fixed inset-0 bg-slate-950/45 dark:bg-black/65"
          style={{
            opacity: revealed ? 1 : 0,
            transition: prefersReducedMotion ? 'none' : `opacity ${transitionTiming}`,
            willChange: 'opacity',
          }}
        />

        {/* Compact Centered Modal */}
        <div
          ref={panelRef}
          id="invite-qr"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
          tabIndex={-1}
          className="relative z-10 w-full max-w-[300px] rounded-3xl bg-[#FFFFFF] dark:bg-[#10121a] border border-[#DCE3ED] dark:border-white/[0.12] text-[#111827] dark:text-white p-5 shadow-[0_20px_50px_rgba(17,24,39,0.18)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.8)] outline-none overscroll-contain"
          style={{
            opacity: revealed ? 1 : 0,
            transform: revealed
              ? 'translate3d(0, 0, 0) scale(1)'
              : 'translate3d(0, 8px, 0) scale(0.92)',
            transition: prefersReducedMotion
              ? 'none'
              : `opacity ${transitionTiming}, transform ${transitionTiming}`,
            willChange: 'transform, opacity',
            backfaceVisibility: 'hidden',
          }}
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-[#DCE3ED] dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-[#EAF1FF] dark:bg-blue-500/15 border border-[#C7DAFF] dark:border-blue-400/20 flex items-center justify-center text-[#2563EB] dark:text-blue-400">
                <QrCode className="w-3.5 h-3.5" />
              </div>
              <h3
                id="qr-modal-title"
                className="text-sm font-semibold tracking-[-0.01em] text-[#111827] dark:text-white"
              >
                Scan to pair
              </h3>
            </div>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close QR modal"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#64748B] hover:text-[#111827] dark:text-neutral-400 dark:hover:text-white hover:bg-[#F5F7FB] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sharp QR Code + Share Code + Minimal Instruction */}
          <div className="flex flex-col items-center text-center gap-3.5">
            <div className="bg-white p-3 rounded-2xl border border-[#DCE3ED] dark:border-white/15 shadow-xs">
              {qrCodeElement}
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-full bg-[#EAF1FF] dark:bg-white/[0.06] border border-[#C5D8FF] dark:border-white/[0.1] font-mono tabular-nums text-base font-bold tracking-[0.16em] text-[#111827] dark:text-white">
                {formattedCode}
              </div>
              <p className="text-xs text-[#64748B] dark:text-neutral-400">
                Point your camera to connect instantly
              </p>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-full h-10 rounded-2xl bg-[#F5F7FB] hover:bg-[#EAF1FF] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-[#DCE3ED] dark:border-white/15 text-[13px] font-semibold text-[#111827] dark:text-white transition-colors active:scale-[0.98] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // DESKTOP: Floating Holographic QR Panel directly below Robot Mascot + Blue-Cyan Projection Beam
  const panelCenterX = placement.left + placement.width / 2;
  const beamOriginLocalX = Math.max(
    18,
    Math.min(placement.width - 18, placement.mascotCenterX - placement.left)
  );
  const topLeftX = Math.max(8, beamOriginLocalX - 11);
  const topRightX = Math.min(placement.width - 8, beamOriginLocalX + 11);
  const bottomLeftX = Math.round(placement.width * 0.12);
  const bottomRightX = Math.round(placement.width * 0.88);
  const beamWidth = placement.width;
  const beamH = placement.beamHeight;

  return createPortal(
    <>
      {/* Short Blue-Cyan Holographic Projection Beam (GPU transform + opacity) */}
      <div
        aria-hidden="true"
        className="fixed z-40 pointer-events-none select-none"
        style={{
          left: `${placement.left}px`,
          top: `${placement.beamTop}px`,
          width: `${beamWidth}px`,
          height: `${beamH}px`,
          opacity: revealed ? 1 : 0,
          transformOrigin: `${beamOriginLocalX}px 0px`,
          transform: revealed
            ? 'translate3d(0, 0, 0) scaleY(1) scaleX(1)'
            : 'translate3d(0, 0, 0) scaleY(0.15) scaleX(0.42)',
          transition: prefersReducedMotion
            ? 'none'
            : `opacity ${transitionTiming}, transform ${transitionTiming}`,
          willChange: 'transform, opacity',
          backfaceVisibility: 'hidden',
        }}
      >
        <svg
          width={beamWidth}
          height={beamH}
          viewBox={`0 0 ${beamWidth} ${beamH}`}
          fill="none"
          className="block overflow-visible"
        >
          <defs>
            <linearGradient id="sixdrop-holo-beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.48" />
              <stop offset="55%" stopColor="#2563EB" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.04" />
            </linearGradient>
            <linearGradient id="sixdrop-holo-ray" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          <polygon
            points={`${topLeftX},0 ${topRightX},0 ${bottomRightX},${beamH} ${bottomLeftX},${beamH}`}
            fill="url(#sixdrop-holo-beam)"
          />
          <line
            x1={topLeftX}
            y1="0"
            x2={bottomLeftX}
            y2={beamH}
            stroke="url(#sixdrop-holo-ray)"
            strokeWidth="1"
          />
          <line
            x1={topRightX}
            y1="0"
            x2={bottomRightX}
            y2={beamH}
            stroke="url(#sixdrop-holo-ray)"
            strokeWidth="1"
          />
          <ellipse
            cx={beamOriginLocalX}
            cy="1"
            rx="12"
            ry="2.5"
            fill="#38BDF8"
            fillOpacity="0.45"
          />
        </svg>
      </div>

      {/* Floating Holographic QR Panel (Spatially Independent, Zero Card Shift) */}
      <div
        ref={panelRef}
        id="invite-qr"
        role="region"
        aria-label="Holographic QR pairing code"
        className="fixed z-40 rounded-2xl bg-[#FFFFFF]/96 dark:bg-[#0d111a]/95 backdrop-blur-md border border-[#2563EB]/30 dark:border-cyan-400/30 ring-1 ring-[#087DAF]/15 dark:ring-blue-500/20 p-3 shadow-[0_14px_34px_rgba(37,99,235,0.14),0_4px_12px_rgba(17,24,39,0.06)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.75),0_0_26px_-6px_rgba(34,211,238,0.24)] outline-none overflow-hidden"
        style={{
          left: `${placement.left}px`,
          top: `${placement.top}px`,
          width: `${placement.width}px`,
          opacity: revealed ? 1 : 0,
          transformOrigin: `${Math.round(panelCenterX - placement.left)}px -${Math.min(28, beamH)}px`,
          transform: revealed
            ? 'translate3d(0, 0, 0) scale(1)'
            : 'translate3d(0, -18px, 0) scale(0.84)',
          transition: prefersReducedMotion
            ? 'none'
            : `opacity ${transitionTiming}, transform ${transitionTiming}`,
          willChange: 'transform, opacity',
          backfaceVisibility: 'hidden',
        }}
      >
        {/* Top Holographic Projection Rim */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-[10%] right-[10%] h-[1.5px] bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent pointer-events-none"
        />

        {/* Compact Header */}
        <div className="flex items-center justify-between gap-1.5 pb-2 mb-2 border-b border-[#DCE3ED] dark:border-white/[0.08]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400 flex-shrink-0" />
            <span className="text-[11.5px] font-semibold text-[#111827] dark:text-neutral-100 truncate">
              Scan to pair
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close QR panel"
            className="w-6 h-6 rounded-full flex items-center justify-center text-[#64748B] hover:text-[#111827] dark:text-neutral-400 dark:hover:text-white hover:bg-[#F5F7FB] dark:hover:bg-white/[0.08] transition-colors cursor-pointer flex-shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Sharp QR Code */}
        <div className="flex flex-col items-center gap-2">
          <div className="bg-white p-2 rounded-xl border border-[#DCE3ED] dark:border-white/15 shadow-xs">
            {qrCodeElement}
          </div>

          <div className="w-full flex items-center justify-center">
            <span className="font-mono tabular-nums text-[13px] font-bold tracking-[0.14em] text-[#111827] dark:text-white">
              {formattedCode}
            </span>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
});
