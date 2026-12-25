/* ---------- Wholesale: peering disputes and your exceptions ----------
   A big selective or restrictive network that peers with you looks, on its day of the month, at whether your traffic
   still fits its policy. Conditions, the pair and the miss list keep Multimode's shapes (89-fedplay-terms.js, read
   only), keyed by network and counted in game days. Too far off: a month's notice, withdrawn if it fits again at its
   next decision, then it depeers you for TX_DISPUTE days, PNIs included (they stay yours, dark, and come back on their
   own). You may depeer one network yourself, and take any exception back. Everything asks txOn() first. */
// A notice runs past the network's next decision (TX_SLOT), so it can still be withdrawn; Multimode's hysteresis.
const TX_NOTICE=31,TX_DRIFT=1.5;
// The grudges that are disputes: a notice, then sessions and PNIs dark for TX_DISPUTE days (over the ratio, the volume,
// your PNI fee or Only on my exchange: 49-paid-peering.js).
const txDisW=w=>w==='ratio'||w==='vol'||w==='fee'||w==='push';
// The content share (per mille) of what a network sends you, by type, as Multimode's mix[0]. A transit network's own
// content is not what it sends you (at 400 the drift could never fire); at 50 restrictive Tier 1s complain from about
// 350 of yours, selective ones only past 800, so a content-heavy player is not depeered by every Tier 2 at once.
const TX_CONT={cdn:900,t1:50,t2:50,eye:100};
const txCont=n=>TX_CONT[n.type]??100;
/* Its conditions in Multimode's shape: minMbps (minIx at exchanges, minPni over a PNI), maxRatio ×100 (restrictive
   Tier 1s 2:1, as their published policies ask, selective transit networks 4:1, the rest no limit) and minShared
   exchanges. No state: the NET entry says it. */
function txCond(n,pni){const t=n.type==='t1'||n.type==='t2';
  return {minMbps:Math.round(((pni?n.minPni:n.minIx)||0)*1000),maxRatio:n.pol==='restrictive'&&n.type==='t1'?200:n.pol==='selective'&&t?400:1e5,minShared:pni?0:1};}
// What conditions still miss: fedCondMiss without RPKI, Tier 1 and AI. o: {mbps, ratio, shared}.
function txMiss(cond,o){const m=[];if(!cond)return m;
  if(o.mbps<cond.minMbps)m.push({l:'mbps',n:cond.minMbps-o.mbps});
  if(o.ratio>cond.maxRatio)m.push({l:'ratio',n:Math.round(cond.maxRatio/100)});
  if(o.shared<cond.minShared)m.push({l:'shared',n:cond.minShared-o.shared});
  return m;}
// Your mix (per mille): fedMixNow()'s body, never fedMyMix() (it caches in Multimode's runtime). A transit customer
// counts at its type's content share.
function txMyMix(){const e=Object.values((R&&R.cityEye)||{}).reduce((a,b)=>a+b,0);let c=0,b=0;
  for(const x of S.biz){const T=BIZ_T[x.type];if(!T||T.l2||T.fiber)continue;
    if(x.type==='tcust'&&NET[x.net]){const f=txCont(NET[x.net])/1000;c+=x.bw*f;b+=x.bw*(1-f);}else if(FEDP_CONTENT.includes(x.type))c+=x.bw;else b+=x.bw;}
  const t=e+c+b;if(!(t>0))return {content:0,eyeball:1000,enterprise:0};
  const content=Math.round(c*1000/t),eyeball=Math.min(1000-content,Math.round(e*1000/t));return {content,eyeball,enterprise:1000-content-eyeball};}
/* How you and network n get on today: fedPair()'s formula in Mbps. in: what your side pulls from it; out: what you send
   it, by the two mixes; ratio ×100 the larger over the smaller; snd ×100 out over in (only you sending too much counts:
   the receiving network carries it); shared: your exchanges it is a member of. */
function txPair(n){const dem=(R&&R.demTo&&R.demTo[n.id])||0,inM=Math.round(dem*1000),m=txMyMix(),outM=Math.round(inM*(m.content+100)/(txCont(n)+100));
  const shared=Object.keys(S.ixp).filter(x=>ixMember(x,n.id)).length;
  return {in:inM,out:outM,mbps:Math.max(inM,outM),ratio:Math.min(100000,Math.round(Math.max(inM,outM)*100/Math.max(1,Math.min(inM,outM)))),snd:Math.min(100000,Math.round(outM*100/Math.max(1,inM))),shared};}
// You as its conditions see you: what you send it counts towards its minimum only as far as it pulls from you.
const txMe=p=>({mbps:p.in,ratio:p.snd,shared:p.shared});
// Would it peer with you at all, by its own rules (no Wholesale filter)? Open always, selective when its conditions
// hold (traffic, ratio, a shared exchange); never while it is dark to you. (dem: the ledger's R.demTo, which txPair reads.)
const txPeerFits=n=>!txDark(n.id)&&(n.pol==='open'||n.pol==='selective'&&!txMiss(txCond(n),txMe(txPair(n))).length);

