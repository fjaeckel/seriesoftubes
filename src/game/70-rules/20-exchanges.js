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
// ixMembers(c).includes(id) without the copy, for the ones that ask about one network at every exchange.
const ixMember=(c,id)=>XIXM[c]?XIXM[c].members.includes(id):S.myIx[c]?S.myIx[c].members.includes(id):!!CITY[c].ix&&!!NET[id]&&onIx(NET[id],c);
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
/* Wholesale: who the policy turns away at exchange x (none: at a public one, for the paths that do not ask about one).
   A transit customer buys, so it does not peer; Closed refuses every network that buys transit from someone, Selective
   those of them under the bar, both on your own exchanges too; Only on my exchange refuses the networks in
   its reach (txReach(), 49-paid-peering.js) everywhere but on an exchange you run. S.peers keeps their entries, so
   loosening the policy (or a customer leaving) brings the sessions back. PNIs are the player's own exception and are not
   filtered; nor is a network let in or whose peering request the player accepted despite the policy (S.tx.ovr, k 'peer'). */
const txRefuses=(id,x)=>{if(!txOn())return false;const n=NET[id];if(!n)return false;if(txCust(id))return true;
  if(txDark(id))return true;// in a dispute with you, or depeered by you (48-peering-disputes.js)
  const o=S.tx.ovr[id];if(o&&o.k==='peer')return false;// your exception: let in, or a request you accepted (46-net-asks.js)
  const p=ppol();if(p==='mine')return !(x&&S.myIx[x])&&txReach(n);
  if(!n.up||!n.up.length)return false;
  return p==='closed'||p==='selective'&&n.share<TX_BAR[S.tx.bar];};
// The route servers work under Open, and in a Wholesale game under Selective and Only on my exchange too (txRefuses
// takes out the networks they turn away).
const rsPol=()=>ppol()==='open'||(ppol()==='selective'||ppol()==='mine')&&txOn();
// One member's session with you at an exchange. tx and rs are the exchange's: txOn(), and its route server under your policy.
function ixSes(c,id,tx,rs){const n=NET[id];if(tx&&txRefuses(id,c))return false;
  return !!(S.peers[id+'@'+c]&&!snub(id,c)&&!(isRemote(c)&&noRemote(id))||rs&&n.pol==='open'||S.myIx[c]&&(n.pol==='open'||n.pol==='selective'));}
function ixSessions(c){
  const s=new Set(); if(S.ixp[c]===undefined)return s;
  const tx=txOn(),rs=S.rs[c]&&rsPol();
  for(const id of ixMembers(c))if(ixSes(c,id,tx,rs))s.add(id);
  if(S.fed)fedIxSes(c,s);
  return s;
}
// ixSessions(c).has(id) for one network, without working out everyone else's (another player's comes from fedIxSes()).
const ixSesHas=(c,id)=>{const n=NET[id];return !!n&&S.ixp[c]!==undefined&&(n.fed?ixSessions(c).has(id):ixMember(c,id)&&ixSes(c,id,txOn(),S.rs[c]&&rsPol()));};
function t1Club(){
  const miss=[];const pops=Object.keys(S.pops).length;
  if(regionsCount()<3)miss.push(tr('exchanges.pops_on_3_continents'));
  if(pops<10)miss.push(tr('exchanges.10_pops_n',{n:pops}));
  if(R.served<1500)miss.push(tr('exchanges.serve_1_5_tbps_v',{v:fmtG(R.served)}));
  // Wholesale: transit customers count too, since the strictest peers are the ones selling transit (R.sessions stays as it is).
  if(txOn()){const n=R.sessions+txCusts().length;if(n<20)miss.push(tr('exchanges.20_sessions_and_customers_n',{n}));}
  else if(R.sessions<20)miss.push(tr('exchanges.20_peering_sessions_n',{n:R.sessions}));
  return {ok:!miss.length,missing:miss};
}
