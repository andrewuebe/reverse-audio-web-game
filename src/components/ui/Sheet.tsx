'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from './cx';

export interface SheetProps {
  open: boolean;
  /** Called on Escape, backdrop tap, or the close button. */
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  /** Bottom action zone of the sheet (Buttons). */
  actions?: ReactNode;
  /** Hide the × close button (sheet still closes on Escape/backdrop). */
  hideClose?: boolean;
  className?: string;
}

/**
 * Bottom sheet built on native <dialog> (focus trap, Escape, top layer for free).
 */
export function Sheet({ open, onClose, title, children, actions, hideClose, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // backdrop tap
      }}
      className={cx(
        'm-0 mt-auto max-h-[90dvh] w-full max-w-none rounded-t-sheet bg-surface p-0 text-left text-ink',
        'backdrop:bg-black/65 open:animate-sheet-up',
        className,
      )}
    >
      <div className="flex max-h-[90dvh] flex-col px-safe pt-5 pb-safe">
        <div className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-line" aria-hidden="true" />
        <div className="flex shrink-0 items-start justify-between gap-4 pb-3">
          <h2 id={titleId} className="font-display text-title font-bold tracking-tight">
            {title}
          </h2>
          {!hideClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-2 font-display text-lead text-ink"
            >
              ✕
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain text-body">{children}</div>
        {actions != null && <div className="flex shrink-0 flex-col gap-3 pt-4">{actions}</div>}
      </div>
    </dialog>
  );
}
