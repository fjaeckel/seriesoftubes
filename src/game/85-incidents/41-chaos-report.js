/* ---------- the chaos monkey's report, and drills ----------
   Every hit is written down (mkNote): what it broke, whether anyone noticed, which city lost most and what would have
   helped. The report of a visit stays in S.monkey.last until the next one. Real chaos teams don't wait for a surprise
   either, they book a game day: a drill (S.monkey.dr {c: the city, q: the tricks still to come, n: how many it had,
   log}) has the monkey try everything it knows on one POP, a trick a day, each mended the next day. The outages are real;
   it pays nothing and counts in no statistic, so there is nothing to farm. A visit waits until a drill is over. */
const MK_FIX={path:N_('chaos_monkey.fix_path'),room:N_('chaos_monkey.fix_room'),router:N_('chaos_monkey.fix_router'),gen:N_('chaos_monkey.fix_power'),sites:N_('chaos_monkey.fix_sites'),transit:N_('chaos_monkey.fix_transit'),ix:N_('chaos_monkey.fix_ix'),region:N_('chaos_monkey.fix_region')};
const MK_TRICKS=['cut','crash','power','transit','ixloop','region'];
function mkNote(G,x){const L=G.log||(G.log=[]);L.push({d:S.day,k:x.k,a:x.a,...(x.b?{b:x.b}:{}),f:x.f?1:0,...(x.c&&x.p>=0.01?{c:x.c,p:Math.round(x.p*100)}:{}),h:x.h});if(L.length>MK_LOG)L.shift();}
// The saved part (50-sanitize.js): anything a report or a drill shows was checked here.
function mkLogOk(L,day){return (Array.isArray(L)?L:[]).filter(x=>x&&typeof x==='object'&&MK_TRICKS.includes(x.k)&&isCity(x.a)&&own(MK_FIX,x.h)).slice(-MK_LOG)
  .map(x=>({d:int(x.d,0,day,day),k:x.k,a:x.a,...(isCity(x.b)?{b:x.b}:{}),f:x.f?1:0,...(isCity(x.c)?{c:x.c,p:int(x.p,0,100,0)}:{}),h:x.h}));}
function mkSane(m,o,s){o.lv=int(m.lv,1,MK_LV.length-1,clamp(1+(s.stats.mkSurv|0),1,MK_LV.length-1));
  if(o.on)o.log=mkLogOk(m.log,s.day);
  const l=m.last;if(l&&typeof l==='object'){o.last={d:int(l.d,0,s.day,s.day),lv:int(l.lv,1,MK_LV.length-1,1),n:int(l.n,0,1e4,0),pay:int(l.pay,0,1e7,0),log:mkLogOk(l.log,s.day)};o.last.hurt=int(l.hurt,0,o.last.n,0);if(isCity(l.c))o.last.c=l.c;}
  const r=m.dr;if(!o.on&&r&&typeof r==='object'&&isCity(r.c)&&Array.isArray(r.q)){const q=[...new Set(r.q)].filter(k=>MK_KINDS.some(x=>x[0]===k));o.dr={c:r.c,q,n:int(r.n,q.length,MK_KINDS.length,q.length),log:mkLogOk(r.log,s.day)};o.c=r.c;}}
const mkDrillCost=()=>Math.round(Math.min(250000,Math.max(5000,(R.revMo||0)*0.05))/1000)*1000;
// Where drills exist at all: any game with days, except scenarios (their failures are set) and a Hyperscaler (it drains regions, hsDrill).
const mkDrillOn=()=>!!S&&!!S.monkey&&!S.lost&&!!rule('clock')&&!pzOn()&&!S.scn&&!hyper();
const mkDrillKinds=c=>MK_KINDS.map(x=>x[0]).filter(k=>mkAims(k,c).length);
// Why no drill can start in this city now, or nothing.
function mkDrillWhy(c){const M=S.monkey;return mkOn()?tr('chaos_monkey.drill_not_visit'):M.dr?tr('chaos_monkey.drill_busy',{city:CITY[M.dr.c].name}):!popUp(c)?tr('chaos_monkey.drill_down',{city:CITY[c].name}):'';}
// A day of the drill: one trick, on whatever is weakest in the city; the report the day after the last.
function* mkDrillRun(d){const M=S.monkey,G=M.dr,c=G.c;if(!mkDrillOn()||!S.pops[c])G.q=[];// nothing left to test: straight to the report
  else if(!popUp(c))return;// something else took the POP down: carry on when it is back
  while(G.q.length){const k=G.q.shift(),h=mkPick(k,20,c);if(h){yield* mkHitRun(h,0,G);return;}}
  const L=G.log,hurt=L.filter(x=>x.f).length;M.last={d,lv:mkRank(),n:L.length,hurt,pay:0,c,log:L};delete M.dr;if(!hurt&&L.length)qxDrill(c,d);// level 20 (99-quality-trials.js)
  toast(tr('chaos_monkey.drill_done',{city:CITY[c].name,ok:L.length-hurt,n:L.length}),hurt?'':'goal',[{l:tr('chaos_monkey.see_report'),act:'mkReport',args:{}}]);sfx(hurt?'alert':'coin');
  if(typeof mkEnd==='function')mkEnd(!hurt,true);}
