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

## After each web release (only when Frederic asks for an app build)

```bash
git fetch origin
git rebase origin/main          # replay the app commits on the new release
npm test                        # green before building
ios/testflight.sh --dry-run     # optional: signed .ipa in build/ios/, no upload
ios/testflight.sh               # MARKETING_VERSION = package.json, build number + 1, archive, upload
git add ios/project.yml ios/SeriesOfTubes.xcodeproj && git commit -m "iOS app: <version> build <n>"
```

Then Frederic tests the build in TestFlight (it shows up 10–30 minutes after upload) and, in App Store Connect, adds a
new version, picks the build and submits it. Listing text, review notes, privacy answers and the submission steps are in
`ios/APPSTORE.md`. Screenshots are in `ios/screenshots/`. Redo them only if the UI changed visibly.

Check before submitting: `ios/APPSTORE.md` still matches what the app does (Multimode, what it fetches, privacy), and a
real iPhone 11 / SE (2nd gen) handles a big late-game save (`node scripts/perf-bench.js --webkit --huge`).

Commits here are by Frederic Jung, with no trailers.
