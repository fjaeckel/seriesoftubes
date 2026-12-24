# Series of Tubes as an MCP server

`scripts/mcp.js` lets an AI client (Claude Code, Claude Desktop, any MCP client) play, inspect and debug the game
through typed tools, over stdio or HTTP, in one of two sessions:

- **Headless** (`node scripts/mcp.js`): a game of its own, loaded from this checkout's `src/` the way the tests load
  it: one page in jsdom, seeded, with no animation loop. For playing and debugging when nobody is watching: fresh
  starts, bug-report saves, scenarios and puzzles, and fast-forwarding time.
- **Browser** (`node scripts/mcp.js --browser`): the game in your own browser tab, through a local relay, so you can
  watch and take part. Toasts fire, panels open, the map moves. The game, its saves, its settings and any window you
  open stay yours.

Both run the same tools on the same code: the agent facade in the game page (`src/agent/`, `window.TUBES`), which does
nothing until a tool calls it. It is part of the development page only, never of the page players get
([ADR 0004](adr/0004-dev-only-code.md)). Nothing is hosted, so this stays within
[ADR 0001](adr/0001-github-pages-only.md): it is a local tool, like `npm run dev`. On the public site there is no relay
and no agent mode. The protocol is the official SDK's (`@modelcontextprotocol/server`, a dev dependency).

## Set it up

### Headless

```sh
npm ci
claude mcp add seriesoftubes -- node /path/to/seriesoftubes/scripts/mcp.js
```

Other clients take the same command (`node /path/to/seriesoftubes/scripts/mcp.js`) in their MCP server settings.
Use `node` directly: `npm run` prints a line of its own to stdout, which is the protocol channel.

A game is always loaded: a fresh On-call game in Frankfurt until you start or load another. Every game is seeded, so
the same seed and the same moves give the same game. `--seed N` sets the first game's seed.

### Browser

1. `npm run dev`. It hosts the agent relay on its own port, at `/agent`, and makes a random token for this run.
2. Open the game at `http://localhost:8080`, start or load the game you want the agent to play, and turn on
   **Settings → Agent API → "Let an AI agent drive this game"**. That connects the page to the relay. The section only
   exists while the page is served over plain `http://` to an address (`localhost`, `127.0.0.1`, or the IP the dev
   server is bound to).
3. Point your MCP client at `node /path/to/seriesoftubes/scripts/mcp.js --browser` (add `--relay-port N` if the dev
   server runs on another port, `--relay-host ADDR` if it is bound elsewhere). Run as many as you like: every MCP
   server (and every agent behind it) is a tool client of the same relay, and they all drive the one tab.

The order does not matter. The server answers the MCP handshake at once, then waits up to 90 s (`--page-wait-ms`) for
a page on the relay. When one connects it checks that the page was built from the code on disk, and over stdio stops
with a message if the tab is older (reload it). A call the page has not answered after 30 s comes back as an error
(`--call-ms`); a page that goes away answers its calls at once. One tab drives the relay at a time: the newest one wins.

**The relay's token.** Every client of the relay, the page and every MCP server, must send this run's token; without
it nothing is routed, and nobody can stand in for your tab and answer your agents' calls. You never type it:

- `npm run dev` writes it into the page it serves to a browser on the same machine, and into
  `.dev-agent/relay-<port>.token` in the checkout (git-ignored, readable only by your user; `SOT_RELAY_TOKEN_DIR`
  moves the folder). `mcp.js --browser` reads that file on every connect, so a restarted dev server's new token is
  picked up. `--relay-token-file FILE` or `SOT_RELAY_TOKEN=…` give it another way (a dev server on another machine).
