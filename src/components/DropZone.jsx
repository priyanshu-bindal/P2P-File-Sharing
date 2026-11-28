import React, { useState, useRef } from 'react';
import { UploadCloud } from 'lucide-react';
import { useCardSpotlight } from '../hooks/useCardSpotlight';

export function DropZone({ isConnected, connectedPeersCount = 0, onSendFiles }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const spotlight = useCardSpotlight({ tilt: isConnected, maxTilt: 1.5 });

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

  const handleFileInputChange = (e) => {
    if (e.target.files?.length > 0) {
      onSendFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div
        {...(isConnected ? spotlight : {})}
        onClick={() => isConnected && fileInputRef.current?.click()}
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
                <>Drop files to send to all <span className="text-blue-600 dark:text-blue-400">{connectedPeersCount} devices</span> or <span className="underline underline-offset-2">browse</span></>
              ) : (
                <>Drop files here or <span className="text-blue-600 dark:text-blue-400 underline underline-offset-2">browse</span></>
              )}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-neutral-500 leading-tight mt-0.5">
              {!isConnected
                ? 'Share your code or enter a friend\'s code above'
                : 'Direct peer-to-peer stream • Any file size'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
