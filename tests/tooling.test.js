// The agent facade, the MCP server, the registry, the container and the GPU bench.
// One block per area, each in a function of its own so their names never clash.

// ─── agent-api ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The agent facade (src/agent/, window.TUBES) and where it lives: in the development page only. It does nothing until
// a tool calls it, listens to toast() only during a call, and the page players get carries none of it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load } = require('./harness');
const page = require('../scripts/lib/page');

// Names the agent files define at the top level: none may appear in the page players get.
const AGENT_NAMES = ['TUBES', 'API_CMD', 'API_DOMAINS', 'API_RELAY', 'apiCall', 'apiDispatch', 'apiSchema', 'apiAgentStart'];

test('the facade is inert until called, and listens to the game only during a call', () => {
  const a = load({ agent: true });
  assert.equal(a.ev('toast.name'), 'toast', 'loading the page leaves toast() alone');
  assert.equal(a.ev('spend.name'), 'spend', 'and spend()');
  assert.equal(a.ev('API_TOASTS.depth'), 0);
  assert.deepEqual(JSON.parse(a.ev('JSON.stringify(TUBES.tools)')).sort(), ['act', 'actions', 'advance', 'catalog', 'city', 'classes', 'click', 'clock', 'find',
    'hot_spots', 'network', 'open_link', 'panel', 'peering_check', 'results', 'schema', 'screen', 'since', 'state', 'status', 'traceroute', 'ui',
    'war_room', 'war_room_run'].sort());
  // Before a game there is a contract to read, and nothing else.
  assert.ok(a.ev("TUBES.call('schema',{section:'commands'}).buildPop"));
  assert.throws(() => a.ev("TUBES.call('status',{})"), /No game is running/);
  assert.throws(() => a.ev("TUBES.call('eval',{})"), /No tool "eval"/);
  a.ev('ACT.start({});S.cash=1e6;compute()');
  // A call hears what the game says while it runs, and gives toast() back after, also when it fails.
  const r = a.ev("TUBES.call('act',{action:'buyTransit',args:{city:'fra',net:'cog',tier:1}})");
  assert.equal(r.outcome, 'applied');
  assert.ok(r.toasts.some((t) => /Cogentle/.test(t)), 'the game\'s own words');
  assert.equal(a.ev('toast.name'), 'toast');
  assert.throws(() => a.ev("TUBES.call('act',{action:'buildPop',args:{city:'atlantis'}})"), /not a cityId/);
  assert.equal(a.ev('toast.name+spend.name+API_TOASTS.depth'), 'toastspend0', 'a failing call restores both');
  // A toast outside a call is the game's alone.
  a.ev("toast('hello','good')");
  assert.equal(a.ev('API_TOASTS.list.length'), 0);
  assert.deepEqual(a.errors, []);
});

test('headless and the player\'s tab share one contract; only the tab holds the dice back and names its owner', () => {
  const a = load({ agent: true });
  a.ev('ACT.start({});S.nextFail=S.day+30;compute()');
  const here = a.ev("TUBES.call('schema',{})"), there = a.ev("TUBES.call('schema',{},{relay:true})");
  for (const k of ['commands', 'view', 'drafts', 'denied', 'domains', 'results']) assert.deepEqual(here[k], there[k], k);
  assert.equal(here.mode.backend, 'headless');
  assert.equal(there.mode.backend, 'browser');
  assert.ok(there.session.startScn.refused && !here.session.startScn.refused, 'starting a scenario is the player\'s in their tab');
  assert.equal(a.ev("TUBES.call('state',{path:'nextFail'})"), a.ev('S.nextFail'), 'headless reads everything');
  assert.equal(a.ev("TUBES.call('state',{path:'nextFail'},{relay:true})"), null, 'the tab holds it back');
  assert.equal(a.ev("'rng' in TUBES.call('state',{},{relay:true})"), false);
  assert.equal(a.ev("TUBES.call('state',{path:'cash'},{relay:true})"), a.ev('S.cash'));
  assert.deepEqual(a.errors, []);
});

test('the page players get has no agent code; the development page has it', () => {
  const ship = page.assemble().html, dev = page.assemble({ dev: true }).html;
  assert.ok(!ship.includes('@include-dev'), 'the marker line is dropped whole');
  for (const n of AGENT_NAMES) {
    assert.ok(!new RegExp(`\\b${n}\\b`).test(ship), `${n} is not in the page players get`);
    assert.ok(new RegExp(`\\b${n}\\b`).test(dev), `${n} is in the development page`);
  }
  // The agent files are pasted in where the marker is, after the game, inside the same script.
  const at = dev.indexOf('/* ================= AGENT API: argument domains');
  assert.ok(at > dev.indexOf('/* ================= LOOP ================='), 'after the game');
  assert.ok(at < dev.lastIndexOf('</script>'), 'inside the game\'s script');
  assert.equal(page.shipped().html.match(/\bTUBES\b/), null, 'nor in the shipped page, labels compiled');
  // The players' page is the game alone: no facade, and it boots and plays.
  const p = load();
  assert.equal(p.ev('typeof TUBES+typeof apiCall+typeof API_CMD'), 'undefinedundefinedundefined');
  assert.equal(p.ev('JSON.stringify(HOOKS)+UI.clockLocked'), '{}false', 'no hooks, and the clock is the player\'s');
  p.ev("ACT.start({});ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});for(let i=0;i<5;i++)dayTick()");
  assert.ok(p.ev('R.served') > 0);
  assert.deepEqual(p.errors, []);
});

test('an @include-dev line only expands in the development page', () => {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-dev-include-'));
  try {
    fs.mkdirSync(path.join(src, 'a'));
    fs.mkdirSync(path.join(src, 'b'));
    fs.writeFileSync(path.join(src, 'a', '10-a.js'), 'const A=1;\n');
    fs.writeFileSync(path.join(src, 'b', '10-b.js'), 'const B=2;\n');
    fs.writeFileSync(path.join(src, 'index.html'), '<script>\n<!-- @include a -->\n<!-- @include-dev b -->\n</script>\n');
    const ship = page.assemble({ src }), dev = page.assemble({ src, dev: true });
    assert.equal(ship.html, '<script>\nconst A=1;\n</script>\n');
    assert.equal(dev.html, '<script>\nconst A=1;\nconst B=2;\n</script>\n');
    // Error lines still map to their files in both.
    assert.deepEqual(page.locate(dev.map, 3), { file: 'b/10-b.js', line: 1 });
    assert.deepEqual(page.locate(ship.map, 3), { file: 'index.html (shell)', line: 3 });
  } finally { fs.rmSync(src, { recursive: true, force: true }); }
});
})();

// ─── agent-settings ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Agent mode in the player's tab (src/agent/75-mode.js, 85-ticker.js): its own switch and clock in Settings, kept
// apart from the game's preferences; the gate that keeps it off the public site; the speed the save remembers across
// it; the badge that stands in for the speed buttons; and the clock that keeps running where frames do not.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const prefs = (ms = 60000, on = true) => ({ 'sot-agent': JSON.stringify({ on, ms }) });
const agent = (o = {}) => load({ agent: true, storage: prefs(o.ms), ...o });
// Press one of agent mode's own Settings buttons, as the player does.
const press = (a, v) => a.ev(`(()=>{ACT.settings({});const b=document.querySelector('[data-agent-set="${v}"]');b.click();return true;})()`);

test('the clock buttons set the pace, or give the clock to the agent, and are remembered', () => {
  const a = agent();
  a.ev('ACT.start({});S.cash=1e9;compute()');
  for (const m of [30000, 60000, 120000, 300000]) {
    press(a, `ms:${m}`);
    assert.equal(a.ev('apiAgentMs()'), m, `the ${m} ms button sets the pace`);
    assert.equal(JSON.parse(a.ev(`localStorage.getItem('sot-agent')`)).ms, m, 'in agent mode\'s own storage');
    assert.ok(a.ev(`document.querySelector('[data-agent-set="ms:${m}"]').classList.contains('pink')`), 'and shows as picked');
  }
  // 0: the agent's clock. It stands still: no speed, and the loop never runs a day by itself.
  press(a, 'ms:0');
  assert.equal(a.ev('apiAgentMs()'), 0);
  assert.equal(a.ev('UI.speed'), 0, 'the agent\'s clock stands still');
  a.ev('last=performance.now();for(let i=1;i<=40;i++)frame(last+i*250)');
  assert.equal(a.ev('S.day'), 0, 'no day passes on its own');
  assert.match(a.ev('settingsHtml()'), /The agent moves it/);
  // Junk is ignored, never coerced.
  a.ev("apiAgentSet('ms','nope');apiAgentSet('ms',true);apiAgentSet('ms',12345);apiAgentSet('nope',1)");
  assert.equal(a.ev('apiAgentMs()'), 0);
  // Its buttons are agent mode's own, not game actions: no tool finds them on a screen.
  assert.equal(a.ev(`document.querySelectorAll('#modal [data-agent-set][data-act]').length`), 0);
  assert.deepEqual(a.errors, []);
});

test('the game\'s preferences stay exactly as they are', () => {
  const a = agent();
  assert.deepEqual(Object.keys(a.ev('PREF_DEF')).sort(), ['rvNet', 'warnUnhappy']);
  a.ev("ACT.prefSet({v:'warnUnhappy:0'})");
  assert.equal(a.ev('PREFS.warnUnhappy'), false);
  a.ev("ACT.prefSet({v:'agent:1'})");
  assert.equal(a.ev("'agent' in PREFS"), false, 'prefSet knows nothing of agent mode');
  assert.equal(a.ev(`localStorage.getItem('sot-prefs')`), JSON.stringify({ warnUnhappy: false }));
  assert.deepEqual(a.errors, []);
});

test('agent mode only exists where a relay can be reached', () => {
  const a = agent();
  assert.equal(a.ev('API_AGENT_OK'), true);
  assert.match(a.ev('settingsHtml()'), /Agent API/, 'the Settings sheet has the section');
  // Plain http to an address: yes, wherever the operator bound the dev server. https (the public site cannot even
  // open ws:// from its pages), and DNS names (the relay refuses them): no.
  const gate = (p, h) => a.ev(`apiAgentLocal(${lit(p)},${lit(h)})`);
  for (const h of ['127.0.0.1', 'localhost', 'tubes.localhost', '10.0.0.4', '192.168.1.5', '203.0.113.7', '[::1]']) assert.equal(gate('http:', h), true, h);
  assert.equal(gate('https:', 'seriesoftub.es'), false, 'the public site has no relay behind it');
  assert.equal(gate('http:', 'seriesoftub.es'), false);
  assert.equal(gate('http:', 'example.com'), false);
  assert.equal(gate('file:', ''), false);
  assert.deepEqual(a.errors, []);
});

test('on the public site there is no agent mode, even with the preference set by hand', () => {
  const a = load({ url: 'https://seriesoftub.es/', agent: true, storage: prefs() });
  a.ev('ACT.start({});S.cash=1e9;compute()');
  assert.equal(a.ev('API_AGENT_OK'), false);
  assert.doesNotMatch(a.ev('settingsHtml()'), /Agent API/, 'no section in Settings');
  assert.equal(a.ev('UI.clockLocked'), false, 'the clock is the player\'s');
  assert.equal(a.ev('API_RELAY.on'), false, 'nothing dials');
  a.ev('ACT.speed({v:2})');
  assert.equal(a.ev('UI.speed'), 2, 'the speed buttons work');
  assert.deepEqual(a.errors, []);
});

test('agent mode remembers the speed the player left the game at, not the agent\'s', () => {
  const a = agent({ storage: prefs(60000, false) });       // agent mode off: the player is playing
  a.ev('ACT.start({});S.cash=1e9;ACT.speed({v:2});compute();save(true)');
  assert.equal(a.ev('S.uiSpeed'), 2, 'the save carries the player speed');
  press(a, 'on:1');
  assert.equal(a.ev('UI.clockLocked'), true);
  assert.equal(a.ev('UI.speed'), 0, 'no tool is connected, so the clock holds');
  for (const x of ['ACT.speed({v:4})', 'ACT.phonePlay()', 'ACT.phoneSpeed()', "dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))"]) {
    a.ev(x);
    assert.equal(a.ev('UI.speed'), 0, `${x} does nothing while an agent drives`);
  }
  assert.equal(a.ev('autoPause()'), false, 'nothing pauses a locked clock either');
  a.ev('S.day=5;save(true)');
  assert.equal(a.ev('S.uiSpeed'), 2, 'save() never stores the locked speed in its place');
  a.ev('S.uiSpeed=4;gameResume()');
  assert.equal(a.ev('UI.speed'), 0, 'resuming a game keeps the lock');
  a.ev('S.uiSpeed=2');
  press(a, 'on:0');
  assert.equal(a.ev('UI.clockLocked'), false);
  assert.equal(a.ev('UI.speed'), 2, 'switching off restores the speed the player left the game at');
  a.ev('ACT.speed({v:4})');
  assert.equal(a.ev('UI.speed'), 4, 'and the speed buttons are back');
  assert.deepEqual(a.errors, []);
});

})();

