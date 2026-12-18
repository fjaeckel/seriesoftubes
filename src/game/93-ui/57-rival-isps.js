/* ---------- Rival ISPs in the interface (60-features/38-rival-isps.js) ----------
   The scoreboard (a window, a bottom sheet on phones): you against the three rivals, each with its blurb, share, footprint,
   money and taunt, and the stunt on with its buttons. Two windows open by themselves (rvAsk, from renderAll and the frame
   after a day): a depeering threat and a bust rival's takeover offer, once each (UI.rvSeen, never saved). In the Deals
   tab: the stunt or takeover at the top, a line that opens the scoreboard. On the map: the rivals' icons on their cities. */
// Each rival's personality in a line, and a colour for its share bar.
const RV_BLURB={br:N_('rivals_ui.blurb_br'),bs:N_('rivals_ui.blurb_bs'),cs:N_('rivals_ui.blurb_cs'),gr:N_('rivals_ui.blurb_gr'),hb:N_('rivals_ui.blurb_hb'),nn:N_('rivals_ui.blurb_nn'),ob:N_('rivals_ui.blurb_ob'),tk:N_('rivals_ui.blurb_tk')};
const RV_COL={br:'#FF7A1A',bs:'#3FB37F',cs:'#F2C21B',gr:'#7BC043',hb:'#A07850',nn:'#E8283C',ob:'#5B6CFF',tk:'#7A5CC4'};
// What a depeering threat sounds like from the rival making it, and what comes in the box with a bust one.
const RV_VOICE={bs:N_('rivals_ui.dp_voice_bs'),cs:N_('rivals_ui.dp_voice_cs'),nn:N_('rivals_ui.dp_voice_nn'),tk:N_('rivals_ui.dp_voice_tk')},RV_VOICE_ANY=N_('rivals_ui.dp_voice_any');
const RV_BOX={br:N_('rivals_ui.to_box_br'),bs:N_('rivals_ui.to_box_bs'),hb:N_('rivals_ui.to_box_hb'),ob:N_('rivals_ui.to_box_ob')};
const rvMood=m=>m<30?'😰':m<50?'😬':m<75?'😏':'😎';
const rvHd=(eye,title)=>`<div class="mhead rv-hd"><div class="grow"><div class="eyebrow">${eye}</div><h2>${title}</h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>`;
// What needs an answer: a depeering threat, a takeover offer (the Deals tab's count).
const rvNeeds=()=>{if(!rvOn())return 0;const P=rvStunt();return (P&&P.k==='dp'&&P.ph==='ask'?1:0)+(rvBust()?1:0)+(rvCf()?1:0)+(rvFs()?1:0)+(rvOb()?1:0);};
// The stunt on, or a takeover offer, as cards with their buttons (the scoreboard and the top of the Deals tab).
function rvAlerts(){if(!rvOn())return '';const P=rvStunt(),B=rvBust();let h='';
  if(P&&P.until>S.day){const v={rival:esc(rvName(P.w)),reg:REG[P.reg]||'',date:dateStr(P.until)};
    if(P.k==='war')h+=`<div class="inc rv-al"><div class="nm">📉 ${tr('rivals_ui.st_war',{...v,p:pct(P.f)})}</div><div class="meta">${P.m?tr('rivals_ui.st_war_m',{cost:fmt$(rvWarCost())}):tr('rivals_ui.st_war_ign',{p:RV_POACH_WAR})}</div>
      <div class="btns">${P.m?btn(tr('rivals_ui.stop_matching'),'rvWar',{on:0},'ghost sm'):btn(tr('rivals.match_war'),'rvWar',{on:1},'pink sm')}</div></div>`;
    else if(P.k==='dp'&&P.ph==='ask')h+=`<div class="inc rv-al"><div class="nm">🔌 ${tr('rivals_ui.st_dp',{...v,fee:fmt$(P.fee)})}</div><div class="btns">${btn(tr('rivals_ui.decide'),'rvAskOpen',{k:'dp'},'pink sm')}</div></div>`;
    else if(P.k==='dp')h+=`<div class="inc rv-al"><div class="nm">🔌 ${tr('rivals_ui.st_dp_off',v)}</div></div>`;
    else if(P.k==='dn')h+=`<div class="inc rv-al good"><div class="nm">${rvIcon(P.w)} ${tr('rivals_ui.st_dn',v)}</div></div>`;}
  // Round two (38-rival-moves.js): a carrier courted mid-term, a fire sale, the supply squeeze, a booked cable ship.
  const C=rvCf(),F=rvFs(),H=rvHw(),Sh=S.rv.sh&&S.rv.sh.until>S.day?S.rv.sh:null;
  if(C){const now=bizMo(C.b),v={rival:esc(rvName(C.w)),name:esc(C.b.name),price:fmt$(now*C.f),fee:fmt$(now*2),date:dateStr(C.until)};
    h+=`<div class="inc rv-al"><div class="nm">${rvIcon(C.w)} ${tr('rivals_ui.st_cf',v)}</div><div class="meta">${tr('rivals.cf_choice',v)}</div><div class="btns">${btn(tr('rivals.cf_match',v),'rvCf',{a:'match'},'pink sm')}${rvCfUp(C)}${btn(tr('rivals.cf_go',v),'rvCf',{a:'go'},'ghost sm')}</div></div>`;}
  if(F){const v={rival:esc(rvName(F.w)),a:CITY[F.a].name,b:CITY[F.b].name,price:fmt$(F.price),date:dateStr(F.until)};
    h+=`<div class="inc rv-al good"><div class="nm">🏷️ ${tr('rivals.fs_line',v)}</div><div class="meta">${tr('rivals_ui.fs_what',{km:F.km.toLocaleString(),cost:fmt$(dfBuildCost(F.km))})}</div><div class="btns">${btn(tr('rivals.fs_buy',v),'rvFsBuy',{},'green sm',S.cash<F.price)}</div></div>`;}
  if(H){const v={rival:esc(rvName(H.w)),what:tr(RV_WHAT[H.k]),p:pct(H.mul-1),date:dateStr(H.until)};
    h+=H.ph==='s'?`<div class="inc rv-al good"><div class="nm">📦 ${tr('rivals_ui.st_surplus',v)}</div></div>`
      :`<div class="inc rv-al"><div class="nm">📦 ${tr('rivals_ui.st_hw',v)}</div><div class="meta">${hwLock()?tr('supply_chain.your_price_lock_covers_you_until',{date:dateStr(hwLock().until)}):H.res?tr('rivals_ui.hw_covered'):tr('rivals_ui.hw_what')}</div>${hwLock()||H.res?'':`<div class="btns">${btn(tr('rivals.hw_reserve',{cost:fmt$(rvHwCost())}),'rvHwRes',{},'sm',S.cash<rvHwCost())}</div>`}</div>`;}
  if(Sh&&SHIP[Sh.id])h+=`<div class="inc rv-al"><div class="nm">🚢 ${tr('rivals_ui.st_ship',{rival:esc(rvName(Sh.w)),ship:SHIP[Sh.id].n,date:dateStr(Sh.until)})}</div></div>`;
  h+=rvSellCard();
  if(B)h+=`<div class="inc rv-al good"><div class="nm">💸 ${trn('rivals_ui.st_bust',B.n,{rival:esc(rvName(B.w)),price:fmt$(B.price),date:dateStr(B.until)})}</div><div class="btns">${btn(tr('rivals_ui.see_deal'),'rvAskOpen',{k:'bust'},'pink sm')}</div></div>`;
  return h;}
