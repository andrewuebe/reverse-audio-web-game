# Decision log

Product/tech calls made by the orchestrator where the PRD was ambiguous. Newest at the bottom. Agents: if you hit a fork not covered here, pick the simplest option consistent with these, and record it under "Notes" in your spec.

## Product

| # | Decision | Why |
|---|---|---|
| P1 | **Vocabulary:** a *turn* is one record → imitate → reveal → judge loop. A *round* is every player (solo) or every team (teams) taking one turn as recorder. The "number of rounds" setting is 1–5, default 2. Total turns = rounds × players (solo) or rounds × 2 (teams). | "Rounds" in the PRD is ambiguous; this keeps games short and fair. |
| P2 | **Solo rotation:** turn *t* → recorder = `players[t % n]`, imitator = `players[(t+1) % n]`. | Phone travels in one direction round the room. |
| P3 | **Solo scoring:** imitator gets correct = 2, close = 1, miss = 0. Recorder gets +1 when the verdict is *correct*. | Recorder is also the judge; the bonus rewards fair phrases and discourages stingy judging. |
| P4 | **Team mode:** exactly 2 teams, 4–8 players, ≥2 per team. Recorder and imitator are **teammates** (like charades); teams alternate turns; within a team the recorder rotates and the imitator is the next teammate. Team scores 2 / 1 / 0. The recorder still taps the verdict, the other team keeps them honest. | Simplest team model that fits "points go to the team". |
| P5 | **The guess is spoken aloud**, not typed. | Party game, one phone, faster and funnier. |
| P6 | **Reveal + judging happen on one screen** with everyone looking: reversed imitation plays → B guesses aloud → "Reveal original" plays A's recording → A taps ✅ / 🤏 / ❌. No handoff screen before judging. | Nothing is secret at that point. |
| P7 | **Listen + imitate are one screen.** Reversed original can be played 3 times total (pips show remaining). Imitation retakes are unlimited, but listens do not reset. | PRD caps listens, asks for a retry button. |
| P8 | **≤3 taps to first recording:** Home "Quick play" (tap 1; 2 players named Player 1 / Player 2, 2 rounds) → mic primer "Turn on the mic" (tap 2) → hold the record button (tap 3). The pass screen is **skipped for the very first turn of a game**; the primer is skipped when permission is already granted. | PRD UX requirement. |
| P9 | **Recorder reviews before passing:** after recording, A can replay it forwards, retake, or confirm. Min length 0.4 s, max 5 s (auto-stop). | Noisy rooms; avoids accidental taps. |
| P10 | **"Demo round first" mitigation → deferred.** MVP ships an illustrated "How it works" sheet and a friendly mic primer instead. A real audio demo needs a bundled voice asset. | No asset available; revisit in v1.1. |
| P11 | **Share = one WAV file** containing original → reversed → imitation → reversed imitation with short gaps, via Web Share API (files) with download fallback. No links (no backend). | PRD: "file or link", no backend. WAV plays everywhere and needs no encoder. |
| P12 | **Persistence:** last-used player names/mode/rounds are saved to `localStorage`. Audio is memory-only and dropped when a new game starts. A page refresh ends the game. | PRD privacy stance; helps "3+ games per session". |
| P13 | **Metrics:** no backend, so `track(event, props)` is a stub (console in dev). Call sites are instrumented so a provider can be dropped in later. | Success metrics need events eventually. |

## Tech

| # | Decision | Why |
|---|---|---|
| T1 | Next.js (latest, App Router, TypeScript, `src/` dir), Tailwind CSS, npm. Whole game is a **single client-rendered route `/`** driven by a phase state machine. | No server state; route changes would risk losing in-memory audio. |
| T2 | State = pure reducer (`src/game/reducer.ts`) + React context. No state library. `AudioBuffer`s live outside React in a clip store; the reducer only holds flags. | Testable, tiny, serialisable state. |
| T3 | Recordings are decoded to mono `AudioBuffer`s immediately after capture; the reversed copy is **precomputed** right then, so playback starts instantly (<300 ms). | PRD perf requirement. |
| T4 | MediaRecorder mime is picked by `isTypeSupported` (`audio/webm;codecs=opus` → `audio/mp4` → default). We never store the compressed blob, only decoded PCM, which sidesteps cross-format issues. | iOS records mp4/AAC, Chrome webm/opus. |
| T5 | The mic stream is **acquired per recording screen and released afterwards**. On iOS, where available, set `navigator.audioSession.type` to `play-and-record` while recording and `playback` otherwise. | An open mic stream on iOS ducks/re-routes playback to the earpiece. |
| T6 | `?fakemic=1` URL flag swaps the microphone for a synthetic oscillator-sweep stream. | Lets agents/CI drive the whole game without a mic or permission prompt. |
| T7 | PWA: `app/manifest.ts`, static PNG icons, hand-written `public/sw.js` (no plugin), registered in production only. | Fewer moving parts than a PWA plugin with the current bundler. |
| T8 | Unit tests with Vitest for pure logic (`src/game`, `src/audio/processing`). No E2E framework for MVP; QA is a scripted browser pass using `?fakemic=1`. | Scope. |
| T9 | Visual direction: dark "party at night" theme, one loud accent, chunky rounded display type, colour-coded audio states (recording = red, playing = accent, idle = neutral). Defined once as design tokens in the foundation spec. | Consistency across agents. |

