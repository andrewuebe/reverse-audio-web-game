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
