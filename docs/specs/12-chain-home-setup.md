# Spec 12: Chain Home + Setup

Work package 12 of the Chain format. Requirements: PRD H1–H4, S1–S3. Copy and layout: [UX-SPEC](../chain-mode/UX-SPEC.md) Home, How it works, Chain setup. Plan: [plans/12-chain-home-setup.md](../plans/12-chain-home-setup.md).

## What was built

- **`FormatToggle`** (`src/components/onboarding/FormatToggle.tsx`): Classic 🔄 | Chain 🔗, a copy of the `ModeToggle` pattern (radiogroup "Game format", 56px rows, selected = `stage` fill + `secondary` border + filled dot).
- **Home** (`src/screens/HomeScreen.tsx`): toggle under the one-liner, above the InstallHint, value from `getSelectedFormat(state)`, `onChange` dispatches `SELECT_FORMAT` (the provider persists it and fires `format_selected`).
  - Classic: same tagline, one-liner, Quick play (accent), [Set up game | How it works], privacy line. Quick play is still tap 1 (P8).
  - Chain: "Say it. Flip it. **Pass it on.**" (last part in `secondary`, like "Copy it."), "Telephone, backwards. One phrase, copied down the line.", **Start a chain** (accent, 🔗) → `unlockAudio()` + `OPEN_SETUP`, full-width ghost "How it works", the same privacy line.
  - On `short:` the one-liner hides **only while the InstallHint is showing** (`short:group-has-[[role=note]]/home:hidden`; checked that Tailwind compiles it to `@media (max-height:700px) … :has([role=note])`).
- **How it works** (`HowItWorksSheet`, new `format?: GameFormat`, default `'classic'`): Classic steps and judging note unchanged; Chain steps Start / Copy / Pass it on / Reveal and the note card "3 to 8 players. Only the listener should hear each clip." Step 4 icon is `secondary`, "Got it!" the only accent.
- **Setup** (`src/screens/SetupScreen.tsx`): format = `getSelectedFormat(state)` at mount. Chain: header "New chain", heading "Who's in the chain?" + count, "Top to bottom is the order.", the existing player rows and Add player; no mode toggle, no rounds card. Footer: order (truncates with an ellipsis) + "· about N min" (never truncates), **Start the chain** (accent) → `START_GAME` with the draft (`format: 'chain'`, solo, no teams, 1 round). Under 3 players: Start disabled, footer note "Chains need 3+. Two of you? Try Classic." in `warn`, text only.
- **`setupDraft.ts`**: `initialChainDraft(lastChain, lastClassic)`, `chainOrder`, `chainMinutes`, `chainLength`, `summarizeChain`, `CHAIN_TOO_FEW_NOTE`. Tests in `setupDraft.test.ts` (new `describe` block; existing assertions untouched).

## Decisions taken here (smallest option; flag for review)

1. **Prefill order:** last chain's players → else last Classic names (teamIds dropped, topped up with "Player N" to 4) → else Player 1..4. Classic settings are copied, never mutated; `lastSettings` is only written by Classic `START_GAME` (engine, T12), so the Classic teams setup survives any amount of format switching.
2. **Removing below 3 is allowed down to 2** (Classic's solo floor), so the S2 "Try Classic" state is reachable; with the remove floor at 3 it never could be.
3. **Estimate = 1 min per hop** (`max(1, N-1)`): 4 players → "about 3 min", the PRD example. 8 → 7 min.
4. **Footer note uses the short UX copy**; the engine's `CHAIN_TOO_FEW_MESSAGE` is mapped to it wherever problems are shown on Setup.
5. **Sheet titles** follow the UX spec: "How Classic works" / "How Chain works" (was "How it works"). The Classic steps and note are verbatim; only the sheet title changed. The Home button label stays "How it works".
6. **Classic Home gains the toggle** (spec'd) and, on short viewports with the install banner visible, hides its one-liner (UX spec "Privacy line stays; on short: the one-liner hides"). Without the banner, Classic Home shows exactly today's content plus the toggle.

## QA: look at these visually (not verified in a browser; no dev server was used)

- **Home at 360x600 and 390x660 with the iOS install banner showing**, both formats: zero scroll, toggle fully visible, one accent fill (plus the wordmark). Without the banner the one-liner stays; check 360x600 has no overflow then too (estimated ~90px slack).
- Toggle switch Classic ↔ Chain: the footer swaps between a 2-button grid and a single ghost button of the same height, so the layout should not jump; confirm.
- **How Chain works at 360x600**: Chain step bodies are longer than Classic's (likely two lines each at 360px). If the sheet scrolls, shorten copy or drop the note card on `tiny:`.
- Chain Setup footer with 8 long names (12+ chars): names truncate with an ellipsis, "· about 7 min" stays whole, line stays one row.
- Chain Setup heading "Who's in the chain?" at `text-title` with the count at 360px wide (should stay on one line).
- Chain setup with 2 players: disabled Start, warn note, no link.

## Known gaps

- No component tests (Vitest runs in `node`, no DOM); screen behaviour is covered by the pure `setupDraft` tests and the engine's reducer tests for `SELECT_FORMAT` / `START_GAME`.
- Chain tap count to first recording not measured on device (expected 3 when Chain is remembered: Start a chain → Start the chain → hold).
