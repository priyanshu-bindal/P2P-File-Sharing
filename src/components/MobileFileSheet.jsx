import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Image, FolderOpen, Camera, ChevronRight, X } from 'lucide-react';

const EXIT_ANIMATION_MS = 280;
const DRAG_SLOP_PX = 6;
const DISMISS_DISTANCE_PX = 88;
const DISMISS_VELOCITY_PX_MS = 0.45;

/**
 * Subscribe to prefers-reduced-motion media query.
 */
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
 * Native app-like mobile bottom sheet for selecting photos/videos, general files, or camera capture.
 */
export function MobileFileSheet({
  isOpen,
  onClose,
  onSelectPhotos,
  onSelectFiles,
  onSelectCamera,
  supportsCamera = true,
  connectedPeersCount = 0,
}) {
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setIsExiting(false);
    } else {
      setIsVisible(false);
      setIsExiting(!prefersReducedMotion);
    }
  }

  const isMounted = isOpen || isExiting;
  const sheetVisible = prefersReducedMotion ? isOpen : isOpen && isVisible;

  const sheetRef = useRef(null);
  const backdropRef = useRef(null);
  const previousFocusRef = useRef(null);
  const historyPushedRef = useRef(false);
  const closeTimerRef = useRef(null);
  const openRafRef = useRef(null);

  // Gesture tracking refs (mutated directly for 60-120fps drag without React re-renders)
  const dragStateRef = useRef({
    active: false,
    dragging: false,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    offsetY: 0,
  });

  // Handle open / close animation lifecycle
  useEffect(() => {
    clearTimeout(closeTimerRef.current);
    if (openRafRef.current) {
      cancelAnimationFrame(openRafRef.current);
      openRafRef.current = null;
    }

    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      if (!prefersReducedMotion) {
        // Two rAFs guarantee the browser paints the off-screen initial transform before sliding up
        openRafRef.current = requestAnimationFrame(() => {
          openRafRef.current = requestAnimationFrame(() => {
            setIsVisible(true);
          });
        });
      }
    } else if (isExiting) {
      closeTimerRef.current = setTimeout(() => {
        setIsExiting(false);
        if (sheetRef.current) {
          sheetRef.current.style.transform = '';
          sheetRef.current.style.transition = '';
        }
        if (backdropRef.current) {
          backdropRef.current.style.opacity = '';
          backdropRef.current.style.transition = '';
        }
        const prevEl = previousFocusRef.current;
        if (prevEl && typeof prevEl.focus === 'function' && document.contains(prevEl)) {
          prevEl.focus({ preventScroll: true });
        }
      }, EXIT_ANIMATION_MS);
    }

    return () => {
      clearTimeout(closeTimerRef.current);
      if (openRafRef.current) {
        cancelAnimationFrame(openRafRef.current);
      }
    };
  }, [isOpen, isExiting, prefersReducedMotion]);

  // Focus sheet on open
  useEffect(() => {
    if (sheetVisible && sheetRef.current) {
      sheetRef.current.focus({ preventScroll: true });
    }
  }, [sheetVisible]);

  // Prevent background scrolling while bottom sheet is mounted (iOS Safari + Android Chrome safe)
  useEffect(() => {
    if (!isMounted) return;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const bodyStyle = document.body.style;
    const prevStyles = {
      position: bodyStyle.position,
      top: bodyStyle.top,
      left: bodyStyle.left,
      right: bodyStyle.right,
      overflow: bodyStyle.overflow,
      width: bodyStyle.width,
    };

    bodyStyle.position = 'fixed';
    bodyStyle.top = `-${scrollY}px`;
    bodyStyle.left = '0';
    bodyStyle.right = '0';
    bodyStyle.width = '100%';
    bodyStyle.overflow = 'hidden';

    return () => {
      bodyStyle.position = prevStyles.position;
      bodyStyle.top = prevStyles.top;
      bodyStyle.left = prevStyles.left;
      bodyStyle.right = prevStyles.right;
      bodyStyle.width = prevStyles.width;
      bodyStyle.overflow = prevStyles.overflow;
      window.scrollTo({ top: scrollY, behavior: 'instant' });
    };
  }, [isMounted]);

  // Dismiss via browser/device back button (History API)
  useEffect(() => {
    if (!isOpen) {
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        try {
          window.history.back();
        } catch (_err) {
          // ignore
        }
      }
      return;
    }

    try {
      window.history.pushState({ ...(window.history.state || {}), sixdropFileSheet: true }, '');
      historyPushedRef.current = true;
    } catch (_err) {
      historyPushedRef.current = false;
    }

    const handlePopState = () => {
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        onClose();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isOpen, onClose]);

  // Cleanup pushed history entry if component unmounts while open
  useEffect(() => {
    return () => {
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        try {
          window.history.back();
        } catch (_err) {
          // ignore
        }
      }
    };
  }, []);

  // Dismiss via Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Swipe-down gesture helpers
  const startDrag = useCallback((clientY) => {
    dragStateRef.current = {
      active: true,
      dragging: false,
      startY: clientY,
      lastY: clientY,
      lastTime: performance.now(),
      velocityY: 0,
      offsetY: 0,
    };
  }, []);

  const moveDrag = useCallback((clientY, allowFromZero = true) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const deltaY = clientY - drag.startY;
    if (!drag.dragging) {
      if (deltaY < DRAG_SLOP_PX && (!allowFromZero || deltaY > -DRAG_SLOP_PX)) {
        return;
      }
      if (deltaY < 0) {
        // Ignore upward swipe when starting on an option row so taps remain crisp
        if (!allowFromZero) return;
      }
      drag.dragging = true;
      if (sheetRef.current) {
        sheetRef.current.style.transition = 'none';
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'none';
      }
    }

    const now = performance.now();
    const dt = now - drag.lastTime;
    if (dt > 0) {
      drag.velocityY = (clientY - drag.lastY) / dt;
    }
    drag.lastY = clientY;
    drag.lastTime = now;

    // Gentle rubber-band resistance above 0, 1:1 tracking downward
    const offset = deltaY < 0 ? Math.max(-14, deltaY * 0.18) : deltaY;
    drag.offsetY = offset;

    if (sheetRef.current) {
      sheetRef.current.style.transform = `translate3d(0, ${offset}px, 0)`;
    }
    if (backdropRef.current) {
      const progress = Math.max(0, Math.min(1, offset / 280));
      backdropRef.current.style.opacity = String(1 - progress * 0.85);
    }
  }, []);

  const endDrag = useCallback(() => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const wasDragging = drag.dragging;
    const offsetY = drag.offsetY;
    const velocityY = drag.velocityY;
    drag.active = false;
    drag.dragging = false;

    if (!wasDragging) return;

    const sheetHeight = sheetRef.current?.offsetHeight || 280;
    const shouldDismiss =
      offsetY > Math.min(DISMISS_DISTANCE_PX, sheetHeight * 0.36) ||
      (velocityY > DISMISS_VELOCITY_PX_MS && offsetY > 24);

    if (sheetRef.current) {
      sheetRef.current.style.transition = prefersReducedMotion
        ? 'none'
        : 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)';
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = prefersReducedMotion
        ? 'none'
        : 'opacity 260ms ease';
    }

    if (shouldDismiss) {
      if (sheetRef.current) {
        sheetRef.current.style.transform = 'translate3d(0, 100%, 0)';
      }
      if (backdropRef.current) {
        backdropRef.current.style.opacity = '0';
      }
      onClose();
    } else {
      if (sheetRef.current) {
        sheetRef.current.style.transform = 'translate3d(0, 0, 0)';
      }
      if (backdropRef.current) {
        backdropRef.current.style.opacity = '1';
      }
    }
  }, [onClose, prefersReducedMotion]);

  const handleSheetTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    startDrag(e.touches[0].clientY);
  };

  const handleSheetTouchMove = (e) => {
    if (e.touches.length !== 1) return;
    moveDrag(e.touches[0].clientY, false);
  };

  const handleHandlePointerDown = (e) => {
    // Handle bar supports both mouse and touch dragging
    if (e.pointerType === 'touch') return; // handled by touch events on sheet
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startDrag(e.clientY);
  };

  const handleHandlePointerMove = (e) => {
    if (e.pointerType === 'touch') return;
    moveDrag(e.clientY, true);
  };

  const handleHandlePointerUp = (e) => {
    if (e.pointerType === 'touch') return;
    endDrag();
  };

  if (!isMounted || typeof document === 'undefined') {
    return null;
  }

  const options = [
    {
      id: 'photos',
      label: 'Photos & Videos',
      subtitle: 'Choose from photo library',
      icon: Image,
      iconClasses:
        'bg-blue-500/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/15 dark:border-blue-400/20',
      onClick: onSelectPhotos,
    },
    {
      id: 'files',
      label: 'Browse Files',
      subtitle: 'Documents, ZIPs, PDFs & more',
      icon: FolderOpen,
      iconClasses:
        'bg-slate-500/10 dark:bg-white/[0.08] text-slate-700 dark:text-neutral-200 border-slate-300/60 dark:border-white/[0.1]',
      onClick: onSelectFiles,
    },
    ...(supportsCamera
      ? [
          {
            id: 'camera',
            label: 'Camera',
            subtitle: 'Take a photo directly',
            icon: Camera,
            iconClasses:
              'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/15 dark:border-emerald-400/20',
            onClick: onSelectCamera,
          },
        ]
      : []),
  ];

  const transitionStyle = prefersReducedMotion
    ? 'none'
    : 'transform 320ms cubic-bezier(0.32, 0.72, 0, 1)';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="presentation"
    >
      {/* Subtle Dimmed Backdrop */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px]"
        style={{
          opacity: sheetVisible ? 1 : 0,
          transition: prefersReducedMotion ? 'none' : 'opacity 260ms ease',
          willChange: 'opacity',
        }}
      />

      {/* Bottom Sheet Panel */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-file-sheet-title"
        tabIndex={-1}
        onTouchStart={handleSheetTouchStart}
        onTouchMove={handleSheetTouchMove}
        onTouchEnd={endDrag}
        onTouchCancel={endDrag}
        className="relative z-10 w-full max-w-lg rounded-t-[24px] bg-[#f6f8fc] dark:bg-[#10121a] border-t border-x border-slate-200/90 dark:border-white/[0.1] text-slate-900 dark:text-white shadow-[0_-12px_40px_rgba(15,23,42,0.14)] dark:shadow-[0_-16px_48px_rgba(0,0,0,0.75)] outline-none pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]"
        style={{
          transform: sheetVisible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
          transition: transitionStyle,
          willChange: 'transform',
          backfaceVisibility: 'hidden',
        }}
      >
        {/* Draggable Handle */}
        <div
          onPointerDown={handleHandlePointerDown}
          onPointerMove={handleHandlePointerMove}
          onPointerUp={handleHandlePointerUp}
          onPointerCancel={handleHandlePointerUp}
          className="flex items-center justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none select-none"
          aria-hidden="true"
        >
          <span className="w-9 h-1 rounded-full bg-slate-300 dark:bg-white/20" />
        </div>

        {/* Minimal Header */}
        <div className="flex items-center justify-between px-1 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <h2
              id="mobile-file-sheet-title"
              className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Share files
            </h2>
            {connectedPeersCount > 1 && (
              <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                • {connectedPeersCount} devices
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file options"
            className="w-8 h-8 -mr-1 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] active:scale-95 transition-all touch-manipulation cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selection Options */}
        <div className="space-y-2.5">
          {options.map((option) => {
            const Icon = option.icon;
            return (
              <button
                key={option.id}
                type="button"
                onClick={option.onClick}
                className="group w-full min-h-[58px] flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl bg-white/90 hover:bg-white active:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.07] dark:active:bg-white/[0.1] border border-slate-200/80 dark:border-white/[0.07] text-left transition-[transform,background-color] duration-150 active:scale-[0.98] touch-manipulation select-none cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${option.iconClasses}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                      {option.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-neutral-400 leading-tight mt-0.5 truncate">
                      {option.subtitle}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-neutral-500 flex-shrink-0 transition-transform duration-150 group-active:translate-x-0.5" />
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}
