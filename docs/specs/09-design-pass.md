# Spec 09: Design refinement pass

Owner feedback after playing on an iPhone: likes the art direction (dark, playful, chunky rounded type), but (1) "things aren't fitting on the phone screen: too much scrolling and weird splits between content", (2) wants "more intelligent use of primary and secondary colours", (3) "that green is way too BLAM".

This is a refinement, not a rebrand. No changes to game rules, flow, reducer, audio engine, or copy meaning (tightening copy so it fits is fine). No new dependencies.

## 1. Diagnosis (measured on the production build)

**Colour.** The lime accent was doing six jobs at once: primary button, big card fill (`Card tone="accent"` on Record's idea card and Reveal's original card, the winner banner), selected state (mode toggle, step pills), "playing" audio state (`play` = same hex), display text (home tagline), and one of the avatar colours. The Pass cover was filled wall to wall with the *target player's avatar colour*, and for "Player 2" that hash lands on lime: a full-screen lime card sitting directly on a lime primary button. Result: nothing has hierarchy and the action never stands out. The lime itself (`#c8ff3d`, 16:1 on the background) is also too luminous for anything bigger than a button.

**Layout.** Checked at 390x660 (iPhone Safari with toolbars). Body overflow in px: Setup 231 (fine, it is a list), Record idle 101, Record with idea card 276 (the card is entirely below the fold), Record review 245, Imitate idle 126 (the Listen button is cut in half), Imitate review 95, Reveal judge 23, Turn result 23+ (standings cut), Pass 14. Root cause on Record/Imitate: the whole record stage (pill + 64px meter + 192px button + hint, about 370px) lives in the sticky footer, leaving about 170px for everything else. Elsewhere: display type and gaps are sized for 844px and never compress.

## 2. Colour system

Already landed in `src/app/globals.css` (commit "tokens"). Values and contrast (WCAG ratio):

| Token | Value | Role | Contrast |
|---|---|---|---|
| `bg` | `#140c2b` | page | |
| `surface` / `surface-2` | `#221641` / `#2f2057` | cards / raised, inputs | |
| `line` | `#46357d` | borders, dividers (decorative only) | |
| `ink` | `#fff8ec` | primary text | 17+ on bg |
| `muted` | `#b9abdb` | secondary text | 8.9 bg, 7.9 surface, 6.8 surface-2, 5.2 stage |
| `accent` | `#b4ea4a` (was `#c8ff3d`) | **the thing to tap next** | 13.3 on bg; `accent-ink` on it 13.3 |
| `secondary` | `#b9a5ff` (new, lilac) | selection, active step, playing, informational highlight | 8.9 bg, 7.9 surface, 6.8 surface-2, 5.2 stage; `secondary-ink` on it 8.9 |
| `stage` | `#3d2794` (new) + `stage-line` `#5b43c4` | spotlight surface for big moments | ink 10.4, muted 5.2, secondary 5.2, accent 7+ |
| `rec` | `#ff4d5e` | recording only | 5.8 on bg |
| `play` | `#b9a5ff` (= secondary, was = accent) | audio is playing | as secondary |
| `success` / `warn` / `danger` | unchanged | correct / close / miss | 10.5 / 10.3 / 6.8 on bg |
| `avatar-7` | `#f4e04d` (was the lime) | identity only | |

### Usage rules (these are the brief; review is against them)

