import { FORMATS } from '@/lib/constants';
import type { FileFormat } from '@/types/file';

/** Trigger a client-side download of `content`. Nothing leaves the device. */
export function downloadText(filename: string, content: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  // Revoke on the next frame: revoking synchronously can cancel the download
  // in some browsers before it starts.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Download an already-encoded data URL, as produced by `canvas.toDataURL`. */
export function downloadDataUrl(filename: string, dataUrl: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function downloadAs(baseName: string, content: string, format: FileFormat): void {
  const descriptor = FORMATS[format];
  const extension = descriptor.extensions[0] ?? 'txt';
  const mimeType = descriptor.mimeTypes[0] ?? 'text/plain';
  downloadText(withExtension(baseName, extension), content, mimeType);
}

/** Replace a known data extension, or append one when there is none. */
export function withExtension(filename: string, extension: string): string {
  const dot = filename.lastIndexOf('.');
  const stem = dot > 0 ? filename.slice(0, dot) : filename;
  return `${stem}.${extension}`;
}
