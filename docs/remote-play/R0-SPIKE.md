# R0: real-device spike

Gate for the remote play build ([PRD.md](PRD.md), work package R0). The throwaway code (`src/spike/`, `src/app/spike/`, `src/app/api/spike/`) was removed on 2026-12-18 after the call below; it is in git history at commit `5b0211c` if a later device needs testing.

## What it tests

The page at `/spike` runs three steps and produces a text report.

| Step | Question it answers |
|---|---|
| 1. Play a sound | Does a clip fetched before any tap play on the first tap? (The invited friend's landing screen.) |
| 2. Play after a wait | Does a clip fetched and started about 4 s after a tap, with no new tap, still play? (The reveal that auto-plays after an upload.) |
| 3. Record and hear it back | Does the mic record in this browser, does the take resample to 24 kHz, upload, come back, and play reversed without a new tap? |
| Report header | Which in-app browser is this, which APIs exist, and does device storage persist between visits (the browser id stays the same)? |

The upload goes to a stateless echo endpoint that returns the same bytes. Nothing is stored, so no database is needed for the spike.

## How to run it

1. Deploy this branch so the page is reachable over HTTPS from a phone.
2. Send yourself the `/spike` link in each app and open it by tapping the link inside that app.
3. Do the three steps, answer what you heard, tap Copy report, and paste the report back.
4. Open the same link a second time from the same app (the "earlier visits" count should go up), then once in Safari or Chrome directly (the browser id will differ if the app uses its own browser).

## Results

Local check on 2026-12-18 (desktop Chromium, `?fakemic=1`): all three steps passed; recorded at 32 kHz, resampled to 24 kHz with `OfflineAudioContext`, 95 KB round trip. This says nothing about phones.

| Device and OS | Opened from | Step 1 heard | Step 2 heard | Step 3 recorded and heard | Storage persisted | Notes |
|---|---|---|---|---|---|---|
| iPhone, iOS 27.2.1 | iMessage | yes | yes | **not run: mic refused** (`denied`) | yes | Link opened in Chrome for iOS (the default browser), not an in-app browser. 24 kHz buffer accepted. |
| iPhone, iOS 27.2.1 | WhatsApp | yes | yes | **not run: mic refused** (`denied`) | yes, same browser id as the iMessage run | Also opened in Chrome for iOS. Visit count went 2 → 3. |
| iPhone, iOS 27.2.1 | Chrome directly (mic switch on) | yes | yes | **yes**: 0.58 s at 48 kHz, resampled to 24 kHz with `OfflineAudioContext`, 27,884 bytes round trip in 353 ms, auto-played reversed with no new tap | yes, same id, 5 earlier visits over 52 min | Covers the iMessage and WhatsApp rows too: both open this same browser. |
| iPhone, iOS 27.2.1 | Instagram (its own in-app browser, Instagram 459) | yes | yes | **yes**: 0.86 s at 48 kHz, resampled to 24 kHz, 41,324 bytes round trip in 795 ms, auto-played reversed with no new tap | storage works, but it is a **separate store**: new id `wx5jb8`, 0 earlier visits. Persistence across Instagram visits not yet checked. | Mic prompt worked inside Instagram. The in-app browser does not share storage with Chrome, so a seat taken here is not present in the default browser (the PRD's seat move, ID requirements, covers this). |
| iPhone | Safari directly | | | | | |
| Android | WhatsApp | | | | | |
| Android | Instagram | | | | | |
| Android | Chrome directly | | | | | |

**Mic refusal, 2026-12-18.** Both iPhone runs returned `denied` with no pop-up while the permission state read `prompt`. Cause: the Microphone switch for the Chrome app was off in iOS Settings (Settings → Apps → Chrome → Microphone). Turning it on fixed it (owner confirmed). With the switch on, step 3 passed (Chrome directly row). Carried into PRD requirement CO5.

**Android, 2026-12-18.** The owner has no Android phone, so the three Android rows stay empty and do not block the gate. Android is an open risk to close in the dogfood week by asking the first Android friend to open `/spike` (or the real game) and send the report. Desktop Chromium passed all three steps, which is the same engine but not the same permission or in-app browser behaviour.

## Go or no-go

Go if steps 1 to 3 pass in Safari and Chrome directly and in the browsers iMessage and WhatsApp open. A failed step 3 inside Instagram is acceptable if step 1 passes there (the PRD's "Open in your browser" fallback covers it). A failed step 2 means the reveal must start from a tap, which changes requirement RV1.

**Call, 2026-12-18: go.** Steps 1 to 3 pass on iPhone in Chrome (which iMessage and WhatsApp open) and inside Instagram's in-app browser. Not tested: Safari directly, and all of Android. Every iPhone browser runs on the same WebKit engine as Safari, and two different WebKit hosts passed, so Safari is expected to pass; one run there is still worth doing before R5. Changes carried into the build: the silent mic refusal screen (CO5), and in-app browsers keep their own storage, so the seat move will be a common path, not a rare one.
