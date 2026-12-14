# Backtalk: PRD (mobile web app)

> Source of truth for product intent. Saved verbatim from the original brief (2026-12-13). Do not edit; record interpretations in [DECISIONS.md](DECISIONS.md).

**One-liner:** A pass-the-phone party game, like telephone with reversed audio. You hear a phrase backwards, imitate it, and the app reverses your imitation to see if you got it right.

## Goals
- Get people laughing within 30 seconds of opening a link: no download, no account.
- Work well on one phone passed around a room.
- Make the funniest moments easy to share.

**Non-goals for v1:** online/remote multiplayer, accounts, native apps, monetization.

## Game loop
1. **Record:** Player A secretly records a short phrase (up to 5 s).
2. **Pass:** The phone goes to Player B, who hears only the reversed version (replay allowed, capped at 3 listens).
3. **Imitate:** Player B records their best copy of the backwards audio.
4. **Reveal:** The app reverses B's imitation and plays it, then B guesses the original phrase.
5. **Score:** Player A judges the guess (✅ correct / 🤏 close / ❌ miss). Points go to the team or the player. Next round, roles rotate.

## Core features (MVP)
- **Pass-and-play setup:** add 2–8 player names (or play in team mode) and pick the number of rounds.
- **Recording:** a large hold-to-record button with a countdown, a live level meter, and auto-trim of silence.
- **Reversal and playback:** instant, entirely on the device.
- **"Don't peek" handoff screens** between turns so the next player doesn't hear or see the answer early.
- **Phrase prompts (optional):** a "give me an idea" button with curated, family-friendly phrases for players who freeze up.
- **Scoreboard and end-of-game recap:** highlight reel of each round (original → reversed → imitation → reversed imitation).
- **Share a clip:** export a round's four-part audio as a short shareable file or link.

## UX requirements
- Mobile-first and portrait-oriented, with big thumb-friendly targets and one-handed use.
- Readable from arm's length, and works in loud rooms: visual cues for every audio state.
- Clear microphone permission prompt with a friendly explanation and a fallback if permission is denied.
- Under 3 taps from opening the link to the first recording.

## Technical requirements
- **Platform:** Progressive Web App (installable, works offline after first load). Target iOS Safari 16+, Chrome on Android, and desktop for testing.
- **Audio:**
  - capture with `getUserMedia` and `MediaRecorder`
  - decode and reverse with the Web Audio API (copy the `AudioBuffer`, reverse each channel)
  - handle iOS audio quirks: unlock playback on the first tap, convert between recording formats
- **No backend for MVP:** all audio stays on the device and is discarded after the game unless the user shares it.
- **Performance:** reversal and playback start within 300 ms of tapping.

## Success metrics
- At least 70% of games started are played to the final round.
- Average session of 3 or more games.
- At least 15% of games end with a shared clip.
- At least 85% of visitors grant microphone permission.

## Risks
| Risk | Mitigation |
|---|---|
| Microphone permission friction | Explain why before the system prompt; show a demo round first |
| iOS Safari audio inconsistencies | Test early on real devices; prefer formats that work in every browser |
| Noisy party rooms hurt recordings | Level meter, retry button, auto-trim of silence |
| Sharing raises privacy concerns | Nothing is uploaded unless the user explicitly shares |

## Later (v2+)
- Remote multiplayer with room codes.
- Themed phrase packs.
- A "telephone chain" mode where the reversed imitation is passed on through several players.
- Voice effects.
- Daily challenge.
- Video clips for social sharing.
