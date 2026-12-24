/* Utilities: plan from live state, then apply a whole batch with one recompute. */
function utilityRouteServers(){return S?Object.keys(S.ixp).filter(ix=>isIx(ix)&&!S.myIx[ix]&&!S.rs[ix]):[];}
// Boxes evened out over the city's buildings: each network's own first, then the odd ones, so the totals differ by at most one too.
// At a POP with one building it plans for the second: the kit buys that in the same go.
function utilityCacheMoves(city){if(!S||!S.pops[city])return [];const ss=[...'abcd'].slice(0,Math.max(2,siteN(S.pops[city]))),groups=new Map(),moves=[];
  for(const c of S.caches)if(c.city===city){let g=groups.get(c.net);if(!g)groups.set(c.net,g=ss.map(()=>[]));g[Math.max(0,ss.indexOf(c.site||'a'))].push(c);}
  const move=(g,i,j)=>{const c=g[i].shift();g[j].push(c);const m=moves.find(x=>x.id===c.id);if(m)m.site=ss[j];else moves.push({id:c.id,site:ss[j]});};
  const ends=n=>[n.indexOf(Math.max(...n)),n.indexOf(Math.min(...n))];
  for(const g of groups.values())for(;;){const n=g.map(x=>x.length),[i,j]=ends(n);if(n[i]-n[j]<2)break;move(g,i,j);}
  for(;;){const n=ss.map((_,k)=>{let t=0;for(const g of groups.values())t+=g[k].length;return t;}),[i,j]=ends(n);if(!(n[i]-n[j]>=2))break;
    const g=[...groups.values()].find(g=>g[i].length>g[j].length);if(!g)break;move(g,i,j);}
  return moves;}
// A city's traffic to one network, split as routing splits it (#260): China, Russia and Korea's exit rule have their own
// list of networks, and Goggle is throttled to half in Russia. The world shares (NSH) would size boxes for networks the
// city cannot even reach, and too few for the ones it uses most.
const cityShTab=c=>cnCity(c)?NSH_CN:ruCity(c)?NSH_RU:CITY[c].kr&&S.krExit?NSH_KRX:NSH;
const cityNetSh=(c,id)=>{const j=LOC_NIX.get(id);return (j===undefined?0:cityShares(cityShTab(c),c)[j])*(id==='ggl'&&ruCity(c)?0.5:1);};
// A city's total share only depends on its split (its table, localised for the city, #48) and on the Russian throttle,
// and those never change after load: summed once per split, not once per network asked about (that was cities ×
// networks² every shift).
const CSH_SUM=new WeakMap();
function cityShSum(c){const a=cityShares(cityShTab(c),c),k=ruCity(c)?1:0;let m=CSH_SUM.get(a);if(!m)CSH_SUM.set(a,m=[null,null]);
  if(m[k]===null){const T=cityShTab(c);let t=0;for(const id in T)t+=cityNetSh(c,id);m[k]=t;}return m[k];}
function cacheDem(c,id){const t=cityShSum(c);return t>0?((R.cityDem&&R.cityDem[c])||0)*cityNetSh(c,id)/t:0;}
// One box in each of two sites first, if the city sends the network anything at all; then more boxes while that demand outgrows them
// (100G each, #248).
// boxes: the city's own boxes in their order, when the caller has them sorted by city already (S.caches otherwise).
// Lifeline (#556): nothing for a POP cut off from home, whose caches would serve no one.
function cachePlan(city,boxes=S.caches){const p=S&&S.pops[city];if(!p)return null;if(homeCut(city))return [];const sites=[...sitesOf(p)],add=[],have={};
  // One pass over the boxes: how many per network and site, and the capacity per network (summed in the same order).
  const capN={};for(const c of boxes)if(c.city===city){const k=c.net+'@'+(c.site||'a');have[k]=(have[k]||0)+1;capN[c.net]=(capN[c.net]||0)+cacheG(c);}
  for(const n of NETS){if(!n.cache||!((R.demTo[n.id]||0)>=n.cache.min))continue;const dem=cacheDem(city,n.id);if(!(dem>1e-6))continue;const box=sites.map(st=>have[n.id+'@'+st]||0),a0=add.length;
    for(let m=Math.min(2,sites.length)-box.filter(x=>x).length;m>0;m--){const i=box.indexOf(0);add.push({net:n.id,site:sites[i],...cacheBox(city)});box[i]=1;}
    const nb=cacheBox(city);
    let cap=(capN[n.id]||0)+(add.length-a0)*cacheG(nb);
    while(cap+1e-9<dem){const i=box.indexOf(Math.min(...box));add.push({net:n.id,site:sites[i],...nb});box[i]++;cap+=cacheG(nb);}}
  return add;}
// The plan with its quote: the ports it takes and those free (counting ports walks the whole network), the monthly rent.
function utilityCaches(city){const add=cachePlan(city);if(!add)return null;
  return {add,ports:cachePortsAdd(city,add),key:add.map(c=>c.net+'@'+c.site).join(','),mo:add.reduce((a,x)=>a+cacheMo(x),0),free:Math.max(0,portsMax(city)-portsUsed(city))};}
