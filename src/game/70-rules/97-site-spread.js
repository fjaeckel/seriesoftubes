/* Everything plugged in at a POP spread over its buildings for free: a LAG over as many as it has members, single ports dealt
   out to where their kind (transit, exchanges, PNIs) has least so far, then where there is least of all, then where they are, a CDN's boxes evened out. Buys nothing: your own
   exchange stays where it is, as a switch in another building costs rent, and boxes stay when the ports for it are short.
   Nothing moves while a building is dark: it would only unplug what still works.
   [{k, id, s}] of what would move; k 'c' is a cache box. */
// Router ports moving boxes takes on top: each building rounds its own up. rt: the routers there, when more are on the way.
function cacheMovePorts(c,mv){const to=new Map(mv.map(m=>[m.id,m.site])),n={a:0,b:0,c:0,d:0};for(const x of cachesAt(c))n[to.get(x.id)||x.site||'a']+=cacheG(x);return cachePortsOf(c,n)-cachePorts(c);}
const cacheMovesFit=(c,mv,rt)=>{const k=mv.length?cacheMovePorts(c,mv):0;return k<=0||portsUsed(c)+k<=portsMax(c,undefined,rt)+1e-9;};
function siteSpreadPlan(c){const p=S&&S.pops[c],out=[];if(!p||!p.site2)return out;const ss=[...sitesOf(p)],all=ss.map(()=>0);if(siteDark(c,p)||siteDown(c,'a'))return out;
  const deal=(k,L)=>{const load=ss.map(()=>0);// the big bundles first
    for(const x of L.sort((a,b)=>b.n-a.n)){const m=Math.min(x.n,ss.length),here=i=>(x.v||'a').includes(ss[i])?1:0,at=ss.map((_,i)=>i).sort((i,j)=>load[i]-load[j]||all[i]-all[j]||here(j)-here(i)||i-j).slice(0,m).sort((i,j)=>i-j);
      at.forEach((i,j)=>{const g=x.g*siteShare(x.n,m,j);load[i]+=g;all[i]+=g;});const s=at.map(i=>ss[i]).join('');if(s!==(x.v||'a'))out.push({k,id:x.id,s});}};
  deal('t',S.transit.filter(t=>t.city===c&&!t.pz).map(t=>({id:t.id,n:t.n||1,g:PORT[t.tier].g,v:t.site})));
  deal('ix',ixIdsIn(c).filter(x=>S.ixp[x]!==undefined&&!S.myIx[x]).map(x=>({id:x,n:(S.ixn||{})[x]||1,g:PORT[S.ixp[x]].g,v:(S.ixSite||{})[x]})));
  deal('p',S.pni.filter(x=>x.city===c).map(x=>({id:x.id,n:x.n||1,g:pniG(x),v:x.site})));
  const mv=utilityCacheMoves(c);if(cacheMovesFit(c,mv))for(const m of mv)out.push({k:'c',id:m.id,s:m.site});
  return out;}
