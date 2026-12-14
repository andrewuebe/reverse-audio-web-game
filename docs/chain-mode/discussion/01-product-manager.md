# 01: Product manager position (round 1)

## Problem, audience, success

**Problem.** Classic Backtalk is a 1-on-1 loop: one recorder, one imitator, a guess. In a bigger group most people are watching at any moment. The owner wants a mode where the whole room builds one thing together: a chain of reversed impressions with a big payoff at the end. Home also has to change, because "How it works" now differs by mode.

**For whom.** The same pass-the-phone groups, especially 4 to 8 people, where waiting your turn in Classic drags.

**Success** (all measurable with the existing `track()` stub, P13):
- **Completion:** at least 70% of chain games started reach the reveal (same bar as the PRD). Events: `game_started{mode:'chain', players}` → `game_completed{mode:'chain'}`.
- **Payoff engagement:** at least 50% of reveals play at least one link after the headline comparison. New event: `reveal_link_played{index}`.
- **Share:** at least 15% of chain games end with `clip_shared{mode:'chain'}` (PRD bar).
- **Stickiness:** share of `game_started{replay:true}` after a chain game, plus `mode_selected{mode}` on Home to see whether chain draws play away from Classic or adds to it.
- **No regression:** Classic completion, mic-grant rate and taps to first recording stay flat.

## Scope

**Must-have (v1)**
1. Home lets you pick a mode, with instructions for each mode (owner: "instructions aren't necessarily global now").
2. Chain setup: choose how many players and their names before the game (owner).
3. Player 1 records an original with the existing record/review flow, including the idea button.
4. Links 2 to N: a "don't peek" pass screen, then listen and record. Player 2 hears player 1 reversed. Players 3 to N hear the previous player's raw take. Nobody hears their own take reversed (owner).
5. Reveal: first vs last first, then every link through a simple list (owner).
6. After the reveal: Play again, Change players, Home, Share.
7. Classic is unchanged, including the 3-tap Quick play path (constraint 2, P8).

**Explicitly later:** scoring or voting in chain, multiple chains per game, teams in chain, a chain variant of Quick play, per-link sharing, "closest link" auto-detection, video or animated share.

## User stories and acceptance criteria

**S1: Choose a mode on Home.** *As a host, I pick Classic or Chain and know how each one works.*
- Home shows two mode options, each with a one-line pitch and its own "How it works" sheet. No global sheet is left.
- Classic keeps Quick play (1 tap) and Set up game. Chain has one primary, "Start a chain", which opens chain setup.
- The last-used mode is preselected (P12). The screen fits 390×660 with no scrolling (spec 09).

**S2: Set chain size and names.** *As a host, I set who is in the chain, in order.*
- 3 to 8 players. The list order is the chain order, and the footer shows "Ana → Ben → Cleo…".
- There is no rounds stepper and no solo/teams toggle. Name rules match Classic setup (no blanks, no duplicates).
- Names are prefilled from the last chain game, falling back to the last Classic names.

**S3: Player 1 records.** *As player 1, I secretly record a phrase.*
- This is the same Record screen as Classic (≤5 s, review forwards, retake, Lock it in, idea button). No pass screen for the very first turn (P8).

**S4: Handoffs.** *As the current player, I pass without spoiling anything.*
- A pass screen before every link names the next player ("Ben, your turn. Don't let Ana's phone screen spoil it"). Tapping "I'm Ben" reveals the listen screen.
- Pass screens show no phrase, prompt text or waveform from earlier links.

**S5: A link's turn.** *As player k, I hear the clip and copy it.*
- The clip is: k=2 hears the original reversed; k≥3 hears link k−1 raw. It is labelled only as "what Ben heard… copy it".
- Listen cap and retake rules follow decisions D3 and D4. The mic is locked until the first listen (as in Classic).
- There is no reversed preview of your own take. "Lock it in" goes to the next pass screen, or to the reveal after player N.

**S6: Reveal.** *As the room, we hear how it started and how it ended.*
- Step 1 is the headline. "It started as…" auto-plays player 1's original (and shows its prompt text if one was used). Then "…and ended as" plays the last link flipped back (see D9). Both clips can be replayed.
- Step 2 is the chain: one row per link, in order, with name and avatar, and one tap plays that row. The first row is "Original, reversed" (what player 2 heard). "Play the whole chain" plays every row in sequence with the active row highlighted.
- There are no verdicts and no scores. Everything has a visual playing state.

**S7: After the reveal.**
- **Play again** keeps the same players and rotates the starter by one (D11). **Change players** opens chain setup prefilled. **Home** goes home.
- **Share** exports one WAV (D12) through the existing share/download path, with the privacy note shown.
- `game_completed` fires on reaching the reveal.

