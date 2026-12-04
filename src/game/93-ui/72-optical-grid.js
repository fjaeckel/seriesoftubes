/* ---------- the optical grid on screen (Real optics, 60-features/39-optical-grid.js) ----------
   A city's ROADM (degrees, express waves through it, an optical site where there is no POP), an express wave's panel,
   the planner that offers three paths, and Lambda Bazaar's waves through a POP. */
const lpTag=t=>({short:tr('optical_grid.tag_short'),regen:tr('optical_grid.tag_regen'),div:tr('optical_grid.tag_div')})[t]||'';
const lpRow=k=>`<div class="row"><div class="grow"><div class="nm">${esc(lpPathName(k))}${lpDown(k)?` <span class="tag restrictive">${tr('common.cut')}</span>`:''}${k.x.sold?` <span class="tag paid">${tr('optical_grid.sold')}</span>`:''}</div><div class="meta">${esc(OPT[k.x.o].n)} · ${fmtCap(lpRate(k))} · ${Math.round(k.km).toLocaleString()} km</div></div>${btn(tr('common.open'),'selLp',{id:k.x.id},'ghost sm')}</div>`;
function lpCitySec(c){if(!lpGridOn())return '';const p=S.pops[c],site=osOn(c);
  if(!p&&!site){if(!cityOn(c)||cnCity(c))return '';const cost=osCost(c);
    return `<section><h3>${tr('optical_grid.site_title')}</h3><p class="lead">${tr('optical_grid.site_lead')}</p><div class="btns">${btn(tr('optical_grid.build_site',{cost:fmt$(cost),mo:fmt$(osMo(c))}),'osBuild',{city:c},'',S.cash<cost)}</div></section>`;}
  const ws=lpOn()?lpIx().all.filter(k=>k.cs.includes(c)):[],deg=rdmDeg(c);
  let h=`<section><h3>${site&&!p?tr('optical_grid.site_title'):tr('optical_grid.roadm_title')}</h3>${site&&!p?`<p class="lead">${tr('optical_grid.site_here')}</p>`:`<p class="lead">${tr('optical_grid.roadm_lead')}</p>`}`;
  if(rdmFail(c))h+=`<p class="why">${tr('optical_grid.card_dead',{n:S.roadm[c].f-S.day})}</p>`;
  h+=`<div class="kv"><span>${tr('optical_grid.degrees')}</span><b>${rdmUsed(c)} / ${deg}</b></div><div class="btns">${deg<RDM_DEG_MAX?btn(tr('optical_grid.add_card',{cost:fmt$(RDM_CARD)}),'rdmCard',{city:c},'ghost sm',S.cash<RDM_CARD):''}${p?btn(tr('optical_grid.new_wave'),'lpPlan',{a:c},'sm'):''}${site&&!p?btn(tr('city_panel.link_to_a_city'),'findLink',{city:c},'sm'):''}</div>`;
  h+=ws.length?ws.slice(0,12).map(lpRow).join(''):`<p class="empty">${tr('optical_grid.none_yet')}</p>`;
  if(site&&!p)h+=`<div class="btns">${btn(UI.confirm==='os'+c?tr('optical_grid.close_site_sure'):tr('optical_grid.close_site'),'osRm',{city:c},'ghost sm')}</div>`;
  return h+`</section>`;}
