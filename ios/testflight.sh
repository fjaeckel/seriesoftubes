#!/bin/bash
# One command from a web release to a TestFlight build:
#   ios/testflight.sh            the app version follows package.json, the build number goes up by one, archive, upload
#   ios/testflight.sh --dry-run  everything but the upload (the signed .ipa lands in build/ios/)
# Needs Xcode signed in to the team in project.yml (Settings → Accounts) and xcodegen. Commit the version bump after.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"
DRY=0; [ "${1:-}" = "--dry-run" ] && DRY=1

GAME="$(node -p "require('$ROOT/package.json').version")"
BUILD="$(sed -n 's/^ *CURRENT_PROJECT_VERSION: *\([0-9][0-9]*\)$/\1/p' project.yml)"
[ -n "$BUILD" ] || { echo "error: no CURRENT_PROJECT_VERSION in project.yml"; exit 1; }
NEXT=$((BUILD + 1))
sed -i '' -e "s/^\( *MARKETING_VERSION:\).*/\1 $GAME/" -e "s/^\( *CURRENT_PROJECT_VERSION:\).*/\1 $NEXT/" project.yml
xcodegen generate >/dev/null
echo "Series of Tubes $GAME, build $NEXT"

OUT="$ROOT/build/ios"; rm -rf "$OUT"; mkdir -p "$OUT"
xcodebuild -project SeriesOfTubes.xcodeproj -scheme SeriesOfTubes -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$OUT/SeriesOfTubes.xcarchive" -allowProvisioningUpdates -quiet archive

OPTS="ExportOptions.plist"
if [ "$DRY" = 1 ]; then OPTS="$OUT/ExportOptions.plist"; sed 's#<string>upload</string>#<string>export</string>#' ExportOptions.plist > "$OPTS"; fi
xcodebuild -exportArchive -archivePath "$OUT/SeriesOfTubes.xcarchive" -exportOptionsPlist "$OPTS" -exportPath "$OUT" \
  -allowProvisioningUpdates -quiet
if [ "$DRY" = 1 ]; then echo "Signed, not uploaded: $OUT/SeriesOfTubes.ipa"; else echo "Uploaded $GAME ($NEXT) to App Store Connect: it shows in TestFlight once Apple has processed it."; fi
echo "Now commit ios/project.yml and ios/SeriesOfTubes.xcodeproj."