// The report: the visit or drill under way, or the last one.
function mkReportModal(){const M=S&&S.monkey;if(!M)return;const live=mkOn(),G=live?{log:M.log||[],n:M.n,hurt:M.hurt,lv:mkRank()}:M.last;if(!G)return;
  const row=x=>`<div class="row"><div class="grow"><div class="nm">${x.f?'💥':'✅'} ${incTitle(x.k)}</div><div class="meta">${esc(CITY[x.a].name)}${x.b?' ⇄ '+esc(CITY[x.b].name):''} · ${dateStr(x.d)}</div>${x.f?`<div class="meta">${x.c?`<b>${tr('chaos_monkey.lost',{city:esc(CITY[x.c].name),p:x.p+'%'})}</b> `:''}${tr(MK_FIX[x.h])}</div>`:''}</div>${S.pops[x.a]?btn(tr('common.show_me'),'mkGo',{city:x.a},'ghost sm'):''}</div>`;
  // What hurt comes first, the latest on top.
  const L=G.log.slice().reverse(),bad=L.filter(x=>x.f),ok=L.filter(x=>!x.f);
  openModal(`<div style="display:flex;align-items:center"><h2 style="font-size:26px">🐒 ${G.c?tr('chaos_monkey.drill_report',{city:esc(CITY[G.c].name)}):tr('chaos_monkey.report')}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
    <p class="lead">${tr('chaos_monkey.report_lead',{ok:G.n-G.hurt,n:G.n})}</p>
    ${G.c?'':`<div class="kv"><span>${tr('chaos_monkey.rank')}</span><b>${tr(MK_LV[G.lv].n)}</b></div><div class="kv"><span>${live?tr('chaos_monkey.bonus_so_far'):tr('chaos_monkey.bonus')}</span><b>${fmt$(live?mkPay(M):G.pay)}</b></div>`}
    ${bad.length?`<h3 style="font-size:15px;margin:10px 0 4px">${tr('chaos_monkey.what_hurt')}</h3>${bad.map(row).join('')}`:''}
    ${ok.length?`<h3 style="font-size:15px;margin:10px 0 4px">${tr('chaos_monkey.what_held')}</h3>${ok.map(row).join('')}`:''}`);}
// The NOC card without a visit: the drill under way, or the last report for a month.
function mkQuietCard(){const M=S&&S.monkey;if(!M)return '';const box=(nm,meta,b='')=>`<div class="inc" style="background:#FFF1D6;border:1px solid #FFC56B"><div class="nm">🐒 ${nm}</div><div class="meta">${meta}</div>${b?`<div class="btns">${b}</div>`:''}</div>`;
  if(M.dr)return box(tr('chaos_monkey.drill_title'),tr('chaos_monkey.drill_status',{city:esc(CITY[M.dr.c].name),i:M.dr.n-M.dr.q.length,n:M.dr.n}));
  const l=M.last;return l&&S.day-l.d<30?box(l.c?tr('chaos_monkey.drill_report',{city:esc(CITY[l.c].name)}):tr('chaos_monkey.report'),tr('chaos_monkey.report_lead',{ok:l.n-l.hurt,n:l.n}),btn(tr('chaos_monkey.see_report'),'mkReport',{},'sm')):'';}
// The Infra tab's line, under the redundancy kit it puts to the test.
function mkDrillLine(c){if(!mkDrillOn()||!S.pops[c])return '';const why=mkDrillWhy(c);
  return `<section class="kitl"><div class="row"><div class="grow"><div class="nm">🐒 ${tr('chaos_monkey.drill_title')}</div><div class="meta">${why||tr('chaos_monkey.drill_line')}</div></div>${why?'':btn(tr('chaos_monkey.drill_plan'),'mkDrillAsk',{city:c},'sm')}</div></section>`;}
function mkDrillModal(c){if(!mkDrillOn()||!S.pops[c])return;const why=mkDrillWhy(c),ks=mkDrillKinds(c),cost=mkDrillCost();
  openModal(`<div style="display:flex;align-items:center"><h2 style="font-size:26px">🐒 ${tr('chaos_monkey.drill_in',{city:esc(CITY[c].name)})}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
    <p class="lead">${tr('chaos_monkey.drill_lead')}</p>
    ${ks.map(k=>`<div class="kv"><span>${incTitle(k)}</span><b>${tr('chaos_monkey.one_day')}</b></div>`).join('')}
    <p class="note">${why||tr('chaos_monkey.drill_note')}</p>
    <div class="btns">${btn(tr('chaos_monkey.drill_start',{cost:fmt$(cost)}),'mkDrill',{city:c,cost},'pink',!!why||!ks.length||S.cash<cost)}${btn(tr('common.cancel'),'closeModal',{},'ghost')}</div>`);}
