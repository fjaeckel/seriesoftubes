/* ================= CONSTANTS ================= */
const W=2000, H=1000, KM=14;
const POP_COST=20000, POP_MO=1500, EYE_RATE=150, CACHE_CAP=100, CACHE_MO=400, CACHE_BIG=400, CACHE_BIG_MO=1000;
/* Real economics (realEco()): the challenge's prices, held against real ones (2025-26; $ a month).
   - Transit is one contract per carrier: its volume is the sum of what your ports with that carrier bill, its commit is a
     fifth of the biggest of them, and the price per Gbps falls as the volume grows, down to 0.75x (near 4T). By txVol() a
     100G commit costs 7.1 times a 10G one and a 400G one 3.6 times a 100G one; TeleGeography's port prices: 6.8 and 3.5.
   - TX_MUL lifts carriers' list prices (their `price`, the price at 100G) to $30 per Gbps for the cheapest carrier in the
     cheapest cities: TeleGeography's lowest 100G price, $0.03 per Mbps.
   - Homes pay ECO_ARPU times the usual rate, and the access network they ride, the last mile you rent, keeps ACCESS_CUT of
     it. On Australia's nbn it is up to four fifths; most ISPs own a part of theirs. In Korea the ISPs wired the apartment
     blocks themselves: homes pay the usual rate and nothing is kept.
   - A wave over land costs ECO_WAVE of the usual price: Frankfurt-London 100G about $1,150.
   Without the challenge every port bills alone at the classic price. */
const TX_MUL=10,ECO_ARPU=2,ECO_WAVE=0.6,
  // Where a region makes transit dearer already (regionMult; China's carriers put it in their list prices, ECO_CN), both the
  // raise and the access network's share are smaller: at ten times the full regional price transit alone would cost more
  // than homes there pay.
  ECO_CN=2.25,ECO_EASE=0.5,ecoEase=c=>CITY[c].cn?ECO_CN:regionMult(c)**ECO_EASE,txMul=c=>realEco()?TX_MUL/(c?ecoEase(c):1):1,
  txVol=g=>{if(!realEco())return 1;const x=Math.max(g,1)/100;return x<=1?Math.min(1.5,x**-0.15):Math.max(0.75,x**-0.08);};
// The access network's share in a city. Australia pays it to the wholesale network, or its levy on your own fibre (AU_LEVY).
const ACCESS_CUT=0.65,accessCut=c=>realEco()&&!CITY[c].kr?ACCESS_CUT/(CITY[c].au?1:ecoEase(c)):0;
const DAY_MS=2500, ROUTER_COST=15000, ROUTER_MO=1500, GEN_COST=12000, GEN_MO=600, DIVERSE=1.4;
const RU_BOX=40000, RU_BOX_MO=2000;
const UAE_LIC=15000,KSA_LIC=25000;
// Korea: "sender pays" interconnection makes transit into Seoul about four times the usual price.
const KR_TRANSIT=4;
/* Gangnam Style Peering (scenario rule `sender`) turns sender pays all the way up: every Gbps a carrier delivers into
   Korea is billed again as a sender-pays fee, the incumbents take traffic only over a paid PNI, home gigabit is cheap,
   and users notice every millisecond of a haul to Tokyo or Hong Kong. */
const KR_FEE=180,KR_ARPU=0.85,KR_LAT_OK=8,KR_LAT_BAD=40;
/* Australia: a long way from everywhere. Every gigabit out of the country rides a long, thin subsea
   cable, so transit and waves cost more than almost anywhere else. IX ports are the exception: a
   nonprofit exchange sells 10G for about AUD 350 a month. Retail broadband is dear, but the national
   wholesale network keeps roughly half of every home bill (about AUD 50 a month per home). */
const AU_TRANSIT=3,AU_WAVE={land:1.8,sub:2.6,ew:1.3},AU_IX=0.8,AU_ARPU=1.8,AU_WHOLESALE=0.45;
// Fibre to the Basement: on your own fibre you skip the wholesale cut, but competing networks pay the
// Regional Broadband Scheme levy instead (about $7 a month on a ~$90 bill).
const AU_LEVY=0.08;
/* The Philippines: few, thin routes out and an incumbent that owns most of them. 100 GigE transit in Manila
   costs about 1.9 times Jakarta's (TeleGeography, 2026: $2.25 against $1.21 per Mbps), so the islands pay
   1.9 times the Asian rate. Homes pay about ₱1,450 (US$25) a month, the incumbent's own figure (PLDT, 2025).
   Between the islands capacity is dearer than out of the country: a Manila–Cebu wave costs about what
   Manila–Singapore does, twice Manila–Hong Kong. */