// ─── docker ────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The container image and the workflows that build things: what is published, how, and that every third-party piece is
// pinned. The image goes to GHCR for releases only (no :latest, no image per commit), never to Pages; it runs as node,
// from a base pinned by digest, with only what the servers read; its MCP server gets a token unless told otherwise; every
// GitHub Action is pinned to a commit; Dependabot keeps all of it current. docs/MCP.md, "In a container".
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
// Without comments: what a file says about itself is not what it does.
const code = (p) => read(p).split('\n').map((l) => l.replace(/(^|\s)#.*$/, '')).join('\n');
const WF = path.join(ROOT, '.github', 'workflows');

test('every GitHub Action in every workflow is pinned to a commit, with its version beside it', () => {
  const loose = [];
  for (const f of fs.readdirSync(WF).filter((f) => /\.ya?ml$/.test(f)))
    for (const [i, line] of read(`.github/workflows/${f}`).split('\n').entries()) {
      const m = /^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/.exec(line);
      if (!m || m[1].startsWith('./')) continue;
      if (!/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(m[1]) || !/#\s*v\d+(\.\d+)*/.test(m[2])) loose.push(`${f}:${i + 1} ${m[1]}`);
    }
  assert.deepEqual(loose, []);
});

test('Dependabot keeps the actions, the image’s base and the npm tools current', () => {
  const d = read('.github/dependabot.yml');
  for (const [eco, dir] of [['github-actions', '/'], ['docker', '/docker'], ['npm', '/'], ['gomod', '/relay'], ['docker', '/relay'], ['docker-compose', '/relay']])
    assert.match(d, new RegExp(`package-ecosystem: ${eco}\\s+directory: ${dir.replace('/', '\\/')}\\n`), eco);
});

test('the image is published for releases only, as their version, never as latest', () => {
  const w = code('.github/workflows/docker.yml');
  const mcp = w.slice(0, w.indexOf('\n  relay-test:'));
  assert.doesNotMatch(mcp, /:latest\b|\blatest\b.*tags|tags:.*latest/, 'no latest for the MCP image');
  assert.doesNotMatch(w, /\$GITHUB_SHA|github\.sha\b.*tags/, 'no image per commit');
  assert.doesNotMatch(w, /^\s+release:/m, 'releases dispatch it; the release event does not');
  // Only the publish job may push or hold packages: write, and it runs only when a release dispatches it.
  const pub = w.slice(w.indexOf('\n  publish:'));
  const tst = w.slice(w.indexOf('\n  test:'), w.indexOf('\n  publish:'));
  assert.match(pub, /if: github\.event_name == 'workflow_dispatch'/);
  assert.match(pub, /needs: test/, 'only an image that passed the smoke test');
  assert.match(pub, /push: true/);
  assert.match(pub, /tags: \$\{\{ steps\.meta\.outputs\.image \}\}:\$\{\{ steps\.meta\.outputs\.version \}\}\n/, 'one tag: the version');
  assert.match(pub, /does not match package\.json/, 'the tag must be the release in package.json');
  attested(pub);
  assert.doesNotMatch(tst, /push: true|packages: write/, 'the test job never publishes');
  assert.match(w, /^permissions:\n {2}contents: read\n/m, 'read-only unless publishing');
  assert.doesNotMatch(w, /pages: write|deploy-pages/, 'never to Pages');
  // auto-release.yml is what dispatches it, with the new tag.
  assert.match(read('.github/workflows/auto-release.yml'), /gh workflow run docker\.yml [^\n]*-f tag=/);
});

// A pushed image gets GitHub's signed build provenance for its digest, pushed beside it to the registry.
function attested(job) {
  assert.match(job, /id: push\n\s+uses: docker\/build-push-action@/);
  assert.match(job, /uses: actions\/attest-build-provenance@[0-9a-f]{40}\s*\n\s+with:\n\s+subject-name: \$\{\{ steps\.meta\.outputs\.image \}\}\n\s+subject-digest: \$\{\{ steps\.push\.outputs\.digest \}\}\n\s+push-to-registry: true/);
  assert.match(job, /id-token: write/); assert.match(job, /attestations: write/);
}

// The relay image (docs/HOSTING.md): its version always; X.Y and latest move only to the newest stable release, so a
// rebuilt older tag or a pre-release never takes them.
test('the relay image: version, X.Y and latest tags only for the newest release, with OCI labels and provenance', () => {
  const w = code('.github/workflows/docker.yml');
  const job = w.slice(w.indexOf('\n  relay-publish:'));
  assert.match(job, /if: github\.event_name == 'workflow_dispatch'/);
  assert.match(job, /needs: \[gate, relay-test\]/);
  assert.match(job, /platforms: linux\/amd64,linux\/arm64/);
  assert.match(job, /tags="\$image:\$ver"/, 'the exact version, always');
  assert.match(job, /\*-\*\) echo "\$ver is a pre-release/, 'pre-releases get their version only');
  assert.match(job, /ls-remote --tags --refs origin 'refs\/tags\/v\*'/, 'compared with the release tags');
  assert.match(job, /tail -n1\)" = "\$ver" \]; then\n\s+tags="\$tags"\$'\\n'"\$image:latest"/, 'latest only for the newest');
  assert.match(job, /tags: \$\{\{ steps\.meta\.outputs\.tags \}\}/);
  for (const l of ['source', 'version', 'licenses', 'description', 'revision']) assert.match(job, new RegExp(`org\\.opencontainers\\.image\\.${l}=`), l);
  assert.match(job, /provenance: mode=max/); assert.match(job, /sbom: true/);
  attested(job);
  const d = code('relay/Dockerfile');
  assert.match(d, /^FROM scratch$/m); assert.match(d, /^USER 65532:65532$/m);
  assert.match(d, /^EXPOSE 8080$/m, 'the relay only: metrics are not exposed');
  assert.doesNotMatch(d, /RELAY_METRICS/, 'metrics stay off in the image; the Compose file that wants them sets them');
});

// relay-release.yml: archives for every platform, checksums, provenance; write permissions only in the job that needs them.
test('the relay binaries: archives for many platforms, SHA256SUMS and a provenance attestation', () => {
  const w = code('.github/workflows/relay-release.yml');
  assert.match(w, /^permissions:\n {2}contents: read\n/m);
  const job = w.slice(w.indexOf('\n  binaries:'));
  for (const p of ['contents: write', 'id-token: write', 'attestations: write']) assert.match(job, new RegExp(p));
  for (const t of ['linux/amd64', 'linux/arm64', 'linux/arm/6', 'linux/arm/7', 'linux/riscv64', 'darwin/arm64', 'windows/amd64', 'freebsd/amd64', 'openbsd/arm64', 'netbsd/amd64'])
    assert.ok(job.includes(t), t);
  assert.match(job, /CGO_ENABLED=0 [^\n]*go build -trimpath -buildvcs=false/);
  assert.match(job, /-buildid= -X main\.version=\$ver/);
  assert.match(job, /zip -q -X/); assert.match(job, /gzip -n/);
  assert.match(job, /cp \.\.\/LICENSE/); assert.match(job, /HOSTING\.md/);
  assert.match(job, /sha256sum tubes-relay-\* > SHA256SUMS/);
  assert.match(read('.github/workflows/relay-release.yml'), /uses: actions\/attest-build-provenance@[0-9a-f]{40} # v\d/);
  assert.match(read('.github/workflows/auto-release.yml'), /gh workflow run relay-release\.yml [^\n]*-f tag=/);
});

test('the image: pinned base, locked dependencies, only what the servers need, not root', () => {
  const d = code('docker/Dockerfile');
  assert.match(d, /^FROM node:\d+-slim@sha256:[0-9a-f]{64}$/m, 'the base is pinned by digest');
  const nodeMajor = /FROM node:(\d+)/.exec(d)[1];
  for (const m of read('.github/workflows/ci.yml').matchAll(/node-version: (\d+)/g)) assert.equal(m[1], nodeMajor, 'the Node major CI tests on');
  assert.match(d, /npm ci\b/); assert.doesNotMatch(d, /npm install\b/);
  assert.ok(d.indexOf('COPY package.json package-lock.json') < d.indexOf('npm ci') && d.indexOf('npm ci') < d.indexOf('COPY src'), 'dependencies are their own layer');
  assert.doesNotMatch(d, /^COPY \. /m, 'not the whole repository');
  assert.doesNotMatch(d, /chown -R/, 'no second copy of every file just to change its owner');
  assert.match(d, /^USER node$/m);
  const ig = read('.dockerignore').split('\n').filter((l) => l && !l.startsWith('#'));
  assert.equal(ig[0], '*', 'the build context is an allow-list');
  for (const m of d.matchAll(/^COPY (?:--\S+ )*(\S+)/gm)) if (m[1] !== 'package.json') assert.ok(ig.includes('!' + m[1]) || ig.includes('!' + m[1] + '/'), `${m[1]} is let into the context`);
});

test('the registry check runs a relay built from the base branch, never from the pull request', () => {
  const w = code('.github/workflows/ci.yml');
  const job = w.slice(w.indexOf('\n  registry:'), w.indexOf('\n  test:'));
  assert.match(job, /git worktree add --detach "\$RUNNER_TEMP\/base" HEAD\^1/, 'the base is checked out apart');
  assert.match(job, /go-version-file: \$\{\{ runner\.temp \}\}\/base\/relay\/go\.mod/, 'its Go version comes from the base');
  assert.match(job, /cd "\$RUNNER_TEMP\/base\/relay" && go build/, 'built there');
  assert.doesNotMatch(job, /cd relay && go build|go-version-file: relay\//, 'not from the pull request');
  assert.match(job, /GOWORK: 'off'/);
  // The protections that were there stay: PR data only through env, output fenced from workflow commands.
  assert.match(job, /::stop-commands::\$stop/);
  assert.match(job, /FILES: \$\{\{ steps\.files\.outputs\.files \}\}/);
  assert.doesNotMatch(job, /run:[^\n]*\$\{\{/, 'no expressions inside run scripts');
  // The weekly liveness pull request: only its stamps may change, and then the files are checked offline.
  assert.match(job, /HEAD_REF" = federation-liveness/);
  assert.match(job, /jq -cS "\$strip" "\$f"/);
  assert.match(job, /how=\(--offline\); else how=\(--base HEAD\^1\)/);
});

// Actions runs `run:` with bash -e, which set -uo pipefail does not undo: `out=$(cmd); code=$?` would end the step at
// the first failing file, before printing why (or, weekly, at the first silent server).
test('the registry checks survive a failing file', () => {
  for (const f of ['ci.yml', 'federation-liveness.yml']) {
    const w = code('.github/workflows/' + f);
    assert.doesNotMatch(w, /out=\$\([^\n]*\); code=\$\?/, f);
    assert.match(w, /code=0; out=\$\("\$RUNNER_TEMP\/relay" check-registry [^\n]*\) \|\| code=\$\?/, f);
  }
});

test('the entrypoint: both modes, a token unless told otherwise, and the servers run directly', () => {
  const e = code('docker/docker-entrypoint.sh');
  assert.match(e, /browser\|headless/);
  assert.match(e, /SOT_MCP_TOKEN=\$\(node -e/, 'makes a token when none is given');
  assert.match(e, /MCP_NO_TOKEN/, 'and can be told not to');
  assert.match(e, /start node scripts\/dev\.js --host 0\.0\.0\.0 --port 8080/);
  assert.match(e, /start node scripts\/mcp\.js --browser/);
  assert.doesNotMatch(e, /npm run/);
  // Every file the image's servers load at start is in the image.
  for (const f of ['scripts/mcp.js', 'scripts/dev.js', 'tests/harness.js', 'scripts/lib/page.js']) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});

// relay/docker-compose.yml: the whole server from a checkout (docs/HOSTING.md, "From the repo"), also through a remote
// Docker context, where bind mounts would name the server's files: named volumes and inline configs only, the image
// built from relay/ itself, every setting from .env, certbot without questions, metrics never published.
test('the relay’s Compose file: built from relay/, named volumes only, certbot non-interactive, metrics unpublished', () => {
  const y = code('relay/docker-compose.yml');
  // A versioned tag by default (dev for a checkout build); latest only when RELAY_VERSION asks for it.
  assert.match(y, /^ {4}image: \$\{RELAY_IMAGE:-ghcr\.io\/fjaeckel\/seriesoftubes-relay:\$\{RELAY_VERSION:-dev\}\}\n {4}build:\n {6}context: \.\n/m);
  assert.doesNotMatch(y, /seriesoftubes-relay:latest/);
  // Hardening: no new privileges anywhere, no capabilities but certbot's few, the relay's filesystem read-only.
  const svc = (n) => { const i = y.indexOf(`\n  ${n}:\n`); assert.ok(i >= 0, n); const rest = y.slice(i + 1); const j = rest.search(/\n {2}\w+:\n|\n\S/); return rest.slice(0, j < 0 ? undefined : j); };
  for (const n of ['relay', 'certbot', 'toolbox']) {
    assert.match(svc(n), /security_opt: \["no-new-privileges:true"\]/, `${n}: no-new-privileges`);
    assert.match(svc(n), /cap_drop: \[ALL\]/, `${n}: capabilities dropped`);
  }
  assert.match(svc('relay'), /read_only: true\n\s+tmpfs: \/tmp\n/);
  assert.doesNotMatch(svc('relay'), /cap_add/);
  assert.match(svc('certbot'), /cap_add: \[NET_BIND_SERVICE, CHOWN, DAC_OVERRIDE, FOWNER\]/);
  assert.match(y, /command: \["up"\]/);
  assert.match(code('relay/Dockerfile'), /^CMD \["up"\]$/m, 'the image sets up and serves by default');
  // Volumes: named, declared at the top level; no host paths, no bind mounts.
  const top = y.slice(y.indexOf('\nvolumes:\n'));
  const named = [...top.slice(0, top.indexOf('\nconfigs:')).matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
  assert.deepEqual(named.sort(), ['letsencrypt_certs', 'relay_certs', 'relay_data']);
  const mounts = [...y.matchAll(/^\s+- ([^\s"]+):(\/\S*)$/gm)];
  assert.ok(mounts.length >= 5, 'the mounts are found');
  for (const m of mounts) assert.ok(named.includes(m[1]), `${m[0].trim()} is a named volume`);
  assert.doesNotMatch(y, /type: bind|^\s+- \.{0,2}\/|^\s+- ~/m, 'no bind mounts');
  assert.match(y, /- relay_certs:\/certs:ro/, 'the relay only reads the certificates');
  // Required settings fail clearly.
  assert.match(y, /\$\{RELAY_DOMAIN:\?set RELAY_DOMAIN in \.env\}/);
  assert.match(y, /\$\{LETSENCRYPT_EMAIL:\?set LETSENCRYPT_EMAIL in \.env/);
  // The relay serves TLS itself; metrics stay on the Compose network.
  assert.match(y, /- "\$\{RELAY_HTTPS_PORT:-443\}:8443"/);
  assert.match(y, /RELAY_TLS_CERT: \/certs\/fullchain\.pem/);
  for (const m of y.matchAll(/^\s+- "([^"]+)"$/gm)) assert.doesNotMatch(m[1], /9100/, 'metrics are not published');
  assert.match(read('relay/docker-compose.yml'), /# - "127\.0\.0\.1:9100:9100"/, 'publishing them to loopback is shown, commented');
  // certbot: issues by itself, never asks, renews every 12 hours, hands the pair over atomically as the relay's user.
  const run = y.slice(y.indexOf('certbot-run:'), y.indexOf('certbot-hook:\n    content'));
  assert.match(run, /certbot certonly --standalone --non-interactive --agree-tos -m "\$\$EMAIL"/);
  assert.match(run, /--staging/); assert.match(run, /certbot renew --standalone/); assert.match(run, /pause 12h/);
  const hook = y.slice(y.indexOf('certbot-hook:\n    content'));
  assert.match(hook, /chown 65532:65532/);
  assert.ok(hook.indexOf('mv /certs/.privkey.pem.new') > hook.indexOf('chown') && hook.indexOf('mv /certs/.fullchain.pem.new') > hook.indexOf('mv /certs/.privkey.pem.new'));
  // Every setting is in .env.example; .env is never committed and never sent into the image.
  const env = read('relay/.env.example');
  for (const v of new Set([...y.matchAll(/\$\{(\w+)/g)].map((m) => m[1]))) assert.match(env, new RegExp(`^(# )?${v}=`, 'm'), `${v} in .env.example`);
  assert.match(env, /subscriber agreement/);
  assert.ok(read('.gitignore').split('\n').includes('/relay/.env'));
  const ign = read('relay/.dockerignore').split('\n');
  for (const p of ['**/.env', '**/*.key', '**/*.pem', '**/*.tar.gz', '**/relay-data', '**/relay-lan']) assert.ok(ign.includes(p), `${p} never sent into the build`);
});

// relay/.env.example: what every server needs, then its description, then the rest commented out under "Advanced", so
// a copy of the file founds a server. A second node sets RELAY_JOIN only: its nodes come from the registry.
test('the relay’s .env.example: required, your server, and the advanced settings commented out', () => {
  const env = read('relay/.env.example');
  const y = code('relay/docker-compose.yml');
  const at = (h) => { const i = env.indexOf(`# --- ${h}`); assert.ok(i >= 0, h); return i; };
  const req = at('Required'), srv = at('Your server'), adv = at('Advanced (optional)');
  assert.ok(req < srv && srv < adv, 'in that order');
  const set = (part) => [...part.matchAll(/^(\w+)=/gm)].map((m) => m[1]);
  const off = (part) => [...part.matchAll(/^# (\w+)=/gm)].map((m) => m[1]);
  assert.deepEqual(set(env.slice(req, srv)), ['RELAY_DOMAIN', 'LETSENCRYPT_EMAIL']);
  assert.deepEqual(set(env.slice(srv, adv)), ['RELAY_NAME', 'RELAY_SYNC', 'RELAY_LANGS', 'RELAY_DESC']);
  assert.deepEqual(set(env.slice(adv)), [], 'nothing advanced is set');
  // Required values are empty, so Compose (:?) or relay up refuses to start until they are filled in.
  for (const v of ['RELAY_DOMAIN', 'LETSENCRYPT_EMAIL', 'RELAY_NAME']) assert.match(env, new RegExp(`^${v}=$`, 'm'), `${v} empty`);
  const advanced = off(env.slice(adv));
  for (const v of ['RELAY_JOIN', 'RELAY_JOIN_FROM', 'RELAY_REGISTRY', 'RELAY_NOTIFY_URL', 'RELAY_IMAGE', 'RELAY_VERSION', 'CERTBOT_IMAGE',
    'RELAY_HTTPS_PORT', 'RELAY_HTTP_PORT', 'RELAY_METRICS', 'RELAY_URL', 'RELAY_LOG_JSON', 'CERTBOT_STAGING']) assert.ok(advanced.includes(v), `${v} under Advanced`);
  // Every variable Compose reads is in the file, and every one there is read.
  const used = new Set([...y.matchAll(/\$\{(\w+)/g)].map((m) => m[1]));
  assert.deepEqual([...new Set([...set(env), ...off(env)])].sort(), [...used].sort());
  // Joining: the registry gives the nodes; RELAY_JOIN_FROM is for servers not in it; a notice per release.
  const a = env.slice(adv);
  assert.match(a.slice(0, a.indexOf('# RELAY_JOIN=')), /servers\.json/, 'RELAY_JOIN explains the registry');
  assert.match(a, /not in the list \(new, unlisted, private or on a LAN\)/);
  assert.match(a, /ntfy/);
  for (const v of ['RELAY_JOIN', 'RELAY_JOIN_FROM', 'RELAY_REGISTRY']) assert.match(y, new RegExp(`${v}: \\$\\{${v}:-\\}`), `${v} passed through, empty by default`);
});
})();

// ─── gpu-bench ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The GPU benchmark's panel (scripts/lib/gpu-bench-client.js): one trial must never reach into the next. A day the route
// worker is still routing lands on the save it was routed for, a pan's frame callback stops with its trial, every
// trial starts from the same random numbers, and the table says which map really drew each run.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const CLIENT = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'lib', 'gpu-bench-client.js'), 'utf8');

function open(cfg = {}) {
  const h = load({ seed: 777 });
  h.ev(`window.__BENCH__=${lit({ expose: true, secs: 0.15, warm: 0, settleMs: 300, ...cfg })};`);
  h.ev(CLIENT);
  h.ev(`__bench.setSave(${lit(SAVE)});save=()=>{};`);
  return h;
}

test('the table says which map drew each run, and what each column measures', () => {
  const { ev } = open();
  const md = ev(`(()=>{const m=(drawn,gl,flat,gpu)=>({fps:60,p95:17,drawMs:1,drawn,glFrames:gl,flatFrames:flat,gpuMs:gpu});
    const res={'2d':{'x1-mid':m('2d',0,300,null)},gl:{'x1-mid':m('mixed',12,288,0.8)}};
    return __bench.table(res,{gpu:'stub',ua:'ua',w:1,h:1,dpr:1,hz:60,cores:1,save:'s',reps:1});})()`);
  assert.match(md, /WebGL GPU/, 'a GPU column when the card timed its frames');
  assert.match(md, /CPU time on the main thread/, 'draw() is said to be CPU time');
  assert.match(md, /Not drawn by the map they name: Map at x1 \(zoom 1\.4\) \(WebGL: 288 frames in 2D/, 'a run that fell back to 2D is flagged');
  const merged = JSON.parse(ev(`JSON.stringify(__bench.merge([{fps:50,drawn:'gl',hidden:false,slow:[1]},{fps:70,drawn:'gl',hidden:true,slow:[2]},{fps:60,drawn:'2d',hidden:false,slow:[]}]))`));
  assert.deepEqual(merged, { fps: 60, drawn: 'gl+2d', hidden: true, slow: [1, 2], runs: 3 });
});
})();

// ─── gpu-bench-server ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// npm run bench:gpu serves the game on this machine: only its own page may talk to it (no other site in the
// browser, no DNS rebinding), and what it prints or writes holds no terminal control characters.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

const { until, freePort, kill } = require('./net');

const ROOT = path.join(__dirname, '..');

function req(port, { method = 'GET', p = '/', host, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { host: host || `localhost:${port}`, ...headers } }, (res) => {
      let d = ''; res.on('data', (c) => { d += c; }); res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    r.on('error', reject); if (body !== undefined) r.write(body); r.end();
  });
}

test('the benchmark server answers only its own page', async (t) => {
  const port = await freePort(), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-')), 'out.md');
  const srv = spawn(process.execPath, [path.join(ROOT, 'scripts', 'gpu-bench.js'), '--port', String(port), '--host', '127.0.0.1', '--out', out], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; srv.stdout.on('data', (c) => { log += c; }); srv.stderr.on('data', (c) => { log += c; });
  t.after(() => kill(srv));
  await until(() => /Ctrl\+C|Error/.test(log) || srv.exitCode !== null);
  assert.match(log, /Ctrl\+C/, 'the server started');

  // DNS rebinding: a request for another host name gets nothing.
  assert.equal((await req(port, { p: '/__bench/save.json', host: `evil.example:${port}` })).status, 421);
  assert.equal((await req(port, { p: '/__bench/save.json' })).status, 200);

  // A POST from another site, or with no origin at all, is refused and writes nothing.
  const md = 'ok\u001b]52;c;Zm9v\u0007\u001b[2Jdone';
  const post = (origin) => req(port, { method: 'POST', p: '/__bench/results', headers: { 'content-type': 'text/plain', ...(origin ? { origin } : {}) }, body: JSON.stringify({ md }) });
  assert.equal((await post('https://evil.example')).status, 403);
  assert.equal((await post(null)).status, 403);
  assert.equal(fs.existsSync(out), false);

  // Its own page may send results; control characters are dropped before printing and writing.
  assert.equal((await post(`http://localhost:${port}`)).status, 204);
  const written = fs.readFileSync(out, 'utf8');
  assert.match(written, /^ok\]52;c;Zm9v\[2Jdone/);
  assert.doesNotMatch(written + log, /[\u001b\u0007]/);

  // A malformed address is a plain 400: no stack trace or paths in the answer.
  const bad = await req(port, { p: '/%E0' });
  assert.equal(bad.status, 400); assert.equal(bad.body, '');
});
})();

// ─── mcp ───────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The MCP server (scripts/mcp.js): an AI client plays, inspects and debugs the game through typed tools. Over stdio
// here; tests/tooling.test.js has the HTTP transport.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createSession, TOOLS } = require('../scripts/lib/mcp-game');

const tools = (s) => (name, args = {}) => TOOLS.find((t) => t.name === name).run(s, args);

test('speaks MCP over stdio: initialize, list tools, call one, and errors as errors', async () => {
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'scripts', 'mcp.js')], { stdio: ['pipe', 'pipe', 'pipe'] });
  const lines = [];
  let buf = '';
  const waiters = [];
  child.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { lines.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); waiters.splice(0).forEach((w) => w()); } });
  const ask = async (msg) => {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
    if (msg.id === undefined) return null;
    const found = () => lines.find((l) => l.id === msg.id);
    while (!found()) await new Promise((r) => waiters.push(r));
    return found();
  };
  try {
    const init = await ask({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.equal(init.result.serverInfo.name, 'seriesoftubes');
    assert.ok(init.result.capabilities.tools);
    assert.equal((await ask({ id: 9, method: 'initialize', params: { protocolVersion: '1999-01-01', capabilities: {}, clientInfo: { name: 'test', version: '1' } } })).result.protocolVersion, '2025-11-25', 'an unknown version gets the newest');
    await ask({ method: 'notifications/initialized' });
    const list = await ask({ id: 2, method: 'tools/list' });
    const names = list.result.tools.map((t) => t.name);
    for (const n of ['new_game', 'load_save', 'export_save', 'status', 'advance', 'network', 'city', 'find', 'traceroute', 'peering_check', 'hot_spots', 'actions', 'act', 'screen', 'panel', 'click', 'open_link', 'schema', 'catalog', 'state', 'results', 'ui']) assert.ok(names.includes(n), n);
    assert.ok(list.result.tools.every((t) => t.description && t.inputSchema && t.inputSchema.type === 'object'));
    const st = await ask({ id: 3, method: 'tools/call', params: { name: 'status', arguments: {} } });
    assert.equal(st.result.isError, undefined);
    assert.equal(JSON.parse(st.result.content[0].text).home, 'Frankfurt', 'a game is loaded from the start');
    const bad = await ask({ id: 4, method: 'tools/call', params: { name: 'network', arguments: { network: 'no such thing at all' } } });
    assert.equal(bad.result.isError, true);
    assert.match(bad.result.content[0].text, /No network matches/);
    assert.equal((await ask({ id: 5, method: 'tools/call', params: { name: 'nope' } })).error.code, -32602);
    assert.equal((await ask({ id: 6, method: 'resources/list' })).error.code, -32601);
    assert.equal(lines.filter((l) => l.id === undefined).length, 0, 'notifications get no answer');
  } finally {
    child.kill();
  }
});

test('plays like a player: buy, answer the quote by its button, and run time forward', () => {
  const s = createSession(), T = tools(s);
  T('new_game', { city: 'fra', name: 'Test Tubes', seed: 7 });
  T('act', { action: 'launchBB', args: { city: 'fra' } });
  const tr = T('act', { action: 'buyTransit', args: { city: 'fra', net: 'cog', tier: 1 } });
  assert.ok(tr.toasts.some((t) => /Cogentle transit is live/.test(t)));
  const ix = T('act', { action: 'buyIx', args: { city: 'fra', tier: 1 } });
  assert.equal(ix.screen.where, 'modal', 'the DE-KICKS quote opens');
  const sign = ix.screen.buttons.find((b) => b.act === 'dkAccept');
  assert.ok(sign, 'with a Sign button');
  assert.throws(() => T('advance', { days: 1 }), /window is open/, 'no days pass behind an open window');
  const signed = T('click', { button: sign.n });
  assert.ok(signed.toasts.some((t) => /Port up at DE-KICKS/.test(t)));
  assert.equal(T('city', { city: 'fra' }).exchanges.find((x) => x.id === 'fra').yourPort, true);
  const a = T('advance', { days: 30 });
  assert.equal(a.daysRun, 30);
  assert.equal(T('status').day, 30);
  assert.ok(a.log.length > 0 && a.timing.totalMs > 0);
  // links go through the game's own build window
  const w = T('open_link', { from: 'fra', to: 'Amsterdam' });
  const b100 = w.screen.buttons.find((b) => b.act === 'buildLink' && b.args.tier === 1);
  T('click', { button: b100.n });
  assert.ok(T('status').pops.includes('Amsterdam'));
  assert.deepEqual(s.errors(), []);
});

test('reads the world and the network: networks, cities, search, traceroute, peering and hot spots', () => {
  const s = createSession(), T = tools(s);
  T('act', { action: 'launchBB', args: { city: 'fra' } });
  T('act', { action: 'buyTransit', args: { city: 'fra', net: 'cog', tier: 1 } });
  const dt = T('network', { network: 'Doitsche' });
  assert.equal(dt.type, 'Tier 1');
  assert.equal(dt.neededForTier1, true);
  assert.match(dt.you.howToPeer, /Paid peering only/);
  assert.equal(T('network', { network: '3203' }).id, 'dtk', 'by ASN too');
  const ams = T('city', { city: 'Amsterdam' });
  assert.ok(ams.exchanges.length >= 2 && ams.transit.length > 3);
  assert.deepEqual(ams.transit.map((x) => x.perGbps), ams.transit.map((x) => x.perGbps).slice().sort((x, y) => x - y), 'cheapest transit first');
  assert.ok(T('find', { query: 'marea' }).cables.length >= 1);
  assert.ok(T('find', { query: 'kicks', kind: 'exchange' }).exchanges.some((x) => x.id === 'fra'));
  const t = T('traceroute', { from: 'Frankfurt', to: 'ggl' });
  assert.match(t.text, /traceroute to www\.goggle/);
  assert.equal(t.asPath[1], 714, 'out through Cogentle');
  assert.throws(() => T('traceroute', { from: 'Tokyo', to: 'ggl' }), /no POP in Tokyo/);
  const p = T('peering_check', { network: 'nfx' });
  assert.ok(p.checks.some((c) => c.via === 'pni' && c.ok === false && /Gbps/.test(c.why)));
  const h = T('hot_spots', { limit: 3 });
  assert.equal(h.transitPorts[0].carrier, 'Cogentle');
  assert.ok(h.biggestTrafficStillOnTransit.length > 0);
  const st = T('status');
  assert.match(st.whyNotTier1, /you buy transit/);
  assert.ok(st.monthly.costBy.transit > 0);
  assert.deepEqual(s.errors(), []);
});

test('a Wholesale game: founded next to a public exchange, it is upgraded and renamed by its id', () => {
  const s = createSession(), T = tools(s), ev = (x) => s.game.ev(x);
  assert.deepEqual(TOOLS.find((t) => t.name === 'new_game').inputSchema.properties.mods.items.enum, JSON.parse(ev('JSON.stringify(GAME_MODS)')));
  assert.throws(() => T('new_game', { preset: 'sandbox', mods: ['wholesale'] }), /not of the sandbox/);
  assert.throws(() => T('new_game', { mods: ['nope'] }), /mods is a list of/);
  T('new_game', { city: 'fra', seed: 7, mods: ['wholesale'] });
  assert.equal(ev('txOn()'), true);
  ev('S.cash=1e7;S.lvl=3');
  const f = T('act', { action: 'foundIx', args: { city: 'fra' } });
  assert.equal(f.outcome, 'applied');
  assert.deepEqual(Object.keys(T('state', { path: 'myIx' })), ['fra~you'], 'next to DE-KICKS, keyed fra~you');
  assert.equal(T('city', { city: 'fra' }).exchanges.find((x) => x.yours).id, 'fra~you', 'the city read names it');
  assert.equal(T('act', { action: 'myIxUp', args: { city: 'fra~you' }, dryRun: true }).quote.setup, 60000);
  assert.equal(T('act', { action: 'myIxUp', args: { city: 'fra~you' } }).outcome, 'applied');
  assert.equal(T('state', { path: 'myIx.fra~you.fab' }), 1);
  assert.equal(T('act', { action: 'ixRenameGo', args: { city: 'fra~you', name: 'Tubes Exchange' } }).outcome, 'applied');
  assert.equal(T('state', { path: 'myIx.fra~you.name' }), 'Tubes Exchange');
  assert.equal(T('state', { path: 'myIx.fra' }), null, 'nothing under the bare city');
  assert.throws(() => T('act', { action: 'myIxUp', args: { city: 'ams~you' } }), /ixId/, 'an exchange you do not run');
  assert.ok(T('status').tier1, 'status has the Tier 1 block in a Wholesale game');
  assert.deepEqual(s.errors(), []);
});

test('saves go out and come back, and a bug report save loads as the game loads it', () => {
  const s = createSession(), T = tools(s);
  T('act', { action: 'launchBB', args: { city: 'fra' } });
  T('advance', { days: 12 });
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-mcp-')), 'save.json');
  const out = T('export_save', { path: file });
  assert.ok(out.bytes > 1000);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(j.app, 'series-of-tubes');
  assert.match(j.version, /^\d+\.\d+\.\d+$/, 'stamped with the version, like a real export');
  const cash = T('status').cash;
  T('new_game', { city: 'nyc' });
  const back = T('load_save', { path: file });
  assert.equal(back.day, 12);
  assert.equal(back.cash, cash);
  assert.throws(() => T('load_save', { json: '{"nope":1}' }), /does not look like/);
  assert.throws(() => T('load_save', {}), /either path or json/);
  // the big benchmark network, as a stand-in for a player's late-game save
  const big = T('load_save', { path: path.join(__dirname, 'fixtures', 'big-network.json') });
  assert.equal(big.name, 'Shinternet');
  assert.ok(T('hot_spots', { limit: 2 }).transitPorts.length === 2);
  assert.deepEqual(s.errors(), []);
});

test('only game actions: files, slots, settings and the clock stay out of reach', () => {
  const s = createSession(), T = tools(s);
  const acts = T('actions');
  assert.ok(acts.includes('buyTransit(city,net,tier,term?)'), 'with their arguments');
  assert.ok(acts.includes('pni(city,net,tier)'));
  for (const no of ['slotDel', 'exportSave', 'importPick', 'langSet', 'speed', 'resetAsk']) assert.ok(!acts.some((a) => a.split('(')[0] === no), no);
  assert.throws(() => T('act', { action: 'slotDelGo' }), /not available/);
  assert.throws(() => T('act', { action: 'speed', args: { s: 4 } }), /use advance/);
  assert.throws(() => T('act', { action: 'noSuchThing' }), /no action/);
  assert.throws(() => T('click', { button: 99 }), /No button 99/);
});
test('a running clock: days pass on their own, advance is refused and wait reads them', async () => {
  const s = createSession({ clock: 'realtime', paceMs: 30 }), T = tools(s);
  try {
    assert.equal(T('schema', { section: 'mode' }).clock, 'realtime');
    assert.match(T('schema', { section: 'clock' }), /runs on its own/);
    assert.throws(() => T('advance', { days: 1 }), /use wait/);
    const w = await T('wait', { days: 3, maxSeconds: 10 });
    assert.ok(w.daysRun >= 3, `three days passed by themselves (${w.daysRun})`);
    assert.equal(w.stoppedBecause, null);
    assert.ok(Array.isArray(w.log) && typeof w.cashChange === 'number');
    assert.deepEqual(s.errors(), []);
  } finally { s.close(); }
  // The agent's clock stands still between calls, and wait says to use advance.
  const s2 = createSession(), T2 = tools(s2);
  const d0 = T2('status').day;
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(T2('status').day, d0);
  await assert.rejects(T2('wait', { days: 1 }), /use advance/);
});


// Scrub Shift through the MCP tools: a fight stops advance and wait, advance past one hands it over with a grade, and on a
// running clock the War Room runs in real time, never a pace's worth of seconds a tick.
const SCRUB = `beginGame('Scrubbers','fra',{mode:'normal',preset:'oncall',rules:{mods:['scrubshift']}});if(UI.pendGame)ACT.pitchSkip();closeModal();UI.speed=0;
  S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;S.stats.wrQ=1;
  for(const c of ['ams','lon'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','fra']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal();
  for(const c of ['fra','ams','lon'])ACT.launchBB({city:c});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'ams',net:'tng',tier:1});ACT.buyTransit({city:'lon',net:'tly',tier:1});
  S.day=60;compute();`;
// An attack the next day's routing opens a fight for.
const QUEUE = "(()=>{const a={id:'x1',city:'lon',tgt:'bb:lon',vec:'ntp',gbps:1,start:S.day,until:S.day+3,bh:false,carpet:false};wrNewAttack(a);S.ev.ddos=a;})()";

test('Scrub Shift: advance stops when a fight opens, and advance past it hands it to the night shift with a grade', () => {
  const s = createSession(), T = tools(s), ev = (x) => s.game.ev(x);
  ev(SCRUB); ev(QUEUE);
  const a = T('advance', { days: 10 });
  assert.equal(a.daysRun, 1);
  assert.match(a.stoppedBecause, /fight opened/);
  assert.equal(a.warRoom.open.fights[0].id, 'x1');
  const b = T('advance', { days: 1 });
  assert.equal(b.warRoom.handedOver[0].id, 'x1');
  assert.match(b.warRoom.handedOver[0].grade, /^[SABCF]$/);
  assert.deepEqual(s.errors(), []);
});

test('Scrub Shift on a running clock: the War Room runs in real time, unpaused, and wait stops when a fight opens', async () => {
  const s = createSession({ clock: 'realtime', paceMs: 10 }), T = tools(s), ev = (x) => s.game.ev(x);
  try {
    ev(SCRUB); ev(QUEUE);
    const w = await T('wait', { days: 30, maxSeconds: 20 });
    assert.match(String(w.stoppedBecause), /fight opened/);
    ev('S.wr.pz=true;S.wr.f[0].at.nx=1e9');
    const t0 = ev('wrFight().t'), d0 = ev('S.day');
    await new Promise((r) => setTimeout(r, 1600));
    const t1 = ev('wrFight().t');
    assert.ok(t1 - t0 >= 1 && t1 - t0 <= 3, `about a war-room second per second (${t1 - t0} in 1.6 s)`);
    assert.equal(ev('S.day'), d0, 'the days hold');
    assert.throws(() => T('act', { action: 'wrSpeed', args: { v: 4 } }), /not available|War Room clock/);
    assert.deepEqual(s.errors(), []);
  } finally { s.close(); }
});
})();

// ─── mcp-commands ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The MCP server's act tool (the page's agent facade, src/agent/): typed, checked commands with
// outcomes and quotes, the raw reads (schema, catalog, state, results, ui), and screens beyond the side panel.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createSession, TOOLS, actArgs } = require('../scripts/lib/mcp-game');
const { load } = require('./harness');

const tools = (s) => (name, args = {}) => TOOLS.find((t) => t.name === name).run(s, args);
const BIG = path.join(__dirname, 'fixtures', 'big-network.json');
// A sandbox network (money and every level, nothing breaks) with a POP in each city, broadband and transit at home.
function sandbox({ city = 'fra', pops = ['ams'], seed = 7 } = {}) {
  const s = createSession(), T = tools(s), ev = (x) => s.game.ev(x);
  T('new_game', { city, preset: 'sandbox', seed, name: 'Probe' });
  T('act', { action: 'launchBB', args: { city } });
  T('act', { action: 'buyTransit', args: { city, net: 'cog', tier: 1 } });
  for (const c of pops) T('act', { action: 'buildLink', args: { a: city, b: c, tier: 1 } });
  return { s, T, ev };
}
const act = (T, action, args, dryRun) => T('act', { action, args, dryRun });

test('every action in the game is in exactly one class, so a new one forces a decision', () => {
  const { s, ev } = sandbox({ pops: [] });
  const c = s.call('classes');
  const all = [...c.game, ...c.view, ...c.draft, ...c.session, ...c.denied];
  const acts = ev('JSON.stringify(Object.keys(ACT).sort())');
  assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i), [], 'no action in two classes');
  assert.deepEqual(JSON.parse(acts).filter((x) => !all.includes(x)), [], 'every action is classified');
  assert.deepEqual(all.filter((x) => !JSON.parse(acts).includes(x)), [], 'every classified action exists');
  // Every argument domain resolves, and the tools' fixed vocabularies are the game's.
  const bad = ev(`(()=>{const out=[];
    for(const [n,s] of Object.entries({...API_CMD,...API_VIEW,...API_SESSION}))
      for(const [nm,d] of (s.args||[])) if(!['string','boolean','integer'].includes(d)&&!API_DOMAINS[d]) out.push(n+'.'+nm+': no domain '+d);
    for(const [n,d] of Object.entries(API_DOMAINS)) if(d.table&&!API_TABLES[d.table]&&!(d.table in API_MADE)) out.push('domain '+n+': no table '+d.table);
    return JSON.stringify(out);})()`);
  assert.deepEqual(JSON.parse(bad), []);
  assert.deepEqual(TOOLS.find((t) => t.name === 'new_game').inputSchema.properties.chaos.enum, JSON.parse(ev('JSON.stringify(Object.keys(CHAOS))')));
  assert.deepEqual(s.errors(), []);
});

test('every declared argument is one the action really reads', () => {
  const { s } = sandbox({ pops: [] });
  // Confirmations act passes itself; args the game's own buttons pass (the intern's auto, the sheets' modal flag).
  const injected = { cancelTransit: ['ok'], togglePrem: ['ok'], cancelPni: ['ok'], cancelIx: ['ok', 'sure'], peerPol: ['ok'], txPol: ['ok'], txDepeer: ['ok'], accept: ['auto'], utilityKit: ['modal'], utilityCaches: ['modal'] };
  // What each action destructures, from its source (in the page the actions are wrapped for puzzle mode).
  const reads = actArgs(), sch = TOOLS.find((t) => t.name === 'schema').run(s, {}), bad = [];
  for (const [n, c] of Object.entries({ ...sch.commands, ...sch.view, ...sch.session })) {
    const declared = c.args.map((a) => a.name), r = reads[n];
    if (!r) { if (declared.length && !c.opens && !['buildLink', 'orderDf', 'orderCable', 'decomGo', 'metricSet', 'traceRun', 'pzLinkTo', 'openVxc'].includes(n)) bad.push(`${n}: declares ${declared} but takes no {…}`); continue; }
    for (const x of r) if (!declared.includes(x) && !(injected[n] || []).includes(x)) bad.push(`${n} reads {${x}} but declares no such argument`);
    for (const d of declared) if (!r.includes(d) && !(injected[n] || []).includes(d) && !['buildLink', 'orderDf', 'orderCable', 'decomGo', 'metricSet', 'pzLinkTo', 'ixRenameGo'].includes(n)) bad.push(`${n} declares ${d} but does not read it`);
  }
  assert.deepEqual(bad, []);
});

test('the state and results references cover every field', () => {
  const s = createSession(), T = tools(s), ev = (x) => s.game.ev(x);
  const docs = T('schema', { section: 'state' }), rdoc = T('schema', { section: 'results' });
  for (const [label, setup] of [['a new game', () => {}], ['a scenario', () => T('act', { action: 'startScn', args: { id: 'stg' } })], ['the big network', () => T('load_save', { path: BIG })]]) {
    setup();
    assert.deepEqual(Object.keys(T('state')).filter((k) => !docs[k]), [], `${label}: every state field has a line in schema state`);
    assert.deepEqual(Object.keys(T('results')).filter((k) => !rdoc[k]), [], `${label}: every results field has a line in schema results`);
  }
  assert.deepEqual(JSON.parse(ev('JSON.stringify(Object.keys(emptyR()))')).filter((k) => !rdoc[k]), []);
});

test('typed text reaches the game: rename, RouteScript, the custom metric, traceroute', () => {
  const { s, T, ev } = sandbox();
  const r = act(T, 'renameGo', { name: 'Renamed Net' });
  assert.equal(r.outcome, 'applied');
  assert.equal(ev('S.name'), 'Renamed Net');
  for (let i = 0; i < 3; i++) act(T, 'coreUp');
  assert.equal(act(T, 'buyTE').outcome, 'applied');
  const chk = act(T, 'teCheck', { script: 'avoid transit for ggl' });
  assert.equal(chk.outcome, 'applied');
  assert.ok(chk.report.length > 10, 'the check comes back as a report');
  assert.equal(ev("$('modal').hidden"), true, 'and its window is closed');
  const dep = act(T, 'teDeploy', { script: 'avoid transit for ggl' });
  assert.equal(dep.outcome, 'applied');
  assert.equal(ev('S.te.script'), 'avoid transit for ggl', 'the script given is the one deployed');
  const l = ev('S.links[0].id');
  assert.equal(act(T, 'setMetric', { id: l, v: 'custom' }).outcome, 'applied');
  act(T, 'metricMode', { id: l, k: 'w' });
  assert.equal(act(T, 'metricSet', { id: l, v: '42' }).outcome, 'applied');
  assert.equal(ev(`JSON.stringify(Object.values(S.pairMet)[0])`), JSON.stringify({ k: 'w', v: 42 }));
  const t = act(T, 'traceRun', { from: 'fra', to: 'ggl' });
  assert.equal(t.outcome, 'applied');
  assert.match(t.report, /traceroute/);
  assert.deepEqual(s.errors(), []);
});

test('multi-step builds take their choices as arguments: waves, dark fiber, own cable, circuits, closing POPs', () => {
  const { s, T, ev } = sandbox({ city: 'lon', pops: [] });
  const w = act(T, 'buildLink', { a: 'lon', b: 'ams', tier: 1 });
  assert.equal(w.outcome, 'applied');
  assert.equal(ev("S.links.filter(l=>l.kind==='wave').length"), 1);
  assert.ok(ev('!!S.pops.ams'), 'the far end gets a POP');
  assert.equal(act(T, 'orderDf', { a: 'lon', b: 'par', source: 'lease', system: 'roadm' }).outcome, 'applied');
  assert.equal(ev("S.links.filter(l=>l.kind==='df').length"), 1);
  const cab = act(T, 'orderCable', { a: 'lon', b: 'nyc', design: 'standard' });
  assert.equal(cab.outcome, 'applied');
  assert.ok(cab.charged > 0, 'charged is what the cable cost');
  const fab = ev('Object.keys(FAB)[0]');
  act(T, 'buyNni', { city: 'lon', prov: fab, tier: 0 });
  act(T, 'buyNni', { city: 'ams', prov: fab, tier: 0 });
  assert.equal(act(T, 'buyVxc', { a: 'lon', b: 'ams', prov: fab, t: 0 }).outcome, 'applied');
  assert.equal(ev("S.links.filter(l=>l.kind==='vxc').length"), 1);
  assert.equal(act(T, 'decomGo', { cities: ['par'] }).outcome, 'applied');
  assert.ok(ev('!S.pops.par'));
  assert.deepEqual(s.errors(), []);
});

test('confirmations are given in one call; a click still arms them as in the game', () => {
  const { s, T, ev } = sandbox({ pops: ['ams', 'par'] });
  ev(`ACT.addSite({city:'ams'});S.scrubs.push({city:'fra',tier:0});
    S.biz.push({id:'b1',city:'fra',city2:null,reqs:[],name:'C',type:'dia',bw:10,rate:5,mood:100,since:0});
    S.pni.push({id:'p1',city:'fra',net:'lvl',tier:1,ready:S.day});spawnLoanOffer();compute()`);
  act(T, 'takeLoan', { id: ev('S.loanOffers[0].id') });
  const checks = [
    ['rmLink', { id: ev('S.links[0].id') }, 'S.links.length===1'], ['rmSite', { city: 'ams' }, '!S.pops.ams.site2'],
    ['rmScrub', { city: 'fra' }, 'S.scrubs.length===0'], ['dropBiz', { id: 'b1' }, 'S.biz.length===0'],
    ['repayLoan', { id: ev('S.loans[0].id') }, 'S.loans.length===0'], ['cancelPni', { id: 'p1' }, '!S.pni.length'],
    ['cancelTransit', { id: ev('S.transit[0].id') }, '!S.transit.length'],
  ];
  for (const [n, args, did] of checks) {
    assert.equal(act(T, n, args).outcome, 'applied', n);
    assert.equal(ev(did), true, `${n} really did it`);
  }
  const p = T('panel', { link: ev('S.links[0].id') });
  const rm = p.buttons.find((b) => b.act === 'rmLink');
  const c1 = T('click', { button: rm.n });
  assert.equal(ev('S.links.length'), 1, 'the first click only arms the button');
  const again = c1.screen.buttons.find((b) => b.act === 'rmLink');
  T('click', { button: again.n });
  assert.equal(ev('S.links.length'), 0, 'the second one removes the link');
  assert.deepEqual(s.errors(), []);
});

test('arguments are checked before anything runs, with what would fit', () => {
  const { s, T, ev } = sandbox({ pops: [] });
  const before = ev('JSON.stringify(S)');
  for (const [n, args, re] of [
    ['buyTransit', { city: 'fra', net: 'cog', tier: 9 }, /tier: 9 is not a portTier \(0\.\.\d\)/],
    ['buyTransit', { city: 'fra', net: 'nope', tier: 1 }, /net: "nope" is not a netId \(see catalog NETS or find\)/],
    ['buildPop', { city: 'atlantis' }, /city: "atlantis" is not a cityId/],
    ['peerPol', { p: 'yolo' }, /p: "yolo" is not a peerPolicy \(one of open, selective, closed\)/],
    ['lagT', { id: 'x', d: 5 }, /d: 5 is not a step \(one of 1, -1\)/],
    ['buyTransit', { city: 'fra', net: 'cog' }, /tier is required/],
    ['buildPop', { city: 'ams', size: 3 }, /size is not an argument/],
  ]) assert.throws(() => act(T, n, args), re, n);
  assert.equal(ev('JSON.stringify(S)'), before, 'nothing ran');
  assert.throws(() => act(T, 'dash', {}, true), /only game commands/);
  assert.deepEqual(s.errors(), []);
});

test('the outcome says what happened', () => {
  const { s, T, ev } = sandbox({ pops: [] });
  assert.equal(act(T, 'buildPop', { city: 'ams' }).outcome, 'applied');
  assert.equal(act(T, 'buildPop', { city: 'ams' }).outcome, 'no_effect', 'a POP that is already there');
  assert.equal(act(T, 'setStandby', { id: 'nope', on: true }).outcome, 'no_effect', 'a wrong id');
  assert.equal(act(T, 'dash').outcome, 'shown');
  ev('closeModal();$("dash").hidden=true;S.cash=0');
  const r = act(T, 'buildPop', { city: 'nyc' });
  assert.equal(r.outcome, 'rejected');
  assert.ok(r.toasts.some((t) => /^bad: /.test(t)), 'with the game\'s words');
  ev('S.cash=1e9');
  const tr = act(T, 'buyTransit', { city: 'fra', net: 'ntt', tier: 1 });
  assert.equal(tr.charged, ev('PORT[1].setup'), 'charged is the price at the money gate');
  // A De-Kicks quote is a question: other game commands wait until it is answered or closed.
  const d = act(T, 'buyIx', { city: 'fra', tier: 1 });
  assert.equal(d.outcome, 'decision');
  assert.ok(d.decision.options.some((o) => o.command === 'dkAccept'));
  const wait = act(T, 'buildPop', { city: 'par' });
  assert.equal(wait.outcome, 'decision', 'blocked behind the question');
  assert.ok(!ev('S.pops.par'));
  // Each blocked command names the window and no more, so a batch of them stays short.
  const quote = act(T, 'buildPop', { city: 'par' }, true);
  assert.ok(quote.window && quote.reason.includes(quote.window), 'which window is in the way');
  assert.ok(JSON.stringify(quote).length < 500, 'without its text and buttons');
  assert.ok(T('screen').buttons.some((b) => b.act === 'dkAccept'), 'which screen still reads');
  assert.equal(act(T, 'dkAccept').outcome, 'applied', 'an option answers it');
  assert.equal(act(T, 'buildPop', { city: 'par' }).outcome, 'applied');
  // A sheet the agent opened itself is not a question, even with game commands on it.
  act(T, 'opsOpen');
  assert.equal(T('screen').question, false);
  assert.equal(act(T, 'buildPop', { city: 'lon' }).outcome, 'applied');
  ev('closeModal();S.lost=true');
  assert.equal(act(T, 'buildPop', { city: 'nyc' }).outcome, 'stopped');
  assert.deepEqual(s.errors(), []);
});

test('a command sends the screen back only when it changed since the agent last got it', () => {
  const { s, T } = sandbox({ pops: [] });
  const p = T('panel', { city: 'fra' });
  const far = act(T, 'buildPop', { city: 'ams' });
  assert.equal(far.outcome, 'applied');
  assert.equal(far.screen.unchanged, true, 'a POP elsewhere leaves Frankfurt\'s panel as it was');
  assert.ok(!far.screen.text && !far.screen.buttons);
  assert.ok(T('screen').text.length > 100, 'the screen tool always answers in full');
  // The numbers of the last full screen still work after an unchanged one.
  act(T, 'buildPop', { city: 'par' });
  const b = p.buttons.find((x) => x.act && !x.disabled && x.act !== 'closePanel');
  assert.equal(T('click', { button: b.n }).clicked, b.label);
  T('panel', { city: 'fra' });
  const here = act(T, 'launchBB', { city: 'fra' });
  assert.ok(!here.screen.unchanged && here.screen.text && here.screen.buttons.length, 'a change on it comes back whole');
  assert.deepEqual(s.errors(), []);
});

test('the settings of the staff answer with their value, one after another, without a window in the way', () => {
  const { s, T, ev } = sandbox({ pops: ['ams'] });
  ev('S.lvl=9;closeModal()');
  assert.equal(act(T, 'opsHire', { id: 'annie' }).outcome, 'applied');
  assert.equal(T('screen').question, false, 'the sheet of a new hire is there to read');
  assert.ok(act(T, 'opsToggle', { k: 'transit' }).screen.changed, 'open before, so open still');
  ev('closeModal()');
  const cap = act(T, 'opsCap', { k: 'transit', v: '2' });
  assert.deepEqual([cap.outcome, cap.now], ['applied', { budget: ev('OPS_CAPS[2]') }]);
  assert.deepEqual(act(T, 'opsParam', { k: 'transit', p: 'prov', v: '1' }).now, { prov: ev("opsP('transit','prov')") });
  assert.equal(act(T, 'opsToggle', { k: 'transit' }).now.on, false);
  assert.ok(ev("$('modal').hidden"), 'no sheet left open');
  assert.equal(act(T, 'launchBB', { city: 'ams' }, true).outcome, 'quote', 'and nothing waits for an answer');
  // Every other setting of the staff's sheets, the same way.
  act(T, 'salesHire', { id: ev("Object.keys(SALES).find(k=>k!=='ceo')") }); ev('closeModal()');
  assert.equal(act(T, 'salesAuto').now.signs, ev('S.slAuto.on'));
  for (const [n, a] of [['opsFloor'], ['opsTpl', { k: 'kit' }], ['opsPop', { k: 'transit', city: 'ams' }], ['salesRen'], ['salesMin'], ['opsFire']]) {
    const r = act(T, n, a);
    assert.ok(r.outcome === 'applied' && r.now && ev("$('modal').hidden"), n);
  }
  assert.deepEqual(s.errors(), []);
});

test('an order for the whole network says what was done in one line, and leaves no window open', () => {
  const { s, T, ev } = sandbox({ pops: ['ams'] });
  ev("S.ixp.fra=1;S.ixp.ams=1;compute();closeModal()");
  const rs = act(T, 'utilityRouteServers');
  assert.equal(rs.outcome, 'applied');
  assert.match(rs.report, /Joined 2 route servers/);
  assert.ok(ev("$('modal').hidden") && JSON.stringify(rs).length < 4000);
  assert.equal(act(T, 'utilityRouteServers').outcome, 'no_effect', 'nothing left to join');
  assert.equal(act(T, 'utilityKitAll').outcome, 'applied');
  assert.equal(act(T, 'buildPop', { city: 'par' }).outcome, 'applied', 'nothing waits for an answer');
  // An exchange that answers with a quote is still a question.
  ev('delete S.ixp.fra;compute()');
  const q = act(T, 'pmJoin', { x: 'fra', tier: 1 });
  assert.equal(q.outcome, 'decision');
  assert.ok(q.decision.options.some((o) => o.command === 'dkAccept'));
  // A sheet the agent opened stays open.
  act(T, 'closeModal');
  T('act', { action: 'utilities' });
  const kit = act(T, 'utilityPeers');
  assert.ok(kit.report && !ev("$('modal').hidden") && !kit.screen.text);
  assert.deepEqual(s.errors(), []);
});

test('a sheet that stays open never answers with what an earlier command left on it', () => {
  const { s, T, ev } = sandbox({ pops: ['ams'] });
  ev('S.lvl=9;closeModal()');
  T('act', { action: 'utilities' });
  assert.match(act(T, 'utilityKitAll').report, /installed/);
  for (const [n, a] of [['utilityKitAll'], ['ptAll', { k: 'hub' }]]) {
    const r = act(T, n, a);
    assert.deepEqual([r.outcome, r.report], ['no_effect', undefined], `${n}: nothing to do, nothing reported`);
  }
  ev('closeModal()');
  // The optical team's proposals shift up when one is dropped: the numbers read before must not press the next one's.
  act(T, 'optxHire', { size: 's' });
  ev("S.optx.prop=[['fra','par'],['fra','lon'],['ams','par']].map(([a,b])=>({k:a+'|'+b,a,b,cost:1e6,mo:1e4,days:30,pay:12,gain:1e5,gbps:100,km:500}))");
  T('act', { action: 'optxOpen' });
  const drop = T('screen').buttons.filter((b) => b.act === 'optxDrop')[1];
  const r = act(T, 'optxDrop', { i: 0 });
  assert.deepEqual([r.now, r.screen.changed], [{ proposals: 2 }, true]);
  assert.throws(() => T('click', { button: drop.n }), /Call screen first/);
  assert.equal(ev('S.optx.prop.map(p=>p.k).join()'), 'fra|lon,ams|par', 'neither proposal was touched');
  assert.equal(T('click', { button: T('screen').buttons.find((b) => b.act === 'optxDrop').n }).outcome, 'applied', 'read again, they work');
  assert.equal(act(T, 'optxPay', { v: '0' }).now.paybackMonths, ev('S.optx.pay'));
  ev("closeModal();pieGet().co='Probe Pies';S.pst=Object.assign(pstNew(),{who:'dir'})");
  assert.deepEqual(act(T, 'pstSwap', { who: 'reg' }).now, { specialist: 'reg' });
  // Custom only shows the categories, so there the sheet is the answer.
  act(T, 'salesHire', { id: 'eng' }); ev('closeModal()');
  const custom = act(T, 'salesKinds', { m: 'custom' });
  assert.equal(custom.outcome, 'shown');
  assert.ok(custom.screen.buttons.some((b) => b.act === 'salesCat'));
  assert.equal(act(T, 'salesCat', { c: 'net' }).outcome, 'applied', 'and nothing waits for an answer');
  assert.deepEqual(s.errors(), []);
});

test('in the player\'s tab, a setting leaves their Pie Control turning, and several tools each get the screen whole', () => {
  const { ev, errors } = load({ agent: true });
  const T = (action, args) => ev(`TUBES.call('act',${JSON.stringify({ action, args })},{relay:true})`);
  ev('ACT.start({});S.lvl=9;S.cash=1e12;compute()');
  T('opsHire', { id: 'annie' });
  ev(`closeModal();var globe=document.createElement('canvas');globe.className='pgcv';globe.getContext=()=>new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true});
    openModal('<h2>Pie</h2>','pie');$('modalCard').appendChild(globe);API_MODAL.hand=true;pieGlobeOpen(globe,pieGlobeData)`);
  assert.equal(T('opsToggle', { k: 'transit' }).outcome, 'applied');
  assert.equal(ev("$('modal').className"), 'pie', 'their window is back');
  assert.equal(ev('globe.isConnected&&PG.cv===globe&&!!PG.on'), true, 'and its globe still runs');
  ev('closeModal()');
  T('launchBB', { city: 'fra' });
  assert.equal(T('opsFloor', { v: '1' }).screen.unchanged, true);
  ev('API_RELAY.tools=2');
  assert.ok(T('opsFloor', { v: '2' }).screen.text, 'another tool may have read the last one');
  assert.deepEqual(errors, []);
});

test('a dry run prices every command that has a price, and changes nothing', () => {
  const { s, T, ev } = sandbox({ pops: ['ams'] });
  act(T, 'orderDf', { a: 'fra', b: 'par', source: 'lease', system: 'lite' });
  ev(`S.scrubs.push({city:'fra',tier:0});spawnLoanOffer();compute()`);
  const quoted = Object.entries(T('schema', { section: 'commands' })).filter(([, c]) => c.dryRun).map(([n]) => n);
  assert.ok(quoted.length >= 50, 'the priceable surface: ' + quoted.length);
  const wave = ev("S.links.find(l=>l.kind==='wave').id"), df = ev("S.links.find(l=>l.kind==='df').id"), fab = ev('Object.keys(FAB)[0]');
  const sample = {
    buildPop: { city: 'nyc' }, launchBB: { city: 'ams' }, ad: { city: 'fra' }, addRouter: { city: 'fra' }, rmRouter: { city: 'fra' }, upRouter: { city: 'fra' },
    addGen: { city: 'fra' }, addSite: { city: 'fra' }, govCem: { city: 'fra' }, govDef: { k: 'e' }, govIc: { id: 'none', ic: 'a' }, govEnc: { city: 'fra' }, govClr: { cc: 'DE' }, spareBuy: { g: 1 }, spareSell: { g: 1 }, buyTransit: { city: 'fra', net: 'cog', tier: 2 }, lagT: { id: ev('S.transit[0].id'), d: 1 },
    cleanPipe: { id: ev('S.transit[0].id') }, buyIx: { city: 'ams', tier: 1 }, foundIx: { city: 'nyc' }, myIxUp: { city: 'nyc' },
    pni: { city: 'fra', net: 'lvl', tier: 1 }, cache: { city: 'fra', net: 'nfx' }, buildLink: { a: 'fra', b: 'nyc', tier: 1 }, upLink: { id: wave, tier: 2 },
    rmLink: { id: wave }, buyNni: { city: 'fra', prov: fab, tier: 0 }, lagNni: { city: 'fra', prov: fab, d: 1 }, buyVxc: { a: 'fra', b: 'ams', prov: fab, t: 0 }, upVxc: { id: wave, t: 1 },
    orderDf: { a: 'fra', b: 'ams', source: 'lease', system: 'lite' }, orderSpec: { a: 'fra', b: 'ams', blocks: 4, term: 1 }, orderCable: { a: 'lis', b: 'nyc' }, buildSys: { lands: ['lis', 'nyc'], routes: 'lis-nyc' }, sysLight: { id: 'none', a: 'lis', b: 'nyc' }, sysBranch: { id: 'none', c: 'nyc' }, sysBranchCancel: { id: 'none' }, sysPairs: { id: 'none' }, subUpgrade: { id: df, k: 'terminal' },
    crews: { id: df }, joinDf: { id: df, to: 'none' }, joinPairs: { id: df, to: 'none', n: 1 }, unjoinDf: { id: df }, addCh: { id: df, o: 'zr4' }, addPair: { id: df }, upSys: { id: df }, pairSys: { id: df, p: 0, y: 'roadm' }, rdmCard: { city: 'fra' }, osBuild: { city: 'stg' }, lpBuild: { a: 'fra', b: 'ams', o: 'tp16' }, regen: { id: df, d: 1 }, buySpare: { o: 'zr4' }, sellSpare: { o: 'zr4' }, sellSpares: { o: 'zr4' },
    setChCount: { id: df, o: 'zr4', n: 2 }, repayLoan: { id: 'none' }, buildScrub: { city: 'ams', tier: 1 }, scrubUp: { city: 'fra', tier: 1 },
    fixInc: { id: 'none' }, confGo: { key: T('catalog', { name: 'conferences' })[0].key }, confSponsor: { key: T('catalog', { name: 'conferences' })[0].key },
    opsHire: { id: ev('Object.keys(INTERNS)[0]') }, optxHire: { size: 's' }, pstHire: { who: 'dir' }, cacheUp: { city: 'fra', net: 'cfl' }, caiHire: { m: 'pro' }, opsNewPop: { city: 'nyc' }, pniAll: { net: 'cog', tier: 1 }, seatBuy: { n: 2 }, layShip: { id: df }, seaRush: { id: df },
    utilityKit: { city: 'fra' }, mkDrill: { city: 'fra' }, qlTest: { city: 'fra' }, qxTest: { key: 'sea:none' }, utilityCaches: { city: 'fra' }, acceptFix: { id: 'none' }, ptApply: { city: 'fra', k: 'medium' }, ptAll: { k: 'medium' }, teDeploy: { script: 'spill at 85%' }, upLinkX: {},
    hsLaunch: { cc: 'DE' }, hsRegion: { city: 'fra' }, hsEdge: { city: 'fra' }, hsfNpcEdge: { city: 'fra', net: 'dtk' }, hsJobTake: { id: 'none' }, hsTrain: { city: 'fra', k: 0 }, hsDrill: { city: 'fra' }, hsPrecool: { city: 'fra' }, pieRd: { k: 'reuse' }, pieAnt: { id: 'none' }, pieTower: { city: 'sin' },
    hsUtil: { city: 'fra' }, hsFund: { city: 'fra' }, hsHeat: { city: 'fra' }, hsGen: { city: 'fra', k: 'sol' },
    hsZone: { city: 'fra' }, hsColo: { city: 'ams' }, hsColoOut: { city: 'ams' },
    hsRvMatch: { on: 1 }, hsrTake: { id: 'none' }, hsEgress: { v: 'cut' }, peerPol: { p: 'closed' }, txPol: { k: 'pni', v: 'paid' }, txPdb: { on: true }, txDepeer: { net: 'gsl' }, txSettle: { net: 'lvl' },
    togglePrem: { id: ev('S.transit[0].id') }, cancelTransit: { id: ev('S.transit[0].id') }, cancelPni: { id: 'none' }, rmNni: { city: 'fra', prov: fab }, cancelVxc: { id: 'none' },
  };
  const missing = quoted.filter((n) => !sample[n] && T('schema', { section: 'commands' })[n].args.some((a) => a.required));
  assert.deepEqual(missing, [], 'every priced command with arguments has a sample here');
  for (const n of quoted) {
    const S0 = ev('JSON.stringify(S)'), U0 = JSON.stringify(T('ui'));
    const q = act(T, n, sample[n] || {}, true);
    assert.equal(q.outcome, 'quote', n);
    assert.equal(q.consistent, true, n);
    assert.ok(Number.isFinite(q.quote.setup) && Array.isArray(q.quote.blocked) && q.quote.blocked.every((b) => typeof b === 'string'), n);
    assert.equal(ev('JSON.stringify(S)'), S0, `${n} leaves the game alone`);
    assert.equal(JSON.stringify(T('ui')), U0, `${n} leaves the view alone`);
  }
  // The price is what the game then charges.
  for (const [n, args] of [['buildPop', { city: 'nyc' }], ['addRouter', { city: 'fra' }], ['buyTransit', { city: 'nyc', net: 'cog', tier: 1 }], ['buildLink', { a: 'fra', b: 'par', tier: 1 }], ['hwLock', {}]]) {
    const q = act(T, n, args, true), r = act(T, n, args);
    assert.equal(r.outcome, 'applied', n);
    assert.equal(r.charged, q.quote.setup, `${n}: the quote is the price`);
  }
  assert.match(act(T, 'orderCable', { a: 'fra', b: 'ams' }, true).quote.blocked[0], /on land/i, 'a blocked quote says why, in the game\'s words');
  // a cable system's route: blocked until its lit pairs are full, then the price of the pair another route gives
  ev("S.cash=1e10;for(const c of ['lis','mia'])ACT.buildPop({city:c});ACT.buildSys({lands:['lis','nyc','mia'],routes:'lis-nyc:8,lis-mia:16'});S.day=S.links.find(l=>l.cs).ready");
  const cab = ev("(()=>{const l=S.links.find(l=>l.cs&&l.b==='nyc');l.ch=[Object.keys(OPT).find(k=>optG(k,l)>0)];l.pairs=8;return l.id;})()");
  assert.equal(act(T, 'addPair', { id: cab }, true).quote.blocked.length, 1);
  ev(`(()=>{const l=S.links.find(l=>l.id==='${cab}');l.ch=Array(chMax(l)).fill(l.ch[0]);compute();})()`);
  const owned = () => ev("S.links.filter(l=>l.cs).map(l=>l.b+l.fp).sort().join()");
  const pq = act(T, 'addPair', { id: cab }, true);
  assert.deepEqual([pq.quote.blocked, owned()], [[], 'mia16,nyc8']);
  assert.equal(act(T, 'addPair', { id: cab }).charged, pq.quote.setup);
  assert.equal(owned(), 'mia15,nyc9');
  assert.deepEqual(s.errors(), []);
});

test('new_game takes your own ASN and the sandbox chaos dial', () => {
  const s = createSession(), T = tools(s), ev = (x) => s.game.ev(x);
  assert.equal(T('new_game', { city: 'ams', asn: 213337, seed: 2 }).asn, 213337);
  assert.throws(() => T('new_game', { asn: ev('NET.dtk.asn') }), /cannot be yours/, 'a real network\'s ASN');
  assert.throws(() => T('new_game', { asn: 64512 }), /cannot be yours/, 'a private ASN');
  T('new_game', { preset: 'sandbox', chaos: 'spicy' });
  assert.equal(ev('S.rules.chaos'), 'spicy');
  assert.throws(() => T('new_game', { chaos: 'calm' }), /sandbox/);
  assert.throws(() => T('new_game', { preset: 'sandbox', chaos: 'mayhem' }), /chaos is one of/);
  assert.notEqual(T('new_game', { city: 'fra' }).asn, 213337, 'the ASN does not stick to the next game');
  assert.deepEqual(s.errors(), []);
});

})();

// ─── mcp-http ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The MCP server over HTTP (scripts/mcp.js --http): the same tools as stdio through the SDK's Streamable HTTP
// handler, with the Host and Origin checked on every request, an optional bearer token, and files confined.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createSession } = require('../scripts/lib/mcp-game');
const { serverFactory, createHttpServer, serial, parseListen, allowedHosts, MCP_PATH } = require('../scripts/mcp');

const INIT = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } };

// One server on a free loopback port for the length of fn.
async function withServer(opts, fn) {
  const session = createSession({ saveDir: opts.saveDir === undefined ? null : opts.saveDir });
  const server = createHttpServer(serverFactory(session), { host: '127.0.0.1', allow: opts.allow, token: opts.token });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { await new Promise((r) => server.close(r)); }
}

// A JSON-RPC message as an MCP client posts it; the answer may come as JSON or as one SSE event. node:http, not fetch,
// because fetch will not send a Host header of the caller's choosing.
let seq = 0;
function post(base, pathname, payload, headers = {}) {
  const u = new URL(base), data = payload === undefined ? '' : JSON.stringify(payload);
  return new Promise((resolve, reject) => {
    const req = http.request({ host: u.hostname, port: u.port, path: pathname, method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18', 'content-length': Buffer.byteLength(data), ...headers } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { text += d; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end(data);
  });
}
async function rpc(base, method, params, headers = {}) {
  const res = await post(base, MCP_PATH, { jsonrpc: '2.0', id: ++seq, method, params }, headers);
  let body = null;
  if (/event-stream/.test(res.headers['content-type'] || '')) {
    const data = res.text.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)));
    body = data.find((d) => d.id !== undefined) || null;
  } else if (res.text) body = JSON.parse(res.text);
  return { status: res.status, headers: res.headers, body };
}
const call = async (base, name, args = {}, headers) => {
  const r = await rpc(base, 'tools/call', { name, arguments: args }, headers);
  const c = r.body && r.body.result;
  return { ...r, isError: !!(c && c.isError), text: c ? c.content[0].text : null, json: c && !c.isError ? JSON.parse(c.content[0].text) : null };
};

test('HTTP: initialize, list the tools and play, as over stdio', () => withServer({}, async (base) => {
  const init = await rpc(base, 'initialize', INIT);
  assert.equal(init.status, 200);
  assert.equal(init.body.result.protocolVersion, '2025-06-18');
  assert.equal(init.body.result.serverInfo.name, 'seriesoftubes');
  assert.match(init.body.result.instructions, /Time moves only with advance/);
  const list = await rpc(base, 'tools/list', {});
  assert.ok(list.body.result.tools.length >= 22);
  assert.deepEqual(list.body.result.tools.find((t) => t.name === 'network').inputSchema.required, ['network'], 'the schemas as written');
  const st = await call(base, 'status');
  assert.equal(st.json.home, 'Frankfurt');
  await call(base, 'act', { action: 'launchBB', args: { city: 'fra' } });
  const a = await call(base, 'advance', { days: 3 });
  assert.equal(a.json.daysRun, 3);
  assert.equal((await call(base, 'status')).json.day, 3, 'one game, kept between requests');
  // Arguments are checked against the tool's schema before the game sees them; the game's own errors stay its own.
  const extra = await call(base, 'status', { nope: 1 });
  assert.ok(extra.isError && /additional properties/.test(extra.text));
  const bad = await call(base, 'network', { network: 'no such thing at all' });
  assert.ok(bad.isError && /No network matches/.test(bad.text));
  assert.equal((await rpc(base, 'tools/call', { name: 'nope', arguments: {} })).body.error.code, -32602);
  assert.equal((await post(base, '/elsewhere', {})).status, 404);
}));

test('HTTP: a Host this machine does not answer to, or a web page\'s Origin, is refused', () => withServer({ allow: ['tubes.lan'] }, async (base) => {
  const port = new URL(base).port;
  // DNS rebinding: a name someone else's DNS points at 127.0.0.1.
  assert.equal((await rpc(base, 'tools/list', {}, { host: `evil.example:${port}` })).status, 403);
  assert.equal((await rpc(base, 'tools/list', {}, { host: `tubes.lan:${port}` })).status, 200, 'unless the operator allowed it');
  assert.equal((await rpc(base, 'tools/list', {}, { host: `localhost:${port}` })).status, 200);
  // A website open in a browser on this machine.
  assert.equal((await rpc(base, 'tools/list', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await rpc(base, 'tools/list', {}, { origin: 'null' })).status, 403);
  assert.equal((await rpc(base, 'tools/list', {}, { origin: 'http://localhost:6274' })).status, 200, 'a local browser-based client may');
}));

test('HTTP: with a token, every request must carry it', () => withServer({ token: 's3cret-token' }, async (base) => {
  const none = await rpc(base, 'tools/list', {});
  assert.equal(none.status, 401);
  assert.match(none.headers['www-authenticate'], /^Bearer/);
  assert.equal((await rpc(base, 'tools/list', {}, { authorization: 'Bearer wrong' })).status, 401);
  assert.equal((await rpc(base, 'tools/list', {}, { authorization: 'Basic czNjcmV0LXRva2Vu' })).status, 401);
  assert.equal((await rpc(base, 'tools/list', {}, { authorization: 'Bearer s3cret-token' })).status, 200);
}));

test('HTTP: saves as JSON only, unless --save-dir, and then nowhere outside it', async () => {
  await withServer({}, async (base) => {
    for (const [tool, args] of [['load_save', { path: '/etc/hosts' }], ['export_save', { path: path.join(os.tmpdir(), 'x.json') }]]) {
      const r = await call(base, tool, args);
      assert.ok(r.isError && /JSON only/.test(r.text), `${tool} refuses a path`);
    }
    const out = await call(base, 'export_save');
    assert.equal(out.json.app, 'series-of-tubes');
    const back = await call(base, 'load_save', { json: JSON.stringify(out.json) });
    assert.equal(back.json.home, 'Frankfurt');
  });
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-saves-')), dir = fs.realpathSync(root);
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-outside-'));
  try {
    fs.writeFileSync(path.join(outside, 'secret.json'), '{"secret":1}');
    fs.symlinkSync(path.join(outside, 'secret.json'), path.join(dir, 'link.json'));
    fs.symlinkSync(outside, path.join(dir, 'out'));
    await withServer({ saveDir: dir }, async (base) => {
      const w = await call(base, 'export_save', { path: 'mine.json' });
      assert.equal(w.json.wrote, path.join(dir, 'mine.json'));
      assert.equal((await call(base, 'load_save', { path: 'mine.json' })).json.home, 'Frankfurt');
      for (const [tool, p, why] of [['load_save', '../' + path.basename(outside) + '/secret.json', /outside/], ['load_save', '/etc/hosts', /outside|no such file/],
        ['load_save', 'link.json', /outside/], ['load_save', 'out/secret.json', /outside/], ['export_save', 'out/x.json', /outside/],
        ['export_save', 'link.json', /symbolic link|outside/], ['export_save', '../escape.json', /outside/]]) {
        const r = await call(base, tool, { path: p });
        assert.ok(r.isError && why.test(r.text), `${tool} ${p}: ${r.text}`);
      }
      assert.equal(fs.readFileSync(path.join(outside, 'secret.json'), 'utf8'), '{"secret":1}', 'nothing outside was touched');
      assert.ok(!fs.existsSync(path.join(os.tmpdir(), 'escape.json')));
    });
  } finally { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(outside, { recursive: true, force: true }); }
});

test('calls run one at a time, in the order they came', async () => {
  const q = serial(), log = [];
  const slow = (n, ms) => q(async () => { log.push(`start ${n}`); await new Promise((r) => setTimeout(r, ms)); log.push(`end ${n}`); return n; });
  const failing = q(async () => { log.push('start bad'); throw new Error('bad'); });
  const r = await Promise.allSettled([slow(1, 30), failing, slow(2, 1)]);
  assert.deepEqual(log, ['start bad', 'start 1', 'end 1', 'start 2', 'end 2']);
  assert.deepEqual(r.map((x) => x.status), ['fulfilled', 'rejected', 'fulfilled'], 'a failed call does not stop the queue');
});

test('--http: where it listens, which Host names it answers to, and what it says about it', async () => {
  assert.deepEqual(parseListen('7777'), { host: '127.0.0.1', port: 7777 });
  assert.deepEqual(parseListen('0.0.0.0:7777'), { host: '0.0.0.0', port: 7777 });
  assert.deepEqual(parseListen('[::1]:7777'), { host: '::1', port: 7777 });
  assert.throws(() => parseListen(true), /HOST:\]PORT/);
  assert.throws(() => parseListen('localhost'), /HOST:\]PORT/);
  const loop = allowedHosts('127.0.0.1');
  assert.ok(loop.includes('localhost') && loop.includes('127.0.0.1') && !loop.includes('0.0.0.0'));
  const all = allowedHosts('0.0.0.0');
  assert.ok(all.includes('127.0.0.1'), 'bound to every address: every address of this machine');
  // The server itself, bound beyond loopback without a token: it runs, and says so loudly.
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'scripts', 'mcp.js'), '--http', '0.0.0.0:0'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, SOT_MCP_TOKEN: '' } });
  try {
    let err = '';
    await new Promise((res, rej) => { child.stderr.on('data', (d) => { err += d; if (/WARNING/.test(err) && /JSON only|--save-dir/.test(err)) res(); }); child.on('exit', () => rej(new Error(err))); });
    assert.match(err, /MCP server .* on http:\/\/.*:\d+\/mcp/);
    assert.match(err, /WARNING: bound to 0\.0\.0\.0, beyond this machine, without a token/);
  } finally { child.kill(); }
  const bad = spawn(process.execPath, [path.join(__dirname, '..', 'scripts', 'mcp.js'), '--save-dir', os.tmpdir()], { stdio: ['ignore', 'pipe', 'pipe'] });
  let msg = '';
  bad.stderr.on('data', (d) => { msg += d; });
  assert.equal(await new Promise((r) => bad.on('exit', r)), 1);
  assert.match(msg, /--save-dir is an --http option/);
});
})();

