# Spec 06: Turn screens (Pass, Record, Imitate, Reveal, Turn result)

**Phase 3, parallel.** Owns `src/screens/PassScreen.tsx`, `RecordScreen.tsx`, `ImitateScreen.tsx`, `RevealScreen.tsx`, `TurnResultScreen.tsx` and `src/components/turn/**`. No `next build`/`next dev`.

Read first: ARCHITECTURE.md, DECISIONS.md (P3–P9), `docs/plans/02-audio-engine.md`, `docs/plans/03-game-engine.md`, `src/components/ui/index.ts`, `src/components/audio/`. Five screens is a lot: write `docs/plans/06-screens-turn.md` first and build one screen at a time, committing after each.

Shared: a compact header on every turn screen (turn x of y, whose turn, quit with confirm). Stop all playback on unmount. If a recording attempt reports the mic was lost/denied, dispatch `MIC_LOST`.

## PassScreen (`passToRecorder`, `passToImitator`)
"Don't peek" cover: full-screen, bold, **"Pass the phone to {name}"**, avatar, nothing about the phrase visible, no audio. One big button "I'm {name}, let's go" → `PASS_CONFIRMED` (call `unlockAudio()` in the handler). Distinct colour treatment per target so the room can see the state from afar. For `passToImitator`, a line for the recorder: "{A}, hand it over and keep a straight face."

## RecordScreen (player A)
- Title "{A}, record a secret phrase", hint "Up to 5 seconds. Don't let {B} hear!"
- **Give me an idea** button → `getRandomPhrase()` from `@/content/phrases`; shows the phrase in a card with "another" and "clear"; dispatch `SET_PROMPT`.
- `HoldToRecordButton` + `LevelMeter` + countdown (from spec 02).
- After a good take: review state with "Play it back" (forwards), "Retake", and primary "Lock it in" → store clips (`original`, `reversed`) in the clip store, dispatch `ORIGINAL_RECORDED`.
- Errors: `too-short` ("Hold the button while you talk"), `silent` ("Couldn't hear you, get closer"), with retry.

## ImitateScreen (player B)
- Title "{B}, copy this backwards sound". `PlayButton` for the reversed original with `ListenPips`; each started playback dispatches `LISTEN_USED`; disabled at 0 left ("No listens left, go with your gut").
- Hold-to-record enabled only after at least one listen. After a take: "Hear my take" (raw), "Retake", primary "Flip it!" → store `imitation` + `imitationReversed`, dispatch `IMITATION_RECORDED`.
- Never show the prompt text here.

## RevealScreen (everyone watching, P6)
Stepped, each step visually distinct:
1. "Here's {B} flipped back…" auto-plays `imitationReversed` on mount (replay button available).
2. "{B}, what's the phrase? Say it out loud!" with button **Reveal the original** → plays `original`; show `promptText` if there was one.
3. "{A}, how did {B} do?" three big verdict buttons ✅ Nailed it / 🤏 Close / ❌ Nope → `JUDGE`. Replay buttons for all four clips stay available in a compact row.

## TurnResultScreen
Verdict splash (colour + emoji + points awarded to whom), current standings (`getScores`), then primary "Next: pass to {next recorder}" or, on the last turn, "See the highlights" → `NEXT_TURN`. Small celebratory animation for *correct* (CSS only, respects reduced motion).

## Acceptance
- With `?fakemic=1` a full turn can be completed with pointer input only.
- Each audio state (ready, recording, processing, playing, no listens left) is distinguishable without sound.
- Prompt text and the forward original are never visible/audible on Pass or Imitate.
- Types and lint clean for your files.
