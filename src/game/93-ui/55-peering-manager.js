/* ---------- the peering manager (Utilities) ----------
   One list of every network you peer with or could, as a peering manager keeps it: what you have with each (exchange
   sessions, route servers, PNIs, a direct deal with a player), where it would say yes today, and why not. The most
   traffic over transit first, since that is what peering saves. Worked out when the sheet draws, never in the day loop.
   With Multimode on, players are rows too, with their deals one tap away. View state only (UI.pmF, UI.pmN). */
const PM_PAGE=25,PM_F=['all','up','ready','no','fed'];
// One row's facts: ix (exchanges with a session), ready (exchanges that would say yes), pni (PNIs), deal (a direct deal
// with a player), why (the first refusal), g (Gbps it gets over transit today).
function pmRows(){const ixs=Object.keys(S.ixp).filter(isIx),ses={},mem={};
  for(const x of ixs){ses[x]=ixSessions(x);mem[x]=ixMembers(x);}
  const pni={};for(const p of S.pni)pni[p.net]=(pni[p.net]||0)+1;
  const fed=!!S.fed,out=[];
  for(const n of NETS){if(n.fed&&(!fed||n.fst==='dark'||fedExcl1(n.fed)))continue;
    const ix=[],ready=[];let why='';
    for(const x of ixs){if(ses[x].has(n.id)){ix.push(x);continue;}if(n.fed||!mem[x].includes(n.id)||S.peers[n.id+'@'+x])continue;
      const c=peerOk(n.id,'ix',x);if(c.ok)ready.push(x);else if(!why)why=c.why;}
    const deal=!!n.fed&&fedDirect(S,n.fed),up=ix.length>0||!!pni[n.id]||deal;
    // The long tail only where it meets you: three hundred small networks you never see are no use here.
    if(n.tail&&!up&&!ready.length&&!why)continue;
    out.push({n,ix,ready,pni:pni[n.id]||0,deal,up,why,g:((R.netEg[n.id]||{}).t)||0});}
  return out.sort((a,b)=>b.g-a.g||netShare(b.n.id)-netShare(a.n.id)||a.n.name.localeCompare(b.n.name));}
const pmIn=(r,f)=>f==='up'?r.up:f==='ready'?r.ready.length>0:f==='no'?!r.up&&!r.ready.length:f==='fed'?!!r.n.fed:true;
function pmRow(r){const n=r.n,on=c=>S.pops[c],bits=[];
  if(r.ix.length)bits.push(trn('pm.n_ix',r.ix.length));if(r.pni)bits.push(trn('pm.n_pni',r.pni));if(r.deal)bits.push(tr('pm.deal'));
  if(r.ready.length)bits.push(trn('pm.n_ready',r.ready.length));
  const st=bits.length?esc(bits.join(' · ')):r.why?esc(r.why):n.fed?tr('fedplay.by_request'):tr('pm.no_ix');
  const sv=r.g>=0.05?fedTransitSaved(r.g):0,g=r.g>=0.05?`<div class="meta">${sv>=1?tr('pm.over_transit',{g:fmtG(r.g),cash:fmt$(sv)}):tr('pm.over_transit_g',{g:fmtG(r.g)})}</div>`:'';
  const b=(r.ready.length?btn(tr('pm.request'),'pmReq',{id:n.id},'pink sm'):'')+(n.fed?btn(tr('fedplay.d_peering'),'fpNet',{key:n.fed},'sm'):n.pops.some(on)?btn(tr('pm.pni'),'pniAllOpen',{net:n.id},'ghost sm',false,tr('pni_all.peer_on_all_pops')):'');
  return `<div class="row pmr"><div class="grow"><div class="nm">${n.fed?fedBot(n):''}${esc(n.name)} <span class="meta">AS${n.asn}</span> <span class="tag ${n.fed?n.fpol:n.pol}">${npolL(n.fed?n.fpol:n.pol)}</span></div><div class="${!bits.length&&r.why?'why':'meta'}">${st}</div>${g}</div>${b}</div>`;}
/* Exchanges worth joining (at most PM_IX): exchanges in your POP cities you have no port on, by what their members that
   would peer with you today send over transit, less the port. The port is the smallest that carries it, as the panel sells. */
const PM_IX=3;
function pmIxWorth(rows){if(modeOn('outcast'))return [];const by=new Map(rows.map(r=>[r.n.id,r])),out=[];
  for(const c of Object.keys(S.pops))for(const x of ixIdsIn(c)){if(S.ixp[x]!==undefined||S.myIx[x]||!ixName(x))continue;
    const ids=ixMembers(x).filter(id=>{const r=by.get(id);return r&&!r.up&&!NET[id].fed&&peerOk(id,'ix',x).ok;});
    const g=ids.reduce((a,id)=>a+by.get(id).g,0);if(g<0.05)continue;
    const ts=PORT.map((P,t)=>t).filter(t=>portShown(t)&&portOk(c,t)),t=ts.find(t=>PORT[t].g>=g)??ts.at(-1);if(t===undefined)continue;
    const mo=ixPortMo(x,t),saved=fedTransitSaved(g);out.push({x,c,ids,g,t,mo,net:saved-mo});}
  return out.sort((a,b)=>b.net-a.net||b.g-a.g).slice(0,PM_IX);}
