import React, { useState, useEffect, useRef } from 'react';
import { HOW_IT_WORKS_STEPS, FEATURE_ITEMS, FAQ_ITEMS } from '../data/helpContent';

/**
 * Observe once when an element enters the viewport for lightweight sequential reveal.
 */
function useRevealOnView(ref) {
  const [revealed, setRevealed] = useState(() => {
    if (typeof window === 'undefined') return true;
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  });

  useEffect(() => {
    if (revealed) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      const timer = setTimeout(() => setRevealed(true), 0);
      return () => clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, revealed]);

  return revealed;
}

export const SeoContent = React.memo(function SeoContent({ compact }) {
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  const stepsRef = useRef(null);
  const stepsVisible = useRevealOnView(stepsRef);

  const toggleFaq = (index) => {
    const next = openFaqIndex === index ? null : index;
    setOpenFaqIndex(next);
    if (next !== null && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sixdrop:faq-expand', { detail: { index: next } }));
    }
  };

  return (
    <section
      aria-label="About SixDrop"
      className="relative z-10 w-full max-w-[860px] mx-auto px-4 sm:px-6 pt-8 pb-14 border-t border-[#DCE3ED] dark:border-[#252A33]/70 text-[#64748B] dark:text-[#9CA3AF] flex flex-col gap-12 sm:gap-14"
    >
      {/* 1. Compact Introduction & Three-Step Visual Guide */}
      <div id="how-it-works" ref={stepsRef} className="scroll-mt-24 flex flex-col gap-7 sm:gap-8">
        <div className="text-center max-w-md mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-[#111827] dark:text-[#F5F6FA]">
            {compact ? 'How it works' : 'Sharing, simplified.'}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] dark:text-[#9CA3AF]">
            Send files and text directly between your devices.
          </p>
        </div>

        {/* Three-Step Horizontal Guide with Animated Dotted Connector */}
        <div className="relative grid grid-cols-3 gap-2 sm:gap-6 items-start">
          {/* Subtle animated dotted line connecting the 3 step icons */}
          <div
            aria-hidden="true"
            className="sixdrop-dotted-connector pointer-events-none absolute top-[21px] sm:top-[23px] left-[16.666%] right-[16.666%] h-px"
          />

          {HOW_IT_WORKS_STEPS.map(({ step, label, shortLabel, shortDescription, description, icon: Icon }, idx) => (
            <div
              key={step}
              className="group relative flex flex-col items-center text-center px-1"
              style={{
                opacity: stepsVisible ? 1 : 0,
                transform: stepsVisible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 10px, 0)',
                transition: `opacity 240ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 85}ms, transform 240ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 85}ms`,
              }}
            >
              {/* Step Icon Node */}
              <div className="relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FFFFFF] dark:bg-[#171A21] border border-[#DCE3ED] dark:border-[#252A33] shadow-xs dark:shadow-none flex items-center justify-center text-[#2563EB] dark:text-[#5295FF] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:border-[#2563EB]/45 dark:group-hover:border-[#5295FF]/40">
                <Icon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#111827] dark:bg-[#F5F6FA] text-white dark:text-[#08090B] text-[9px] font-bold flex items-center justify-center leading-none">
                  {step}
                </span>
              </div>

              <h3 className="mt-3 text-[12px] sm:text-[13px] font-semibold text-[#111827] dark:text-[#F5F6FA] leading-tight">
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{label}</span>
              </h3>
              <p className="mt-1 text-[11px] sm:text-xs text-[#64748B] dark:text-[#9CA3AF] leading-snug max-w-[190px]">
                {compact ? shortDescription : description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Compact Feature Strip */}
      <div id="benefits-section" className="scroll-mt-24 flex flex-col gap-4">
        <h2 className="text-sm sm:text-[15px] font-semibold tracking-[-0.015em] text-[#111827] dark:text-[#F5F6FA]">
          Designed for simplicity.
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 rounded-2xl border border-[#DCE3ED] dark:border-[#252A33] bg-[#FFFFFF] dark:bg-[#111318]/80 shadow-[0_4px_16px_rgba(17,24,39,0.03)] dark:shadow-none overflow-hidden">
          {FEATURE_ITEMS.map(({ icon: Icon, title, shortTitle, description }, idx) => {
            const isTopRowMobile = idx < 2;
            const isLeftColMobile = idx % 2 === 0;
            const isLastDesktop = idx === FEATURE_ITEMS.length - 1;

            return (
              <div
                key={title}
                className={`group p-3.5 sm:p-4 flex flex-col gap-2 transition-colors duration-150 hover:bg-[#F5F7FB] dark:hover:bg-[#171A21]/70 ${
                  isTopRowMobile ? 'border-b md:border-b-0' : ''
                } ${
                  isLeftColMobile ? 'border-r' : 'md:border-r'
                } ${
                  isLastDesktop ? 'md:border-r-0' : ''
                } border-[#DCE3ED] dark:border-[#252A33]`}
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#64748B] dark:text-[#9CA3AF] group-hover:text-[#2563EB] dark:group-hover:text-[#5295FF] transition-[color,transform] duration-150 group-hover:scale-105 shrink-0" />
                  <h3 className="text-xs sm:text-[13px] font-semibold text-[#111827] dark:text-[#F5F6FA] leading-tight">
                    {compact ? shortTitle : title}
                  </h3>
                </div>
                <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-[#9CA3AF] leading-snug">
                  {description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Compact, Premium FAQ Card */}
      <div
        id="faq"
        className="scroll-mt-24 w-full max-w-[860px] mx-auto rounded-[20px] sm:rounded-[22px] bg-[#FFFFFF] dark:bg-[#111318]/90 border border-[#DCE3ED] dark:border-[#252A33] shadow-[0_8px_24px_rgba(17,24,39,0.04)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.35)] overflow-hidden"
      >
        <div className="px-4 pt-5 pb-3.5 sm:px-7 sm:pt-6 sm:pb-4">
          <h2 className="text-base sm:text-lg font-semibold tracking-[-0.02em] text-[#111827] dark:text-[#F5F6FA]">
            {compact ? 'FAQ' : 'Good to know'}
          </h2>
          <p className="mt-1 text-xs sm:text-[13px] text-[#64748B] dark:text-[#9CA3AF]">
            Short answers to common questions.
          </p>
        </div>

        <div className="border-t border-[#DCE3ED] dark:border-[#252A33] divide-y divide-[#DCE3ED] dark:divide-[#252A33]">
          {FAQ_ITEMS.map(({ question, answer }, index) => {
            const isOpen = openFaqIndex === index;
            const buttonId = `faq-trigger-${index}`;
            const panelId = `faq-panel-${index}`;

            return (
              <div
                key={question}
                className={`transition-colors duration-150 ${
                  isOpen
                    ? 'bg-[#F5F7FB] dark:bg-[#171A21]/55'
                    : 'hover:bg-[#F5F7FB]/80 dark:hover:bg-[#171A21]/45'
                }`}
              >
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleFaq(index)}
                  className="group w-full px-4 py-3.5 sm:px-7 sm:py-4 flex items-center justify-between gap-4 text-left text-[13.5px] sm:text-[14.5px] font-medium text-[#111827] dark:text-[#F5F6FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#5295FF] cursor-pointer select-none"
                >
                  <span className="leading-snug">{question}</span>
                  <span
                    aria-hidden="true"
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center shrink-0 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isOpen
                        ? 'bg-[#EAF1FF] border-[#C7DAFF] text-[#2563EB] dark:bg-[#5295FF]/15 dark:border-[#5295FF]/35 dark:text-[#5295FF]'
                        : 'bg-[#F5F7FB] border-[#DCE3ED] text-[#64748B] group-hover:bg-[#FFFFFF] group-hover:text-[#111827] dark:bg-[#171A21] dark:border-[#252A33] dark:text-[#9CA3AF] dark:group-hover:bg-[#222732] dark:group-hover:border-[#323946] dark:group-hover:text-[#F5F6FA]'
                    }`}
                  >
                    <span className="faq-icon" />
                  </span>
                </button>
                <div
                  id={panelId}
                  aria-hidden={!isOpen}
                  role="region"
                  aria-labelledby={buttonId}
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="px-4 pb-4 sm:px-7 sm:pb-5 pr-12 sm:pr-16 text-xs sm:text-[13px] leading-relaxed text-[#64748B] dark:text-[#9CA3AF]">
                      {answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});
