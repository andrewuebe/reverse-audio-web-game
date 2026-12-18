# Spec 16: BackWords art direction

Owner feedback: the web app's functionality is better than the old mobile app ("BackWords", Expo, a year ago), but the owner prefers the old app's visuals. Wants the old Lottie logo on Home and the old fonts reused.

This is a **reskin**, not a rebuild. No changes to game rules, flow, reducer, audio engine, storage keys, analytics, copy, component props or DOM semantics. Every state, feature and a11y behaviour listed in specs 05 to 15 survives. One new dependency (`lottie-web`, reason in section 7).

**Relationship to spec 09.** Section 2 (colour values) and the "dark party at night" direction (DECISIONS T9) are **superseded**. Section 3 (short-viewport layout rules, fit targets, compression order, tap targets, 18px body) and the primitive API (`Screen fit`, `Button size`, `Card tone`, `Pill tone`, `short:`/`tiny:`) are **kept unchanged**. Spec 09's usage rules are kept in adapted form (section 5.1).

Old-app source assets (verified present):

- `C:\Users\andre\Downloads\reverse-audio-app\reverse-audio-app\app\assets\animations\logo-animation.json` (2.7 MB Lottie)
- `C:\Users\andre\Downloads\reverse-audio-app\reverse-audio-app\app\assets\fonts\Estiana.otf`, `Estiana-BoldOblique.otf`
- `C:\Users\andre\Downloads\reverse-audio-app\reverse-audio-app\app\assets\ios-light.png` (icon: coral starburst), `splash-art.png` (same, transparent)

## 1. Art direction

**Warm paper, slate ink, juicy earthy slabs, and a few comic stickers.** A cream page (`#F9F5EE`) with slate-blue text, never black and never white cards. Actions are flat, rounded, saturated-but-earthy colour blocks with bold labels; everything secondary is a thick outline on paper. The brand's comic energy (ink-navy outline plus a hard offset navy extrusion, as on the starburst icon and the wordmark) appears on exactly the things that deserve it: the logo, the one primary action, the record button, and the "big moment" card. Everything else stays flat and calm.

Principles:

1. **Paper first.** No gradients, blurs, glows or translucent overlays except the sheet backdrop. No soft shadows anywhere.
2. **Colour means something.** Terracotta = do this next. Coral = recording. Lavender = sound is playing / selected. Sage, sun-yellow, coral = verdicts. Dusty blue = text and outlines.
3. **Outline or slab, nothing in between.** A control is either a filled slab (white or navy label) or a paper-filled outline (4px). No grey "surface" buttons.
4. **Stickers are rationed** (section 4). If everything pops, nothing does.
5. **White on deep fills, navy on light/mid fills.** Never white on a mid-tone (the old app did; it fails contrast).

## 2. Tokens (`src/app/globals.css` `@theme`)

Every existing token name stays. Values change; new tokens are marked **new**. Contrast is WCAG ratio, computed.

### Surfaces, text, lines

| Token | Value | Role | Contrast |
|---|---|---|---|
| `bg` | `#F9F5EE` | page (old `warmBg`) | |
| `surface` | `#F1EADC` | default card, hover fill, neutral pill (darker paper) | |
| `surface-2` | `#FFFDF8` | raised card, inputs (lighter paper; always with a border) | |
| `line` | `#6B85A3` (dusty-500) | borders of controls and raised cards | 3.51 bg, 3.18 surface, 3.75 surface-2 |
| `line-soft` **new** | `#D3DCE6` (dusty-200) | hairline dividers, meter/waveform/ring tracks, sheet grabber (decorative only) | |
| `ink` | `#2E3C4D` (dusty-800) | primary text | 10.34 bg, 9.38 surface, 11.05 surface-2, 9.55 stage |
| `muted` | `#4F6582` (dusty-600) | secondary text, **outlined-button border** | 5.50 bg, 4.99 surface, 5.87 surface-2, 5.08 stage |
| `navy` **new** | `#1F2833` (dusty-900) | sticker outline + extrusion, focus ring, text on light/mid fills | 4.9 to 12.7 on every `*-fill`, avatar and `stage` (see below) |
| `sun` **new** | `#FCB63B` | logo yellow: decorative highlights, confetti | navy on it 8.44 |

### Action and state

| Token | Value | Role | Contrast |
|---|---|---|---|
| `accent` | `#C7471B` (terracotta-600, 5% darker) | **primary action fill** | `accent-ink` on it 4.83; as a graphic on bg 4.45 |
| `accent-ink` | `#FFFFFF` | label on accent | |
| `accent-press` **new** | `#A83D18` (terracotta-700) | pressed primary | white 6.28 |
| `secondary` | `#7A5694` (lavender-600) | selected, active step, key words, featured borders | text: 5.39 bg, 4.89 surface, 4.98 stage; `secondary-ink` on it 5.86 |
| `secondary-ink` | `#FFFFFF` | | |
| `play` / `play-ink` | `#7A5694` / `#FFFFFF` | audio is playing (= secondary) | 5.86 |
| `rec` | `#CC3B25` (coral-600, darkened) | **recording only** (fill, ring, countdown) | `rec-ink` on it 4.98; text on bg 4.58 |
| `rec-ink` | `#FFFFFF` | | fixes spec 09's 3.2:1 leftover |
| `rec-soft` **new** | `#EB6F5C` (coral-500) | idle hold-to-record face | navy on it 4.94 |
| `stage` | `#FDEBC4` (sun, tinted) | spotlight surface for big moments | ink 9.55, muted 5.08, secondary 4.98, success 5.04, danger 5.03 |
| `stage-line` | `#1F2833` (= navy) | border on stage surfaces | |

