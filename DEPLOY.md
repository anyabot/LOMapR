# Deploying lomapr to Cloudflare Workers (OpenNext)

The app deploys as a **Cloudflare Worker** via the
[OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare)
(`@opennextjs/cloudflare`). It is still, functionally, a client-rendered SPA:
every page is prerendered at build time, all game data is fetched in the
browser from the asset domain, and route params come from `?id=`/`&zone=`/
`&stage=` query strings.

**Request accounting** (the thing that matters for the free tier): the Worker
uses **selective asset-first routing** (`assets.run_worker_first` in
`wrangler.jsonc`).
Anything matching a file in `.open-next/assets` — all `_next/static/*`, every
`public/` file, and **every prerendered page's HTML** — is served directly by
Cloudflare as a static asset: the Worker is never invoked and the request is
free and unmetered. The Worker only runs for explicitly allowlisted paths:

```
browser ──▶ lo.altterisk.cc         static assets (HTML/JS/images/wasm) — free, no Worker
browser ──▶ lo.altterisk.cc/models/*, /rebuilt/*
                                    Worker rewrite ──▶ lo-assets.altterisk.cc (R2)
browser ──▶ lo-assets.altterisk.cc  JSON data + skin .tar.br — direct, free egress
```

Unknown paths are served from the prerendered `404.html` (`not_found_handling:
"404-page"`) without invoking the Worker. So Worker invocations ≈ Unity
skinned-model loads (a few requests each) and any future API routes. Everything
else is static. Requests that do reach the Worker pass through `middleware.ts`,
which silently allows 120 requests
per client per minute using Cloudflare's native rate-limit binding and returns
`429` + `Retry-After: 60` above that rate. There is no challenge or cookie.

## Domains

| Domain | What | Where configured |
|---|---|---|
| `lo.altterisk.cc` | the site (Worker custom domain) | `wrangler.jsonc` `routes` |
| `lo-assets.altterisk.cc` | R2 bucket `lomapr-data` custom domain | R2 → bucket → Settings → Custom Domains |

The old `pub-….r2.dev` URL still works as a fallback but nothing references it
anymore. The Unity viewer's client-side fetch/XHR rewrite hack and the Pages
`_redirects` file are **gone** — `/models/*` and `/rebuilt/*` are proxied by
Next server rewrites (`next.config.js`), which work in production now that
there is a real server.

## One-time Cloudflare setup

1. **R2 custom domain** — R2 → `lomapr-data` → Settings → Custom Domains →
   add `lo-assets.altterisk.cc` (done).
2. **Bucket CORS** — the browser on `lo.altterisk.cc` fetches JSON/archives
   cross-origin from `lo-assets.altterisk.cc`, so the bucket CORS policy must
   allow GET from `https://lo.altterisk.cc` (or `*`). The same policy covers
   both r2.dev and the custom domain.
3. **Move the site domain to the Worker** — if `lo.altterisk.cc` is still
   attached to the old Pages project, detach it there first
   (Pages project → Custom domains → remove). The first `npm run cf:deploy`
   then attaches it to the Worker (declared in `wrangler.jsonc`).
4. `wrangler login` on first use.

## Deploy

```
npm run cf:build     # hub:update (game-hub from GitHub main, lock untouched)
                     # → sync-local-data --clean → next build (prebuild regenerates
                     # lib/publicImages.json) → OpenNext transform → .open-next/
                     # → scripts/copy-prerendered-assets.js
                     # → scripts/seo-files.js (sitemap.xml + robots.txt)
npm run cf:preview   # cf:build + run the real Worker locally (workerd)
npm run cf:deploy    # cf:build + wrangler deploy
```

`scripts/copy-prerendered-assets.js` is the step that makes asset-first serving
actually cover pages: stock OpenNext keeps prerendered HTML inside the server
function (every page view would invoke the Worker), so the script copies each
prerendered page into `.open-next/assets/<route>/index.html` and prunes
local-only dirs (`local-data*`, `skin_test`) from the deploy. Future SSR/API
routes must be added to `assets.run_worker_first` in `wrangler.jsonc`.

`scripts/seo-files.js` writes `sitemap.xml` and `robots.txt` into
`.open-next/assets`. The sitemap lists every prerendered route whose HTML names itself
(or nothing) as canonical. Unit, world, zone, stage and Infinite War pages are
prerendered at path URLs from the live data bucket at build time (both regions), so
the sitemap only names entities that are actually published. Infinite War seasons
that rerun a boss with identical data point their canonical at the earliest season
(`lib/iwCanonical.mjs`) and are left out. Entities published after a build get their
path page on the next build; until then their path 404s and the 404 page forwards to
the query-string page.

`NEXT_PUBLIC_*` values are baked in at build time from `.env.local`
(gitignored; see `.env.example`):

