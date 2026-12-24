/* Australian exchanges follow PeeringDB (every Australian exchange's member list, Oct 2026): networks that sit on
   every IX elsewhere list the Australian cities they really peer in as auIx, and the big incumbents peer only privately. */
/* Transit in Australia is sold only by carriers with an Australian site and at least ten Australian networks buying
   from them (RIPEstat, Oct 2026): Telstraya, Hocus Pocus, Speedyloop, SingTell, Drizzle Electric, Cogentle,
   Not That Telecom and Level Tree (whose real-world network lists no sites in PeeringDB at all, but sells in Sydney). Others can sit in
   an Australian city, like the Pacific carriers backhauling to Sydney (or Glowball Sakura Lager), but reach Australian
   customers only from overseas. */
const AU_SELLERS=['tsy','voc','spl','sgt','drz','cog','ntt','lvl'],sellsAt=(n,c)=>!!n.price&&(n.pops.includes(c)||!!n.premOnly&&n.premOnly.includes(c))&&(!CITY[c].au||AU_SELLERS.includes(n.id))&&!noTransitIn(c);
// A scenario city where nobody sells transit (Anchors Away: Tallinn's internet is across the water).
const noTransitIn=c=>{const x=S&&S.scn&&S.scn.rules&&S.scn.rules.noTransitIn;return Array.isArray(x)&&x.includes(c);};
/* China Telecomet's premium crossing into China (CN-Too) is sold where its border routes start: Hong Kong, and Moscow
   (#195), where it rides the land route east and nothing else of theirs is on offer (premOnly). It costs the same
   wherever you buy it: the Hong Kong price. */
const premCity=(n,c)=>!!n.premium&&!!n.premAt&&n.premAt.includes(c),premOnlyAt=(n,c)=>!!n.premOnly&&n.premOnly.includes(c);
const premOn=t=>!!t.premium&&!!NET[t.net]&&premCity(NET[t.net],t.city);
// A carrier's list price per Gbps and month at 100G of volume (txVol() moves it with yours): the premium crossing at Hong
// Kong prices, anything else at the city's.
const transitPerG=(n,c,prem)=>prem&&premCity(n,c)?txMul('hkg')*n.price*n.premium*netMult(n,'hkg'):txMul(c)*n.price*netMult(n,c);
// Exchange lists are fixed once the page has loaded, so each is looked up through a Set built on first use.
const IX_SET=new WeakMap(),inIxList=(a,c)=>{let s=IX_SET.get(a);if(!s)IX_SET.set(a,s=new Set(a));return s.has(c);};
const onIx=(n,c)=>CITY[c].au&&n.auIx?inIxList(n.auIx,c):n.ix==='ALL'||Array.isArray(n.ix)&&inIxList(n.ix,c);
function ixMembers(c){if(XIXM[c])return XIXM[c].members.slice();if(S.myIx[c])return S.myIx[c].members.slice();if(!CITY[c].ix)return [];return (IX_MEM[c]||(IX_MEM[c]=NETS.filter(n=>onIx(n,c)).map(n=>n.id))).slice();}
// A city exchange's members only depend on the networks, which are fixed after load.
const IX_MEM={};
// LAG: several identical ports bundled into one logical link. Flow hashing is never perfectly even, so a bundle carries ~95% of the sum.
const LAG_MAX=8;
/* A PNI bundle grows with the routers it lands on (#323): eight members per router at the POP, so a PNI fatter than eight
   ports costs another router (its price and its port slots), up to 32 members per building, the most the big LAG
   implementations bundle: a second site (p.site2) takes a second bundle to the same network, so 64 in all (#337). Only PNIs: transit, exchange and fabric ports stay at LAG_MAX. */
const PNI_LAG_RT=8,PNI_LAG_MAX=32;
const pniLagTop=p=>PNI_LAG_MAX*(p&&p.site2?2:1);
// rt: with that many routers at the POP instead.
function pniLagMax(c,rt){const p=S.pops[c];return Math.min(pniLagTop(p),PNI_LAG_RT*(rt||(p&&p.routers)||1));}
function lagCap(g,n){n=n||1;return g*n*(n>1?0.95:1);}
function lagName(tier,n){return (n||1)>1?`${n}×${PORT[tier].n} LAG`:tr('common.port_port',{port:PORT[tier].n});}
// Networks that would join an exchange you run: in the city or its region, not yet members, never a Tier 1.
// A rival exchange (22-rival-ix.js) gets the big content networks only once RIVIX_BIG_AT others have joined.
function myIxCands(x){const m=S.myIx[x],c=ixCity(x),big=ixRiv(x)&&!!m&&m.members.length<RIVIX_BIG_AT;return m?NETS.filter(n=>n.type!=='t1'&&!m.members.includes(n.id)&&!(big&&n.share>=RIVIX_BIG)&&(n.pops.includes(c)||n.pops.some(p=>CITY[p].reg===CITY[c].reg))):[];}
function ixCap(c){return ixLagF(c)*(S.myIx[c]?myFab(c).g*(myIxLive(c)?1:0):liveCap(PORT[S.ixp[c]].g,ixCity(c),(S.ixSite||{})[c],(S.ixn||{})[c])*(isRemote(c)?REMOTE_CAP:1));}
function ixSessions(c){
  const s=new Set(); if(S.ixp[c]===undefined)return s;
  for(const id of ixMembers(c)){const n=NET[id];
    if(S.peers[id+'@'+c]&&!snub(id,c)&&!(isRemote(c)&&noRemote(id)))s.add(id);
    else if(S.rs[c]&&n.pol==='open'&&ppol()==='open')s.add(id);
    else if(S.myIx[c]&&(n.pol==='open'||n.pol==='selective'))s.add(id);}
  if(S.fed)fedIxSes(c,s);
  return s;
}
function t1Club(){
  const miss=[];const pops=Object.keys(S.pops).length;
  if(regionsCount()<3)miss.push(tr('exchanges.pops_on_3_continents'));
  if(pops<10)miss.push(tr('exchanges.10_pops_n',{n:pops}));
  if(R.served<1500)miss.push(tr('exchanges.serve_1_5_tbps_v',{v:fmtG(R.served)}));
  if(R.sessions<20)miss.push(tr('exchanges.20_peering_sessions_n',{n:R.sessions}));
  return {ok:!miss.length,missing:miss};
}