## Decision list

| # | Question | Options | Recommendation | Rationale | Tag |
|---|---|---|---|---|---|
| D1 | Scoring | none / judge last link / vote for best link | **None** | Brief describes no judging. The payoff is the comparison. | implied |
| D2 | Guessing | spoken guess before the reveal / none | **None** | A guess isn't in the brief, and adding one would change the mode. | implied |
| D3 | Listens per link | 3 (P7) / unlimited / 1 | **3, same as Classic** | Consistent rules, and it keeps the chain moving. | our addition |
| D4 | Retakes and own playback | unlimited retakes with no playback / forward playback / no retakes | **Unlimited retakes, no playback of your own take** | Owner bans the reversed self-check. Removing forward playback too keeps the link blind and the screen simpler. Flag for the owner. | owner said (reversed) / our addition (forward) |
| D5 | Chain size | 2–8 / 3–8 / 3–12 | **3–8** | With 2 players there's no chain (it's Classic minus the guess). 8 matches MAX_PLAYERS and the audio memory budget. | owner said ("you choose how many") / our addition (bounds) |
| D6 | Quick play for chain | yes (Player 1–4 defaults) / no | **No in v1** | Names matter for handoffs. The 3-tap goal is a Classic promise, kept intact. | our addition |
| D7 | Mode names | Classic / Chain; Flip & Guess / Telephone | **"Classic" and "Chain"** (pitch: "Telephone, backwards") | Short labels that fit the cards. Copy can be polished later. | our addition |
| D8 | Solo/teams vs mode | three-way choice / teams nested under Classic | **Mode on Home; solo/teams stays inside Classic setup only** | Leaves Classic setup alone. Engineering note: `Mode` is already `'solo' \| 'teams'`, so the new axis needs a different name. | implied |
| D9 | What "last" plays in the headline | last link flipped back to forwards / last link raw vs original reversed / both | **Original forwards vs last link flipped**, with "raw" available in the chain list | It mirrors Classic's payoff (does it sound like the phrase?). **Top open question:** the owner's wording ("sounding like the original phrase reversed") could mean raw vs reversed original. | owner said (first vs last first) / open |
| D10 | Rounds / chains per game | 1 / several | **1 chain per game** | Smallest answer. Play again covers "more". | implied |
| D11 | Play again starter | same player 1 / rotate by one | **Rotate** | Everyone eventually gets to invent the phrase. Order is otherwise unchanged. Flag. | our addition |
| D12 | Share format | whole chain WAV / headline only / per link | **One WAV: original → original reversed → each link raw → last link flipped**, with short gaps (~50 s max at 8 players) | Reuses P11. The drift is the joke. | our addition |
| D13 | Phrase ideas for player 1 | reuse "Give me an idea" / none | **Reuse as-is** | Already built and curated. Prompt text is shown at the reveal. | implied |
| D14 | Persistence | shared names / per-mode settings | **Last mode plus per-mode settings in localStorage** | P12 extended. Switching modes doesn't wipe Classic teams. | our addition |

## Risks and dependencies

- **Regression on Home.** Adding mode cards could push Quick play below the fold or add a tap. Mitigations: Classic stays the default selection, and a spec 09 fit check at 390×660 and 360×600.
- **Reveal fit at 8 links.** The chain list will need to scroll, the way Recap does (sticky primary). The headline step must still fit.
- **Contract changes.** Turn, clip store and phase machine all assume record → imitate → reveal → judge. Chain needs N clips per game and its own phases. The staff engineer should keep Classic's reducer paths untouched and covered by the existing 148 tests.
- **Ambiguity in D9.** If we get it wrong, the core payoff misses. We need the owner's call before build.
- **Pacing.** 8 links × (pass + up to 3 listens + record) is about 4 to 6 minutes, and long chains may stall. We measure `game_completed`/`game_started` by player count before tuning anything.
- **Dependencies:** the share builder accepting N parts, `track()` events added (`mode_selected`, `link_completed`, `reveal_link_played`), copy for two How it works sheets, and still no real-device iOS testing (QA report).

## Proposed PRD outline

1. Summary and the owner's vision (verbatim)
2. Goals, non-goals, success metrics (events listed)
3. Glossary (mode, chain, link, original, flipped)
4. Flow diagram: Home → setup → record → (pass → link) × N−1 → reveal → after
5. Screen-by-screen requirements: Home mode choice, chain setup, record, pass, link, reveal (headline and chain list), after-reveal
6. Rules table (D1–D14 resolved)
7. Classic non-regression checklist
8. Analytics events
9. Open questions for the owner
10. Out of scope / later