### Verdicts and identity

`success` / `warn` / `danger` are now **text-and-border safe** (they are used 23 times as text/border/tint). Solid fills move to new `*-fill` tokens with navy labels.

| Token | Value | Role | Contrast |
|---|---|---|---|
| `success` | `#4A6D3C` (sage-700) | text, border, `/15` tints | 5.45 bg, 4.95 surface |
| `warn` | `#8F5B00` (ochre) | text, border, tints | 5.27 bg, 4.79 surface |
| `danger` | `#B33A28` (coral-700) | text, border, tints, outlined danger button | 5.44 bg, 4.94 surface |
| `success-fill` **new** | `#7AA866` (sage-500) | solid verdict fill | `on-color` 5.41 |
| `warn-fill` **new** | `#FCB63B` (sun) | solid verdict fill | `on-color` 8.44 |
| `danger-fill` **new** | `#EB6F5C` (coral-500) | solid verdict fill | `on-color` 4.94 |
| `on-color` | `#1F2833` | text on `*-fill`, team and avatar colours | |
| `team-a` / `team-b` | `#ED8A65` (terracotta-400) / `#859DB9` (dusty-400) | identity only | on-color 5.98 / 5.34 |
| `avatar-1..8` | `#F19181`, `#859DB9`, `#FCB63B`, `#97BB85`, `#AF93C7`, `#ED8A65`, `#7FB5B0`, `#C9B79C` | identity only; initial in `on-color` | 6.46, 5.34, 8.44, 6.93, 5.55, 5.98, 6.48, 7.62 |
| `clip-original` **new** | `#7AA866` | clip identity dot: the original, forwards (old "Play Forward" sage) | navy glyph 5.41 |
| `clip-backwards` **new** | `#9775B3` | the original, reversed (old lavender) | navy glyph 3.91 (graphic) |
| `clip-copy` **new** | `#EB6F5C` | the imitation as recorded (old coral) | 4.94 |
| `clip-flipped` **new** | `#E66B3F` | the imitation flipped back (old terracotta) | 4.64 |

**Mechanical rule for the `*-fill` split:** every solid `bg-success` / `bg-warn` / `bg-danger` (no `/opacity`; 7 occurrences) becomes `bg-success-fill` / `bg-warn-fill` / `bg-danger-fill` and keeps `text-on-color`. `text-*`, `border-*` and `bg-*/15` usages stay as they are.

### Radii, depth, motion, type