function pmIxHtml(rows){const l=pmIxWorth(rows);if(!l.length)return '';
  return `<section><h3>${tr('pm.ix_worth')}</h3><p class="meta">${tr('pm.ix_worth_note')}</p>`+l.map(q=>{const who=q.ids.slice().sort((a,b)=>(R.netEg[b]||{t:0}).t-(R.netEg[a]||{t:0}).t).slice(0,3).map(id=>esc(NET[id].name)).join(', ')+(q.ids.length>3?' …':'');
    return `<div class="row pmx"><div class="grow"><div class="nm">${esc(ixName(q.x))} <span class="meta">${esc(CITY[q.c].name)}</span></div><div class="meta">${trn('pm.ix_reaches',q.ids.length,{list:who,g:fmtG(q.g)})}</div><div class="${q.net>=0?'meta':'why'}">${(q.net+q.mo>=1?tr('pm.ix_money',{saved:fmt$(q.net+q.mo),port:PORT[q.t].n,price:portMo(q.mo)}):tr('pm.ix_port',{port:PORT[q.t].n,price:portMo(q.mo)}))}</div></div>${btn(tr('pm.ix_join',{port:PORT[q.t].n}),'pmJoin',{x:q.x,tier:q.t},q.net>=0?'pink sm':'sm',S.cash<q.mo)}${btn(tr('common.open'),'pmIxGo',{city:q.c},'ghost sm')}</div>`;}).join('')+`</section>`;}
// The bulk buttons on top (they used to be in Utilities), each exchange's counts and refusals at the end.
function pmBulkHtml(rows){const n=rows.reduce((v,r)=>v+r.requests.length,0),rs=utilityRouteServers().length;
  return `<section><div class="btns">${modeOn('outcast')?'':btn(tr('utilities.join_route_servers',{n:rs}),'utilityRouteServers',{},'pink sm',!rs)}${btn(tr('utilities.request_all',{n}),'utilityPeers',{},'sm',!n)}${btn(tr('pni_all.peer_all_networks'),'pniAllOpen',{net:null},'ghost sm')}</div>
    <p class="meta">${tr('utilities.peering_note')}${modeOn('outcast')?'':' '+tr('utilities.route_server_note')}</p>
    ${ppol()!=='open'?`<p class="why">${tr('link_panels.off_while_your_peering_policy_is',{pol:tr(PPOL_N[ppol()])})}</p>${btn(tr('common.peering_policy'),'leftTab',{t:'nets'},'ghost sm')}`:''}</section>`;}
function pmByIxHtml(rows){if(!rows.length)return '';
  return `<section><h3>${tr('utilities.ix_peering')}</h3>${rows.map(r=>`<details><summary>${esc(ixName(r.ix))} · ${tr('utilities.peer_counts',{ready:r.requests.length,existing:r.existing,blocked:r.blocked.length})}</summary>
      ${r.blocked.map(b=>`<p class="meta"><b>${esc(NET[b.id].name)}</b>: ${esc(b.why)}</p>`).join('')}</details>`).join('')}</section>`;}
function peeringModal(message){if(!S)return;const rows=pmRows(),f=PM_F.includes(UI.pmF)&&(UI.pmF!=='fed'||S.fed)?UI.pmF:'all',n=UI.pmN||PM_PAGE;
  const list=rows.filter(r=>pmIn(r,f)),cnt=k=>rows.filter(r=>pmIn(r,k)).length,ux=utilityPeers();
  const L={all:tr('pm.f_all'),up:tr('pm.f_up'),ready:tr('pm.f_ready'),no:tr('pm.f_no'),fed:tr('pm.f_fed')};
  openModal(`<div style="display:flex;align-items:center"><div class="grow"><div class="eyebrow">NOC</div><h2 style="font-size:26px">${tr('pm.title')}</h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
    ${message?`<p role="status" class="note">${esc(message)}</p>`:''}<p class="lead">${tr('pm.note')}</p>${pmBulkHtml(ux)}
    ${f==='fed'?'':pmIxHtml(rows)}
    <div class="seg pmf" role="tablist">${PM_F.filter(k=>k!=='fed'||S.fed).map(k=>segB(`${L[k]} ${cnt(k)}`,'pmFilter',{f:k},f===k)).join('')}</div>
    ${list.length?list.slice(0,n).map(pmRow).join(''):`<p class="empty">${tr('pm.none')}</p>`}
    ${list.length>n?`<div class="btns">${btn(trn('pm.n_more',Math.min(PM_PAGE,list.length-n)),'pmMore',{},'ghost sm')}</div>`:''}
    ${f==='fed'?'':pmByIxHtml(ux)}`,'pm');}