const PH_TRANSIT=4.7,PH_ARPU=0.7,PH_WAVE=3.7;
const SITE2_COST=45000,SITE2_MO=3000,TE_COST=60000,TE_MO=4000;
/* A metro can have up to SITE_MAX buildings of yours (p.sites past the second), each dearer as good buildings run out.
   A port sits in one of them or, as a LAG, in several: its site is the letters of its buildings in order ('a', 'bd', 'abcd'). */
const SITE_MAX=4,SITE_COST=[0,SITE2_COST,1500000,6000000],SITE_MO=[0,SITE2_MO,40000,150000],
  siteN=p=>!p||!p.site2?1:Math.max(2,Math.min(SITE_MAX,p.sites||2)),siteMo=p=>{let m=0;for(let i=1,n=siteN(p);i<n;i++)m+=SITE_MO[i];return m;};
// The letters of a POP's buildings; v cut down to the ones it has (always at least one); v or, when it is one building, a pair.
const sitesOf=p=>'abcd'.slice(0,siteN(p)),siteIn=(v,p)=>{let o='';if(typeof v==='string')for(const x of sitesOf(p))if(v.includes(x))o+=x;return o||'a';},
  siteTwo=(v,p)=>v&&v.length>1?v:siteIn((v||'a')+[...sitesOf(p)].find(x=>x!==(v||'a')),p);
const SITE2_N=[tr('economy.the_other_building'),tr('economy.campus_b_the_one_with_parking'),tr('economy.across_the_river_dc'),tr('common.the_annex'),tr('economy.suburban_mega_shed'),tr('economy.the_cheaper_one'),tr('economy.formerly_a_shopping_mall'),tr('common.bunker_two')];
// A city's buildings: '#' becomes a site number from 1 to dcN (dc2N for the second building) that stays put for this network.
const siteNo=(name,n)=>name.replace('#',1+((S&&S.asn)|0)%(n||1));
/* By the third building a metro is out of proper data centers. C and D draw from this pool, by city and network, so every
   game gets its own pair and it stays put for good. */
const SITE3_N=[tr('sites_cd.the_submarine_pen'),tr('sites_cd.former_cheese_cave'),tr('sites_cd.disused_swimming_pool'),tr('sites_cd.grandmas_basement'),tr('sites_cd.the_haunted_exchange'),tr('sites_cd.decommissioned_disco'),tr('sites_cd.shed_404'),tr('sites_cd.castle_moat_colo'),tr('sites_cd.escape_room_level_3'),tr('sites_cd.old_pickle_factory'),tr('sites_cd.bowling_alley_lane_8'),tr('sites_cd.temporary_container'),tr('sites_cd.rooftop_beehives'),tr('sites_cd.the_broom_cupboard'),tr('sites_cd.abandoned_theme_park'),tr('sites_cd.retired_lighthouse'),tr('sites_cd.mushroom_farm'),tr('sites_cd.dentists_waiting_room'),tr('sites_cd.karaoke_back_room'),tr('sites_cd.ex_crypto_mine'),tr('sites_cd.laser_tag_arena'),tr('sites_cd.ball_pit_building'),tr('sites_cd.lost_luggage'),tr('sites_cd.llama_barn'),tr('sites_cd.noodle_shop_upstairs'),tr('sites_cd.the_wind_tunnel'),tr('sites_cd.bunker_good_wine'),tr('sites_cd.mime_academy'),tr('sites_cd.do_not_enter'),tr('sites_cd.sausage_museum'),tr('sites_cd.somebodys_garage'),tr('sites_cd.observatory_no_telescope')];
const siteName2=(c,s)=>{const n=SITE3_N.length,h=hstr(c+((S&&S.asn)|0)),i=h%n;return SITE3_N[s==='d'?(i+1+(h>>>8)%(n-1))%n:i];};
const siteName=(c,s)=>s==='c'||s==='d'?siteName2(c,s):s==='b'?CITY[c].dc2?siteNo(CITY[c].dc2,CITY[c].dc2N):SITE2_N[hstr(c)%SITE2_N.length]:siteNo(CITY[c].dc,CITY[c].dcN);
const BE_TAPE=30000;
const popCost=c=>Math.round(POP_COST*colo(c))+(c&&CITY[c]&&CITY[c].tape?BE_TAPE:0)+(c&&CITY[c]&&CITY[c].ru?RU_BOX:0)+(c&&CITY[c]&&CITY[c].uae?UAE_LIC:0)+(c&&CITY[c]&&CITY[c].saudi?KSA_LIC:0);
// A foreign network in mainland China runs through a joint venture that holds the licence: the registered capital a
// cross-regional licence asks for, the partner's monthly cut, and about half a year of paperwork.
const CN_LIC=1500000, CN_JV_MO=30000, CN_LIC_DAYS=180;
// Scrubbing centers come in tiers by clean bandwidth, and each brings its own dirty-side ingress of that size: when
// engaged it announces the target's prefix more specifically, so the flood comes to it instead of your ports (a
// magnet) and it cleans up to its tier (a sponge). Always-on is engaged from the first minute; on-demand is cheaper
// and pulls half the flood on the first day while the diversion starts. A clean-pipe add-on scrubs upstream, per port.
const SCRUB_TIERS=[{n:'100G',g:100,cost:60000,mo:5000,lvl:1},{n:'1T',g:1000,cost:180000,mo:15000,lvl:3},{n:'10T',g:10000,cost:500000,mo:40000,lvl:4},{n:'100T',g:100000,cost:1500000,mo:110000,lvl:10}];
const SLA_PEN=20000;
const scrubMo1=x=>Math.round(SCRUB_TIERS[x.tier||0].mo*(S.scrubMode==='ondemand'?0.6:1)),scrubMo=()=>S.scrubs.reduce((a,x)=>a+scrubMo1(x),0);
const hasScrub=()=>!!(S&&S.scrubs&&S.scrubs.length),SCRUB_FAR_MS=30;
// A carrier that sells DDoS protection as its trade (clean on the network) charges less for its clean pipe.
const cleanMo=t=>Math.round(PORT[t.tier].g*(t.n||1)*5*(NET[t.net]&&NET[t.net].clean||1));
/* DDoS (see docs: sizes come from the world, a flood enters on every port it can reach, each tool acts where it does in
   real networks). A vector's `fs` is whether Flowspec has a signature for it: the known volumetric floods, not ACK or
   application floods. Flowspec lives in each router's TCAM: RG[].fsN is how many rules one POP's routers hold; a live
   attack takes one per vector on every router it enters, four for a carpet bomb spread over a whole prefix. */