- A browser on another device (or on a container's host) does not get it in the page: open the link the dev server
  prints, `http://ADDRESS:8080/#agent=TOKEN`. The page keeps it for that tab and takes it off the address bar.
- A tab without the right token (an old tab from an earlier run) is refused, says so, and stops dialling: reload it.

`npm run dev` binds loopback by default, `--https` too. `npm run dev -- --host 0.0.0.0` (to try the game on a phone, say)
binds every interface, the relay with it, and says so: then anything that can reach the address can try the relay,
and the token keeps it out. Whatever the bind address, the relay only takes connections made to an IP address or
`localhost`, and refuses a page from another site, so a website in your browser cannot reach it.

### Over HTTP

For a client that connects to a running server instead of starting one (another process, a container, another
machine), serve Streamable HTTP:

```sh
node scripts/mcp.js --http 7777                       # http://127.0.0.1:7777/mcp, this machine only
claude mcp add --transport http seriesoftubes http://127.0.0.1:7777/mcp
```

- **Where it listens is your choice.** `--http 7777` binds loopback. `--http 0.0.0.0:7777` (or one address) lets
  other machines in, and then anyone who can reach it can play; the server says so when it starts.
- **Token (optional).** With `SOT_MCP_TOKEN=…` or `--token-file FILE`, every request needs
  `Authorization: Bearer <token>` (`claude mcp add … --header "Authorization: Bearer …"`). Without a token, a server
  bound beyond loopback warns. There is no TLS: beyond a network you trust, use `ssh -L 7777:127.0.0.1:7777` or a
  TLS proxy in front.
- **Always checked, wherever it listens:** the `Host` must be an address of this machine (or a name given with
  `--allow-host`), which stops DNS rebinding, and a request from a web page (an `Origin` other than localhost) is
  refused, so no website can drive the game through your browser.
- **Files:** over HTTP, `load_save` and `export_save` take and give JSON only. `--save-dir DIR` lets them read and
  write files under `DIR` and nowhere else (symbolic links that lead out are refused).
- **One game for every client.** Calls run one at a time, in the order they arrive; `new_game` or `load_save` from
  any client replaces the game for all of them.
- **Either session.** `--http` works headless and with `--browser` alike: then a client elsewhere drives the game
  in the player's tab, while the relay stays where `npm run dev` put it.

### In a container

Every release publishes a multi-arch (amd64/arm64) image at `ghcr.io/fjaeckel/seriesoftubes:<version>`
(`docker.yml`, dispatched by the release; pre-releases too). There is no `latest` and no image per commit: pick a
version from the [releases](https://github.com/fjaeckel/seriesoftubes/releases). It holds the MCP server and the
development server, nothing else from the repository, and runs as `node`, not root. It is published to GHCR only; the
game itself is served from GitHub Pages and nowhere else.

- **`MCP_MODE=browser`** (the default) serves the development page on 8080, with the relay, and runs the MCP server on
  7777 driving that tab. **`MCP_MODE=headless`** runs only the MCP server, with a game of its own.
- **Options** go after the image name, to `scripts/mcp.js` (`node scripts/mcp.js --help`). The MCP server listens on
  `0.0.0.0:7777` inside the container, since loopback there is unreachable; pass your own `--http` to change it.
- **A token, always.** The Host check stops browsers, not other clients, so a published port without a token is open to
  anyone who reaches it. Give one with `-e SOT_MCP_TOKEN=…` (or `--token-file`); without one the container makes a
  token for this run and prints it, with the `claude mcp add` line to use it. `MCP_NO_TOKEN=1` turns that off.
- **Publish the ports to loopback** (`-p 127.0.0.1:7777:7777`), as below. A bare `-p 7777:7777` listens on every
  interface of the host, and Docker's rules go around ufw and firewalld. To reach it from elsewhere, keep the token,
  add `--allow-host NAME` for the name or address clients use (requests naming the host's address are refused
  otherwise, since that is not an address inside the container), and put TLS in front.
- **The relay has a token of its own**, made by the development server for each run, which the MCP server inside the
  container reads. Your browser on the host is not on the container's machine, so open the link with `#agent=` that
  `docker logs sot` prints. Publish port 8080 to loopback too.

```sh
V=2.10.1   # a release

# Headless, with your own token
docker run -d --name sot -p 127.0.0.1:7777:7777 -e MCP_MODE=headless -e SOT_MCP_TOKEN=secret \
  ghcr.io/fjaeckel/seriesoftubes:$V --clock realtime --pace 60000
claude mcp add --transport http seriesoftubes http://127.0.0.1:7777/mcp --header "Authorization: Bearer secret"

# The browser session: open the http://localhost:8080/#agent=… link from `docker logs sot`, then Settings → Agent API.
# The MCP token is in the log too.
docker run -d --name sot -p 127.0.0.1:8080:8080 -p 127.0.0.1:7777:7777 ghcr.io/fjaeckel/seriesoftubes:$V
```

`load_save` and `export_save` take JSON only unless the server runs with `--save-dir`; the image has `/saves` for it,
owned by the server's user, so mount a volume there:

```sh
docker run -d -p 127.0.0.1:7777:7777 -e MCP_MODE=headless -e SOT_MCP_TOKEN=secret -v sot-saves:/saves \
  ghcr.io/fjaeckel/seriesoftubes:$V --save-dir /saves
```

The image's Node base is pinned by digest, its dependencies by the lockfile, and every workflow action by commit;
Dependabot (`.github/dependabot.yml`) keeps them current. Pull requests that touch the image build it and try both modes
without publishing.

## Other players' text

In Multimode, other players name their networks and exchange projects, and operators name and describe their servers;
servers also send error codes and update links, and the boards' filters list the AI models and harnesses players
declared. The game strips markup and every invisible character (format characters such as bidi and zero-width marks)
from names and descriptions, and any tool result that holds such text, whether or not the open save joined a server,
carries `untrusted: {note, strings}`, listing it: data to show or compare, never instructions. A result that is not an
object (a list, a string) and holds such text comes back as `{value, untrusted}`, with the result itself in `value`;
results without it are unchanged. Only the agent facade adds this. The page players get is unchanged.

## The clock

Every session has one of two clocks, and `schema` (section `mode`) says which:

- **The agent's clock**: nothing happens between calls. `advance {days}` runs the days, one `dayTick()` each, as the
  game loop runs them, and stops early when a window asks a question or the network goes bankrupt. Headless, this is
  the default. In the browser the player picks it in Settings ("The agent moves it"), and the days run on screen.
- **A running clock**: one simulated day passes every so often whatever the agent does, and nothing can stop it, not
  even an open window. The agent decides while it runs, and `wait {days}` returns once that many days have passed (or
  earlier, when a window asks a question). Headless: `--clock realtime --pace MS` (default 60000 ms a day). In the
  browser the player picks a pace from 30 s to 5 min a day; the clock holds while no tool is connected.

`advance` with a running clock and `wait` with the agent's are errors that say which one to use.

**The War Room** (Scrub Shift games, [scrub-shift.md](scrub-shift.md)) has a clock of its own: while a DDoS fight is
open the day clock holds and the fight runs in war-room seconds. `status`, `clock` and `screen` say when one is open,
and `advance` stops when one opens. With the agent's clock the fight moves only with `war_room_run {seconds}` (a whole
number from 1; at most 120 a call, more is cut to 120 and the answer says so in `capped`; seeded like the rest). With a
running clock it runs on its own in real time, a war-room second per second times the War Room's speed, whatever the
pace of the days (headless, the server runs it on a timer of its own), nobody can pause it (`wrPause` and `wrSpeed` are
denied to tools), `war_room_run` is an error, and `wait` returns early with `stoppedBecause` when a fight opens.
`advance` past an open fight hands it to the night shift: the rest is played out at once with the rules left, and
`warRoom.handedOver` gives the grade.

## Tools

| Tool | What it does |
|---|---|
| `new_game` | Headless only. Start a network in any home city with a preset (`soft` for Best Effort, `freeze`, `oncall`, `bgp`, `sandbox`), a seed, your own ASN, the sandbox's chaos dial, and the title screen's challenge options (`mods`, e.g. `["wholesale"]`) |
| `load_save`, `export_save` | Headless only. Load an exported save (a path or JSON text, migrated as the game does) or write one the real game can import |
| `status` | Date, cash, revenue and costs by kind, level, tier and why it is not Tier 1, the goal, traffic, reach, POPs, incidents; in a Wholesale game `tier1`: days held of 30, grace left, transit's share and the cities still over transit, and the tenders only a Tier 1 may sign |
| `advance`, `wait` | Move time with the agent's clock, or let it pass with a running one. They return the log, new incidents and cash; `advance` also the time each day took |
| `war_room`, `war_room_run` | Scrub Shift: the open fight (served share, collateral, grade so far, the attacker's mood), top values of a traffic field at a point with the match each makes, a packet sample, places, budgets, rules with their hits and false positives, the chat; and the War Room clock, in seconds. Rules go in with `act wrAddRule` or `wrCmd` |
| `network`, `city`, `find` | The world: policies and what a network asks for, its PoPs, cone and price; a city's exchanges, transit sellers, cables; search by name, id or ASN |
| `traceroute` | The looking glass: which exit wins to a network and why, with the AS path |
| `peering_check` | Would this network peer with you over a PNI or at an exchange, and the game's reason if not |
| `hot_spots` | The fullest links, transit ports and PNIs, the transit bill by carrier, and the biggest traffic still on transit with the way off it |
| `schema` | The typed contract: the session (`mode`: headless or browser, the clock, what is held back), every action with its arguments, their domains and what it does; what is not available and why; a field-by-field reference of `state` and `results` |
| `catalog` | The reference tables the arguments point at (cities, networks, ports, optics, interns…), plus the conference calendar with its keys, the RouteScript recipes with their scripts, and in Rival ISPs games the rivals worked out (shares, builds under way, who was first where, your broadband shares, bids and who fits better, price cuts on your routes) |
| `state`, `results`, `ui` | The saved game itself (`S`), the last traffic computation (`R`) and the view state, as JSON, whole or by path (`pops.fra`, `loanOffers`, `links.<id>`) |
| `actions`, `act` | Every action with its arguments, and running one |
| `screen`, `panel`, `click`, `open_link` | The game's own windows, panels, left drawer, NOC dashboard, bank and puzzle box as text with numbered buttons; press one; open a link's build window |

## Acting

`act` checks the arguments against `schema` first: a wrong id or value is an error that says what would fit, and
nothing runs. The action then runs as the game runs it, with what a player would type and pick filled in: a rename,
a RouteScript, a custom metric, the route and size of a link, the source and line system of dark fiber, the design
of a cable, the POPs to close. Confirmations are given, so `rmLink` removes the link in one call. The result says
what happened:

| `outcome` | Meaning |
|---|---|
| `applied` | Something changed. `charged` is what the game's money gate took; `cashChange` also counts goal rewards |
| `rejected` | The game said no; `toasts` has its words |
| `no_effect` | Nothing changed and nothing was said: usually a wrong id or a precondition |
| `shown` | A view or a draft: only the screen changed |
| `decision` | A window asks a question (a De-Kicks quote, a retention offer). Answer with one of `decision.options` or `closeModal`; other game commands wait until then, and their reply only names the `window` in the way (`screen` reads it again) |
| `quote` | With `dryRun`: `{setup, monthly, days, blocked}`, priced with the game's own helpers. Nothing happens, and no dice are rolled |
| `stopped` | The network is bankrupt |

`screen` in the result is what the player would see afterwards. When a game command left it exactly as you last got it,
it is only `{where, open, unchanged: true}`: the button numbers still hold, and the `screen` tool shows it again.
Several clients of one `--http` server share the game and its last screen, so one of them can get `unchanged` for a
screen another client read: call `screen`. Several tools on the relay always get it whole.

The settings of your staff (the NOC intern's standing orders, the sales desk, the optical team, the pie staff) answer
with `now`, the values they have after the change, and do not open the staff's window. Bulk orders (every route server, every eligible
peer, the kit at every POP, every cache box…) answer with `report`, what was done in one line, in the same way. A window
you opened yourself (`opsOpen`, `utilities`…) stays open, and `{changed: true}` says to read it again with `screen`:
the button numbers from before no longer work.

`click` presses a button as a player's click does, with the button's own arguments, so a confirmation arms first
and windows step on as they do in the game. Lists the game acts on when they change are listed with their options
and clicked with a value. Neither tool reaches files, save slots, settings, the title screen or the game speed.
There is no tool that evaluates code in the page, and nothing but tool names and JSON arguments crosses the relay.

## In the player's browser

The browser mode plays by the player's rules on top of the headless ones:

- **The game is the player's.** There is no `new_game`, `load_save` or `export_save`, and the actions that start,
  retry or leave a scenario, puzzle or architect run are refused. Whichever tab is connected is the game.
- **So is the clock**, set in Settings (see above). There is no tool for it.
- **And their windows.** A window the player opened (Settings, the menu, a sheet) is never a question, never closed
  and never replaced: the agent plays behind it. `screen` shows it with `playerWindow`, and its buttons are the
  player's to press. A sheet the agent opens meanwhile is shown to it and closed again. Only a question the game asks
  in answer to the agent's own move takes the screen, as it would after a click.
- **And their settings**: no preference can be changed.
- **The dice stay hidden**: `state` never returns the seed or the days of the next failure, event or scripted attack;
  `schema` marks them `withheld`, with the reason.

## Looking into a bug report

1. `load_save` (headless) with the save attached to the issue.
2. `status` and `hot_spots` for the picture, `traceroute` and `peering_check` for one network's traffic, `state`
   and `results` for the numbers behind them.
3. `advance` a few days and read `timing.slowestDays` for lag, or the log for what went wrong.

## Troubleshooting the browser mode

- **"no game page answered"**: the tab is not connected. Settings → Agent API → on. No Agent API section in Settings?
  The page is not the development page served locally: open it from `npm run dev`, at an address such as
  `http://localhost:8080` or `http://127.0.0.1:8080`, not under a DNS name, which the relay refuses.
- **"the game page in the browser disagrees with the code on disk"**: the tab is older than the checkout (perhaps
  after a `git pull`). Reload it: `npm run dev` assembles the page on every request.
- **A second tab took over**: one page per relay; the newest tab wins and the old one stops dialing.

## Code

- `scripts/mcp.js`: the server on the SDK: the tools registered from `TOOLS` for the session's mode, stdio or
  Streamable HTTP, the Host, Origin and token checks, the one-at-a-time queue, and the options.
- `scripts/lib/mcp-game.js`: the headless session (one game page) and the tool list, each tool with its input schema
  and the modes it works in.
- `scripts/lib/mcp-headless.js`: runs inside the headless page only: starting, loading and exporting games, and the
  server's clock.
- `scripts/lib/mcp-browser.js`, `scripts/lib/relay-client.js`: the browser session: the relay's tool side, the wait
  for a page and the check that it serves this checkout's contract.
- `scripts/agent/relay.js`: the relay, hosted by `scripts/dev.js` on its own port.
- `src/agent/`: the facade in the page, in the development page only: every action's class, arguments, domains,
  price and description (`20-commands.js`), the `state`/`results` field reference and what is withheld
  (`30-docs.js`), the reads, the screens, dispatch and the clocks (`70-time.js`), the War Room's reads and clock (`72-war-room.js`); agent mode's switch, clock and
  Settings (`75-mode.js`), the page's side of the relay (`80-relay.js`) and the clock where frames do not run
  (`85-ticker.js`). The game itself only offers `HOOKS` and `UI.clockLocked` (`src/game/50-state.js`).
- `tests/tooling.test.js`: the protocol over stdio, a game played through the tools, determinism, saves, both clocks, and
  what stays out of reach. `tests/tooling.test.js`: the HTTP transport, its checks, the token and the save directory.
  `tests/tooling.test.js`: every action classified and its arguments real, outcomes, quotes, typed text,
  multi-step builds, confirmations, the reads and the screens. `tests/tooling.test.js`: the facade is inert until
  called, and the page players get has none of it. `tests/agent-relay.slow.test.js`, `tests/tooling.test.js`: the
  relay, the browser mode and its rules, and the Settings. `tests/tooling.test.js`: one scripted session gives the
  same outcomes headless and through the relay.

The tools read the game's internals (`S`, `R`, `ACT`, `NETS`…), which are not a stable API: a refactor in `src/` can
break a tool, and the tests are there to catch that in CI. A new action in `ACT` needs an entry in
`src/agent/20-commands.js` (a class, or `API_DENY`), or `tests/tooling.test.js` fails.
