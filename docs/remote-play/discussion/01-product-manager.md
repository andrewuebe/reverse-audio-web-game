# Remote play, round 1: product manager

> 2026-12-18. Opening paper. Evidence is marked **[E]** with a source; my own reasoning is marked **[I]**. Where I searched and found nothing, I say so.

## 1. Position in one paragraph

Build the owner's loop as written, as a third format for exactly two people, carried by one stable link per game. Do not build any notification system: the chat thread the link was sent in is the notification channel, and every turn ends on a share sheet that re-sends the same link. Three things are missing from the brief and the MVP fails without them: a way to learn it is your turn, a way back to a game after closing the tab, and a first visit for player 2 that plays sound before asking for the mic. Everything else (scores, history, groups, push, accounts) is out.

## 2. The user and the job to be done

- **Who sends first:** someone who has already laughed at BackWords in a room, or who has seen reverse-audio clips on social video, and wants to do it with one specific person who is not there: partner, sibling, best friend, long-distance friend. [I]
- **To whom, where:** one person, in an existing 1:1 thread (iMessage, WhatsApp, Instagram DM). Not a feed, not a group. [I]
- **Why:** it is a voice note with a game attached. The job is "send my friend something silly that demands a reply", the same job as a GamePigeon bubble or a voice memo.
- **How it differs from party play:**

| | In person (Classic, Chain) | Remote |
|---|---|---|
| Payoff | Shared, instant, in the room | Split: player 2 laughs alone, player 1 laughs hours later |
| Session | 10 minutes, continuous | 30 to 60 seconds per visit, hours apart |
| Turn signal | The phone is handed to you | Nothing, unless we design one |
| Entry | Home screen | A link opened from a chat, often inside an in-app browser |
| Secrecy | "Don't peek" screens | Free: the other person is elsewhere |

The consequence: **each visit must be complete and funny on its own**, because we cannot count on the next one.

## 3. Market evidence

| Finding | Source | What it means for us |
|---|---|---|
| GamePigeon turns travel as message bubbles in the conversation; "your move" is simply a new message in the thread. It is iMessage only. [E] | App Store listing; iMore and allthings.how guides | The thread is the notification. Nobody in this category solved "your turn" without the messenger doing the work. |
| Web push on iOS exists since 16.4 but only for web apps added to the Home Screen, not for Safari tabs. [E] | webkit.org/blog/13878; OneSignal docs | Push is not available to a link opened from a chat. Rule it out for v1. |
| Wordle grew from about 300k to over 2M players in January 2022 with no login; sharing is a paste into whatever chat you already use, and the share feature was built after players did it by hand. [E] | TechCrunch; Smithsonian; BuzzFeed News | No account plus paste-anywhere is enough. Put the share step where the player already is. |
| Draw Something (async, pairs, turn by turn) lost roughly 4M of 14M daily users in one month in 2012. Reasons cited at the time: repeated content, dropped games and lost moves, the Zynga takeover. [E] | CBS News, NBC News, The Week, AppData figures (Facebook-connected users only) | Pair loops are intense and short. A lost turn is the unforgivable bug. Our content is the players' own voices, so content exhaustion is less of a threat. [I] |
| WhatsApp reported 7 billion voice messages a day in 2022. [E] | blog.whatsapp.com, March 2022 | Recording a few seconds of voice and sending it to a friend is a mass habit. The behaviour we need already exists. |
| A dozen or more "reverse singing / reverse audio challenge" iOS apps appeared around 2025, most with subscriptions, built for recording a clip to post on TikTok or Reels. [E] Their popularity claims are store copy and unverified. | App Store listings (e.g. "Reverse Singing - Challenge", "Reversed: Reverse Singing") | The mechanic has current demand. I found none that offers a free, no-install, friend-to-friend reply loop by link (absence in my search, not proof). That is our wedge. [I] |
| Link preview bots fetch URLs before a human does and burn one-time links; documented for Slackbot, BingPreview, Outlook and mail scanners. The fix is that a GET never changes state. [E] | Drupal issue 2828034; Supabase discussion 41618 | Opening a link must never claim a seat or use up a listen. Only a tap does. |
| Safari deletes script-writable storage (localStorage, IndexedDB) after 7 days without interaction on the site. [E] | webkit.org "Full Third-Party Cookie Blocking and More" | Device-local identity is not durable. A 2-day TTL sits safely inside this; anything over a week would not. |
| `getUserMedia` reached iOS in-app web views around iOS 14.3, with reported prompt and reliability problems. [E] I found no current statement for Instagram's or WhatsApp's browser. | WebKit Bugzilla 208667; Apple developer forums | Recording inside an in-app browser is our biggest unknown. Test on real devices before anything else. |
| Snapchat streaks use a rolling 24-hour reciprocity window; research describes it as countering the natural decay of reciprocity. [E] I found **no public data** on how long async game pairs stay active or on send-to-reply drop-off. | Hristova et al. 2022 and a 2024 follow-up (Taylor & Francis) | We must measure these ourselves. Do not plan around numbers we do not have. |

