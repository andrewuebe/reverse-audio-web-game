# R0: real-device spike

Gate for the remote play build ([PRD.md](PRD.md), work package R0). Throwaway code: `src/spike/`, `src/app/spike/`, `src/app/api/spike/`. Delete all three once the results below are filled in.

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
| iPhone | iMessage | | | | | |
| iPhone | WhatsApp | | | | | |
| iPhone | Instagram | | | | | |
| iPhone | Safari directly | | | | | |
| Android | WhatsApp | | | | | |
| Android | Instagram | | | | | |
| Android | Chrome directly | | | | | |

## Go or no-go

Go if steps 1 to 3 pass in Safari and Chrome directly and in the browsers iMessage and WhatsApp open. A failed step 3 inside Instagram is acceptable if step 1 passes there (the PRD's "Open in your browser" fallback covers it). A failed step 2 means the reveal must start from a tap, which changes requirement RV1.