| Token | Value | Note |
|---|---|---|
| `--radius-button` | `1rem` | old slab radius (16px) |
| `--radius-card` | `1.5rem` | old Continue radius (24px) |
| `--radius-sheet` | `1.75rem` | |
| `--shadow-pop` | `0 4px 0 0 #1F2833` | sticker extrusion (4px so it survives `Screen`'s `short:py-1` clip) |
| `--shadow-pop-sm` | `0 2px 0 0 #1F2833` | pressed sticker |
| type scale, `short`/`tiny` variants, safe-area utilities, keyframes | **unchanged** | except `--text-hero--line-height: 1` (was 0.98; the oblique needs it) |

New utilities (in `globals.css`), so no screen hand-rolls a sticker:

```css
@utility sticker    { border: 3px solid var(--color-navy); box-shadow: var(--shadow-pop); }
@utility sticker-sm { border: 2px solid var(--color-navy); box-shadow: var(--shadow-pop-sm); }
```

Base layer: `color-scheme: light`; `:focus-visible { outline: 3px solid var(--color-navy); outline-offset: 3px; }` (navy on paper is above 13:1; on any fill the 3px paper gap keeps it visible). `pulse-ring` keeps using `currentColor`.

Metadata: `viewport.colorScheme: "light"`, `themeColor: "#F9F5EE"`, `appleWebApp.statusBarStyle: "default"` (black-translucent would put white status text on cream); `manifest.ts` `background_color` and `theme_color` `#F9F5EE`.

The header comment in `globals.css` is rewritten to describe these roles and point at this spec.

## 3. Typography

Fonts, all through `next/font` in `layout.tsx` (replacing Fredoka and Nunito):

| CSS variable | Font | Loading | Tailwind utility |
|---|---|---|---|
| `--font-roboto` | Roboto 400 / 500 / 700 | `next/font/google`, latin, `display: swap` | `font-sans` **and** `font-display` |
| `--font-estiana-bold` | AV Estiana Bold Oblique | `next/font/local`, `src/app/fonts/Estiana-BoldOblique.otf`, declared `weight: "400 900"`, `style: "normal"` | `font-brand` (**new**) |
| `--font-estiana` | AV Estiana Regular | `next/font/local`, `src/app/fonts/Estiana.otf`, declared `weight: "400 900"`, `style: "normal"` | `font-quote` (**new**) |

```css
@theme inline {
  --font-sans: var(--font-roboto), system-ui, sans-serif;
  --font-display: var(--font-roboto), system-ui, sans-serif;
  --font-brand: var(--font-estiana-bold), var(--font-roboto), system-ui, sans-serif;
  --font-quote: var(--font-estiana), var(--font-roboto), system-ui, sans-serif;
}
```

Why this mapping:

- The old app set all UI in Roboto. `font-display` appears about 75 times, mostly on controls and labels with `font-semibold`/`font-bold`; pointing it at Roboto makes every one of them correct with zero edits (600 resolves to 700).
- Estiana ships only Regular and Bold Oblique. Declaring each file as its own family with the full weight range means the browser **never synthesises** a faux bold or faux italic, whatever weight class sits next to it.
- Estiana is opt-in through two utilities, so if the licence question (section 12) goes the wrong way, repointing two variables at Roboto removes it.

Where Estiana appears (and nowhere else):

- `font-brand` (Bold Oblique), the "moment" voice: `BigTitle`'s heading at every size; `Sheet` title; Home tagline; Pass "Pass the phone to Name"; Reveal "Say it out loud!"; TurnResult verdict title; WinnerBanner title; ChainReveal "Chain complete!". Always with `tracking-normal` and `pr-[0.08em]` (oblique overhang must not clip in `overflow-hidden` parents).
- `font-quote` (Regular), the "what was actually said" voice: the revealed phrase in Reveal step 3, the quoted phrase in Chain `PhraseRow`, the idea phrase in Record's idea card.
- Everything else is Roboto: body, buttons, pills, toggles, inputs, kickers (Roboto 700 uppercase, unchanged), names, scores, the countdown and all `tabular-nums` (Estiana's digits are proportional).

Glyph coverage (checked against both files): Latin-1, digits, `→ · … “ ” ’ – —` are present. `▶` (U+25B6), `✕` (U+2715) and emoji are **missing** and fall through to Roboto / system; none of them appear in `font-brand` or `font-quote` text today, keep it that way.

Sizes: the type scale does not change. Estiana Bold Oblique measures about 0.50em per character, in line with Fredoka Bold, but its metrics differ (cap height 0.70, x-height 0.50) and Roboto Bold is slightly narrower than Fredoka/Nunito.

**Re-verifying truncation thresholds.** These are tuned to the old fonts at 360px: Pass `target.length > 12` / `> 9`; Reveal `b.length <= 9` and `a.length + b.length > 18`; TurnResult `> 8`; `HEAR_LABEL_FULL_MAX = 10`; `CHAIN_LINE_MAX = 26`. Each owner checks their screen at 360x600 with (a) default names "Player 1".."Player 8" and (b) 12-character names ("Bartholomew1", "WWWWWWWWWWWW" as worst case): no wrapped or clipped button label, titles within their line budget. If a threshold must move, change the constant, not the layout. `chain.test.ts` exercises `CHAIN_LINE_MAX` behaviour: do not change that one (T13); shrink the h1 instead.

## 4. Shape and depth

- **Slab** (filled action): `rounded-button`, solid fill, bold label, no border, no shadow. Pressed = one step darker + `translate-y-0.5`.
- **Outline** (everything secondary): `bg-bg`, `border-4`, `rounded-button`, bold label. Pressed = `bg-surface`.
- **Card**: flat paper block, `rounded-card`. `raised` gets a 2px `line` border. No shadow.
- **Sticker** (`sticker` / `sticker-sm`): navy outline + hard 4px navy extrusion straight down. Pressed stickers drop to `shadow-pop-sm` and `translate-y-[2px]`. Used **only** on:
  1. the Lottie logo (drawn that way already) and the app icon;
  2. `Button variant="primary"` (the one per screen state);
  3. `HoldToRecordButton`'s face;
  4. `Card tone="stage"`;
  5. the three verdict buttons in Reveal step 3 (they are that state's actions);
  6. `Avatar` (outline only: `border-2 border-navy`, no extrusion).
- Nothing else gets `shadow-pop*`. The 20 existing `shadow-pop`/`shadow-pop-sm` uses outside the list above are removed (selected toggles, secondary buttons, InstallHint's button, etc.).
- Dividers are `line-soft` 2px. Emoji stay as icons (no new icon set).

## 5. Components

Props, variants and names are unchanged everywhere. One additive prop: `PlayButton hue` (5.3).

### 5.1 Usage rules (spec 09's, adapted)

1. **One primary per screen state.** At most one terracotta sticker slab is visible (sheets count as their own screen). It is the lowest element in the thumb zone. No accent cards, pills, toggles or text.
2. **Lavender = selected or playing**, as fill (white label) or as text/border on paper.
3. **Stage** is the surface for big moments (Pass cover, Reveal original, winner banner, featured highlight, Chain gather and headline). Text on stage: `ink`, `muted`, `secondary` only.
4. **Verdict colours:** solid `*-fill` only on small things and the three verdict buttons; large areas use `bg-success/15 border-success` tints with coloured title.
5. **Team, avatar and clip colours are identity only.**
6. **Coral (`rec`, `rec-soft`) appears only on the record control and its status.**
7. No raw hex in screens. Text 4.5:1, large display type and control boundaries 3:1.

### 5.2 `components/ui`

| Component | Restyle |
|---|---|
| `Button` base | `rounded-button font-sans font-bold`; keep `whitespace-nowrap`, sizes, `disabled:opacity-40`, `active:translate-y-0.5`. |
| `Button primary` | Old "slab", stickered: `bg-accent text-accent-ink sticker active:bg-accent-press active:shadow-pop-sm`. |
| `Button secondary` | Old "Continue": `bg-bg text-ink border-4 border-muted active:bg-surface`. No shadow. |
| `Button ghost` | `bg-transparent text-ink hover:bg-surface active:bg-surface` (no outline; tertiary). |
| `Button danger` | Outlined: `bg-bg text-danger border-4 border-danger active:bg-danger/15`. |
| Playing override | The existing `border-play! bg-play! text-play-ink!` overrides keep working (lavender slab, white label). |
| `Card default` | `bg-surface text-ink`. |
| `Card raised` | `bg-surface-2 text-ink border-2 border-line`. |
| `Card stage` | `bg-stage text-ink sticker` (drop the `border-2 border-stage-line`). |
| `Card rec` / `play` | `bg-rec text-rec-ink` / `bg-play text-play-ink` (values change only). |
| `Card accent`, `Pill accent` | Stay deprecated and unused. |
| `Pill` | `font-sans font-bold`. neutral `bg-surface text-muted`; secondary / rec / play as tokens (white label); success / warn / danger → `bg-*-fill text-on-color`; teamA / teamB `bg-team-* text-on-color`. |
| `BigTitle` | Heading: `font-brand tracking-normal pr-[0.08em] text-ink` (drop `font-bold tracking-tight`). Kicker unchanged (Roboto 700 uppercase, `text-muted`). |
| `Sheet` | Panel `bg-bg` with `border-t-4 border-navy`, `rounded-t-sheet`; backdrop `backdrop:bg-navy/50` (replaces `bg-black/65`); grabber `bg-line-soft`; title `font-brand`; close button `bg-surface text-ink hover:bg-line-soft`. |
| `Stepper` | Buttons are 48px outlines (`bg-bg border-4 border-muted`, disabled `opacity-40`); value Roboto 700 `tabular-nums`. |
| `TextField` | `bg-surface-2 border-2 border-line`, focus `border-secondary`; error `border-danger`. |
| `Avatar` | `border-2 border-navy`, initial `text-on-color font-sans font-bold`. |
| `Screen` | `bg-bg text-ink`; structure untouched. |
| Focus ring | Global navy (section 2). Input focus border stays `secondary`. |

### 5.3 `components/audio`

| Component | Restyle |
|---|---|
| `HoldToRecordButton` | Face is a sticker disc. Idle: `bg-rec-soft text-navy sticker`, mic icon navy (drop the separate red badge + rim). Locked/disabled: `bg-surface text-muted`, `border-line`, no extrusion, `opacity-40` kept. Preparing/processing: `bg-surface text-ink sticker`, spinner navy. Recording: `bg-rec text-rec-ink`, extrusion collapsed (`shadow-pop-sm translate-y-[2px]`, it is being held), countdown Roboto 700 `tabular-nums`, pulse halo `text-rec`. Ring: track `stroke-line-soft`, progress `stroke-rec`. Sizes 192/160/144 unchanged. |
| `LevelMeter` | rec `bg-rec`, play `bg-play`, muted `bg-line-soft`. |
| `Waveform` | played `bg-play` / `bg-rec`, unplayed `bg-line-soft`. |
| `PlayButton` | Idle `primary` / `secondary` as Button. Playing: lavender slab, progress bar `bg-play-ink/35` (unchanged). **New optional prop** `hue?: 'original' \| 'backwards' \| 'copy' \| 'flipped'`: when set and idle, the leading icon sits in a `size-7 rounded-full bg-clip-{hue} text-navy` disc (literal class strings in a map); no effect while playing or when omitted. |
| `ListenPips` | Remaining `bg-secondary`, used `bg-line-soft` with `border-2 border-line`; label colours unchanged. |
| `icons` | No change (`currentColor`). |

### 5.4 Onboarding, turn, recap, chain, PWA, dev

| Component | Restyle |
|---|---|
| `FormatToggle`, `ModeToggle` | Unselected: `bg-bg border-4 border-line-soft text-ink`. Selected: `bg-secondary/15 border-4 border-secondary`, dot `bg-secondary`. No shadow. Radio semantics untouched. |
| `PlayerRow` | Input `bg-surface-2 border-2 border-line focus:border-secondary`, error `border-danger` + `text-danger` line; switch badge `bg-navy text-bg border-bg`; remove button `text-muted hover:bg-surface`. |
| `HowItWorksSheet` | Step icons: 44 to 48px discs `bg-surface`, step 4 `bg-secondary/15`; note card `raised`; "Got it!" is the primary. Keep the Chain `COMPACT` classes. |
| `DeniedHelp` (`MicHelp`) | `raised` card; numbered bullets `bg-secondary text-secondary-ink`; `<details>` summary `text-secondary`. |
| `InstallHint` | Single-row outline banner: `bg-surface-2 border-2 border-line rounded-button`; icon tile `bg-stage`; action = `secondary` Button `md`, no `shadow-pop-sm`. **Keep `role="note"`** (Home's layout depends on it). |
| `TurnHeader` | Pills neutral; quit button 44px `text-muted hover:bg-surface`; quit Sheet: "Keep playing" primary, "Quit game" danger (now outlined, so it no longer competes with the primary). |
| `RecordStage` | Status pill tones unchanged (`rec` recording with `ring-4 ring-rec/35`, `secondary` processing, neutral idle/locked); problem line `text-warn` with `role="alert"`; locked hint `text-muted`. |
| `TakeCard` / `TakeActions` | `raised` card, title Roboto 700, waveform lavender, duration `text-muted`; Play back + Retake are `secondary` outlines. |
| `Confetti` | Pieces use `bg-avatar-1..8` (literal strings, unchanged) which are now the earthy set; add nothing. |
| `WinnerBanner` | `Card stage` (sticker). Crown `text-accent` (4.11:1 on stage, graphic). Title `font-brand text-ink`; inline keyframes kept; confetti contained. |
| `Scoreboard` | Rows `bg-surface`, rank `text-muted`, points Roboto 700 `tabular-nums`; winner row `bg-secondary/15 border-2 border-secondary`. |
| `HighlightCard` | `raised`; featured = `stage` with a `secondary` "Clip of the game" pill; clip chips are 48px outlines (`border-2 border-line`) with a `size-6` `bg-clip-*` dot before the label, playing = lavender slab (existing `!` override); Play all = `secondary`; Share = `secondary`. |
| `ChainHeadline` | Container `Card stage`; tiles `bg-bg border-2 border-line rounded-button`, playing tile `bg-secondary/15 border-secondary` + the existing "playing" chip; disabled `opacity-40`. Tile play disc `bg-clip-original` (target) / `bg-clip-flipped` (ending), navy glyph. |
| `PhraseRow` | `raised`; question `text-muted`; phrase `font-quote text-ink`; its play button `secondary`, playing lavender. |
| `ChainLinkRow` | 56px row `bg-surface`; playing row `bg-secondary/15 border-2 border-secondary`; play disc `bg-bg border-2 border-line`, playing `bg-play text-play-ink`. |
| `ChainShare` | `secondary` outline button; feedback `text-success` / `text-danger`; privacy note `text-muted`. |
| `DebugStrip` (`GameApp`) | `bg-navy text-bg`, `font-mono`, same geometry and dev-only gate. |

## 6. Screens

Common to every screen: paper background, no decorative blobs, exactly one primary, fit rules of spec 09 section 3 at 390x660 and 360x600, all copy unchanged.

| Screen | What changes | Must still hold |
|---|---|---|
| **Home** | Lottie logo replaces `Wordmark`'s visuals (section 7). Remove the three blurred "party light" blobs. Tagline in `font-brand`, last phrase `text-secondary`; one-liner `text-muted`. Quick play / Start a chain = primary sticker; "Set up game" = secondary outline; "How it works" = ghost. | Fits with the InstallHint visible at both sizes; one-liner still hides via `short:group-has-[[role=note]]/home:hidden`; `unlockAudio()` in both tap handlers; exactly one `<h1>` ("Backtalk"); FormatToggle remembered; Quick play ≤ 3 taps to recording. |
| **How it works sheet** | Section 5.4. | Fits 390x660 without inner scroll, both formats; "Got it!" only accent; dialog focus trap + Escape. |
| **Setup** | Top bar ghost Back; toggles per 5.4; player rows per 5.4; team cards `raised` with `border-l-8 border-team-a/b`; Rounds card `raised`; problems list `border-2 border-warn` with `text-warn`; Start = primary. | May scroll, sticky footer; first viewport at 390x660 shows mode, both default players, Add player; all `setupDraft.test.ts` strings; Enter-to-next-field, select-on-focus, scroll-into-view; "Needs a name" only after blur. |
| **Mic primer** | Idle disc: `bg-stage sticker` with the lavender pulse (`text-secondary`); perks card `raised`. Failed states: disc `bg-warn/15 border-warn`, body `role="alert"`, primary "Try again". | `checking` renders nothing; asking state disabled; all five failure states; Copy link button; "Try again" sticky; auto-skip when granted. |
| **Pass** | `Card stage` sticker fills the body; role chip neutral pill; Avatar lg with navy outline (drop the `stage-line` ring); headline `font-brand`, name underlined `decoration-secondary`; body `text-muted`; primary below. | Both variants + Chain "Link k of N"; label shortening at >12 chars and title step-down at >9 (re-verify); no audio; TurnHeader has no counter in Chain. |
| **Record** | BigTitle in `font-brand`; idea button = secondary outline; idea card `raised`, phrase `font-quote`; record stage per 5.3; review: TakeCard + Play back/Retake outlines + "Lock it in 🔒" primary. | Idle has no footer; idle / preparing / recording / processing / problem / review states; 48px idea icon buttons with aria-labels; record sizes 192/160/144; any record press stops playback. |
| **Imitate** | Listen card `raised`; Listen is the primary sticker while the mic is locked, secondary outline once unlocked; pips lavender; ring-play lavender; confirm is the primary after a take. | 3-listen cap; locked until first listen; "Go with your gut 💪"; Chain ear line; no-clip copy; the three confirm labels; one accent per state. |
| **Reveal** | StepDots: active `secondary` pill. Step 2 "Say it out loud!" `font-brand text-secondary`. Step 3: original card `stage` sticker, phrase `font-quote` (same size steps), playing ring `ring-secondary`; replay grid = four `PlayButton`s with `hue` original / backwards / copy / flipped; verdict buttons `bg-*-fill text-on-color sticker`, pressed `shadow-pop-sm`. | Autoplay on step 1; starts at step 2 with no clip; `aria-current="step"`; grid labels on one line; verdict buttons about 88px with glyph + label; everything visible at 360x600. |
| **Turn result** | Splash stays a tint (`bg-*/15 border-2 border-*`), title `font-brand` in `text-success` / `text-warn` / `text-danger`; awards "+N" in the same colour; standings rows `bg-surface`, awarded row `ring-2 ring-secondary`. | 1-column ≤ 4 rows, 2-column 5 to 8; `aria-live`; confetti on correct, hidden under reduced motion; primary label variants on one line (threshold `> 8` re-verified). |
| **Recap** | WinnerBanner, Scoreboard, HighlightCard per 5.4; Change players + Home = secondary outlines; Play again = sticky primary. | Scrolls; banner + first scoreboard rows in the first viewport at 390x660; `recap.test.ts` strings; share built synchronously in the tap; Sharing… state; privacy note on first card; empty-reel copy. |
| **Chain reveal** | Gather: `Card stage` sticker, "Chain complete!" `font-brand`, primary "Play the reveal". Reveal: chain line h1 Roboto 700 `text-muted` (unchanged size); ChainHeadline, PhraseRow, rows, share per 5.4; "Play the whole chain" secondary, playing lavender; "Who got closest?" `text-secondary`. | Link list is the only scrolling region; auto-scroll (`auto` under reduced motion); 700ms guard on Play again; "Hear what X said ▶" with the non-breaking space and the >10 rule; `chain.test.ts` strings; confetti 3.5s. |
| **Quit sheet** | Section 5.4. | Chain copy variant; focus returns on close. |

## 7. Logo (Lottie on Home)

**Asset.** `scripts/trim-lottie.mjs <in> <out>` (new, zero-dependency): for every layer, drop keyframes with `t > op` (181) keeping one closing keyframe at or just past `op`; leave everything else byte-identical. Run it on the old `logo-animation.json` and commit only the output as `src/assets/brand/logo-animation.json`. Expected: about 2.75 MB to about 390 KB raw (about 70 KB gzipped). Record the before/after sizes in the Notes.

**Loading.** The JSON is loaded with a dynamic `import()` so it ships as a hashed `/_next/static` chunk. Never place it under `public/` (`sw.js` serves `*.json` there cache-first forever).

**Dependency.** `lottie-web`, imported as `lottie-web/build/player/lottie_light` (SVG renderer only). Reason (ARCHITECTURE.md): the owner asked for the Lottie logo; the light build is the smallest player that renders it (no expressions or effects are used), needs no WASM or CDN fetch (so it works offline in the PWA, unlike dotLottie), and avoids `lottie-react`, which bundles the full player.

**Component contract.** `src/components/onboarding/Wordmark.tsx` keeps its name, export and `className` prop (HomeScreen's usage does not change):

- `'use client'`. Renders immediately (server and client): a wrapper `div` with `aspect-ratio: 1179 / 858`, `height: clamp(7.5rem, 24dvh, 14rem)`, `max-width: 100%`, centred; inside it `<h1 className="sr-only">Backtalk</h1>` and an empty `aria-hidden` mount node. The reserved box is the loading fallback: no layout shift, no text flash.
- In an effect: `Promise.all([import('lottie-web/build/player/lottie_light'), import('@/assets/brand/logo-animation.json')])`, then `loadAnimation({ container, renderer: 'svg', loop: true, autoplay: !reduced, animationData, rendererSettings: { preserveAspectRatio: 'xMidYMid meet' } })`. Destroy on unmount. `/` stays static (nothing here runs on the server).
- **Reduced motion:** read `matchMedia('(prefers-reduced-motion: reduce)')`; when set, `goToAndStop(POSTER_FRAME, true)` and never play; subscribe to changes. `POSTER_FRAME` is a named constant: start with 90 and pick the frame where all nine letters and every doodle are fully visible.
- **Failure:** if either import rejects, un-hide the h1 as a visible `font-brand text-hero text-ink` "Backtalk".
- Remove the mirrored echo, the `RewindGlyph` badge usage on Home and the raw-colour `drop-shadow` (delete `RewindGlyph` if nothing else imports it).

**Fit.** At 360x600 the box is 144px tall (198px wide); at 390x660, 158px; at 844, 203px. The Lottie has empty margin at the bottom: pull the tagline up with a negative margin of up to 8% of the box height if needed. Home's `Wordmark` padding classes may be reduced. Verify with the InstallHint showing.

**Tagline.** Unchanged copy ("Say it. Flip it. Copy it." / "Pass it on."), `font-brand text-title`, third phrase `text-secondary`. The old subtitle "The audio reversal game!" is not added.

**Visual checks (F must do these in a browser, production build):** (1) the nine letters draw without seams or filled counters (six layers use Merge Paths, which the SVG renderer ignores; if broken, strip the `mm` items in `trim-lottie.mjs` and re-check); (2) the `!!!!!!!!` text layer renders from its embedded glyph with the light build (if not, switch the import to `lottie-web/build/player/lottie_svg`); (3) the three spinner layers' stacked trim paths animate; (4) the loop point at frame 181 does not jump; (5) the logo sits on `bg` with no visible box.

**Naming mismatch.** The animation's wordmark reads "BackWords"; the product is "Backtalk" in copy, metadata, storage keys, share titles and tests. This pass renames **nothing**. Open question 1.

## 8. Brand assets

`scripts/generate-icons.mjs` keeps its zero-dependency rasteriser; only the mark changes. New constants `BG = '#F9F5EE'`, `CORAL = '#EB6F5C'`, `NAVY = '#1F2833'`. The mark is the old starburst, authored as `poly` shapes on the 512 canvas: a 14-point burst (alternating outer radius 196 and inner radius 132, centred, rotated so no point is exactly vertical), drawn three times: navy offset (+16, +16) for the extrusion, navy at 100% for the outline, coral at 91% for the face. Match proportions against `ios-light.png`. Regenerate `src/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png` (burst inside the 80% safe circle). Bump `VERSION` in `public/sw.js` to `v2` (icons under `public/` are cache-first). No OG image is added.

## 9. Tone and copy

No copy changes. The existing voice (short, warm, exclamatory, emoji as icons) already matches the old app's. Test-asserted strings (`chain.test.ts`, `recap.test.ts`, `setupDraft.test.ts`) and QA-script button labels stay byte-identical. If a label no longer fits after the font change, change size or threshold, not words.

## 10. Non-negotiables

- T13: every existing test passes **unedited**. `AVATAR_COLORS` literals and all token names stay.
- `/` stays statically rendered; `npm run build` reports it as static.
- Fit: zero scroll at 390x660 and 360x600 on every screen except Setup, Recap, Mic-primer failure states and the Chain link list. No wrapped, clipped or truncated button labels at 360px with default and 12-character names.
- Tap targets: primary ≥ 56px, everything else ≥ 44px. Body text ≥ 18px; `text-note` for captions only.
- A11y: all `aria-*`, roles, live regions, `sr-only` text, focus order, native `<dialog>`, Space/Enter hold-to-record untouched. Pinch-zoom allowed.
- Reduced motion: global CSS kill-switch stays; `motion-safe:` / `motion-reduce:` classes stay; the Lottie handles it in JS.
- Every audio state is visible without sound (colour + icon + label).
- No raw hex or arbitrary colour values outside `globals.css`, `layout.tsx`, `manifest.ts`, `generate-icons.mjs`, generated icons and the Lottie JSON.
- `unlockAudio()` call sites, share-in-gesture, storage keys, analytics events: untouched.
- No dependency other than `lottie-web`.

## 11. Work packages

Disjoint file ownership. **F lands first**; A, T, R1, R2 then run in parallel. Everyone verifies with `npm run typecheck`, `npx eslint <own paths>`, `npm test`. Only F (for the logo and icons) and the lead (final review) run a build or a browser; A/T/R do not start `next dev`/`next build` in the shared checkout. Commit specific paths only.

### F: foundation and brand

Files: `src/app/globals.css`, `src/app/layout.tsx`, `src/app/manifest.ts`, `src/app/fonts/*` (new), `src/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `public/icons/*`, `public/sw.js` (VERSION only), `scripts/generate-icons.mjs`, `scripts/trim-lottie.mjs` (new), `src/assets/brand/*` (new), `package.json` + lockfile, `src/components/ui/*`, `src/components/onboarding/Wordmark.tsx`, `src/components/audio/PlayButton.tsx`, `src/components/GameApp.tsx`.

Do: sections 2, 3 (font wiring), 4 (utilities), 5.2, `PlayButton` from 5.3, `DebugStrip`, 7, 8. Read `node_modules/next/dist/docs/app/api-reference/components/font.md` before touching fonts (AGENTS.md).

Accept: all tokens present with the exact values above; `font-brand` / `font-quote` / `sticker` / `sticker-sm` utilities generate; no Fredoka/Nunito left; Lottie passes the five visual checks and the reduced-motion and failure paths; icons regenerated; `/` static; tests green; trimmed JSON size recorded.

**What A, T, R1, R2 may assume once F has landed:** every token in section 2 as a Tailwind colour (`bg-`, `text-`, `border-`, `ring-`, `stroke-`, `fill-`); `font-brand`, `font-quote`; `sticker`, `sticker-sm`; restyled `Button` / `Card` / `Pill` / `BigTitle` / `Sheet` / `Stepper` / `Avatar` with unchanged props; `PlayButton hue`. They never edit F's files; if a primitive is wrong, report it.

Checklist for A, T, R1, R2 in their own files:
1. Remove every `shadow-pop` / `shadow-pop-sm` not listed in section 4.
2. Apply the `*-fill` rule (section 2).
3. `border-line` on purely decorative dividers/tracks → `border-line-soft` (`bg-line` → `bg-line-soft`, `stroke-line` → `stroke-line-soft`); keep `border-line` on controls and raised cards.
4. Add `font-brand` / `font-quote` exactly where section 3 lists; leave other `font-display` uses alone.
5. Replace non-token radii on restyled elements with `rounded-button` / `rounded-card` where they are control or card shaped.
6. Re-verify truncation thresholds (section 3) by reasoning from label widths; flag any you are unsure of for the lead's browser pass.

### A: front door

Files: `src/screens/HomeScreen.tsx`, `SetupScreen.tsx`, `MicPrimerScreen.tsx`, `src/components/onboarding/{FormatToggle,ModeToggle,PlayerRow,HowItWorksSheet,MicHelp}.tsx`, `src/components/pwa/InstallHint.tsx`.

Accept: section 6 rows Home, How it works, Setup, Mic primer; 5.4 rows for its components; blobs gone; `role="note"` kept.

### T: turn loop

Files: `src/screens/PassScreen.tsx`, `RecordScreen.tsx`, `ImitateScreen.tsx`, `src/components/turn/*`, `src/components/audio/{HoldToRecordButton,LevelMeter,ListenPips,Waveform,icons}.tsx`.

Accept: section 6 rows Pass, Record, Imitate, Quit sheet; 5.3 (except PlayButton) and the TurnHeader / RecordStage / TakeCard / Confetti rows of 5.4; coral appears only on the record control.

### R1: Classic results

Files: `src/screens/RevealScreen.tsx`, `TurnResultScreen.tsx`, `RecapScreen.tsx`, `src/components/recap/*`.

Accept: section 6 rows Reveal, Turn result, Recap; WinnerBanner / Scoreboard / HighlightCard rows; replay grid uses `hue`; verdict buttons are stickers with navy labels.

### R2: Chain reveal

Files: `src/screens/ChainRevealScreen.tsx`, `src/components/chain/*` (not `recap/icons.tsx` or `recap.ts`, which it only imports).

Accept: section 6 row Chain reveal; ChainHeadline / PhraseRow / ChainLinkRow / ChainShare rows; spec 15's fixes intact.

### Review checklist (lead, production build, 390x660 and 360x600, `?fakemic=1`)

Each screen and state: zero body overflow where required, one primary sticker, no wrapped button labels, nothing half-cut at the fold, no leftover dark-theme colour, no stray shadow, focus ring visible on every control, still composed at 390x844. Then reduced-motion pass on Home, Record, TurnResult, Recap.

## 12. Open questions for the owner

1. **Name.** The Lottie reads "BackWords"; the app is "Backtalk" everywhere else. Rename the product to BackWords (copy, metadata, share titles, tests, storage keys with a migration), or re-export the animation with "Backtalk" lettering? Until decided, the logo says BackWords and the accessible name says Backtalk.
2. **Estiana licence.** AV Estiana (Altvier / Uncarving) is a commercial font; its embedding flag is "Preview & Print" and there is no licence file with it. Self-hosting it on the web needs a web licence. It is wired so that two CSS variables switch it off.
3. **Reduced-motion poster frame** for the logo: F picks one; say if a specific pose is wanted.
4. **Old subtitle.** "The audio reversal game!" is not carried over (the new taglines stay). Want it back?
5. **Icon.** The starburst is redrawn geometrically from `ios-light.png`; an original vector would be better if one exists.

## Notes

**Shipped.** Packages F, A, T, R1 and R2 as specified, then an integration QA pass on the production build at 390x660 and 360x600 with `?fakemic=1` (Classic solo and teams, Chain, both How it works sheets, quit sheet, Recap, Chain reveal).

**Owner decisions after the spec was written.**
- Open question 1 is closed: the product is named **BackWords**. Copy, metadata, manifest, share titles and share file names (`backwords-*.wav`), README and package name were renamed, and the tests asserting those strings were updated to match (this overrides the "do not rename" default in section 7 and the T13 "tests unedited" gate for those strings only). Storage keys (`backtalk:*`) and the service worker cache prefix keep the old internal name on purpose.
- Open question 2 is closed: the owner confirmed the Estiana licence covers this use.

**Deviations.**
- `sticker` / `sticker-sm` set `--tw-shadow` and the composed `box-shadow`, so `ring-*` and `shadow-pop-sm` stack with them.
- New token `secondary-soft` (opaque lavender tint) for the playing Chain tile, which sits on the stage card.
- Sheet titles use `clamp(1.5rem, 4.2dvh, 2rem)` (not `text-title`) so "How Classic works" stays on one line and both sheets fit unscrolled at 360x600.
- `BigTitle` allows `overflow-wrap: anywhere` so very wide names wrap instead of clipping (Reveal steps 1 and 2).
- Hold-to-record face is 82% of the ring (was 84%) so the extrusion clears the countdown ring.
- Mic primer pulse moved to its own span (a box-shadow animation would overwrite the sticker). Recap chip dots show a play glyph, not 1-4. Chain playing tile and row have no ring (tint + border only). `Stepper` buttons are 48px. Icon extrusion has side walls.
- `RewindGlyph` removed.

**Known, not fixed.** With pathological names (12 wide capitals) the Pass and TurnResult button labels ellipsise the name, and the Chain phrase row clamps with 12-character names at 360px (both as before the redesign).

**Not verified.** Real devices; real mic permission prompts and the Mic primer screens (the fake mic skips them); OS-level reduced motion (only a stubbed `matchMedia` check of the logo poster); the install banner on Home; the logo against a reference render of the old app (merge paths are ignored by the SVG renderer; it looks clean by eye); the logo import-failure fallback; the dev-only DebugStrip.
