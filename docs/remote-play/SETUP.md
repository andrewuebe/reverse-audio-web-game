# Remote play: database setup

The remote play backend (`/api/remote`) needs one Upstash Redis database. Until one is connected, the API answers `503 not-configured` on Vercel, and uses an in-memory store when run locally. Classic and Chain are not affected either way.

Facts below were read from Upstash's and Vercel's documentation on 2026-12-18. Button names in the dashboards may differ slightly; where a page did not state something, this file says so.

## 1. Choose a region

Pick the region closest to where your first players are. If they are spread out, pick the one closest to where the Vercel functions run (Vercel's default function region is Washington, D.C., `iad1`, unless the project was changed), because every API call makes one or two round trips from the function to the database.

| First players mostly in | Reasonable choice |
|---|---|
| North America | A US East region |
| Europe | A Frankfurt or Ireland region |
| Elsewhere, or mixed | US East, to sit next to the functions |

The exact region list is shown on the create-database screen; the documentation pages read did not list it. If you pick a European region because your players are in Europe, consider moving the Vercel function region there too (Project → Settings → Functions), or each call crosses the Atlantic twice.

## 2. Create the database

1. Open the Vercel dashboard and go to the Marketplace (Storage category), or go straight to the Upstash integration page, and choose **Install**.
2. Choose **Create New Upstash Account** (Vercel creates the Upstash account and handles billing) unless you already have an Upstash account to link.
3. Create a **Redis** database:
   - **Plan:** Free. Limits on 2026-12-18: 250 MB data, 500,000 commands a month, 10 GB bandwidth a month, 10 MB per request, one database per free account.
   - **Region:** from step 1.
   - **Eviction:** leave it **off** (the default). With eviction on, the database could drop a live game to make room. With it off, a full database refuses new games instead, which is the safer failure.
   - **Daily backup:** leave it **off**. The privacy promise is that audio is gone after expiry or delete; a backup would keep a copy.
4. Connect the database to the `reverse-audio-web-game` project and tick **all environments** (Production and Preview at least).

Because a free account has one database, production and preview deployments will share it. That is acceptable for the dogfood. Before any public launch, give production its own database.

## 3. Check the environment variables

In the project's Settings → Environment Variables you should now see these two, which the code reads:

- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`

(The integration also adds `KV_REST_API_READ_ONLY_TOKEN`, `KV_URL` and `REDIS_URL`; they are not used. If you create the database on upstash.com instead, add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` by hand; the code accepts either pair.)

Do not paste the token into chat, commit it, or put it in a file in the repo.

## 4. Redeploy

Environment variables only reach new deployments. Redeploy the latest `feat/telephone-chain` preview from the Vercel dashboard (Deployments → ⋯ → Redeploy), or push any commit.

## 5. Run the check

The database code has only been tested against a stand-in so far. This script plays a full scripted game through the real API and database (22 checks: create, copy, both players sending at once, seat move, delete):

```powershell
node scripts/remote-smoke.mjs https://YOUR-PREVIEW-ADDRESS
```

Use the preview address from the Vercel deployment page, with no trailing slash. It should end with `ALL PASSED`. The game it creates is deleted at the end; two junk-upload checks create nothing.

If every line fails with status 401 or returns HTML, the preview is behind Vercel's Deployment Protection. Either run it against a deployment you have made public, or turn protection off for previews in Project → Settings → Deployment Protection (your call; it makes previews reachable by anyone with the address).

If it prints `503`, the variables have not reached the deployment: recheck steps 3 and 4.

## What gets stored

| Key | Holds | Lifetime |
|---|---|---|
| `rp:g:<game id>` | Game state: phase, round, optional nicknames, hashes of the two device tokens | 7 days until answered, then 48 h from the last recording |
| `rp:c:<game id>:<clip id>` | One voice clip, at most four per game | Same as its game; older rounds deleted sooner |
| `rp:rl:<bucket>:<hash>` | A rate-limit count for a hashed address | Up to 1 hour |
| `rp:m:<yyyy-mm-dd>` | Anonymous daily counters | 90 days |

To read the counters, open the database's data browser in the Upstash console and look at the `rp:m:` keys.
