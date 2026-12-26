#!/usr/bin/env node
// Ship the newest web release to the App Store, at most every two days, with nobody clicking.
//   node ios/auto-release.js            check, build, upload, submit (launchd runs this daily; see ios/README.md)
//   node ios/auto-release.js --dry-run  same checks and build, but no upload and no change in App Store Connect
//   node ios/auto-release.js --force    ignore the two-day wait
//   node ios/auto-release.js --replace  ignore it too, and take a version Apple hasn't approved yet out of review for this one
//
// What it does, and why each step can stop it:
//  1. App Store Connect: wait while a version is in review or waiting to go out; stop for a rejection (that needs
//     Frederic); wait until the last version is two days old; nothing to do if the newest tag is already live.
//  2. git: a fresh worktree (build/app-release) at the newest release tag v<x.y.z>, with this repo's unpushed app
//     commits (origin/main..main) cherry-picked on top. Only commits whose subject starts "iOS app:" or "Game support for
//     the iPhone/iPad app" are allowed, so game work that isn't released yet never reaches the app first. Nothing is
//     pushed and the checkout you work in is not touched.
//  3. npm ci, npm test in that worktree.
//  4. xcodegen, archive (unsigned), sign for the store and upload. Version = the tag, build number = the time (YYYY.MMDD.HHMM), so no file
//     has to be bumped or committed.
//  5. Wait for Apple to process the build, create (or reuse) the App Store version set to release automatically on
//     approval, attach the build, fill "What's new" from CHANGELOG.md, and submit it for review. With --replace the
//     pending version leaves the queue only now, when the new build is ready to take its place.
// Every outcome is a line in the log and a macOS notification.
//
// Credentials: an App Store Connect API key (Users and Access → Integrations → App Store Connect API, role App
// Manager). ~/.appstoreconnect/seriesoftubes.env holds, one per line:
//   ASC_KEY_ID=XXXXXXXXXX
//   ASC_ISSUER_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
//   ASC_KEY_PATH=/Users/<you>/.appstoreconnect/private_keys/AuthKey_XXXXXXXXXX.p8   (optional, this is the default)
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const BUNDLE_ID = 'es.seriesoftub.game';
const TWO_DAYS_H = 46; // a daily run at the same time lands every second day
const REPO = path.resolve(__dirname, '..');
const WT = path.join(REPO, 'build', 'app-release');
const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry-run');
const REPLACE = args.has('--replace');
const FORCE = REPLACE || args.has('--force');
const ALLOWED = [/^iOS app:/, /^iPhone and iPad app \(ios\/\)/, /^Game support for the iPhone\/iPad app/];

const LIVE = ['READY_FOR_SALE', 'READY_FOR_DISTRIBUTION'];
const BUSY = ['WAITING_FOR_REVIEW', 'IN_REVIEW', 'PENDING_DEVELOPER_RELEASE', 'PENDING_APPLE_RELEASE', 'ACCEPTED',
  'PROCESSING_FOR_APP_STORE', 'PROCESSING_FOR_DISTRIBUTION', 'WAITING_FOR_EXPORT_COMPLIANCE', 'READY_FOR_REVIEW'];
const PENDING = ['WAITING_FOR_REVIEW', 'IN_REVIEW']; // what --replace may take back; anything later is approved
const STUCK = ['REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'];
const DRAFT = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED'];

const log = (...m) => console.log(new Date().toISOString(), ...m);
function notify(msg) {
  log(msg);
  try { execFileSync('osascript', ['-e', `display notification ${JSON.stringify(msg)} with title "Series of Tubes app"`]); } catch {}
}
function done(msg) { notify(msg); process.exit(0); }
function fail(msg) { notify('Stopped: ' + msg); process.exit(1); }
function run(cmd, argv, cwd = REPO, quiet = false) {
  try {
    return execFileSync(cmd, argv, { cwd, encoding: 'utf8', stdio: quiet ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 }).trim();
  } catch (e) {
    // xcodebuild and npm test explain a failure on stdout, which would be lost with the exception.
    if (e.stdout) log(`${cmd} failed:\n${e.stdout.trim().split('\n').slice(-60).join('\n')}`);
    throw e;
  }
}

const semver = v => v.split('.').map(Number);
const newer = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

