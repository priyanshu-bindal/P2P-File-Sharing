import React from 'react';

const GITHUB_URL = 'https://github.com/priyanshu-bindal/P2P-File-Sharing';
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Compact, minimal application footer.
 */
export function Footer({ mascotAnimationsEnabled = true, onToggleMascotAnimations }) {
  return (
    <footer
      id="site-footer"
      className="relative z-10 w-full border-t border-slate-200/80 dark:border-[#252A33]/70"
    >
      <div className="max-w-[860px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-[#9CA3AF]">
        <div className="flex items-center gap-2">
          <span className="font-semibold tracking-tight text-slate-800 dark:text-[#F5F6FA]">
            Sixdrop
          </span>
          <span className="text-slate-300 dark:text-[#252A33]">•</span>
          <span>Share directly. Simply.</span>
        </div>

        <div className="flex items-center flex-wrap justify-center gap-4">
          {onToggleMascotAnimations && (
            <button
              type="button"
              onClick={onToggleMascotAnimations}
              aria-pressed={!mascotAnimationsEnabled}
              title={
                mascotAnimationsEnabled
                  ? 'Disable mascot animations'
                  : 'Enable mascot animations'
              }
              className="hover:text-slate-900 dark:hover:text-[#F5F6FA] transition-colors duration-150 cursor-pointer"
            >
              Mascot: {mascotAnimationsEnabled ? 'On' : 'Off'}
            </button>
          )}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-900 dark:hover:text-[#F5F6FA] transition-colors duration-150"
          >
            GitHub
          </a>
          <span className="text-slate-400 dark:text-[#9CA3AF]/75">
            © {CURRENT_YEAR} Sixdrop
          </span>
        </div>
      </div>
    </footer>
  );
}
