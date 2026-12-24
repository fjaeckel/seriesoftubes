/* ---------- Transit Authority: the Wholesale market's window (a wide modal, a bottom sheet on phones) ----------
   On Lambda Bazaar's pattern (56-lambda-bazaar.js): tabs for the overview (what you sell, the wholesale rule and the
   peering policy), your transit customers with the cone they bring, and the dearest cities where you have no POP yet.
   Only the open tab is drawn, from what the market already keeps (txCusts(), the daily price table txPx()). The clock
   stands still while it is open, so its own actions redraw it (taRefresh()). View state: UI.taTab. */
const TA_TABS=['home','cust','where'],TA_WHERE=12;
const taIsOpen=()=>!$('modal').hidden&&$('modal').className==='ta';
function taRefresh(){if(S&&taIsOpen())taModal();}
const taPx=v=>tr('transit_authority.per_gbps',{price:txFmt(v)});
// The networks your customers bring (each customer and its own customers) and their share of all traffic.
function taCone(cs){const s=new Set();for(const b of cs)for(const id of CONE[b.net]||[b.net])s.add(id);let sh=0;for(const id of s)sh+=NSH[id]||0;return {n:s.size,sh};}
// What you would quote a 10G network at your POPs under a rule (street(): the daily table): the cheapest and the dearest.
function taQuote(i){let lo=Infinity,hi=0;const P=txPx().p;for(const c in S.pops){const v=(P[c]??street(c))*(1-TX_CUT[i]);lo=Math.min(lo,v);hi=Math.max(hi,v);}
  return hi?txC(lo)===txC(hi)?taPx(hi):tr('transit_authority.range',{a:txFmt(lo),b:taPx(hi)}):'—';}
const taCutL=i=>i?tr('transit_authority.n_under',{n:Math.round(TX_CUT[i]*100)}):tr('transit_authority.street_price');
const taPct=v=>new Intl.NumberFormat(LANG,{style:'percent',maximumFractionDigits:v<0.01?2:1}).format(v);
function taModal(){if(!S||!txOn()||pzOn())return;const card=$('modalCard'),was=taIsOpen(),top=was?card.scrollTop:0,T=UI.taTab=TA_TABS.includes(UI.taTab)?UI.taTab:'home',cs=txCusts();
  const L={home:tr('common.overview'),cust:tr('common.customers'),where:tr('transit_authority.tab_where')};
  let h=`<div class="dtitle"><div class="eyebrow">${tr('title.wholesale_mode')}</div><h2>${tr('transit_authority.title')}</h2></div><div class="dhead"><nav class="dtabs" role="tablist">${TA_TABS.map(k=>`<button class="${T===k?'on':''}" role="tab" aria-selected="${T===k}" data-act="taTab" data-args='{"t":"${k}"}'>${L[k]}${k==='cust'&&cs.length?`<span class="cnt">${cs.length}</span>`:''}</button>`).join('')}</nav><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>`;
  h+=`<div class="bz-body">${T==='cust'?taCust(cs):T==='where'?taWhere():taHome(cs)}</div>`;
  openModal(h,'ta');if(was&&UI._taT===T)card.scrollTop=top;UI._taT=T;}
// ---------- Overview ----------
function taHome(cs){const mo=cs.reduce((a,b)=>a+bizMo(b),0),g=cs.reduce((a,b)=>a+b.bw,0),k=taCone(cs),c=S.tx.cut,p=ppol();
  let h=`<div class="dgrid bz-tiles">${bazTile(tr('common.customers'),cs.length,fmtG(g))}${bazTile(tr('transit_authority.sales'),tr('common.price_mo',{price:fmt$(mo)}))}`
    +`${bazTile(tr('transit_authority.cone'),trn('transit_authority.n_networks',k.n),tr('transit_authority.of_traffic',{p:taPct(k.sh)}))}${bazTile(tr('transit_authority.rule'),taCutL(c),taQuote(c))}</div>`;
  h+=txAsksHtml(true);// networks asking to peer or for a PNI (46-net-asks.js)
  // The rule: each choice with what you would quote at your POPs under it.
  h+=`<div class="panel2"><h3>${tr('transit_authority.rule')}</h3><p class="meta" style="margin-top:0">${tr('transit_authority.rule_d_signed')}</p>`
    +`<div class="bz-pres ta-cut">${TX_CUT.map((_,i)=>`<button class="bz-pre${c===i?' on':''}" data-act="txCut" data-args='{"i":${i}}' aria-pressed="${c===i}"><b>${taCutL(i)}</b><small>${taQuote(i)}</small></button>`).join('')}</div></div>`;
  // The peering policy: the same picker as the Networks tab, always open here.
  h+=taCuts();// sellers cutting their price against you (47-price-cuts.js)
  h+=taIx();// your exchanges and public ones cutting against them (49-own-exchange-market.js)
  h+=`<div class="panel2 ta-pol"><h3>🤝 ${tr('common.peering_policy')}: ${tr(PPOL_N[p])}${p==='selective'?` · ${txBarL(S.tx.bar)}`:''}</h3>${ppolPick(true)}</div>`;
  h+=taDisputes();// 94-dashboard/57-ta-disputes.js
  h+=taPeering();// what peering earns, and who the policy declined (57-ta-peering.js)
  h+=taTier1();// 94-dashboard/57-ta-tier1.js
  return h;}
