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