// An express wave's panel: what it runs at, its path span by span (each span opens its fiber), and why it is down.
function lpPanel(id){const k=lpOn()&&lpIx().by.get(id);if(!k){UI.sel=null;return '';}const x=k.x,g=lpRate(k),ld=R.load[k.id]||0,dn=lpDown(k),rg=new Set(x.regen);
  let h=`<div class="ph lph"><div><div class="eyebrow">${tr('optical_grid.express_wave')} · ${Math.round(k.km).toLocaleString()} km</div><h2>${CITY[x.a].name} ⇄ ${CITY[x.b].name}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll">`;
  if(dn){const f=k.fs.find(f=>f.cut>S.day||f.ready>S.day||f.eqDown>S.day||borderShut(f)),c=k.cs.slice(1,-1).find(c=>rdmFail(c)||!rdmNode(c));
    h+=`<section><h3 style="color:var(--bad)">${tr('common.cut_2e50')}</h3><p class="lead">${f?tr('optical_grid.down_span',{a:CITY[f.a].name,b:CITY[f.b].name}):c?tr('optical_grid.down_roadm',{city:CITY[c].name}):''}</p></section>`;}
  h+=`<section><h3>${tr('common.capacity')}</h3><div class="kv"><span>${tr('optical_grid.optic')}</span><b>${esc(OPT[x.o].n)}</b></div><div class="kv"><span>${tr('optical_grid.runs_at')}</span><b>${fmtCap(g)}</b></div>`;
  if(x.sold){const b=S.biz.find(b=>b.id===x.sold);h+=`<p class="lead">${tr('optical_grid.sold_to',{name:esc(b?b.name:'')})}</p>`;}
  else h+=`<div class="kv"><span>${tr('common.load')}</span><b>${fmtG(ld)} / ${fmtCap(g)}</b></div><div class="bar ${barCls(g?ld/g:0)}"><i style="width:${g?Math.min(100,ld/g*100):0}%"></i></div>${routeTotal(k)}<div class="kv"><span>${tr('optical_grid.ports_per_end')}</span><b>${lpPorts(k,x.a)} · ${lpPorts(k,x.b)}</b></div>`;
  h+=`<div class="kv"><span>${tr('common.latency')}</span><b>${tr('common.ms_ms_one_way',{ms:lpLat(k).toFixed(1)})}</b></div><div class="kv"><span>${tr('optical_grid.ghz_each_span')}</span><b>${OPT[x.o].ghz} GHz</b></div></section>`;
  h+=`<section><h3>${tr('optical_grid.path')}</h3><p class="lead">${k.cs.map(c=>esc(CITY[c].name)+(rg.has(c)?' 🔁':'')).join(' → ')}</p>${x.regen.length?`<p class="note">${trn('optical_grid.n_regens',x.regen.length)}</p>`:''}`;
  k.fs.forEach((f,i)=>{h+=`<div class="row"><div class="grow"><div class="nm">${CITY[k.cs[i]].name} → ${CITY[k.cs[i+1]].name}</div><div class="meta">${f.km.toLocaleString()} km · ${esc(DF_SYS[lpRide(f,OPT[x.o].ghz)||f.sys].n)} · ${tr('optical_grid.ghz_free',{n:Math.max(0,ghzFree(f)).toLocaleString()})}</div>${f.cable?cabViaNote(f.cable,f.a,f.b):''}</div>${btn(tr('common.open'),'selLink',{id:f.id},'ghost sm')}</div>`;});
  h+=`</section><section><div class="btns">${btn(UI.confirm==='lp'+x.id?tr('optical_grid.take_down_sure'):tr('optical_grid.take_down'),'lpRm',{id:x.id},'ghost sm')}</div></section>`;
  return h+`</div>`;}
// The planner: two ends and an optic, then up to three paths; a via POP's chip leaves it out of every path.
function lpModal(){const P=UI.lp;if(!P||!S||!S.pops[P.a])return;const a=P.a,ends=Object.keys(S.pops).filter(c=>c!==a).sort((x,y)=>CITY[x].name.localeCompare(CITY[y].name)),os=lpOpts();
  const opt=(v,l,cur)=>`<option value="${v}"${v===cur?' selected':''}>${esc(l)}</option>`;
  let h=`<div style="display:flex;align-items:center"><div><div class="eyebrow">${tr('optical_grid.express_wave')}</div><h2 style="font-size:24px">${tr('optical_grid.from_city',{city:CITY[a].name})}</h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
  <p class="lead" style="margin-top:6px">${tr('optical_grid.plan_lead')}</p><div class="trsel"><label>${tr('optical_grid.to')}<select data-chg="lpTo">${opt('','—',P.b||'')}${ends.map(c=>opt(c,CITY[c].name,P.b)).join('')}</select></label><label>${tr('optical_grid.optic')}<select data-chg="lpOpt">${os.map(o=>opt(o,`${OPT[o].n} · ${OPT[o].ghz} GHz`,P.o)).join('')}</select></label></div>`;
  if(P.av.length)h+=`<p class="note">${tr('optical_grid.avoiding')} ${P.av.map(c=>btn(`${esc(CITY[c].name)} ✕`,'lpAvoid',{c},'ghost sm')).join(' ')}</p>`;
  if(P.b&&P.o){const Q=lpOffer(a,P.b,P.o,P.av);
    if(!Q.length)h+=`<p class="empty">${tr('optical_grid.no_path')}</p>`;
    Q.forEach((q,i)=>{h+=`<div class="panel2" style="margin-top:8px"><div class="nm"><b>${q.tags.map(lpTag).join(' · ')}</b></div><p class="meta">${q.cs.map((c,j)=>j&&j<q.cs.length-1?btn(esc(CITY[c].name)+(q.regen.includes(c)?' 🔁':''),'lpAvoid',{c},'ghost sm',false,tr('optical_grid.avoid_hint')):esc(CITY[c].name)).join(' → ')}</p>
      <div class="meta">${Math.round(q.km).toLocaleString()} km · ${fmtCap(q.g)} · ${trn('optical_grid.n_regens',q.regen.length)} · ${q.lat.toFixed(1)} ms${q.shared?' · '+trn('optical_grid.n_shared',q.shared):''}</div>
      ${q.why?`<p class="why">${esc(q.why)}</p>`:''}<div class="btns">${btn(tr('optical_grid.light_it',{cost:fmt$(q.cost)}),'lpBuild',{i},'pink sm',!!q.why||S.cash<q.cost)}</div></div>`;});}
  openModal(h);}
