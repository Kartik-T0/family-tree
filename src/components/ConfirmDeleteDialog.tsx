import { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { FamilyMember } from '../types/family';

interface ConfirmDeleteDialogProps {
  member: FamilyMember | null;
  onCancel: () => void;
  onConfirm: (member: FamilyMember) => void;
}

export function ConfirmDeleteDialog({
  member,
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (member) {
      if (!dialog.open) {
        dialog.showModal();
      }
      // Modern Web Guidance: focus safe action (Cancel) by default on destructive confirmations
      requestAnimationFrame(() => {
        cancelBtnRef.current?.focus();
      });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [member]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCancel();
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (supportsClosedBy) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };

    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onCancel]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-canvas-border bg-canvas p-6 text-ink shadow-floating"
    >
      {member && (
        <div>
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700">
              <AlertTriangle className="h-5 w-5" strokeWidth={1.9} />
            </div>
            <div>
              <h1 id={titleId} className="font-serif text-lg font-medium text-ink">
                Remove {member.name}?
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Removes <span className="font-semibold text-ink">{member.name}</span> from this
                tree. Siblings stay connected.
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              ref={cancelBtnRef}
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              className="rounded-xl border border-canvas-border bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-canvas-subtle active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const target = member;
                dialogRef.current?.close();
                onConfirm(target);
              }}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 active:scale-[0.98]"
            >
              Delete Member
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
