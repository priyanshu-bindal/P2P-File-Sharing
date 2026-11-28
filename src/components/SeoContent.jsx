import React, { useState } from 'react';
import {
  Zap,
  ShieldCheck,
  Infinity as InfinityIcon,
  Smartphone,
  Lock,
  Cpu,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';

const CARD_SURFACE_CLASS =
  'rounded-[14px] bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs';

const SECTION_HEADING_CLASS =
  'flex items-center gap-2 text-left text-[13px] font-semibold uppercase tracking-[0.06em] text-slate-900 dark:text-white';

const HOW_TO_STEPS = [
  {
    step: 1,
    badgeClass: 'bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400',
    title: 'Connect Devices',
    description: (
      <>
        Open Sixdrop on both devices. Enter the 6-character code, scan the QR code, or share the{' '}
        <strong>Invite Friend</strong> link to pair.
      </>
    ),
  },
  {
    step: 2,
    badgeClass: 'bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    title: 'Share Any File',
    description: (
      <>
        On the <strong>Files Transfer</strong> tab, drag &amp; drop or select any photo, video, or
        document to send it straight to the other device.
      </>
    ),
  },
  {
    step: 3,
    badgeClass: 'bg-cyan-100 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
    title: 'Share Text & Links',
    description: (
      <>
        Switch to <strong>Text &amp; Clipboard</strong>, paste any message, URL, or code snippet,
        and send it for one-tap copying on the other screen.
      </>
    ),
  },
];

const WHY_P2P_CARDS = [
  {
    icon: Zap,
    iconBoxClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    title: 'Zero Upload Lag',
    description:
      'Traditional cloud tools make you upload 100% of the file before your friend can start downloading. Sixdrop streams chunks immediately as they are read.',
  },
  {
    icon: Lock,
    iconBoxClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    title: 'Total Privacy by Design',
    description:
      'Your data stays strictly between peer devices. We do not store, scan, log, or inspect your files, documents, or clipboard contents.',
  },
  {
    icon: InfinityIcon,
    iconBoxClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    title: 'No File Size Limits',
    description:
      'Transfer gigabytes of RAW photos, 4K videos, database backups, or ZIP archives without paying for storage plans or hitting arbitrary file caps.',
  },
  {
    icon: Smartphone,
    iconBoxClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    title: 'Universal Cross-Platform',
    description:
      'Works seamlessly between iOS, Android, macOS, Windows, and Linux. No apps or drivers required—just open your favorite web browser.',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Are my files stored on your servers?',
    answer:
      'No. Sixdrop uses WebRTC (Web Real-Time Communication) to pipe files directly from sender to receiver. The signaling server is only used to exchange connection metadata to initiate the connection; the actual payload never touches our servers.',
  },
  {
    question: 'Do devices need to be on the same Wi-Fi network?',
    answer:
      'No. While sharing over the same local Wi-Fi router yields the fastest speeds, Sixdrop pairs peers across different Wi-Fi networks, mobile data (5G/4G), or separate continents.',
  },
  {
    question: 'Can I share clipboard text and code snippets?',
    answer: (
      <>
        Yes! Switch to the <strong>Text &amp; Clipboard</strong> tab to quickly pass URLs,
        verification codes, notes, or long code blocks between your phone and laptop without
        sending messages to yourself on third-party chat apps.
      </>
    ),
  },
];

export function SeoContent() {
  const [openFaqs, setOpenFaqs] = useState({});

  const toggleFaq = (index) => {
    setOpenFaqs((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  return (
    <section
      aria-label="About Sixdrop P2P File and Text Transfer"
      className="relative z-10 w-full max-w-[960px] mx-auto px-4 sm:px-6 pt-8 pb-12 border-t border-slate-300/70 dark:border-white/[0.08] text-slate-700 dark:text-neutral-300 flex flex-col gap-12"
    >
      {/* Intro Header */}
      <div className="w-full max-w-[680px] mx-auto flex flex-col items-center text-center gap-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-100/80 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-300/70 dark:border-blue-500/20">
          <Zap className="w-3 h-3" />
          <span>Zero-Server Architecture</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-[1.2] text-balance text-slate-900 dark:text-white">
          Instant P2P File &amp; Text Sharing Online (No Uploads, Zero Lag)
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 max-w-[600px] leading-[1.6]">
          Sixdrop establishes an encrypted, direct WebRTC data channel between browsers.
          Transfer files, photos, videos, clipboard text, and code snippets at local network speeds
          with zero cloud uploads.
        </p>
      </div>

      {/* How to Use */}
      <div className="flex flex-col gap-4">
        <h2 className={SECTION_HEADING_CLASS}>
          <Cpu className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" />
          <span>How to Use Sixdrop</span>
        </h2>
        <div className="grid grid-cols-1 min-[720px]:grid-cols-3 gap-4 items-stretch">
          {HOW_TO_STEPS.map(({ step, badgeClass, title, description }) => (
            <div
              key={step}
              className={`${CARD_SURFACE_CLASS} group p-5 flex flex-col gap-3 transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-slate-400/80 dark:hover:border-white/[0.16]`}
            >
              <div
                className={`w-7 h-7 rounded-xl ${badgeClass} flex items-center justify-center font-bold text-xs shrink-0 transition-transform duration-200 group-hover:scale-110`}
              >
                {step}
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="text-[14px] leading-[1.55] text-slate-600 dark:text-neutral-400">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Why Choose Direct P2P */}
      <div className="flex flex-col gap-4">
        <h2 className={SECTION_HEADING_CLASS}>
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Why Direct P2P Over Cloud Storage?</span>
        </h2>
        <div className="grid grid-cols-1 min-[720px]:grid-cols-2 gap-4 items-stretch">
          {WHY_P2P_CARDS.map(({ icon: Icon, iconBoxClass, title, description }) => (
            <div
              key={title}
              className={`${CARD_SURFACE_CLASS} group p-5 flex items-start gap-4 transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-slate-400/80 dark:hover:border-white/[0.16]`}
            >
              <div
                className={`w-9 h-9 rounded-xl ${iconBoxClass} flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex flex-col gap-1.5 min-w-0">
                <h3 className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="text-[14px] leading-[1.55] text-slate-600 dark:text-neutral-400">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SEO FAQ Section */}
      <div className="flex flex-col gap-4">
        <h2 className={SECTION_HEADING_CLASS}>
          <HelpCircle className="w-4 h-4 text-cyan-500 shrink-0" />
          <span>Frequently Asked Questions</span>
        </h2>
        <div className="flex flex-col gap-2">
          {FAQ_ITEMS.map(({ question, answer }, index) => {
            const isOpen = !!openFaqs[index];
            return (
              <div
                key={question}
                className={`${CARD_SURFACE_CLASS} px-5 py-[14px] hover:border-slate-400/90 dark:hover:border-white/[0.18] transition-colors duration-150`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleFaq(index)}
                  className="w-full flex items-center justify-between gap-4 text-left text-[15px] font-medium text-slate-900 dark:text-white cursor-pointer"
                >
                  <span>{question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 dark:text-neutral-400 shrink-0 transition-transform duration-150 ease-out ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows] duration-150 ease-out ${
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="pt-3 text-[14px] leading-[1.55] text-slate-600 dark:text-neutral-400">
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
}
