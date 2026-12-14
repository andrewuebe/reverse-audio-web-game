# QA report (spec 08, integration pass)

Date: 2026-12-13 · Branch `mvp/backtalk` · Next.js 16.5.1 production build (`next build` + `next start`).

## How this was tested (read this first)

- **Automated:** `npm run typecheck`, `npm run lint`, `npm test` (148 Vitest tests), `npm run build` all green. `/` still prerenders as static.
- **Browser walkthrough:** desktop Chromium in the Claude desktop app's browser pane, viewport emulated at **390×844** (mobile emulation: Android UA + touch), against the production server with `/?fakemic=1`.
  - Taps on Home, Setup inputs, Pass, Lock-in, verdicts etc. were a mix of real pointer clicks from the automation tool and scripted `element.click()`.
  - **The hold-to-record gesture was driven by dispatching `PointerEvent('pointerdown')` → ~1.5 s → `pointerup` from page script** (the pane has no raw mouse-down/up). These are untrusted synthetic events: the button's React handlers, pointer capture, countdown, level meter, auto-trim and review all ran, but a real finger/OS long-press was **not** exercised.
  - Audio playback was verified by UI state (Playing… label, progress bar, natural `ended` advancing Reveal step 1 → 2), not by listening.
  - Mic-denied and mic-prompt states were **forced** by stubbing `navigator.permissions.query` / `getUserMedia` in page script (no real permission dialog).
  - Share: this browser has no `navigator.share`, so only the **download fallback** was exercised (anchor click intercepted, so no file was written; filename and "Saved to downloads" feedback checked). The WAV contents are covered by unit tests only.
- **Not tested at all:** real iPhone / Android devices, real microphones, `next dev` StrictMode behaviour in a browser (PlayButton fix is covered by unit tests of `started` + code reading), screen readers.

## Flows walked (production build, 390×844, `?fakemic=1`)

| Flow | Result |
|---|---|
| Quick play → 2-player, 2-round game (4 turns, all three verdicts, idea prompt on one turn) → recap | ✅ Mic primer auto-skipped (fakemic = granted); first turn skips the pass screen; scoring matched P3 every turn |
| Record: hold → countdown + "Recording…", review card with waveform, Play it back, Lock it in | ✅ |
| Imitate: mic locked until first listen; pips 3 → 0; "No listens left" disables Listen; recording; Flip it | ✅ Listen counted only once playback started (after fix) |
| Reveal: step 1 auto-plays flipped imitation and advances on natural end; Skip; Reveal original plays + shows prompt; replay grid; verdicts | ✅ (after fixes) |
| Turn result: splash, +points, standings, confetti on correct, Next / See the highlights | ✅ |
| Recap: winner banner / tie headline, scoreboard, highlight reel, Clip of the game, Play all (active chip), Share → download fallback | ✅ (after layout fix) |
| Play again (same players) → pass screen for the right recorder | ✅ |
| Change players → Setup prefilled from last game | ✅ |
| Custom setup: 3 players (Ana/Ben/Cleo), Enter-to-next-field/add, 1 round; rotation Ana→Ben→Cleo→Ana | ✅ |
| Teams: 4 players (top-up to 4), team pills in header, teammates as recorder/imitator, team points | ✅ |
| Quit mid-game via ✕ → confirm sheet → Home | ✅ |
| Mic primer copy (forced `prompt`) → Turn on the mic → denied copy (per-platform steps, Try again) | ✅ (forced states) |
| How it works sheet | ✅ (after alignment fix) |
| Offline: SW activated, `backtalk-v1` cache filled; server stopped; reload `/?fakemic=1` → full turn played | ✅ |
| Console | Clean on the final build for real-tap sessions. Remaining entries were (a) `ERR_FAILED` from the deliberate offline test and (b) Chrome "Blocked call to navigator.vibrate" caused by my synthetic events (no user activation); now guarded in code. |

## Fixed in this pass

1. **PlayButton** (`src/components/audio/PlayButton.tsx`, `src/audio/player.ts`): `playBuffer` handles now expose `started: Promise<boolean>` (true once the AudioContext is running and the clip is still playing). `onPlayStart` fires only then, so a failed/instantly-stopped play no longer burns an Imitate listen. `autoPlay` is keyed per buffer and reset on unmount, so StrictMode's remount replays it. RevealScreen's `AutoPlayer` workaround removed. Unit tests in `src/audio/player.test.ts`.
2. **Recap winner banner squashed to a sliver**: `Screen` body children were shrinking instead of scrolling; now `*:shrink-0`, and `center` uses `justify-center-safe`.
3. **Verdict buttons**: colour emoji (✅ on green, ❌ on red, 🤏 on yellow) were nearly invisible; replaced with dark SVG glyphs.
4. **How it works sheet** inherited Home's centred text; `Sheet` now resets to `text-left`.
5. **Title wrapping**: Home pitch broke mid-phrase ("Flip / it."); Reveal hero split "Player / 2". Fixed (long names fall back to title size).
6. **Turn-result standings**: ties now share a rank (matching the recap); teams show team-colour dots instead of identical "T" avatars.
7. **Icons**: `MicIcon`/`PlayIcon`/`StopIcon`/`SpinnerIcon` exported from `@/components/audio`; recap reuses Play/Stop; Reveal uses `PlayIcon`.
8. **`/sw.js`** served with `Cache-Control: no-cache` and a JS content type (`next.config.ts`).
9. `vibrate()` skipped before user activation; `mic_permission` analytics event added (PRD metric).
10. Root README was UTF-16; rewritten as UTF-8 with run/test/phone instructions.

