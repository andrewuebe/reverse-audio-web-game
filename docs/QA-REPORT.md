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

## Chain format (spec 15)

Date: 2026-12-14 · Branch `feat/telephone-chain` · Next.js 16.5.1 production build (`next build` + `next start -p 3211`). Requirements: [chain-mode/PRD.md](chain-mode/PRD.md).

### How this was tested

- **Automated:** `npm run typecheck`, `npm run lint`, `npm test` (209 Vitest tests), `npm run build` green before and after the fixes; `/` still prerenders as static. **T13 gate:** `git diff main -- '*.test.ts'` removes no assertion lines; the only removed lines are two `import` lines that were widened to import the new names.
- **Browser walkthrough:** the Claude desktop app's browser pane, viewport emulated at **390×660** and **360×600** (Android UA + touch), `/?fakemic=1`, same technique as spec 08: hold-to-record by dispatching `pointerdown` → wait → `pointerup` from page script, buttons clicked by anchored visible text (`element.click()`).
- **Which clip each link hears** was checked by fingerprint, not by ear: a page-script hook on `AudioBufferSourceNode.buffer` logged length plus the samples at n/3 and n-1-n/3 of every buffer played. A reversed buffer shows the two samples swapped. Each link's Listen was compared against the previous player's "Play back".
- **Fit:** per screen, a script listed every element whose content is taller than its box (scrolling or clipped), plus document scroll; screenshots for visual checks.
- **Share:** this pane has no usable Web Share, so `navigator.share` was stubbed out to force the **download fallback**; the anchor click was intercepted (filename + feedback checked, no file written). WAV contents are covered by unit tests only.
- The pane was hidden for most of the run, so its page ran as a background page: timings (smooth scroll in "Play the whole chain") are not representative.

### Flows walked

| Flow | Result |
|---|---|
| First visit: Classic preselected; Quick play is tap 1 → Record (mic primer skipped with fakemic) | ✅ |
| Classic 2-player, 2-round Quick play to recap (all three verdicts, scores per P3) | ✅ unchanged |
| Classic teams setup (renamed team + 4 players) → start → quit → Chain → Start a chain → Back → Classic → Set up game | ✅ teams, names and team name intact; Chain prefilled from Classic names (Ana, Ben, Cleo, Dev) |
| Toggle Classic ↔ Chain, reload | ✅ `backtalk:lastFormat:v1` remembered; Chain stays selected after reload and after the reveal's Home |
| How it works, both formats, 390×660 and 360×600 | ✅ after fix 3 (Chain sheet scrolled) |
| Chain setup below 3: Start disabled, "Chains need 3+. Two of you? Try Classic." (text only); blank and duplicate names rejected with the Classic messages | ✅ |
| Chain N=3 (Ana, Ben, Cleo, idea on link 1): link 1 kicker/hint, Pass "🦜 Link 2 of 3" + "Ana, hand it over. Everyone else: cover your ears!", link 2 "Copy this backwards sound" hears the **reversed original**, link 3 "Copy Ben's sound" hears **Ben's raw take** (his last retake), "Finish the chain 🎉" | ✅ fingerprints matched |
| Listen pips 3 → 0, mic locked until first listen, "Hold the phone to your ear 👂" while listens remain, "Go with your gut 💪" at 0, Retake does not reset listens, Play back is the take forwards | ✅ |
| Gather round → Play the reveal: target (reversed original) then ending (last raw take), ~0.6 s gap, once; tiles light in turn | ✅ |
| Every row playable (row 1 = target, row k = player k raw); Play the whole chain highlights rows 1..N in order, label Stop, back to idle | ✅ |
| Phrase row with an idea (quoted phrase) and without ("Ben, tell everyone what you said"); footer swaps to Play again / "Ben starts next"; a tap within 700 ms of the swap is ignored | ✅ |
| Share → download fallback: `backtalk-chain-ana-cleo.wav`, "Saved to downloads" | ✅ |
| Play again: "🤫 Link 1 of 3 / Pass the phone to Ben"; Ben records; link 2 hears **Ben's new** original reversed (previous game's clips gone) | ✅ |
| Change players → Chain setup prefilled (in the rotated order of the last game); Home → Chain selected | ✅ |
| Chain N=8 with 11–12 character names: setup footer truncates names and keeps "· about 7 min"; links 2–7 "Pass it on →", link 8 "Finish the chain 🎉"; every link heard the right clip; reveal list scrolls, headline/phrase row/footer stay | ✅ |
| Overflow: Home, Setup (scrolls by design), Record (with/without idea, review), Pass, Imitate (locked, unlocked, review), Gather, Reveal at both sizes | ✅ after fixes 2 and 3; only Setup and the reveal list scroll |
| Console | Only "An unknown error occurred when fetching the script": service-worker registration fails in this pane although `/sw.js` returns 200 `application/javascript`. No PWA/SW file differs from `main`, so this is the environment, not Chain. |

