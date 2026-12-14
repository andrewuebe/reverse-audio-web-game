'use client';

import { useId, type ComponentProps } from 'react';
import { cx } from './cx';

export interface TextFieldProps extends Omit<ComponentProps<'input'>, 'size'> {
  label: string;
  /** Visually hide the label (still read by screen readers). */
  hideLabel?: boolean;
  hint?: string;
  error?: string;
}

export function TextField({ label, hideLabel, hint, error, id, className, ...rest }: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className={cx('font-display text-body font-semibold text-muted', hideLabel && 'sr-only')}>
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          'min-h-14 w-full rounded-button border-2 bg-surface-2 px-4 text-lead text-ink placeholder:text-muted/70',
          'outline-none focus:border-secondary',
          error ? 'border-danger' : 'border-line',
        )}
        {...rest}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-body text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-body text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
