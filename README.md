# BackWords

A pass-the-phone party game: record a phrase, the next player hears it **backwards**, imitates the reversed sound, and the game plays their imitation backwards again. Funny garble ensues. Next.js PWA, no backend, everything stays on the phone.

Two formats, picked on Home:

- **Classic** (2–8 players or two teams): record → imitate the backwards clip → hear the copy flipped back → the recorder judges; scored over 1–5 rounds.
- **Chain** (3–8 players): telephone, backwards. Player 1 records a phrase, player 2 hears it reversed and copies it, everyone after copies the previous player's raw take. One reveal at the end plays the target against where the chain ended up; no scoring. Spec: [docs/chain-mode/PRD.md](docs/chain-mode/PRD.md).

## Run it

```bash
npm install
npm run dev          # http://localhost:3000 (hot reload, no service worker)
npm run build && npm start   # production build (service worker + offline enabled)
```

Append `?fakemic=1` to the URL (e.g. `http://localhost:3000/?fakemic=1`) to swap the microphone for a synthetic sweep: no permission prompt, the whole game can be played on a desktop without a mic.

## Test

```bash
npm run typecheck    # next typegen + tsc --noEmit
npm run lint         # eslint
npm test             # vitest (pure logic: game engine, audio DSP, recap, phrases, PWA helpers)
npm run build        # production build; / must stay static
```

There is no E2E suite; the manual browser walkthrough and PRD audit are in [docs/QA-REPORT.md](docs/QA-REPORT.md).

## Play on a phone

Browsers only allow the microphone on secure origins (`https://` or `localhost`), so a phone on your LAN needs HTTPS:

```bash
npm run dev:https    # next dev --experimental-https (self-signed cert)
```

Open the printed `https://<your-LAN-IP>:3000` on the phone and accept the certificate warning. To test the installable/offline PWA on a phone, serve a production build over HTTPS (e.g. a tunnel or a host with a real certificate); `next dev` never registers the service worker.

## Project map

```
src/
  app/                layout, page (renders <GameApp/>), manifest, icons
  components/
    GameApp.tsx       game provider + phase → screen switch (dev-only debug strip)
    ui/               design-system primitives (Screen, Button, Sheet, …)
    audio/            HoldToRecordButton, LevelMeter, PlayButton, ListenPips, Waveform, icons
    onboarding/       Home/Setup/Mic primer pieces
    turn/             turn header, record stage, take review, confetti
    recap/            winner banner, scoreboard, highlight cards, reel controller
    chain/            Chain reveal pieces (headline, phrase row, link rows, share, player hook)
    pwa/              service-worker registration, install hint
  screens/            one file per phase (Home, Setup, MicPrimer, Pass, Record, Imitate, Reveal, TurnResult, Recap, ChainReveal)
  game/               types, reducer, turn plan, scoring, selectors, clip store
  audio/              Web Audio engine: context, mic, recorder, processing, player, share, hooks
  content/phrases.ts  "Give me an idea" prompts
  lib/track.ts        analytics stub
public/               sw.js, icons
docs/                 PRD, decisions, architecture, specs, plans, QA report
```

## Docs

Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), then [docs/DECISIONS.md](docs/DECISIONS.md) and the original [docs/PRD.md](docs/PRD.md). Work-package specs are in [docs/specs/](docs/specs/), agent plans in [docs/plans/](docs/plans/), and the integration/QA results in [docs/QA-REPORT.md](docs/QA-REPORT.md).