| Var | Value |
|---|---|
| `NEXT_PUBLIC_R2_PUBLIC_URL` | `https://lo-assets.altterisk.cc` |
| `NEXT_PUBLIC_SKIN_ARCHIVE_BASE` | `https://lo-assets.altterisk.cc/skins` |

No secrets are needed in Cloudflare — data pushes run locally via
`tools/admin/push_r2.py` / `push_skins_r2.py`.

## CI

`.github/workflows/ci.yml` runs on pushes to `main` and `new-dev`, on pull requests
to `main`, and manually: `npm ci`, `hub:update`, `tsc --noEmit`, lint, the game-hub design-contract check
(`lint:design`) and the unit tests. The build, the Playwright suite and the data-contract tests read live data from
the asset domain, whose bot protection blocks GitHub-hosted runners, so they run
locally only. `npm run test:e2e` against `next start` or the dev server; to check the
CSP against the deployed site, run `E2E_BASE_URL=https://lo.altterisk.cc npm run test:e2e`;
any CSP violation then fails the test that triggered it.

CI does not deploy. Cloudflare Workers Builds still deploys every push to `main`,
and it does not wait for this workflow. To stop a failing commit from deploying,
protect `main` in GitHub (Settings → Branches): require a pull request and require
the **Typecheck, lint, unit** status check.

Tests read live data, so a data push can fail them without any code change. Some
fixtures (`tests/e2e/fixtures.ts`) name real game content; update them if a
published change renames or removes it.

## Security headers

`scripts/copy-prerendered-assets.js` writes `.open-next/assets/_headers`: HSTS and
`Cross-Origin-Opener-Policy: same-origin` on every static response, and a Content-Security-Policy on every prerendered page.
Inline scripts are allowed by their SHA-256 hash, one policy per top-level section
(`/units/`, `/world/`, …), because Cloudflare caps `_headers` at 100 rules and 2,000
characters per line.
The policy allows the asset domain (`NEXT_PUBLIC_R2_PUBLIC_URL`),
`hub.altterisk.cc` and `firebasestorage.googleapis.com` for images. A new external
origin has to be added there, or the browser blocks it on the deployed site. `_headers` applies
only to static responses; Worker responses (`/models`, `/rebuilt`, `/skins/*`, `/api`)
don't get these headers.

Pixi needs eval unless `pixi.js/unsafe-eval` is loaded first, so it is always loaded
through `lib/pixi.ts`.

HTTP → HTTPS redirects are a zone setting: Cloudflare dashboard → SSL/TLS → Edge
Certificates → **Always Use HTTPS**. The site can't set it from code, because static
pages never reach the Worker.

## Updating data

Unchanged: re-run the Python push when data changes — no redeploy needed,
data is fetched at runtime:

```
python tools/admin/push_r2.py --region all
```

Regenerate the bundled-image manifest when files under `public/images/`
change (also runs automatically as `prebuild`). The same step writes tile-sized
WebP copies of `public/images/icons` and `public/images/tbaricon` to
`public/images/_w/` (gitignored, `scripts/gen-image-variants.js`, about 8 s from
scratch). Pages ask for them through `lib/imageSrc.ts`; the full PNGs remain for
the team image export and social previews:

```
npm run gen:images
```

## Gotchas

- **Never** set `run_worker_first` to `true`/a catch-all in `wrangler.jsonc` —
  that routes every static asset through the Worker and burns the request
  quota for nothing (the failure mode of the old backend setup). Any future
  API or SSR route must instead be added explicitly to the Worker-first list.
- `DYNAMIC_RATE_LIMITER` is intentionally generous and only sees requests that
  have already missed the static-assets layer. Keep its `namespace_id` unique
  within the Cloudflare account. The binding is local to each Cloudflare data
  center and is abuse protection, not exact monthly accounting.
- `global_fetch_strictly_public` compatibility flag is required: the Worker's
  rewrite proxy fetches `lo-assets.altterisk.cc`, which is on the **same zone**
  as the Worker's domain; without the flag same-zone subrequests try to hit a
  nonexistent "origin server" instead of the R2 route.
- Missing `NEXT_PUBLIC_R2_PUBLIC_URL` at build time builds fine but shows NO
  data — still the #1 gotcha.
- `patches/react-dom+18.3.1.patch` (applied by patch-package on install) adds
  a `react-dom/server.edge` shim (alias of `server.browser`). React 18 has no
  `server.edge` entry (React 19 only) and the bundled Worker can't express
  Next's normal fallback, so Worker-side error renders can 500 without it.
  Keep the patch until React is bumped to 19.
- OpenNext warns it isn't fully supported on Windows (recommends WSL); build,
  preview, and deploy all worked from this Windows machine (verified
  2026-07-14). If a future version misbehaves, build from WSL.
