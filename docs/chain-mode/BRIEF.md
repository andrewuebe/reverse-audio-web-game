# Telephone chain mode: brief

## From the product owner (verbatim)

> Let's try telephone chain mode next.
>
> Which, in my mind, necessitates a change to the home/start screen because the instructions aren't necessarily global now!
>
> Also clarity on my vision for this game mode, a chain of players (you choose before the game begins how many players are involved) take turns repeating the same REVERSED version of the original thing player 1 said. So like:
>
> - player 1 records them self saying "mama mia"
> - player 2 hears that reversed, then records themselves saying something like "iam amam" (their best rendition of the garbled reversed audio they just heard)
>   - unlike the normal game mode, we do not allow the player to hear what they just recorded reversed (they aren't allowed to hear "mamma mia" at this point)
> - next goes player 3 (and then 4, 5 and so on until everyone has gone) and at this point we do not reverse the audio again, each player keeps hearing the raw audio of player before them doing their attempt at the original reversal (of "mamma mia" in our example)
> - after every player has gone, reveal screen, with hopefully a very simple UX for being able to hear all the links in the chain to see how the rendition progressed, and how close any one person was to sounding like the actually original phrase reversed. With the first and last in the chain's comparison obviously being what is revealed first.

## Hard constraints (from the owner and the orchestrator)

1. **No new gameplay ideas that significantly or inherently change how this mode, or the original mode, is designed or played.** The mechanic above is fixed. Your job is to make it land well, not to redesign it. Where the brief is silent (scoring? rounds? how many listens? what exactly the reveal plays?), propose the smallest answer consistent with the brief and flag it as an open question for the orchestrator.
2. The existing game (docs call it the original mode) must not regress.
3. No backend, no accounts; audio stays on the device (see `docs/PRD.md`).
4. This is a documentation exercise. **Write no application code.** Do not run `next build` or `next dev`. Do not commit.

## Context to read

- `docs/PRD.md` (MVP PRD; "telephone chain" is listed under Later)
- `docs/DECISIONS.md` (P1–P13 product, T1–T9 tech)
- `docs/ARCHITECTURE.md` (phase machine, game contract, audio contract, file ownership)
- `docs/specs/09-design-pass.md` (colour and layout rules; screens must fit 390×660 without scrolling)
- Code as needed: `src/game/` (types, reducer, turnPlan, scoring, selectors, clipStore), `src/screens/`, `src/components/`, `src/audio/index.ts`

## Deliverables of the exercise (orchestrator makes the final calls)

- `docs/chain-mode/PRD.md`: a polished PRD for the mode, including the home/start screen change.
- An update to `docs/ARCHITECTURE.md` (drafted first as `docs/chain-mode/ARCHITECTURE-DRAFT.md`).
