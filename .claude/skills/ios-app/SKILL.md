---
name: ios-app
description: How changes reach the iPhone/iPad app (ios/) — what a GitHub Pages deploy updates in the app by itself, what needs a new app build, and shipping a build to TestFlight and the App Store. Use after a web release, before changing weekly/federation file formats or paths, the relay protocol or the privacy page, whenever touching ios/, and before anything that could send a build to Apple.
---

# The iPhone/iPad app and changes to the game

The app (`ios/`, see `ios/README.md` and `docs/adr/0007-the-ios-app-bundles-the-same-build.md`) is a WKWebView shell
around the **same build** that goes to seriesoftub.es. Every Xcode build runs `scripts/build.js` into the bundle's
`www/`, served offline at `seriesoftubes://game/`. So the game code in the app is frozen at the build it was uploaded
with. A Pages deploy changes only the files the app fetches live.

## What a Pages deploy changes in the app, at once

`liveFetch` (`src/game/00-core/15-live.js`) fetches these from `https://seriesoftub.es/` on launch and falls back to the
copy bundled at build time when offline or on an error:

| Content | Path | Fetched in |
| --- | --- | --- |
| Weekly puzzle | `puzzles/weekly/<key>.json` | `60-features/93-puzzles-weekly.js` |
| Weekly scenario | `scenarios/weekly/<key>.json` | `60-features/94-scenarios-weekly.js` |
| Architect challenge | `architect/weekly/<key>.json` | `60-features/98-architect-weekly.js` |
| Multimode server list, signed ban list | `federation/servers.json`, `federation/authority.json` | `60-features/88-fed-net.js` |

Each file is validated exactly as on the website, so a file the app's version can't read is skipped, not misread.
Pages opened from the game (`privacy.html`, outbound links) also open the live site.

## What needs a new app build

Everything else: game code, CSS, translations, prices, cities, cables, the counter script (bundled from
`site/ridiculytics-1.0.1.min.js`). The service worker and the "new version" banner are off in the app; app players get
updates only from the App Store. Saves live in the app's own storage, not the browser's (export/import or
"From another device" moves them).

## Rules for game changes, because app players lag behind

App players can sit on an older version for weeks, and every app update waits a day or two for App Review.

1. **Weekly and federation files stay readable by older versions.** A format change that older validators reject means
   app players on the old build get no new weeks until they update. Prefer additive fields; if a break is unavoidable,
   ship the app build first, then wait for it to be approved before publishing the new format.
2. **Don't move or rename those paths**, or `privacy.html` (App Store Connect links to it). A missing file silently falls
   back to the bundled copy, and the app stops getting new weeks.
3. **Relays and the Multimode protocol accept older clients.** A relay change that refuses old clients locks app players
   out until their update is approved. The app opens sockets natively (`ios/SeriesOfTubes/NativeSockets.swift`) with
   no Origin; the relay's origin list (`relay/internal/origin/origin.go`) also allows `seriesoftubes://game`. Keep both.
4. **Code that must behave differently in the app** tests `LIVE` (non-empty only at `seriesoftubes:`), never the user
   agent. On the website `LIVE` is `''` and every request is as it was.

## The app is public

`ios/` and the app commits are on `origin/main` since 5.7.0 was approved. App work goes through branches and PRs like
game work; name app-only commits `iOS app: …`.

**Nothing goes to Apple unless Frederic says so.** The "App Store" workflow (`.github/workflows/app-store.yml`) runs
only when started by hand (Actions → App Store → Run workflow), never on a push, a deploy or a schedule. Don't start it,
and don't add automatic triggers back, without his explicit go. Until the repository has the secrets `ASC_KEY_ID`,
`ASC_ISSUER_ID` and `ASC_KEY_P8` (an App Store Connect API key with the Admin role, or App Manager with cloud-managed
distribution certificates, since the runner has no Xcode login), a run stops with a notice. With a new key, try it once
with `dry_run` to check signing on the runner.

`auto-release.js` handles both setups: if the release tag contains `ios/`, it builds the tag as it is; if not (tags from
before the app was public), it cherry-picks local app commits.

## The repo is public: no credentials, no personal details

Nothing in a commit may name or identify a person beyond what is already public, or unlock anything:

- **Never commit** API keys (`.p8`), certificates, provisioning profiles, `.env` files with real values, a server's own
  settings (`relay/.env.*`, `relay/docker-compose.*.yml`), or App Store Connect IDs for the key (key ID, issuer ID).
  `.gitignore` covers these. Keys live under `~/.appstoreconnect/`, outside the repo.
- **No personal details** in files or commit messages: no email addresses, phone numbers, home paths (`/Users/<name>`),
  machine names or the App Review contact. Templates use placeholders (`__REPO__`, `<KEY ID>`) and fill them at install time.
- Scripts take the git identity from `git config`, never hard-coded. The App Review contact goes into App Store Connect
  only, never into `ios/APPSTORE.md`.
- The team ID (`2RDQVM5KSC`) and the bundle ID are fine: every signed app shows them.
- Before committing app work, scan the diff:
  `git diff --cached | grep -nE '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}|/Users/|PRIVATE KEY|AuthKey_[A-Z0-9]{10}'`.

## Shipping

Frederic starts every App Store release himself: the "App Store" workflow by hand, or `node ios/auto-release.js` on his
Mac (a launchd job for it exists, `ios/es.seriesoftub.app-release.plist`, but is only installed if he asks). Either way
it ships the newest release **tag**, not `origin/main`, so unreleased game work never ships to the app first, and it
waits two days between versions unless `--force`.

- **Versions:** app version = the release tag. Build number = the time (`YYYY.MMDD.HHMM`), so nothing to bump or
  commit. `ios/project.yml`'s `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` are overridden at build time.
- **An app-only fix** (Swift, icon, launch screen) can't go out under a version that is already live. It ships with the
  next web release; if it is urgent, Frederic cuts a web patch release (the `release` skill), so web and app keep the
  same number. Never let the app version run ahead of the web.
- **A rejection** stops all runs until Frederic deals with it in App Store Connect.
- **Logs:** the workflow run, or `build/app-release.log` on the Mac. `--dry-run` builds without uploading or changing
  anything; `--force` skips the two-day wait; `--replace` (or the workflow's `replace` input) also takes a version Apple
  hasn't approved yet out of review, once the new build is ready to submit.
- **Xcode's App Store Connect login expires** now and then: an upload then fails with "Failed to Use Accounts". Frederic
  signs in again (Xcode → Settings → Accounts) and only `xcodebuild -exportArchive` on `build/ios/SeriesOfTubes.xcarchive`
  needs to run again.

`ios/testflight.sh` still uploads a TestFlight build by hand without submitting (for testing on a phone). Listing
text, review notes, privacy answers and the first submission's steps are in `ios/APPSTORE.md`. Screenshots are in
`ios/screenshots/`. Redo them only if the UI changed visibly.

Check before submitting: `ios/APPSTORE.md` still matches what the app does (Multimode, what it fetches, privacy), and a
real iPhone 11 / SE (2nd gen) handles a big late-game save (`node scripts/perf-bench.js --webkit --huge`).