// ─── registry-build ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The federation server registry at build time (docs/FEDERATION-PROTOCOL.md section 11): scripts/registry.js turns
// federation/servers/ into servers.json the way `relay build-servers-json` does, and checks files as
// `relay check-registry --offline` does. CI compares the two builds byte for byte; these tests hold the Node side to
// the shared vectors.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const R = require('../scripts/registry');

const root = path.join(__dirname, '..');
const VEC = path.join(root, 'federation', 'vectors', 'registry');
const vectors = fs.readdirSync(VEC).filter((f) => f.endsWith('.json')).sort().map((f) => [f, JSON.parse(fs.readFileSync(path.join(VEC, f), 'utf8'))]);
const asFiles = (files) => Object.fromEntries(Object.entries(files).map(([n, f]) => [n, Buffer.from('text' in f ? f.text : JSON.stringify(f, null, 2))]));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-registry-'));
// Every registry vector's records are signed in early 2026; the kinds kept in the registry have no maximum age.
const NOW = 1767312100;

test('registry: an empty folder (or none at all) builds a valid empty list', () => {
  const dir = tmp(), out = path.join(dir, 'out', 'servers.json');
  fs.writeFileSync(path.join(dir, 'README.md'), '# not a server\n');
  R.build(dir, out);
  assert.equal(fs.readFileSync(out, 'utf8'), '{"asOf":0,"servers":[],"v":1}\n');
  R.build(path.join(dir, 'missing'), out);
  assert.equal(fs.readFileSync(out, 'utf8'), '{"asOf":0,"servers":[],"v":1}\n');
});