1. **Accent is rationed.** Accent *fill* = the primary button of the screen, and nothing else. At most one accent-filled element is visible per screen state (sheets count as their own screen). No accent cards, banners, pills, toggles or avatars.
2. **Accent as text/stroke** is allowed only for a tiny highlight: the wordmark, a score delta ("+2"), the winner's crown, focus rings. Max one such group per screen; never a block of text.
3. **Secondary (lilac)** carries everything that is "highlighted but not the action": selected mode, active step pill, playing state (buttons, waveform progress, listen pips), kicker accents, key words in a headline, featured borders.
4. **Stage** is the surface for big moments instead of colour floods: Pass cover, Reveal's "original" card, the winner banner, the featured highlight. `Card tone="stage"`. Text on stage: `ink`, `muted` or `secondary` only.
5. **Semantic colours mean what they mean** and nothing else. Solid fills only on small things (pills, the record button while recording, the three verdict buttons). A large area that needs a verdict colour uses a tint: `bg-success/15` + `border-success` + coloured title/glyph, with ink text.
6. **Team and avatar colours are identity only:** avatar discs, team pills, team borders. Never a background for a whole card or screen.
7. **Secondary buttons** stay `surface-2` + `line`. A screen has one primary; everything else is secondary/ghost. The primary is always the lowest element in the thumb zone.
8. No raw hex in screens (unchanged). Contrast: text 4.5:1, large display type 3:1.

## 3. Layout rules for short viewports

Targets: **every game screen fits with zero scroll at 390x660, and at 360x600** (allowed to be tighter there, still no clipped or half-visible controls). Only Setup, Recap and the Mic-denied help may scroll; when they do, the primary action is sticky and content scrolls cleanly under it. Still looks generous at 390x844 (do not just shrink everything: use the variants).

Tools (landed):
- Variants `short:` (`max-height: 700px`) and `tiny:` (`max-height: 620px`).
- Display type is fluid on viewport height: `text-title` 28 to 40px, `text-hero` 36 to 60px, `text-mega` 56 to 96px, `text-lead` 20 to 22px. `text-body` stays 18px. New `text-note` (16px) is for captions and hints only.
- `Screen fit`: body children may shrink; give the one flexible region `min-h-0 flex-1`. Header is 48px on short. Footer gaps tighten on short.
- `Button size="xl"` is 64px on short (72 otherwise); new `size="md"` (48px) for in-card/tertiary actions only. `Card` padding 16px on short. `Card tone="stage"`, `Pill tone="secondary"`.

What compresses first, in order: (1) decorative emoji/illustration size, (2) vertical gaps (`gap-5` to `short:gap-3`), (3) supporting copy (shorten, or `tiny:hidden` if purely flavour), (4) display type (already fluid), (5) the record button (192 to `short:` 160 to `tiny:` 144), level meter (64 to 32). Never: tap targets (primary 56px+, everything else 44px+), body text below 18px, labels that carry state.

Other rules:
- No button label may wrap to two lines or truncate at 360px wide with default names ("Player 2") and with a 12-character name. Shorten copy or scale the label.
- No half-visible element at the fold on a fit screen. If it does not fit, it is restructured, not scrolled.
- One vertical rhythm per screen: header, then content block(s), then thumb zone. No content inside the footer except controls and their one-line hint.
- Reduced motion, focus rings, aria labels and "every audio state visible without sound" (colour + icon + label) must survive.

Vertical budget at 390x660: 12 top pad + 48 header + 16 bottom pad leaves about 580px for body + footer (about 520px at 360x600).

## 4. Work packages

Two designers, non-overlapping files. Verify with `npx tsc --noEmit`, `npx eslint <your paths>`, `npx vitest run`. Do **not** run `next build`, `next dev` or `next start`, and do not drive a browser: the art director reviews visually and sends notes. Commit small, specific paths only, trailer `Co-Authored-By: Claude Opus <noreply@anthropic.com>`.

### Package A: foundation + onboarding

Files: `src/app/globals.css`, `src/components/ui/*`, `src/components/GameApp.tsx`, `next.config.ts`, `src/components/onboarding/*`, `src/components/pwa/InstallHint.tsx`, `src/screens/{Home,Setup,MicPrimer}Screen.tsx`.

The primitive API below is already seeded and Package B builds on it: do not rename or remove `Screen fit`, `Button size="md"`, `Card tone="stage"`, `Pill tone="secondary"`, the `short:`/`tiny:` variants or any token. Polish inside them is yours.

