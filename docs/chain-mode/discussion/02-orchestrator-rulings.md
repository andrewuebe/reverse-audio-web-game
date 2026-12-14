# Orchestrator rulings after round 1

Read all three round 1 papers in this folder first. These rulings are binding for round 2 unless you can show one breaks the owner's brief; argue in your round 2 output if you disagree, but draft to them.

| # | Topic | Ruling | Reason |
|---|---|---|---|
| R1 | Naming | The two game formats are **Classic** and **Chain** in the UI. In code: `format: 'classic' \| 'chain'` on `GameSettings` (engineer's option). `Mode` stays `'solo' \| 'teams'` and applies to Classic only. | Avoids overloading `Mode`; missing `format` reads as classic. |
| R2 | Headline comparison | The reveal opens with **the reversed original (the target every link was chasing) against the last link's raw take**. This is the owner's wording ("how close any one person was to sounding like the actually original phrase reversed"). | Owner said. |
| R3 | The phrase itself | After the headline pair, the room can hear **the original forwards** (what player 1 actually said), and the phrase text is shown if player 1 used an idea. | The chain has no payoff if nobody learns the phrase. Orchestrator addition, flagged to owner. |
| R4 | "Flip it back" | Each link's take flipped back to forwards is **not in v1**. List it under Later and as an owner question. | Not in the brief; keeps the reveal simple. The buffers exist, so it is cheap to add later. |
| R5 | Judging and scoring | **None.** No verdict buttons, no badges, no points, no "closest" callout in Chain. | The designer's per-link verdicts are a new gameplay element; the owner's brief describes listening and comparing only. |
| R6 | Reveal shape | **One screen.** Top: the headline pair (auto-plays target, then last link, once). Below: one row per link in chain order, each with a play button, plus a persistent way to replay the target and a "Play the whole chain" control. The list may scroll for long chains (like Recap); the headline and primary controls must be visible without scrolling at 390×660. | Owner asked for "a very simple UX". Stepping one link per screen is more taps for 8 players. |
| R7 | Own-take playback | A link player may play back their own take **forwards only** (existing "Play back"), with unlimited retakes. Nobody hears any take reversed before the reveal. No "Flip it" step anywhere in Chain. | Owner said (no reversed), plus existing P9 behaviour. |
| R8 | Listens | 3 listens per link, same as Classic (P7). | Consistency. |
| R9 | Chain size | 3 to 8 players, default 4. Two players is blocked with a pointer to Classic. | A chain of 2 has one link; nothing to compare. |
| R10 | Setup | Reuse the Setup screen with names (prefilled Player 1..N); list order is chain order. No rounds, no solo/teams in Chain. | Reuse; names make the reveal rows readable. |
| R11 | Game length | One chain per game. After the reveal: Play again (same players, **starter rotates by one**), Change players, Home, Share. | Rotation is a fairness nicety, not a mechanic change; flagged to owner. |
| R12 | Home | Format choice on Home, remembered from last game. Classic keeps Quick play exactly as is (≤3 taps to first recording, P8). Chain's primary action goes to Setup; no Quick play for Chain in v1. "How it works" shows the selected format's instructions. | Owner said instructions are no longer global. |
| R13 | Phrase ideas | Player 1 keeps "Give me an idea". | Free reuse. |
| R14 | Share | One WAV: original forwards, reversed original, then each link in order. No per-link sharing. | Mirrors P11. |
| R15 | Secrecy | On-screen guidance only (pass screen says who should cover their ears; listener is told to hold the phone to their ear). No audio-routing tricks, no enforced earpiece. | Cannot be enforced on the web; keep honest. |
| R16 | Reuse over rewrite | Reuse `passToRecorder` / `record` / `passToImitator` / `imitate` phases with a chain turn plan; one new phase for the chain reveal; Classic reducer paths and existing tests must pass unedited. | Engineer's recommendation, accepted. |