function utilityKit(city){const p=S&&S.pops[city];if(!p)return null;
  const gen=!p.gen,site=!p.site2,router=(p.routers||1)<2,g=p.rgen||0;
  const mv=utilityCacheMoves(city),moves=cacheMovesFit(city,mv,(p.routers||1)+(router?1:0))?mv:[];
  return {gen,site,router,moves,cost:(gen?GEN_COST:0)+(site?SITE2_COST:0)+(router?addCost(city):0),
    mo:(gen?GEN_MO:0)+(site?SITE2_MO:0)+(router?routerMo(g):0)};}
// The kit at every POP that lacks part of it (#317): one quote, one button. From customer level 2, like the intern: early
// on, every generator is a choice about money.
const utilityKitAllOn=()=>!!S&&opsCanHire()&&!pzOn();
function utilityKitAll(){if(!utilityKitAllOn())return null;const cities=[];let cost=0,mo=0,moves=0;
  for(const c of Object.keys(S.pops)){const q=utilityKit(c);if(!q||(!q.cost&&!q.moves.length))continue;cities.push(c);cost+=q.cost;mo+=q.mo;moves+=q.moves.length;}
  return {cities,cost,mo,moves};}
/* Every LAG split over a POP's buildings: transit, PNI and IX bundles at POPs with a second site that still sit in
   one building. A bundle of two or more only moves (free); a single port needs a second member first, at the price
   siteSet pays for it (lagT, lagP, lagIx). A PNI augment already on order counts by the size it will have. Your own
   exchanges are a switch, not a port: they stay in their panel. A second member also needs a free router port, as
   portGate asks on the click: the quote fills each POP's free ports in the order the batch buys, and what does not
   fit waits in full (city by city) instead of being priced and then skipped. */
function lagSplitAll(){if(!utilityKitAllOn())return null;const free=[],add=[],full=[],room=new Map();let cost=0,mo=0;
  // s: over as many buildings as it has members; a single port with its second one, over two.
  const all=(c,n)=>sitesOf(S.pops[c]).slice(0,n),one=(c,v)=>siteTwo(v,S.pops[c]);
  const two=c=>!!(S.pops[c]&&S.pops[c].site2);
  const fits=(c,tier)=>{let r=room.get(c);if(r===undefined)room.set(c,r=portsMax(c)-portsUsed(c));const need=PORT_SLOT(tier);
    if(r+1e-9<need)return false;room.set(c,r-need);return true;};
  const want=(x,c,tier,up,m)=>{if(fits(c,tier)){add.push(x);cost+=up;mo+=m;}else full.push({...x,city:c});};
  for(const t of S.transit){if(t.pz||!two(t.city)||(t.site||'').length>1)continue;
    if((t.n||1)>=2)free.push({k:'t',id:t.id,s:all(t.city,t.n)});
    else if(portOk(t.city,t.tier))want({k:'t',id:t.id,s:one(t.city,t.site)},t.city,t.tier,PORT[t.tier].setup,PORT[t.tier].tmo);}
  for(const p of S.pni){if(!two(p.city)||(p.site||'').length>1)continue;const n=p.n||1;
    if(n>=2||(p.up&&p.up.n>=2)){if(n>=2||!p.up.site)free.push({k:'p',id:p.id,s:all(p.city,n>=2?n:2)});}
    else if(!p.up&&pniOn(p)&&!msfNope(p.net,p.city)&&pniLagMax(p.city)>=2)want({k:'p',id:p.id,s:one(p.city,p.site)},p.city,p.tier,1500+PORT[p.tier].setup/2,p.g1?Math.round(PORT[0].pni/2):PORT[p.tier].pni);}
  const site=S.ixSite||{},ixn=S.ixn||{};
  for(const x of Object.keys(S.ixp)){if(S.ixp[x]===undefined||S.myIx[x]||!isIx(x)||!two(ixCity(x))||(site[x]||'').length>1)continue;
    if((ixn[x]||1)>=2)free.push({k:'ix',id:x,s:all(ixCity(x),ixn[x])});
    else if(!modeOn('outcast')){const m=ixPortMo(x,S.ixp[x]);want({k:'ix',id:x,s:one(ixCity(x),site[x])},ixCity(x),S.ixp[x],m,m);}}
  return {free,add,full,cost:Math.round(cost),mo:Math.round(mo)};}
function utilityPeers(){if(!S)return [];return Object.keys(S.ixp).filter(isIx).map(ix=>{
  const sessions=ixSessions(ix),requests=[],blocked=[];let existing=0;
  for(const id of ixMembers(ix)){
    // Existing but temporarily down sessions must not be repeatedly requested.
    if(sessions.has(id)||S.peers[id+'@'+ix]){existing++;continue;}
    const chk=peerOk(id,'ix',ix);if(chk.ok)requests.push(id);else blocked.push({id,why:chk.why});
  }
  return {ix,requests,blocked,existing};
});}
