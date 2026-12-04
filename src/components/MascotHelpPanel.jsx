import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, ShieldCheck, BookOpen } from 'lucide-react';
import { HOW_IT_WORKS_STEPS, HELP_PANEL_GUIDE, FAQ_ITEMS, PRIVACY_INFO } from '../data/helpContent';

const TABS = [
  { id: 'guide', label: 'Guide' },
  { id: 'faq', label: 'FAQ' },
  { id: 'privacy', label: 'Privacy' },
];

const WORKSPACE_CLEARANCE = 20;
const VIEWPORT_PAD = 16;
const MIN_PANEL_WIDTH = 280;
const MAX_PANEL_WIDTH = 340;
const ORB_FLIGHT_MS = 300;
const PANEL_EXPAND_MS = 260;
const PANEL_SHRINK_MS = 200;
const ORB_RETURN_MS = 240;
const MOBILE_EXIT_MS = 240;

/**
 * Evaluate quadratic Bézier point at t in [0, 1].
 */
function quadBezier(p0, p1, p2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Measure workspace, navbar, and robot bounds via getBoundingClientRect()
 * to find a non-overlapping side margin placement or compact edge launcher fallback.
 */
function computeGuidePlacement(robotRect) {
  if (typeof window === 'undefined') {
    return { mode: 'launcher', width: 320, left: 16, top: 100, maxHeight: 420 };
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (vw < 768) {
    return { mode: 'mobile-sheet', width: vw, left: 0, top: vh, maxHeight: Math.round(vh * 0.78) };
  }

  const headerNav = document.querySelector('header nav');
  const navRect = headerNav?.getBoundingClientRect();
  const minTop = Math.max(VIEWPORT_PAD, (navRect ? navRect.bottom : 76) + 14);
  const maxHeight = Math.min(440, Math.max(260, vh - minTop - VIEWPORT_PAD));

  // Preferred vertical placement near robot, clamped below navbar and inside viewport
  const desiredTop = robotRect ? Math.max(minTop, robotRect.top - 4) : minTop;
  const top = Math.max(minTop, Math.min(desiredTop, vh - maxHeight - VIEWPORT_PAD));
  const bandBottom = top + maxHeight;

  // Measure central content elements that overlap the panel's vertical band
  const contentNodes = [
    ...document.querySelectorAll('#sharing-workspace > *, section[aria-label="About Sixdrop"] > *'),
  ];

  let contentLeft = vw;
  let contentRight = 0;

  for (const node of contentNodes) {
    const r = node.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    // Check vertical intersection with candidate guide band
    if (r.bottom > top - 12 && r.top < bandBottom + 12) {
      contentLeft = Math.min(contentLeft, r.left);
      contentRight = Math.max(contentRight, r.right);
    }
  }

  // Fallback if no content nodes intersected
  if (contentLeft >= contentRight) {
    const ws = document.getElementById('sharing-workspace')?.getBoundingClientRect();
    contentLeft = ws ? ws.left + 24 : (vw - 624) / 2;
    contentRight = ws ? ws.right - 24 : (vw + 624) / 2;
  }

  const leftSpace = contentLeft - WORKSPACE_CLEARANCE - VIEWPORT_PAD;
  const rightSpace = vw - contentRight - WORKSPACE_CLEARANCE - VIEWPORT_PAD;

  // Prefer unused left margin when >= 280px unless right margin provides significantly more space
  let chosenSide = null;
  if (leftSpace >= MIN_PANEL_WIDTH && (leftSpace >= rightSpace || rightSpace < MIN_PANEL_WIDTH)) {
    chosenSide = 'left';
  } else if (rightSpace >= MIN_PANEL_WIDTH) {
    chosenSide = 'right';
  }

  if (!chosenSide) {
    return {
      mode: 'launcher',
      width: Math.min(MAX_PANEL_WIDTH, vw - 32),
      left: Math.round((vw - Math.min(MAX_PANEL_WIDTH, vw - 32)) / 2),
      top: Math.max(minTop, Math.round((vh - maxHeight) / 2)),
      maxHeight,
    };
  }

  const available = chosenSide === 'left' ? leftSpace : rightSpace;
  const width = Math.min(MAX_PANEL_WIDTH, Math.floor(available));
  const left =
    chosenSide === 'left'
      ? Math.max(VIEWPORT_PAD, Math.floor(contentLeft - WORKSPACE_CLEARANCE - width))
      : Math.min(vw - width - VIEWPORT_PAD, Math.ceil(contentRight + WORKSPACE_CLEARANCE));

  // Avoid colliding with the floating robot in the left margin
  let finalTop = top;
  if (robotRect && chosenSide === 'left') {
    const horizOverlap =
      left < robotRect.right + 10 && left + width > robotRect.left - 10;
    const vertOverlap =
      finalTop < robotRect.bottom + 10 && finalTop + maxHeight > robotRect.top - 10;

    if (horizOverlap && vertOverlap) {
      const belowRobotTop = robotRect.bottom + 12;
      if (belowRobotTop + maxHeight <= vh - VIEWPORT_PAD) {
        finalTop = belowRobotTop;
      } else if (rightSpace >= MIN_PANEL_WIDTH) {
        // Switch cleanly to right margin if robot sits in left margin
        const rWidth = Math.min(MAX_PANEL_WIDTH, Math.floor(rightSpace));
        return {
          mode: 'side-right',
          width: rWidth,
          left: Math.min(vw - rWidth - VIEWPORT_PAD, Math.ceil(contentRight + WORKSPACE_CLEARANCE)),
          top,
          maxHeight,
        };
      } else {
        return {
          mode: 'launcher',
          width: Math.min(MAX_PANEL_WIDTH, vw - 32),
          left: Math.round((vw - Math.min(MAX_PANEL_WIDTH, vw - 32)) / 2),
          top: Math.max(minTop, Math.round((vh - maxHeight) / 2)),
          maxHeight,
        };
      }
    }
  }

  return {
    mode: chosenSide === 'left' ? 'side-left' : 'side-right',
    width,
    left,
    top: finalTop,
    maxHeight,
  };
}

/**
 * Compute robot raised-hand origin point from its bounding rect.
 */
function getRobotHandPoint(robotRect) {
  if (!robotRect) {
    return { x: 180, y: 52 };
  }
  return {
    x: robotRect.left + robotRect.width * 0.8,
    y: robotRect.top + robotRect.height * 0.42,
  };
}

/**
 * Interactive Sixdrop Guide with:
 * - Intelligent non-overlapping side margin placement & ResizeObserver collision detection
 * - Curved holographic orb launch & return animations
 * - Collapsible edge launcher + temporary overlay fallback on smaller laptops/tablets
 * - Smooth slide-up bottom sheet on mobile
 */
export function MascotHelpPanel({
  isOpen,
  onClose,
  onGuideClosed,
  isMobile,
  prefersReducedMotion = false,
  mascotAnimationsEnabled = true,
  onToggleMascotAnimations,
}) {
  const [activeTab, setActiveTab] = useState('guide');
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  const [placement, setPlacement] = useState(() => computeGuidePlacement(null));
  const [overlayRequested, setOverlayRequested] = useState(false);

  // Holographic lifecycle phase:
  // 'closed' | 'launching-orb' | 'panel-open' | 'closing-panel' | 'returning-orb' | 'launcher-idle'
  const [phase, setPhase] = useState('closed');
  const [panelRevealed, setPanelRevealed] = useState(false);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  // Mobile sheet mount/visible state
  const [mobileVisible, setMobileVisible] = useState(false);
  const [mobileExiting, setMobileExiting] = useState(false);

  const panelRef = useRef(null);
  const orbRef = useRef(null);
  const pathRef = useRef(null);
  const previousFocusRef = useRef(null);
  const historyPushedRef = useRef(false);
  const touchStartYRef = useRef(null);
  const timersRef = useRef([]);
  const rafRef = useRef(null);
  const curveRef = useRef(null);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const addTimer = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const getRobotRect = useCallback(() => {
    const el = document.querySelector('[data-mascot-root]');
    return el ? el.getBoundingClientRect() : null;
  }, []);

  // Run curved orb flight animation via requestAnimationFrame (zero React re-renders)
  const animateOrbAlongCurve = useCallback(
    (p0, p2, durationMs, easingFn, onDone) => {
      const midX = (p0.x + p2.x) / 2;
      const arcLift = Math.min(72, Math.max(28, Math.abs(p2.x - p0.x) * 0.2));
      const p1 = {
        x: midX,
        y: Math.min(p0.y, p2.y) - arcLift,
      };
      curveRef.current = { p0, p1, p2 };

      if (pathRef.current) {
        pathRef.current.setAttribute(
          'd',
          `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
        );
      }

      const startTime = performance.now();
      const tick = (now) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        const eased = easingFn(rawT);
        const pt = quadBezier(p0, p1, p2, eased);
        const orbScale = 0.75 + Math.sin(rawT * Math.PI) * 0.45;

        if (orbRef.current) {
          orbRef.current.style.transform = `translate3d(${(pt.x - 9).toFixed(2)}px, ${(pt.y - 9).toFixed(2)}px, 0) scale(${orbScale.toFixed(3)})`;
          orbRef.current.style.opacity = String(rawT < 0.12 ? rawT / 0.12 : 1);
        }

        if (rawT < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          onDone?.();
        }
      };

      if (orbRef.current) {
        orbRef.current.style.transform = `translate3d(${(p0.x - 9).toFixed(2)}px, ${(p0.y - 9).toFixed(2)}px, 0) scale(0.75)`;
      }
      rafRef.current = requestAnimationFrame(tick);
    },
    []
  );

  // Sync open/close prop changes
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen && isMobile) {
      setMobileVisible(false);
      setMobileExiting(!prefersReducedMotion);
    }
    if (!isOpen) {
      setOverlayRequested(false);
    }
  }

  // Handle opening & closing transitions
  useEffect(() => {
    clearAllTimers();

    if (isMobile) {
      if (isOpen) {
        previousFocusRef.current = document.activeElement;
        setPhase('closed');
        if (!prefersReducedMotion) {
          rafRef.current = requestAnimationFrame(() => {
            rafRef.current = requestAnimationFrame(() => setMobileVisible(true));
          });
        }
      } else if (mobileExiting) {
        addTimer(() => {
          setMobileExiting(false);
          const prev = previousFocusRef.current;
          if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
            prev.focus({ preventScroll: true });
          }
        }, MOBILE_EXIT_MS);
      }
      return clearAllTimers;
    }

    // Desktop / Laptop / Tablet orchestration
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      const nextPlacement = computeGuidePlacement(getRobotRect());
      setPlacement(nextPlacement);

      if (nextPlacement.mode === 'launcher' && !overlayRequested) {
        // Margins too narrow: land calmly in compact collapsible edge launcher without covering workspace
        setPanelRevealed(false);
        setPhase('launcher-idle');
        return clearAllTimers;
      }

      if (prefersReducedMotion) {
        setPhase('panel-open');
        setPanelRevealed(true);
        return clearAllTimers;
      }

      // Holographic orb launch -> curved flight -> expand panel -> staggered content fade
      setPanelRevealed(false);
      setPhase('launching-orb');

      const hand = getRobotHandPoint(getRobotRect());
      const dest = {
        x: nextPlacement.left + nextPlacement.width / 2,
        y: nextPlacement.top + 88,
      };

      rafRef.current = requestAnimationFrame(() => {
        animateOrbAlongCurve(hand, dest, ORB_FLIGHT_MS, easeOutCubic, () => {
          setPhase('panel-open');
          rafRef.current = requestAnimationFrame(() => {
            setPanelRevealed(true);
          });
        });
      });
    } else if (phase === 'panel-open' || phase === 'launching-orb') {
      if (prefersReducedMotion) {
        setPanelRevealed(false);
        setPhase('closed');
        onGuideClosed?.();
        const prev = previousFocusRef.current;
        if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
          prev.focus({ preventScroll: true });
        }
        return clearAllTimers;
      }

      // Closing animation: fade out content -> shrink to orb -> fly back to robot
      setPanelRevealed(false);
      setPhase('closing-panel');

      const hand = getRobotHandPoint(getRobotRect());
      const origin = {
        x: placement.left + placement.width / 2,
        y: placement.top + 88,
      };

      addTimer(() => {
        setPhase('returning-orb');
        rafRef.current = requestAnimationFrame(() => {
          animateOrbAlongCurve(origin, hand, ORB_RETURN_MS, easeInOutCubic, () => {
            setPhase('closed');
            onGuideClosed?.();
            const prev = previousFocusRef.current;
            if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
              prev.focus({ preventScroll: true });
            }
          });
        });
      }, PANEL_SHRINK_MS);
    } else if (phase === 'launcher-idle') {
      setPhase('closed');
    }

    return clearAllTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isMobile, overlayRequested, prefersReducedMotion]);

  // Collision detection & ResizeObserver: collapse safely into launcher if margins shrink below 280px
  useEffect(() => {
    if (!isOpen || isMobile) return;

    const recheckPlacement = () => {
      const next = computeGuidePlacement(getRobotRect());
      setPlacement(next);

      if (next.mode === 'launcher' && !overlayRequested && phase === 'panel-open') {
        setPanelRevealed(false);
        setPhase('launcher-idle');
      } else if (
        (next.mode === 'side-left' || next.mode === 'side-right') &&
        phase === 'launcher-idle'
      ) {
        setOverlayRequested(false);
        setPhase('panel-open');
        setPanelRevealed(true);
      }
    };

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recheckPlacement) : null;
    const workspaceEl = document.getElementById('sharing-workspace');
    const seoEl = document.querySelector('section[aria-label="About Sixdrop"]');
    if (ro) {
      if (workspaceEl) ro.observe(workspaceEl);
      if (seoEl) ro.observe(seoEl);
      ro.observe(document.body);
    }

    window.addEventListener('resize', recheckPlacement, { passive: true });
    window.addEventListener('scroll', recheckPlacement, { passive: true });

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', recheckPlacement);
      window.removeEventListener('scroll', recheckPlacement);
    };
  }, [isOpen, isMobile, overlayRequested, phase, getRobotRect]);

  // Keep SVG curve attributes synchronized when launching/returning
  useLayoutEffect(() => {
    if ((phase === 'launching-orb' || phase === 'returning-orb') && pathRef.current && curveRef.current) {
      const { p0, p1, p2 } = curveRef.current;
      pathRef.current.setAttribute(
        'd',
        `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
      );
    }
  }, [phase]);

  // Focus panel once opened
  useEffect(() => {
    const ready = isMobile ? mobileVisible : phase === 'panel-open' && panelRevealed;
    if (ready && panelRef.current) {
      panelRef.current.focus({ preventScroll: true });
    }
  }, [isMobile, mobileVisible, phase, panelRevealed]);

  // Body scroll lock on mobile sheet
  useEffect(() => {
    const mobileMounted = isMobile && (isOpen || mobileExiting);
    if (!mobileMounted) return;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const bodyStyle = document.body.style;
    const prev = {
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
      bodyStyle.position = prev.position;
      bodyStyle.top = prev.top;
      bodyStyle.left = prev.left;
      bodyStyle.right = prev.right;
      bodyStyle.width = prev.width;
      bodyStyle.overflow = prev.overflow;
      window.scrollTo({ top: scrollY, behavior: 'instant' });
    };
  }, [isMobile, isOpen, mobileExiting]);

  // Mobile back-button dismissal
  useEffect(() => {
    if (!isMobile || !isOpen) {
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
      window.history.pushState({ ...(window.history.state || {}), sixdropHelpSheet: true }, '');
      historyPushedRef.current = true;
    } catch (_err) {
      historyPushedRef.current = false;
    }

    const onPopState = () => {
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        onClose();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isMobile, isOpen, onClose]);

  // Escape & outside-click dismissal (for temporary overlay or side panel)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (overlayRequested && placement.mode === 'launcher') {
          setOverlayRequested(false);
        } else {
          onClose();
        }
      }
    };
    const handlePointerDown = (e) => {
      if (!isMobile && panelRef.current && !panelRef.current.contains(e.target)) {
        if (e.target.closest?.('[data-mascot-root]')) return;
        if (overlayRequested && placement.mode === 'launcher') {
          setOverlayRequested(false);
        } else {
          onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, isMobile, overlayRequested, placement.mode, onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  const staggerStyle = (delayMs) =>
    isMobile || prefersReducedMotion
      ? undefined
      : {
          opacity: panelRevealed ? 1 : 0,
          transform: panelRevealed ? 'translate3d(0, 0, 0)' : 'translate3d(0, 5px, 0)',
          transition: `opacity 180ms ease ${delayMs}ms, transform 200ms cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`,
        };

  const panelBody = (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Header */}
      <div
        className="flex items-center justify-between gap-3 px-4 pt-3 pb-2.5 border-b border-slate-200/80 dark:border-[#252A33]"
        style={staggerStyle(0)}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/mascot.png"
            alt=""
            aria-hidden="true"
            className="w-6 h-6 object-contain shrink-0"
          />
          <h2
            id="mascot-help-title"
            className="text-sm font-semibold tracking-tight text-slate-900 dark:text-[#F5F6FA]"
          >
            Sixdrop Guide
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            if (overlayRequested && placement.mode === 'launcher') {
              setOverlayRequested(false);
            } else {
              onClose();
            }
          }}
          aria-label="Close help panel"
          className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-[#9CA3AF] dark:hover:text-[#F5F6FA] hover:bg-slate-100 dark:hover:bg-[#171A21] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Tab Switcher with Smooth Sliding Pill */}
      <div className="px-4 pt-2.5 pb-1" style={staggerStyle(55)}>
        <div
          role="tablist"
          aria-label="Help sections"
          className="relative grid grid-cols-3 p-1 rounded-xl bg-slate-100/90 dark:bg-[#171A21] border border-slate-200/70 dark:border-[#252A33]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-white dark:bg-[#111318] border border-slate-200/80 dark:border-[#252A33] shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
            style={{
              transform: `translate3d(${Math.max(0, TABS.findIndex((t) => t.id === activeTab)) * 100}%, 0, 0)`,
            }}
          />
          {TABS.map(({ id, label }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(id)}
                className={`relative z-10 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 active:scale-[0.97] cursor-pointer select-none ${
                  selected
                    ? 'text-slate-900 dark:text-[#F5F6FA]'
                    : 'text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-[#F5F6FA]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div
        className="px-4 py-3 overflow-y-auto flex-1 text-xs leading-relaxed text-slate-600 dark:text-[#9CA3AF]"
        style={staggerStyle(110)}
      >
        <div key={activeTab} className="animate-tab-enter space-y-3">
          {activeTab === 'guide' && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {HOW_IT_WORKS_STEPS.map(({ step, shortLabel, icon: Icon }) => (
                  <div
                    key={step}
                    className="rounded-xl bg-slate-50/90 dark:bg-[#171A21] border border-slate-200/75 dark:border-[#252A33] p-2.5 flex flex-col items-center text-center gap-1"
                  >
                    <Icon className="w-4 h-4 text-blue-600 dark:text-[#5295FF]" />
                    <span className="text-[11px] font-semibold text-slate-900 dark:text-[#F5F6FA]">
                      {step}. {shortLabel}
                    </span>
                  </div>
                ))}
              </div>
              {HELP_PANEL_GUIDE.map(({ title, description }) => (
                <div
                  key={title}
                  className="rounded-xl bg-slate-50/70 dark:bg-[#171A21]/70 border border-slate-200/70 dark:border-[#252A33] p-3 space-y-1"
                >
                  <h3 className="text-[12.5px] font-semibold text-slate-900 dark:text-[#F5F6FA]">
                    {title}
                  </h3>
                  <p>{description}</p>
                </div>
              ))}
            </>
          )}

          {activeTab === 'faq' && (
            <div className="rounded-xl border border-slate-200/80 dark:border-[#252A33] divide-y divide-slate-200/80 dark:divide-[#252A33] overflow-hidden">
              {FAQ_ITEMS.map(({ question, answer }, idx) => {
                const open = openFaqIndex === idx;
                return (
                  <div key={question}>
                    <button
                      type="button"
                      aria-controls={`guide-faq-${idx}`}
                      aria-expanded={open}
                      onClick={() => setOpenFaqIndex((p) => (p === idx ? null : idx))}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left text-[12.5px] font-medium text-slate-900 dark:text-[#F5F6FA] hover:bg-slate-50 dark:hover:bg-[#171A21] transition-colors cursor-pointer"
                    >
                      <span>{question}</span>
                      <span aria-hidden="true" className={`faq-icon shrink-0 ${open ? 'text-blue-600 dark:text-[#5295FF]' : 'text-slate-400 dark:text-[#9CA3AF]'}`} />
                    </button>
                    <div
                      id={`guide-faq-${idx}`}
                      aria-hidden={!open}
                      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="px-3 pb-3 text-[12px] text-slate-600 dark:text-[#9CA3AF]">
                          {answer}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-2.5">
              <div className="rounded-xl bg-slate-50/80 dark:bg-[#171A21] border border-slate-200/75 dark:border-[#252A33] p-3 space-y-2">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-900 dark:text-[#F5F6FA]">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#34C99A]" />
                  <span>Direct Peer-to-Peer Privacy</span>
                </div>
                <ul className="space-y-1.5 list-disc pl-4">
                  {PRIVACY_INFO.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              {onToggleMascotAnimations && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-[#252A33] px-3 py-2.5">
                  <span className="text-[12px] font-medium text-slate-800 dark:text-[#F5F6FA]">
                    Mascot animations
                  </span>
                  <button
                    type="button"
                    onClick={onToggleMascotAnimations}
                    aria-pressed={!mascotAnimationsEnabled}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-[#171A21] dark:hover:bg-[#222732] border border-slate-200/80 dark:border-[#252A33] text-slate-700 dark:text-[#F5F6FA] cursor-pointer"
                  >
                    {mascotAnimationsEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Mobile Bottom Sheet (only on explicit user tap)
  if (isMobile) {
    if (!isOpen && !mobileExiting) return null;
    const sheetShowing = prefersReducedMotion ? isOpen : isOpen && mobileVisible;

    return createPortal(
      <div className="fixed inset-0 z-50 flex items-end justify-center" role="presentation">
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px]"
          style={{
            opacity: sheetShowing ? 1 : 0,
            transition: prefersReducedMotion ? 'none' : 'opacity 220ms ease',
          }}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mascot-help-title"
          tabIndex={-1}
          onTouchStart={(e) => {
            if (e.touches.length === 1) touchStartYRef.current = e.touches[0].clientY;
          }}
          onTouchEnd={(e) => {
            if (touchStartYRef.current !== null && e.changedTouches.length === 1) {
              if (e.changedTouches[0].clientY - touchStartYRef.current > 65) {
                onClose();
              }
            }
            touchStartYRef.current = null;
          }}
          className="relative z-10 w-full max-w-lg max-h-[78dvh] flex flex-col rounded-t-[24px] bg-[#f6f8fc] dark:bg-[#111318] border-t border-x border-slate-200/90 dark:border-[#252A33] shadow-[0_-12px_36px_rgba(15,23,42,0.16)] dark:shadow-[0_-16px_44px_rgba(0,0,0,0.7)] outline-none pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          style={{
            transform: sheetShowing ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
            transition: prefersReducedMotion
              ? 'none'
              : 'transform 260ms cubic-bezier(0.32, 0.72, 0, 1)',
          }}
        >
          <div className="flex justify-center pt-2.5 pb-1" aria-hidden="true">
            <span className="w-9 h-1 rounded-full bg-slate-300 dark:bg-white/20" />
          </div>
          {panelBody}
        </div>
      </div>,
      document.body
    );
  }

  if (phase === 'closed') {
    return null;
  }

  // Collapsible Edge Launcher for narrow laptops / tablets where neither side margin fits 280px+
  if (phase === 'launcher-idle' && placement.mode === 'launcher' && !overlayRequested) {
    return createPortal(
      <div className="fixed right-4 bottom-5 z-40 flex items-center gap-1.5 animate-in fade-in slide-in-from-right-2 duration-200">
        <button
          type="button"
          onClick={() => setOverlayRequested(true)}
          className="inline-flex items-center gap-2 h-9 pl-3 pr-3.5 rounded-full bg-white/95 dark:bg-[#111318]/95 backdrop-blur-md border border-blue-300/70 dark:border-[#5295FF]/35 text-xs font-semibold text-slate-800 dark:text-[#F5F6FA] shadow-md hover:border-blue-400 dark:hover:border-[#5295FF]/60 transition-all active:scale-95 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-[#5295FF]" />
          <span>Sixdrop Guide</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss guide launcher"
          className="w-7 h-7 rounded-full flex items-center justify-center bg-white/90 dark:bg-[#171A21]/95 border border-slate-200/90 dark:border-[#252A33] text-slate-500 hover:text-slate-800 dark:text-[#9CA3AF] dark:hover:text-[#F5F6FA] shadow-sm cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>,
      document.body
    );
  }

  const showOrbLayer = phase === 'launching-orb' || phase === 'returning-orb';
  const showPanel = phase === 'panel-open' || phase === 'closing-panel';
  const isOverlayMode = placement.mode === 'launcher' && overlayRequested;

  return createPortal(
    <>
      {/* Decorative Curved Holographic Flight Path & Orb (pointer-events: none) */}
      {showOrbLayer && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 pointer-events-none select-none"
        >
          <svg className="w-full h-full" fill="none">
            <path
              ref={pathRef}
              className="stroke-blue-500/35 dark:stroke-[#5295FF]/40"
              strokeWidth="1.5"
              strokeDasharray="4 6"
              strokeLinecap="round"
            />
          </svg>
          <div
            ref={orbRef}
            className="fixed top-0 left-0 w-[18px] h-[18px] rounded-full bg-blue-500/35 dark:bg-[#5295FF]/40 border border-blue-400/70 dark:border-[#7DD3FC]/70 backdrop-blur-xs"
            style={{ willChange: 'transform, opacity' }}
          />
        </div>
      )}

      {/* Dimmed Backdrop only when explicitly opened as temporary overlay on cramped viewports */}
      {isOverlayMode && showPanel && (
        <div
          aria-hidden="true"
          onClick={() => setOverlayRequested(false)}
          className="fixed inset-0 z-40 bg-slate-950/35 dark:bg-black/55 backdrop-blur-[2px] transition-opacity duration-200"
          style={{ opacity: panelRevealed ? 1 : 0 }}
        />
      )}

      {/* Independent Holographic Guide Panel (non-overlapping margin or temporary overlay) */}
      {showPanel && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal={isOverlayMode || undefined}
          aria-labelledby="mascot-help-title"
          data-guide-mode={isOverlayMode ? 'overlay' : placement.mode}
          tabIndex={-1}
          className="fixed z-40 flex flex-col rounded-[20px] bg-white/95 dark:bg-[#111318]/96 backdrop-blur-md border border-blue-200/75 dark:border-[#252A33] ring-1 ring-blue-500/10 dark:ring-[#5295FF]/15 shadow-[0_14px_40px_rgba(15,23,42,0.12)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.62)] outline-none overflow-hidden"
          style={{
            left: `${placement.left}px`,
            top: `${placement.top}px`,
            width: `${placement.width}px`,
            maxHeight: `${placement.maxHeight}px`,
            opacity: panelRevealed ? 1 : 0,
            transform: panelRevealed
              ? 'translate3d(0, 0, 0) scale(1)'
              : 'translate3d(0, -10px, 0) scale(0.18)',
            transformOrigin: '50% 88px',
            transition: prefersReducedMotion
              ? 'none'
              : `opacity ${panelRevealed ? PANEL_EXPAND_MS : PANEL_SHRINK_MS}ms ease, transform ${
                  panelRevealed ? PANEL_EXPAND_MS : PANEL_SHRINK_MS
                }ms cubic-bezier(0.16, 1, 0.3, 1)`,
            willChange: 'transform, opacity',
          }}
        >
          {panelBody}
        </div>
      )}
    </>,
    document.body
  );
}
