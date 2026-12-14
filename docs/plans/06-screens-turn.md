# Plan 06: Turn screens

Spec: [../specs/06-screens-turn.md](../specs/06-screens-turn.md). Owns `src/screens/{Pass,Record,Imitate,Reveal,TurnResult}Screen.tsx`, `src/components/turn/**`.

Verify per step: `npx tsc --noEmit` (own files), `npx eslint <own paths>`. No `next build`/`next dev`. Commit after each step (`git add` own paths only).

## Checklist
- [x] Shared `src/components/turn/`: `TurnHeader` (turn x/y, whose turn, quit + confirm Sheet), `useTurnRecorder` (useRecorder + MIC_LOST on `isMicFailure` + friendly copy), `RecordStage` (status pill, LevelMeter, HoldToRecordButton), `index.ts`
- [x] PassScreen: full-bleed colour of target's avatar, "Pass the phone to {name}", hand-over line for recorder, `unlockAudio()` + `PASS_CONFIRMED`
- [x] RecordScreen: title/hint, idea card (another/clear → `SET_PROMPT`), record stage, review (play back / retake / Lock it in → setClip original+reversed → `ORIGINAL_RECORDED`)
- [x] ImitateScreen: reversed original PlayButton + ListenPips (`LISTEN_USED` on play start), record locked until 1 listen, review (Hear my take / Retake / Flip it! → setClip imitation+imitationReversed → `IMITATION_RECORDED`)
- [ ] RevealScreen: 3 steps (auto-play imitationReversed → Reveal original + prompt → verdict buttons → `JUDGE`), compact replay row for all four clips
- [ ] TurnResultScreen: verdict splash + points, standings, `NEXT_TURN` (next recorder / "See the highlights"), CSS confetti for correct (motion-safe)
- [ ] `## Notes` in spec, final lint/tsc pass