## Chain format (2026-12-14)

Made by the orchestrator after a two-round design review by a game designer, a staff engineer and a product manager (papers in `chain-mode/discussion/`). "Owner" marks what the product owner specified; the rest are our smallest-possible answers where the brief was silent.

### Product

| # | Decision | Why |
|---|---|---|
| P14 | **Two formats, Classic and Chain**, chosen with a toggle on Home and remembered. "How it works" shows the selected format's steps only. Classic keeps Quick play and its tap count; Chain's primary is "Start a chain" → Setup, with no Quick play. | Owner: instructions are no longer global. |
| P15 | **Chain mechanic:** player 1 records; link 2 hears it reversed and copies; every later link hears the previous player's **raw** take and copies that. Nobody hears any take reversed before the reveal; there is no "Flip it" step. Own-take playback is forwards only, retakes unlimited. | Owner. |
| P16 | **Reveal headline = the reversed original (the target) against the last link's raw take**, auto-played once after a "Gather round" tap. | Owner: "how close any one person was to sounding like the actually original phrase reversed", first and last first. |
| P17 | **The original forwards is playable at the reveal**, with the phrase text if an idea was used. | Our addition: the room needs to learn the phrase. Open question for the owner. |
| P18 | **No judging, scoring, badges or computed "closest" in Chain.** One line of copy invites the room to argue it out. | The designer's per-link verdicts would be a new gameplay element. |
| P19 | **One-screen reveal:** headline pair, phrase row, "Play the whole chain", one row per link (row 1 = the target), then Share / Change players / Home. Only the list scrolls. | Owner asked for a very simple UX; stepping one link per screen costs taps at 8 players. |
| P20 | **"Flip it back" (hearing takes reversed after the chain) is not in v1.** The buffers are stored, so it is cheap later. | Not in the brief. Open question for the owner. |
| P26 | **The 3-listen cap is an opt-in setting, off by default** (`GameSettings.limitListens`, a "Limit listens" switch on Setup in both formats; Quick play is always unlimited). With it off, the copycat can listen as often as they like, including after recording an attempt and between retakes; pips only show when the cap is on. Supersedes the cap in P7 and "3 listens per link" in P21 as defaults. | Owner request: the cap felt punishing as a default; relistening after an attempt helps players improve their copy. |
| P21 | **3 to 8 players, default 4, named** (prefilled Player 1..N; list order = chain order). Two players is blocked with a pointer to Classic. No teams, no rounds. 3 listens per link (as P7). Player 1 keeps the idea button. | A chain of 2 has nothing to compare; reuse of Setup. |
| P22 | **One chain per game.** Play again keeps the players and rotates the starter by one. | Fairness nicety, not a mechanic change. Open question for the owner. |
| P23 | **Share = one WAV of the whole chain:** original forwards, reversed original, then each link raw. No per-link sharing. | Mirrors P11. Open question for the owner (whole chain vs first and last). |
| P24 | **Secrecy is copy only:** pass screens tell the room to cover their ears, listen screens say to hold the phone to your ear. | The web cannot force earpiece routing. |
| P25 | **Pass screens show a text counter ("Link 3 of 4"), not progress dots.** | Eight dots plus counter plus quit do not fit 360 px. |

### Tech

| # | Decision | Why |
|---|---|---|
| T10 | `GameSettings.format?: 'classic' \| 'chain'`, absent = classic. `Mode` stays `'solo' \| 'teams'` and is Classic-only. | A third `Mode` value would fall into the teams branches, which have no exhaustive checks. |
| T11 | A chain of N players is N-1 `Turn`s ("hops") on the existing `record` / `passToImitator` / `imitate` phases, plus **one new phase `chainReveal`**. The only new rule is the pure selector `getListenSource`. The clip store is unchanged. | Smallest change; Classic reducer paths are untouched. |
| T12 | Per-format persistence: the existing `lastSettings` key stays Classic-only; Chain gets `lastChainSettings` and `lastFormat` keys. No service-worker version bump. | Classic can never load Chain data. |
| T13 | Regression gate: every existing test assertion passes unedited. The only permitted edit to existing test files is adding `chainReveal` to the two `Record<Phase, …>` fixture maps in `reducer.test.ts` (additive lines only). Classic share WAV stays byte-identical. | Adding a phase forces that type-level edit; a frozen `Phase` plus a second union would be worse. |
