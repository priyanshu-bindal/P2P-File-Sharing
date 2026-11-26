import React from 'react';
import { 
  Zap, 
  ShieldCheck, 
  Infinity as InfinityIcon, 
  Smartphone, 
  Lock, 
  Cpu, 
  HelpCircle 
} from 'lucide-react';

export function SeoContent() {
  return (
    <section 
      aria-label="About BeamDrop P2P File and Text Transfer" 
      className="mt-8 pt-8 border-t border-slate-300/70 dark:border-white/[0.08] text-slate-700 dark:text-neutral-300 space-y-10"
    >
      {/* Intro Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-100/80 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-300/70 dark:border-blue-500/20">
          <Zap className="w-3 h-3" />
          <span>Zero-Server Architecture</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Instant P2P File &amp; Text Sharing Online (No Uploads, Zero Lag)
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400 max-w-xl mx-auto leading-relaxed">
          BeamDrop establishes an encrypted, direct WebRTC data channel between browsers. 
          Transfer files, photos, videos, clipboard text, and code snippets at local network speeds with zero cloud uploads.
        </p>
      </div>

      {/* How to Use */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
          <Cpu className="w-4 h-4 text-blue-500 dark:text-blue-400" />
          How to Use BeamDrop
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="p-4 rounded-2xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs space-y-2">
            <div className="w-7 h-7 rounded-xl bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs">
              1
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">Connect Devices</h3>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
              Open BeamDrop on both devices. Enter the 6-character code, scan the QR code, or share the <strong>Invite Friend</strong> link to pair.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs space-y-2">
            <div className="w-7 h-7 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs">
              2
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">Share Any File</h3>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
              On the <strong>Files Transfer</strong> tab, drag &amp; drop or select any photo, video, or document to send it straight to the other device.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs space-y-2">
            <div className="w-7 h-7 rounded-xl bg-cyan-100 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold text-xs">
              3
            </div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">Share Text &amp; Links</h3>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
              Switch to <strong>Text &amp; Clipboard</strong>, paste any message, URL, or code snippet, and send it for one-tap copying on the other screen.
            </p>
          </div>
        </div>
      </div>

      {/* Why Choose Direct P2P */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          Why Direct P2P Over Cloud Storage?
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4 rounded-2xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs flex items-start gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex-shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-1">Zero Upload Lag</h3>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
                Traditional cloud tools make you upload 100% of the file before your friend can start downloading. BeamDrop streams chunks immediately as they are read.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs flex items-start gap-3">
            <div className="p-2 rounded-xl bg-blue-500/10 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex-shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-1">Total Privacy by Design</h3>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
                Your data stays strictly between peer devices. We do not store, scan, log, or inspect your files, documents, or clipboard contents.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs flex items-start gap-3">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex-shrink-0">
              <InfinityIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-1">No File Size Limits</h3>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
                Transfer gigabytes of RAW photos, 4K videos, database backups, or ZIP archives without paying for storage plans or hitting arbitrary file caps.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] shadow-xs flex items-start gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex-shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-1">Universal Cross-Platform</h3>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-neutral-400">
                Works seamlessly between iOS, Android, macOS, Windows, and Linux. No apps or drivers required—just open your favorite web browser.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SEO FAQ Section */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-cyan-500" />
          Frequently Asked Questions
        </h2>
        <div className="space-y-2.5">
          <details className="group rounded-xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] p-3 text-xs">
            <summary className="font-semibold text-slate-900 dark:text-white cursor-pointer list-none flex items-center justify-between">
              <span>Are my files stored on your servers?</span>
              <span className="text-slate-400 group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <p className="mt-2 text-[11px] text-slate-600 dark:text-neutral-400 leading-relaxed">
              No. BeamDrop uses WebRTC (Web Real-Time Communication) to pipe files directly from sender to receiver. The signaling server is only used to exchange connection metadata to initiate the connection; the actual payload never touches our servers.
            </p>
          </details>

          <details className="group rounded-xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] p-3 text-xs">
            <summary className="font-semibold text-slate-900 dark:text-white cursor-pointer list-none flex items-center justify-between">
              <span>Do devices need to be on the same Wi-Fi network?</span>
              <span className="text-slate-400 group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <p className="mt-2 text-[11px] text-slate-600 dark:text-neutral-400 leading-relaxed">
              No. While sharing over the same local Wi-Fi router yields the fastest speeds, BeamDrop pairs peers across different Wi-Fi networks, mobile data (5G/4G), or separate continents.
            </p>
          </details>

          <details className="group rounded-xl bg-[#f5f7fb] dark:bg-[#0c0c14] border border-slate-300/80 dark:border-white/[0.08] p-3 text-xs">
            <summary className="font-semibold text-slate-900 dark:text-white cursor-pointer list-none flex items-center justify-between">
              <span>Can I share clipboard text and code snippets?</span>
              <span className="text-slate-400 group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <p className="mt-2 text-[11px] text-slate-600 dark:text-neutral-400 leading-relaxed">
              Yes! Switch to the <strong>Text &amp; Clipboard</strong> tab to quickly pass URLs, verification codes, notes, or long code blocks between your phone and laptop without sending messages to yourself on third-party chat apps.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
