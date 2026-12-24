/* ---------- Transit Authority: what peering earns you, and who your policy declined (60-features/49-paid-peering.js) ----------
   Blocks on the overview, each only when there is something in it: the networks whose PNIs pay you a fee or that stopped
   using one (one row each, most money first, the first TA_PF), then the networks the policy declined in the last 30
   days, each with Let in. */
const TA_PF=12;
// One entry per network: n its PNIs that pay or stopped, mo what they pay a month in use, q how many it stopped using,
// c the city of its best-paying one (Go there).
function taPfNets(){const m=new Map();
  for(const p of S.pni){if(!NET[p.net]||!CITY[p.city]||!(p.fee||'q' in p))continue;let e=m.get(p.net);if(!e)m.set(p.net,e={net:p.net,n:0,mo:0,q:0,c:p.city,cm:-1});
    const v=p.fee&&pniOn(p)&&txPniUse(p)?p.fee:0;e.n++;e.mo+=v;if('q' in p)e.q++;if(v>e.cm){e.cm=v;e.c=p.city;}}
  return [...m.values()].sort((a,b)=>b.mo-a.mo||b.n-a.n||(a.net<b.net?-1:a.net>b.net?1:0));}
function taPeering(){let h='';const pf=taPfNets();
  if(pf.length)h+=`<div class="panel2 ta-pf"><h3>💶 ${tr('paid_peering.ta_income')} <span class="meta">${tr('common.price_mo',{price:fmt$(txPfMo())})}</span></h3>`
    +pf.slice(0,TA_PF).map(e=>{const n=NET[e.net];return `<div class="row ta-c"><div class="grow"><div class="nm">${esc(n.name)}</div><div class="meta">${trn('paid_peering.n_pnis',e.n)} · <b>${tr('common.price_mo',{price:fmt$(e.mo)})}</b>${e.q?` · ${trn('paid_peering.n_unused',e.q)}`:''}</div></div>${btn(tr('common.go_there'),'taGo',{city:e.c},'ghost sm')}</div>`;}).join('')
    +(pf.length>TA_PF?`<p class="meta">${trn('pm.n_more',pf.length-TA_PF)}</p>`:'')+'</div>';
  const D=txDeclined();
  if(D.length)h+=`<div class="panel2 ta-dl"><h3>🚫 ${tr('paid_peering.ta_declined')} <span class="meta">${D.length}</span></h3><p class="meta" style="margin-top:0">${tr('paid_peering.ta_declined_d')}</p>`
    +D.map(e=>{const n=NET[e.net];return `<div class="row ta-c"><div class="grow"><div class="nm">${esc(n.name)}</div><div class="meta">${e.k==='pni'?tr('paid_peering.dl_pni'):tr('paid_peering.dl_peer')} · ${dateStr(e.d)}</div></div>${txLetCan(n)?btn(tr('peering_disputes.let_in'),'txLetIn',{net:n.id},'ghost sm'):''}</div>`;}).join('')+'</div>';
  return h;}
