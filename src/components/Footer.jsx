import React from 'react';

const GITHUB_URL = 'https://github.com/priyanshu-bindal/P2P-File-Sharing';
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Compact, minimal application footer.
 */
export const Footer = React.memo(function Footer({ mascotAnimationsEnabled = true, onToggleMascotAnimations }) {
  return (
    <footer
      id="site-footer"
      className="relative z-10 w-full border-t border-[#DCE3ED] dark:border-[#252A33]/70"
    >
      <div className="max-w-[860px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B] dark:text-[#9CA3AF]">
        <div className="flex items-center gap-2">
          <span className="font-semibold tracking-tight text-[#111827] dark:text-[#F5F6FA]">
            Sixdrop
          </span>
          <span className="text-[#DCE3ED] dark:text-[#252A33]">•</span>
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
              className="hover:text-[#111827] dark:hover:text-[#F5F6FA] transition-colors duration-150 cursor-pointer"
            >
              Mascot: {mascotAnimationsEnabled ? 'On' : 'Off'}
            </button>
          )}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#111827] dark:hover:text-[#F5F6FA] transition-colors duration-150"
          >
            GitHub
          </a>
          <span className="text-[#64748B]/80 dark:text-[#9CA3AF]/75">
            © {CURRENT_YEAR} Sixdrop
          </span>
        </div>
      </div>
    </footer>
  );
});
