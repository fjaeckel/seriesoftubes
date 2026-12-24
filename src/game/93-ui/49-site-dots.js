/* ---------- Which building a port is in ----------
   One round button per building, the same everywhere: under a port's own controls (siteCtl) and in the city's site plan
   (sitePlan), where every uplink is one line. Lit: it has members there, with how many. A tap says what that button changes
   and nothing else: a single port moves there; a LAG, your own exchange and a CDN's boxes go in or out of that building. */
const SITE_COL={a:'#FF4F9A',b:'#7B61FF',c:'#2C7A7B',d:'#C2410C'};
const siteConn=(k,id)=>k==='t'?S.transit.find(x=>x.id===id):k==='p'?S.pni.find(x=>x.id===id):null;
// {v: its buildings, n: its members}: a PNI augment on order that will split counts as split already.
function siteState(k,id){if(k==='ix')return {v:(S.ixSite||{})[id]||'a',n:S.myIx[id]?0:(S.ixn||{})[id]||1};
  const o=siteConn(k,id),u=o&&o.up;return !o?{v:'a',n:1}:u&&u.site?{v:u.site,n:u.n}:{v:o.site||'a',n:o.n||1};}
const siteDot=(c,s,act,args,on,n,what)=>{const dn=siteDown(c,s);return `<button class="sd${on?' on':''}${dn?' dn':''}" style="--c:${SITE_COL[s]}" data-act="${act}" data-args="${esc(JSON.stringify(args))}" aria-pressed="${on}" title="${esc(siteName(c,s))}" aria-label="${esc((what?what+', ':'')+tr('site_plan.site_x',{site:s.toUpperCase(),name:siteName(c,s)})+(n?', '+n:'')+(dn?', '+tr('site_plan.dark'):''))}">${s.toUpperCase()}${n?`<small>${n}</small>`:''}</button>`;};
// The dots of a port. n 0 is your own exchange, which has a switch per building instead of members.
function siteDots(k,id,c,what){const {v,n}=siteState(k,id);
  return `<span class="sds">${[...sitesOf(S.pops[c])].map(s=>{const i=v.indexOf(s),on=i>=0,to=n===1?s:siteIn(on?v.replace(s,'')||s:v+s,S.pops[c]);
    return siteDot(c,s,'siteSet',{k,id,s:to},on,on&&n>1?siteShare(n,v.length,i):0,what);}).join('')}</span>`;}
// A CDN's boxes: a tap moves one there from the building that has most of them.
function siteBoxes(c,net,what){const xs=cachesAt(c).filter(x=>x.net===net),n=s=>xs.reduce((a,x)=>a+((x.site||'a')===s?1:0),0);
  return `<span class="sds">${[...sitesOf(S.pops[c])].map(s=>siteDot(c,s,'cacheSite',{city:c,net,s},n(s)>0,n(s),what)).join('')}</span>`;}
// Under a port's controls: the dots, the names of its buildings, and the ways to have it in two.
function siteCtl(k,id,c){const p=S.pops[c];if(!p||!p.site2)return '';const {v,n}=siteState(k,id),names=[...v].map(s=>esc(siteName(c,s)));
  return `<div class="seg site"><span class="meta">${tr('common.site')}</span>${siteDots(k,id,c)}${n===1?btn(tr('site_plan.split_it'),'siteSet',{k,id,s:siteTwo(v,p)},'ghost sm'):''}</div><div class="meta sdn">${names.join(' + ')}${n===0?' · '+tr('site_plan.switch_each',{price:fmt$(Math.round(myFab(id).mo/2))}):''}</div>`;}
// Everything plugged in at a POP, in the order of the list: {k, id, nm, n, v}, a CDN's boxes as one (k 'c').
function siteUplinks(c){const L=[];
  for(const t of S.transit)if(t.city===c)L.push({k:'t',id:t.id,nm:tr('common.net_transit',{net:NET[t.net].name})});
  for(const x of ixIdsIn(c))if(S.ixp[x]!==undefined)L.push({k:'ix',id:x,nm:S.myIx[x]?tr('city_panel.ix_switch',{ix:ixName(x)}):tr('common.port_port',{port:ixName(x)})});
  for(const p of S.pni)if(p.city===c)L.push({k:'p',id:p.id,nm:'PNI '+NET[p.net].name});
  for(const x of L)Object.assign(x,siteState(x.k,x.id));
  const by=new Map();for(const b of cachesAt(c))by.set(b.net,siteIn((by.get(b.net)||'')+(b.site||'a'),S.pops[c]));
  for(const [net,v] of by)L.push({k:'c',id:net,nm:NET[net].cache.name,v,n:0});return L;}
// The plan: a line per uplink, and one button that evens it all out.
function sitePlan(c,L){if(!L.length)return `<p class="empty">${tr('city_panel.nothing_plugged_in_here_yet')}</p>`;const one=new Set(L.map(x=>x.v)).size===1&&L[0].v.length===1;
  return `<h4 class="sph">${tr('site_plan.title')}</h4>${one?`<p class="why">${tr('site_plan.all_in_one')}</p>`:''}<div class="btns">${btn(tr('site_plan.spread'),'siteSpread',{city:c},one?'pink sm':'sm',!siteSpreadPlan(c).length)}</div>${siteDark(c,S.pops[c])||siteDown(c,'a')?`<p class="note">${tr('site_plan.wait_dark')}</p>`:''}
    ${L.slice(0,pnN('plan',L.length)).map(x=>`<div class="spl"><span class="nm">${esc(x.nm)}</span>${x.k==='c'?siteBoxes(c,x.id,x.nm):siteDots(x.k,x.id,c,x.nm)}</div>`).join('')}${pnMore('plan',L.length,n=>tr('site_plan.more',{n}))}
    <p class="note">${tr('site_plan.how')}</p>`;}