// ---------- App Store Connect API ----------
function loadKey() {
  // In GitHub Actions (.github/workflows/app-store.yml): the key comes from repository secrets, never from a file in
  // the repo. ASC_KEY_P8 is the .p8 file's contents; it is written to the runner's temp folder only.
  if (process.env.ASC_KEY_ID && process.env.ASC_ISSUER_ID && process.env.ASC_KEY_P8) {
    const p8 = path.join(process.env.RUNNER_TEMP || os.tmpdir(), `AuthKey_${process.env.ASC_KEY_ID}.p8`);
    fs.writeFileSync(p8, process.env.ASC_KEY_P8.trim() + '\n', { mode: 0o600 });
    return { id: process.env.ASC_KEY_ID, iss: process.env.ASC_ISSUER_ID, p8, pem: fs.readFileSync(p8, 'utf8') };
  }
  const f = path.join(os.homedir(), '.appstoreconnect', 'seriesoftubes.env');
  if (!fs.existsSync(f)) return null;
  const env = Object.fromEntries(fs.readFileSync(f, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
    .map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
  const id = env.ASC_KEY_ID, iss = env.ASC_ISSUER_ID;
  if (!id || !iss) fail(`${f} needs ASC_KEY_ID and ASC_ISSUER_ID`);
  const p8 = env.ASC_KEY_PATH || path.join(os.homedir(), '.appstoreconnect', 'private_keys', `AuthKey_${id}.p8`);
  if (!fs.existsSync(p8)) fail(`API key file not found: ${p8}`);
  return { id, iss, p8, pem: fs.readFileSync(p8, 'utf8') };
}
const KEY = loadKey();
if (!KEY && !DRY) fail('no App Store Connect API key yet (~/.appstoreconnect/seriesoftubes.env); see ios/auto-release.js');

const b64u = b => Buffer.from(b).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'ES256', kid: KEY.id, typ: 'JWT' }));
  const body = b64u(JSON.stringify({ iss: KEY.iss, iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1' }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: KEY.pem, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64u(sig)}`;
}
async function api(method, p, data) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + p, {
    method, headers: { Authorization: 'Bearer ' + jwt(), 'Content-Type': 'application/json' },
    body: data ? JSON.stringify({ data }) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${p}: HTTP ${r.status} ${t.slice(0, 800)}`);
  return t ? JSON.parse(t) : null;
}
const sleep = s => new Promise(r => setTimeout(r, s * 1e3));
const versionsOf = async app => (await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=50`)).data;
const stateOf = v => v.attributes.appVersionState || v.attributes.appStoreState;

// Takes a version out of review and returns it as the draft to reuse, or null if Apple approved it meanwhile.
async function takeBack(app, id) {
  const now = async () => (await versionsOf(app)).find(v => v.id === id);
  let v = await now();
  if (PENDING.includes(stateOf(v))) {
    const subs = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=${PENDING.join(',')}`)).data;
    if (subs.length !== 1) fail(`expected one submission in review, found ${subs.length}: see App Store Connect`);
    await api('PATCH', `/v1/reviewSubmissions/${subs[0].id}`, { type: 'reviewSubmissions', id: subs[0].id, attributes: { canceled: true } });
    log(`taking ${v.attributes.versionString} out of review`);
    // Both have to settle: the version is a draft again, and its old submission is closed so a new one can open.
    for (let i = 0, sub = null; i < 60 && !(DRAFT.includes(stateOf(v)) && sub === 'COMPLETE'); i++) {
      await sleep(10);
      // The old version has already left the queue, so a hiccup at Apple must not end the run here.
      try {
        v = await now();
        sub = (await api('GET', `/v1/reviewSubmissions/${subs[0].id}`)).data.attributes.state;
      } catch (e) { log(`still waiting: ${e.message}`); }
    }
  }
  if (DRAFT.includes(stateOf(v))) return v;
  if (LIVE.includes(stateOf(v))) { log(`${v.attributes.versionString} was approved meanwhile`); return null; }
  return fail(`${v.attributes.versionString} is ${stateOf(v)}, so it can't be replaced: see App Store Connect`);
}

// ---------- What's new, from CHANGELOG.md ----------
function whatsNew(changelog, from, to) {
  const out = [];
  for (const sec of changelog.split(/^## /m).slice(1)) {
    const m = sec.match(/^\[(\d+\.\d+\.\d+)\]/);
    if (!m || !newer(m[1], from) || newer(m[1], to)) continue;
    for (const b of sec.split('\n- ').slice(1)) {
      const txt = b.split('\n\n')[0].replace(/\s*\n\s*/g, ' ').replace(/`([^`]*)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\s*\(#\d+\)/g, '').trim();
      if (txt) out.push('• ' + txt);
    }
  }
  const tail = 'More on seriesoftub.es.';
  let s = '';
  for (const b of out) { if ((s + b + '\n\n' + tail).length > 4000) break; s += b + '\n\n'; }
  return (s + tail).trim();
}

(async () => {
  log(`auto-release ${DRY ? '(dry run) ' : ''}starting`);

  // 1. App Store Connect state
  let app = null, versions = [], live = null, draft = null;
  if (KEY) {
    const apps = await api('GET', `/v1/apps?filter[bundleId]=${BUNDLE_ID}`);
    app = apps.data[0];
    if (!app) fail(`no app ${BUNDLE_ID} in App Store Connect`);
    versions = await versionsOf(app);
    for (const v of versions) log(`  ${v.attributes.versionString}: ${stateOf(v)}`);
    const busy = versions.find(v => BUSY.includes(stateOf(v)) && !(REPLACE && PENDING.includes(stateOf(v))));
    if (busy) done(`${busy.attributes.versionString} is ${stateOf(busy).toLowerCase().replace(/_/g, ' ')}; trying again tomorrow`);
    const stuck = versions.find(v => STUCK.includes(stateOf(v)));
    if (stuck) fail(`${stuck.attributes.versionString} was rejected (${stateOf(stuck)}): see App Store Connect`);
    live = versions.filter(v => LIVE.includes(stateOf(v))).map(v => v.attributes.versionString).sort((a, b) => newer(a, b) ? -1 : 1)[0] || null;
    if (!live) fail('no version is on the App Store yet: submit the first one by hand (ios/APPSTORE.md)');
    draft = versions.find(v => DRAFT.includes(stateOf(v))) || null;
    const last = Math.max(...versions.map(v => Date.parse(v.attributes.createdDate) || 0));
    const age = (Date.now() - last) / 3600e3;
    if (age < TWO_DAYS_H && !FORCE) done(`last version is ${age.toFixed(0)} h old; next release after ${TWO_DAYS_H} h`);
  }

  // 2. The release to ship and the app commits
  run('git', ['fetch', '--quiet', '--tags', 'origin']);
  const tag = run('git', ['tag', '--list', 'v*.*.*', '--sort=-v:refname']).split('\n').find(t => /^v\d+\.\d+\.\d+$/.test(t));
  const version = tag.slice(1);
  if (live && !newer(version, live)) done(`${version} is already on the App Store; nothing new`);
  const pending = versions.find(v => PENDING.includes(stateOf(v)));
  if (pending && !newer(version, pending.attributes.versionString)) done(`${pending.attributes.versionString} is already in review; nothing newer to replace it with`);
  log(`shipping ${tag}${live ? ` (App Store has ${live})` : ''}`);

  // Once the app is public, ios/ is part of every release tag: build the tag as it is. Until then the app lives in
  // local commits that are cherry-picked onto it.
  let inTag = true;
  try { run('git', ['cat-file', '-e', `${tag}:ios/project.yml`], REPO, true); } catch { inTag = false; }
  let commits = [];
  if (!inTag) {
    commits = run('git', ['rev-list', '--reverse', 'origin/main..main']).split('\n').filter(Boolean);
    if (!commits.length) fail('no app commits on local main (origin/main..main is empty)');
    for (const c of commits) {
      const subj = run('git', ['log', '-1', '--format=%s', c]);
      if (!ALLOWED.some(r => r.test(subj))) fail(`local main has a commit that isn't app work: ${c.slice(0, 8)} "${subj}"`);
    }
  }

  if (fs.existsSync(WT)) { try { run('git', ['worktree', 'remove', '--force', WT], REPO, true); } catch { fs.rmSync(WT, { recursive: true, force: true }); run('git', ['worktree', 'prune']); } }
  run('git', ['worktree', 'add', '--quiet', '--detach', WT, tag]);
  if (commits.length) try {
    run('git', ['cherry-pick', '--allow-empty', ...commits], WT, true);
  } catch (e) {
    try { run('git', ['cherry-pick', '--abort'], WT, true); } catch {}
    fail(`the app commits don't apply cleanly on ${tag}: rebase main onto origin/main by hand`);
  }

  // 3. Tests
  run('npm', ['ci', '--no-audit', '--no-fund', '--silent'], WT);
  try { run('npm', ['test', '--silent'], WT, true); } catch (e) { fail(`npm test failed on ${tag} + app commits`); }
  log('tests green');

  // 4. Build, sign, upload
  const d = new Date();
  const build = `${d.getFullYear()}.${(d.getMonth() + 1) * 100 + d.getDate()}.${d.getHours() * 100 + d.getMinutes()}`;
  const ios = path.join(WT, 'ios'), out = path.join(WT, 'build', 'ios');
  fs.mkdirSync(out, { recursive: true });
  const auth = KEY ? ['-authenticationKeyPath', KEY.p8, '-authenticationKeyID', KEY.id, '-authenticationKeyIssuerID', KEY.iss] : [];
  run('xcodegen', ['generate', '--quiet'], ios);
  log(`archiving ${version} (${build})`);
  // The archive stays unsigned; the export signs it for the store. A signed archive needs a development certificate, and
  // every fresh CI runner would create another one until Apple's limit per account is reached and nothing builds. If the
  // app ever gets entitlements, they have to be signed in here.
  run('xcodebuild', ['-project', 'SeriesOfTubes.xcodeproj', '-scheme', 'SeriesOfTubes', '-configuration', 'Release',
    '-destination', 'generic/platform=iOS', '-archivePath', path.join(out, 'SeriesOfTubes.xcarchive'),
    `MARKETING_VERSION=${version}`, `CURRENT_PROJECT_VERSION=${build}`, 'CODE_SIGNING_ALLOWED=NO', '-quiet', 'archive'], ios);
  let opts = path.join(ios, 'ExportOptions.plist');
  if (DRY) { const o = path.join(out, 'ExportOptions.plist'); fs.writeFileSync(o, fs.readFileSync(opts, 'utf8').replace('<string>upload</string>', '<string>export</string>')); opts = o; }
  run('xcodebuild', ['-exportArchive', '-archivePath', path.join(out, 'SeriesOfTubes.xcarchive'), '-exportOptionsPlist', opts,
    '-exportPath', out, '-allowProvisioningUpdates', ...auth, '-quiet'], ios);
  const notes = whatsNew(fs.readFileSync(path.join(WT, 'CHANGELOG.md'), 'utf8'), live || '0.0.0', version);
  if (DRY) {
    log(`What's new (${notes.length} chars):\n${notes}`);
    done(`dry run: ${version} (${build}) signed in ${out}, nothing uploaded or submitted`);
  }
  log('uploaded; waiting for Apple to process the build');

  // 5. App Store Connect: build, version, what's new, submit
  let b = null;
  for (let i = 0; i < 90; i++) {
    await sleep(60);
    const r = await api('GET', `/v1/builds?filter[app]=${app.id}&filter[version]=${build}&filter[preReleaseVersion.version]=${version}`);
    b = r.data[0];
    const st = b && b.attributes.processingState;
    if (st === 'VALID') break;
    if (st === 'INVALID' || st === 'FAILED') fail(`Apple couldn't process build ${build} (${st})`);
    b = null;
  }
  if (!b) fail(`build ${build} still not processed after 90 minutes; submit it by hand`);

  if (pending) draft = await takeBack(app, pending.id);

  let v;
  if (draft) {
    v = (await api('PATCH', `/v1/appStoreVersions/${draft.id}`, { type: 'appStoreVersions', id: draft.id,
      attributes: { versionString: version, releaseType: 'AFTER_APPROVAL' } })).data;
  } else {
    v = (await api('POST', '/v1/appStoreVersions', { type: 'appStoreVersions',
      attributes: { platform: 'IOS', versionString: version, releaseType: 'AFTER_APPROVAL' },
      relationships: { app: { data: { type: 'apps', id: app.id } } } })).data;
  }
  await api('PATCH', `/v1/appStoreVersions/${v.id}/relationships/build`, { type: 'builds', id: b.id });
  for (const loc of (await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`)).data) {
    await api('PATCH', `/v1/appStoreVersionLocalizations/${loc.id}`, { type: 'appStoreVersionLocalizations', id: loc.id, attributes: { whatsNew: notes } });
  }

  const open = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`)).data[0];
  const sub = open || (await api('POST', '/v1/reviewSubmissions', { type: 'reviewSubmissions', attributes: { platform: 'IOS' },
    relationships: { app: { data: { type: 'apps', id: app.id } } } })).data;
  await api('POST', '/v1/reviewSubmissionItems', { type: 'reviewSubmissionItems', relationships: {
    reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } },
    appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } });
  await api('PATCH', `/v1/reviewSubmissions/${sub.id}`, { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } });
  done(`${version} (${build}) submitted for review; it goes live on approval`);
})().catch(e => fail(e.message));
