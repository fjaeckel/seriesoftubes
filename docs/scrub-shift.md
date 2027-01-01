# Scrub Shift: fight the flood yourself

A game modifier (`S.rules.mods` gets `'scrubshift'`, icon 🧽, name "Scrub Shift") for a Normal game. In the
classic game a DDoS is a number you buy your way out of: scrubbing centers, clean pipes, Flowspec that magically
knows every signature. In Scrub Shift the magic is gone. When a flood hits, your pager goes off and you open the
**War Room**: you look at what is arriving on which ports, work out what it is, and program the filters yourself,
at the right place in your network, before your customers and your bank account notice. The attacker watches
what you do and changes tactics.

It is part of the Dumpster Fire level (`DIFF.extreme`) and a switch under Mad Scientist for any level. Games started
as Dumpster Fire before it joined keep that name and their locked rules (`DIFF.extreme.was`, `diffWas()` on load).

It must be **hard**. A good player loses some fights. The skill is reading traffic, placing rules where they
help (and not where they only feel good), not hurting real users, and not running out of TCAM.

## Design goals

1. **Look, think, type.** Nothing is filtered unless you wrote the rule (one exception, learnt in the tutorial
   fight: `syncookies`). No auto-Flowspec, no Auto-RTBH, scrubbing centers clean only what your scrub filters match.
   Buying gear gives you *places to put rules* and *capacity*, never the answer.
2. **All the way through your network.** A flood enters on every transit, IX and PNI port that reaches you
   (`ddosSpread()`), at many POPs, then rides your backbone to the target. Where a rule sits decides what it saves:
   - upstream (Flowspec at a transit that offers it, RTBH): before your port, saves the port;
   - your edge ACL at a POP: after the port (a full port is already lost), before your backbone;
   - your scrubbing centers: everything diverted there (BGP takes ~15 s to move it), cleaned up to their tiers together:
     the nearest fills first, the rest spills to the next, and each returns its share over the backbone. Fights that are
     open at once share the centers, the first one served first;
   - nothing near the target helps the links the flood already crossed.
   A rule at one POP does nothing for traffic entering at another.
3. **Real traffic looks like the attack.** Every target carries a legitimate traffic mix that overlaps the
   vectors: broadband cities receive DNS answers (UDP sport 53, but short), NTP, QUIC (UDP 443), game traffic;
   gaming customers live on UDP to their game port; web hosts on TCP 443 and QUIC. A sloppy rule (`drop proto=udp`)
   "works" and kills real users. Collateral is measured and costs money and customer mood.
4. **The attacker adapts.** Every ~20–40 war-room seconds it checks how much reaches the target. If you are
   winning it mutates: new reflector port, randomised packet length, fragments, carpet bombing over the whole /24
   (a /32 blackhole or per-IP rule stops working), pulse waves (averages lie), moving the botnet to another region
   (its flood now enters at POPs where you have no rules), adding an application-layer flood that no L3/4 rule can
   touch, renting more booter time. It has a budget and a patience; hold it down long enough and it gives up early.
5. **Scarcity.** TCAM per POP router (`RG[gen].fsN`; gens without Flowspec still have a small ACL budget, see
   below), Flowspec rules per transit session, rule slots per scrubber, propagation delays, and money.
6. **Phones first.** The War Room works at 360 px with taps alone (tap a value in a traffic breakdown to add it
   as a match, chips for actions and places). A console line is there for people who like typing.
7. **Fun.** Nerdy, accurate, then exaggerated: ransom notes, the attacker taunting you in a chat pane, your boss
   asking "is it DNS?", the sales team asking for an ETA, an intern suggesting `drop all`, botnets of smart
   kettles. Names are puns (CLAUDE.md). No real company names. Easter eggs stay secret (no mention in CHANGELOG).

## Time

