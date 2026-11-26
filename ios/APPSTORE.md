# App Store: listing, review notes and answers

A draft for App Store Connect. Everything here describes what the game does today; check it again before each
submission if Multimode, the privacy page or the app shell changed. Character limits are App Store Connect's.

## Listing

**Name** (30): `Series of Tubes`
(if taken: `Series of Tubes: Build the Net`)

**Subtitle** (30): `Build the internet, cartoon-style`

**Category**: Games, primary Simulation, secondary Strategy.

**Price**: free. No in-app purchases, no ads.

**Promotional text** (170):
> Start with one router in one city and grow into a transit-free Tier 1. Peer, buy transit, lay fiber, survive sharks and backhoes. Now in Japanese and Korean too.

**Description** (4000):
> Build the internet, one tube at a time.
>
> Series of Tubes is a cartoon game about how the internet really works. You start with a single router in one city and
> grow into a transit-free Tier 1 network that the rest of the internet has to peer with.
>
> CUSTOMERS
> Home broadband, enterprises, hosting, L2VPNs, DDoS protection, high-frequency traders with latency budgets, AI GPU
> data centers and cloud interconnects. Some of them come with very specific requirements.
>
> INTERCONNECTION
> IP transit billed on the 95th percentile, internet exchanges with route servers, open, selective, restrictive and paid
> peering, private interconnects, embedded CDN caches and fabrics for virtual circuits.
>
> INFRASTRUCTURE
> Leased waves on around 40 subsea cable systems, dark fiber lit with DWDM, router generations that cap your port
> speeds, and LAGs when one port isn't enough.
>
> TRAFFIC ENGINEERING
> See exactly what fills each link, tune metrics and egress preferences, and route traders over the fastest path.
>
> THINGS BREAK, CONSTANTLY
> Backhoes, sharks, fat fingers, route leaks, RPKI mishaps, DDoS, cooling failures, cable cuts and sanctions.
>
> PLAY WITH OTHERS (OPTIONAL)
> Multimode puts other players' networks in your world: peer with them, sell them transit, build cables together and
> climb live leaderboards, on servers that players run themselves. Solo games stay exactly as they are.
>
> Weekly puzzles, weekly scenarios and an architect challenge every Sunday. Every company in the game is a pun.
> No accounts, no ads, no tracking. Plays offline.
>
> Speaks English, Italian, Portuguese, French, Spanish, German, Japanese and Korean.
>
> Saves are kept on your device. To bring a game from the website (seriesoftub.es), use "From another device" or
> export the save there and import it in the app.

**Keywords** (100): `internet,network,isp,peering,bgp,routing,fiber,tycoon,simulation,strategy,tier 1,cable,nerd`

**Support URL**: `https://github.com/fjaeckel/seriesoftubes/issues`
**Marketing URL**: `https://seriesoftub.es`
**Privacy policy URL**: `https://seriesoftub.es/privacy.html`
**Copyright**: `2026 Frederic Jung`

**Screenshots** (required): 6.9" iPhone (1320 × 2868 portrait) and 13" iPad (2064 × 2752). Suggested five: a young
network on the map, a busy late-game backbone, the NOC dashboard, a peering or transit decision, a weekly puzzle.
No real company names or logos may be visible (the game uses puns only, so ordinary play is fine).

## Age rating answers

Nothing violent, sexual, medical, gambling or drug-related. Two questions need a "yes":

- **User-generated content / interaction with other users**: yes, only with Multimode on: other players' network names,
  server names and descriptions, and in-game deals. There is no chat and no free-text messaging between players.
- **Unrestricted web access**: no. Links to GitHub, the chat group and the learning site open in Safari.

## Notes for App Review

> Series of Tubes is a complete strategy game that runs entirely offline from the app bundle; no account or login is
> needed and nothing is loaded from a website to play. The same game is also free on the web at seriesoftub.es.
>
> Multimode (optional, off by default) connects to community-run servers. Players can see other networks' names and
> trade with them in-game; there is no chat. Moderation: every network can be reported (reasons include offensive
> name, cheating, spam and abuse), muted, or have its name hidden from the player's own boards; server operators can
> hide and exclude networks; and seriesoftub.es publishes a signed ban list that every game and server applies.
> Names, server descriptions and labels containing slurs or obscenities are hidden automatically in the game.
> Contact: the support URL above.
>
> To try it: start a game (Normal), place a few POPs and links, and open the NOC dashboard. Multimode: Menu →
> Multimode → join "SeriesOfTubes Server 1".

## App privacy ("nutrition label")

Tracking: **no**. No third-party SDKs, no advertising, nothing linked across apps or websites.

Data collected, as described on the privacy page:

- **Always:** the game's own visit counter (ridiculytics, run by Frederic at stats.seriesoftub.es), reported as
  `app.seriesoftub.es`: a launch, how long the game stayed open, and the names of some game moments (a new game, a
  badge, an imported save). No identifier, no cookie, nothing stored on the device; the IP address is used only
  while counting, for the country, and never kept.
- **Only when the player turns on Multimode:** what goes to Multimode servers (run by players).

Suggested answers, conservative where Apple's categories are a judgment call:

| Apple category | What it is in the game | Purpose | Linked to the user | Tracking |
| --- | --- | --- | --- | --- |
| Identifiers → User ID | The network's name and public key | App functionality | Yes (pseudonymous, no real identity) | No |
| Location → Coarse location | Country, while "Share my country" is on (looked up by the server, country only) | App functionality | Yes | No |
| User content → Gameplay content | The network's stats, cities, peering policy, deals (sealed: servers cannot read them) | App functionality | Yes | No |
| User content → Other user content | Reports the player sends about other networks | App functionality | Yes | No |
| Usage data → Product interaction | The visit counter: launches, time in the game, game moments | Analytics | No | No |

Not collected: contact info, health, financial info, precise location, contacts, browsing or search history,
purchases, diagnostics, device identifiers, IP addresses (servers and the counter use the address in memory only, to
look up the country and slow down floods, and never store it).

The app also fetches the weekly content and Multimode's server and ban lists from seriesoftub.es (GitHub Pages). That
sends nothing about the player beyond an ordinary request for a public file.

## Export compliance

`ITSAppUsesNonExemptEncryption` is `NO` in `Info.plist`. The app uses encryption only through iOS itself: HTTPS and
secure WebSockets, and WebKit's Web Crypto (Ed25519 signatures; X25519, HKDF and AES-GCM to seal Multimode deals between
players), all standard algorithms in the operating system, nothing implemented in the app. That is the "encryption
within Apple's operating system" exemption. Frederic confirms this is right before the first upload; if not, set it to
`YES` and answer the questions in App Store Connect.

## Release checklist

1. `MARKETING_VERSION` in `ios/project.yml` matches `package.json`; raise `CURRENT_PROJECT_VERSION`; run `xcodegen`.
2. Run the app on a simulator (iPhone and iPad) and through TestFlight on a real iPhone 11 or SE (2nd generation):
   a new game, a big late-game save, rotate, export a save (share sheet), import one (file picker), a link out, the
   weekly puzzle, joining Multimode.
3. Xcode: Product → Archive (Any iOS Device) → Distribute App → App Store Connect.
4. In App Store Connect: the listing above, screenshots, age rating, privacy answers, review notes; submit.
