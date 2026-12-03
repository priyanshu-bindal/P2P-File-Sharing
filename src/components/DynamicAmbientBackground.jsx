import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Film,
  FileText,
  Folder,
  Code2,
  Clipboard,
  Smartphone,
  Share2,
  Wifi,
} from 'lucide-react';

/**
 * Asymmetric floating capability icons positioned strictly within the horizontal margins.
 * Tiers: 'tablet' (shown when margin >= 56px), 'laptop' (>= 110px), 'desktop' (>= 190px).
 */
const FLOATING_ITEMS = [
  // Left margin (outer / upper & lower pockets so floating mascot lane stays clear)
  {
    id: 'photo',
    icon: Image,
    side: 'left',
    top: '15%',
    offset: '3.5%',
    size: 44,
    rotate: -4,
    floatDist: 9,
    duration: '8.5s',
    delay: '0s',
    layer: 1,
    minTier: 'desktop',
  },
  {
    id: 'code',
    icon: Code2,
    side: 'left',
    top: '36%',
    offset: '2.2%',
    size: 38,
    rotate: 3,
    floatDist: 7,
    duration: '10.2s',
    delay: '-3.1s',
    layer: 2,
    minTier: 'tablet',
  },
  {
    id: 'folder',
    icon: Folder,
    side: 'left',
    top: '61%',
    offset: '4.8%',
    size: 46,
    rotate: -3,
    floatDist: 11,
    duration: '9.4s',
    delay: '-1.8s',
    layer: 3,
    minTier: 'laptop',
  },
  {
    id: 'device-left',
    icon: Smartphone,
    side: 'left',
    top: '80%',
    offset: '2.8%',
    size: 40,
    rotate: 4,
    floatDist: 8,
    duration: '11.4s',
    delay: '-5.2s',
    layer: 1,
    minTier: 'laptop',
  },

  // Right margin (asymmetric rhythm)
  {
    id: 'doc',
    icon: FileText,
    side: 'right',
    top: '18%',
    offset: '4.5%',
    size: 44,
    rotate: 4,
    floatDist: 10,
    duration: '9.0s',
    delay: '-2.4s',
    layer: 2,
    minTier: 'tablet',
  },
  {
    id: 'video',
    icon: Film,
    side: 'right',
    top: '39%',
    offset: '2.6%',
    size: 42,
    rotate: -3.5,
    floatDist: 8,
    duration: '7.6s',
    delay: '-4.0s',
    layer: 3,
    minTier: 'laptop',
  },
  {
    id: 'clipboard',
    icon: Clipboard,
    side: 'right',
    top: '59%',
    offset: '5.2%',
    size: 38,
    rotate: 2.5,
    floatDist: 12,
    duration: '10.8s',
    delay: '-1.2s',
    layer: 1,
    minTier: 'desktop',
  },
  {
    id: 'share',
    icon: Share2,
    side: 'right',
    top: '77%',
    offset: '3.0%',
    size: 44,
    rotate: -4,
    floatDist: 9,
    duration: '8.2s',
    delay: '-6.1s',
    layer: 2,
    minTier: 'laptop',
  },
  {
    id: 'wifi',
    icon: Wifi,
    side: 'right',
    top: '28%',
    offset: '10.5%',
    size: 36,
    rotate: -2,
    floatDist: 6,
    duration: '11.8s',
    delay: '-3.7s',
    layer: 1,
    minTier: 'desktop',
  },
];

const TIER_RANK = {
  mobile: 0,
  tablet: 1,
  laptop: 2,
  desktop: 3,
};

function computeMarginTier() {
  if (typeof window === 'undefined') return 'mobile';
  const vw = window.innerWidth;
  if (vw < 768) return 'mobile';

  // Measure actual horizontal margin outside the centered content container
  const mainMargin = Math.max(0, (vw - 672) / 2);
  const seoMargin = Math.max(0, (vw - 860) / 2);

  if (seoMargin >= 190) return 'desktop';
  if (seoMargin >= 110) return 'laptop';
  if (mainMargin >= 96) return 'tablet';
  return 'mobile';
}

/**
 * Subtle, connection-aware ambient background illustrations and orbital geometry
 * positioned in the unused horizontal margins of Sixdrop.
 */
