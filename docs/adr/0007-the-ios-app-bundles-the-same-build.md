# ADR 0007: The iPhone and iPad app bundles the same build; it is not another host

- Status: accepted
- Date: 2026-11-25
- Decided by: Frederic Jung
- Amends: [ADR 0001](0001-github-pages-only.md) ("same origin for everything the game loads")

## Context

Series of Tubes goes to the App Store as an iPhone and iPad app (`ios/`). ADR 0001 says the game is hosted on GitHub
Pages and nowhere else, and that everything it loads comes from seriesoftub.es. An app that carries the game inside it
could read as a second host, and its page does not run on seriesoftub.es.

## Decision

- **The app is a player's copy of the website, not a host.** `ios/build-web.sh` runs `scripts/build.js` into the app
  bundle at every build, so the app ships exactly the `_site/` a release puts on GitHub Pages. There is no fork of the
  game and no app-only game code: `src/` stays one game for both. The shell (`ios/SeriesOfTubes/`) only serves those
  files to WebKit from the bundle, at its own origin `seriesoftubes://game/`, and handles what a browser would (links
  out, downloads, the file picker). seriesoftub.es remains the one place the game is hosted.
- **The app fetches live data from seriesoftub.es, as static files.** What changes every week (the weekly puzzle,
  scenario and architect challenge) and what keeps Multimode safe (`federation/servers.json` and the signed
  `federation/authority.json` with its bans, ADR 0006) comes from the website, with the bundled copy as the fallback
  offline (`src/game/00-core/15-live.js`). That is the one cross-origin addition to ADR 0001's list, and only in the
  app: on the website those requests are same-origin as before. The page's Content Security Policy names
  `https://seriesoftub.es` in `connect-src` for it (`scripts/lib/csp.js`).
- **The app is counted apart, from a copy it carries.** The visit counter runs in the app as the site
  `app.seriesoftub.es`, so the dashboards show app players beside web players. The app loads no code from the internet:
  it ships the counter file the website loads from jsDelivr (`site/ridiculytics-1.0.1.min.js`, the same integrity
  hash), and the page loads it from the bundle. The website keeps loading it from jsDelivr. The collector lists `seriesoftubes://game` as that site's origin.
- **Multimode connects from the app.** Relays let a browser page in only from the game's origin, and relays that have
  not updated do not know `seriesoftubes://game` (relay/internal/origin lists it now). The app opens Multimode's
  WebSockets itself (`ios/SeriesOfTubes/NativeSockets.swift`), without an Origin, like agents and relays, so it reaches
  every server; the page keeps calling `new WebSocket()`.
- **Nothing else changes on the website.** The service worker and the "new version" notice switch themselves off
  outside seriesoftub.es, so the app runs neither. The game says nothing about being an app except through
  `navigator.standalone`, which home-screen installs already set.
- **Releases stay as they are.** A web release goes to GitHub Pages through `release.yml` as before. An App Store
  release is a separate, manual step (Xcode Archive, App Store Connect) from the same commit, when Frederic decides.

## Consequences

- Every rule for `src/` still holds, including performance: the app is WebKit, which `npm run perf -- --webkit` measures.
- A change that needs a server is still the wrong design, in the app as on the website.
- Content the app fetches is checked as strictly as before (each weekly file's version, fields and themes), so an app a
  release behind skips a week made for a newer version instead of misreading it.
- App Review guidelines (user-generated content, privacy answers, export compliance) apply to the app and are kept in
  `ios/APPSTORE.md`.
