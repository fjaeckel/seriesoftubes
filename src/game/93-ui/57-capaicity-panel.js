// CapAIcity's card in the NOC tab, under the optical team's, and its sheet (a bottom sheet on phones).
// A daily growth rate as a month of it, compounded.
const caiMonth=r=>Math.pow(1+r,30)-1;
const CAI_I={l:'🔗',t:'🌐',ix:'🔀',p:'🤝',r:'🖥️'};
const caiCheapest=()=>Math.min(...Object.keys(CAI_M).map(caiPrice));
function caiCard(){if(!S||(!caiOn()&&!caiCanHire()))return '';const M=caiM();let line=tr('cai.pitch_short',{price:fmt$(caiCheapest())});
  if(M){const f=caiForecast(),x=f.rows[0];line=!f.g?tr('cai.no_data'):x?tr('cai.next',{what:x.lab,n:x.days}):tr('cai.all_good');}
  return `<div class="ops-card cai-card"><div class="nm">${M?M.i:'🤖'} ${tr('cai.title')}${M?` <span class="meta">${tr(M.n)}</span>`:''}</div><div class="meta">${esc(line)}</div>
    <div class="btns">${btn(M?tr('cai.open'):tr('cai.choose'),'caiOpen',{},M?'sm':'pink sm')}</div></div>`;}
// What a model can do, in one line and two ticks.
function caiCaps(M){return `<div class="meta">${tr('cai.caps',{days:M.days,rows:M.rows,fit:M.fit,hal:M.hal})}</div><div class="ops-good">${M.cust?tr('cai.cap_cust'):tr('cai.cap_no_cust')} · ${M.ship?tr('cai.cap_ship'):tr('cai.cap_no_ship')}</div>`;}
function caiModels(cur){return Object.entries(CAI_M).map(([m,M])=>{const p=caiPrice(m);
  return `<div class="ops-o${m===cur?' on':''}"><div class="ops-h"><span class="ops-i" aria-hidden="true">${M.i}</span><div class="grow"><div class="nm">${tr(M.n)}</div><div class="meta">${tr(M.d)}</div>${caiCaps(M)}
    <div class="meta">${tr('cai.price',{price:fmt$(M.mo),pop:fmt$(M.pop),now:fmt$(p)})}</div></div></div>
    ${m===cur?'':`<div class="btns">${btn(cur?tr('cai.switch'):tr('cai.hire',{price:fmt$(p)}),cur?'caiModel':'caiHire',{m},cur?'sm':'pink sm',!cur&&S.cash<p)}</div>`}</div>`;}).join('');}
const caiWhen=n=>n<=0?tr('cai.full_now'):tr('cai.full_in',{n,date:dateStr(S.day+n)});
function caiRow(x){const M=caiM(),f=M.ship?caiFix(x):null;
  const why=x.h?tr(CAI_WHY[x.why]):tr('cai.why_growth',{p:pct(Math.max(0,caiMonth(caiForecast().g.rate)))});
  return `<div class="row cai-r"><div class="grow"><div class="nm">${CAI_I[x.k]} ${esc(x.lab)}</div>
    <div class="meta"><b>${caiWhen(x.days)}</b> · ${tr('cai.now',{p:pct(Math.min(1,x.u))})} · ${tr('cai.conf',{p:x.conf})}</div><div class="meta">${esc(why)}</div></div>
    ${f?btn(tr('cai.ship',{w:f.w}),'caiShip',{k:x.k,id:x.id},'pink sm'):''}${btn(tr('common.inspect'),'caiGo',{k:x.k,id:x.id},'ghost sm')}</div>`;}
function caiModal(msg){if(!S)return;const M=caiM();
  let h=`<div style="display:flex;align-items:center"><div class="grow"><div class="eyebrow">NOC</div><h2 style="font-size:26px">${M?M.i:'🤖'} ${tr('cai.title')}</h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>`;
  if(msg)h+=`<p role="status" class="note">${esc(msg)}</p>`;
  if(!M){h+=`<p class="tagline">${tr('cai.pitch')}</p>`+(caiCanHire()?caiModels(null):`<p class="why">${tr('cai.locked',{lv:LEVELS[CAI_LV-1].n})}</p>`);openModal(h,'cai');return;}
  const f=caiForecast();
  h+=`<div class="ops-o on"><div class="ops-h"><span class="ops-i" aria-hidden="true">${M.i}</span><div class="grow"><div class="nm">${tr(M.n)} <span class="meta">${esc(M.id)}</span></div><div class="meta">${tr('cai.salary',{price:fmt$(caiMo()),d:dateStr(S.cai.hired)})}</div></div>
    ${btn(UI.confirm==='caiFire'?tr('cai.really_fire'):tr('cai.fire'),'caiFire',{},'ghost sm')}</div></div>`;
  h+=`<section><h3>${tr('cai.forecast')}</h3>`;
  if(!f.g)h+=`<p class="empty">${tr('cai.no_data')}</p>`;
  else{h+=`<p class="meta">${tr('cai.forecast_note',{p:pct(caiMonth(f.g.rate)),n:f.g.n})}</p>`;h+=f.rows.length?f.rows.map(caiRow).join(''):`<p class="empty">${tr('cai.all_good')}</p>`;}
  h+=`</section>`;
  if(M.cust){const cs=caiCust(),sv=caiServices();
    const top=cs.slice(0,3),pits=cs.filter(x=>x.m<0||cs.length>6).slice(-3).reverse().filter(x=>!top.includes(x));
    const cRow=x=>`<div class="row"><div class="grow"><div class="nm">${esc(x.b.name)} <span class="meta">${esc(BIZ_T[x.b.type].l)} · ${esc(CITY[x.b.city].name)}</span></div><div class="meta">${tr('cai.cust_line',{rev:fmt$(x.rev),m:(x.m>=0?'+':'')+fmt$(x.m),mood:Math.round(x.b.mood)})}</div></div>${btn(tr('common.open'),'custGo',{id:x.b.id},'ghost sm')}</div>`;
    h+=`<section><h3>${tr('cai.customers')}</h3><p class="meta">${tr('cai.cust_note',{cpg:fmt$(caiCpg())})}</p>`;
    if(!cs.length)h+=`<p class="empty">${tr('cai.no_cust')}</p>`;
    else{h+=`<div class="eyebrow">${tr('cai.best')}</div>${top.map(cRow).join('')}`;if(pits.length)h+=`<div class="eyebrow">${tr('cai.pits')}</div>${pits.map(cRow).join('')}`;}
    h+=`</section><section><h3>${tr('cai.services')}</h3>`+(sv.length?sv.map(o=>`<div class="row"><div class="grow"><div class="nm">${esc(o.l)}</div><div class="meta">${o.k==='bb'?trn('cai.svc_pops',o.n):trn('cai.svc_n',o.n)} · ${fmtG(o.g)}</div></div><div class="${o.m<0?'why':'meta'}" style="text-align:right;max-width:48%">${tr('cai.svc_line',{rev:fmt$(o.rev),m:(o.m>=0?'+':'')+fmt$(o.m),p:o.rev>0?pct(o.m/o.rev):'—'})}</div></div>`).join(''):`<p class="empty">${tr('cai.no_cust')}</p>`)+`</section>`;}
  else h+=`<p class="note">${tr('cai.upsell')}</p>`;
  h+=`<section><h3>${tr('cai.models')}</h3>${caiModels(S.cai.m)}</section>`;
  h+=`<p class="note">${tr('cai.disclaimer')}</p>`;
  openModal(h,'cai');}
