import React, { useState, useRef, useEffect, useCallback } from 'react';
import { UploadCloud } from 'lucide-react';
import { useCardSpotlight } from '../hooks/useCardSpotlight';
import { MobileFileSheet } from './MobileFileSheet';

const DUPLICATE_WINDOW_MS = 400;

export const DropZone = React.memo(function DropZone({
  compact,
  isMobileLayout,
  isConnected,
  connectedPeersCount = 0,
  onSendFiles,
  children,
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const fileInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const pickerLockRef = useRef(false);
  const pickerLockTimerRef = useRef(null);
  const lastSelectionRef = useRef({ signature: '', time: 0 });

  const closeSheet = useCallback(() => setIsSheetOpen(false), []);
  const spotlight = useCardSpotlight({ tilt: isConnected, maxTilt: 1.5 });

  const canShowSheet = isConnected && isMobileLayout;
  const effectiveSheetOpen = canShowSheet && isSheetOpen;

  const releasePickerLock = useCallback(() => {
    pickerLockRef.current = false;
    clearTimeout(pickerLockTimerRef.current);
  }, []);

  // Reset picker lock gracefully if user cancels native picker (cancel event or window focus)
  useEffect(() => {
    const inputs = [fileInputRef.current, mediaInputRef.current, cameraInputRef.current].filter(Boolean);
    const handleCancelOrFocus = () => {
      releasePickerLock();
    };

    inputs.forEach((input) => input.addEventListener('cancel', handleCancelOrFocus));
    window.addEventListener('focus', handleCancelOrFocus);

    return () => {
      inputs.forEach((input) => input.removeEventListener('cancel', handleCancelOrFocus));
      window.removeEventListener('focus', handleCancelOrFocus);
      clearTimeout(pickerLockTimerRef.current);
    };
  }, [releasePickerLock]);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isConnected) return;
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!isConnected) return;
    if (e.dataTransfer.files?.length > 0) {
      onSendFiles(e.dataTransfer.files);
    }
  };

  const handleFileInputChange = useCallback(
    (e) => {
      releasePickerLock();
      const fileList = e.target.files;
      if (!fileList || fileList.length === 0) {
        return;
      }

      const files = Array.from(fileList);
      e.target.value = '';

      // Guard against duplicate change events fired by certain mobile browsers/WebViews
      const signature = files.map((f) => `${f.name}:${f.size}:${f.lastModified}`).join('|');
      const now = performance.now();
      if (
        signature === lastSelectionRef.current.signature &&
        now - lastSelectionRef.current.time < DUPLICATE_WINDOW_MS
      ) {
        return;
      }
      lastSelectionRef.current = { signature, time: now };

      setIsSheetOpen(false);
      onSendFiles(files);
    },
    [onSendFiles, releasePickerLock]
  );

  // Trigger a specific native input synchronously within the user's tap/click gesture
  const triggerInputPicker = useCallback(
    (inputRef) => {
      if (!isConnected || pickerLockRef.current) return;
      pickerLockRef.current = true;
      clearTimeout(pickerLockTimerRef.current);
      pickerLockTimerRef.current = setTimeout(() => {
        pickerLockRef.current = false;
      }, 800);

      inputRef.current?.click();
    },
    [isConnected]
  );

  const choosePhotos = useCallback(() => triggerInputPicker(mediaInputRef), [triggerInputPicker]);
  const chooseFiles = useCallback(() => triggerInputPicker(fileInputRef), [triggerInputPicker]);
  const chooseCamera = useCallback(() => triggerInputPicker(cameraInputRef), [triggerInputPicker]);

  const handleTriggerDropZone = useCallback(() => {
    if (!isConnected) return;
    if (isMobileLayout) {
      setIsSheetOpen(true);
    } else {
      triggerInputPicker(fileInputRef);
    }
  }, [isConnected, isMobileLayout, triggerInputPicker]);

  const handleDropZoneKeyDown = (e) => {
    if (!isConnected || e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleTriggerDropZone();
    }
  };

  const handleBrowseClick = (e) => {
    e.stopPropagation();
    handleTriggerDropZone();
  };

  return (
    <div className="w-full">
      {/* General files input (shared by Desktop browse and Mobile "Browse Files") */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Mobile Photos & Videos native gallery input */}
      <input
        ref={mediaInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* Mobile Camera capture input */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileInputChange}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />

      <div
        {...(isConnected ? spotlight : {})}
        className="aesthetic-card w-full bg-[#FFFFFF] dark:bg-gradient-to-b dark:from-[#10121a] dark:via-[#0b0d13] dark:to-[#08090e] border border-[#DCE3ED] dark:border-white/[0.11] rounded-3xl p-3.5 sm:px-5 sm:py-4 shadow-[0_10px_30px_rgba(17,24,39,0.05),0_1px_3px_rgba(17,24,39,0.04)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.12)] transition-all duration-300"
      >
        {compact ? (
          <button
            type="button"
            className="mobile-upload"
            disabled={!isConnected}
            onClick={handleTriggerDropZone}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <UploadCloud className="size-6 shrink-0 text-[#2563EB] dark:text-blue-400" />
            {isConnected ? (isDragOver ? 'Release to send' : 'Choose photos or files') : 'Connect a device to send files'}
          </button>
        ) : (
          <>
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2.5 pb-2.5 mb-3 border-b border-[#DCE3ED] dark:border-white/[0.07]">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-[#EAF1FF] dark:bg-blue-500/15 border border-[#C7DAFF] dark:border-blue-400/20 flex items-center justify-center text-[#2563EB] dark:text-blue-400 flex-shrink-0">
                  <UploadCloud className="w-3.5 h-3.5" />
                </div>
                <h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[#111827] dark:text-neutral-100 truncate">
                  File transfer
                </h2>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border flex-shrink-0 ${
                  isConnected
                    ? 'bg-[#EAF1FF] dark:bg-blue-500/10 border-[#C5D8FF] dark:border-blue-500/20 text-[#2563EB] dark:text-blue-300'
                    : 'bg-[#F5F7FB] dark:bg-white/[0.05] border-[#DCE3ED] dark:border-white/[0.08] text-[#64748B] dark:text-neutral-400'
                }`}
              >
                {isConnected
                  ? connectedPeersCount > 1
                    ? `${connectedPeersCount} devices ready`
                    : 'Ready to send'
                  : 'Waiting for peer'}
              </span>
            </div>

            {/* Compact Interactive Drop Target */}
            <div
              role={isConnected ? 'button' : undefined}
              tabIndex={isConnected ? 0 : undefined}
              aria-label={isConnected ? 'Select or drop files to share' : undefined}
              onClick={handleTriggerDropZone}
              onKeyDown={handleDropZoneKeyDown}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`file-target group relative w-full rounded-2xl transition-all duration-200 overflow-hidden select-none ${
                !isConnected
                  ? 'border-[1.5px] border-dashed border-[#DCE3ED] dark:border-white/[0.09] bg-[#F5F7FB] dark:bg-[#07090f]/70 py-3 px-3.5 cursor-default'
                  : isDragOver
                  ? 'border-[1.5px] border-dashed border-[#2563EB] dark:border-blue-400 bg-[#EAF1FF] dark:bg-blue-500/15 py-3.5 px-3.5 sm:px-4 cursor-pointer scale-[1.005] shadow-md shadow-blue-500/10'
                  : 'border-[1.5px] border-dashed border-[#2563EB]/35 dark:border-white/[0.14] hover:border-[#2563EB] dark:hover:border-blue-400/60 bg-[#F5F7FB] dark:bg-[#07090f]/90 py-3 px-3.5 sm:px-4 cursor-pointer hover:bg-[#EAF1FF]/70 dark:hover:bg-blue-500/[0.05]'
              }`}
            >
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center text-left gap-3 min-w-0 w-full sm:w-auto">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-200 ${
                      !isConnected
                        ? 'bg-[#FFFFFF] dark:bg-white/[0.05] border border-[#DCE3ED] dark:border-transparent text-[#64748B] dark:text-neutral-500'
                        : isDragOver
                        ? 'bg-[#2563EB] text-white scale-110 -translate-y-0.5 shadow-sm'
                        : 'bg-[#EAF1FF] dark:bg-blue-500/15 border border-[#C7DAFF] dark:border-blue-400/20 text-[#2563EB] dark:text-blue-400 group-hover:scale-105'
                    }`}
                  >
                    <UploadCloud className={`w-4 h-4 ${isConnected && !isDragOver ? 'animate-float' : ''}`} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] sm:text-[13.5px] font-semibold text-[#111827] dark:text-neutral-100 leading-tight truncate">
                      {!isConnected
                        ? 'Connect a device to send files'
                        : isDragOver
                        ? 'Release files to send'
                        : isMobileLayout
                        ? 'Tap to share photos or files'
                        : connectedPeersCount > 1
                        ? `Drop files to send to ${connectedPeersCount} devices`
                        : 'Drop files here to send'}
                    </p>
                    <p className="text-[11.5px] text-[#64748B] dark:text-neutral-400 leading-tight mt-0.5 truncate">
                      {!isConnected
                        ? 'Pair with a 6-digit code above first'
                        : 'Direct transfer • No size limits'}
                    </p>
                  </div>
                </div>

                {isConnected && (
                  <button
                    type="button"
                    onClick={handleBrowseClick}
                    className="h-9 px-3.5 rounded-xl flex-shrink-0 inline-flex items-center justify-center gap-1.5 bg-[#FFFFFF] hover:bg-[#EAF1FF] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#111827] dark:text-white text-xs font-semibold border border-[#DCE3ED] hover:border-[#2563EB]/40 dark:border-white/15 dark:ring-1 dark:ring-white/10 shadow-[0_1px_2px_rgba(17,24,39,0.05)] dark:shadow-[0_4px_14px_-4px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.14)] transition-all duration-200 active:scale-[0.97] cursor-pointer w-full sm:w-auto"
                  >
                    <span>Choose files</span>
                  </button>
                )}
              </div>
            </div>

          </>
        )}

        {/* Integrated Recent & Active Transfers */}
        {children}
      </div>

      {/* Mobile Native-Like File & Photo Bottom Sheet */}
      {isMobileLayout && (
        <MobileFileSheet
          isOpen={effectiveSheetOpen}
          onClose={closeSheet}
          onSelectPhotos={choosePhotos}
          onSelectFiles={chooseFiles}
          onSelectCamera={chooseCamera}
          connectedPeersCount={connectedPeersCount}
        />
      )}
    </div>
  );
});
