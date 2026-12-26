# Series of Tubes for iPhone and iPad

A small native shell (Swift, WKWebView) around the same web build that goes to seriesoftub.es. The game itself
is not forked: every Xcode build runs `scripts/build.js` (via `build-web.sh`) straight into the app bundle's
`www/` folder, and the app serves it offline from its own origin, `seriesoftubes://game/`.
Nothing about the website changes: it stays on GitHub Pages (docs/adr/0001-github-pages-only.md).

What the shell does:

- Serves `www/` from the bundle (`BundleSchemeHandler.swift`); "/" is index.html, unknown paths are 404.
  The origin is a secure context, so WebCrypto (Multimode), IndexedDB and localStorage all work, and saves
  persist across launches and app updates.
- Tells the page it is installed (`navigator.standalone`), so there is no "install the app" pitch and the
  full-screen iPhone layout applies.
- Opens links out of the game (GitHub, chat, the learning site) in Safari; same-origin pages opened in a new
  window (the privacy page) go to their copy on seriesoftub.es.
- Save exports and share cards (`<a download>`) go to the share sheet (Files, AirDrop, …); "Import a save"
  uses the system file picker.
- Reloads the game if iOS kills the web process under memory pressure.
- Shows the tube logo from launch until the page has loaded (the launch screen's `LaunchLogo`, then the same
  image on top of the web view, faded out on the first `didFinish`), so a slow start never looks like a hang.
- Keeps the page above the keyboard: the web view's bottom follows the keyboard's frame, so the page lays itself out
  in the space left (as on Android) and the focused field is scrolled into view in its panel. The outer scroll view
  is pinned, since the page never scrolls as a whole; iOS would otherwise slide it up under the status bar.
- Opens Multimode's WebSockets itself (`NativeSockets.swift`): relays only let a browser page in from the game's
  origin, and older relays do not know `seriesoftubes://game`. A socket the app opens sends no Origin, like an agent's,
  so every server takes it; the page still just calls `new WebSocket()`.

The visit counter runs in the app as the site `app.seriesoftub.es`, from `site/ridiculytics-1.0.1.min.js` (the very
file the website loads from jsDelivr, same integrity hash, so every build carries it beside the page; the website itself
still loads it from jsDelivr). The collector needs that site with `seriesoftubes://game` as its origin:

```
RIDICULYTICS_SITES=seriesoftub.es,app.seriesoftub.es
RIDICULYTICS_SITE_APP_SERIESOFTUB_ES_ORIGINS=seriesoftubes://game
```

The service worker and the "new version" notice switch themselves off outside seriesoftub.es.

## Build and ship

Needs Xcode and Node 20+. `ios/SeriesOfTubes.xcodeproj` is generated from `ios/project.yml` by
[XcodeGen](https://github.com/yonaskolb/XcodeGen): edit the yml, then run `xcodegen` in `ios/`.

To send a build to TestFlight (Xcode signed in to the team under Settings → Accounts):

```bash
ios/testflight.sh
```

It builds `package.json`'s version with the time as the build number (`YYYY.MMDD.HHMM`, always higher than the last
one), archives, signs and uploads; nothing to bump or commit. `ios/testflight.sh --dry-run` stops at a signed
`build/ios/SeriesOfTubes.ipa`. The App Store listing, screenshots (`ios/screenshots/`) and the first submission's
steps are in `APPSTORE.md`.

### Automatic App Store releases

`ios/auto-release.js` ships the newest release tag to the App Store at most every two days: it waits while a version
is in review, stops for a rejection, builds the tag plus the local app commits in a throwaway worktree
(`build/app-release`), runs the tests, uploads, sets the version to release on approval, writes "What's new" from
CHANGELOG.md and submits it. Its header explains every step; `--dry-run` builds without uploading or changing
anything, `--force` skips the two-day wait, `--replace` also takes a version Apple hasn't approved yet out of review
and submits the newest tag instead. Each run ends with a macOS notification; the log is `build/app-release.log`.

Setup, once (the first version is submitted by hand first):

1. App Store Connect → Users and Access → Integrations → App Store Connect API: a team key with the App Manager role.
   Save the `.p8` as `~/.appstoreconnect/private_keys/AuthKey_<KEY ID>.p8`, and write
   `~/.appstoreconnect/seriesoftubes.env` with `ASC_KEY_ID=<KEY ID>` and `ASC_ISSUER_ID=<issuer ID>`.
2. Run it daily at 10:17 (the Mac has to be on and logged in; a missed run happens on wake):

The plist is a template (no paths of anyone's machine in the repo). From the repo's root:

```bash
sed -e "s#__REPO__#$PWD#g" -e "s#__NODEDIR__#$(dirname "$(command -v node)")#" -e "s#__NODE__#$(command -v node)#" ios/es.seriesoftub.app-release.plist > ~/Library/LaunchAgents/es.seriesoftub.app-release.plist && launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/es.seriesoftub.app-release.plist
```

To stop it: `launchctl bootout gui/$(id -u)/es.seriesoftub.app-release`.

Bundle id `es.seriesoftub.game`, team 2RDQVM5KSC, iOS and iPadOS 18+, iPhone and iPad, all orientations.
iPhone 11 and later is what we test and tune for. iOS 18 also runs on the iPhone XR/XS (A12), and the App Store
cannot keep them out without leaving people on iOS 18 behind, so they can install it but are not a target.
Say so in the App Store description. For speed, check the oldest target: an iPhone SE (2nd generation) or
iPhone 11 (A13, the SE with only 3 GB of memory), on a big late-game save.
The app icons are rendered from `app-icon.svg` (the maskable web icon, at 1024 px), `app-icon-dark.svg` and
`app-icon-tinted.svg`.