test('registry: the build-servers-json vector, value and bytes', () => {
  const [, v] = vectors.find(([f]) => f.endsWith('-build-servers-json.json'));
  const value = R.serversJson(R.checkFolder(asFiles(v.input.files), { now: NOW }));
  assert.deepEqual(value, v.expect.servers_json);
  // The bytes: canonical JSON (spec 2.3) and one newline, what the relay writes too.
  assert.equal(R.serversText(value), R.canon(v.expect.servers_json) + '\n');
  assert.match(R.serversText(value), /^\{"asOf":1767225600,"servers":\[\{"answered":1767225600,"chain":\[\{"body":\{"action":"add_operator",[^\n]*\}\],"v":1\}\n$/, 'members sorted, no layout, one final newline');
  // From a folder on disk, as the build reads it.
  const dir = tmp();
  for (const [n, f] of Object.entries(v.input.files)) fs.writeFileSync(path.join(dir, n), JSON.stringify(f, null, 2) + '\n');
  R.build(dir, path.join(dir, 'servers.json'), { now: NOW });
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'servers.json'), 'utf8')), v.expect.servers_json);
});

test('registry: every check vector gives the expected result (steps 1 to 8)', () => {
  let n = 0;
  for (const [f, v] of vectors) {
    if (v.expect.servers_json) continue;
    const base = v.input.base ? { [v.input.check]: v.input.base } : {};
    const r = R.checkFolder(asFiles(v.input.files), { now: NOW, base }).find((x) => x.name === v.input.check);
    assert.deepEqual(r.error ? { ok: false, error: r.error.code } : { ok: true }, v.expect, `${f}: ${r.error && r.error.message}`);
    n++;
  }
  assert.ok(n >= 15, `ran the check vectors (${n})`);
});