// The tug of war: one bar split between you and the rivals still in business.
function rvStack(L){return `<div class="rv-stack" aria-hidden="true">${L.map(x=>`<i style="flex:${Math.max(0.01,x.p).toFixed(3)};background:${x.w<0?'var(--me)':RV_COL[S.rv.r[x.w].k]}"></i>`).join('')}</div>`;}
// A rival's money: its cash and how long it lasts at today's burn (only those that can go bust).
function rvRunway(w){const x=S.rv.r[w],D=rvD(w);if(!D.bust||x.out)return '';const burn=rvBurnMo(w);
  if(burn<=0)return tr('rivals_ui.cash_ok',{cash:fmt$(x.cash)});const m=Math.floor(x.cash/burn);
  return m<1?tr('rivals_ui.cash_gone',{cash:fmt$(x.cash)}):trn('rivals_ui.cash_runway',m,{cash:fmt$(x.cash)});}
// Its glass (links lit and being built, how many copy your routes) and its form: cocky or desperate.
const RV_FORM={1:N_('rivals_ui.form_cocky'),'-1':N_('rivals_ui.form_desperate')};
function rvNetLine(w){const x=S.rv.r[w],live=x.l.filter(L=>L.d<=S.day).length,bld=x.l.length-live,cp=x.l.filter(L=>L.c).length,f=rvForm(x);
  return `🔗 ${trn('rivals_ui.n_links',live)}${bld?' · '+trn('rivals_ui.n_building',bld):''}${cp?' · '+trn('rivals_ui.n_copies',cp):''}${f?` · <b>${tr(RV_FORM[f])}</b>`:''}`;}
