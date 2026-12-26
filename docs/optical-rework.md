# Optical model rework: design

As of 4 December 2026 · Frederic Jung · design doc: https://claude.ai/artifact/HnzVTsgTzodoB3G6jkDTSL

## Summary

The game should count a fiber pair's capacity in spectrum (GHz), not in channel slots. Today a pair holds 64 or 128 channels whatever their speed, so it carries 2–5× what a real pair does on land and about 10× under the sea.

The rework has ten parts: five that fix the model, in order of payoff, four that make the optical layer a network of its own (whose line system it is, which kind, how line systems connect, whether you own them), and one for latency.

1. **Spectrum.** Each line system gets a THz budget and each optic a channel width, so faster optics fit fewer channels.
2. **Subsea power.** A subsea pair is capped at about 25 Tbps by the power reaching its repeaters, on the 24-pair branched cable systems of #530.
3. **Ports by running rate.** Router ports follow the speed an optic is really running at, and the client ports a sold wave hands to its buyer.
4. **Glass cheap, lighting dear.** Pairs in a trench stop being scarce, and amplifier huts cost what they really do.
5. **Reach.** Coherent reach comes down to roughly what vendors ship today.
6. **Vendors on the line.** A transponder on another vendor's line system is an alien wave and loses reach.
7. **A menu of line systems.** Seven options, from a hut-free metro box to a long-haul Raman system, chosen per pair.
8. **An optical grid.** ROADMs join fibers at a POP, so express waves cross cities with no router, and waves can be sold through a POP (#58, #518).
9. **Renting spectrum.** Rent blocks on another carrier's line system and light them with your own optics, as its tenant.
10. **Latency.** Unchanged by spectrum and power; new levers are straight builds (1.03× great circle) and hollow-core fiber (0.68× the latency).

Capacity per pair falls, so late-game networks need more pairs and more line systems for the same traffic. Old saves keep what they have lit: nothing a player built goes dark.

Building a step? Start with the agent guide at the end of this document.

**As built (December 2026).** Every step is built, on top of #530, behind one switch: `optRw()`, true in a Normal game
started with the **Real optics** challenge option, or in a scenario with `rules.optics` (the first is *Pair Pressure*:
50 Tbps of your own glass from Dallas to Frankfurt). With it off, games, saves and balance are as before; only the
#533 and #534 speed fixes, the #344 broker switch, the #383 fiber template and #538's route totals reach every game.
Making the rework the default later means turning the switch on for new games; the old-save rules (grandfathering,
reach grace) are already in place. Choices made while building that the design left open:

- The subsea power cap is per *lit* pair, like spectrum, so lighting another pair is what raises it.
- In Real optics games the Hyperscaler resale desk sells no more pairs per trench than a classic trench holds (8),
  until a playtest retunes its IRU prices for 24-pair trenches. Leased dark fiber keeps today's amplifier prices.
- A joined fiber runs the weakest line system of its spans on every pair. Express waves never ride rented spectrum.
- A migration night booked for a pair is checked again on the night and called off (refunded) if it no longer fits.

## How the game models it today

Capacity is counted in channel slots: a line system has a fixed number, each optic fills one, and a fiber carries the sum of its optics. The code is in `src/game/10-catalog/50-dark-fiber.js` and `60-reach-and-subsea.js`.

| Part | Today | Where |
| --- | --- | --- |
| Line systems | Rainbow-in-a-Box (fixed mux) 16 channels · ROADMaster (C-band) 64 · ROADMaster C+L 128 | `DF_SYS` |
| Pairs | Own trench 4, or 8 from a high level · own subsea cable up to 8 · each extra pair = another ROADM + amplifier chain | `pairsMax`, `chMax` |
| Optics | 400ZR+ 400G @ 1,500 km · 800ZR+ 800G @ 900 km · 1.6T transponder 1.6T @ 4,000 km, falling to 400G @ 12,000 km · 3.2T transponder 3.2T @ 1,500 km | `OPT` |
| Subsea reach | ×1.5 on subsea, plus two cable upgrades that stretch the slower modes; no regens at sea | `reachOn`, `SUB_UPGRADES` |
| Regens | Up to 8 sites split a route into shorter spans | `REGEN_MAX` |
| Amplifiers | One every 100 km, $8k once and $300 a month | `AMP_EVERY`, `AMP_COST`, `AMP_MO` |
| Router ports | Nominal optic speed ÷ router port speed, per end; channels sold whole as managed waves take none (#519) | `chPorts`, `mwChans` |
| Capacity market | Managed waves of 100G–1.6T ride one channel each; alien waves are sold as channel slots | `37-fiber-market.js` |

## Where it drifts from real networks

The biggest gap is capacity per pair: channels have no width in the game, and subsea pairs have no power limit. Figures for real networks are approximate, as of mid-2026.

**Capacity per fiber pair, at the fastest optic each system allows (Tbps).** Today a game pair carries 2–9× a real one; the proposal lands inside the real range.

| Pair | Game today | Real networks (approx., mid-2026) | Proposed |
| --- | --: | --: | --: |
| Land, C-band | 102.4 (2.3× real) | 40–50 | 43.2 |
| Land, C+L | 204.8 (2.3× real) | 80–100 | 86.4 |
| Subsea, transatlantic | 204.8 (9.1× real) | 15–30 | 24 |

Game: `DF_SYS` and `OPT` in `src/game/10-catalog/50-dark-fiber.js` at full rate.

1. **Channels have no width.** A 400ZR channel fits a 75 GHz slot; 1.6T at about 200 Gbaud needs 150–170 GHz. A pair has fixed spectrum (C-band 4.8–6 THz, C+L about 12 THz), so faster optics mean fewer channels. The game puts 64 or 128 of any speed on a pair.
2. **Subsea pairs are as big as land pairs.** Real subsea pairs are limited by the electrical power reaching the repeaters and carry about 15–30 Tbps; new cables add pairs instead (12–24). The game allows few pairs (8) at land size. Big Blue Tube in #519 carries 462 Tbps on three pairs; a whole modern transatlantic cable carries 250–350 Tbps on 12–16.
3. **Reach is generous, about 2×.** 400ZR+ runs 400G for a few hundred to about 1,000 km (game: 1,500). 1.6T reaches well short of 4,000 km on land. Transatlantic best cases are 1.2T per carrier (#68), so transatlantic 1.6T is a step ahead.
4. **Router ports use the optic's nominal speed.** A 1.6T shelf running at 800G on a long span still takes two 800G ports; a real muxponder would present one 800G client. A partly sold channel frees none of its ports.
5. **Glass is scarce in the wrong place.** Real trenches carry cables of 48–432 fibers; what limits you is the cost of lighting a pair. The game caps pairs at 4–8 and charges $300 a month for an amplifier hut that really costs tens of thousands a year.
6. **Smaller points.** The fixed mux has 16 channels (real ones 40–96). 3.2T optics and routers are ahead of anything shipping, which is fine as late-game tech. Alien waves are sold as slots, where real spectrum is sold in GHz.

## Goals and non-goals

The goal is a fiber that behaves like real DWDM within a factor of about 1.5, while staying a cartoon a phone player gets in one look.

Goals:

- Capacity per pair within about 1.5× of real for each line system, on land and under the sea.
- Real trade-offs between optics: fast and short with few channels, or slower, longer and more of them.
- Late-game growth comes from lighting more pairs and more cables, which is where real networks spend.
- Old saves keep loading and keep every channel they lit (CLAUDE.md: saves are sacred).
- One number for the player per fiber: "x of y GHz used" next to the Tbps they already see.

Non-goals:

- No physics engine: no OSNR, nonlinearity or per-span loss budgets. Reach stays a table per optic.
- No automatic optical planning: express waves follow a path the player picks (#58), and spectrum is a budget per span, not a grid of frequencies to keep continuous.
- No new hosting or runtime cost: the model must stay as cheap as `dfLit()` is today.

## Proposal 1: spectrum instead of slots

Each line system gets a budget in GHz per pair, and each optic takes a fixed width of it, at any speed it runs. That alone brings a land pair from 102–205 Tbps down to about 44–88 Tbps at 1.6T.

| Line system | Today | Proposed budget per pair |
| --- | --- | --- |
| Rainbow-in-a-Box (fixed mux) | 16 channels | 1,200 GHz (16 × 75 GHz, fixed grid) |
| ROADMaster (C-band) | 64 channels | 4,800 GHz |
| ROADMaster C+L | 128 channels | 9,600 GHz |

| Optic | Width | C-band pair at full rate | C+L pair at full rate |
| --- | --- | --- | --- |
| 400ZR+ | 75 GHz | 64 ch · 25.6 Tbps | 128 ch · 51.2 Tbps |
| 800ZR+ | 150 GHz | 32 ch · 25.6 Tbps | 64 ch · 51.2 Tbps |
| 1.6T transponder | 175 GHz | 27 ch · 43.2 Tbps | 54 ch · 86.4 Tbps |
| 3.2T transponder | 300 GHz | 16 ch · 51.2 Tbps | 32 ch · 102.4 Tbps |

The fixed mux takes optics up to 150 GHz, as real 800G fixed muxes do: 8 × 800ZR+ or 16 × 400ZR+ fill it. Transponders, 175 GHz and wider, need a ROADM.

An optic keeps its width when it falls back to a slower mode, because the baud rate stays and only the modulation drops. So a long span loses capacity without freeing spectrum, which is the real trade-off between optics and regens.

In code:

- `DF_SYS[*].ghz` and `OPT[*].ghz` replace `DF_SYS[*].max`; `chMax(l)` becomes `ghzMax(l)` (budget × lit pairs) and `ghzUsed(l)` sums widths over the runs of one optic, the same loop as `dfLit()`.
- `addCh` and the optic-count control refuse an optic whose width no longer fits, and say how many more of it fit.
- Alien waves are sold in 75 GHz blocks (`soldSlots` becomes sold GHz), so a buyer's 1.6T takes three blocks, as on real open line systems.
- The fiber panel shows "1,925 of 4,800 GHz lit" beside the Tbps bar, and each optic row says how many more fit.

## Proposal 2: subsea pairs limited by power

A subsea pair carries at most what its repeaters' power allows, about 18–28 Tbps by the length of the route it lights. This builds on branched cable systems (#530): new glass is already laid with 24 pairs per segment (8 in older glass), and each route owns its own pairs. A transatlantic route on 16 pairs then tops out near 400 Tbps, close to real cables.

| Cable length | Power cap per pair | 16 pairs | 24 pairs |
| --- | --- | --- | --- |
| up to 3,000 km | 28 Tbps | 448 Tbps | 672 Tbps |
| 6,000 km (transatlantic) | 24 Tbps | 384 Tbps | 576 Tbps |
| 10,000 km and more (transpacific) | 18 Tbps | 288 Tbps | 432 Tbps |

The cap falls in a straight line between those lengths.

How it plays:

- **Two limits per pair.** Spectrum (Proposal 1; subsea pairs are C-band, 4,800 GHz) and power. A route's lit capacity is the smaller of its optics' sum and the power cap × the pairs it owns. An optic that would only add stranded capacity is refused with "this pair is at its power limit: light another pair".
- **The cap follows the route, not the segment.** A route's signal crosses every segment on its way (`l.cg`), trunk and branch, so its cap comes from the route's whole length (`l.km`). Perth–Sydney on a branched system gets the cap of its full sea path, not of the Perth–BU trunk alone.
- **Pairs stay #530's.** Each segment holds its glass's pairs (`segs[*].cap`: 24, or 8 for older glass), routes own theirs (`l.fp`) at #530's pair fee, and a full segment refuses another route. Nothing here changes how many pairs a cable has: only what each pair can carry.
- **The subsea upgrades change meaning.** Premium submarine terminals and Optical engineering already stretch the slower modes; they also add 10% and 20% to the power cap, which is what real terminal upgrades buy on an existing cable. Bought per system, they count for every route on it.
- **Consortium seats** are sold as whole pairs with the route's cap, so a seat says "1 pair · up to 24 Tbps". Since 5.11 a seat has no regen sites, like an own cable, so its cap and its reach both come from its whole length. It does take premium submarine terminals in its landing stations (#541), which stretch its long-haul modes as on an own cable; optical engineering stays the consortium's.
- **Catalog cables and leased waves.** A leased wave over a branched catalog cable already knows its BUs and length (#530); its carriers follow the reach rules of Proposal 5 on that length. The seller's power is not modelled.

In code: `subPairCap(l)` beside `subReach()`, from `l.km` and the system's upgrades; `dfLit()` takes the `min` with `subPairCap(l) × l.fp` only when `l.sub`. No new saved field: pairs, segments and routes are #530's `S.cabsys` and `l.cg`/`l.fp`.

## Proposal 3: router ports from what a channel really hands over

A channel takes router ports for the traffic it hands to your router, not for its optic's name: ports = the channel's own share of its running rate ÷ the router's port speed, rounded up. This finishes what #519 started.

| Case | Today | Proposed |
| --- | --- | --- |
| 1.6T transponder at full rate, 800G router | 2 ports | 2 ports |
| 1.6T transponder running at 800G (long span), 800G router | 2 ports | 1 port |
| 1.6T channel with 800G sold as a managed wave, 800G router | 2 ports | 1 port |
| 1.6T channel sold whole | 0 ports (#519) | 0 ports |
| 400ZR+ pluggable, any router | 1 port | 1 port (the optic is the port) |

Rules:

- **Transponders hand over clients.** Its running rate (`optG()`) minus what is sold on that channel, divided by the router's port speed. The sold part goes to the buyer's client ports on the shelf.
- **Pluggables are the port.** A ZR+ optic sits in a router port, so it always takes exactly one and cannot be handed to a buyer. Managed waves are sold only on transponder channels; waves already sold on pluggable channels in old saves keep running and keep their port.
- **Which channel carries a sold wave** stays the greedy fill of `mwChans()`, extended to report the partial channel and how much of it is sold.

This is the accounting #518 needs: an express wave through a ROADM would take client ports only at its two ends. Proposal 8 builds on it.

## Proposal 4: glass is cheap, lighting is dear

Your own trench holds up to 24 pairs, and the cost moves from the glass to the huts and gear that light it. Today the pair cap is what stops growth; after this, money is.

|  | Today | Proposed |
| --- | --- | --- |
| Pairs in your own trench | 4, or 8 from a high level | 24 (a 48-fiber cable) |
| Amplifier hut, per 100 km of route | $300 a month per pair's chain | $600 a month, shared by every pair on the route |
| Amplifier, per pair per 100 km | $8,000 once | $12,000 once |
| Lighting a pair | Its ROADM + amplifiers | Unchanged: its ROADM + amplifiers |

Why it is closer to real life: a hut has power, cooling and a site lease whatever it serves, and each extra pair only adds amplifier cards in the same hut. So the first pair on a route is expensive and the fifth is cheap, as for real carriers.

What players feel: a long route costs more a month from the first pair, and each pair after it is cheaper than today. The high-level unlock that doubles pairs today (`PAIRS_LV`) becomes a bulk optics contract: every optic 15% cheaper, the volume price real carriers get.

Leased dark fiber stays one pair per lease, as now. The lessor's huts are in its price.

\#530 already bills subsea repeaters this way: once per segment, split between the routes over it (`sysAmpMo()`). Land takes the same function rather than a second one: a trench is a one-segment system, and the pairs lit in it are its routes.

## Proposal 5: reach closer to what ships

Full-rate reach comes down by about half, and every optic gains a middle mode, so speed falls off in steps over distance instead of a cliff. Subsea keeps its ×1.5 and its two upgrades.

| Optic | Today (land) | Proposed (land) |
| --- | --- | --- |
| 400ZR+ | 400G @ 1,500 km · 200G @ 3,000 | 400G @ 800 km · 300G @ 1,500 · 200G @ 3,000 |
| 800ZR+ | 800G @ 900 · 400G @ 1,800 · 200G @ 3,600 | 800G @ 600 · 600G @ 1,200 · 400G @ 2,000 · 200G @ 3,600 |
| 1.6T transponder | 1.6T @ 4,000 · 1.2T @ 5,500 · 800G @ 7,000 · 400G @ 12,000 | 1.6T @ 1,500 · 1.2T @ 3,000 · 800G @ 5,500 · 400G @ 12,000 |
| 3.2T transponder | 3.2T @ 1,500 · then as 1.6T | 3.2T @ 600 · then as 1.6T |

What changes on the map:

- **Transatlantic own cables** (about 6,000 km) run 800G per carrier at first, and 1.2T with Premium submarine terminals. That matches the real deployments cited in #68 (1.2T across the Atlantic, 800G across the Pacific).
- **Regens matter on land again.** A 2,000 km route at full 1.6T needs one regen site where today it needs none.
- **Leased waves** follow the same carrier limits (`subCarrier()`), so a leased wave across the Atlantic rides 800G carriers: the 6.4T wave becomes 8 × 800G there instead of 4 × 1.6T (\`LT\[\*\].car\` per route, not one number).

**Old saves get 90 days.** A fiber lit before this step keeps today's reach for 90 game days, with a badge on its panel and one notice in the NOC; then its optics fall to the modes the new table allows. The end of the grace is saved as `S.reachGrace` (an old save: its load day + 90; a new game: 0), with a repair in `sanitize()`.

## Proposal 6: vendors on the line

Each line system and each transponder belongs to a vendor. A transponder on another vendor's line system is an alien wave and gives up about 15% of its reach, as on real open line systems.

| Gear | Vendor | Alien on another line system |
| --- | --- | --- |
| ROADMaster 9000, ROADMaster C+L | Sienna | — |
| Sienna WaveMagic 1.6T, 3.2T | Sienna | −15% reach |
| Knockia Knock-Knock 1.6T transponders (new), Open Sesame OLS and Metro Gnome DCI | Knockia | −15% reach |
| 400ZR+, 800ZR+ pluggables | Ackackia, Sizzle | none: built to the open ZR+ standard |
| Rainbow-in-a-Box (fixed mux) | generic | none: passive filters |

What it adds:

- **A real trade-off.** The other vendor's transponders are cheaper or arrive sooner; mixing costs reach, and sometimes a regen.
- **Incidents with a cause players can avoid.** "A ROADMaster firmware update dropped third-party waves on 3 fibers for 6 hours." It hits mixed fibers only, like the router interop failures the game already has.
- **Spares and demo units per vendor**, which the supply and specialist systems already know how to handle.

In code: `v` on `DF_SYS[*]` and `OPT[*]` (the router models already carry one); `optModes()` applies the penalty when `OPT[o].v !== DF_SYS[l.sys].v` and the optic is not open-standard. Nothing new is saved: the vendor follows from what is installed.

## Proposal 7: a menu of line systems

The line system becomes a real choice per fiber, with each option good at one thing: short and cheap, open, big, or far. Today it is a ladder of three where each rung replaces the last.

| Line system | Vendor | Spectrum per pair | Reach | Cost per pair | Unlock | What it is for |
| --- | --- | --- | --- | --- | --- | --- |
| Rainbow-in-a-Box (fixed mux) | generic | 1,200 GHz, fixed 75 GHz grid | as listed | $25k | level 2 | The cheap start. Passive: every optic added or removed needs a site visit (2 days) |
| Metro Gnome DCI (new) | Knockia | 4,800 GHz | spans of 120 km at most | $15k | level 2 | Metro rings and data center links: no amplifier huts at all |
| ROADMaster 9000 | Sienna | 4,800 GHz (C) | as listed | $60k | level 3 | The all-rounder; reconfigured remotely, and the base for express waves (#518) |
| Open Sesame OLS (new) | Knockia | 4,800 GHz (C) | −5% for every optic | $50k | level 3 | Open to all: no alien-wave penalty for anyone, and alien waves sold on it fetch 20% more |
| Raman Noodle (new) | Sienna | 4,800 GHz (C) | +25% for every optic | $110k, huts cost double | level 5 | Long haul: fewer regens. Raman pumps burn dirty connectors (an incident of its own) |
| ROADMaster C+L | Sienna | 9,600 GHz (C+L) | as listed | $140k | level 6 | Capacity. A ROADMaster 9000 grows into it in place, with no outage |
| ROADMaster Triple Band (new) | Sienna | 14,400 GHz (S+C+L) | −10% for every optic | $300k | level 9 | Late-game capacity, ahead of anything shipping today, like the 3.2T optics |

How choosing plays:

- **One line system per pair**, so a route can run a C+L pair for bulk and a Raman pair for the long wave that must not regen.
- **Changing a lit pair's line system is a migration.** Its channels go down for a night, unless you first move their traffic to another pair; then it is free. Growing C into C+L is the one change with no outage.
- **Vendors follow Proposal 6.** A Sienna transponder on Open Sesame loses nothing; on a Knockia Metro Gnome it is alien.
- **Subsea stays as it is:** an own cable's terminal is its line system, and its options are the two subsea upgrades.

In code: `DF_SYS` gains `metro`, `open`, `raman` and `scl` beside `lite`, `roadm` and `cl`, each with `ghz`, `v`, `reachX`, `maxSpan` and `hutX`. A per-pair system means `l.sys` becomes `l.sysP` (one id per pair); `sanitize()` fills it from `l.sys` for every pair of an old save, and an unknown id becomes `roadm`.

## Proposal 8: an optical grid

ROADMs at a POP can join one fiber's line system to another's, so a wave can run London–New York–Ashburn on glass alone: it takes spectrum on every span and router ports only at its two ends. This is what #58 and #518 ask for, and what real carriers call optical bypass or express waves.

The pieces:

- **Degrees.** A ROADM node at a POP switches between as many fibers as it has degrees: ROADMaster and Raman Noodle come with 2, and a degree card ($40k) adds one, up to 8. Rainbow-in-a-Box and Metro Gnome are terminals: they end a fiber and switch nothing.
- **Express waves.** You pick the two ends; the game offers three paths (shortest, fewest regens, most diverse from your other links), and you can tap POPs to change one. Nothing is laid on its own, as #58 asks. The wave is one optic end to end. It needs its width free on every span, its reach is the path's whole length, and an OEO regen card can be placed at any POP on the way (no router port). In routing it is a link like a leased wave, with its optic's running rate.
- **Glass-only sites.** A POP on an express path needs a ROADM, not a router: a new, cheap "optical site" (hut, ROADM, no broadband, no peering) lets players build a long-haul grid through cities they don't sell in.
- **Joins.** For #58's whole-fiber case, two dark fibers that meet at a POP can be joined into one longer fiber: one line system end to end, no ROADM, the capacity of the weaker span, and nothing can be dropped at the join.
  - *As built (step 5a).* A joined fiber is one link a–c with `l.spans = [span from a, span to c]`: each span is the fiber as it was (`jnKeep()`: ids, trench, km, line system, pairs, regens, straight/hollow core; no optics), and a span may itself be a joined fiber, up to 8 spans. It runs one line system on every pair (`l.sysP` all the same, so never a mix): the weakest present on any pair of either span (least GHz, then least reach, a span limit counting as none), on the smaller pair count; a Metro Gnome join is refused when its optical spans over the joined length (with both spans' regens) pass 120 km. `km` is the sum (so `spanKm()` and the optics' modes follow), regen sites the sum of the spans', `linkLat()` the sum of the spans' latency. Optics lit on both spans become end-to-end channels (one per matching pair; the a- and c-side transponders stay, the two at the join go on the shelf), unmatched ones go on the shelf, and the end-to-end set is trimmed to the joined spectrum. Free, no outage.
  - *Cuts.* Its cut units are its spans' own trench keys rather than a new `jn:id:span` key, so a cut in a span's trench still takes out anything else in that trench (a wave leased into it) together with the joined fiber; `cutUnit()` picks a span by length and the cut message names it.
  - *Refused* while either fiber is being built, cut, down, has a pair down (`l.pDown`) or a maintenance night booked (`l.mnt`). Customers on either fiber are let go after a second tap that says how many; offers on the two fibers are withdrawn. Without Real optics nothing is offered.
  - *Some pairs only* (`68-fiber-pairs.js`). `ACT.joinPairs` splices n spare pairs instead of the whole fibers: they become a joined fiber of their own with one pair lit (a line system and amplifiers over the whole length, no regens), and the two fibers keep everything lit, sold or rented on them. `pc` on a fiber or span is its share of the trench's 24 pairs (absent: all of them); the pieces have the trench key in common, so cuts and shared-risk checks see one trench. The fibers in it share its amplifier huts too (`trHuts()`). Unjoining puts pairs back into the fiber they came from, giving a fiber up hands its pairs and right of way to one left in the trench, and `trSanitize()` never lets the shares add up to more than the trench holds.
  - *Unjoin* (needs a POP or optical site at the join; customers on the joined fiber are let go after a second tap; at an optical site the optics go on the shelf) restores both fibers with their ids, each with the joined fiber's optics: the second set from the shelf, else bought at the optic's price; ports are checked at the join. Each span gets its own `sysP` and pairs back, with as many of the joined optics as its spectrum holds (any left over go on the shelf); pairs lit since the join stay lit; other changes to its line system or regens are not carried back.
  - *Saves.* No new top-level field. `sanitize()` keeps a join only in a Real optics game, with spans that are own land fibers forming a chain from a to c through one POP and ids no other link has; a broken join is dropped and its optics go on the shelf (never more capacity than the save had), and without Real optics a join goes back to its spans, dark, its optics on the shelf.
- **Vendors at the junction.** Expressing between line systems of the same vendor is free. Between vendors the wave is alien on one side (Proposal 6) or needs a regen at the junction, which is how real multi-vendor grids work.
- **Selling through a POP.** Managed waves in Lambda Bazaar can be sold on an express path between cities with no direct fiber, taking spectrum on each span and no router ports anywhere. The route market already prices city pairs, not fibers.

What goes wrong, on purpose:

- A cut on any span takes down every express wave through it, so two express waves on different city pairs can share a trench: diversity checks follow the physical spans.
- A ROADM degree card can fail at a pass-through POP and drop the waves through it while that POP's routers see nothing wrong: the NOC shows the path, not just the ends.
- Spectrum runs out on the busiest span first, so the grid's bottleneck is a fiber you may not think of as busy.

In code: `S.lps` holds express waves (`{id, a, b, path:[fiber ids], o, regen:[cities], sold?}`), with defaults in `newGame()` and checks in `sanitize()` that drop any path whose fibers or ROADMs are gone. A map from fiber to the express waves on it is rebuilt when `S.lps` or a fiber changes, so `ghzUsed(l)` adds them in the same pass as its own channels. On the map an express wave is a thin line drawn along its spans, not a new arc.

**Built on #530's branched cables.** A branched subsea system is already this grid under the sea: segments between landings and BUs, routes that cross several of them, cuts per segment. The land grid reuses it instead of inventing a second model:

- **Spans are segments.** An express wave lists its spans as #530's routes list theirs (`cg`), and a cut is per span, in the same `kind:id:span` form as `cab:cid:i`, so diversity checks, cut messages and repairs work unchanged.
- **One highlight.** Selecting a wave already lights the parts of its cable and names them in the link panel ("the trunk and the Bilbao branch"); express waves use the same drawing, which is also what #60 asks for customers.
- **ROADM BUs.** #530's switchable BUs (and their `buwss` incident) are the undersea degree. With spectrum in GHz (Proposal 1), a late upgrade lets one trunk pair's spectrum be split between two legs, as real ROADM-BUs do, instead of a whole pair per leg.
- **Across the landing.** An express wave can run from a subsea route onto land fiber through the landing POP's ROADM, with no router at the landing: how real cables reach inland data centers.
- **Words kept apart.** #530 calls cutting a BU into a live trunk a splice. Joining two land fibers end to end at a POP is called a join here, so the two never share a name.

## Proposal 9: renting spectrum on someone else's line system

You can rent 75 GHz blocks on a computer-run carrier's fiber and light them with your own transponders: a route before you own glass. It is the buy side of the alien waves you already sell in Lambda Bazaar, and it needs the GHz unit Proposal 1 introduces.

- **What you get.** A link like your own fiber: your optics, your reach on that route's length, your router ports. The host's line system decides the vendor, so Proposal 6's penalty applies to your transponders.
- **What you pay.** A monthly price per block, set by the same route market as the waves you sell (`cmList`), with a term of 1–3 years.
- **What you cannot control.** You are a tenant:
  - the host's maintenance windows, announced a week ahead, take your waves down for a night;
  - a cut on the host's fiber is your outage, and you cannot hurry its repair;
  - a noisy neighbour on the same pair can push your optics one mode down for days;
  - the host can refuse optics wider than it sells (no 3.2T on a 150 GHz block), and where geopolitics keeps a route's dark fiber off the market (5.11), its spectrum is not for rent either.
- **Later, in multiplayer:** players renting spectrum to each other, as they already sell managed waves to each other.

In code: a new link kind beside `wave` and `df` (`spec`), with `blocks`, `host`, `term` and `ch` (the optics you put in it), defaults in `newGame()` and checks in `sanitize()`. Its capacity is `dfLit()` over its own `ch`, capped by its blocks' GHz.

## Proposal 10: latency

Latency stays what it is in real fiber: the length of the glass at about 200 km per millisecond, plus a little per router. So most of this rework leaves it alone, and the levers that move it are the path and the glass itself.

Today: a link's one-way latency is `km × factor / 200` (`linkLat()`): own land fiber 1.1× great circle, leased fiber 1.25×, leased waves 1.3× or their cable's own factor, own subsea its sea route. Each router hop adds 0.05 ms. Latency budgets, latency contracts, the capacity market's latency premium and the Hyperscaler's latency routes all read it.

| Part of the rework | Latency | Why |
| --- | --- | --- |
| Spectrum, power, vendors, line systems | No change | Light in the glass is as fast at 400G as at 1.6T, on any line system |
| Slower modes over long spans | No change | Modulation changes capacity, not the speed of light |
| Regens | No change in the game | Real OEO regens add microseconds; not worth a number |
| Express waves (Proposal 8) | The sum of the spans' latency, minus 0.05 ms per POP passed without a router | The real gain is ports, not milliseconds; the game keeps its 0.05 ms per hop so a long express path saves a little |
| Joins | The sum of both fibers | One fiber, as long as the two |
| Selling waves through a POP | Priced on the path's own latency | The latency premium (`lp`) compares it with the great circle: a grid detour sells for less than a direct route |
| #527: land routes ignoring geography | Longer, truer routes | Latency follows the km, so fixing #527 fixes latency too |

Two new levers, both real:

- **Straight builds.** An own land fiber can be ordered straight: 1.03× great circle instead of 1.1×, for 60% more construction cost and 50% more build time (rights of way along the straight line). That is how real low-latency routes for trading were built between Chicago and New York and across the Atlantic. It sells: latency contracts and the capacity market's latency premium already pay for it.
- **Hollow-core fiber.** Light travels through an air core about 47% faster than through glass, so a hollow-core route has about 0.68× the latency. It is real and in early deployment, mostly in metros and between data centers. In the game it is a fiber type for own land builds of up to 1,000 km from level 8, at 5× the construction cost, with the same spectrum and line systems as glass. Its fiber panel shows the ms saved, and latency contracts on its route are the reason to build it.

In code: `linkLat()` gains `l.straight` (factor 1.03) and `l.hc` (×0.68), both saved with defaults in `newGame()` (false) and checks in `sanitize()`; express waves sum `linkLat()` over their spans and add `0.05` per POP where a router handles them (the two ends and any POP where they drop to the router). The fiber order screen shows the latency of each option next to its price.

## Saves, balance and the market

Nothing a player has lit goes dark: an old fiber over its new limits is marked over budget, keeps every channel and every sold wave, and only refuses new ones until it is back under.

**Saves** (new fields get defaults in `newGame()` and repairs in `sanitize()`):

- Subsea pairs need no field of their own: #530's `sanitize()` already turns every older own cable into a two-landing system with 8-pair glass, and the power cap is worked out from each route's length.
- No new field for spectrum: GHz is worked out from `l.ch` and `OPT[*].ghz`. A fiber over its GHz or power budget gets `l.over` worked out at load, never saved, and shows "over budget since the optical rework: no new optics until it fits".
- Sold alien waves stored as slots (`b.slots` on `wwave`) are read as 75 GHz each, which is what a slot is under the new rules.
- Managed waves on pluggable channels keep running (Proposal 3).

**Balance.** Capacity per pair falls by 2–5× on land and about 8× at sea, so the late game needs more pairs and line systems for the same traffic. To keep the curve:

- the cost per pair after the first falls (Proposal 4), so growth costs about the same per Tbps on routes that already have huts;
- `tests/gameplay-rules.test.js` and the slow-tier playtests (`scenarios-playtest`, `pie-balance`) set the bar: every scenario still winnable in its days, O7 still true;
- the Hyperscaler mode's backbone needs and the intern's "light another pair" thresholds are re-tuned against the huge-network fixture.

**Capacity market.** Demand stays in Gbps, but each fiber has less spare, so prices per wave rise as routes fill. `cmSpare()` counts free GHz for spectrum and free power for subsea. The broker's hold-back share stays a share of lit capacity.

## Phasing, testing and performance

The plan assumes #530 ships, in the two parts its review asked for: **#530A**, branched catalog cables and branching-unit faults (close to ready), and **#530B**, player-built cable systems (three fixes to go). Work that touches none of #530's files starts now; the rest waits for the part it builds on, so the contributor never has to rebase a 4,600-line PR over this rework. Each step is its own minor release, so a balance problem shows up in one step and not in all ten changes at once.

| Step | What | Starts | Overlap with #530 | Why then |
| --- | --- | --- | --- | --- |
| 0 | Fix #534 (port counts kept per city between changes) | Now | None: `40-ports.js` is not in #530 | A CPU bug on big networks today, and step 1 builds on it |
| 1 | Ports by running rate (Proposal 3) | Now | Small: `addCh` in `87-fiber-and-hardware.js` | Follows #519; no balance risk beyond freeing ports |
| 2 | Fix #533, then spectrum, cheaper pairs, shared huts and vendors (Proposals 1, 4, 6) | When #530A merges | High: `60-requirements.js`, link panels, `37-fiber-market.js`, `sanitize()` | #530A rewrites the same diversity and sold-out code; spectrum alone would cut capacity with no way to buy it back |
| 3 | Reach, with 90 days' grace (Proposal 5) | When step 2 has shipped | Low: `60-reach-and-subsea.js` | Capacity and reach cuts told apart in feedback |
| 4 | The menu of line systems (Proposal 7) | When #530B merges | Medium: own-system routes carry their own `sys` | One line system per pair must cover #530B's routes from day one |
| 5 | The optical grid, joins, straight builds and hollow core (Proposals 8, 10) | After step 4; joins (5a) may go earlier | Builds on #530A's cut units and wave highlight, #530B's segments | Reuses #530's model instead of a second one |
| 6 | Subsea power per route (Proposal 2) | One release after #530B, with its player feedback in | Builds on `S.cabsys`, `l.cg`, `l.fp` | Pairs per segment should settle before what each pair carries changes |
| 7 | Renting spectrum (Proposal 9) | Last | None | A new product built on everything before it |

Around #530:

- **Shared huts are one function.** #530B already bills subsea repeaters per segment (`sysAmpMo()`). If it merges before step 2, land reuses it; if step 2 goes first, the function lands in a shared file in the shape #530B uses, and we tell the contributor before it merges.
- **Puzzles and weeklies move twice.** #530A re-solved weekly W47 for the new cable geometry; steps 2, 3 and 6 change capacity and reach again, so each re-solves the puzzle references and the weekly files (gameplay rules C2 and C4) in the same release.
- **Benchmarks start from post-#530 main.** #530's own run against main is still to do; steps 2 to 6 measure against main with #530 in, and `--huge` for 2, 5 and 6.
- **If #530B slips,** steps 0 to 3 go ahead as planned; 4 to 6 wait for it rather than build a second subsea model.

Each step:

- **Tests:** a block in `tests/optics-*.test.js` for the new rule and one old save loading over budget; a gameplay rule for the per-pair limits (W-series, "a pair never carries more than its spectrum and power allow"). `gameplay-rules` and the slow-tier playtests stay green.
- **Performance:** `npm run perf -- --base-ref origin/main`, and `--huge` for steps 2 and 4, which touch every fiber every day. GHz used is summed in the same pass as `dfLit()`, so no new loop over channels.
- **Phones:** the GHz bar and "N more fit" must read at 360 px in the fiber sheet.
- **Translations:** every new string through `scripts/i18n-add.js`, Italian included.
- **CHANGELOG:** one bullet per step, written for players, starting with what they will see ("A fiber pair now holds as many channels as its spectrum fits: faster optics take more of it.").

## Open issues this closes or touches

The rework can close nine open issues outright and should be designed with four more in view. Two of the closes are performance bugs in the very code it rewrites.

| Issue | What it asks | How the rework answers it | Step |
| --- | --- | --- | --- |
| [#58](https://github.com/fjaeckel/seriesoftubes/issues/58) | Connect own fibers through a city: waves or splices, no router | Express waves and joins (Proposal 8) | 5 |
| [#518](https://github.com/fjaeckel/seriesoftubes/issues/518) | Optical bypass, express waves, router-free handoffs | Proposal 8, on the port rules of Proposal 3 | 1, 5 |
| [#537](https://github.com/fjaeckel/seriesoftubes/issues/537) | The optical team never moves a line system with a customer on it | Migrations (Proposal 7): move the customer's waves to another pair first, or a night's outage with a credit | 4 |
| [#535](https://github.com/fjaeckel/seriesoftubes/issues/535) | Alien waves sell on fibers no optic can light; such fibers are built without warning | Spectrum is sold in GHz only where an optic of the right width reaches (Proposals 1 and 5); the order screen shows the best mode before you build | 2, 3 |
| [#338](https://github.com/fjaeckel/seriesoftubes/issues/338) | Standing order to light another fiber pair | With 24 pairs per trench (Proposal 4) the intern needs it: "light a pair" with Above and Budget | 2 |
| [#533](https://github.com/fjaeckel/seriesoftubes/issues/533) | Optics orders scan every customer per fiber (100% CPU) | `soldSlots()` becomes sold GHz, read from one snapshot per run | 2 |
| [#534](https://github.com/fjaeckel/seriesoftubes/issues/534) | Checking ports for one optic counts every cache box | The port rewrite (Proposal 3) keeps per-city port counts between changes instead of a full pass per check | 0 |
| [#383](https://github.com/fjaeckel/seriesoftubes/issues/383) | Templates for new fiber links (spare kit on every link) | A fiber template: default line system, optics and spare kit, needed anyway once there are seven line systems | 4 |
| [#344](https://github.com/fjaeckel/seriesoftubes/issues/344) | Broker Trades Here for every fiber at once | One switch in Lambda Bazaar, added when spectrum products change in step 2 | 2 |
| [#538](https://github.com/fjaeckel/seriesoftubes/issues/538) | See parallel waves between two cities as one route | Touches: express waves add more parallel links; draw and total them per city pair as #538 asks | 5 |
| [#294](https://github.com/fjaeckel/seriesoftubes/issues/294) | More router room in a full POP | Touches: express waves and ports by running rate free many ports; more sites stay a separate change | 1, 5 |
| [#60](https://github.com/fjaeckel/seriesoftubes/issues/60) | Highlight a customer's physical route | Touches: the NOC must show an express wave's spans; the same highlight can serve customers | 5 |
| [#527](https://github.com/fjaeckel/seriesoftubes/issues/527) | Land fiber ignores geography on long routes | Touches: shorter reach makes route length matter more, so fix the length first | before 3 |

\#533 and #534 hurt big networks today. They are worth fixing on their own now, in a way the rework keeps.

## Decisions

Each open question now has a decision: realism wherever players can see the network work, gameplay where realism would only punish them (old saves, the first long-haul route, phones). The proposals above follow these.

| Question | Decision | Leans | Why |
| --- | --- | --- | --- |
| How close to real? | Within 1.5× of real at full rate; fiction only at the top (3.2T, Triple Band), labelled future tech | Realism | Network people notice 10×; a futuristic top tier gives the late game room without bending today's numbers |
| Old fibers over budget | Grandfathered for good; anything removed comes back only if it fits | Gameplay | Saves are sacred: a network that shrinks on load punishes players for an update |
| What replaces `PAIRS_LV` | A bulk optics contract: optics 15% cheaper | Realism | Volume pricing is what real carriers get; pairs are no longer scarce |
| 800ZR+ on the fixed mux | Allowed: optics up to 150 GHz, so 8 × 800ZR+ or 16 × 400ZR+ | Both | 150 GHz fixed muxes exist, and the early game keeps a path to 800G |
| Subsea pair designs | As #530 lays them: 24 pairs per segment in new glass, 8 in older glass, owned per route | Realism | Real glass of today's era; the player's decisions are how many pairs each route owns and which legs to branch, as #530 already offers |
| Hut cost | $600 a month per 100 km, shared; $12k per pair's amplifiers | Gameplay | Real huts cost more, but $1,200 would make a first 1,000 km route cost almost 6× its lease a month |
| When reach changes | Its own release (step 3); old fibers keep today's reach for 90 game days, with a notice | Both | Real end state, gentle way there: time to add regens before capacity drops |
| Second optical vendor | Knockia, with Knock-Knock 1.6T transponders and Open Sesame OLS | Realism | The real counterpart sells routers and optics; one name players already know |
| Renting spectrum from players | Computer-run carriers first; players in Multimode one release later | Gameplay | New products between players need balance data and trust first |
| Express waves on a phone | The game offers three paths (shortest, fewest regens, most diverse); tap POPs to change one | Gameplay | Phones first: choosing beats drawing on a 360 px map |
| #537: migrating a pair with customers | Allowed: move their waves to a pair with room first (a hit of seconds); otherwise a maintenance night with 7 days' notice and a one-day credit | Realism | It is how carriers do it: wave moves and announced windows, never a surprise |

---

# Agent guide: building the optical rework

One step of the Phasing table per change, in order, each checked against its start condition first. This part is the brief for an agent (or a person) picking up a step; the design above says what and why, this part says how and when it is done.

## Before you start

1. Read `CLAUDE.md`, `docs/ARCHITECTURE.md` and the skills `edit-the-game`, `write-tests`, `add-strings`, `performance` and `gameplay-rules` in `.claude/skills/`. Every hard rule there applies; this guide adds to them, never overrides them.
2. Read your step's proposal in the design above, its row in the Phasing table, and the Decisions table. A decision there is settled: build it as written, don't reopen it in code.
3. Check the step's start condition against GitHub, not this document: `gh api repos/fjaeckel/seriesoftubes/pulls/530` (merged? split into #530A and #530B?), and the earlier steps' PRs. If the condition does not hold, stop and say which one.
4. Check nobody has it: no open PR or branch for the step or its issues (`gh api "repos/fjaeckel/seriesoftubes/pulls?state=open"`, search PR titles and bodies for the issue numbers).
5. Fetch `origin/main` and read the code you will change as it is now. Function names in this document were right on 4 December 2026; if one has moved or been renamed, follow the code and say so in your summary.

One step per pull request, or a few PRs for one step where its brief says so. Never two steps in one change: each step is its own minor release (`CLAUDE.md`: releases only when Frederic says so; never bump the version).

## Done when (every step)

- **Saves.** Every new field has a default in `newGame()` and a check in `sanitize()`; renamed fields are migrated there. A test loads a save from before the step (built in the test, or `tests/fixtures/big-network.json`) and checks it plays: nothing a player lit goes dark, nothing over a new limit is removed (Decisions: grandfathered for good).
- **Tests.** A block in the topic suite it belongs to (`tests/optics-*.test.js`, `tests/subsea-*.test.js`, `tests/routing.test.js`…; `write-tests` explains the blocks). A new file only for a new system: step 5 may add `tests/optical-grid.test.js`. One test per behaviour, seeded, no wording, layout or timing pins. `npm test` green.
- **Rules.** `tests/gameplay-rules.test.js` green; a new rule where the step adds a promise (step 2: "a pair never carries more than its spectrum allows"; step 6: "… nor more than its power allows"), with its row in `.claude/skills/gameplay-rules/SKILL.md`.
- **Slow tier.** `npm test -- --slow` for the suites the step touches: routing or the day loop → `speed`, `routing-reference`, `route-cache`, `route-fuzz`, `day-steps`; balance → `scenarios-playtest`, `pie-balance`; puzzles → `weekly-puzzle`.
- **Puzzles and weeklies.** If capacity, reach or prices move (steps 2, 3, 6), re-solve the puzzle references and the weekly files in the same change, keeping their revision where only reference values change (as #530 did for W47). Gameplay rules C2 and C4 check them.
- **Strings.** Every player-facing string by label, added with `scripts/i18n-add.js` in all languages, Italian included; `node scripts/i18n-check.js` reports 0 missing, 0 unused, 0 broken.
- **Phones.** Every new panel row, button and modal works at 360 px, portrait and landscape, in the bottom sheets. The fiber panel's GHz bar and "N more fit" must read on a phone.
- **Performance.** `npm run perf -- --base-ref origin/main`, plus `--huge` for steps 0, 2, 5 and 6; the table goes in the PR and the summary. A slower row needs a reason or a fix. GHz, ports and power are summed in passes the code already makes, never a new loop over all channels or all customers (#533 and #534 are exactly that bug).
- **CHANGELOG.** One bullet under `## [Unreleased]` per player-facing change, first sentence standing alone, with the issue numbers it closes. Names stay puns; no real vendor names.
- **Git.** As `CLAUDE.md` says: on `main`, as the person running the session, no attribution trailers, unless your task says to open a branch and pull request (as the nightly runs do). A PR body says `Fixes #N` for each issue the step closes (the "Open issues this closes or touches" table lists them per step).

## Step briefs

### Step 0: port counts that don't rescan the world (#534)

- **Starts:** now. **Files:** `src/game/10-catalog/40-ports.js` and its callers (`portGate`, `optup`'s `room()`, `90-actions/88-optic-counts.js`).
- **Do:** keep each city's port count between changes instead of a full pass over links, transit, PNIs, caches and NNIs per check. Rebuild it when any of those change (a version bumped where they are written, or `after()`), and per router model `g` only when asked for one.
- **Test:** after a seeded run of random buys and removals, the kept counts equal a fresh `portsAt()` pass for every city.
- **Done:** #534's case (one optical-team day on the huge fixture) is measurably faster; `Fixes #534`.

### Step 1: ports by running rate (Proposal 3)

- **Starts:** now; after step 0 if that is open. **Files:** `40-ports.js` (`chPorts`, `mwChans`), `37-fiber-market.js` (`cmSpare`), `93-ui/70-link-panels.js` (the "takes N router ports per end" line), `95-standing-orders.js` (`room()`). Touches `addCh` in `87-fiber-and-hardware.js`, which #530 also edits: keep that diff small.
- **Do:** a transponder channel takes `ceil((optG(o,l) − sold on that channel) / portG)` ports per end; a ZR+ pluggable always takes 1. Extend `mwChans()` to report the partly sold channel and how much of it is sold. Managed waves are sold only on transponder channels (`OPT[o].sys === 'roadm'`); waves already sold on pluggable channels keep running and keep their port.
- **Test:** the five cases in Proposal 3's table, and an old save with a managed wave on a ZR channel.
- **Don't:** touch spectrum or capacity; this step only moves ports.

### Step 2: spectrum, pairs, huts and vendors (Proposals 1, 4, 6)

- **Starts:** when #530A has merged. **Split into PRs, shipped as one release:**
    1. **2a, #533:** one `fiberUse()` snapshot per standing-order run, passed to `freeCh()`; no gameplay change.
    2. **2b, spectrum:** `DF_SYS[*].ghz` (lite 1,200, roadm 4,800, cl 9,600), `OPT[*].ghz` (zr4 75, zr8 150, tp16 175, tp32 300); the fixed mux takes optics up to 150 GHz. `ghzMax(l)` and `ghzUsed(l)` replace `chMax()`, `freeCh()` and `soldSlots()`, summed in `dfLit()`'s pass. Sold alien waves count 75 GHz per stored slot. A fiber over budget keeps everything and refuses adds (`l.over`, worked out at load, never saved). The fiber panel shows "x of y GHz lit" and "N more fit" per optic. Alien spectrum only sells where an optic of its width reaches (#535).
    3. **2c, pairs and huts:** 24 pairs per own trench; `PAIRS_BIG`/`PAIRS_LV` become the bulk optics contract (every optic 15% cheaper from that level). Huts $600 a month per 100 km, shared by the pairs on the route; amplifiers $12,000 per pair per 100 km. Reuse #530B's `sysAmpMo()` if it has merged, or add it in a shared file in its shape and tell the contributor.
    4. **2d, vendors:** `v` on `DF_SYS` and `OPT`; a transponder on another vendor's line system loses 15% of every mode's reach, ZR+ pluggables and the fixed mux never. New optic: Knockia Knock-Knock 1.6T (as `tp16`, `v:'knockia'`, cheaper). Firmware incident on mixed fibers only, beside the router interop failures.
    5. **2e, the small ones:** a "light another pair" standing order with Above and Budget (#338); one Broker Trades Here switch for every fiber (#344).
- **Tests:** a pair never takes more than its GHz; the fixed mux refuses a 175 GHz transponder and takes 800ZR+; an old save with 64 × 1.6T on a ROADMaster loads over budget with every channel; shared hut billing on a four-pair route.
- **Re-solve** puzzle references and weeklies. **Benchmark** with `--huge`.

### Step 3: reach (Proposal 5)

- **Starts:** when step 2 has shipped in a release. Better after #527 (land routes ignoring geography) is fixed, since route length now matters more.
- **Files:** `OPT[*].modes` in `50-dark-fiber.js`, `optModes()`/`subCarrier()` in `60-reach-and-subsea.js`, leased wave carriers (`LT[*].car` per route).
- **Do:** the new mode table. Fibers lit before the step keep today's table until `S.reachGrace` (an old save: its load day + 90; a new game: 0), with a badge on the fiber panel and one NOC notice; then they fall to the new modes. Keep the old table as data only for that grace.
- **Test:** a 2,000 km land route needs a regen for full 1.6T; a transatlantic own cable runs 800G, 1.2T with Premium submarine terminals; an old save keeps its capacity for 90 days, then drops.

### Step 4: the menu of line systems (Proposal 7)

- **Starts:** when #530B has merged (its routes carry their own `sys`).
- **Do:** `metro`, `open`, `raman`, `scl` beside `lite`, `roadm`, `cl`, each with `ghz`, `v`, `reachX`, `maxSpan`, `hutX`. One line system per pair: `l.sysP`, filled by `sanitize()` from `l.sys` (unknown ids become `roadm`). Changing a lit pair's system: free if its traffic moved to another pair first, else a night down; C to C+L in place with no outage. The optical team may migrate pairs with customers on them: move their waves to a pair with room first, else book a maintenance night with 7 days' notice and a one-day credit (#537). A fiber template: default line system, optics and spare kit for new fibers (#383).
- **Test:** Metro Gnome refuses a 121 km span; Raman Noodle's +25% reach; an old save's fibers keep their system on every pair; a migration with and without a free pair.

### Step 5: the optical grid and latency (Proposals 8, 10)

- **Starts:** after step 4, with #530A and #530B merged. **5a, joins,** may ship earlier: two dark fibers joined at a POP, one line system end to end.
- **Do:** ROADM degrees at POPs (2 included, cards to 8); optical sites (a POP with a ROADM and no router); express waves in `S.lps` with spans listed like #530's `cg` and cuts per span in the `kind:id:span` form; the three offered paths (shortest, fewest regens, most diverse) with POP taps to change one; #530's wave highlight for express paths (also #60); managed waves sold through a POP with no router ports; express across a landing station. Latency: sum of spans, 0.05 ms only where a router handles the wave; straight builds (`l.straight`, 1.03×) and hollow core (`l.hc`, ×0.68, land, ≤ 1,000 km, level 8).
- **Tests:** in a new `tests/optical-grid.test.js`: an express wave takes GHz on every span and ports only at its ends; a cut on one span takes it down; diversity sees shared spans; an old save has `S.lps` empty.
- **Slow tier:** all routing equivalence suites; express waves are links routing must handle like any other. Benchmark with `--huge`.

### Step 6: subsea power (Proposal 2)

- **Starts:** one release after #530B, so its pair counts have player feedback.
- **Do:** `subPairCap(l)` from the route's whole length and its system's upgrades; `dfLit()` takes the min with `subPairCap(l) × l.fp` for subsea routes. No new saved field.
- **Test:** a branched Perth–Sydney route gets the cap of its full sea path; an optic past the power limit is refused with its reason.

### Step 7: renting spectrum (Proposal 9)

- **Starts:** last. Computer-run hosts only; players renting to each other in Multimode one release later.
- **Do:** link kind `spec` with `blocks`, `host`, `term` and `ch`; prices from the route market; maintenance windows with a week's notice, host cuts, noisy neighbours; nothing for rent where geopolitics keeps dark fiber off the market.

## Do not

- Propose or prepare any host but GitHub Pages, a backend, or anything that adds requests to page load.
- Model OSNR, nonlinearity or per-span loss budgets: reach stays a table per optic.
- Edit #530's files before the part you build on has merged, or rebase its branch.
- Remove a channel, wave or pair from an old save, or reopen a decision from the design in code.
- Use real company names for vendors, line systems or optics.
