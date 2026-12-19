'use client';

import { useState } from 'react';
import { LockClosedIcon } from '@radix-ui/react-icons';
import { shareClip, type ShareMeta, type ShareResult } from '@/audio';
import { Button, ICON_INLINE, cx } from '@/components/ui';
import { shareFeedback } from '@/components/recap';
import { ShareIcon } from '@/components/recap/icons';

export interface ChainShareProps {
  /** Builds the whole-chain WAV. Called synchronously inside the tap (iOS keeps the gesture). May throw. */
  build(): Blob;
  meta: ShareMeta;
  /** Fired before building (e.g. stop playback). */
  onStart?(): void;
  /** Fired with every share outcome, including a failed build. */
  onResult?(result: ShareResult): void;
}

/** "Share the chain" (SH1/SH2): one WAV, the privacy line, and saved/shared feedback like the recap. */
export function ChainShare({ build, meta, onStart, onResult }: ChainShareProps) {
  const [sharing, setSharing] = useState(false);
  const [result, setResult] = useState<ShareResult | null>(null);
  const feedback = result ? shareFeedback(result) : null;

  const onShare = () => {
    if (sharing) return;
    onStart?.();
    // Build synchronously inside the tap; nothing is awaited before shareClip (spec 11).
    let blob: Blob;
    try {
      blob = build();
    } catch {
      setResult('failed');
      onResult?.('failed');
      return;
    }
    setSharing(true);
    setResult(null);
    void shareClip(blob, meta).then((r) => {
      setResult(r);
      setSharing(false);
      onResult?.(r);
    });
  };

  return (
    <div className="flex flex-col">
      <Button
        variant="secondary"
        block
        disabled={sharing}
        onClick={onShare}
        aria-label={sharing ? 'Sharing the chain' : 'Share the whole chain'}
        icon={<ShareIcon className="size-5" />}
      >
        {sharing ? 'Sharing…' : 'Share the chain'}
      </Button>
      <p aria-live="polite" className="mt-2 text-center font-display text-body font-semibold empty:mt-0">
        {feedback && (
          <span className={feedback.tone === 'success' ? 'text-success' : 'text-danger'}>{feedback.text}</span>
        )}
      </p>
      <p className="mt-2 text-center text-note text-muted">
        <LockClosedIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-success')} /> This chain only leaves your phone if you share.
      </p>
    </div>
  );
}