export function DynamicAmbientBackground({
  connectionStatus = 'idle',
  connectedPeers = [],
  transfers = [],
}) {
  const [tier, setTier] = useState(computeMarginTier);
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );
  const [successRippleKey, setSuccessRippleKey] = useState(0);

  const rootRef = useRef(null);
  const rafRef = useRef(null);
  const targetParallaxRef = useRef({ x: 0, y: 0 });
  const prevCompletedRef = useRef(
    transfers.filter((t) => t.status === 'completed').length
  );

  const isConnected = connectionStatus === 'connected' || connectedPeers.length > 0;
  const isTransferring = transfers.some(
    (t) => t.status === 'sending' || t.status === 'receiving' || t.status === 'pending'
  );
  const completedCount = transfers.filter((t) => t.status === 'completed').length;

  // Trigger brief, subtle success ripple on transfer completion
  useEffect(() => {
    if (completedCount > prevCompletedRef.current) {
      const timer = setTimeout(() => {
        setSuccessRippleKey((k) => k + 1);
      }, 0);
      prevCompletedRef.current = completedCount;
      return () => clearTimeout(timer);
    }
    prevCompletedRef.current = completedCount;
  }, [completedCount]);

  // Adapt decorative density to actual available margin space
  useEffect(() => {
    const handleResize = () => setTier(computeMarginTier());
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Pause continuous background animations when browser tab is hidden
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Subtle desktop cursor parallax (disabled on touch/mobile & reduced-motion)
  useEffect(() => {
    if (typeof window === 'undefined' || tier === 'mobile') return;
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    const applyParallax = () => {
      rafRef.current = null;
      const el = rootRef.current;
      if (!el) return;
      el.style.setProperty('--bg-px', `${targetParallaxRef.current.x.toFixed(2)}px`);
      el.style.setProperty('--bg-py', `${targetParallaxRef.current.y.toFixed(2)}px`);
    };

    const schedule = () => {
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(applyParallax);
      }
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      targetParallaxRef.current = { x: nx * 8, y: ny * 7 };
      schedule();
    };

    const handlePointerLeave = () => {
      targetParallaxRef.current = { x: 0, y: 0 };
      schedule();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [tier]);

  const currentRank = TIER_RANK[tier] || 0;
  const visibleItems = FLOATING_ITEMS.filter((item) => currentRank >= TIER_RANK[item.minTier]);
  const showOrbitals = tier === 'desktop' || tier === 'laptop';

  const bgState = isTransferring ? 'transfer' : isConnected ? 'connected' : 'idle';

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-bg-state={bgState}
      data-bg-paused={isTabHidden ? 'true' : 'false'}
      className="sixdrop-ambient-root fixed inset-0 overflow-hidden pointer-events-none select-none z-0 transition-colors duration-300"
    >
      {/* Subtle radial ambient foundation (retained across all screen sizes including mobile) */}
      <div
        className="absolute top-[-12%] left-[14%] w-[540px] h-[540px] rounded-full opacity-75 dark:opacity-100 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(circle, rgba(37, 99, 235, 0.065) 0%, rgba(14, 165, 233, 0.018) 42%, transparent 72%)',
        }}
      />
      <div
        className="absolute bottom-[-12%] right-[14%] w-[500px] h-[500px] rounded-full opacity-75 dark:opacity-100 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(circle, rgba(32, 80, 100, 0.09) 0%, rgba(23, 42, 66, 0.03) 45%, transparent 72%)',
        }}
      />

      {/* Orbital Rings, Curved Paths & Particles (Laptop + Desktop Margins Only) */}
      {showOrbitals && (
        <div
          className="sixdrop-ambient-parallax sixdrop-ambient-enter absolute inset-0"
          style={{ '--parallax-mult': '0.55' }}
        >
          <svg
            className="w-full h-full [mask-image:radial-gradient(ellipse_62%_78%_at_50%_50%,transparent_36%,black_84%)]"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
          >
            {/* Slow Rotating Left Orbital Ellipses */}
            <g className="sixdrop-orbit-slow" style={{ transformOrigin: '160px 440px' }}>
              <circle
                cx="160"
                cy="440"
                r="235"
                className="stroke-blue-300/35 dark:stroke-[#25364A]/65 transition-colors duration-500"
                strokeWidth="1"
              />
              <ellipse
                cx="160"
                cy="440"
                rx="300"
                ry="190"
                transform="rotate(-18 160 440)"
                className="stroke-blue-300/25 dark:stroke-[#25364A]/50 transition-colors duration-500"
                strokeWidth="1"
                strokeDasharray="4 8"
              />
            </g>

            {/* Slow Rotating Right Orbital Ellipses */}
            <g className="sixdrop-orbit-reverse" style={{ transformOrigin: '1280px 460px' }}>
              <circle
                cx="1280"
                cy="460"
                r="245"
                className="stroke-blue-300/35 dark:stroke-[#25364A]/65 transition-colors duration-500"
                strokeWidth="1"
              />
              <ellipse
                cx="1280"
                cy="460"
                rx="310"
                ry="195"
                transform="rotate(20 1280 460)"
                className="stroke-blue-300/25 dark:stroke-[#25364A]/50 transition-colors duration-500"
                strokeWidth="1"
                strokeDasharray="3 9"
              />
            </g>

            {/* Curved Data Paths & Connection Nodes */}
            <path
              d="M -20 220 C 120 260, 170 430, 60 640"
              className={`sixdrop-data-path transition-colors duration-500 ${
                isConnected
                  ? 'stroke-emerald-500/30 dark:stroke-[#34C99A]/25'
                  : 'stroke-blue-400/25 dark:stroke-[#42658A]/35'
              }`}
              strokeWidth="1.15"
              strokeDasharray="5 7"
            />
            <path
              d="M 1460 200 C 1310 280, 1270 480, 1380 690"
              className={`sixdrop-data-path sixdrop-data-path-reverse transition-colors duration-500 ${
                isConnected
                  ? 'stroke-cyan-500/30 dark:stroke-[#205064]/55'
                  : 'stroke-blue-400/25 dark:stroke-[#42658A]/35'
              }`}
              strokeWidth="1.15"
              strokeDasharray="5 7"
            />

            {/* Connection Nodes */}
            {[
              { cx: 102, cy: 312 },
              { cx: 124, cy: 506 },
              { cx: 1335, cy: 325 },
              { cx: 1312, cy: 530 },
            ].map((node, i) => (
              <g key={i}>
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r="3"
                  className={`transition-colors duration-500 ${
                    isConnected
                      ? 'fill-emerald-500/45 dark:fill-[#34C99A]/45'
                      : 'fill-blue-400/35 dark:fill-[#42658A]/45'
                  }`}
                />
                {isConnected && (
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r="7"
                    className="sixdrop-node-pulse stroke-emerald-500/35 dark:stroke-[#34C99A]/35"
                    strokeWidth="1"
                    style={{ animationDelay: `${i * 700}ms` }}
                  />
                )}
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* Subtle Transfer-Completed Success Ripple */}
      {successRippleKey > 0 && showOrbitals && (
        <div
          key={successRippleKey}
          className="sixdrop-success-ripple absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-emerald-400/30 dark:border-[#34C99A]/25"
        />
      )}

      {/* Floating Outline Capability Illustrations */}
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const sizePx = tier === 'laptop' ? Math.round(item.size * 0.86) : item.size;
        const parallaxMult = item.layer === 1 ? '0.6' : item.layer === 2 ? '0.9' : '1.15';

        return (
          <div
            key={item.id}
            className="sixdrop-ambient-parallax sixdrop-ambient-enter absolute"
            style={{
              top: item.top,
              [item.side]: item.offset,
              '--parallax-mult': parallaxMult,
            }}
          >
            <div
              className="sixdrop-ambient-float rounded-2xl flex items-center justify-center border backdrop-blur-[2px] transition-colors duration-300 bg-white/45 border-blue-200/55 text-slate-500/50 dark:bg-[#172A42]/20 dark:border-[#42658A]/25 dark:text-[#42658A]/65"
              style={{
                width: `${sizePx}px`,
                height: `${sizePx}px`,
                '--float-dist': `${item.floatDist}px`,
                '--base-rot': `${item.rotate}deg`,
                animationDuration: item.duration,
                animationDelay: item.delay,
              }}
            >
              <Icon
                strokeWidth={1.6}
                style={{
                  width: `${Math.round(sizePx * 0.45)}px`,
                  height: `${Math.round(sizePx * 0.45)}px`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