const FS_DROP=0.95,FS_CARPET=4;
// Upstream blackholing (RTBH): what still arrives on a port after the victim /32 is tagged. Transit honours it, an IX
// route server mostly does, a private peer about half the time (by network).
const RTBH_LEFT={t:0,ix:0.3};
const DDOS_VEC={
 dns:{n:tr('common.dns_reflection'),fs:true},
 ntp:{n:tr('common.ntp_amplification'),fs:true},
 memcached:{n:tr('common.memcached_amplification'),fs:true},
 ack:{n:tr('common.ack_flood'),fs:false},
 cldap:{n:tr('common.cldap_flood'),fs:true},
 syn:{n:tr('common.syn_flood'),fs:true},
 http:{n:tr('common.http_flood'),fs:false},
 racknet:{n:tr('common.racknet'),fs:false,gaming:true},
 teamspooked:{n:tr('common.teamspooked'),fs:false,gaming:true},
};
const MYIX_COST=80000, MYIX_MO=3000, MYIX_FEE=1500, START_CASH=200000;
// Your own exchange's switching fabric. Bigger fabrics carry more and attract more members.
const MYIX_FAB=[{n:'400G',g:400,cost:0,mo:3000,max:12},{n:'1.6T',g:1600,cost:60000,mo:6000,max:20,lvl:2},{n:'6.4T',g:6400,cost:200000,mo:12000,max:30,lvl:3},{n:'25.6T',g:25600,cost:600000,mo:25000,max:45,lvl:4},{n:'102.4T',g:102400,cost:1800000,mo:60000,max:60,lvl:9}];
// A rival exchange (22-rival-ix.js) runs the same fabrics with fewer members each.
const myFab=c=>(ixRiv(c)?MYIX_FAB_RIV:MYIX_FAB)[Math.min(MYIX_FAB.length-1,Math.max(0,(S.myIx[c]&&S.myIx[c].fab)|0))];
const LT=[{n:'10G',g:10,m:1},{n:'100G',g:100,m:2.8},{n:'400G',g:400,m:6},{n:'800G',g:800,m:9},{n:'1.6T',g:1600,m:13},{n:'6.4T',g:6400,m:28,car:1600,note:tr('economy.handed_off_as_4_1_6t')},{n:'12.8T',g:12800,m:45,car:3200,note:tr('economy.handed_off_as_4_3_2t')}];
const PORT=[{n:'10G',g:10,setup:500,tmo:150,ix:400,pni:200},{n:'100G',g:100,setup:1500,tmo:400,ix:1500,pni:350},{n:'400G',g:400,setup:4000,tmo:900,ix:4000,pni:600},{n:'800G',g:800,setup:8000,tmo:1600,ix:7000,pni:1000},{n:'1.6T',g:1600,setup:16000,tmo:2800,ix:12000,pni:1600},{n:'3.2T',g:3200,setup:32000,tmo:5000,ix:20000,pni:2600}];