The game clock counts days; a fight needs seconds. When an attack starts in this mode the War Room opens
(a pager toast on phones, the panel on desktop) and **the day clock holds** while the fight runs on its own
clock: war-room seconds, one per real second at ×1, pausable, ×2/×4 available. A fight lasts 90–300 war-room
seconds by size and the attack's planned days (1 day ≈ 120 s). Closing the War Room ("hand over to the night
shift") is allowed: the rest of the fight is simulated at once with the rules you left and the attacker still
adapting, so leaving early with no rules is a loss. The outcome sets what the attack does to that day's routing,
then the day clock resumes, at its pace: the time it held is not owed (no burst of days after a long fight), and a day
that opens a fight is the last the clock runs until it is over, so no fight is handed over before anyone saw it. Only a
day forced past the War Room (an agent's `advance`, `dayTick()` in tests) hands open fights over. All fights share one
war-room clock (`S.wr.clk`, real time: a rule goes live at the same moment for every fight); the night shift playing out
one fight moves only that fight's view of it (`f.ho`, `wrNow(f)`), so it never makes another fight's pending rules or
switches live early. On a clock an agent keeps (agent mode in the player's tab, the MCP server's running clock) the
War Room has no pause: it runs in real time and the days wait for it.
Rules stay after the fight (they keep using TCAM and keep hitting real traffic that
matches until you delete them: rule hygiene matters). Several attacks at once share one War Room, one tab each.

Saves: a fight in progress is saved (`S.wr`), small and JSON-only, and resumes on load; anything
inconsistent in a save is repaired or the fight is resolved by `sanitize()`. Old saves never have the mod and never
change.

## Model (cheap: arithmetic on a snapshot, never `compute()` per tick)

At fight start take a snapshot from the last `compute()`: the exits (`E`) with `cap`, legit `used`, `k`, `city`,
`net`; the backbone headroom from each ingress city to the target city (`X.haul`-like minimum over the path, from
`R`); the target's own port (`ddosTb()`). Store it in the fight state (rounded numbers, ids not objects).

**Flows.** Traffic is a list of *components*, each `{id, leg, g (Gbps), sig, src, geo}`:
- `sig`: field → value or distribution: `proto` (UDP/TCP/ICMP/GRE), `sport`, `dport` (number, `'rand'`,
  `'eph'`), `len` (number or distribution over buckets), `flags` (TCP), `frag` ('yes'/'no'), `dst` (`'ip'` the
  target /32, or `'pfx'` spread over its /24), `l7` (for HTTP floods: `path`, `ua`, `rate`), `fp` (payload
  fingerprint, only the scrubber's pattern match can see it).
- `src`: source class ('reflectors', 'botnet: home routers', 'botnet: hosting', 'spoofed', 'resolvers',
  'subscribers'…) and `geo` region weights (Europe / Americas / Asia-Pacific), which map onto your ingress POPs
  through the spread.
Legit components come from the target type (table per `BIZ_T` kind and for `bb:` cities). Attack components come
from the vector (`DDOS_VEC` keys, extended with realistic signatures) and the attacker's mutations.

**Matching** (port the artifact's idea): a rule is `{id, where, act:'drop'|'limit', val, conds:[{f,op,v}], at}`;
a condition matches a fraction of a component (distributions and ranges give fractions, `'rand'` source ports
give a share of 1024–65535). A rule drops `match × (1 − keep)` of a component at its place. Tables:
`where` is `edge:CITY`, `fs:EXITID` (a transit with Flowspec), `scrub`, `host` (the customer's own port, last
resort, after everything), and blackholes are separate (`rtbh` on the /32; on carpet floods useless).

**Each tick (1 war-room second)**, per component, per ingress exit:
1. upstream: RTBH, Flowspec at that exit;
2. the port: what fits, shared with legit traffic on it (a full port drops everyone's traffic, collateral);
3. edge ACL at that exit's city (within TCAM);
4. if diverted: scrub filters at the scrubbing center, capacity of the tier, knobs (`synauth`: answers SYNs,
   ~1% of real connections fail; `pattern`: payload fingerprints, costs a scrub rule each; `challenge`: L7);
5. backbone to the target (a full path drops legit traffic riding it, collateral);
6. the target's port: what is left versus the target's own bandwidth → target served fraction `tf`
   (same formula as `ddosLoad`: `min(1, 2·tb/(deliv+tb))`).
Legit components go through the same rules: what your rules drop of them is collateral (and visible: "rule 7 is
dropping 12% of real DNS answers for Frankfurt subscribers").

**Score**: integrate over the fight `tf` (availability of the target), collateral (share of everyone else's
traffic lost, ports + backbone + your rules' false positives), and spend. Grade S/A/B/C/F. S is rare.
Outcome feeds the day: `a.wrF` per ingress city (what is left of the flood after your rules) replaces automatic
Flowspec in `ddosLoad()` for this mode, so the day's routing, revenue, SLA penalties and customer moods follow
what you actually did. A win pays a bonus (a grateful customer, sometimes a referral offer), an S grade a bigger
one; an F costs mood and SLA penalties the classic way.

**Attacker AI** (seeded `Math.random`, deterministic in tests): state `{phase, budget, patience, last
efficacy, history of mutations}`. Every check: efficacy = 1 − tf. If efficacy < 0.35 it picks a mutation it has
not used against a rule that is now working (a rule matching on `sport` invites a port change; on `len` invites
randomised lengths; on `dst` invites carpet; many rules at one region's POPs invites moving the botnet; L3/4 rules
everywhere invite an HTTP flood). If efficacy is high it may escalate (more Gbps). Patience falls while efficacy
stays low; at 0 it gives up ("the booter's free trial ran out"). Chaos spicy: smarter (more mutations, faster
checks, bigger budget). First fight of a game is a gentle tutorial flood (one reflection vector, no mutations).

## Places and budgets

| Place | Needs | Budget | Live after | Notes |
| --- | --- | --- | --- | --- |
| `edge CITY` | a POP | `RG[gen].fsN` TCAM entries, minimum 8 for gens without Flowspec (plain ACLs) | 3 s | after the port |
| `fs EXIT` | a transit exit whose network offers Flowspec (deterministic by network id hash, about a third; content/IX/PNI never) | 16 per session, $500 a rule (in-game money) | 8 s | before the port |
| ticket at a Tier 1 | transit without Flowspec | 2 per session | 75 s | "their NOC applies it by hand" |
| `scrub` | a scrubbing center (existing `S.scrubs`) | 64 rules per center tier step | 2 s, divert 15 s | one rule set for every center; they clean up to their tiers together; over that they drop blindly |
| `host` | always | 32 | 2 s | the customer's own box: saves nothing upstream |
| `rtbh` | transit/IX (existing semantics) | – | 10 s | kills the target, saves the rest; carpet defeats it |
| knobs | `syncookies`, `synauth` (scrubber), `challenge` (scrubber), `dnsonly` (broadband resolvers refuse random names) | – | – | |

Values in rules are checked where they are typed: ports and lengths 0–65535, `rate` up to 1,000,000, a limit 1 to
10,000,000 Mbps, at most 8 matches. A saved rule with anything unreadable is dropped by `sanitize()`, never read as
another rule.

## UI

- **War Room panel/sheet** with tabs: *Traffic* (top-N breakdown by field, at a chosen point: `net`, an exit,
  a city's edge, `scrub`, `target`; bars; tap a value to add it as a match), *Rules* (list by place with hits
  in Gbps, collateral per rule, TCAM use, delete), *Map* hint (ingress POPs glow on the main map by flood size),
  *Log* (packet dump samples like tcpdump, the attacker's chat, your boss, sales).
- A rule builder: place chip → action chip → matches (from taps or typed) → deploy. A console line accepts the
  same as text (`acl fra drop proto=udp sport=53 len>1000`, `fs <exit> drop …`, `scrub drop …`, `rtbh on`,
  `divert on`, `top sport at fra`, `dump`, `rules`, `del 3`, `help`).
- Header: target, attack size, target availability, collateral, elapsed / left, attacker mood, speed, pause.
- Postmortem at the end: grade, what got through where, your best and worst rule, a joke.
- The NOC window (`94-dashboard/94-noc-war-room.js`): the War Room is a window of the wallboard, drawn by the same
  `wrHtml()` from the copy of `S`; panes, the traffic view and the rule builder stay in that window, every change (rules,
  switches, console lines, clock, hand-over) runs in the game tab. The copy carries the console (`UI.wrCon`) only while a
  fight is open. Between fights the window shows the shift's grades and standing rules.

- Clues (`85-incidents/18-scrub-shift-clues.js`), so that a fight is hard but never vague. They name a field or a place,
  never the value to filter on:
  - every value in *Traffic* says what its match catches on an ordinary day (`wrUsual()`: the snapshot without flood and
    rules); five percent of the traffic and three times the usual is marked. It asks the match, not the label:
    `sport>1023` is where real clients live too;
  - a note over *Traffic* and *Rules* (after the lesson) says what the flood that hurts most is like, which field shows it
    and where a filter would help or why the ones there do not (`wrClue()`);
  - the builder previews the rule: shares of the flood, the customer's real traffic and everyone else's (`wrPreview()`);
  - the header names the flood of the moment (`wrNowNm()`), not the one the fight opened with.

## Code layout (follow `edit-the-game`)

- `src/game/10-catalog/` or the mode file: signatures, legit profiles, constants.
- `src/game/85-incidents/15-scrub-shift.js`: fight state, snapshot, tick, matching, attacker AI, scoring,
  outcome; `wrStart(a)`, `wrTick(dt)`, `wrResolve(fight)`, `wrActive()`, pure helpers `wrMatch()`.
- `src/game/80-simulation/25-ddos-flood.js`: in this mode, use `a.wrF` instead of automatic Flowspec; scrubbers
  clean only what the fight's scrub rules matched; Auto-RTBH never fires.
- `src/game/40-progress/30-rules.js`: register the mod; title screen option (`95-modals/40-title.js`).
- `src/game/80-simulation/50-sanitize.js` + `newGame()`: defaults and repair for `S.wr`, `S.wrRules`, stats.
- `src/game/90-actions/82-scrub-shift.js`: actions (add/del rule, rtbh, divert, knobs, speed, pause, close,
  console line); each gets an entry in `src/agent/20-commands.js`.
- `src/game/93-ui/` or `95-modals/`: the War Room; `src/styles/NN-scrub-shift.css`; phone rules in `60-phone.css`.
- Clock hold: the day clock does not advance while a fight is open (`runClock`).
- i18n: every string through `tr()`, English in `src/i18n/en.js`, all translations in `site/i18n/*.js` via
  `scripts/i18n-add.js`. Console command words themselves stay as typed (`acl`, `drop`, field names).
- Tests: `tests/scrub-shift-1.test.js` (seeded): matching fractions; a rule at the wrong POP saves nothing; a
  full port is not saved by an edge ACL but is by Flowspec; a sloppy rule causes collateral; the attacker mutates
  when beaten; fight resolves and feeds `ddosLoad`; save/load mid-fight; old saves unchanged.

## As built: the engine (decisions and numbers)

- **When attacks come.** The presets keep their meaning: Best Effort and Change Freeze have no DDoS, in this mode too.
  With the mod on, attacks may start after day 20 (40 in the classic game) at the classic rate. The first attack of a
  game is the lesson: NTP reflection, three times what the target uses, no carpet, no mutations, 90 s.
- **Sizes.** An attack is sized to hurt its target, not by the classic heavy tail: 3–6× the target's own bandwidth
  (SYN 1.2–2.5×, HTTP 0.4–0.8×: they go for the server, not the pipe), capped at 30–90% of all your ports to the world,
  so sometimes the ports hold and sometimes the fight starts upstream.
- **The day.** An attack in this mode lasts one day longer: on the day it starts it does nothing to routing while its
  fight is open (the clock holds), and from then on it routes as the fight left it (`a.wrF`: per ingress city what
  reaches the ports `u` and what leaves the edge `e`, and the target's availability `tf`). An attacker that gave up
  ends the attack the next day. Auto-RTBH, auto-engaged scrubbing and automatic Flowspec never act in this mode.
  A day forced past an open War Room (the agent's `advance`, tests) hands every fight to the night shift first. Agents
  fight with the `war_room` read, `act wrAddRule`/`wrCmd`, and `war_room_run`, which runs the War Room clock with the
  agent's clock ([MCP.md](MCP.md#the-clock)); `advance` stops when a fight opens.
- **Fight length.** 120 s per planned day, 120–300 s (the lesson 90 s).
- **The target.** Its port is 1.5× its bandwidth; real users send 0.8× of it. HTTP bots cost the application three
  times what a visitor does; a SYN flood fills the connection table (5% of the bandwidth in SYNs) unless `syncookies`.
  Water torture (broadband targets only, a late mutation) comes from your own subscribers and only `dnsonly` stops it.
  `synauth` also drops spoofed ACKs (out-of-state), so ACK floods are a scrubber job.
- **Score.** `100 × availability − 200 × collateral share` (collateral: everyone else's traffic lost at full ports, on a
  full backbone and to your rules' false positives, against everything you served). After the attacker gives up, the
  rest of the fight counts as served. S ≥ 95 with under 0.2% collateral and 95% availability, A ≥ 85, B ≥ 70,
  C ≥ 52, F below. Bonus cash `4000 × era` for B, twice for A, four times for S; the target's mood +8/+8/+4/−5/−15;
  more than 0.3% collateral pays service credits (half the share of a month's revenue).
- **Rules after a fight** stay and keep their slots. A rule scoped with `dst=ip`/`dst=pfx` names that fight's customer's
  prefix (`r.t`): in another customer's fight it matches nothing. A rule at a POP (or a transit's Flowspec there) that is not scoped
  to the victim (`dst=ip`/`dst=pfx`) costs the city the share of its everyday traffic it matches, in `compute()`.
- **Attacker.** Patience 1, −0.25 per check where it got less than 35% through (−0.17 at BGP at 3 a.m., which checks every
  12–25 s instead of 20–40 s, has 1.5× the budget and sometimes mutates twice); it gives up at 0. Budget: 1.8–2.4× its
  size for the whole fight (escalation ×1.5 burns it faster; out of budget it goes home too).
- **Difficulty** (`node scripts/scrub-shift-difficulty.js 2`, 92 fights each, three POPs, game server, web host and
  a city's subscribers, with and without a 100G scrubber): doing nothing F 92/92; `drop proto=udp` everywhere F 92/92;
  a competent defender (precise rules scoped to the target at every ingress POP, upstream where a port is full, the
  scrubber for what only it sees, answering each change of tactics in 10 s) S 5, A 57, B 17, C 7, F 6; the same in
  2 s: S 38, A 41, B 3, C 3, F 7. (One page plays every fight, the dice reseeded for each: about 0.5 GB and two
  minutes.) Gaming floods without a scrubber, and floods that fill ports where no upstream
  sells Flowspec, are meant to be lost.
