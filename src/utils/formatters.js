// Format file sizes into human-readable strings
export function formatBytes(bytes, decimals = 1) {
  if (bytes === 0 || !bytes) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = parseFloat((bytes / Math.pow(k, i)).toFixed(dm));
  return `${val} ${sizes[i] || 'B'}`;
}

// Format transfer speed
export function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec <= 0) return '0 B/s';
  return `${formatBytes(bytesPerSec, 1)}/s`;
}

// Format estimated time remaining
export function formatETA(bytesRemaining, bytesPerSec) {
  if (!bytesPerSec || bytesPerSec <= 0 || !bytesRemaining) return '';
  const seconds = Math.ceil(bytesRemaining / bytesPerSec);
  if (seconds < 60) return `${seconds}s left`;
  const minutes = Math.floor(seconds / 60);
  const remainingSecs = seconds % 60;
  return `${minutes}m ${remainingSecs}s left`;
}

// Numeric-only characters for 6-digit share codes
const CODE_CHARS = '0123456789';

export function generateShortCode(length = 6) {
  let result = '';
  const byte = new Uint8Array(1);
  for (let i = 0; i < length; i++) {
    // Reject the top six values so all ten digits are equally likely.
    do { crypto.getRandomValues(byte); } while (byte[0] >= 250);
    result += CODE_CHARS[byte[0] % 10];
  }
  return result;
}

// Sanitize user-entered code to digits only
export function sanitizeCode(code) {
  if (!code) return '';
  return String(code).normalize('NFKC').replace(/\D/g, '');
}

// Sanitize file names for cross-platform safe downloads
export function sanitizeFileName(name) {
  if (!name || typeof name !== 'string') return 'downloaded_file';
  const cleaned = name.replace(/[/\\?%*:|"<>]/g, '_').trim();
  return cleaned || 'downloaded_file';
}

export function isShareCode(code) {
  return /^\d{6}$/.test(code);
}