### Assessment of the owner's 2-day keep-alive and never-ending loop

- **Never-ending loop: keep it.** It costs nothing extra (no round count, no end state) and removes the "copy a new link" chore the owner identified. [I] But expect most games to last one to three exchanges. [I] So the first exchange must be the whole product; nothing should be built for long-running games in v1 (no streaks, no counters, no history).
- **2-day TTL: keep it, for a different main reason.** It is our retention policy. "Sounds are deleted after 2 days without play" is a promise users understand and it limits what we hold. It also fits inside Safari's 7-day storage cap. The risk is weekend gaps with no push. [I] Mitigation: show "fades in 1 day" on the waiting screen, and an expired link must offer "Start a new one" in one tap rather than an error. Keep the TTL as one server constant so we can change it after we see reply times.
- **"It can live in their browser tabs": this piece does not hold up.** A tab cannot tell you it is your turn, and links opened from iMessage, WhatsApp or Instagram open in in-app browsers that have no tabs. [I, supported by the push finding above] The owner's goal (no new link each round) is right; the mechanism is "one stable link, re-sent as the nudge", not the tab.

## 4. MVP scope

### Must have
1. **Start:** Home gets a third format. Record exactly as today (same Record screen, review, retake, idea button), then a share sheet with the link and a prefilled line ("I sent you a sound. Copy it backwards: <link>").
2. **Open with sound first:** player 2 lands on a screen naming the sender with one button that plays the reversed clip. No mic prompt and no setup before the first listen.
3. **Copy and send:** player 2 records the copy (existing Imitate behaviour), submits, and immediately gets the reveal (owner step 3) on their own device.
4. **Reveal for both:** the four-clip matrix. Player 1 sees it on their next visit. The finished round's clips must therefore stay on the server until both have had the chance to hear them or the game expires. This is the one narrow exception to "do not keep previous rounds"; older rounds are deleted.
5. **Serve back:** after the reveal, player 2 records a new sound (owner step 4), then gets the share sheet again with **the same link**. One return message carries both "hear how I did" and "your turn to copy". If player 2 skips recording, the nudge still goes out and player 1 serves next.
6. **The nudge is the turn signal:** every state where the ball leaves your court ends on Share / Copy link. The waiting screen says whose turn it is and offers "Nudge again".
7. **Way back in:** a "Your games" list on Home (from local storage): friend's name, whose turn, time left. This also answers "can I have several games": yes, each is just a link; no cap, no extra UI.
8. **Identity that survives real use** (acceptance criteria, mechanism is the engineer's): a preview bot changes nothing; a seat is taken only by a tap; the same person reopening in Safari after first opening in an in-app browser is still themselves; player 1 tapping their own sent link is still player 1; a third person gets "This game is between two people. Start your own" (which is also our growth loop).
9. **Mic fallback:** if recording is unavailable in an in-app browser, show "Open in Safari/Chrome to record" with a copy-link button. Listening still works.
10. **Expiry and delete:** 2-day TTL enforced on the server with real deletion of audio; expired link page with a one-tap restart; "Delete this game" for either player.
11. **Privacy copy and page** (section 5) and **funnel counters** (section 6).
12. **No regression:** Classic and Chain untouched and still fully offline and local.

### Will not have in v1
| Item | Reason |
|---|---|
| Accounts, email or phone capture | Hard constraint; also kills the 30-second start |
| Web push, email or SMS from us | Not available from a chat link on iOS; the thread does the job |
| More than two players, remote Chain | New mechanic and new identity problem; ship pairs first |
| Scoring, verdicts, typed guesses | The owner's loop has none; the reveal is the payoff |
| Round history or a gallery of past clips | Owner said no; also more voice data held |
| Streaks, round counters, badges | Building for longevity before we know anyone reaches round 3 |
| Live presence, typing/recording indicators, real-time sync | Async by design; a refresh or light poll on the open page is enough |
| In-app chat, reactions, emoji replies | The messenger already does this |
| Public links, discovery, playing with strangers | Moderation burden we cannot carry |
| Cross-device sync of "Your games" | Needs accounts; the link in the chat is the backup |
| Server-made share clips or video | The existing local WAV share covers it |
| Custom TTL, pausing a game | One constant; revisit with data |

### Riskiest assumptions and the cheapest test
| # | Assumption | Cheapest test |
|---|---|---|
| 1 | Recording works when the link is opened inside iMessage, WhatsApp and Instagram on iOS and Android | Half-day spike before any build: a bare page with record, upload, play, sent through each app on two real phones |
| 2 | Players will re-send the link each turn without feeling it is a chore | Dogfood with 10 pairs; measure nudge-share rate per submitted turn; ask them |
| 3 | Player 2 replies at all (send-to-reply drop-off) | Funnel counters from day one; listen-first landing is the lever |
| 4 | Two days is long enough | Record reply-time distribution and the share of games that expire with a turn pending |
| 5 | Laughing alone, hours apart, is still fun | Same dogfood; watch whether player 2 serves back, which is the truest signal |
| 6 | Users accept uploads given clear copy | Dogfood feedback; drop-off at the first-send notice |

## 5. Privacy and trust

- **The current promise becomes false for this format.** Home says "Audio never leaves your phone" and Share says "Nothing leaves your phone unless you share". Both must change the day this ships, and they must stay true for Classic and Chain.
- **What users expect [I]:** sending a voice clip to a friend by link is understood as an upload, like a voice note. What they do not expect: that it lingers, that strangers can find it, that it is used for anything else.
- **Minimum copy:**
  - Home (local formats): "Classic and Chain: audio stays on your phone."
  - Before the first send, once, inline (not a modal wall): "Sending uploads this sound so your friend can hear it. Anyone with the link can listen. Deleted after 2 days without play."
  - Player 2 before first submit: the same line.
  - A short plain-language privacy page (the app's first): what is stored (clips, nicknames, timestamps), for how long, who can hear it, how to delete, a contact address.
- **Minimum policy:** audio and nicknames deleted at expiry or on "Delete this game"; only the current sound and the last finished round are ever held; links are unguessable and pages are marked noindex; no voice analysis, no identification, no training, no ads, no third-party sharing; analytics are counts with no audio and no nickname; nothing in link previews beyond a generic title.
- **Age and consent, for a small project to note (not legal advice):**
  - A voice recording is personal data. US children's privacy rules (COPPA) treat a child's voice file as personal information; the FTC's 2017 audio policy statement only excuses collection when the file replaces typed words and is deleted at once, which is not our case. [E: ftc.gov policy statement on audio recordings] The 2025 COPPA amendments reportedly add voiceprints as biometric identifiers; unverified by me, the owner should check.
  - Position: general-audience product, not directed at children, privacy page states "for ages 13 and up", no age gate in v1, curated ideas stay family-friendly, never use the audio for anything but playback.
  - Abuse between two people who know each other is a messenger-level problem, but we need the delete button and a contact address for takedown requests. That is the whole moderation scope for v1.

## 6. Success metrics

`track()` is a console stub today, so nothing below is measurable as the app stands. Position: since a backend now exists, record these as anonymous server-side counters tied to game state changes. No client analytics SDK in v1.

| Metric | Target | Events |
|---|---|---|
| Sends that are opened by a person | ≥60% | `remote_game_created` → `remote_seat_claimed` (fires on first tap, never on GET) |
| Opened games where player 2 submits a copy | ≥60% | `remote_seat_claimed` → `remote_copy_submitted{round}` |
| Player 2 serves back after the first reveal | ≥50% | `remote_reveal_viewed{seat, round}` → `remote_sound_sent{seat, round}` |
| Player 1 returns and hears the reveal | ≥70% of round-1 copies | `remote_reveal_viewed{seat:1, round:1}` |
| Games reaching 3 or more rounds | ≥25% of opened games | `remote_copy_submitted{round}` |
| Nudge sent after each submitted turn | ≥80% | `remote_nudge_shared{method: share\|copy}` |
| Median time from sound sent to copy submitted | track; expect under 6 h | timestamps on the two events above |
| Games expiring with a turn pending | track trend; informs TTL | `remote_game_expired{round, waitingOn}` |
| Mic unavailable on a remote visit | ≤10% of visits that try to record | `remote_mic_blocked{inApp}` |
| Senders who start a second game within 7 days | ≥20% | `remote_game_created{fromList}` (best effort, device-local flag) |
| Classic and Chain health | completion and mic grant flat | existing events |

Targets are my estimates; no public benchmarks exist for this loop (section 3). Treat the first two weeks as baseline-setting.

## 7. Phasing, timeline and "done"

Earlier features here were built in one to two days of parallel agent work. Same shape, with one gate in front.

| Phase | Package | Content | Depends on | Size |
|---|---|---|---|---|
| 0 (alone) | R0 Spike | Real-device test of record, upload, playback in iMessage, WhatsApp, Instagram in-app browsers on iOS and Android. Throwaway. Go/no-go and fallback decision. | none | half day |
| 1 (alone) | R1 Contract | API and data contract, identity rules, TTL and deletion, storage choice, counters. Docs plus types. | R0 | half day |
| 2 (parallel) | R2 Backend | Create, claim, upload, fetch, delete, expiry job, counters | R1 | 1 day |
| 2 (parallel) | R3 Remote engine | Client state for a remote game, reuse of record and imitate, "Your games" store | R1 | 1 day |
| 3 (parallel) | R4 Start and send | Home entry, send flow, share sheet, waiting screen, games list | R2, R3 | half day |
| 3 (parallel) | R5 Open, copy, reveal, serve back | Landing, listen-first, copy, matrix reveal, mic fallback, expired and third-person pages | R2, R3 | 1 day |
| 4 (alone) | R6 Privacy, integration, QA | Copy changes, privacy page, regression gate for Classic and Chain, real-device pass, docs | all | half day |
| 5 | Dogfood | 10 to 20 real pairs for one week; read the counters; decide TTL and next step | R6 | 1 week elapsed |

**v1 is done when:** two people on different phones complete three rounds through a real messenger with the link opened in the in-app browser at least once; a preview fetch, a forwarded link, a cleared browser and a second device each behave as specified in must-have 8; audio is verifiably gone from storage after expiry and after delete; every Classic and Chain test passes unedited and both still work offline; the privacy copy and page are live; the counters in section 6 produce numbers.

## 8. Naming

Existing formats are single nouns: Classic, Chain. The third must fit a three-way toggle at 360 px.

| Candidate | For | Against |
|---|---|---|
| **Volley** | One word; means a back-and-forth with no fixed end; gives verbs and copy ("Start a volley", "Your serve", "Ball's in Sam's court") | Sports word; an existing company uses the name for voice games |
| Back & Forth | Literal; echoes BackWords | Long for the toggle; no noun for "a game" |
| Boomerang | "It comes back" fits | Strongly tied to Instagram's feature |
| Echo | Short, audio feel | Amazon; implies a faithful repeat, which is the opposite of the joke |
| Long Distance | Says who it is for | Narrow; sounds like a phone tariff |

**Pick: Volley.** The primary button should describe the action, not the format: **"Send a sound"**. Tagline: "Say it. Flip it. Send it."

## 9. Open questions

**Designer**
1. Player 1's return visit has two things waiting: the reveal of their round and a new sound to copy. Which comes first, and can it be one flow without scrolling at 390×660?
2. With no guess and no verdict, is the matrix alone a strong enough payoff for someone listening alone? What is the smallest addition if not (and can it wait for v2)?
3. Do the listen cap and the idea button carry over unchanged? I assume yes: unlimited listens (P26) and ideas kept.
4. What does the waiting screen need so that "nudge again" feels friendly and not nagging?

**Engineer**
1. What identity mechanism meets must-have 8 without accounts? I will accept "anyone holding a seat's link can act as that seat" if device binding is brittle; the threat is a friend and the asset is five seconds of gibberish. Say what it costs.
2. Storage, upload size and format: can we upload a small compressed clip instead of WAV, and what is the cost per 1,000 games on the current host?
3. How is deletion at expiry guaranteed (storage lifecycle rule versus scheduled job), and can we prove it in QA?
4. Can server-side counters be kept with no audio, nickname or IP attached?
5. Does the service worker or offline shell interfere with link routes and fresh game state?

**Owner**
1. Is the narrow exception acceptable: the last finished round stays on the server until expiry so player 1 can hear the reveal?
2. Are nicknames in the link landing ("Ana sent you a sound") acceptable to store server-side for the life of the game?
3. Is "13 and up, not directed at children" the stance you want on the privacy page, and is there a contact address we can publish?
4. Are you content to replace "lives in a browser tab" with "same link, re-sent as a nudge, plus a Your games list"?
5. Name: Volley?