function rvCard(w,sh){const x=S.rv.r[w],D=rvD(w),mine=rvMine(w).length;
  if(x.out)return `<div class="row rv-r out"><div class="grow"><div class="nm">${D.i} ${esc(D.n)} <span class="meta">💀</span></div><div class="meta">${x.mg?tr('rivals.merged_gone'):tr('rivals_ui.bust_gone')}</div>${x.lt||x.bt?`<div class="meta">${tr('rivals_ui.tally',{lt:x.lt,bt:x.bt})}</div>`:''}</div></div>`;
  const p=sh?sh.p:0,rw=rvRunway(w);
  return `<div class="row rv-r${UI.rvFocus===w?' rv-focus':''}"><div class="grow"><div class="nm"><i class="rv-sw" style="background:${RV_COL[x.k]}" aria-hidden="true"></i>${D.i} ${esc(D.n)} <span class="rv-mood" title="${x.mood|0}">${rvMood(x.mood)}</span> <span class="meta">${pct(p)}</span></div>
    <div class="meta rv-blurb">${tr(RV_BLURB[x.k])}</div>
    <div class="bar"><i style="width:${(p*100).toFixed(1)}%;background:${RV_COL[x.k]}"></i></div>
    <div class="meta">${trn('rivals_ui.n_customers',x.n)} · ${trn('rivals_ui.n_cities',x.cities.length)} · ${mine?trn('rivals_ui.overlap',mine):tr('rivals_ui.no_overlap')}</div>
    <div class="meta">${rvNetLine(w)}</div>${rw?`<div class="meta">${rw}</div>`:''}<div class="meta">${tr('rivals_ui.tally',{lt:x.lt,bt:x.bt})}</div>
    <div class="rv-taunt">${rvTaunt(w)}</div></div></div>`;}
function rvBoardHtml(){const L=rvShare(),me=L.find(x=>x.w<0),cont=S.offers.filter(o=>rvOf(o)).length,al=rvAlerts();
  return rvHd(tr('title.rivals_mode'),`⚔️ ${tr('rivals_ui.board')}`)+`<p class="lead">${tr('rivals_ui.lead')}</p>${rvStack(L)}${pref('rvNet')?`<p class="meta rv-legend">🗺️ ${tr('rivals_ui.map_legend')}</p>`:''}
    <div class="row rv-r me"><div class="grow"><div class="nm">🏠 ${esc(S.name)} <span class="meta">${tr('rivals_ui.you')} · ${pct(me.p)}</span></div><div class="bar me"><i style="width:${(me.p*100).toFixed(1)}%"></i></div>
    <div class="meta">${trn('rivals_ui.n_customers',me.n)} · ${trn('rivals_ui.n_cities',Object.keys(S.pops).length)}${cont?' · '+trn('rivals_ui.contested',cont):''}</div></div>${cont?btn(tr('common.deals'),'rvDeals',{},'ghost sm'):''}</div>
    ${al||`<p class="meta rv-calm">${tr('rivals_ui.calm')}</p>`}${[0,1,2].map(w=>rvCard(w,L.find(x=>x.w===w))).join('')}`;}
