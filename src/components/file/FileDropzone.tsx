import { Upload } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useFileLoader } from '@/hooks/useFileLoader';
import { useReducedMotion } from '@/hooks/useTheme';
import { isDangerousExtension, isSupportedExtension } from '@/lib/formats/detectFormat';
import { toast } from '@/stores/toastStore';

/**
 * Window-wide drag & drop target.
 *
 * Two details matter for correctness:
 *  - `dragenter`/`dragleave` fire for every nested element, so a counter (not a
 *    boolean) tracks whether the pointer is still over the window.
 *  - Only drags that actually carry files are accepted; dragging selected text
 *    or a link from another page must not open the overlay (plan 1.6.3).
 */
export function FileDropzone({ children }: { children: ReactNode }) {
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const { loadFromFiles } = useFileLoader();
  const reduced = useReducedMotion();

  const resetDrag = useCallback(() => {
    dragCounter.current = 0;
    setIsDragging(false);
  }, []);

  useEffect(() => {
    const carriesFiles = (event: DragEvent): boolean =>
      Array.from(event.dataTransfer?.types ?? []).includes('Files');

    const handleDragEnter = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      dragCounter.current += 1;
      setIsDragging(true);
    };

    const handleDragOver = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      // Required, otherwise the browser navigates to the dropped file.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      dragCounter.current -= 1;
      if (dragCounter.current <= 0) resetDrag();
    };

    const handleDrop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      resetDrag();

      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length === 0) return;

      const supported = files.filter(
        (file) => isSupportedExtension(file.name) && !isDangerousExtension(file.name),
      );

      if (supported.length === 0) {
        toast.warning('No supported files in that drop.', {
          description: 'Supported formats: JSON, YAML, XML, CSV, Markdown.',
        });
        return;
      }

      const skipped = files.length - supported.length;
      if (skipped > 0) {
        toast.info(`Skipped ${skipped} unsupported file${skipped > 1 ? 's' : ''}.`);
      }

      void loadFromFiles(supported);
    };

    // A drag that ends outside the window (or an OS-level cancel) never fires
    // dragleave, which would leave the overlay stuck open.
    const handleWindowBlur = () => {
      if (dragCounter.current > 0) resetDrag();
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('dragend', resetDrag);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('dragend', resetDrag);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [loadFromFiles, resetDrag]);

  return (
    <>
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.01 : 0.15 }}
            className="pointer-events-none fixed inset-0 z-[40] flex items-center justify-center bg-deepest/80 backdrop-blur-sm"
            aria-hidden="true"
          >
            <div className="flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed border-accent px-16 py-12">
              <motion.div
                animate={reduced ? undefined : { y: [0, -8, 0] }}
                transition={{ duration: 1.4, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
              >
                <Upload className="h-14 w-14 text-accent" />
              </motion.div>
              <div className="text-center">
                <p className="text-xl font-semibold text-primary">Drop to open</p>
                <p className="mt-1 text-sm text-secondary">JSON · YAML · XML · CSV · Markdown</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {children}
    </>
  );
}