/* ---------- drift: notice, withdrawal, dispute ---------- */
// Dark to you: in a dispute in effect (it depeered you) or depeered by you: sessions are really down. Any other grudge
// only raises your price (thrIn()). One flag check in a classic game.
const txDark=id=>{if(!txOn())return false;const e=S.tx.m[id],o=S.tx.ovr[id];return !!(o&&o.k==='cut'||e&&txDisW(e.gw)&&e.gu>S.day&&!(e.ga>S.day));};
// Big enough to depeer you: restrictive, or selective with at least TX_BIG of the traffic.
const txBigSel=n=>n.pol==='restrictive'||n.pol==='selective'&&n.share>=TX_BIG;
const txPniLit=id=>S.pni.some(p=>p.net===id&&pniOn(p));
/* Is the traffic off its policy? 'ratio', 'vol' or null. A notice needs you to send at least 1 Gbps and TX_DRIFT times
   its ratio, or to pull under half its minimum; withdrawing one only needs the ratio and the minimum themselves. */
function txOff(n,strict){const p=txPair(n),c=txCond(n,txPniLit(n.id)),h=strict?1:TX_DRIFT;
  if(p.out>=1000&&p.snd>c.maxRatio*h)return 'ratio';return p.in*(strict?1:2)<c.minMbps?'vol':null;}
// Step 3 of txDecide(): a big network that peers with you and finds the traffic off gives notice.
function txDrift(n,L,d){const id=n.id;if(!txBigSel(n)||txDark(id)||txCust(id)||!txFreeOf(id))return;const w=txOff(n,false);if(!w)return;
  if(!txGrudgeStart(id,w,d+TX_NOTICE))return;
  toast(tr('peering_disputes.notice',{net:esc(n.name),date:dateStr(d+TX_NOTICE),want:txWant(n,w)}),'bad',[{l:tr('common.network_6974'),act:'netFocus',args:{id}}]);}
// Step 2: a notice running and the traffic fits again: it is withdrawn.
function txWithdraw(n,L,d){const e=S.tx.m[n.id];if(e&&(e.gw==='fee'||e.gw==='push'))return txPpBack(n,L,e,d);if(!e||!['ratio','vol'].includes(e.gw)||txOff(n,true))return;
  txGrudgeEnd(n.id);toast(tr('peering_disputes.withdrawn',{net:esc(n.name)}),'good');}
// What it wants, for the notice: the ratio (out:in) under its limit, or the traffic over its minimum.
function txWant(n,w){if(w==='fee'||w==='push')return w==='fee'?tr('paid_peering.want_fee'):tr('paid_peering.want_push');const c=txCond(n,txPniLit(n.id)),p=txPair(n);
  return w==='ratio'?tr('peering_disputes.want_ratio',{r:txRat(c.maxRatio),now:txRat(p.snd)}):tr('peering_disputes.want_vol',{g:fmtG(c.minMbps/1000),now:fmtG(p.in/1000)});}
// From txDay(): a dispute that starts or ends today says so (they fall between decision days, so nothing else has
// touched the entry yet). Sparse: only networks with an entry.
function txDisputeDay(d){for(const id in S.tx.m){const e=S.tx.m[id],n=NET[id];if(!n||!txDisW(e.gw))continue;
  if(e.ga===d)toast(tr('peering_disputes.depeered_you',{net:esc(n.name),date:dateStr(e.gu)}),'bad',[{l:tr('common.network_6974'),act:'netFocus',args:{id}}]);
  else if(e.gu===d&&!txDark(id))toast(tr('peering_disputes.peace',{net:esc(n.name)}),'good');}}

// Why it will not peer (peerOk()): your depeer, or its dispute with the reason.
function txDarkWhy(id){const o=S.tx.ovr[id],e=txGrudge(id);
  return o&&o.k==='cut'?tr('peering_disputes.why_cut'):e?tr('net_ledger.grudge_until',{date:dateStr(e.gu),why:tr(TX_GWL[e.gw])}):'';}

/* ---------- your depeer and your exceptions ---------- */
// Networks you may depeer: they buy transit from someone (never a Tier 1, content or paid network), are not your
// customer, not already depeered, and reach you for free today (a session or a PNI).
const txDepKind=n=>!!(n&&!n.fed&&n.up&&n.up.length&&n.type!=='t1'&&n.type!=='cdn'&&n.pol!=='paid'&&!merged(n.id));
const txDepCan=n=>txOn()&&txDepKind(n)&&!txCust(n.id)&&!txDark(n.id)&&txFreeOf(n.id);
// What a depeer would do, worked out as the policy preview does (txPrev()), plus its PNIs that go dark and whether it
// would hold a grudge (by txGrudgeStart()'s rule, after the mood falls).
function txDepPreview(id){const o=S.tx.ovr,had=o[id],v=txPrev(()=>{o[id]={k:'cut',d:S.day};},()=>{if(had)o[id]=had;else delete o[id];});
  v.pni=S.pni.filter(p=>p.net===id).length;v.grudge=txPers(id).k==='touchy'||txMd(id)+TX_MOOD.dep<-50;return v;}