### Fixed in this pass

1. **Reveal footer read "Hear what Anasaid ▶"** (`ChainRevealScreen`): a leading plain space in a flex item collapses; now a non-breaking space. "Volume up 🔊" no longer orphans the emoji.
2. **Chain Imitate review overflowed 4 px at 360×600** with a two-line "Copy Christopher's sound": the ear line uses tighter leading (note size on tiny screens).
3. **How Chain works scrolled** (5 px at 390×660, 33 px at 360×600): Chain-only tighter gaps/leading on short and tiny screens; the Classic sheet's classes are unchanged.
4. **Debug strip** shows `link x/N` (dev only).

### Classic diff review

Every changed line in the Classic screens (`HomeScreen`, `SetupScreen`, `PassScreen`, `RecordScreen`, `ImitateScreen`, `TurnHeader`) is an `isChain` / `getLinkPosition` / selected-format branch whose Classic arm keeps the original strings and classes; `ImitateScreen` reads its clip through `getListenSource`, which returns the same `turn:reversed` in Classic. Two visible Classic changes, both specified: Home gains the format toggle (UX spec), and its one-liner hides on short screens while the install banner shows; the How it works sheet title reads "How Classic works". Reducer, turn plan, scoring and share changes are early Chain branches; `buildShareClip` is byte-identical (unit test).

### PRD audit (Chain)

| Req | Status | Evidence / gap |
|---|---|---|
| H1 toggle, remembered, Classic first | Met | First visit Classic; reload keeps Chain |
| H2 Classic Home unchanged | Met | Quick play / Set up game / How it works; Quick play tap 1 |
| H3 "Start a chain" → Chain setup | Met | |
| H4 per-format How it works | Met | Four Chain steps + note; Classic text verbatim (fits after fix 3) |
| S1 named players, prefilled, order = chain | Met | Last chain → else last Classic names → else Player 1..4 |
| S2 3–8, default 4, < 3 disabled + note | Met | Removing down to 2 allowed (accepted ruling) |
| S3 no toggles/rounds, order + length footer | Met | "about N min" = 1 min per hop (accepted) |
| T1 link 1 = Record, chain copy, no pass first | Met | |
| T2 pass screen names next player, "Link k of N", cover ears; listen copy | Met | Header counter hidden on Chain pass (accepted) |
| T3 link 2 reversed original, 3+ previous raw | Met | Fingerprint-verified at N=3 and N=8 |
| T4 3 listens, mic lock, retakes, forwards playback, confirm labels, no Flip it | Met | No reversed own take reachable: only `TakeActions` plays `take.buffer` (forwards); `imitationReversed` is never read in Chain |
| T5 Gather round cover, one tap starts reveal | Met | |
| T6 mic lost resumes same link; quit as Classic | Partly verified | Resume covered by reducer/selector tests; could not force a mic loss in the browser (fakemic stream stays live). Quit walked in Classic only; Chain changes only its sheet copy |
| RV1 headline auto-plays once, cards light | Met | Auto-play does not fire `chain_clip_played` (accepted) |
| RV2 "What did Ana actually say?" → original forwards, phrase if idea | Met | |
| RV3 one row per link, whole chain highlights rows, argue line only | Met | |
| RV4 headline, phrase row, primary visible at 390×660 | Met | Also at 360×600; with 12-char names the phrase-row question truncates at 360 px (known issue) |
| RV5 no verdicts/points | Met | `getTurnPoints` returns `[]` for Chain |
| A1 Play again rotates starter | Met | 700 ms double-tap guard (accepted) |
| A2 Change players prefilled; Home keeps Chain | Met | |
| SH1 one WAV, Web Share / download, filename | Met (download only) | Web Share path and WAV playback outside the app not exercised |
| SH2 privacy note, no per-link share | Met | |
| Classic must not change | Met | See Classic diff review; T13 gate holds |
| UX: Chain taps to first recording | Met | Chain remembered: Start a chain → Start the chain → hold (3), mic already granted |

### Known issues

- With a 12-character starter name at 360 px the phrase row clamps "What did Alexandrinaa actually say?" to "…actua…" (two-line clamp).
- Setup and Change players prefill the rotated order after Play again (last game's order); consistent with "same players rotated", but a group that wants the original order must reorder by removing/adding.
- "Play the whole chain" scroll-follow looked laggy for rows 5–8 at N=8, but the pane was a background page (throttled smooth scroll); recheck on a phone.
- Install banner variants of Home (iOS only) were not shown in this environment.

### Needs a real device

- iOS audio across many handoffs (unlock on every pass tap), earpiece vs speaker for "hold the phone to your ear".
- Web Share of the ~50 s whole-chain WAV (8 players) and its build time on a low-end phone.
- Real mic loss mid-chain (e.g. revoking permission or a call interrupting) resuming on the same link.
- Real long-press hold, reduced-motion behaviour, and sound leakage in a real room.