/* Lambda Bazaar: managed waves through a POP, between ROADMs with no direct fiber. Each wave is one optic on the path,
   priced on the path's own latency (cmRoute()), taking spectrum on every span and no router ports anywhere. */
function lpBazPairs(n=6){if(!lpGridOn()||hyper())return [];const w=Math.min(...lpOpts().filter(o=>OPT[o].sys==='roadm').map(o=>OPT[o].ghz));if(!isFinite(w))return [];
  const adj=lpGraph(w),ns=[...adj.keys()].sort(),dir=new Set(S.links.filter(l=>l.kind==='df').map(edgeKey)),out=[];
  for(let i=0;i<ns.length&&out.length<40;i++)for(let j=i+1;j<ns.length&&out.length<40;j++){const a=ns[i],b=ns[j];if(dir.has(a+'|'+b))continue;const P=lpPath(adj,a,b,f=>f.km);if(P&&P.fs.length>1)out.push({a,b,P});}
  return out.map(x=>({...x,r:cmRoute(x.a,x.b,[{kind:'lp',fs:x.P.fs,km:x.P.fs.reduce((s,f)=>s+f.km,0),sub:x.P.fs.some(f=>f.sub)}])})).map(x=>({...x,D:cmDem(x.r,'w400',S.day)})).sort((x,y)=>y.D-x.D||(x.r.k<y.r.k?-1:1)).slice(0,n);}
// The best way to sell a wave of g between a and b: the cheapest transponder that runs at least g on one of the paths.
const lpSellQs=(a,b)=>lpOpts().filter(o=>OPT[o].sys==='roadm').flatMap(o=>lpOffer(a,b,o,[],true)).filter(q=>!q.why);
function lpSellQ(a,b,g,qs=lpSellQs(a,b)){let best=null;for(const q of qs)if(q.g>=g&&(!best||q.cost<best.cost||q.cost===best.cost&&q.km<best.km))best=q;return best;}
const lpSoldOn=k=>S.biz.filter(b=>b.type==='mwave'&&b.lp&&[b.city,b.city2].sort().join('|')===k).length;
function lpSellPrice(r,p){return Math.round(cmList(r,p)*cmIdx(r,p,lpSoldOn(r.k),0,S.day)*cmCut()*mkt());}
/* The rows and their quotes (about 40 shortest paths and 18 path searches) are kept while nothing routed changed: the same
   game, express-wave index and routing count (every action routes, 28-route-worker.js) and the same day. */
let LPBZ=null;
function lpBazRows(){const X=lpIx();if(LPBZ&&LPBZ.s===S&&LPBZ.x===X&&LPBZ.v===LPV&&LPBZ.g===RW.gen&&LPBZ.d===S.day)return LPBZ.rows;
  const rows=lpBazPairs().map(x=>{const qs=lpSellQs(x.a,x.b);return {...x,q:['w400','w800','w1600'].map(p=>[p,lpSellQ(x.a,x.b,CM_G[p],qs)])};});
  LPBZ={s:S,x:X,v:LPV,g:RW.gen,d:S.day,rows};return rows;}
function lpBazHtml(){const ps=lpBazRows();if(!ps.length)return '';
  return `<div class="panel2" style="margin-top:12px"><h3>${tr('optical_grid.baz_title')}</h3><p class="note" style="margin-top:0">${tr('optical_grid.baz_lead')}</p>${ps.map(x=>{const r=x.r;
    return `<div class="row"><div class="grow"><div class="nm">${cmRouteName(r)}</div><div class="meta">${esc(x.P.cs.map(c=>CITY[c].name).join(' → '))} · ${r.lat.toFixed(1)} ms</div></div><div class="btns">${x.q.map(([p,q])=>{return q?btn(tr('optical_grid.sell_g',{g:fmtCap(CM_G[p]),price:fmt$(lpSellPrice(r,p))}),'lpSell',{a:x.a,b:x.b,g:CM_G[p]},'ghost sm',S.cash<q.cost):'';}).join('')}</div></div>`;}).join('')}</div>`;}