function txDepModal(n,v){const nm=esc(n.name);
  return `<div class="eyebrow">${tr('common.peering_policy')}</div><h2 style="font-size:26px">${tr('peering_disputes.depeer_net',{net:nm})}</h2>
  <div class="kv"><span>${tr('peering_desk.sessions_that_end')}</span><b>${v.end}</b></div>${v.pni?`<div class="kv"><span>${tr('peering_disputes.pnis_dark')}</span><b>${v.pni}</b></div>`:''}
  <div class="kv"><span>${tr('peering_disputes.to_transit')}</span><b>${fmtG(v.g)}</b></div>${v.mo!==null?`<div class="kv"><span>${tr('peering_desk.extra_transit_estimate')}</span><b>+${tr('common.price_mo',{price:fmt$(v.mo)})}</b></div>`:''}
  <p class="note">${v.grudge?tr('peering_disputes.dep_grudge_price',{net:nm}):tr('peering_disputes.dep_may_buy',{net:nm})}</p>
  <div class="btns">${btn(tr('peering_disputes.depeer'),'txDepeer',{net:n.id,ok:1},'pink')}${btn(tr('common.cancel'),'closeModal',{},'ghost')}</div>`;}
// The depeer itself: an exception, the mood and maybe a grudge, then it decides at once (a price hunter whose gain wins
// asks to buy the same day).
function txDepGo(n){const id=n.id;S.tx.ovr[id]={k:'cut',d:S.day};const g=txHurt(id,'dep');txDecide(n,S.day);
  const v={net:esc(n.name)};toast(g?tr('peering_disputes.you_depeered_grudge',v):tr('peering_disputes.you_depeered',v),'');}
// Taking an exception back: a network let in goes back to what the policy says (and minds it), one you depeered peers
// again as the policy allows.
function txExceptOff(id){const o=S.tx.ovr[id];if(!o)return;delete S.tx.ovr[id];const nm=esc(NET[id].name);
  if(o.k==='peer'){txMood(id,'back');toast(tr('peering_disputes.let_in_back',{net:nm}),'');}else toast(tr('peering_disputes.cut_back',{net:nm}),'good');}
// Letting one network in that your policy turns away (requests do it when you say yes; the panel does it by hand, and
// not while its request to peer waits there with the same answer).
const txLetCan=n=>{if(!txOn()||!n||n.fed||txCust(n.id)||txDark(n.id)||S.tx.ovr[n.id]||!txLetNeed(n))return false;const a=txAskOf(n.id);return !(a&&a.k==='peer');};

/* ---------- what the panels show ---------- */
// The notice line in its panel (txSees()).
function txNoticeL(n){const e=txNotice(n.id);return e?`<br><b>${tr('peering_disputes.notice_line',{date:dateStr(e.ga),want:txWant(n,e.gw)})}</b>`:'';}
// Your exception, with its day.
const txOvrL=o=>{const v={date:dateStr(o.d)};return o.k==='cut'?tr('peering_disputes.ovr_cut',v):tr('peering_disputes.ovr_peer',v);};
// Under its panel's "how they see you": your exception with its undo, or the depeer / let-in buttons. Room below, so
// the buttons stand clear of its request or the lines that follow.
function txDepB(n){if(!txOn()||!n||n.fed)return '';const o=S.tx.ovr[n.id],sp=' style="margin:0 0 8px"';
  if(o)return `<div class="meta"${sp}>${txOvrL(o)} ${btn(tr('peering_disputes.undo'),'txExcept',{net:n.id,clear:1},'ghost sm')}</div>`;
  const b=(txDepCan(n)?btn(tr('peering_disputes.depeer'),'txDepeer',{net:n.id},'ghost sm'):'')+(txLetCan(n)?btn(tr('peering_disputes.let_in'),'txExcept',{net:n.id},'ghost sm'):'');
  return b?`<div class="btns"${sp}>${b}</div>`:'';}
// The mark on a PNI row: depeered by you, or in a dispute until a day.
function txPniTag(id){if(!txDark(id))return '';const e=txGrudge(id),o=S.tx.ovr[id];
  return ` <span class="tag restrictive">${o&&o.k==='cut'?tr('peering_disputes.tag_cut'):tr('peering_disputes.tag_until',{date:dateStr(e.gu)})}</span>`;}
