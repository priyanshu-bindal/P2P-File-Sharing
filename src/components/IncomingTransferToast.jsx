import React from 'react';
import { createPortal } from 'react-dom';
import { Download, Check, X, ArrowDownToLine } from 'lucide-react';
import { formatBytes, formatSpeed, sanitizeFileName } from '../utils/formatters';

const MAX_VISIBLE_TOASTS = 3;

const IncomingToastItem = React.memo(function IncomingToastItem({
  transfer,
  onDismiss,
  onDownloaded,
}) {
  const isCompleted = transfer.status === 'completed';
  const isReceiving = transfer.status === 'receiving';

  return (
    <div
      role="status"
      aria-live={isCompleted ? 'assertive' : 'polite'}
      className={`transfer-toast pointer-events-auto w-full rounded-2xl p-3 sm:p-3.5 border backdrop-blur-md transition-[transform,opacity,border-color] duration-200 animate-card-enter ${
        isCompleted
          ? 'bg-[#FFFFFF]/96 dark:bg-[#10131c]/95 border-[#A7F3D0] dark:border-emerald-500/35 shadow-[0_14px_34px_rgba(5,150,105,0.16),0_4px_12px_rgba(17,24,39,0.08)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.75),0_0_24px_-8px_rgba(16,185,129,0.28)]'
          : 'bg-[#FFFFFF]/96 dark:bg-[#10121a]/95 border-[#C5D8FF] dark:border-blue-500/30 shadow-[0_14px_34px_rgba(37,99,235,0.14),0_4px_12px_rgba(17,24,39,0.07)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.75),0_0_24px_-8px_rgba(37,99,235,0.25)]'
      }`}
      style={{ willChange: 'transform, opacity' }}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-xl border flex items-center justify-center flex-shrink-0 ${
              isCompleted
                ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/30 text-[#059669] dark:text-emerald-400'
                : 'bg-[#EAF1FF] dark:bg-blue-500/15 border-[#C7DAFF] dark:border-blue-400/25 text-[#2563EB] dark:text-blue-400'
            }`}
          >
            {isCompleted ? (
              <Check className="w-4 h-4 stroke-[2.5] animate-pop" />
            ) : (
              <ArrowDownToLine className="w-4 h-4 animate-pulse" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[11px] font-semibold leading-none ${
                  isCompleted
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#2563EB] dark:text-blue-400'
                }`}
              >
                {isCompleted ? 'File received' : 'Receiving file…'}
              </span>
              {transfer.senderCode && (
                <span className="text-[11px] text-[#64748B] dark:text-neutral-400 font-mono tabular-nums leading-none">
                  • {transfer.senderCode}
                </span>
              )}
            </div>

            <p
              className="mt-1 text-[13px] font-semibold text-[#111827] dark:text-neutral-100 truncate leading-tight"
              title={transfer.name}
            >
              {transfer.name}
            </p>

            <div className="mt-1 flex items-center gap-2 text-[11px] text-[#64748B] dark:text-neutral-400 tabular-nums leading-none">
              <span>{formatBytes(transfer.totalBytes)}</span>
              {isReceiving && (
                <>
                  <span>•</span>
                  <span className="font-mono font-semibold text-[#111827] dark:text-neutral-200">
                    {transfer.progress}%
                  </span>
                  {transfer.speed > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-[#2563EB] dark:text-blue-400 font-medium">
                        {formatSpeed(transfer.speed)}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {isCompleted && transfer.downloadUrl && (
            <a
              href={transfer.downloadUrl}
              download={sanitizeFileName(transfer.name)}
              rel="noopener noreferrer"
              onClick={() => {
                setTimeout(() => onDownloaded?.(transfer.id), 350);
              }}
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-full bg-[#EAF1FF] hover:bg-[#DCE8FF] text-[#2563EB] border border-[#C5D8FF] dark:bg-white/[0.09] dark:hover:bg-white/[0.15] dark:text-white dark:border-white/[0.16] text-xs font-semibold transition-colors duration-150 active:scale-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => onDismiss?.(transfer.id)}
            aria-label="Dismiss notification"
            title="Dismiss"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#64748B] hover:text-[#111827] dark:text-neutral-400 dark:hover:text-white hover:bg-[#F5F7FB] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isReceiving && (
        <div className="mt-2.5 w-full h-1.5 rounded-full bg-[#F5F7FB] dark:bg-neutral-900 border border-[#DCE3ED]/70 dark:border-transparent overflow-hidden">
          <div
            className="h-full origin-left transition-transform duration-150 ease-linear rounded-full bg-gradient-to-r from-[#2563EB] to-[#087DAF] dark:from-cyan-400 dark:to-blue-500"
            style={{ transform: `scaleX(${transfer.progress / 100})` }}
          />
        </div>
      )}
    </div>
  );
});

export const IncomingTransferToast = React.memo(function IncomingTransferToast({
  transfers = [],
  onDismiss,
  onDownloaded,
}) {
  if (!transfers || transfers.length === 0 || typeof document === 'undefined') {
    return null;
  }

  const visible = transfers.slice(0, MAX_VISIBLE_TOASTS);
  const hiddenCount = Math.max(0, transfers.length - MAX_VISIBLE_TOASTS);

  return createPortal(
    <div
      aria-label="Incoming file notifications"
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 z-[45] sm:w-[356px] max-w-md sm:max-w-[calc(100vw-2.5rem)] mx-auto sm:mx-0 flex flex-col gap-2 pointer-events-none"
    >
      {visible.map((transfer) => (
        <IncomingToastItem
          key={transfer.id}
          transfer={transfer}
          onDismiss={onDismiss}
          onDownloaded={onDownloaded}
        />
      ))}

      {hiddenCount > 0 && (
        <div className="pointer-events-auto self-center sm:self-end px-3 py-1 rounded-full bg-[#FFFFFF]/95 dark:bg-[#10121a]/95 border border-[#DCE3ED] dark:border-white/[0.12] text-[11px] font-medium text-[#64748B] dark:text-neutral-300 shadow-sm tabular-nums">
          +{hiddenCount} more incoming {hiddenCount === 1 ? 'file' : 'files'}
        </div>
      )}
    </div>,
    document.body
  );
});