// A depeering threat: what it wants, in its own voice, and the three answers with what each costs and risks.
function rvDpHtml(){const P=rvStunt();if(!P||P.k!=='dp'||P.ph!=='ask')return '';const C=rvDpCost(),D=rvD(P.w),near=rvNear(P.w),mo=near.reduce((a,b)=>a+bizMo(b),0);
  const v={rival:esc(D.n),fee:fmt$(C.fee),cost:fmt$(C.route),date:dateStr(P.until)},opt=(t,c,what,b)=>`<div class="row rv-opt"><div class="grow"><div class="nm">${t} <span class="meta">${c}</span></div><div class="meta">${what}</div></div>${b}</div>`;
  return rvHd(tr('rivals_ui.dp_eyebrow'),`${D.i} ${tr('rivals_ui.dp_title',v)}`)+`<blockquote class="rv-voice">${tr(RV_VOICE[S.rv.r[P.w].k]||RV_VOICE_ANY,v)}</blockquote>
    ${near.length?`<p class="meta">${trn('rivals_ui.dp_stake',near.length,{mo:fmt$(mo)})}</p>`:''}
    ${opt('💸 '+tr('rivals_ui.dp_opt_pay'),fmt$(C.fee),tr('rivals_ui.dp_pay_what',v),btn(tr('rivals.dp_pay',v),'rvDepeer',{a:'pay'},'sm',S.cash<C.fee))}
    ${opt('🛣️ '+tr('rivals_ui.dp_opt_route'),fmt$(C.route),tr('rivals_ui.dp_route_what'),btn(tr('rivals.dp_route',v),'rvDepeer',{a:'route'},'sm',S.cash<C.route))}
    ${opt('🃏 '+tr('rivals.dp_bluff'),tr('rivals_ui.free'),tr('rivals_ui.dp_bluff_what'),btn(tr('rivals.dp_bluff'),'rvDepeer',{a:'bluff'},'pink sm'))}
    <p class="note">${tr('rivals_ui.dp_later',v)}</p><div class="btns cta">${btn(tr('rivals_ui.later'),'closeModal',{},'ghost')}</div>`;}
