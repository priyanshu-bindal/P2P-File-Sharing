import React, { useMemo, useState } from 'react';
import {
  Download,
  Upload,
  Check,
  XCircle,
  AlertOctagon,
  Clock,
  X,
  Gauge,
  Trash2,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import { formatBytes, formatSpeed, formatETA, sanitizeFileName } from '../utils/formatters';

const IMAGE_NAME_RE = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i;
const MAX_RECENT_NON_ACTIVE = 2;

const TransferCardItem = React.memo(function TransferCardItem({
  compact,
  transfer,
  onCancelTransfer,
  onRemoveTransfer,
  onTransferDownloaded,
}) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const isSender = transfer.direction === 'send';
  const isCompleted = transfer.status === 'completed';
  const isConfirming = transfer.status === 'confirming';
  const isCancelled = transfer.status === 'cancelled';
  const isFailed = transfer.status === 'failed';
  const isActive = transfer.status === 'sending' || transfer.status === 'receiving';
  const isPending = transfer.status === 'pending';

  const isImage = Boolean(
    transfer.mimeType?.startsWith('image/') ||
      (transfer.name && IMAGE_NAME_RE.test(transfer.name))
  );
  const thumbnailUrl = !thumbFailed
    ? transfer.previewUrl || (isImage && isCompleted ? transfer.downloadUrl : null)
    : null;

  const remainingBytes = Math.max(0, transfer.totalBytes - transfer.bytesTransferred);
  const etaText = isActive ? formatETA(remainingBytes, transfer.speed) : '';

  const renderStatusIcon = (sizeClass = 'w-4 h-4') => {
    if (isCompleted) return <Check className={`${sizeClass} stroke-[2.5] animate-pop`} />;
    if (isConfirming) return <Loader2 className={`${sizeClass} animate-spin`} />;
    if (isCancelled) return <XCircle className={`${sizeClass} animate-pop`} />;
    if (isFailed) return <AlertOctagon className={`${sizeClass} animate-pop`} />;
    if (isSender) return <Upload className={`${sizeClass} animate-pulse`} />;
    return <Download className={`${sizeClass} animate-pulse`} />;
  };

  const statusToneClass = isCompleted
    ? 'bg-[#ECFDF5] dark:bg-emerald-500/10 text-[#059669] dark:text-emerald-400 border-[#A7F3D0] dark:border-emerald-500/20'
    : isConfirming
    ? 'bg-[#EAF1FF] dark:bg-blue-500/10 text-[#2563EB] dark:text-blue-400 border-[#C7DAFF] dark:border-blue-500/25'
    : isCancelled || isFailed
    ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20'
    : isSender
    ? 'bg-[#EAF1FF] dark:bg-blue-500/10 text-[#2563EB] dark:text-blue-400 border-[#C7DAFF] dark:border-blue-500/20'
    : 'bg-[#EAF1FF] dark:bg-cyan-500/10 text-[#087DAF] dark:text-cyan-400 border-[#C7DAFF] dark:border-cyan-500/20';

  return (
    <div className="transfer-row group relative bg-[#F5F7FB] dark:bg-white/[0.03] border border-[#DCE3ED] dark:border-white/[0.09] hover:border-[#2563EB]/35 dark:hover:border-blue-400/35 rounded-xl px-3 py-2.5 transition-all duration-200 animate-card-enter">
      <div className="flex items-center justify-between gap-2.5">
        {/* File Details (Left) */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {thumbnailUrl ? (
            <div className="relative w-9 h-9 rounded-lg flex-shrink-0 border border-[#DCE3ED] dark:border-white/[0.12] bg-[#FFFFFF] dark:bg-white/[0.04]">
              <img
                src={thumbnailUrl}
                alt={transfer.name}
                loading="lazy"
                onError={() => setThumbFailed(true)}
                className="w-full h-full object-cover rounded-[7px]"
              />
              <span
                className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border flex items-center justify-center shadow-xs ${
                  isCompleted
                    ? 'bg-[#059669] text-white border-white dark:border-[#0c0c11]'
                    : isConfirming || isSender
                    ? 'bg-[#2563EB] text-white border-white dark:border-[#0c0c11]'
                    : isCancelled || isFailed
                    ? 'bg-rose-500 text-white border-white dark:border-[#0c0c11]'
                    : 'bg-[#087DAF] text-white border-white dark:border-[#0c0c11]'
                }`}
              >
                {renderStatusIcon('w-2.5 h-2.5')}
              </span>
            </div>
          ) : (
            <div
              className={`w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0 transition-colors ${statusToneClass}`}
            >
              {renderStatusIcon('w-4 h-4')}
            </div>
          )}

          {/* Title & Compact Metadata */}
          <div className="min-w-0 flex-1">
            <div className="transfer-name flex items-center gap-1.5 min-w-0">
              <span
                className="font-semibold text-[13px] text-[#111827] dark:text-neutral-100 truncate block leading-tight"
                title={transfer.name}
              >
                {transfer.name}
              </span>
              <span className="transfer-direction flex-shrink-0 text-[10.5px] font-medium px-1.5 py-0.5 rounded-full leading-none bg-[#FFFFFF] dark:bg-white/[0.06] border border-[#DCE3ED] dark:border-white/[0.08] text-[#64748B] dark:text-neutral-300 tabular-nums">
                {isSender
                  ? transfer.recipientCount > 1
                    ? `To ${transfer.recipientCount}`
                    : 'Sent'
                  : transfer.senderCode
                  ? `From ${transfer.senderCode}`
                  : 'Received'}
              </span>
            </div>

            <div className="transfer-status flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-[11px] text-[#64748B] dark:text-neutral-400 leading-none tabular-nums">
              <span>{formatBytes(transfer.totalBytes)}</span>

              {isCompleted && (
                <>
                  <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                  <span className="text-[#059669] dark:text-emerald-400 font-medium">
                    {compact && !isSender && transfer.senderCode
                      ? 'From ' + transfer.senderCode
                      : compact && isSender && transfer.recipientCount > 1
                      ? 'Delivered to ' + transfer.recipientCount
                      : isSender ? 'Delivered' : 'Received'}
                  </span>
                </>
              )}

              {isConfirming && (
                <>
                  <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                  <span className="text-[#2563EB] dark:text-blue-400 font-medium">
                    Confirming delivery…
                  </span>
                </>
              )}

              {isActive && (
                <>
                  <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                  <span className="font-mono text-[#111827] dark:text-neutral-200 font-semibold">
                    {transfer.progress}%
                  </span>
                  <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                  <span className="flex items-center gap-1 text-[#2563EB] dark:text-blue-400 font-medium">
                    <Gauge className="w-3 h-3 animate-pulse" />
                    {formatSpeed(transfer.speed)}
                  </span>
                  {etaText && (
                    <>
                      <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                      <span className="flex items-center gap-1 text-[#64748B] dark:text-neutral-400">
                        <Clock className="w-3 h-3" />
                        {etaText}
                      </span>
                    </>
                  )}
                </>
              )}

              {isCancelled && (
                <>
                  <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                  <span className="text-amber-600 dark:text-amber-400 font-medium">Cancelled</span>
                </>
              )}

              {isFailed && (
                <>
                  <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                  <span className="text-rose-600 dark:text-rose-400 font-medium">
                    {transfer.error || 'Failed'}
                  </span>
                </>
              )}

              {isPending && (
                <>
                  <span className="text-[#DCE3ED] dark:text-neutral-600">•</span>
                  <span className="text-[#64748B] dark:text-neutral-500">Queued</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {!isSender && isCompleted && transfer.downloadUrl && (
            <a
              href={transfer.downloadUrl}
              download={sanitizeFileName(transfer.name)}
              rel="noopener noreferrer"
              onClick={() => {
                setTimeout(() => onTransferDownloaded?.(transfer.id), 350);
              }}
              className="h-8 inline-flex items-center gap-1 px-3 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-[#059669] dark:text-emerald-300 border border-[#A7F3D0] dark:border-emerald-500/30 text-xs font-semibold transition-all duration-150 active:scale-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="max-md:sr-only">Save</span>
            </a>
          )}

          {(isActive || isPending) && (
            <button
              type="button"
              onClick={() => onCancelTransfer(transfer.id)}
              className="h-7 inline-flex items-center gap-1 px-2.5 rounded-full bg-[#FFFFFF] hover:bg-rose-50 dark:bg-white/[0.05] dark:hover:bg-rose-500/20 text-[#64748B] hover:text-rose-600 dark:text-neutral-300 dark:hover:text-rose-300 text-xs font-medium border border-[#DCE3ED] dark:border-white/[0.08] transition-all duration-150 active:scale-95 cursor-pointer"
              aria-label={compact ? "Cancel " + transfer.name : undefined}
              title="Cancel transfer"
            >
              <X className="w-3 h-3" />
              <span className="hidden sm:inline">Cancel</span>
            </button>
          )}

          {!isActive && !isPending && onRemoveTransfer && (
            <button
              type="button"
              onClick={() => onRemoveTransfer(transfer.id)}
              className="w-7 h-7 flex items-center justify-center rounded-full opacity-70 sm:opacity-45 sm:group-hover:opacity-100 hover:bg-[#FFFFFF] dark:hover:bg-white/[0.08] text-[#64748B] hover:text-[#111827] dark:hover:text-neutral-200 transition-all duration-150 active:scale-90 cursor-pointer"
              aria-label={compact ? "Remove " + transfer.name : "Remove transfer"}
              title="Remove"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {isActive && (
        <div className="mt-2">
          <div role="progressbar" aria-label={transfer.name} aria-valuenow={transfer.progress} className="w-full h-1.5 rounded-full bg-[#FFFFFF] dark:bg-neutral-900 border border-[#DCE3ED]/70 dark:border-transparent overflow-hidden relative">
            <div
              className={`h-full origin-left transition-transform duration-150 ease-linear rounded-full ${
                isSender
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#087DAF] dark:from-blue-500 dark:to-sky-400'
                  : 'bg-gradient-to-r from-[#087DAF] to-[#059669] dark:from-cyan-500 dark:to-teal-400'
              }`}
              style={{ transform: `scaleX(${transfer.progress / 100})` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
          </div>
        </div>
      )}
    </div>
  );
});

/**
 * Prioritize active/pending/confirming transfers and newly received files at the top,
 * placing older transfers into an expandable history list.
 */
function partitionTransfers(transfers, compact) {
  if (compact) {
    // The peer hook prepends new items. Keep in-flight controls visible even beyond the first three.
    const topTransfers = [];
    const olderTransfers = [];
    for (const transfer of transfers) {
      const finished = ['completed', 'failed', 'cancelled'].includes(transfer.status);
      const list = topTransfers.length < 3 || !finished ? topTransfers : olderTransfers;
      list.push(transfer);
    }
    return { topTransfers, olderTransfers };
  }

  const activeOrPending = [];
  const newlyReceived = [];
  const finishedOther = [];

  for (const t of transfers) {
    if (
      t.status === 'sending' ||
      t.status === 'receiving' ||
      t.status === 'confirming' ||
      t.status === 'pending'
    ) {
      activeOrPending.push(t);
    } else if (t.direction === 'receive' && t.status === 'completed') {
      newlyReceived.push(t);
    } else {
      finishedOther.push(t);
    }
  }

  // Keep active/confirming/pending always visible + top recent items (prioritizing newly received)
  const prioritizedFinished = [...newlyReceived, ...finishedOther];
  const recentVisible = prioritizedFinished.slice(0, MAX_RECENT_NON_ACTIVE);
  const olderHistory = prioritizedFinished.slice(MAX_RECENT_NON_ACTIVE);

  return {
    topTransfers: [...activeOrPending, ...recentVisible],
    olderTransfers: olderHistory,
  };
}

export const TransferList = React.memo(function TransferList({
  compact,
  transfers,
  onCancelTransfer,
  onClearCompleted,
  onRemoveTransfer,
  onTransferDownloaded,
}) {
  const [historyOpen, setHistoryOpen] = useState(false);

  const { topTransfers, olderTransfers } = useMemo(
    () => partitionTransfers(transfers || [], compact),
    [transfers, compact]
  );

  if (!transfers || transfers.length === 0) {
    return null;
  }

  const activeCount = transfers.filter(
    (t) => t.status === 'sending' || t.status === 'receiving' || t.status === 'confirming'
  ).length;
  const hasFinished = transfers.some(
    (t) => t.status === 'completed' || t.status === 'cancelled' || t.status === 'failed'
  );

  return (
    <div className="transfer-list w-full mt-3 pt-3 border-t border-[#DCE3ED] dark:border-white/[0.07] space-y-2">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-xs font-semibold text-[#111827] dark:text-neutral-200">
            Recent transfers
          </h3>
          <span className="px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums bg-[#F5F7FB] dark:bg-white/[0.06] text-[#111827] dark:text-neutral-300 border border-[#DCE3ED] dark:border-white/[0.08] leading-none">
            {transfers.length}
          </span>
          {activeCount > 0 && (
            <span className="flex items-center gap-1.5 text-[11px] text-[#2563EB] dark:text-blue-400 font-medium tabular-nums">
              <span className="relative flex h-2 w-2 items-center justify-center">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#2563EB] dark:bg-blue-400 opacity-75 animate-radar" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#2563EB] dark:bg-blue-400" />
              </span>
              {activeCount} active
            </span>
          )}
        </div>

        {hasFinished && (
          <button
            type="button"
            onClick={onClearCompleted}
            className="h-7 inline-flex items-center gap-1 px-2.5 rounded-full bg-[#F5F7FB] hover:bg-[#EAF1FF] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] text-[#64748B] dark:text-neutral-300 hover:text-[#111827] dark:hover:text-white text-[11px] font-medium border border-[#DCE3ED] dark:border-white/[0.08] transition-all duration-150 active:scale-95 cursor-pointer"
            aria-label="Clear finished transfers"
            title="Clear finished transfers"
          >
            <Trash2 className="w-3 h-3" />
            <span>{compact ? 'Clear' : 'Clear finished'}</span>
          </button>
        )}
      </div>

      {/* Prioritized Active & Newly Received Transfers */}
      <div className="space-y-1.5">
        {topTransfers.map((transfer) => (
          <TransferCardItem
            key={transfer.id}
            compact={compact}
            transfer={transfer}
            onCancelTransfer={onCancelTransfer}
            onRemoveTransfer={onRemoveTransfer}
            onTransferDownloaded={onTransferDownloaded}
          />
        ))}
      </div>

      {/* Expandable Older Transfer History */}
      {olderTransfers.length > 0 && (
        <div className="pt-0.5">
          <button
            type="button"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="w-full h-8 px-3 rounded-xl flex items-center justify-between text-xs font-medium text-[#64748B] hover:text-[#111827] dark:text-neutral-400 dark:hover:text-neutral-100 bg-[#F5F7FB]/80 hover:bg-[#F5F7FB] dark:bg-white/[0.02] dark:hover:bg-white/[0.05] border border-[#DCE3ED]/80 dark:border-white/[0.06] transition-colors cursor-pointer"
          >
            <span className="tabular-nums">
              {compact ? (historyOpen ? 'Show less' : 'View all (' + transfers.length + ')') : historyOpen ? 'Hide older transfers' : `Older transfers (${olderTransfers.length})`}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                historyOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div
            inert={compact && !historyOpen}
            aria-hidden={!historyOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              historyOpen ? 'grid-rows-[1fr] opacity-100 mt-1.5' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="min-h-0 overflow-hidden space-y-1.5">
              {(!compact || historyOpen) && olderTransfers.map((transfer) => (
                <TransferCardItem
                  key={transfer.id}
                  compact={compact}
                  transfer={transfer}
                  onCancelTransfer={onCancelTransfer}
                  onRemoveTransfer={onRemoveTransfer}
                  onTransferDownloaded={onTransferDownloaded}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
