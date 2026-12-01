#!/bin/bash
# One command from a web release to a TestFlight build, without submitting it for review:
#   ios/testflight.sh            the app version follows package.json, the build number is the time, archive, upload
#   ios/testflight.sh --dry-run  everything but the upload (the signed .ipa lands in build/ios/)
# For App Store releases see auto-release.js, which uses the same build numbers (YYYY.MMDD.HHMM), so nothing here
# has to be bumped or committed. Needs Xcode signed in to the team in project.yml (Settings → Accounts) and xcodegen.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
DRY=0; [ "${1:-}" = "--dry-run" ] && DRY=1

GAME="$(node -p "require('$ROOT/package.json').version")"
BUILD="$(date +%Y).$((10#$(date +%m%d))).$((10#$(date +%H%M)))"
xcodegen generate >/dev/null
echo "Series of Tubes $GAME, build $BUILD"

OUT="$ROOT/build/ios"; rm -rf "$OUT"; mkdir -p "$OUT"
xcodebuild -project SeriesOfTubes.xcodeproj -scheme SeriesOfTubes -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$OUT/SeriesOfTubes.xcarchive" MARKETING_VERSION="$GAME" CURRENT_PROJECT_VERSION="$BUILD" \
  -allowProvisioningUpdates -quiet archive

OPTS="ExportOptions.plist"
if [ "$DRY" = 1 ]; then OPTS="$OUT/ExportOptions.plist"; sed 's#<string>upload</string>#<string>export</string>#' ExportOptions.plist > "$OPTS"; fi
xcodebuild -exportArchive -archivePath "$OUT/SeriesOfTubes.xcarchive" -exportOptionsPlist "$OPTS" -exportPath "$OUT" \
  -allowProvisioningUpdates -quiet
if [ "$DRY" = 1 ]; then echo "Signed, not uploaded: $OUT/SeriesOfTubes.ipa"; else echo "Uploaded $GAME ($BUILD) to App Store Connect: it shows in TestFlight once Apple has processed it."; fi
