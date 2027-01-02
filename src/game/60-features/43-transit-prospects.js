/* ---------- Transit prospects (Wholesale) ----------
   Named networks that would buy transit from you: they pay an upstream today, sit in a city where you have a working
   POP, reach you for nothing (no session of their own, no PNI), and your quote saves them more than their loyalty asks
   while your network reaches everything and serves that city in full. Each network weighs that itself once a
   month (txChoose(), 46-net-asks.js) and opens its offer here (txOffer()); at most TX_OPEN wait in Deals at once, one
   opens every txPace() days at most, and none while you do not sell (49-transit-sales.js).
   Nothing draws from the dice, so the classic offer stream draws exactly what it drew before. 42-transit-market.js
   holds the prices and the rule. */
const TX_STEP=[10,20,40,100,200,400,800,1600],TX_CAPS=[400,800,1600],TX_BUY=[40,100,400,800,1600],TX_SF=0.95,TX_DAYS=40;
// The made-up kinds named networks replace in a Wholesale game, taken out of the offer bag (spawnOffer()) there only.
const TX_GONE=['isp','provedor'];
const txDrop=a=>{if(txOn())for(let i=a.length;i--;)if(TX_GONE.includes(a[i]))a.splice(i,1);};
// A kind this game can have: transit customers (flag net) and Tier 1 tenders (flag t1) only in a Wholesale game.
const bizKindOn=t=>!(BIZ_T[t].net||BIZ_T[t].t1)||txOn();
// The open offers the classic cap counts: transit prospects and the AI boom's are lists of their own beside them.
const ofN=()=>S.offers.reduce((a,o)=>a+(o.type!=='tcust'&&!o.boom),0);
// Behind a border that hands traffic over only at gateways.
const txWall=n=>!!(n.cn||n.kr)||[].concat(n.cc||[]).some(c=>c==='CN'||c==='KR'||c==='KP');
// Who reaches you for free: in a session on one of your exchanges, or with a PNI (ordered or lit, not dark, in use). Being in a peer's
// cone does not count: that network still pays its upstream.
function txFree(){const s=new Set();for(const c in S.ixp)for(const id of ixSessions(c))s.add(id);for(const p of S.pni)if(txPniUse(p))s.add(p.net);return s;}
// The same for one network: txFree().has(id) without every exchange's sessions (a day's decisions ask about a dozen networks).
const txFreeOf=id=>S.pni.some(p=>p.net===id&&txPniUse(p))||Object.keys(S.ixp).some(c=>ixSesHas(c,id));
// Could this network ever buy transit from you (who it is)? And today (not your price or your service): it reaches you
// for nothing, already buys or asks, or cools down after you said no. A grudge only raises its price (thrIn()).
// free: txFree() from the ones that ask about many networks; without it this one is asked alone (txFreeOf()).
const txKind=n=>!!(n.up&&n.up.length)&&(n.type==='eye'||n.type==='t2')&&n.pol!=='paid'&&!txWall(n)&&!merged(n.id);
const txCan=(n,free)=>txKind(n)&&!(free?free.has(n.id):txFreeOf(n.id))&&!txCust(n.id)&&!S.offers.some(o=>o.net===n.id)&&!(S.tx.no[n.id]>S.day);
// Where it buys: the first of its own cities where you have a working POP.
const txCity=n=>n.pops.find(c=>popUp(c)&&bizCity(c))||null;
// How much: its share of the internet (times f, its growth: txBwAt()), on a port-like step, from 10 Gbps to what your
// customer level takes. That is the network as its ledger sees it (its bill, what peering is worth). What it asks to
// buy from you is smaller at first (TX_BUY, from the level transit customers start at): a bigger network buys that
// part, priced on both sides at the part's size.
const txCap=()=>TX_CAPS[clamp(lvl()-BIZ_T.tcust.lv,0,TX_CAPS.length-1)],txBuyCap=()=>TX_BUY[clamp(lvl()-BIZ_T.tcust.lv,0,TX_BUY.length-1)];
function txBw(n,f=1){const v=n.share*TX_VOL*f,s=TX_STEP.reduce((a,x)=>Math.abs(Math.log(x/v))<Math.abs(Math.log(a/v))?x:a,TX_STEP[0]);
  return clamp(s,10,txCap());}
// Its seller in a city: the first of its upstreams that sells there, else the cheapest seller there (never itself).
const txUpAt=(n,c)=>{const q=txPx().q[c];return (n.up||[]).find(u=>NET[u]&&sellsAt(NET[u],c))||(q&&q[1]!==n.id?q[1]:null);};
// Does its ledger (txLedger()) send it to you as a buyer: you can sell to it, and your quote saves it more than it
// needs to move (thrIn())? A price hunter in a good mood
// needs less than nothing, but nobody pays more to switch (as renewal does with thrOut()).
const txBuys=(n,L)=>!!L&&L.mine!=null&&L.g.tx>Math.max(0,thrIn(n.id));
// Every network that would sign today, with its city: eligible, the service holds, the saving wins.
function txQual(){if(!txOn()||!R)return [];const free=txFree(),out=[];
  for(const n of NETS)if(txCan(n,free)){const L=txLedger(n);if(txBuys(n,L))out.push({n,city:L.c});}
  return out;}
// The weekly housekeeping (from txDay()): cool-downs that ran out are dropped. Who becomes a prospect is each network's
// own monthly decision now.
function txRound(d){if(!txOn()||d%7)return;for(const k in S.tx.no)if(!(S.tx.no[k]>d))delete S.tx.no[k];}
// A network opens its offer, if fewer than TX_OPEN wait: quoted your price at its size today. mk is set so mktPrice()
// never moves a price that follows the transit market. An unanswered one cools down from the day it expires.
function txOffer(n,L,d){if(!txPaceOk(d)||S.offers.length-ofN()-boomN()>=TX_OPEN)return false;const exp=d+TX_DAYS;S.tx.po=d;
  S.offers.push({id:uid(),city:L.c,city2:null,name:n.name,type:'tcust',net:n.id,bw:L.buy,rate:txC(L.mine),mk:mkt(),reqs:[],exp});S.tx.no[n.id]=exp+TX_NO_EXPIRE;return true;}
// A declined prospect does not ask again for a while; a signed one needs no cool-down.
function txAnswer(o,yes){if(!o||o.type!=='tcust'||!o.net||!S.tx)return;if(yes){delete S.tx.no[o.net];txMood(o.net,'sign');txSigned(o.net,o.city);}else S.tx.no[o.net]=S.day+TX_NO_DECLINE;}
// Why it called, on its card: whom it buys from today, what it pays there at its size (its contract, txPays()), and
// what your price saves it.
function txWhy(o){if(!o||o.type!=='tcust'||!NET[o.net])return '';const n=NET[o.net],u=NET[txUpAt(n,o.city)],pay=txPays(o.net,u&&u.id,o.city,o.bw),
  p=Math.round((1-o.rate/Math.max(1e-9,pay))*100),v={up:esc(u?u.name:''),price:txFmt(pay),v:fmt$(Math.round((pay-o.rate)*o.bw)),p};
  return `<div class="meta">🤝 ${p>0?(u?tr('transit_prospects.why_saves',v):tr('transit_prospects.why_far_saves',v)):u?tr('transit_prospects.why_same',v):tr('transit_prospects.why_far_same',v)}</div>`+txPortLine(o);}