test('registry: files that fail a check are left out of servers.json, and asOf follows those kept', () => {
  const [, v] = vectors.find(([f]) => f.endsWith('-build-servers-json.json'));
  const files = asFiles(v.input.files), [a, b] = Object.keys(files).sort();
  const bad = { ...files, [a]: Buffer.from(files[a].toString().replace('"noLogs": true', '"noLogs": false')) };
  const kept = R.serversJson(R.checkFolder(bad, { now: NOW }));
  assert.deepEqual(kept.servers.map((s) => s.id + '.json'), [b]);
  assert.equal(kept.asOf, Math.max(0, ...kept.servers.map((s) => s.answered || 0)));
  // A record from the future (more than 600 s ahead) is not valid yet.
  assert.deepEqual(R.serversJson(R.checkFolder(files, { now: 1767312100 - 400 * 86400 })).servers, []);
});

test('registry: the weekly stamp sets listed, refreshes answered and drops servers silent for 14 days', () => {
  const dir = tmp(), D = 86400, day = 20500 * D;
  const w = (id, f) => fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify({ v: 1, genesis: {}, chain: [], server: {}, ...f }));
  w('new', {});                                          // first seen today, silent: listed, kept
  w('up', { listed: day - 30 * D, answered: day - 7 * D }); // answers: answered today
  w('week', { listed: day - 30 * D, answered: day - 7 * D }); // silent one week: kept
  w('gone', { listed: day - 30 * D, answered: day - 14 * D }); // silent two weeks: removed
  w('never', { listed: day - 14 * D });                  // listed two weeks ago, never answered: removed
  const r = R.stamp(dir, day, ['up']);
  assert.deepEqual(r, { stamped: ['up'], listed: ['new'], removed: ['gone', 'never'], silent: ['new', 'week'] });
  const read = (id) => JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8'));
  assert.equal(read('new').listed, day);
  assert.equal(read('new').answered, undefined);
  assert.equal(read('up').answered, day);
  assert.equal(read('week').answered, day - 7 * D);
  assert.ok(!fs.existsSync(path.join(dir, 'gone.json')) && !fs.existsSync(path.join(dir, 'never.json')));
});

test('registry: the site build ships servers.json from federation/servers/', () => {
  const OUT = tmp();
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe', env: { ...process.env, OUT, VERSION: '1.2.3', BUILD_DATE: '2026-11-12' } });
  const text = fs.readFileSync(path.join(OUT, 'federation', 'servers.json'), 'utf8');
  const want = R.serversText(R.serversJson(R.checkFolder(R.readFolder(path.join(root, 'federation', 'servers')))));
  assert.equal(text, want);
  const v = JSON.parse(text);
  assert.equal(v.v, 1);
  assert.ok(Array.isArray(v.servers));
  // Every file in the registry folder is a server file or this README: anything else would be silently ignored.
  for (const f of fs.readdirSync(path.join(root, 'federation', 'servers'))) assert.match(f, /^([A-Za-z0-9_-]{43}\.json|README\.md)$/, f);
});
})();
