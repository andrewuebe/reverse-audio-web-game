# Backtalk: Chain format PRD

> Status: approved by the orchestrator on 2026-12-14 as the build spec; four questions at the end are still open for the owner. Builds on [docs/PRD.md](../PRD.md) (Classic). Exact copy and layout: [UX-SPEC.md](UX-SPEC.md). Engine, file ownership and work packages: [../ARCHITECTURE.md](../ARCHITECTURE.md#chain-format). Decisions P14–P25 and T10–T13 in [../DECISIONS.md](../DECISIONS.md). The round 1 and 2 papers behind this are in [discussion/](discussion/).

**One-liner:** Telephone, backwards. Player 1 says a phrase, and everyone after copies the garbled sound they just heard. At the end the room hears how far the chain drifted from the target.

## Goals
- Give groups of 3 to 8 a format in which everyone plays toward one shared payoff.
- Make the reveal simple: the first-vs-last comparison first, then any link on one tap.
- Ship without changing how Classic plays or how fast it starts.

**Non-goals for v1:** scoring or judging, several chains per game, teams in Chain, Quick play for Chain, flipping takes back to forwards, remote play.

## Game loop (owner's example)
1. **Start:** Ana (player 1) secretly records "mamma mia" (up to 5 s; she can play it back, retake it or take an idea).
2. **Pass:** the phone goes to Ben behind a "don't peek" screen.
3. **Link 2:** Ben hears "mamma mia" **reversed** (up to 3 listens) and records his best copy, "iam amam". He may play back his own take forwards and retake it. He never hears anything reversed except the clip he was given.
4. **Links 3 to N:** Cleo hears Ben's **raw** take (not reversed again), copies it, and passes the phone on. This repeats until everyone has gone.
5. **Reveal:** the room hears the target (Ana's phrase reversed) against the last player's raw take. Then they can hear what Ana actually said and tap through every link.

## Requirements

### Home and format choice
- **H1** Home offers two formats, **Classic** and **Chain**, as a toggle. The selection is remembered from the last game; Classic is selected on first visit.
- **H2** With Classic selected, Home works exactly as it does today: Quick play, Set up game, How it works.
- **H3** With Chain selected, the primary reads "Start a chain" and opens Setup in Chain format.
- **H4** "How it works" shows the instructions for the selected format only. The Chain sheet has four short steps (Start, Copy, Pass it on, Reveal; copy in the UX spec). The Classic sheet keeps its current text.
- *QA:* toggle both ways, reload, and confirm the choice persists. Classic Quick play still starts a 2-player, 2-round game.

### Setup
- **S1** Chain setup reuses the Setup screen with named players, prefilled "Player 1" to "Player N" (or the last names used). List order is chain order.
- **S2** 3 to 8 players, default 4. With fewer than 3, Start is disabled with the message "Chains need 3+. Two of you? Try Classic."
- **S3** There is no solo/teams toggle and no rounds stepper. The footer shows the order and the length, for example "Ana → Ben → Cleo → Dev · about 3 min".
- *QA:* names follow the Classic rules (no blanks, no duplicates). Switching to Classic and back does not lose the Classic teams setup.

### Turns and handoffs
- **T1** Player 1 uses the existing Record screen, with chain copy ("Don't let anyone hear!"). There is no pass screen before the first turn.
- **T2** Before each later link, a pass screen names the next player and shows "Link k of N" and tells the room to cover their ears. The listen screen tells the listener to hold the phone to their ear. It shows no clip, phrase or waveform.
- **T3** On the link screen, link 2 hears the reversed original and links 3+ hear the previous raw take. The copy never mentions reversal: "Copy exactly what you hear."
- **T4** 3 listens per link, and the mic stays locked until the first listen. Retakes are unlimited and do not reset listens. Playback of your own take is forwards only. The confirm button reads "Pass it on →", or "Finish the chain 🎉" on the last link. There is no "Flip it" step.
- **T5** After the last link, the reveal opens on a "Gather round, volume up" cover; one tap starts the reveal audio.
- **T6** If the mic is lost mid-chain, the game resumes on the same link after the primer. Quit (✕) works as in Classic.
- *QA:* a full `?fakemic=1` walk at N=3 and N=8. Verify which clip each link hears, the listen pips, and that no reversed take of your own is ever reachable.

### Reveal
- **RV1** One screen. The headline pair auto-plays once: "The target" (original reversed), then "Where it ended up" (last link raw). Each card lights up while it plays.
- **RV2** Next comes "What did Ana actually say?", which plays the original forwards. If Ana used an idea, the phrase text is shown.
- **RV3** Below the headline is one row per link in chain order (number, avatar, name, play button); row 1 plays the target. "Play the whole chain" plays the target and then every link, highlighting the active row. A line of copy invites the room to argue about who got closest; there is no control behind it.
- **RV4** The headline, "What did … say?" and the primary action are visible without scrolling at 390×660. The link list may scroll, as Recap does.
- **RV5** No verdicts, points or badges. The app records and computes nothing about who was closest.

### After the reveal
- **A1** Play again keeps the same players and length and rotates the starter by one (Ben starts the next chain).
- **A2** Change players opens Chain setup, prefilled. Home returns to Home with Chain still selected.
- *QA:* after Play again, link 1 is the previous player 2. Audio from the previous game is cleared.

### Sharing
- **SH1** One Share button exports a single WAV containing the original forwards, the reversed original, then each link in order, with short gaps (up to about 50 s at 8 players). It uses the existing Web Share path with the download fallback. The file is named `backtalk-chain-{first}-{last}.wav`.
- **SH2** The privacy note ("Nothing leaves your phone unless you share") appears beside Share. There is no per-link sharing.

## What must not change in Classic
Quick play behaviour and tap count, the Setup flow, the Record/Imitate/Reveal/Turn result/Recap screens and copy, scoring (P3/P4), share output (byte-identical WAV), stored settings (old saved settings load as Classic), and every existing test assertion, which must pass unedited (the only permitted edit to existing test files is adding the new `chainReveal` phase to two fixture maps).

## UX requirements
- Every Chain screen fits 390×660 and 360×600 with no scrolling, except Setup and the reveal's link list (spec 09).
- Spec 09 colour rules apply: one accent fill per screen (the primary); selected toggle = stage fill + secondary border; playing = play colour; recording = red. Every audio state has a visual cue.
- Classic: 3 taps or fewer to first recording (P8), unchanged.
- Chain: 3 taps to first recording when Chain is remembered (Start a chain → Let's play → hold). It is 4 on first use (plus the toggle), and one more if the mic primer appears.

## Success metrics
| Metric | Target | Events |
|---|---|---|
| Chain games reach the reveal | ≥70% | `game_started{format:'chain', players}` → `game_completed{format:'chain', links}` (fired on entering the reveal) |
| Reveals with exploration beyond the headline | ≥50% | `chain_clip_played{position}` |
| Chain games shared | ≥15% | `clip_shared{format:'chain'}` |
| Replays after a chain | track trend | `game_started{replay:true, format}` |
| Format mix / Classic health | Classic completion and mic grant flat | `format_selected{format}`, existing Classic events |

Per-link drop-off comes from `chain_link_completed{link, listensUsed}`.

## Risks and mitigations
| Risk | Mitigation |
|---|---|
| Sound leaks in one room: later players overhear the target and the chain stops drifting | "Cover your ears" and "phone to your ear" copy on every pass and listen screen; recorders told to turn away. No audio-routing tricks (the web can't enforce them). |
| Long chains drag (about 5 min of waiting at 8) | Default 4, an "about N min" estimate in Setup, "Link k of N" on every pass screen, the 5 s cap kept. |
| Noisy rooms ruin a link | Existing level meter, silence/too-short rejection and unlimited retakes on every link. The forwards original still lands if the chain collapses. |
| Classic regression | Classic preselected on first visit, Classic paths unchanged, unedited test assertions as the gate, fit checks on Home. |
| iOS audio across many handoffs | Unlock on every pass tap (existing); real-device test before release. |

## Decisions
| Item | Decision | Source |
|---|---|---|
| Chain size chosen before play | 3–8, default 4 | owner said (choose count) / our addition (bounds) |
| Link 2 hears reversed; later links hear raw | As specified | owner said |
| No reversed self-playback | Forwards playback only | owner said / implied (forwards) |
| Headline = reversed original vs last raw | Shown first | owner said |
| Per-format instructions on Home | Toggle + per-format sheet | owner said |
| Original forwards at the reveal | Shown after the headline | our addition |
| Listens per link | 3 | implied (P7) |
| Scoring / judging | None | implied |
| One chain per game | Yes | implied |
| Names, not just a count | Prefilled names | our addition |
| Play again rotates starter | Yes | our addition |
| Share contents | One WAV, whole chain | our addition |
| Idea button for player 1 | Kept | implied |
| Quick play for Chain | Not in v1 | our addition |
| "Gather round" screen before reveal | Yes | our addition |

## Open questions for the owner
1. Is hearing the original forwards at the reveal right, or should the phrase stay a mystery?
2. Should "flip it back" (hearing each take reversed after the chain ends) come next?
3. Is rotating the starter on Play again welcome?
4. Is whole-chain sharing (up to about 50 s) the right default, or should we share first and last only?

## Later
- Flip-it-back for each link at the reveal.
- Quick play for Chain.
- Several chains per game, so everyone starts one.
- Teams in Chain.
- Per-link sharing and video share.
- A "closest to the target" callout or other light scoring, if owners want it.
