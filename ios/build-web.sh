#!/bin/bash
# Xcode build phase: builds the web game (scripts/build.js) straight into the app bundle's www/ folder,
# so every build and every archive ships exactly what `npm run build` would put on seriesoftub.es.
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$PATH"
[ -s "$HOME/.nvm/nvm.sh" ] && ! command -v node >/dev/null && . "$HOME/.nvm/nvm.sh"
command -v node >/dev/null || { echo "error: node not found (install Node 20+ to build the game)"; exit 1; }

ROOT="$(cd "$SRCROOT/.." && pwd)"
WWW="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/www"
# A pull can bring new build dependencies (esbuild…): reinstall when one is missing from node_modules.
if ! (cd "$ROOT" && node -e "const fs=require('fs');for(const d in require('./package.json').devDependencies)if(!fs.existsSync('node_modules/'+d+'/package.json'))process.exit(1)"); then
  (cd "$ROOT" && npm ci --no-audit --no-fund)
fi

OUT="$WWW" node "$ROOT/scripts/build.js"
# Only GitHub Pages needs these; the app serves the game itself.
rm -f "$WWW/CNAME" "$WWW/404.html" "$WWW/robots.txt" "$WWW/sitemap.xml" "$WWW/llms.txt" "$WWW/sw.js" "$WWW"/[0-9a-f]*.txt

GAME="$(node -p "require('$ROOT/package.json').version")"
if [ "$GAME" != "$MARKETING_VERSION" ]; then
  echo "warning: the game is $GAME but the app's MARKETING_VERSION is $MARKETING_VERSION (ios/project.yml)"
fi