- **Dev chrome.** `DebugStrip` (GameApp.tsx): collapse to a small tab on the right edge, vertically centred (about 20x56px, low opacity), expanding to a panel on tap; it must never overlap header, content or thumb zone when collapsed. Still dev-only. Turn off the Next dev indicator (`devIndicators: false` in `next.config.ts`; check `node_modules/next/dist/docs/` for the exact Next 16 option).
- **Primitives.** `Button`: labels never wrap (`whitespace-nowrap`), consistent icon sizing; primary keeps the chunky pop shadow. `Sheet`: title uses `text-title`, close button 44px, tighter padding on short. `Stepper`, `TextField`, `Avatar`: check against the rules (focus border may use `secondary` instead of accent for inputs; accent focus ring stays global). `Pill`: nothing may use `tone="accent"` for a state any more.
- **Home.** Fits at both sizes *with the InstallHint visible* (the owner is on iOS Safari, where it shows). Tagline: "Copy it." in `secondary`, not accent; the wordmark keeps the accent (it is the brand's one highlight) so it and Quick play are the only lime on screen. "Set up game" and "How it works" on one line each. `InstallHint` becomes a compact single-row banner (icon, one line of text, small action, dismiss), about 64px.
- **How it works sheet.** Fits at 390x660 without scrolling inside the sheet (tighter steps, 44 to 48px icons, shorter body copy if needed). Step 4's icon is not accent-filled (use `secondary`); "Got it!" is the only accent.
- **Setup** (may scroll). Mode toggle: selected = `stage` fill + `secondary` border + ink text, not accent; make it a compact single row per option (emoji inline, about 56 to 64px tall). Footer: summary on one line (no orphaned "min"; shorten to e.g. "4 turns · about 4 min"), then the primary. Rows and gaps tightened so the first viewport at 390x660 shows mode, both default players and "Add player" above a clean sticky footer. Teams mode: same rules, team colour only as border/pill.
- **Mic primer.** Idle state fits at both sizes: mic disc 128 to `short:` 88, the three perks become one card with three compact rows (not three cards), copy tightened. Denied / unsupported / error states may scroll but keep "Try again" sticky; numbered-step bullets use `secondary`, not accent.

### Package B: turn screens + recap

Files: `src/components/turn/*`, `src/components/audio/*.tsx`, `src/components/recap/*`, `src/screens/{Pass,Record,Imitate,Reveal,TurnResult,Recap}Screen.tsx`.

All six turn-screen states use `<Screen fit>`.

- **TurnHeader.** 48px row on short; quit button 44px hit area; turn pill neutral. Nothing else changes.
- **Pass** (both variants). No colour flood. `stage` card filling the body (`min-h-0 flex-1`): role chip (neutral dark pill), the avatar (the only place the player's colour appears, ring in `stage-line`), "Pass the phone to **Name**" in ink at hero size with the name underlined in `secondary`, one supporting line in `muted`. The lime button below is the only accent. Label must not wrap: "I'm Player 2, let's go" at 360px (scale the label or shorten to "I'm Player 2 →" style when the name is long).
- **Record / Imitate: restructure.** The record stage moves out of the footer into the body as the flexible centre; the footer holds only real buttons. Layout top to bottom: compact title block (kicker + title, 2 lines max), context block (Record: idea button or idea card; Imitate: listen card), record stage (status pill, 32px meter, hold button 160/144, one-line hint) taking the remaining space and centred in it.
  - Record idea card: `raised` (not accent), "Say this" label row with two 44px icon buttons (another / clear, with aria-labels) on the right, phrase at `text-lead`/bold up to 3 lines. When the card is showing, the "Up to 5 seconds…" line gives way.
  - Review state (after a good take): the stage is replaced by the TakeCard (title, waveform in `secondary`, duration), idea card collapses to the phrase only; footer = Play back + Retake row, then the primary. Fits at both sizes.
  - Imitate listen card: Listen **is** the primary action while the mic is locked (accent). Once a listen is used and the mic is unlocked, Listen drops to a secondary button so the record button is the focus, and after a take the confirm button is the only accent. Pips in `secondary`.
  - Status pill "Processing" uses `secondary`, not accent. Recording stays red with dot + label + ring.
- **PlayButton.** Playing state = `play` (lilac) fill + stop icon + label + progress bar; idle unchanged. It now differs visibly from a primary button.
- **Reveal.** Step pills: active = `secondary`. Step 1 and 2 fit with breathing room (the 🤔 shrinks on short). Step 2: "Say it out loud!" in `secondary`. Step 3 (judge): original card = `stage`, phrase at `text-title` max 2 lines (drop to lead for long phrases), ring in `secondary` while playing; question as a compact h2 (`text-lead`/bold, one or two lines); replay grid 2x2 at 48 to 56px with labels that fit on one line ("Original", "Backwards", "Copy", "Flipped"); verdict buttons stay solid success/warn/danger (rule 5, they are the actions) at about 88px. Everything visible at 360x600.
- **Turn result.** Verdict splash is a tinted card (rule 5), compact: emoji about 56px, title at hero in the verdict colour, awards line(s) with "+2" in the verdict colour. Standings must fit for 8 players: single column for up to 4 rows, two-column compact grid (rank, small avatar, truncated name, points; 48px rows) for 5 to 8. Awarded row marked with a `secondary` ring and delta. Confetti stays. Primary label fits on one line ("Next: Player 2" style if needed).
- **Recap** (may scroll). Winner banner = `stage` card, crown in accent (the screen's one accent highlight besides the button), compact enough that banner + first scoreboard rows show in the first viewport at 390x660. Scoreboard winner row: `secondary` border. Highlight cards: featured = `stage` with `secondary` chip, clip chips playing = `play`. Sticky footer holds only "Play again" (primary); "Change players" and "Home" move to the end of the scrolling content as a two-button row.

## 5. Review checklist (art director)

Each screen at 390x660 and 360x600: zero body overflow (except Setup/Recap/Mic-denied), one accent fill, no wrapped button labels, primary in the thumb zone, nothing half-cut at the fold, and it still looks composed at 390x844.

## Notes

**Outcome (art director review, two rounds, production build in a browser).**

Landed as specified, with these deviations and additions:
- Record/Imitate titles dropped the player name (the header already shows it); idle Record/Imitate have no footer at all (the hold button is the action). The idle hold button carries a red mic badge + red rim so it reads as pressable without using accent; locked is visibly dimmer.
- Setup mode labels shortened to "Solo" / "Teams"; summary reads "4 turns · about 4 min"; Rounds is one compact row.
- Mic primer idle disc is `stage` with a lilac pulse (red is reserved for recording).
- Recap: clip chips use Original / Backwards / Copy / Flipped; Play all + Share share one row; only "Play again" is sticky.
- Screen body clips horizontal overflow (with an 8px bleed for focus rings/shadows); a 4px sideways scroll in Setup was fixed at source.
- Dev chrome: debug strip is a 20x56 tab on the right edge; `devIndicators: false` in next.config.ts (needs a dev-server restart to take effect).
- `Card tone="accent"` and `Pill tone="accent"` are deprecated but still compile; nothing uses them.

**Verified visually (zero vertical and horizontal body overflow, no wrapped/clipped button labels) at 390x660 and 360x600:** Home (with and without install banner at 360x600), How-it-works sheet, Setup default solo (fits at 390x660; scrolls with more players or teams, by design), Mic primer idle, Pass (both variants, 12-character name), Record idle / idea card / recording / review, Imitate locked / unlocked / review, Reveal steps 1 to 3 (with and without prompt text), Turn result correct / close / miss with 2, 4 and 8 players, Recap (scrolls by design). Spot-checked at 390x844: Home, Record idle, Pass.

**Not verified:** a real iPhone (emulated viewports in Chromium only, so safe-area insets and Safari font metrics are untested); teams mode beyond Setup; the iOS variant of the install banner (only the Chromium "Install" variant was triggered); mic denied was seen, unsupported/no-device/error states were not; the dev debug tab and dev indicator (review used the production build); reduced-motion rendering.

**Known leftovers:** white-on-`rec` text is 3.2:1 (pre-existing; fine for the large countdown, marginal for the "Recording" pill label). Accent only appears as: primary button, wordmark, winner crown, focus ring.
