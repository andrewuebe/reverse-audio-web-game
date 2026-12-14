# Spec 07: Recap, highlight reel, sharing

**Phase 3, parallel.** Owns `src/screens/RecapScreen.tsx` and `src/components/recap/**`. No `next build`/`next dev`.

Read first: ARCHITECTURE.md, DECISIONS.md (P11, P12), `docs/plans/02-audio-engine.md`, `docs/plans/03-game-engine.md`, `src/components/ui/index.ts`, `src/components/audio/`.

## RecapScreen
- **Winner banner:** winner(s) with ties handled ("It's a tie!"), final scoreboard (teams or players), light CSS celebration.
- **Highlight reel:** one card per completed turn: "{A} → {B}", verdict badge, prompt text if any, and the four clips in order (original → reversed → imitation → reversed imitation) as labelled play chips, plus **Play all** which plays the four in sequence, highlighting the active chip. Only one thing plays at a time across the whole screen.
- **Share** on each card: `buildShareClip` from the turn's clips → `shareClip` with filename `backtalk-{recorder}-{imitator}.wav` (slugified), title/text like "Backtalk: can you tell what {A} said?". Show result feedback (shared / saved to downloads / failed). Call `track('clip_shared', …)`. Add a one-line note near the first share button: "Clips stay on this phone unless you share them."
- If the game has several turns, feature the funniest candidate first: a *miss* or *close* turn makes a better clip than a *correct* one; label it "Clip of the game".
- Actions (thumb zone): **Play again** (`PLAY_AGAIN`), secondary **Change players** (`NEW_GAME`), tertiary **Home** (`QUIT`).
- Missing clips (should not happen) must not crash: hide the chip.

## Acceptance
- Works for solo and team games, 1 to 40 turns (list scrolls, actions stay reachable).
- Share falls back to a download where the Web Share API cannot share files (desktop).
- Types and lint clean for your files.

## Notes

**Built (spec 07, done).** Plan: [../plans/07-recap-share.md](../plans/07-recap-share.md).

- `src/screens/RecapScreen.tsx`: `WinnerBanner` → `Scoreboard` → "Highlight reel" cards; thumb zone: **Play again** (xl, `PLAY_AGAIN`), **Change players** (`NEW_GAME`), **Home** (ghost, `QUIT`). Body scrolls inside `Screen`, actions stay sticky (1–40 turns).
- `src/components/recap/` (barrel `@/components/recap`):
  - `recap.ts` (pure, tested in `recap.test.ts`): `CLIP_ORDER`, `CLIP_LABELS` (Original / Backwards / The copy / Flipped back), `presentKinds`, `buildHighlights(turns, kindsFor)` (judged or has audio), `pickClipOfTheGame` (needs ≥2 highlights; miss > close > correct, then more clips, more listens, earliest; skips turns without audio), `orderHighlights`, `joinNames`, `shareMetaFor(recorder, imitator)` → `backtalk-{a}-{b}.wav` + "Backtalk: can you tell what {A} said?", `winnerHeadline` (single / "It's a tie!" / no game), `rankScores` (ties share rank), `shareFeedback`, `verdictBadge`.
  - `useReel()`: screen-wide controller over `playBuffer` / `playSequence` / `stopAllPlayback`; one chip or one Play all active at a time; stops on unmount.
  - `WinnerBanner` (accent banner, crown, CSS confetti that runs 3 times, only under `prefers-reduced-motion: no-preference`), `Scoreboard` (Avatar for players, team colour dot for teams, winners outlined), `HighlightCard` (recorder → imitator, verdict + team pill, prompt, 2×2 clip chips, Play all, xl **Share this clip**, feedback line, privacy line on the first shareable card), local `icons.tsx`.
- Share: blob built synchronously in the tap (`buildShareClip`), then `shareClip` (download fallback lives in the audio engine); feedback "Shared!" / "Saved to downloads" / "Couldn't share…" (cancel = silent); `track('clip_shared', { gameId, turn, result, verdict, featured, clips })` after every attempt.
- Missing clips: chips hidden per missing kind; a turn with no audio shows "No recordings for this turn." and no Play all/Share; Play all only with ≥2 clips; no highlights → friendly empty line.

**Deviations:** clip chips are custom buttons (not `PlayButton`) because Play all must highlight the active chip and `PlayButton` owns its own playback state; recap has its own small icon set (audio icons aren't exported from the barrel). Confetti keyframes live in a component `<style>` tag (globals.css is spec 01's).

**Known gaps:** not checked in a browser (no `next dev` while agents run parallel); worth a visual pass with `?fakemic=1`.
