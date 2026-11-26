---
name: ios-app
description: How changes reach the iPhone/iPad app (ios/) — what a GitHub Pages deploy updates in the app by itself, what needs a new app build, keeping the app commits local, and shipping a build to TestFlight and the App Store. Use after a web release, before changing weekly/federation file formats or paths, the relay protocol or the privacy page, and whenever touching ios/.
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

## The app stays off GitHub (for now)

Frederic doesn't want the app public yet. Local `main` is `origin/main` plus unpushed app commits: the game-side support
commit ("Game support for the iPhone/iPad app…") and the `ios/` commits ("iOS app: …"), including this skill.

- **Never `git push` local `main`**: it would publish the app. Game work goes on a branch cut from `origin/main`, and its
  commits, PR titles and bodies never mention the app, iPhone/iPad builds or `ios/`.
- Backup of an earlier history: branch `ios-before-rebase`.
- Ask before any push in this repo.

## Going public (when the app is on the App Store)

Frederic's plan: once the app is released, `ios/` goes into the public repo and GitHub Actions takes over shipping
(`.github/workflows/app-store.yml`, ready in the app commits). Only when he says so:

1. Scan the app commits once more (the command under the next heading, over `git log -p origin/main..main`).
2. Rebase local main onto origin/main and push it (the app commits go up as they are; their subjects are fine to publish).
3. Repository secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (the `.p8` contents). The key needs the Admin role
   (or App Manager with cloud-managed distribution certificates), since the runner has no Xcode login.
4. Run "App Store" by hand with `dry_run` once, to check signing on the runner.
5. Stop the Mac's job: `launchctl bootout gui/$(id -u)/es.seriesoftub.app-release`, then remove the plist from
   `~/Library/LaunchAgents/`.
6. Drop the "keep the app off GitHub" rules from this skill, `CLAUDE.md` and the project memory. From then on, app work
   goes through PRs like game work.

`auto-release.js` handles both setups. If the release tag contains `ios/`, it builds the tag as it is. If not, it
cherry-picks the local app commits. The workflow runs after each deploy of the site and daily at 09:23 UTC.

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

## Shipping: automatic every two days

Frederic chose automatic App Store releases. `ios/auto-release.js` runs daily from launchd
(`ios/es.seriesoftub.app-release.plist`) and ships the newest release tag at most every two days (setup and details in
`ios/README.md`). So a web release reaches the App Store by itself within about two to four days, after review. It
builds the **tag**, not `origin/main`, so unreleased game work on main never ships to the app first.

- **Versions:** app version = the release tag. Build number = the time (`YYYY.MMDD.HHMM`), so nothing to bump or
  commit. `ios/project.yml`'s `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` are overridden at build time.
- **An app-only fix** (Swift, icon, launch screen) can't go out under a version that is already live. Commit it as an
  `iOS app: …` commit on local main, and it ships with the next web release. If it is urgent, Frederic cuts a web
  patch release (the `release` skill), so web and app keep the same number. Never let the app version run ahead of
  the web.
- **The app commits must apply on the tag.** If a cherry-pick conflicts, the run stops and notifies. Then rebase local
  main onto origin/main by hand (`git rebase origin/main`), fix the conflict, and `npm test`.
- **Only app commits on local main:** subjects starting `iOS app:`, `iPhone and iPad app (ios/)` or `Game support for
  the iPhone/iPad app`. Anything else stops the run. Name new app commits `iOS app: …`.
- **A rejection** stops all runs until Frederic deals with it in App Store Connect.
- **Logs:** `build/app-release.log`. Try a run with `node ios/auto-release.js --dry-run` (build only) or `--force` (skip
  the wait).

`ios/testflight.sh` still uploads a TestFlight build by hand without submitting (for testing on a phone). Listing
text, review notes, privacy answers and the first submission's steps are in `ios/APPSTORE.md`. Screenshots are in
`ios/screenshots/`. Redo them only if the UI changed visibly.

Check before submitting: `ios/APPSTORE.md` still matches what the app does (Multimode, what it fetches, privacy), and a
real iPhone 11 / SE (2nd gen) handles a big late-game save (`node scripts/perf-bench.js --webkit --huge`).
