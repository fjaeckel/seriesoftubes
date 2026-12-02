---
name: write-tests
description: Write deterministic jsdom tests for Series of Tubes features and fixes in tests/*.test.js.
---

# Writing tests

Tests use `node:test` and `tests/harness.js`, which assembles the game page from `src/`
(once per test file) and loads it in jsdom with the animation loop off, a seeded `Math.random` and a recording fake canvas.
Code runs inside the page through `ev()`. `load()` is the page players get; tests of the agent facade
(`src/agent/`, `window.TUBES`) ask for the development page with `load({ agent: true })`.

## Pattern

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('what the player should see happen', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()");
  assert.ok(ev("R.served") > 0);
  assert.deepEqual(errors, []);   // always: no page errors
});
```

## Where to put it

Tests live in topic suites, each a few dozen seconds long: `customers`, `dashboard`, `ddos`,
`federation`, `hyperscaler`, `intern`, `map`, `modes`, `optics`, `peering`, `persist`, `pie`,
`puzzles`, `routing`, `site`, `subsea`, `tooling`, `ui`, `world` (as `tests/<topic>.test.js` or
`tests/<topic>-N.test.js` when a topic is split), plus `game`, `issues`, `regions`, `i18n` and
`gameplay-rules`. Inside a suite, each area is one block, `// ─── area ───` and then
`(() => { … })();`, with its own requires and helpers: add your test to the area it belongs to, or a
new block at the end of the right suite. A new file only for a genuinely new system, and never more
than one per pull request: each file costs its process a second of start-up, which is why the suite
is not one file per feature. Run one suite with `npm test -- tests/peering-2.test.js`.

The harness closes the pages a test opens when it ends, and pages opened at the top of a file once
the file is done, so keep a page you share between tests at the top of its block, not in a variable
a test fills in. A server, socket or child process a test leaves open fails its file
(`tests/helpers/no-leaks.js`).

Write few tests: one that shows the behaviour works, one for the save it must survive, one for the
edge that broke before. Don't add variants of a test you already have (more languages, more widths,
more cities) unless they exercise different code; don't pin wording, layout or CSS; never assert
on timing (that is `npm run perf`'s job, and it flakes on busy CI machines).

### The slow tier

`tests/*.slow.test.js` are the expensive ones: whole played games (`pie-balance`,
`scenarios-playtest`, `day-steps`), differential fuzzing (`route-fuzz`), routing equivalence
(`speed`, `routing-reference`, `route-cache`), timing (`load-time`, `frame-pacing`, `perf`), the
relay over real sockets (`agent-relay`) and the weekly puzzles' verifier (`weekly-puzzle`).
`npm test` leaves them out; CI runs them nightly and before every release (`npm test -- --slow`, or
`--all` for both). Run the ones that cover what you changed before you push: routing or the
day loop → the equivalence and day-steps suites; balance → `pie-balance`, `scenarios-playtest`.
A new test belongs here only if it plays long stretches of game or measures time.

## Rules

- **Text in assertions:** match what the player sees (`/Ready in about 3 days/`), or compare with
  `ev("tr('pnis.ready_in_about_n_days',{n:3})")`. Tests run the source page, where labels are readable;
  the shipped page (ids instead of labels) is covered by `tests/site.test.js`.
- **Deterministic.** Never rely on luck. Use the default seed, `window.__reseed(n)`,
  or set state directly (`S.day=…`, `S.ev.x=…`).
- **Force a specific random failure or event** by patching the picker:
  ```js
  ev("runNow(eval('('+failureRun.toString().replace('if(only)type=only;',\"type='crash';\")+')')())");
  ```
  `failureRun()` is a generator (its yield is the routing): play it with `runNow()`. Check the current source for the
  exact line first (`grep -rn "function\* failureRun" src/game`); it may differ. Or simply `fireFailure('crash')`.
- **Drive the game through `ACT`** like a player would, then `compute()` or `dayTick()`.
- **Saves:** for persistence changes, round-trip `JSON.stringify(S)` through
  `parseSave()`/`migrate()`, and test that an *old* save without the new field still loads.
- **UI:** render with `renderAll()` and query `dom.window.document`; check phone
  layouts by setting `window.innerWidth = 390` before rendering.
- Run `npm test`; the whole suite must pass, not just the new test.

## Servers, sockets and anything async

CI runs four parts at once, each with its files in parallel, so a test can wait seconds for things that take
milliseconds on your machine. Never sleep a fixed time and then assert: wait for the state with `tests/net.js`.

- `until(() => condition)` resolves true as soon as it holds (false after 20 s); assert on its result.
- `freePort()` asks the OS for a free port; never a fixed or random one.
- `kill(child)` stops a spawned server and resolves once it is gone.
- Listen and connect on `127.0.0.1`, not `localhost` (it can resolve to `::1` only on a CI runner).
- For HTTP to a test server, pass `agent: false`: a kept-alive socket can be reset by the server's idle timer.
- A fixed wait is fine only to prove that something does *not* happen.
- Close everything a test opens: servers, sockets, WebSockets, child processes (`kill(child)`), workers. `npm test` ends each
  file's process as soon as its tests are done, and `tests/helpers/no-leaks.js` fails a file that leaves one open, naming
  where it was opened. The page's own timers (a toast fading) are fine: they die with the process.

Hunt a suspected flake before pushing: `npm test -- --stress 8 tests/x.test.js` runs 8 copies at once, busier than CI.
