import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { X } from 'lucide-react';
import { MascotHelpPanel } from './MascotHelpPanel';

const SECTION_IDS = [
  'sharing-workspace',
  'how-it-works',
  'benefits-section',
  'faq',
  'site-footer',
];

const SECTION_REACTIONS = {
  'sharing-workspace': {
    animation: 'idle',
  },
  'how-it-works': {
    message: 'Just three simple steps!',
    animation: 'bounce-tilt',
  },
  'benefits-section': {
    message: 'Simple, private and direct.',
    animation: 'enthusiastic',
  },
  faq: {
    message: 'Hmm... have a question?',
    animation: 'curious-tilt',
  },
  'site-footer': {
    message: 'Happy sharing!',
    animation: 'farewell',
  },
};

const DETACH_SCROLL_Y = 56;
const REDOCK_SCROLL_Y = 24;
const THINKING_DURATION_MS = 600;
const BUBBLE_VISIBLE_MS = 3500;
const BUBBLE_FADE_MS = 200;
const SECTION_DEBOUNCE_MS = 110;
const MOBILE_FLOATING_SIZE = 48;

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
 * Read safe-area insets from CSS env() variables.
 */
function readSafeAreaInsets() {
  if (typeof document === 'undefined') return { bottom: 0, right: 0 };
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom,0px);padding-right:env(safe-area-inset-right,0px);';
  document.body.appendChild(probe);
  const cs = window.getComputedStyle(probe);
  const bottom = parseFloat(cs.paddingBottom) || 0;
  const right = parseFloat(cs.paddingRight) || 0;
  document.body.removeChild(probe);
  return { bottom, right };
}

/**
 * Intelligent, single-instance scroll-aware robot mascot for SixDrop.
 * Read-only integration with connection & transfer state; includes thinking-dot
 * speech bubbles, spring detachment from navbar, and interactive Help Panel.
 */
function countTransferStates(transfers = []) {
  let sending = 0;
  let completed = 0;
  for (let i = 0; i < transfers.length; i++) {
    const t = transfers[i];
    if (t.status === 'completed') completed++;
    else if (t.direction === 'send' && (t.status === 'sending' || t.status === 'pending')) sending++;
  }
  return [sending, completed];
}

function areMascotPropsEqual(prev, next) {
  if (
    prev.connectionStatus !== next.connectionStatus ||
    (prev.connectedPeers?.length || 0) !== (next.connectedPeers?.length || 0) ||
    prev.animationsDisabled !== next.animationsDisabled ||
    prev.suppressBubble !== next.suppressBubble ||
    prev.onToggleAnimations !== next.onToggleAnimations ||
    prev.onHelpOpen !== next.onHelpOpen
  ) {
    return false;
  }
  const [prevSend, prevDone] = countTransferStates(prev.transfers);
  const [nextSend, nextDone] = countTransferStates(next.transfers);
  return prevSend === nextSend && prevDone === nextDone;
}

