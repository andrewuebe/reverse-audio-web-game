# Plan 13: Chain turn screens

Spec: [specs/13-chain-turn-screens.md](../specs/13-chain-turn-screens.md). Copy: [chain-mode/UX-SPEC.md](../chain-mode/UX-SPEC.md) (Record, Pass, Listen and copy).

- [ ] TurnHeader: Chain counter "Link x/N" from `getLinkPosition`; `showCounter` prop; Chain quit copy without "Scores"
- [ ] RecordScreen: Chain kicker "🤫 Chain starter", hint "Up to 5 seconds. Don't let anyone hear!"
- [ ] PassScreen: Chain pill "🦜 Link k of N" (🤫 for link 1 after Play again), body "{holder}, hand it over. Everyone else: cover your ears!", header counter hidden (card pill carries it)
- [ ] ImitateScreen: buffer from `getClipByRef(getListenSource)`; Chain kicker/title/record hint; "Hold the phone to your ear 👂" under Listen; confirm "Pass it on →" / "Finish the chain 🎉"
- [ ] Verify: tsc, eslint (my paths), vitest
- [ ] Spec 13 notes, commit