// The takeover: the headline, the price against the bills it buys, who comes along, Buy or Pass.
function rvBustHtml(){const B=rvBust();if(!B)return '';const x=S.rv.r[B.w],D=RV_ROSTER[x.k],L=rvBustList(B,B.n),mo=L.reduce((a,b)=>a+bizMo(b),0),short=S.cash<B.price,N=6;
  const kv=(k,v)=>`<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return rvHd(tr('rivals_ui.to_eyebrow'),`${D.i} ${esc(D.n)}`)+`<p class="rv-big">${rvHead(D.bust,'bust|'+x.k,{n:B.n})}</p>
    ${RV_BOX[x.k]?`<p class="meta">${tr(RV_BOX[x.k])}</p>`:''}
    <div class="panel2 rv-deal">${kv(tr('rivals_ui.to_price'),fmt$(B.price))}${kv(tr('common.customers'),L.length)}${kv(tr('rivals_ui.to_bills'),tr('common.price_mo',{price:fmt$(mo)}))}
    ${mo>0?kv(tr('rivals_ui.to_payback'),trn('rivals_ui.n_months',Math.round(B.price/mo))):''}${kv(tr('common.cash'),`<span${short?' class="bad"':''}>${fmt$(S.cash)}</span>`)}</div>
    <h3 class="sub4">${tr('rivals_ui.to_who')}</h3>${L.slice(0,N).map(b=>`<div class="kv rv-who"><span>${esc(b.name)} <span class="meta">${esc(BIZ_T[b.type].l)} · ${esc(CITY[b.city].name)}</span></span><b>${tr('common.price_mo',{price:fmt$(bizMo(b))})}</b></div>`).join('')}
    ${L.length>N?`<p class="meta">${trn('rivals_ui.to_more',L.length-N)}</p>`:''}
    <p class="note">${tr('rivals_ui.to_note',{rival:esc(D.n)})} ${tr('rivals_ui.to_until',{date:dateStr(B.until)})}</p>
    ${short?`<p class="why">${tr('rivals.takeover_no_cash',{price:fmt$(B.price),rival:esc(D.n)})}</p>`:''}
    <div class="btns cta">${btn(tr('rivals.buy',{price:fmt$(B.price)}),'rvBuy',{},'green big',short)}${btn(tr('rivals.pass'),'rvPass',{},'ghost')}${btn(tr('rivals_ui.later'),'closeModal',{},'ghost')}</div>`;}
function rvOpenBoard(w){if(!rvOn())return;UI.rvFocus=Number.isInteger(w)&&S.rv.r[w]?w:null;openModal(rvBoardHtml(),'rivals');
  const f=UI.rvFocus!=null&&$('modalCard').querySelector('.rv-focus');if(f&&f.scrollIntoView)f.scrollIntoView({block:'nearest'});}
function rvOpenAsk(k){const h=k==='dp'?rvDpHtml():k==='bust'?rvBustHtml():'';if(!h)return false;UI.rvSeen=UI.rvSeen||{};UI.rvSeen[rvAskKey(k)]=1;openModal(h,k==='dp'?'rvdp':'rvbust');return true;}
const rvAskKey=k=>{if(k==='dp'){const P=rvStunt();return 'dp|'+(P?P.from:'');}const B=rvBust();return 'b|'+(B?B.w+'|'+B.d:'');};
/* Called with every full render and the frame after a day: a window answered (or overtaken) closes, the scoreboard
   follows the state, and a new depeering threat or takeover opens its window once, when nothing else is open. */
function rvAsk(){if(!S||!S.rv)return;const M=$('modal'),c=M.className,open=!M.hidden;
  if(open&&(c==='rvdp'&&!rvDpHtml()||c==='rvbust'&&!rvBust())){closeModal();return;}
  if(open&&c==='rivals'){if(rvOn())$('modalCard').innerHTML=rvBoardHtml();return;}
  if(open||!rvOn()||!UI.started||UI.ticking)return;const seen=UI.rvSeen||(UI.rvSeen={}),P=rvStunt();
  if(P&&P.k==='dp'&&P.ph==='ask'&&!seen[rvAskKey('dp')])rvOpenAsk('dp');
  else if(rvBust()&&!seen[rvAskKey('bust')])rvOpenAsk('bust');}
// The Deals tab: what needs an answer at the top, and one line that opens the scoreboard.
const rvDealsTop=()=>rvOn()?rvAlerts():'';
function rvDealsLine(){if(!rvOn())return '';const L=rvShare(),me=L.find(x=>x.w<0),lead=L.slice().sort((a,b)=>b.p-a.p)[0];
  return dlLine(`⚔️ ${tr('title.rivals_mode')}`,`${tr('rivals_ui.your_share',{p:pct(me.p)})}${lead.w>=0?' · '+tr('rivals_ui.leader',{rival:esc(rvName(lead.w))}):' 🏆'}`,btn(tr('rivals_ui.board'),'rvOpen',{},'ghost sm'));}
/* On the map: a dot in each rival's colour beside a city of their footprints (up to three in one small pill, in the
   rivals' order), the lines of their networks in 96-map/86-rival-layer.js. Worked out once a day and per footprint
   (RVMAP), so a frame pays one lookup per city drawn. Settings › Show rival networks hides them. */
const RVMAP={S:null,day:-1,n:-1,m:null};
function rvMapGet(){if(!S||!S.rv||!rvOn()||pzOn()||!pref('rvNet'))return null;const n=S.rv.r.reduce((a,x)=>a*7+x.cities.length*4+(x.out?1:0),0);
  if(RVMAP.S===S&&RVMAP.day===S.day&&RVMAP.n===n)return RVMAP.m;const m=new Map();S.rv.r.forEach((x,w)=>{if(!x.out)for(const c of x.cities){const a=m.get(c);if(!a)m.set(c,[x.k]);else if(!a.includes(x.k))a.push(x.k);}});
  Object.assign(RVMAP,{S,day:S.day,n,m});return m;}
// ks: the rivals' roster keys; the pill grows to the left, so it stays clear of the city's own picture.
function rvBadge(x,y,ks,sc){const n=ks.length,w=4+n*7.5;stamp('rvb|'+ks.join(','),w+4,14,w-3,7,sc,x,y,g=>{g.translate(-(w-5),0);g.fillStyle='rgba(255,255,255,.92)';g.strokeStyle='#1E2640';g.lineWidth=1.3;
  g.beginPath();if(g.roundRect)g.roundRect(0,-5.5,w,11,5.5);else g.rect(0,-5.5,w,11);g.fill();g.stroke();
  ks.forEach((k,i)=>{g.fillStyle=RV_COL[k]||'#8A91A8';g.beginPath();g.arc(5.75+i*7.5,0,3.2,0,7);g.fill();g.lineWidth=0.9;g.stroke();});});}