Not changed: the two confetti components (full-screen burst vs. banner-contained; both work, consolidating gave no visible gain). No leftovers found: no showcase, no `console.log`; the debug strip is gated on `process.env.NODE_ENV === 'development'` (inlined, dead-code-eliminated in production).

## PRD audit

| PRD requirement | Status | Evidence / gap |
|---|---|---|
| Laughing within 30 s, no download/account | Met | Quick play → recording in 2 taps with mic already granted, 3 with primer; no account |
| One phone passed around | Met | Pass screens, avatar-coloured handoff cards |
| Funniest moments easy to share | Met | Recap "Clip of the game" + Share per highlight |
| Loop 1: A secretly records ≤5 s | Met | Auto-stop at 5 s (P9), countdown shown |
| Loop 2: B hears only reversed, ≤3 listens | Met | Pips, Listen disabled at 0; prompt never shown on Imitate (checked) |
| Loop 3: B records imitation | Met | Unlimited retakes, listens don't reset (P7) |
| Loop 4: reversed imitation plays, B guesses | Met | Reveal step 1 auto-play → step 2 guess aloud (P5/P6) |
| Loop 5: A judges ✅/🤏/❌, points, roles rotate | Met | Scores per P3/P4 verified in 2-, 3-player and team games |
| Setup 2–8 players or teams, rounds | Met | Setup screen + validation; teams 4–8 (P4); rounds 1–5 (P1) |
| Hold-to-record with countdown | Met | Countdown digits in button while recording |
| Live level meter | Met | `LevelMeter` above button (moved with fakemic) |
| Auto-trim silence | Met | Unit-tested in `processing.test.ts`; durations shown post-trim |
| Reversal/playback on device, instant | Met | Precomputed reversed buffer (T3); no network |
| "Don't peek" handoff screens | Met | Pass screens before record (except turn 1, P8) and imitate |
| Phrase prompts (optional) | Met | "Give me an idea" / Another / Clear; 119 curated phrases |
| Scoreboard + recap highlight reel (orig → rev → imit → rev imit) | Met | Recap chips in that order + Play all |
| Share a clip (file or link) | Partial | File only (WAV via Web Share or download, P11); no links (no backend). Web Share path untested |
| Mobile-first portrait, big targets, one-handed | Met | 390×844 walk; actions in bottom thumb zone; ≥56 px targets; manifest `portrait` |
| Arm's-length readable, visual cue for every audio state | Met | Recording red + pulse + label, playing accent + progress, locked/processing pills |
| Clear mic prompt + fallback if denied | Met | Primer with explanation; denied/unsupported/no-device/error states (forced in browser) |
| < 3 taps to first recording | Met | Quick play (1) → [Turn on the mic (2)] → hold (3); primer auto-skips when granted |
| PWA installable | Met (desktop Chromium) | Manifest 200 with 192/512/maskable icons; SW registers in production; install UI not exercised |
| Offline after first load | Met (desktop Chromium) | Server stopped → reload → full turn played |
| Target iOS Safari 16+, Chrome Android, desktop | Partial | Desktop Chromium only; real devices untested |
| getUserMedia + MediaRecorder capture | Met (code + fakemic) | Real mic capture untested in this pass (spec 02 tested with a synthetic stream) |
| Web Audio decode + reverse | Met | Unit tests; reversed playback observed |
| iOS: unlock on first tap, format conversion | Partial | `unlockAudio()` on first taps; decoded PCM only (T4); untested on iOS |
| No backend, audio discarded after game | Met | Clips memory-only, cleared on new game; nothing uploaded |
| Reversal + playback start ≤ 300 ms | Met (not re-measured) | Precomputed reversal; spec 02 measured first progress ~3 ms; UI showed "Playing…" immediately |
| Metrics: games finished, sessions, shares, mic grants | Partial | `track()` stub: `game_started`, `turn_completed`, `game_completed`, `clip_shared`, `mic_permission`; no provider (P13) |
| Risk: permission friction → explain first, demo round | Partial | Explanation yes; demo round deferred (P10) with How it works sheet |
| Risk: noisy rooms → meter, retry, trim | Met | All three present |
| Risk: privacy → nothing uploaded unless shared | Met | Privacy lines on Home and recap |

## Known issues

- Recap tie subtitle wraps mid-name at 390 px ("Player 1 & Player / 2 · 6 points each"); cosmetic.
- Turn result "Nailed it!" splash with confetti overlaps text briefly; cosmetic, motion-safe only.
- Two confetti implementations remain (turn vs recap), each with its own inline keyframes.
- Old hashed chunks accumulate in the `backtalk-v1` cache until `VERSION` in `public/sw.js` is bumped.
- StrictMode autoplay fix is unit-tested and reasoned about, but was not observed in `next dev`.

## Needs real-device testing

- **iOS Safari audio routing**: playback after `getUserMedia` (earpiece vs speaker), `navigator.audioSession` switching, first-tap unlock, silent switch.
- **MediaRecorder mp4/AAC decode** on iOS (`decodeAudioData` of `audio/mp4`), and webm/opus on Android Chrome.
- **Share sheet with WAV files** (`navigator.canShare({ files })`) on iOS and Android; what apps accept `audio/wav`.
- **Hold gesture**: real long-press on iOS/Android (callout/selection menu, haptics, pointer capture, scrolling while holding), and Space-key hold on desktop.
- Real microphones in noisy rooms (silence threshold, too-short detection, level meter range).
- iOS keyboard behaviour in Setup (field scroll-into-view), 360×640 and 430×932 layouts, install-to-home-screen flow.
