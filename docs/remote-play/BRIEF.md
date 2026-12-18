# Remote play: brief

Working name "remote play"; a concise, pithy player-facing name is TBD (propose one).

## From the product owner (verbatim)

> Today everything is for local (single phone/computer/ipad instance of the web app) gameplay. I want to allow people to play remotely. for the mvp of this remote play (concise, pithy name is TBD) im thinking the following:
>
> ### remote play core loop
>
> 1. choose to send a sound you record to a friend
> 2. record your sound exactly as you would in the other local game types
> 3. once recorded, this generates a shareable link with a unique token that allows the person you want to send it to/play with (call them "player 2", I suppose) the ability to follow the link and hear your recording reversed (again, same mechanics once they have access remotely on their end to the local gameplay, but obviously on their own device/network/whatever)
> 4. i think these remote games can just stay alive indefinitely with no keeping track of rounds or whatever, as long as one of the two players involved record something within a 2 day keep-alive TTL
>    1. my reasoning for keeping these alive and not having it just be like "send a sound, have them receive it and them recreate it, then have it come back and have it end" is two fold:
>       1. ONE: it might frustrate people that they have to copy+paste a new link every time they want to play again with the same friend they have been playing with. This way it can just continue to live in their browser tabs
>       2. TWO: I also think a long living back and forth is more satisfying for player 2 to feel more part of it when they're asked to play -- see next part of core loop where i describe the FULL looping process
> 5. Full loop described
>    1. Player 1 records sound, sends link for Player 2
>    2. Player 2 hears reversed Player 1 sound, records their copycat version of what they just heard, "submits"/"sends" that
>    3. Player 1 + Player 2 hear the matrix of original recording, it reversed and the player 2 attempt recordings forward and reversed
>    4. At this point Player 2 has the opportunity to record their phrase/word or whatever
>    5. Then it loops
>
> ## Unknowns
>
> * How are we setting up the links/games/whatever we call them technically?
>    * How do we ensure, long living, this person who is connecting is Player 1 versus Player 2?
>       * Solution to this should not be "users register/authenticate" in the short term, that is far too involved/heavy of a lift
>       * But the solution should not be so simple that it is brittle and frequently broken in practice/in the wild
> * How are we storing/surfacing recorded and reversed audio?
>    * For these long living games/lobbies, do we hold on to the audio clips from previous "rounds" when they're over
>       * I think the answer to this is a definitive "no" at least for this loop im describing, I dont see what the point would be for us as devs/maintainers of the game, or for the players
> * Is this the right balance of simple/fun for this first attempt at a remote play version of this game?
>    * I think so!

## Hard constraints

1. The core loop above is the owner's design. Make it land well; challenge a piece of it only where you can show it will break in practice or kill the fun, and offer the smallest fix.
2. No registration or authentication. But player identity (who is Player 1, who is Player 2) must hold up in the wild: link previews and unfurl bots, in-app browsers (iMessage, WhatsApp, Instagram), the same person opening the link on a second device, cleared storage, a link forwarded to a third person.
3. This is the app's first backend. Today there is none: no server state, no accounts, audio never leaves the device (docs/PRD.md, docs/DECISIONS.md). The app is a Next.js app deployed on Vercel. Privacy copy in the app currently promises "Nothing leaves your phone unless you share".
4. Classic and Chain (the two local formats) must not regress.
5. True v1 MVP. Scope must be small enough to build and ship quickly, and still be really fun.
6. This is a documentation exercise. **Write no application code.** Do not run `next build` or `next dev`. Do not commit.

## Context to read

- `docs/PRD.md`, `docs/DECISIONS.md`, `docs/ARCHITECTURE.md` (phase machine, game contract, audio contract)
- `docs/chain-mode/PRD.md` (the previous feature's PRD; the format to match)
- Code as needed: `src/game/` (types, reducer, turnPlan, selectors, clipStore, GameProvider), `src/audio/index.ts` and `src/audio/` (recorder, processing, `encodeWav`, share), `src/screens/`, `src/components/`, `public/sw.js`, `next.config.ts`
- Engineer: this repo's Next.js version differs from older ones; read the relevant guides in `node_modules/next/dist/docs/` before proposing route handlers, caching or runtime choices.

## Process

Round 1: each specialist writes an opening paper to `docs/remote-play/discussion/01-<role>.md`. Round 2: each reads the other two papers and the orchestrator's notes, then writes `02-<role>.md` with agreements, disagreements and a final position. The orchestrator then writes `docs/remote-play/PRD.md`.
