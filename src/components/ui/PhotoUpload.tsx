import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, X } from 'lucide-react';

interface PhotoUploadProps {
  label: string;
  photoUrl: string;
  onSelectFile: (file: File) => void;
  onRemove: () => void;
  error?: string;
}

/** Compact upload row. Swaps smoothly between the upload button and a thumbnail with Change / Remove. */
export function PhotoUpload({ label, photoUrl, onSelectFile, onRemove, error }: PhotoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <div className="flex min-h-[3rem] items-center justify-between gap-3 rounded-xl border border-canvas-border bg-white px-3.5 py-2">
        <p className="text-xs font-semibold text-ink">{label}</p>

        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,image/png,image/jpeg"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelectFile(file);
            e.target.value = '';
          }}
        />

        <AnimatePresence mode="wait" initial={false}>
          {photoUrl ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.18, ease: 'easeInOut' }}
              className="flex items-center gap-2"
            >
              <img
                src={photoUrl}
                alt="Selected portrait"
                className="h-8 w-8 rounded-full border border-canvas-border object-cover"
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-union-deep transition-colors duration-200 hover:bg-union-surface"
              >
                Change
              </button>
              <button
                type="button"
                aria-label="Remove photo"
                onClick={onRemove}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-subtle transition-colors duration-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ) : (
            <motion.button
              key="upload"
              type="button"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18, ease: 'easeInOut' }}
              onClick={() => inputRef.current?.click()}
              className="group inline-flex h-8 items-center gap-1.5 rounded-lg border border-canvas-border bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-200 hover:border-union-border hover:bg-union-surface hover:text-union-deep active:scale-[0.97]"
            >
              <ImagePlus className="h-3.5 w-3.5 text-ink-muted transition-transform duration-200 group-hover:-translate-y-px group-hover:text-union-deep motion-reduce:transform-none" />
              Upload
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
