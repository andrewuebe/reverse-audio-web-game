'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Cross2Icon } from '@radix-ui/react-icons';
import { cx } from './cx';

export interface SheetProps {
  open: boolean;
  /** Called on Escape, backdrop tap, or the close button. */
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  /** Bottom action zone of the sheet (Buttons). A sheet counts as its own screen: one primary at most. */
  actions?: ReactNode;
  /** Hide the × close button (sheet still closes on Escape/backdrop). */
  hideClose?: boolean;
  className?: string;
}

/**
 * Bottom sheet built on native <dialog> (focus trap, Escape, top layer for free).
 * Chrome on short viewports (spec 09): 12px top pad, 44px close, 8px gaps; the grab
 * handle is decorative and drops out below 620px tall.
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
        'm-0 mt-auto max-h-[90dvh] w-full max-w-none rounded-t-sheet border-t-4 border-navy bg-bg p-0 text-left text-ink',
        'backdrop:bg-navy/50 open:animate-sheet-up',
        className,
      )}
    >
      <div className="flex max-h-[90dvh] flex-col px-safe pt-4 pb-safe short:pt-3">
        <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-line-soft short:mb-2 tiny:hidden" aria-hidden="true" />
        <div className="flex shrink-0 items-center justify-between gap-4 pb-3 short:pb-2">
          <h2 id={titleId} className="font-brand text-[clamp(1.5rem,4.2dvh,2rem)] leading-[1.1] tracking-normal pr-[0.08em] text-balance">
            {title}
          </h2>
          {!hideClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface font-sans text-body text-ink hover:bg-line-soft"
            >
              <Cross2Icon aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain text-body">{children}</div>
        {actions != null && <div className="flex shrink-0 flex-col gap-3 pt-4 short:gap-2 short:pt-2">{actions}</div>}
      </div>
    </dialog>
  );
}
