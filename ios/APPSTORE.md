# App Store: listing, review notes and answers

A draft for App Store Connect. Everything here describes what the game does today; check it again before each
submission if Multimode, the privacy page or the app shell changed. Character limits are App Store Connect's.

## Listing

**Name** (30): `Series of Tubes`
(if taken: `Series of Tubes: Build the Net`)

**Subtitle** (30): `From one router to Tier 1` (25; or `Build your own internet`, 23)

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

**Screenshots** (required): ready in `ios/screenshots/`, at the exact sizes App Store Connect asks for, with a clean
status bar (9:41, full battery): `iphone-6.9/` (1320 × 2868: start screen, a late-game European backbone, the NOC
dashboard, a link's panel, the networks list) and `ipad-13/` (2064 × 2752: start screen, the backbone with the goals
panel, the networks list, the NOC dashboard). Drag each folder onto its device size in App Store Connect, in order.
They show only the game's own pun names.

## Age rating answers

Nothing violent, sexual, medical, gambling or drug-related. Two questions need a "yes":

- **User-generated content / interaction with other users**: yes, only with Multimode on: other players' network names,
  server names and descriptions, and in-game deals. There is no chat and no free-text messaging between players.
- **Unrestricted web access**: no. Links to GitHub, the chat group and the learning site open in Safari.

## Notes for App Review

No attachments, sign-in off. Paste as is:

> Series of Tubes is a complete strategy game that runs from the app bundle and plays offline; no account or login is
> needed. When online it fetches the weekly puzzle and scenario and the Multimode server list from seriesoftub.es as
> plain data files. The same game is also free on the web at seriesoftub.es.
>
> To try it: tap "Start building", pick "Global backbone", then follow the tutorial: build a few POPs and links, and
> open the NOC dashboard from the NOC tab.
>
> Multimode (optional, off by default) connects to community-run servers. Players can see other networks' names and
> trade with them in-game; there is no chat. Moderation: every network can be reported (offensive name, cheating,
> spam, abuse), muted, or hidden from the player's own boards; server operators can hide and exclude networks; and
> seriesoftub.es publishes a signed ban list that every game and server applies. Names and server descriptions
> containing slurs or obscenities are hidden automatically. To try it: Menu → Multimode → Join a server →
> "SeriesOfTubes Server 1".
>
> All company names in the game are parodies; no real company names or logos are used.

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

**Every release after the first:** `ios/auto-release.js` (daily from launchd, see `README.md`) builds the newest
release tag, uploads it and submits it, at most every two days, set to go live on approval. `ios/testflight.sh` uploads a
TestFlight-only build by hand; `--dry-run` signs without uploading. Each build appears in TestFlight once Apple has processed it (10–30 minutes).

**The first App Store submission, in App Store Connect (Frederic):**

1. *My Apps → Series of Tubes → App Information:* subtitle, category (Games → Simulation, Strategy), content rights
   (no third-party content), age rating (the answers above).
2. *App Privacy:* privacy policy URL, then *Get Started* and the answers in the table above (Identifiers, Coarse
   location, Gameplay content, Other user content, Product interaction; none used for tracking).
3. *Pricing and Availability:* free, all countries. In the EU the app is only offered once the account's Digital
   Services Act trader status is declared (*Business → Compliance*); without it, EU storefronts say "This app is
   currently not available in your country or region" even after approval.
4. *iOS App → 1.0 Prepare for Submission* (the version shows as 5.7.0): screenshots from `ios/screenshots/`,
   promotional text, description, keywords, support and marketing URLs, copyright; under *Build*, pick the newest
   TestFlight build; *App Review Information*: the notes above, a contact, no sign-in needed.
5. *Export compliance* is answered by the build (`ITSAppUsesNonExemptEncryption` = NO); confirm the reasoning above.
6. *Add for Review → Submit.* Review usually takes a day or two.

Before submitting, test the newest TestFlight build on a real iPhone 11 or SE (2nd generation) and an iPad: a new
game, a big late-game save, rotate, export and import a save, a link out, the weekly puzzle, joining Multimode.