export const ScrollAwareMascot = React.memo(function ScrollAwareMascot({
  connectionStatus = 'idle',
  connectedPeers = [],
  transfers = [],
  animationsDisabled = false,
  onToggleAnimations,
  suppressBubble = false,
  onHelpOpen,
}) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const motionActive = !animationsDisabled && !prefersReducedMotion;

  const [activeSection, setActiveSection] = useState('sharing-workspace');
  const [animState, setAnimState] = useState('idle');
  const [isFloating, setIsFloating] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isHiddenInFloating, setIsHiddenInFloating] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Speech bubble state: null | 'thinking' | 'message'
  const [bubblePhase, setBubblePhase] = useState(null);
  const [bubbleExiting, setBubbleExiting] = useState(false);
  const [bubbleText, setBubbleText] = useState('');
  const [tapBounceKey, setTapBounceKey] = useState(0);
  const [prevSuppressBubble, setPrevSuppressBubble] = useState(suppressBubble);

  if (suppressBubble !== prevSuppressBubble) {
    setPrevSuppressBubble(suppressBubble);
    if (suppressBubble) {
      setBubbleExiting(false);
      setBubblePhase(null);
    }
  }

  const containerRef = useRef(null);
  const safeInsetsRef = useRef({ bottom: 0, right: 0 });
  const hasOverlayRef = useRef(false);
  const isFloatingRef = useRef(false);
  const motionActiveRef = useRef(motionActive);
  const isHelpOpenRef = useRef(false);
  const suppressBubbleRef = useRef(suppressBubble);
  const activeSectionRef = useRef('sharing-workspace');
  const lastTriggeredSectionRef = useRef('sharing-workspace');
  const lastScrollYRef = useRef(0);
  const scrollNudgeRef = useRef(0);

  // Read-only state tracking refs for edge transitions
  const prevConnectedCountRef = useRef(connectedPeers.length);
  const prevConnectionStatusRef = useRef(connectionStatus);
  const prevSendingCountRef = useRef(0);
  const prevCompletedCountRef = useRef(0);

  const thinkingTimerRef = useRef(null);
  const hideBubbleTimerRef = useRef(null);
  const fadeOutTimerRef = useRef(null);
  const sectionDebounceTimerRef = useRef(null);
  const rafRef = useRef(null);

  // Spring physics state (mutated inside rAF to avoid scroll re-renders)
  const springRef = useRef({
    x: 0,
    y: 0,
    scale: 1,
    vx: 0,
    vy: 0,
    vs: 0,
    targetX: 0,
    targetY: 0,
    targetScale: 1,
    settled: true,
    lastTime: 0,
  });

  useEffect(() => {
    motionActiveRef.current = motionActive;
  }, [motionActive]);

  useEffect(() => {
    isHelpOpenRef.current = isHelpOpen;
  }, [isHelpOpen]);

  const clearBubbleTimers = useCallback(() => {
    clearTimeout(thinkingTimerRef.current);
    clearTimeout(hideBubbleTimerRef.current);
    clearTimeout(fadeOutTimerRef.current);
  }, []);

  const dismissBubble = useCallback(
    (immediate = false) => {
      clearBubbleTimers();
      if (immediate || !motionActiveRef.current) {
        setBubbleExiting(false);
        setBubblePhase(null);
        return;
      }
      setBubbleExiting(true);
      fadeOutTimerRef.current = setTimeout(() => {
        setBubbleExiting(false);
        setBubblePhase(null);
      }, BUBBLE_FADE_MS);
    },
    [clearBubbleTimers]
  );

  useEffect(() => {
    suppressBubbleRef.current = suppressBubble;
    if (suppressBubble) {
      clearBubbleTimers();
    }
  }, [suppressBubble, clearBubbleTimers]);

  // Show thinking dots + 3–5deg tilt for 600ms, then reveal message for 3.5s, then fade out
  const triggerReaction = useCallback(
    (message, nextAnimation = 'idle') => {
      if (!message || isHelpOpenRef.current || hasOverlayRef.current || suppressBubbleRef.current) return;
      clearBubbleTimers();
      setBubbleExiting(false);
      setBubbleText(message);

      if (motionActiveRef.current) {
        setAnimState('thinking');
        setBubblePhase('thinking');
        thinkingTimerRef.current = setTimeout(() => {
          setAnimState(nextAnimation);
          setBubblePhase('message');
          hideBubbleTimerRef.current = setTimeout(() => {
            dismissBubble(false);
          }, BUBBLE_VISIBLE_MS);
        }, THINKING_DURATION_MS);
      } else {
        setAnimState('idle');
        setBubblePhase('message');
        hideBubbleTimerRef.current = setTimeout(() => {
          dismissBubble(true);
        }, BUBBLE_VISIBLE_MS);
      }
    },
    [clearBubbleTimers, dismissBubble]
  );

  // Initial welcome greeting when website opens
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isHelpOpenRef.current && !hasOverlayRef.current) {
        triggerReaction('Hey! Ready to share?', 'idle');
      }
    }, 550);
    return () => clearTimeout(timer);
  }, [triggerReaction]);

  // Read-only reaction to connection status & peer count transitions
  useEffect(() => {
    const prevCount = prevConnectedCountRef.current;
    const prevStatus = prevConnectionStatusRef.current;
    const nextCount = connectedPeers.length;

    prevConnectedCountRef.current = nextCount;
    prevConnectionStatusRef.current = connectionStatus;

    if (prevCount === 0 && nextCount > 0) {
      triggerReaction("We're connected!", 'success');
    } else if (prevCount > 0 && nextCount === 0) {
      triggerReaction("Oops! Let's reconnect.", 'curious-tilt');
    } else if (prevStatus !== 'connecting' && connectionStatus === 'connecting' && nextCount === 0) {
      triggerReaction("Let's connect your devices!", 'bounce-tilt');
    }
  }, [connectedPeers.length, connectionStatus, triggerReaction]);

  // Read-only reaction to transfer start & completion
  useEffect(() => {
    const sendingCount = transfers.filter(
      (t) => t.direction === 'send' && (t.status === 'sending' || t.status === 'pending')
    ).length;
    const completedCount = transfers.filter((t) => t.status === 'completed').length;

    const prevSending = prevSendingCountRef.current;
    const prevCompleted = prevCompletedCountRef.current;

    prevSendingCountRef.current = sendingCount;
    prevCompletedCountRef.current = completedCount;

    if (completedCount > prevCompleted) {
      triggerReaction('And... done!', 'success');
    } else if (prevSending === 0 && sendingCount > 0) {
      triggerReaction('Sending your files!', 'enthusiastic');
    }
  }, [transfers, triggerReaction]);

  // Compute target coordinates & visibility for current scroll/viewport
  const computeTarget = useCallback(() => {
    const anchor = document.querySelector('[data-mascot-anchor]');
    if (!anchor) return null;

    const anchorRect = anchor.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const visualVh = window.visualViewport ? window.visualViewport.height : vh;
    const scrollY = window.scrollY || window.pageYOffset || 0;

    // Static fallback when animations are disabled or prefers-reduced-motion is active
    if (!motionActiveRef.current) {
      if (isFloatingRef.current) {
        isFloatingRef.current = false;
        setIsFloating(false);
      }
      setIsHiddenInFloating(false);
      return {
        x: anchorRect.left,
        y: anchorRect.top,
        scale: 1,
        width: anchorRect.width,
        height: anchorRect.height,
        floating: false,
        hidden: false,
      };
    }

    // If a modal/bottom sheet is open (which locks body scroll and resets scrollY to 0),
    // preserve floating state & hide cleanly on mobile/overlays instead of flashing to navbar
    if (hasOverlayRef.current && vw < 768) {
      setIsHiddenInFloating(true);
      return {
        x: springRef.current.x || anchorRect.left,
        y: springRef.current.y || anchorRect.top,
        scale: springRef.current.scale || 1,
        width: anchorRect.width,
        height: anchorRect.height,
        floating: isFloatingRef.current,
        hidden: true,
      };
    }

    // Hysteresis between docked navbar and floating companion
    let nextFloating = isFloatingRef.current;
    if (!nextFloating && scrollY > DETACH_SCROLL_Y) {
      nextFloating = true;
    } else if (nextFloating && scrollY < REDOCK_SCROLL_Y) {
      nextFloating = false;
    }

    if (nextFloating !== isFloatingRef.current) {
      isFloatingRef.current = nextFloating;
      setIsFloating(nextFloating);
      springRef.current.settled = false;
    }

    if (!nextFloating) {
      setIsHiddenInFloating(false);
      return {
        x: anchorRect.left,
        y: anchorRect.top,
        scale: 1,
        width: anchorRect.width,
        height: anchorRect.height,
        floating: false,
        hidden: false,
      };
    }

    const mobile = vw < 768;
    const { bottom: safeBottom, right: safeRight } = safeInsetsRef.current;

    if (mobile) {
      const insufficientSpace = vw < 340 || vh < 460 || visualVh < 420;
      const hidden = insufficientSpace || hasOverlayRef.current;
      setIsHiddenInFloating(hidden);

      const baseSize = anchorRect.width || 50;
      const targetScale = MOBILE_FLOATING_SIZE / baseSize;
      const targetX = vw - MOBILE_FLOATING_SIZE - 16 - safeRight;
      const targetY = vh - MOBILE_FLOATING_SIZE - 18 - safeBottom + scrollNudgeRef.current * 0.4;

      return {
        x: targetX,
        y: targetY,
        scale: targetScale,
        width: anchorRect.width,
        height: anchorRect.height,
        floating: true,
        hidden,
      };
    }

    // Narrow tablet window (768–979px): hide floating mascot so it never covers content
    if (vw < 980 || vh < 480) {
      setIsHiddenInFloating(true);
      return {
        x: 20,
        y: vh * 0.3,
        scale: 0.78,
        width: anchorRect.width,
        height: anchorRect.height,
        floating: true,
        hidden: true,
      };
    }

    setIsHiddenInFloating(false);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
    const targetScale = 0.78;
    const targetX = Math.max(16, (vw - 860) / 2 - 96);
    const targetY = Math.min(
      vh - 124,
      Math.max(108, vh * 0.24 + progress * Math.min(185, vh * 0.22) + scrollNudgeRef.current)
    );

    return {
      x: targetX,
      y: targetY,
      scale: targetScale,
      width: anchorRect.width,
      height: anchorRect.height,
      floating: true,
      hidden: false,
    };
  }, []);

  const applyTransform = useCallback((x, y, scale, width, height) => {
    const el = containerRef.current;
    if (!el) return;
    if (width && height) {
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
    }
    el.style.setProperty('--mascot-inv-scale', (1 / (scale || 1)).toFixed(4));
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  }, []);

  const runSpringLoop = useCallback(() => {
    if (rafRef.current) return;

    const step = (now) => {
      // Smoothly decay scroll-direction drift back to 0 when scrolling stops
      scrollNudgeRef.current *= 0.86;
      if (Math.abs(scrollNudgeRef.current) < 0.05) {
        scrollNudgeRef.current = 0;
      }

      const target = computeTarget();
      const sp = springRef.current;
      if (!target) {
        rafRef.current = null;
        return;
      }

      sp.targetX = target.x;
      sp.targetY = target.y;
      sp.targetScale = target.scale;

      if ((!target.floating && sp.settled) || !motionActiveRef.current) {
        sp.x = target.x;
        sp.y = target.y;
        sp.scale = target.scale;
        sp.vx = 0;
        sp.vy = 0;
        sp.vs = 0;
        sp.settled = true;
        applyTransform(sp.x, sp.y, sp.scale, target.width, target.height);
        rafRef.current = null;
        return;
      }

      const dtMs = sp.lastTime ? Math.min(32, now - sp.lastTime) : 16.667;
      sp.lastTime = now;
      const stepFactor = dtMs / 16.667;

      const stiffness = 0.16;
      const damping = Math.pow(0.76, stepFactor);

      sp.vx = (sp.vx + (sp.targetX - sp.x) * stiffness * stepFactor) * damping;
      sp.vy = (sp.vy + (sp.targetY - sp.y) * stiffness * stepFactor) * damping;
      sp.vs = (sp.vs + (sp.targetScale - sp.scale) * stiffness * stepFactor) * damping;

      sp.x += sp.vx * stepFactor;
      sp.y += sp.vy * stepFactor;
      sp.scale += sp.vs * stepFactor;

      const dist =
        Math.abs(sp.targetX - sp.x) +
        Math.abs(sp.targetY - sp.y) +
        Math.abs(sp.targetScale - sp.scale) * 40;
      const speed = Math.abs(sp.vx) + Math.abs(sp.vy) + Math.abs(sp.vs) * 40;

      if (dist < 0.35 && speed < 0.08 && scrollNudgeRef.current === 0) {
        sp.x = sp.targetX;
        sp.y = sp.targetY;
        sp.scale = sp.targetScale;
        sp.vx = 0;
        sp.vy = 0;
        sp.vs = 0;
        sp.settled = true;
        sp.lastTime = 0;
        applyTransform(sp.x, sp.y, sp.scale, target.width, target.height);
        rafRef.current = null;
        return;
      }

      sp.settled = false;
      applyTransform(sp.x, sp.y, sp.scale, target.width, target.height);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [applyTransform, computeTarget]);

  // Initial synchronous layout measurement to avoid 1-frame flash at (0,0)
  useLayoutEffect(() => {
    safeInsetsRef.current = readSafeAreaInsets();
    lastScrollYRef.current = window.scrollY || 0;
    const initial = computeTarget();
    if (initial) {
      springRef.current.x = initial.x;
      springRef.current.y = initial.y;
      springRef.current.scale = initial.scale;
      springRef.current.settled = true;
      applyTransform(initial.x, initial.y, initial.scale, initial.width, initial.height);
      if (containerRef.current) {
        containerRef.current.dataset.measured = 'true';
      }
    }
  }, [applyTransform, computeTarget]);

  // Scroll, resize, and visualViewport listeners (no React state changes per scroll tick)
  useEffect(() => {
    const handleScrollOrResize = () => {
      setIsMobileViewport(window.innerWidth < 768);
      safeInsetsRef.current = readSafeAreaInsets();

      const currentScrollY = window.scrollY || window.pageYOffset || 0;
      const delta = currentScrollY - lastScrollYRef.current;
      lastScrollYRef.current = currentScrollY;
      if (Math.abs(delta) > 0 && isFloatingRef.current) {
        scrollNudgeRef.current = Math.max(-7, Math.min(7, delta * 0.25));
      }

      if (isFloatingRef.current) {
        springRef.current.settled = false;
      }
      runSpringLoop();
    };

    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    window.visualViewport?.addEventListener('resize', handleScrollOrResize);

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
      window.visualViewport?.removeEventListener('resize', handleScrollOrResize);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [runSpringLoop]);

  useEffect(() => {
    springRef.current.settled = false;
    runSpringLoop();
  }, [motionActive, runSpringLoop]);

  // Observe active modals / bottom sheets to hide floating mascot on mobile
  useEffect(() => {
    const checkOverlay = () => {
      const hasDialog = Boolean(document.querySelector('[role="dialog"], [aria-modal="true"]'));
      if (hasDialog !== hasOverlayRef.current) {
        hasOverlayRef.current = hasDialog;
        if (hasDialog) {
          dismissBubble(true);
        }
        runSpringLoop();
      }
    };

    checkOverlay();
    const observer = new MutationObserver(checkOverlay);
    observer.observe(document.body, {
      childList: true,
      subtree: false,
    });

    return () => observer.disconnect();
  }, [dismissBubble, runSpringLoop]);

  // Section-aware detection via IntersectionObserver
  useEffect(() => {
    const elements = SECTION_IDS.map((id) => document.getElementById(id)).filter(Boolean);
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const ratios = new Map();

    const pickActiveSection = () => {
      if (hasOverlayRef.current) return;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const vh = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;

      let candidate = activeSectionRef.current;

      if (scrollY <= REDOCK_SCROLL_Y) {
        candidate = 'sharing-workspace';
      } else if (scrollY + vh >= docHeight - 6 && document.getElementById('site-footer')) {
        candidate = 'site-footer';
      } else {
        let bestScore = -1;
        for (const id of SECTION_IDS) {
          const entry = ratios.get(id);
          if (!entry || entry.ratio <= 0) continue;
          const centerOffset = Math.abs(entry.centerY - vh * 0.45);
          const score = entry.ratio * 2 - centerOffset / Math.max(1, vh);
          if (score > bestScore) {
            bestScore = score;
            candidate = id;
          }
        }
      }

      if (candidate === activeSectionRef.current) return;

      clearTimeout(sectionDebounceTimerRef.current);
      sectionDebounceTimerRef.current = setTimeout(() => {
        if (candidate === activeSectionRef.current || hasOverlayRef.current) return;
        activeSectionRef.current = candidate;
        setActiveSection(candidate);

        if (lastTriggeredSectionRef.current === candidate) return;
        lastTriggeredSectionRef.current = candidate;

        if (candidate === 'sharing-workspace') {
          const msg =
            prevConnectedCountRef.current > 0
              ? "We're connected!"
              : "Let's connect your devices!";
          triggerReaction(msg, 'idle');
          return;
        }

        const state = SECTION_REACTIONS[candidate];
        if (state?.message) {
          triggerReaction(state.message, state.animation);
        }
      }, SECTION_DEBOUNCE_MS);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const rect = entry.boundingClientRect;
          ratios.set(entry.target.id, {
            ratio: entry.isIntersecting ? entry.intersectionRatio : 0,
            centerY: rect.top + rect.height / 2,
          });
        }
        pickActiveSection();
      },
      {
        threshold: [0, 0.15, 0.35, 0.55, 0.75],
        rootMargin: '-10% 0px -18% 0px',
      }
    );

    elements.forEach((el) => observer.observe(el));

    const handleBoundaryScroll = () => {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const vh = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (scrollY <= REDOCK_SCROLL_Y || scrollY + vh >= docHeight - 6) {
        pickActiveSection();
      }
    };
    window.addEventListener('scroll', handleBoundaryScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleBoundaryScroll);
      clearTimeout(sectionDebounceTimerRef.current);
    };
  }, [triggerReaction]);

  // React gently when user expands an FAQ item
  useEffect(() => {
    const handleFaqExpand = () => {
      if (isHelpOpenRef.current || hasOverlayRef.current) return;
      if (motionActiveRef.current) {
        setTapBounceKey((k) => k + 1);
      }
      triggerReaction('Good question!', 'bounce-tilt');
    };

    window.addEventListener('sixdrop:faq-expand', handleFaqExpand);
    return () => window.removeEventListener('sixdrop:faq-expand', handleFaqExpand);
  }, [triggerReaction]);

  // Cleanup all bubble timers on unmount
  useEffect(() => {
    return () => {
      clearBubbleTimers();
    };
  }, [clearBubbleTimers]);

  const handleMascotClick = () => {
    if (motionActive) {
      setTapBounceKey((k) => k + 1);
      setAnimState('bounce-tilt');
    }
    dismissBubble(true);
    setIsHelpOpen((open) => {
      const next = !open;
      if (next) onHelpOpen?.();
      return next;
    });
  };

  const handleGuideClosed = useCallback(() => {
    if (!motionActiveRef.current) return;
    setTapBounceKey((k) => k + 1);
    setAnimState('bounce-tilt');
    setTimeout(() => {
      setAnimState('idle');
    }, 560);
  }, []);

  const stateAnimClass = !motionActive
    ? ''
    : animState === 'thinking'
    ? 'sixdrop-mascot-thinking-tilt'
    : animState === 'success'
    ? 'sixdrop-mascot-state-success'
    : animState === 'bounce-tilt'
    ? 'sixdrop-mascot-state-bounce-tilt'
    : animState === 'enthusiastic'
    ? 'sixdrop-mascot-state-enthusiastic'
    : animState === 'curious-tilt'
    ? 'sixdrop-mascot-state-curious-tilt'
    : animState === 'farewell'
    ? 'sixdrop-mascot-state-farewell'
    : '';

  const isVisible = !isFloating || !isHiddenInFloating;
  const bubbleBelow = !isFloating;
  const bubbleAlignRight = isFloating && isMobileViewport;

  return (
    <>
      <div
        ref={containerRef}
        data-mascot-root
        data-mascot-floating={isFloating ? 'true' : 'false'}
        data-mascot-section={activeSection}
        data-mascot-motion={motionActive ? 'on' : 'off'}
        className="fixed top-0 left-0 z-[41] origin-top-left pointer-events-none select-none"
        style={{
          opacity: isVisible ? 1 : 0,
          transition: motionActive ? 'opacity 180ms ease' : 'none',
          willChange: 'transform, opacity',
        }}
      >
        <div className="relative w-full h-full">
          {/* Contextual Speech Bubble */}
          {bubblePhase && isVisible && !isHelpOpen && !suppressBubble && (
            <div
              role="status"
              aria-live="polite"
              className={`pointer-events-auto absolute z-20 ${
                bubbleBelow
                  ? 'top-full left-1 min-[1150px]:-left-16 mt-2'
                  : bubbleAlignRight
                  ? 'bottom-full right-0 mb-2.5'
                  : 'bottom-full left-0 mb-2.5'
              }`}
              style={{
                transform: isFloating ? 'scale(var(--mascot-inv-scale, 1))' : 'none',
                transformOrigin: bubbleBelow
                  ? 'top left'
                  : bubbleAlignRight
                  ? 'bottom right'
                  : 'bottom left',
              }}
            >
              <div
                className="relative w-max max-w-[215px] rounded-[16px] bg-white/95 dark:bg-[#171A21]/95 backdrop-blur-md border border-slate-200/90 dark:border-[#252A33] text-slate-800 dark:text-[#F5F6FA] shadow-sm dark:shadow-[0_6px_20px_rgba(0,0,0,0.4)] px-3 py-2 flex items-center gap-2 transition-[opacity,transform] duration-200"
                style={{
                  opacity: bubbleExiting ? 0 : 1,
                  transform: bubbleExiting ? 'translate3d(0, 4px, 0)' : 'translate3d(0, 0, 0)',
                }}
              >
                {bubblePhase === 'thinking' ? (
                  <div className="flex items-center gap-1 py-0.5 px-1" aria-label="Thinking">
                    <span className="sixdrop-thinking-dot w-1.5 h-1.5 rounded-full bg-slate-500 dark:bg-[#9CA3AF]" />
                    <span
                      className="sixdrop-thinking-dot w-1.5 h-1.5 rounded-full bg-slate-500 dark:bg-[#9CA3AF]"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="sixdrop-thinking-dot w-1.5 h-1.5 rounded-full bg-slate-500 dark:bg-[#9CA3AF]"
                      style={{ animationDelay: '300ms' }}
                    />
                  </div>
                ) : (
                  <>
                    <span className="text-[12.5px] font-medium leading-snug">
                      {bubbleText}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissBubble(false);
                      }}
                      aria-label="Dismiss mascot message"
                      className="text-slate-400 hover:text-slate-700 dark:text-[#9CA3AF] dark:hover:text-[#F5F6FA] p-0.5 rounded-full transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </>
                )}

                {/* Directional Tail */}
                <span
                  aria-hidden="true"
                  className={`absolute w-2.5 h-2.5 rotate-45 bg-white/95 dark:bg-[#171A21]/95 border-slate-200/90 dark:border-[#252A33] ${
                    bubbleBelow
                      ? '-top-[5px] left-5 min-[1150px]:left-[88px] border-t border-l'
                      : bubbleAlignRight
                      ? '-bottom-[5px] right-4 border-b border-r'
                      : '-bottom-[5px] left-5 border-b border-r'
                  }`}
                />
              </div>
            </div>
          )}

          {/* Single Transparent Robot Mascot Button */}
          <button
            type="button"
            onClick={handleMascotClick}
            disabled={!isVisible}
            aria-expanded={isHelpOpen}
            aria-label="Open SixDrop guide, FAQ, and privacy info"
            title="SixDrop Guide"
            className={`mascot-trigger w-full h-full flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5295FF] touch-manipulation ${
              isVisible ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
            }`}
          >
            <div className={`w-full h-full ${motionActive ? 'animate-mascot-float' : ''}`}>
              <div
                key={tapBounceKey}
                className={`w-full h-full ${tapBounceKey > 0 ? 'sixdrop-mascot-tap-bounce' : ''}`}
              >
                <div className={`w-full h-full mascot-interactive ${stateAnimClass}`}>
                  <img
                    src="/mascot.png"
                    alt="SixDrop Robot Mascot"
                    draggable={false}
                    className="w-full h-full object-contain select-none pointer-events-none"
                  />
                </div>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Independent Holographic Guide Panel / Mobile Bottom Sheet */}
      <MascotHelpPanel
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        onGuideClosed={handleGuideClosed}
        isMobile={isMobileViewport}
        prefersReducedMotion={!motionActive}
        mascotAnimationsEnabled={!animationsDisabled}
        onToggleMascotAnimations={onToggleAnimations}
      />
    </>
  );
}, areMascotPropsEqual);
