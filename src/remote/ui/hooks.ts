'use client';

/**
 * Small hooks for the remote-play screens: the client-side path (the game id lives in the URL and
 * must be read in the browser, because the service worker serves one cached `/r` page for every
 * `/r/<id>`), clip loading with retry, and this device's per-game screen marks.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { stopAllPlayback } from '@/audio';
import type { ClipResult, DecodedClip } from '@/remote/client';
import { uiStore, type UiGame } from './uiStore';

// ---------------------------------------------------------------------------------------------
// Path
// ---------------------------------------------------------------------------------------------

const pathListeners = new Set<() => void>();

function subscribePath(listener: () => void): () => void {
  pathListeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    pathListeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

const getPath = () => window.location.pathname;
const getServerPath = () => null;

/**
 * `window.location.pathname`, or null on the server and on the first client render, so the
 * prerendered shell and hydration always agree whatever the URL is.
 */
export function useClientPath(): string | null {
  return useSyncExternalStore(subscribePath, getPath, getServerPath);
}

/** Move to another `/r` URL without a page load. Call from an event handler. */
export function goToPath(path: string, mode: 'push' | 'replace' = 'push'): void {
  if (typeof window === 'undefined') return;
  if (mode === 'replace') window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  for (const listener of Array.from(pathListeners)) listener();
}

// ---------------------------------------------------------------------------------------------
// Clips
// ---------------------------------------------------------------------------------------------

export interface ClipLoad {
  status: 'loading' | 'ready' | 'error';
  clip: DecodedClip | null;
  /** Try the download again after an error. */
  retry(): void;
}

interface Loaded {
  key: string;
  clip: DecodedClip | null;
}

/** Load one clip of the game (`game.loadClip`), decoded both ways. Nothing is played. */
export function useClip(
  loadClip: (clipId: string) => Promise<ClipResult>,
  clipId: string | undefined,
): ClipLoad {
  const [tries, setTries] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = `${clipId ?? ''}#${tries}`;

  useEffect(() => {
    if (!clipId) return;
    let live = true;
    void loadClip(clipId).then(
      (result) => {
        if (live) setLoaded({ key, clip: result.ok ? result.clip : null });
      },
      () => {
        if (live) setLoaded({ key, clip: null });
      },
    );
    return () => {
      live = false;
    };
  }, [loadClip, clipId, key]);

  const retry = useCallback(() => setTries((n) => n + 1), []);
  const current = loaded && loaded.key === key ? loaded : null;
  if (!clipId || !current) return { status: 'loading', clip: null, retry };
  return current.clip ? { status: 'ready', clip: current.clip, retry } : { status: 'error', clip: null, retry };
}

// ---------------------------------------------------------------------------------------------
// Device marks and playback
// ---------------------------------------------------------------------------------------------

const NO_MARKS: UiGame = Object.freeze({ seen: 0, revealed: 0, t: 0 });

/** This device's marks for one game (zeroes on the server and before hydration). */
export function useUiGame(gameId: string): UiGame {
  const state = useSyncExternalStore(uiStore.subscribe, uiStore.getSnapshot, uiStore.getServerSnapshot);
  return state[gameId] ?? NO_MARKS;
}

/** Stop whatever is playing when the screen unmounts. */
export function useStopPlaybackOnUnmount(): void {
  useEffect(() => () => stopAllPlayback(), []);
}