// ---------- Customers ----------
function taCust(cs){if(!cs.length)return `<div class="bz-empty"><div class="bz-ei" aria-hidden="true">🚇</div><h3>${tr('transit_authority.none_t')}</h3><p>${tr('transit_authority.none_d')}</p><div class="btns" style="justify-content:center">${btn(tr('transit_authority.tab_where'),'taTab',{t:'where'},'ghost')}</div></div>`;
  const k=taCone(cs),l=cs.slice().sort((a,b)=>bizMo(b)-bizMo(a)||(a.net<b.net?-1:1));
  let h=`<p class="bz-lead">${trn('transit_authority.cone_line',k.n,{p:taPct(k.sh)})}</p>`;
  h+=l.map(b=>{const n=NET[b.net],d=DOWN[b.net]?DOWN[b.net].length:0;
    return `<div class="row ta-c"><div class="grow"><div class="nm">${esc(n?n.name:b.name)}${d?` <span class="tag st">${trn('transit_authority.plus_n_cone',d)}</span>`:''}</div>`
      +`<div class="meta">${CITY[b.city]?CITY[b.city].name:''} · ${fmtG(b.bw)} · ${taPx(b.rate)} · <b>${tr('common.price_mo',{price:fmt$(bizMo(b))})}</b></div>`
      +`<div class="meta">${b.te>S.day?tr('transit_authority.until',{date:dateStr(b.te)}):tr('transit_authority.no_term')}</div></div>${btn(tr('common.go_there'),'taGo',{city:b.city},'ghost sm')}</div>`;}).join('');
  return h;}
// ---------- Where to go next ----------
// The dearest street prices (a 10G network's) in cities without a POP of yours, from the daily table. Only where a
// prospect could come from: not behind a wall, and with a network that could buy (txBuyers(), the city panel's cache).
const taSells=C=>!C.off&&!C.cn&&!C.kr&&bizCity(C.id)&&txBuyers(C.id).length>0;
function taWhere(){const P=txPx(),l=CITIES.filter(C=>!S.pops[C.id]&&taSells(C)).sort((a,b)=>P.p[b.id]-P.p[a.id]||(a.id<b.id?-1:1)).slice(0,TA_WHERE);
  if(!l.length)return `<p class="empty">${tr('transit_authority.everywhere')}</p>`;
  return `<p class="meta" style="margin-top:0">${tr('transit_authority.where_d_10g')}</p>`+l.map(C=>`<div class="row ta-w"><div class="grow"><div class="nm">${C.name}</div>`
    +`<div class="meta">${tr('transit_authority.street_price')} <b>${taPx(P.p[C.id])}</b> · ${tr('transit_authority.your_price')} <b>${taPx(P.p[C.id]*(1-TX_CUT[S.tx.cut]))}</b></div></div>${btn(tr('common.go_there'),'taGo',{city:C.id},'ghost sm')}</div>`).join('');}
// The Deals tab's way in: one line with what you sell.
function taDealsLine(){if(!txOn())return '';const cs=txCusts(),mo=cs.reduce((a,b)=>a+bizMo(b),0);
  return dlLine(`🚇 ${tr('transit_authority.title')}`,cs.length?`${trn('transit_authority.n_customers',cs.length)} · ${tr('common.price_mo',{price:fmt$(mo)})}`:taCutL(S.tx.cut),btn(tr('common.open'),'taOpen',{},'ghost sm'));}
