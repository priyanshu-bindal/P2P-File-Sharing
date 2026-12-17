import React, { useState, useRef } from 'react';
import { 
  Clipboard, 
  Send, 
  Copy, 
  Check, 
  Trash2, 
  ExternalLink, 
  X, 
  MailOpen, PenLine
} from 'lucide-react';
import { useCardSpotlight } from '../hooks/useCardSpotlight';

function isUrl(str) {
  try {
    const url = new URL(str);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const TextShare = React.memo(function TextShare({
  compact,
  isConnected,
  connectedPeersCount = 0,
  messages = [],
  onSendText,
  onClearMessages,
  onRemoveMessage,
}) {
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [clipboardError, setClipboardError] = useState(null);
  const textareaRef = useRef(null);
  const spotlight = useCardSpotlight({ tilt: false });

  const handleSend = (e) => {
    e?.preventDefault();
    if (!inputText.trim() || !isConnected) return;
    const success = onSendText(inputText);
    if (success) {
      setInputText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e) => {
    // Cmd+Enter or Ctrl+Enter to send
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePasteClipboard = async () => {
    try {
      setClipboardError(null);
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          setInputText((prev) => (prev ? `${prev}\n${text}` : text));
        }
      } else {
        setClipboardError('Clipboard reading not supported in this browser.');
      }
    } catch (err) {
      setClipboardError(compact ? 'Touch and hold the text field to paste.' : 'Clipboard access denied. Please paste directly (Ctrl+V / Cmd+V).');
      setTimeout(() => setClipboardError(null), 3500);
    }
  };

  const handleCopyMessage = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (_) {
      // ignore
    }
  };

  return (
    <div className="w-full space-y-4">
      {/* 1. Composer Card */}
      <div
        {...spotlight}
        className="aesthetic-card w-full bg-[#FFFFFF] dark:bg-gradient-to-b dark:from-[#10121a] dark:via-[#0b0d13] dark:to-[#08090e] border border-[#DCE3ED] dark:border-white/[0.11] rounded-3xl p-3.5 sm:px-5 sm:py-4 shadow-[0_10px_30px_rgba(17,24,39,0.05),0_1px_3px_rgba(17,24,39,0.04)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.12)] transition-all duration-300"
      >
        <form onSubmit={handleSend}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <PenLine size={20} />
              </span>
              <div>
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">Quick note</h2>
                <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <span className={`size-1.5 rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-slate-400'}`} />
                  {isConnected ? connectedPeersCount > 1 ? `To ${connectedPeersCount} devices` : 'Device connected' : 'Not paired'}
                </p>
              </div>
            </div>
            <svg aria-hidden="true" viewBox="0 0 180 64" className="w-24 sm:w-40 shrink-0 text-blue-500 dark:text-sky-400">
              <path d="M3 43C34 59 87 12 60 14S59 81 129 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 5" strokeLinecap="round"/>
              <circle cx="4" cy="43" r="3" fill="currentColor"/>
              <g transform="rotate(9 148 32)">
                <rect x="123" y="6" width="51" height="52" rx="3" fill="#c3e1ff" stroke="#c3e1ff" strokeWidth="5" strokeDasharray="3 3"/>
                <rect x="126" y="9" width="45" height="46" rx="2" fill="#2556c6"/>
                <path d="M126 52L147 31 156 38 171 24V55H126Z" fill="#438afa"/>
                <path d="M126 55L142 44 157 50 171 37V55Z" fill="#78cfff"/>
                <path d="M130 28L165 15 154 41 145 32 140 37 141 31Z" fill="white"/>
                <path d="M141 31L165 15 145 32 140 37Z" fill="#91c0ff"/>
              </g>
            </svg>
          </div>
          <textarea
            ref={textareaRef}
            aria-label="Text to share"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!isConnected}
            rows={3}
            placeholder={isConnected ? 'Write a note, paste a link or drop in some code?' : 'Connect a device above to share text'}
            className="note-paper my-3 block w-full resize-y bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 disabled:cursor-not-allowed"
          />

          {clipboardError && (
            <p className="text-xs text-amber-600 dark:text-amber-400 animate-in fade-in">
              {clipboardError}
            </p>
          )}

          {/* Action Row */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button type="button" onClick={handlePasteClipboard} title="Paste from your clipboard"
              className="flex h-10 items-center gap-2 rounded-xl bg-blue-500/10 px-3 text-[13px] font-semibold text-blue-700 dark:text-blue-300 transition-colors hover:bg-blue-500/20 active:scale-95">
              <Clipboard size={16} /> Paste
            </button>
            <span className="hidden sm:block mr-auto ml-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {inputText.length} chars
              {inputText.trim() ? ` ? ${inputText.trim().split(/\s+/).length} words` : isConnected && ' ? Ctrl/? + Enter'}
            </span>
            <div className="flex items-center gap-2">
              {inputText.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  className="h-10 px-1 sm:px-3 rounded-2xl text-[13px] font-medium text-[#64748B] hover:text-[#111827] dark:text-neutral-400 dark:hover:text-white hover:bg-[#F5F7FB] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}

              <button
                type="submit"
                disabled={!inputText.trim() || !isConnected}
                className="group/send relative overflow-hidden h-10 inline-flex items-center justify-center gap-2 px-3 sm:px-5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#087DAF] hover:from-[#1D4ED8] hover:to-[#076C98] dark:from-blue-600 dark:via-blue-500 dark:to-sky-500 dark:hover:from-blue-500 dark:hover:via-sky-500 dark:hover:to-cyan-400 text-white text-[13px] font-semibold border border-[#2563EB]/25 dark:border-blue-400/40 shadow-[0_6px_18px_-4px_rgba(37,99,235,0.38)] dark:shadow-[0_8px_20px_-4px_rgba(37,99,235,0.4),inset_0_1px_1px_rgba(255,255,255,0.35)] hover:shadow-[0_10px_22px_-4px_rgba(8,125,175,0.45)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 disabled:opacity-65 disabled:pointer-events-none disabled:shadow-none disabled:translate-y-0 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -translate-x-full group-hover/send:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none"
                />
                <span className="relative z-10">Send</span>
                <Send className="w-3.5 h-3.5 relative z-10 transition-transform duration-150 group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5" />
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 2. Shared Text Snippets List */}
      <div className="text-history space-y-2.5">
        {/* Header */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold text-[#111827] dark:text-neutral-200">
              Note history
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-[#FFFFFF] dark:bg-white/[0.06] text-[#111827] dark:text-neutral-300 border border-[#DCE3ED] dark:border-white/[0.08]">
              {messages.length}
            </span>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-full bg-[#FFFFFF] hover:bg-[#F5F7FB] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-[#64748B] dark:text-neutral-300 hover:text-[#111827] dark:hover:text-white text-xs font-medium border border-[#DCE3ED] dark:border-white/[0.08] transition-all duration-150 active:scale-95 cursor-pointer"
              title="Clear all shared text"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear all</span>
            </button>
          )}
        </div>

        {/* Message Items or Empty State */}
        {messages.length === 0 ? (
          <div className="flex items-center gap-4 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/60 dark:bg-white/[0.02] px-5 py-4">
            <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-600 dark:bg-[#14203c] dark:text-blue-300 -rotate-6">
              <MailOpen size={22} />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-200">No notes yet</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Text and links you send or receive will appear here.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {messages.map((item) => {
              const isMe = item.sender === 'me';
              const isCopied = copiedId === item.id;
              const hasUrl = isUrl(item.text.trim());

              return (
                <div
                  key={item.id}
                  className="group relative bg-[#FFFFFF] dark:bg-gradient-to-b dark:from-[#10121a] dark:to-[#090a0f] border border-[#DCE3ED] dark:border-white/[0.1] hover:border-[#2563EB]/35 dark:hover:border-white/[0.16] rounded-2xl p-3.5 sm:p-4 transition-all duration-200 shadow-[0_4px_14px_rgba(17,24,39,0.04)] dark:shadow-xs animate-card-enter hover:-translate-y-0.5"
                >
                  {/* Meta Bar */}
                  <div className="message-meta flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-dashed border-[#DCE3ED]/75 dark:border-white/[0.05]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full leading-none border tabular-nums ${
                          isMe
                            ? 'bg-[#EAF1FF] dark:bg-blue-500/10 text-[#2563EB] dark:text-blue-400 border-[#C7DAFF] dark:border-blue-500/20'
                            : 'bg-[#ECFDF5] dark:bg-emerald-500/10 text-[#059669] dark:text-emerald-400 border-[#A7F3D0] dark:border-emerald-500/20'
                        }`}
                      >
                        {isMe
                          ? item.recipientCount > 1
                            ? `Sent to ${item.recipientCount}`
                            : 'Sent'
                          : item.senderCode
                          ? `From ${item.senderCode}`
                          : 'Received'}
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-neutral-500 tabular-nums">
                        {formatTime(item.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {hasUrl && (
                        <a
                          href={item.text.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 inline-flex items-center gap-1 px-2.5 rounded-full text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:bg-[#EAF1FF] dark:hover:bg-blue-500/10 transition-colors"
                          title="Open link in new tab"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopyMessage(item.id, item.text)}
                        className="h-8 inline-flex items-center gap-1.5 px-3 rounded-full bg-[#F5F7FB] hover:bg-[#EAF1FF] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] text-[#111827] dark:text-white dark:hover:text-white text-xs font-medium border border-[#DCE3ED] hover:border-[#2563EB]/35 dark:border-white/15 dark:ring-1 dark:ring-white/10 shadow-[0_1px_2px_rgba(17,24,39,0.04)] dark:shadow-[0_2px_10px_-2px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.15)] transition-all duration-200 active:scale-95 cursor-pointer"
                        title="Copy to clipboard"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#059669] dark:text-emerald-500 animate-pop" />
                            <span className="text-[#059669] dark:text-emerald-400 font-semibold">
                              Copied
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#64748B] dark:text-current" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveMessage(item.id)}
                        className="w-8 h-8 flex items-center justify-center rounded-full opacity-70 sm:opacity-45 sm:group-hover:opacity-100 hover:bg-[#F5F7FB] dark:hover:bg-white/[0.08] text-[#64748B] hover:text-[#111827] dark:hover:text-neutral-200 transition-all active:scale-90 cursor-pointer"
                        aria-label="Delete message"
                        title="Delete"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Text Content */}
                  <div className="relative">
                    <p className="text-[13.5px] sm:text-sm text-[#111827] dark:text-neutral-100 font-sans whitespace-pre-wrap break-words leading-relaxed select-text font-normal">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
