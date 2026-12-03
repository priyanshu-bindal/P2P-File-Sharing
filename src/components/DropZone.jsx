import React, { useState, useRef, useEffect, useCallback } from 'react';
import { UploadCloud } from 'lucide-react';
import { useCardSpotlight } from '../hooks/useCardSpotlight';
import { MobileFileSheet } from './MobileFileSheet';

const MOBILE_WIDTH_QUERY = '(max-width: 767px)';
const TOUCH_ONLY_QUERY = '(hover: none) and (pointer: coarse)';
const DUPLICATE_WINDOW_MS = 400;

/**
 * Detect mobile viewports and touch-primary layouts (phones & tablets),
 * while preserving the desktop picker on mouse/trackpad and touch laptops.
 */
function useIsMobileSheetLayout() {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return (
      window.matchMedia(MOBILE_WIDTH_QUERY).matches ||
      window.matchMedia(TOUCH_ONLY_QUERY).matches
    );
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const widthMql = window.matchMedia(MOBILE_WIDTH_QUERY);
    const touchMql = window.matchMedia(TOUCH_ONLY_QUERY);

    const update = () => {
      setIsMobile(widthMql.matches || touchMql.matches);
    };

    update();
    widthMql.addEventListener?.('change', update);
    touchMql.addEventListener?.('change', update);
    return () => {
      widthMql.removeEventListener?.('change', update);
      touchMql.removeEventListener?.('change', update);
    };
  }, []);

  return isMobile;
}

export function DropZone({ isConnected, connectedPeersCount = 0, onSendFiles }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [prevCanShowSheet, setPrevCanShowSheet] = useState(false);

  const fileInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const pickerLockRef = useRef(false);
  const pickerLockTimerRef = useRef(null);
  const lastSelectionRef = useRef({ signature: '', time: 0 });

  const isMobileLayout = useIsMobileSheetLayout();
  const spotlight = useCardSpotlight({ tilt: isConnected, maxTilt: 1.5 });

  const canShowSheet = isConnected && isMobileLayout;
  if (canShowSheet !== prevCanShowSheet) {
    setPrevCanShowSheet(canShowSheet);
    if (!canShowSheet && isSheetOpen) {
      setIsSheetOpen(false);
    }
  }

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
        role={isConnected ? 'button' : undefined}
        tabIndex={isConnected ? 0 : undefined}
        aria-label={isConnected ? 'Select or drop files to share' : undefined}
        onClick={handleTriggerDropZone}
        onKeyDown={handleDropZoneKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group relative w-full rounded-xl transition-all duration-200 overflow-hidden select-none ${
          !isConnected
            ? 'border-[1.5px] border-dashed border-slate-400/75 dark:border-white/[0.08] bg-[#f5f7fb] dark:bg-white/[0.02] py-3.5 px-4 shadow-[0_6px_20px_rgba(15,23,42,0.05)] dark:shadow-none cursor-default'
            : isDragOver
            ? 'aesthetic-card border-[1.5px] border-dashed border-blue-500 dark:border-blue-500 bg-blue-100/70 dark:bg-blue-950/30 py-4 px-4 sm:px-5 cursor-pointer scale-[1.01] shadow-lg shadow-blue-500/15'
            : 'aesthetic-card border-[1.5px] border-dashed border-blue-400/60 dark:border-white/[0.12] hover:border-blue-500 dark:hover:border-blue-400/60 bg-[#f5f7fb] dark:bg-[#0c0c11] py-3.5 sm:py-4 px-4 sm:px-5 cursor-pointer shadow-[0_8px_24px_rgba(15,23,42,0.06)] dark:shadow-md hover:shadow-md dark:hover:shadow-blue-950/20'
        }`}
      >
        <div className="flex items-center justify-center gap-3">
          {/* Minimal Icon */}
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-transform duration-200 ${
              !isConnected
                ? 'bg-blue-100/80 border border-blue-200/80 dark:border-transparent dark:bg-white/[0.04] text-blue-600 dark:text-neutral-500'
                : isDragOver
                ? 'bg-blue-600 dark:bg-blue-600 text-white scale-110 -translate-y-0.5 shadow-sm'
                : 'bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:scale-110 group-hover:-translate-y-0.5'
            }`}
          >
            <UploadCloud className={`w-4 h-4 ${isConnected && !isDragOver ? 'animate-float' : ''}`} />
          </div>

          {/* Sharp, Minimal Copy */}
          <div className="text-left min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-neutral-200 leading-tight group-hover:text-blue-600 dark:group-hover:text-sky-300 transition-colors">
              {!isConnected ? (
                'Connect to a peer to send files'
              ) : isDragOver ? (
                'Release files to transfer'
              ) : connectedPeersCount > 1 ? (
                <>
                  Drop files to send to all{' '}
                  <span className="text-blue-600 dark:text-blue-400">{connectedPeersCount} devices</span> or{' '}
                  <button
                    type="button"
                    onClick={handleBrowseClick}
                    className="text-blue-600 dark:text-blue-400 underline underline-offset-2 cursor-pointer font-semibold"
                  >
                    browse
                  </button>
                </>
              ) : (
                <>
                  Drop files here or{' '}
                  <button
                    type="button"
                    onClick={handleBrowseClick}
                    className="text-blue-600 dark:text-blue-400 underline underline-offset-2 cursor-pointer font-semibold"
                  >
                    browse
                  </button>
                </>
              )}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-neutral-500 leading-tight mt-0.5">
              {!isConnected
                ? "Share your code or enter a friend's code above"
                : 'Direct peer-to-peer stream • Any file size'}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Native-Like File & Photo Bottom Sheet */}
      {isMobileLayout && (
        <MobileFileSheet
          isOpen={isSheetOpen}
          onClose={() => setIsSheetOpen(false)}
          onSelectPhotos={() => triggerInputPicker(mediaInputRef)}
          onSelectFiles={() => triggerInputPicker(fileInputRef)}
          onSelectCamera={() => triggerInputPicker(cameraInputRef)}
          connectedPeersCount={connectedPeersCount}
        />
      )}
    </div>
  );
}
