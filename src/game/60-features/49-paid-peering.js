/* ---------- Wholesale: paid peering and the policy card's settings ----------
   The PNI setting (S.tx.pp.pni, pf) sets the terms of a PNI a network asks for, and at paid it re-prices the PNIs you
   have: at its next decision each network weighs your price (txPpG(), the ledger's pp). One that takes it pays a fee
   (fee on the PNI, revenue V.pf); a small one that will not stops using its PNI a month later (q) while you keep paying
   your side of the port; a big one gives notice of a 'fee' dispute. Only on my exchange (ppol 'mine', txRefuses() in
   20-exchanges.js) pushes the networks in its reach off the public exchanges; a big one with nowhere to go gives notice
   of a 'push' dispute. Unlisted, the policy declines what it refuses the same day (txAutoNo()); listed on PearingDB,
   networks read it before they ask. Everything asks txOn() first and draws no Math.random. */
// PearingDB: $ a month while listed. A new PNI's setup counts over TX_PAYBACK months in a network's ledger.
const TX_PDB=300,TX_PAYBACK=24;
// A request the policy declines costs a little goodwill.
TX_MOOD.auto=-3;
const txListed=()=>txOn()&&S.tx.pp.pdb>0;
// A PNI carries traffic: its network is not dark to you and has not stopped using it (q, the day it stopped).
const txPniUse=p=>!txDark(p.net)&&!(p.q<=S.day);
// Big enough to fight over price: the big networks of 48-peering-disputes.js and every Tier 1.
const txBigPp=n=>txBigSel(n)||n.type==='t1';
// Your rank as the game says it (Tier 1, 2 or 3), kept per routing and day: ixSes() asks for every member.
let TXRK=null;
const txRankMe=()=>{if(!TXRK||TXRK.r!==R||TXRK.d!==S.day)TXRK={r:R,d:S.day,v:+tierLabel().slice(5)||3};return TXRK.v;};
/* Within the reach of Only on my exchange: r 0 the networks under the Selective bar that buy transit, r 1 the
   networks you outrank, r 2 every network. */
function txReach(n){const r=S.tx.pp.r;if(r===2)return true;if(r===1)return txNetRank(n)>txRankMe();return !!(n.up&&n.up.length)&&n.share<TX_BAR[S.tx.bar];}

/* ---------- the terms of a PNI ---------- */
// Asked to pay: every network but one that charges for peering itself, one you let in, your customer, another player.
const txPpAsked=n=>!!n&&!n.fed&&n.pol!=='paid'&&!txCust(n.id)&&!(S.tx.ovr[n.id]&&S.tx.ovr[n.id].k==='peer');
// An exchange of yours the network could join: myIxCands()'s rule (in its city or region, never a Tier 1), room on the fabric.
const txIxDoor=n=>Object.keys(S.myIx).find(x=>{const m=S.myIx[x],c=ixCity(x);
  return n.type!=='t1'&&!m.members.includes(n.id)&&m.members.length<myFab(x).max&&(n.pops.includes(c)||n.pops.some(p=>CITY[p].reg===CITY[c].reg));})||null;
// The terms it would get: one never asked to pay gets cost shared where you charge; "join my exchange" without one it
// could join is cost shared.
function txPniT(n){const t=S.tx.pp.pni;if((t==='paid'||t==='ix')&&!txPpAsked(n))return 'share';return t==='ix'&&!txIxDoor(n)?'share':t;}
/* The ledger's pp: a PNI on your terms (ps: the ones it has, weighed together at your paid level, since they carry the
   same traffic between them), what it costs the network a month
   (the fee, its part of the PNI's monthly price and of a new one's setup over TX_PAYBACK months) and what it is worth
   (a peered Gbps at TX_PEERV (49-own-exchange-market.js) times what it pays for transit, as far as you send it traffic); g its gain over its bill,
   as the ledger's other gains. null where there is nothing to weigh, and for a Tier 1 asked to pay: it never does. */
function txPpG(n,L,ps){const t=ps?(S.tx.pp.pni==='paid'&&txPpAsked(n)?'paid':null):txPniT(n);if(!t||t==='ix'||!L||!(L.pay>0)||!(L.bw>0))return null;
  if(t==='paid'&&n.type==='t1')return null;
  const id=n.id,dem=R.demTo[id]||0;let mo,set=0;
  if(ps)mo=ps.reduce((a,p)=>a+(p.g1?Math.round(PORT[0].pni/2):PORT[p.tier].pni)*(p.n||1),0);
  else{let k=pniMin(id);while(k+1<PORT.length&&portShown(k+1)&&PORT[k].g<dem)k++;mo=PORT[k].pni;set=1500+PORT[k].setup/2;}
  const sh=t==='paid'?1:t==='free'?0:txAskSh({net:id}),fee=t==='paid'?txPnif(S.tx.pp.pf)*(ps?ps.length:1):0,cost=fee+sh*(mo+set/TX_PAYBACK),v=L.pay*TX_PEERV*Math.min(L.bw,dem);
  return {t,fee,sh,cost,v,g:(v-cost)/(L.pay*L.bw)};}
// Could it ask for a new PNI with you: its own minimum met in its city, where you have a POP and an exchange port (a
// request names one), no PNI yet, and it would take one (peerOk()).
const txPpX=(n,L)=>Object.keys(S.ixp).find(x=>ixCity(x)===L.c)||null;
const txPpCan=(n,L)=>{const id=n.id,dem=R.demTo[id]||0;return !!S.pops[L.c]&&n.minPni>0&&dem>=n.minPni&&!S.pni.some(p=>p.net===id)&&!!txPpX(n,L)&&peerOk(id,'pni',L.c).ok;};
// A PNI on your terms is among its choices where you charge, or where your policy turns it away at an exchange it is on.
const txPpOpen=n=>S.tx.pp.pni==='paid'||Object.keys(S.ixp).some(x=>ixMember(x,n.id)&&txRefuses(n.id,x));
// Pushed off the public exchanges: Only on my exchange reaches it on a public exchange it is on with you, and it
// would peer there by its own rules.
const txPushed=n=>ppol()==='mine'&&!S.tx.ovr[n.id]&&txReach(n)&&Object.keys(S.ixp).some(x=>!S.myIx[x]&&ixMember(x,n.id))&&txPeerFits(n);

/* ---------- the policy's answers ---------- */
// Declined by the policy the same day: its mood falls a little, it asks for no session or PNI for TX_NO_ASK days, the
// desk's week counts it (n: the networks' own asks) and the market window lists it for 30 days.
function txAutoNo(n,k,d){const id=n.id;txMood(id,'auto');txMSet(id,e=>{e.na=d+TX_NO_ASK;});
  const L=S.tx.dl=S.tx.dl.filter(e=>e.net!==id);L.push({net:id,k,d});if(L.length>TX_DL)L.splice(0,L.length-TX_DL);
  const D=S.pdesk;if(D&&D.w===Math.floor(d/7))D.n=(D.n||0)+1;}
// A notice over price ('fee') or the policy ('push'): a month, then a dispute (48-peering-disputes.js).
function txPpNotice(n,w,d){if(!txGrudgeStart(n.id,w,d+TX_NOTICE))return;
  toast(tr('peering_disputes.notice',{net:esc(n.name),date:dateStr(d+TX_NOTICE),want:txWant(n,w)}),'bad',[{l:tr('common.network_6974'),act:'netFocus',args:{id:n.id}}]);}
/* What a network does about its PNIs ps at your price lv: due those not paid at it yet; take the ones of them it pays
   for, the busiest first (then the biggest: one it stopped using carries nothing), as long as all it pays for
   together are worth their bill; rest the others, which it stops
   using, unless it is big and would pay for none at all: then it gives notice (fight). */
function txPpTake(n,L,ps,lv){const due=ps.filter(p=>!(p.fee>=lv)),keep=ps.filter(p=>p.fee>=lv),take=[],u=p=>R.usePni[p.id]||0,g=p=>pniG(p)*(p.n||1);
  if(L)for(const p of due.slice().sort((a,b)=>u(b)-u(a)||g(b)-g(a))){const P=txPpG(n,L,[...keep,...take,p]);if(!(P&&P.g>0))break;take.push(p);}
  const rest=due.filter(p=>!take.includes(p));return {due,take,rest,paid:keep.length+take.length,fight:rest.length>0&&!keep.length&&!take.length&&txBigPp(n)};}
const txPpPay=(ps,lv)=>{for(const p of ps){p.fee=lv;p.sh=1;delete p.q;}};
/* A network's month with its PNIs (from txDecide() before its choice, and txPpDay() for networks the monthly driver
   does not visit): a PNI it stopped using comes back once you no longer charge it; while you charge, a PNI under your
   level is weighed at it (txPpTake()): taken (fee, it pays all of the PNI), or the network stops using it a month later,
   or a big one that would pay for none gives notice. Then a big network pushed off the public exchanges with nowhere
   to go gives notice. Says whether the month was spent. */
function txPpMonth(n,L,d){const id=n.id;if(txDark(id)||txNotice(id))return false;
  const ps=S.pni.filter(p=>p.net===id&&pniOn(p)),paid=S.tx.pp.pni==='paid'&&txPpAsked(n),lv=txPnif(S.tx.pp.pf),v={net:esc(n.name)};let did=false;
  const back=ps.filter(p=>'q' in p&&!(paid&&!(p.fee>=lv)));
  if(back.length){for(const p of back)delete p.q;toast(tr('paid_peering.back',v),'good');}
  const T=paid?txPpTake(n,L,ps,lv):null;
  if(T&&T.due.length){
    if(T.take.length){did=true;txPpPay(T.take,lv);toast(tr('paid_peering.takes',{...v,price:fmt$(lv)}),'good');}
    if(T.fight){did=true;txPpNotice(n,'fee',d);}
    else{const q=T.rest.filter(p=>!('q' in p));for(const p of q)p.q=d+TX_NOTICE;if(q.length){did=true;toast(tr('paid_peering.stops',{...v,price:fmt$(lv),date:dateStr(d+TX_NOTICE)}),'bad',[{l:tr('common.network_6974'),act:'netFocus',args:{id}}]);}}}
  if(!did&&txBigPp(n)&&txPushed(n)&&!txFreeOf(id)&&!txGrudge(id)){const th=Math.max(0,thrIn(id)),P=txPpCan(n,L)?txPpG(n,L):null;
    if(!(L.g.ix!=null&&L.g.ix>th)&&!(P&&P.g>th)){txPpNotice(n,'push',d);did=true;}}
  return did;}
// Step 2 for a notice over price or the policy: withdrawn once your terms fit it again (you charge less or not at all,
// it would pay, you let it in, the policy no longer pushes it, or it found its own way to you).
function txPpBack(n,L,e,d){const id=n.id;let ok;
  if(e.gw==='fee'){const lv=txPnif(S.tx.pp.pf),T=S.tx.pp.pni==='paid'&&txPpAsked(n)?txPpTake(n,L,S.pni.filter(p=>p.net===id),lv):null;
    // one on order counts too
    ok=!T||!T.fight;if(ok&&T)txPpPay(T.take,lv);}
  else ok=!txPushed(n)||txFreeOf(id);
  if(!ok)return;txGrudgeEnd(id);toast(tr('paid_peering.withdrawn',{net:esc(n.name)}),'good');}
// The networks the monthly driver does not visit (txCands(): content networks, open ones) on their own day of the
// month, when they have a PNI with you and you charge or one of theirs is stopped.
const txCandOf=n=>!!(n.up&&n.up.length)||n.pol==='restrictive'||n.pol==='selective'&&n.share>=TX_BIG;
const txSlotOf=id=>(TX_SLOT-txH(id,'slot')%TX_SLOT)%TX_SLOT;
// From txDay(): old declines drop, a PNI whose notice ran out says so, and the other networks' months.
function txPpDay(d){if(!txOn())return;
  if(S.tx.dl.length)S.tx.dl=S.tx.dl.filter(e=>e.d>d-TX_DL_D&&NET[e.net]);
  for(const p of S.pni)if(p.q===d&&NET[p.net])toast(tr('paid_peering.stopped',{net:esc(NET[p.net].name)}),'bad',[{l:tr('common.network_6974'),act:'netFocus',args:{id:p.net}}]);
  if(S.tx.pp.pni!=='paid'&&!S.pni.some(p=>'q' in p))return;const seen=new Set();
  for(const p of S.pni){const n=NET[p.net];if(!n||n.fed||seen.has(n.id)||txCandOf(n)||merged(n.id))continue;seen.add(n.id);
    if(txSlotOf(n.id)!==d%TX_SLOT)continue;const L=txLedger(n);if(!L)continue;if(txNotice(n.id))txWithdraw(n,L,d);else txPpMonth(n,L,d);}}

/* ---------- the settings: one registry for the card, the action txPol and the preview ----------
   TX_POL[k], one entry per setting (k a key of S.tx.pp; 'ppol' is the public-exchange row, set by peerPol):
   vals the values txPol takes (none: not set through txPol); get()/set(v) where the stored value is not the choice
   (pdb: a day; set() changes S.tx.pp only, the preview puts it back); fx(s0) what follows at once once it is set (s0
   the settings before); o, t (its title, an N_() label) and row(ta) for a row of its own on the card ({s one-line
   summary, h body}; a setting drawn in another's row has none, and is listed in TX_POL_IN); nm(v) its name in the
   preview's title; prev(V, s0) adds to the preview while the new settings stand (V.kv: [label, value] lines, V.note:
   lines, V.conf: ask for a yes). Another setting adds one entry (in its own file, after this one), and its row and
   preview come with it. */
const TX_POL={
 ppol:{o:10,t:N_('paid_peering.row_ix'),row:ta=>txRowIx(ta),prev:(V,s0)=>txPrevMine(V,s0)},
 r:{vals:[0,1,2],nm:v=>tr(TX_REACH_L[v]),prev:(V,s0)=>txPrevMine(V,s0)},
 pni:{o:20,t:N_('paid_peering.row_pni'),vals:TX_PNI,nm:v=>tr(TX_PNI_L[v]),row:ta=>txRowPni(ta),prev:(V,s0)=>txPrevPni(V,s0),fx:()=>txPpFees()},
 pf:{vals:[0,1,2],nm:v=>tr('common.price_mo',{price:fmt$(txPnif(v))}),prev:(V,s0)=>txPrevPni(V,s0),fx:()=>txPpFees()},
 mf:{o:30,t:N_('paid_peering.row_my'),vals:[0,1,2],nm:v=>tr(TX_IXL_L[v]),row:ta=>txRowMy(ta),prev:(V,s0)=>txPrevMy(V,s0)},
 ms:{vals:TX_MS,nm:v=>tr(TX_MS_L[v]),prev:(V,s0)=>txPrevMy(V,s0)},
 pdb:{o:40,t:N_('paid_peering.row_pdb'),vals:[0,1],get:()=>S.tx.pp.pdb>0?1:0,set:v=>{S.tx.pp.pdb=v?Math.max(1,S.day):0;},nm:v=>v?tr('paid_peering.pdb_sub_t'):tr('paid_peering.pdb_cancel_t'),row:ta=>txRowPdb(ta)},
};
const TX_REACH_L=[N_('paid_peering.reach_0'),N_('paid_peering.reach_1'),N_('paid_peering.reach_2')];
const TX_REACH_D=[N_('paid_peering.reach_0_d'),N_('paid_peering.reach_1_d'),N_('paid_peering.reach_2_d')];
const TX_PNI_L={free:N_('paid_peering.pni_free'),share:N_('paid_peering.pni_share'),paid:N_('paid_peering.pni_paid'),ix:N_('paid_peering.pni_ix')};
const TX_PNI_D={free:N_('paid_peering.pni_free_d'),share:N_('paid_peering.pni_share_d'),paid:N_('paid_peering.pni_paid_d'),ix:N_('paid_peering.pni_ix_d')};
const TX_IXL_L=[N_('paid_peering.mf_0'),N_('paid_peering.mf_1'),N_('paid_peering.mf_2')];
const TX_MS_L={list:N_('paid_peering.ms_list'),dk:N_('paid_peering.ms_dk')},TX_MS_D={list:N_('paid_peering.ms_list_d'),dk:N_('paid_peering.ms_dk_d')};
// A value txPol takes for key k, as the registry stores it (an agent may send "1" for 1), else undefined.
const txPolV=(k,v)=>{const e=TX_POL[k];return e&&e.vals?e.vals.find(x=>String(x)===String(v)):undefined;};
const txPolCur=k=>{const e=TX_POL[k];return e.get?e.get():S.tx.pp[k];};
// A change: {p, bar} from peerPol, or {k, v} from txPol. Put in place as it is (no side effects), and back.
const txPolSnap=()=>({p:S.ppol,bar:S.tx.bar,pp:{...S.tx.pp}});
function txPolPut(ch){if(ch.p!==undefined)S.ppol=ch.p;if(ch.bar!==undefined)S.tx.bar=ch.bar;if(ch.k!==undefined){const e=TX_POL[ch.k];if(e.set)e.set(ch.v);else S.tx.pp[ch.k]=ch.v;}}
const txPolBack=s0=>{S.ppol=s0.p;S.tx.bar=s0.bar;S.tx.pp=s0.pp;};
// The keys a change touches, for their preview lines.
const txPolKeys=ch=>ch.k!==undefined?[ch.k]:['ppol'];
/* The preview: what txPrev() says about sessions, buyers and the transit bill, and each touched setting's own
   lines, worked out with the new settings in place and the old ones put back. */
function txPolPrev(ch){const s0=txPolSnap(),v=txPrev(()=>txPolPut(ch),()=>txPolBack({...s0,pp:{...s0.pp}}));v.kv=[];v.note=[];v.conf=false;
  txPolPut(ch);try{for(const k of txPolKeys(ch)){const e=TX_POL[k];if(e&&e.prev)e.prev(v,s0);}}finally{txPolBack(s0);}
  return v;}
// The change itself, with what follows at once (fx).
function txPolSet(ch){const s0=txPolSnap();txPolPut(ch);for(const k of txPolKeys(ch)){const e=TX_POL[k];if(e&&e.fx)e.fx(s0);}}
// A lower PNI level or leaving paid lowers or ends the fees at once.
function txPpFees(){const lv=txPnif(S.tx.pp.pf),paid=S.tx.pp.pni==='paid';
  for(const p of S.pni)if('fee' in p){if(!paid||!txPpAsked(NET[p.net]))delete p.fee;else if(p.fee>lv)p.fee=lv;}}
/* A change of any setting (peerPol and txPol): straight away when it ends nothing, else its preview first and a yes
   (ok). ta: asked in Transit Authority, which the preview goes back to. */
function txPolGo(ch,ok,ta){const v=txPolPrev(ch);if((v.end||v.conf)&&!ok){openModal(txPolModal(ch,v,!!ta));return;}
  if(ok)closeModal();txPolSet(ch);if(v.back)toast(trn('peering_desk.n_sessions_come_back',v.back),'good');after();if(ok&&ta)taModal();else taRefresh();}

/* ---------- each setting's preview ---------- */
const txNames=ids=>{const nm=ids.map(id=>esc(NET[id].name));return nm.length<=4?pdeskList(nm):nm.slice(0,3).join(', ')+' '+trn('paid_peering.and_n_more',nm.length-3);};
/* Only on my exchange: the networks it leaves without a free path that an exchange of yours could take (sent), how many
   of them would join at its price, and the big ones that would give notice instead; without an exchange of yours, a
   line saying so. */
function txPrevMine(V,s0){if(ppol()!=='mine')return;const lost=V.ids||[],sent=lost.filter(id=>NET[id]&&txIxDoor(NET[id]));
  if(!Object.keys(S.myIx).length)V.note.push(tr('paid_peering.no_exchange'));
  else{V.kv.push([tr('paid_peering.sent'),sent.length]);const j=txPrevJoins(sent,S.tx.pp.mf);if(j!=null)V.kv.push([tr('paid_peering.would_join'),j]);}
  const big=lost.filter(id=>{const n=NET[id];if(!n||!txBigPp(n)||!txPushed(n))return false;const L=txLedger(n);if(!L)return false;
    const th=Math.max(0,thrIn(id)),P=txPpCan(n,L)?txPpG(n,L):null;return !(L.g.ix!=null&&L.g.ix>th)&&!(P&&P.g>th);});
  if(big.length){V.kv.push([tr('paid_peering.notice_from'),txNames(big)]);V.conf=true;}}
// How many of the networks a change sends to your exchanges (ids) would join one at member level mf (the exchange
// market's ixWouldJoin(), asked with the new settings in place).
const txPrevJoins=(ids,mf)=>{const j=new Set(Object.keys(S.myIx).flatMap(x=>ixWouldJoin(x,mf)));return ids.filter(id=>j.has(id)).length;};
// Members won and lost at a member level and style, the month's member income before and after ({won, lost, mo0, mo1},
// null without an exchange of yours).
const txPrevMembers=(mf,ms)=>ixPrevMembers(mf,ms);
function txPrevMy(V,s0){const m=txPrevMembers(S.tx.pp.mf,S.tx.pp.ms);if(!m)return;
  V.kv.push([tr('paid_peering.members_won'),m.won],[tr('paid_peering.members_lost'),m.lost],[tr('paid_peering.member_income'),`${fmt$(m.mo0)} → ${fmt$(m.mo1)}`]);if(m.lost)V.conf=true;}
/* The PNI setting: the networks it asks to pay (and their PNIs) and how many of them would pay, stop using them or give
   notice (named), each line saying whether it counts networks or PNIs,
   the month's PNI income before and after, and what the networks giving notice would add to the transit bill dark. */
function txPrevPni(V,s0){const lv=txPnif(S.tx.pp.pf),paid=S.tx.pp.pni==='paid',by=new Map();
  for(const p of S.pni)if(pniOn(p)&&!txDark(p.net)&&NET[p.net]){if(!by.has(p.net))by.set(p.net,[]);by.get(p.net).push(p);}
  let mo0=0,mo1=0,re=0,na=0,pay=0,stop=0;const nt=[];
  for(const [id,ps] of by){const n=NET[id],asked=paid&&txPpAsked(n);for(const p of ps)if(txPniUse(p))mo0+=p.fee||0;
    const T=asked?txPpTake(n,txLedger(n),ps,lv):null;
    if(!T||!T.due.length){for(const p of ps)if(txPniUse(p)&&asked)mo1+=Math.min(p.fee||0,lv);continue;}
    re+=T.due.length;na++;mo1+=lv*T.paid;if(T.take.length)pay++;if(T.fight)nt.push(id);else if(T.rest.length)stop++;}
  const of=n=>tr('city_panel.a_of_b',{a:n,b:na});
  if(na){V.kv.push([tr('paid_peering.nets_asked'),`${na} · ${trn('paid_peering.n_pnis',re)}`],[tr('paid_peering.nets_pay'),of(pay)]);if(stop)V.kv.push([tr('paid_peering.nets_stop'),of(stop)]);}
  if(nt.length){V.kv.push([tr('paid_peering.notice_from'),txNames(nt)]);const O=S.tx.ovr,had=nt.map(id=>O[id]);
    const w=txPrev(()=>{for(const id of nt)O[id]={k:'cut',d:S.day};},()=>{nt.forEach((id,i)=>{if(had[i])O[id]=had[i];else delete O[id];});});
    if(w.mo!==null)V.kv.push([tr('paid_peering.dark_transit'),'+'+tr('common.price_mo',{price:fmt$(w.mo)})]);}
  if(mo0||mo1)V.kv.push([tr('paid_peering.pni_income'),`${tr('common.price_mo',{price:fmt$(mo0)})} → ${tr('common.price_mo',{price:fmt$(mo1)})}`]);
  if(stop||nt.length){V.conf=true;V.note.push(tr('paid_peering.prev_note'));}}
// A window before a change that ends sessions, takes PNIs out of use or starts notices: what it does, then yes or cancel.
function txPolName(ch){if(ch.k===undefined)return tr(PPOL_N[ch.p])+(ch.p==='selective'?` · ${txBarL(ch.bar)}`:'');
  const e=TX_POL[ch.k],row=Object.keys(TX_POL).find(k=>TX_POL[k].t&&(k===ch.k||(TX_POL_IN[k]||[]).includes(ch.k)));return (row?tr(TX_POL[row].t)+': ':'')+e.nm(ch.v);}
function txPolModal(ch,v,ta){const go=ch.k===undefined?['peerPol',{p:ch.p,bar:ch.bar,ok:1}]:['txPol',{k:ch.k,v:ch.v,ok:1}];if(ta)go[1].ta=1;
  const kv=(l,b)=>`<div class="kv"><span>${l}</span><b>${b}</b></div>`;
  return `<div class="eyebrow">${tr('common.peering_policy')}</div><h2 style="font-size:26px">${tr('peering_desk.switch_to_pol',{pol:txPolName(ch)})}</h2>
  ${v.end||ch.k===undefined?kv(tr('peering_desk.sessions_that_end'),v.end):''}${v.back?kv(tr('peering_desk.sessions_that_come_back'),v.back):''}
  ${v.end||ch.k===undefined?kv(tr('peering_desk.possible_transit_buyers'),v.buy):''}${v.end&&v.mo!==null?kv(tr('peering_desk.extra_transit_estimate'),'+'+tr('common.price_mo',{price:fmt$(v.mo)})):''}
  ${v.kv.map(([l,b])=>kv(esc(l),b)).join('')}${v.note.map(x=>`<p class="note">${x}</p>`).join('')}${v.end?`<p class="note">${tr('peering_desk.refused_networks_note')}</p>`:''}
  <div class="btns">${btn(tr('peering_desk.switch'),go[0],go[1],'pink')}${btn(tr('common.cancel'),ta?'taOpen':'closeModal',{},'ghost')}</div>`;}

/* ---------- the card's rows: each a short choice with one line of what it does, its own fold on a phone ---------- */
// The settings a row draws besides its own (the preview names the row a change belongs to).
const TX_POL_IN={ppol:['bar','r'],pni:['pf'],mf:['ms']};
const txSeg=(k,vals,lab,ta,act='txPol')=>`<div class="seg">${vals.map(v=>btn(lab(v),act,ta?{k,v,ta:1}:{k,v},txPolCur(k)===v?'sm':'ghost sm')).join('')}</div>`;
// Where you could found an exchange: your POP with the most eyeballs that may have one.
const txFoundAt=()=>Object.keys(S.pops).filter(c=>!foundIxWhy(c)).sort((a,b)=>CITY[b].P-CITY[a].P||(a<b?-1:1))[0]||null;
const txFoundB=ta=>{const c=txFoundAt();return c?btn(tr('paid_peering.found_one',{city:esc(CITY[c].name)}),ta?'taGo':'focusCity',{city:c},'ghost sm'):'';};
function txPolRows(ta){return Object.keys(TX_POL).filter(k=>TX_POL[k].row).sort((a,b)=>TX_POL[a].o-TX_POL[b].o).map(k=>{const r=TX_POL[k].row(ta);if(!r)return '';
  const ph=isPhone(),open=!ph||!!(UI.fold&&UI.fold['pp_'+k]);
  const t=tr(TX_POL[k].t);return `<div class="pprow">${ph?foldB(`<b>${t}</b> · ${r.s}`,'ppFold',{k},open,'ghost sm pph'):`<div class="nm">${t}</div>`}${open?r.h:''}</div>`;}).join('');}
function txRowIx(ta){const p=ppol(),a=x=>ta?{...x,ta:1}:x,P=S.tx.pp;
  let h=`<div class="seg">${PPOL_TX.map(x=>btn(tr(PPOL_N[x]),'peerPol',a({p:x}),p===x?'sm':'ghost sm')).join('')}</div>`;
  if(p==='mine')h+=`<div class="meta">${tr('paid_peering.reach')}</div>${txSeg('r',[0,1,2],v=>tr(TX_REACH_L[v]),ta)}<p class="meta">${tr(TX_REACH_D[P.r])}</p>`;
  if(p==='selective'||p==='mine'&&P.r===0)h+=`<div class="meta">${tr('peering_desk.refuse_networks_under')}</div><div class="seg">${TX_BAR.map((_,i)=>btn(txBarL(i),'peerPol',a({p,bar:i}),S.tx.bar===i?'sm':'ghost sm')).join('')}</div>`;
  h+=`<p class="meta">${tr(PPOL_TX_D[p])}</p>`;
  if(p==='mine'&&!Object.keys(S.myIx).length)h+=`<p class="note">${tr('paid_peering.no_exchange')}</p>${txFoundB(ta)}`;
  return {s:tr(PPOL_N[p])+(p==='selective'?` · ${txBarL(S.tx.bar)}`:p==='mine'?` · ${tr(TX_REACH_L[P.r])}`:''),h};}
function txRowPni(ta){const P=S.tx.pp;let h=txSeg('pni',TX_PNI,v=>tr(TX_PNI_L[v]),ta);
  if(P.pni==='paid')h+=`<div class="meta">${tr('paid_peering.level')}</div>${txSeg('pf',[0,1,2],i=>tr('common.price_mo',{price:fmt$(txPnif(i))}),ta)}`;
  return {s:tr(TX_PNI_L[P.pni])+(P.pni==='paid'?` · ${tr('common.price_mo',{price:fmt$(txPnif(P.pf))})}`:''),h:h+`<p class="meta">${tr(TX_PNI_D[P.pni])}</p>`};}
function txRowMy(ta){const P=S.tx.pp,n=Object.keys(S.myIx).length;
  if(!n)return {s:tr('paid_peering.none_run_s'),h:`<p class="meta">${tr('paid_peering.none_run')}</p>${txFoundB(ta)}`};
  const pct=v=>new Intl.NumberFormat(LANG,{style:'percent'}).format(v);
  return {s:`${tr(TX_IXL_L[P.mf])} · ${tr(TX_MS_L[P.ms])}`,h:`${txSeg('mf',[0,1,2],v=>tr(TX_IXL_L[v]),ta)}<p class="meta">${tr('paid_peering.mf_d',{p:pct(TX_IXL[P.mf])})}</p>${txSeg('ms',TX_MS,v=>tr(TX_MS_L[v]),ta)}<p class="meta">${tr(TX_MS_D[P.ms])}</p>`};}
function txRowPdb(ta){const on=S.tx.pp.pdb>0,a=x=>ta?{...x,ta:1}:x,fee=tr('common.price_mo',{price:fmt$(TX_PDB)});
  return {s:on?tr('paid_peering.pdb_listed_s'):tr('paid_peering.pdb_off_s'),
    h:`<p class="meta">${on?tr('paid_peering.pdb_on',{date:dateStr(S.tx.pp.pdb),price:fee}):tr('paid_peering.pdb_off')}</p><div class="btns">${on?btn(tr('paid_peering.pdb_cancel'),'txPdb',a({on:0}),'ghost sm'):btn(tr('paid_peering.pdb_sub',{price:fee}),'txPdb',a({on:1}),'sm')}</div>`};}

/* ---------- Let in: an exception from every restrictive setting ---------- */
// Not your customer, not dark to you, no exception yet, and something of your policy holds it back: a session refused,
// terms that charge it, a PNI it stopped using, a notice over price or the policy. Not while its request to peer waits.
function txLetNeed(n){const id=n.id,e=S.tx.m[id],t=S.tx.pp.pni;
  return txRefuses(id)||(t==='paid'||t==='ix')&&txPpAsked(n)||S.pni.some(p=>p.net===id&&'q' in p)||!!e&&e.ga>S.day&&(e.gw==='fee'||e.gw==='push');}
// Let it in: the exception, its PNIs back in use and free of your fee, a notice over price or the policy withdrawn.
function txLetGo(n){const id=n.id,e=S.tx.m[id];S.tx.ovr[id]={k:'peer',d:S.day};for(const p of S.pni)if(p.net===id){delete p.q;delete p.fee;}
  S.tx.dl=S.tx.dl.filter(x=>x.net!==id);if(e&&e.ga>S.day&&(e.gw==='fee'||e.gw==='push'))txGrudgeEnd(id);
  toast(tr('peering_disputes.let_in_done',{net:esc(n.name)}),'good');}

/* ---------- what the panels show ---------- */
// A PNI's row: the fee its network pays you, or the day it stops or stopped using it.
function txPniFeeL(n,p){if(!txOn()||!p)return '';const v={net:esc(n.name)};
  if('q' in p)return `<div class="meta"><b>${p.q<=S.day?tr('paid_peering.unused_since',{...v,date:dateStr(p.q)}):tr('paid_peering.stops_on',{...v,date:dateStr(p.q)})}</b></div>`;
  return p.fee?`<div class="meta">${tr('paid_peering.paid_line',{...v,price:tr('common.price_mo',{price:fmt$(p.fee)})})}</div>`:'';}
/* In a network's panel, under how it sees you: its PNIs' fee or stop, and its options under your terms: what Only on my
   exchange does to it, and whether a PNI on your terms is worth it to it. */
function txPpSees(n,L){if(!txOn())return '';const id=n.id,out=[],ps=S.pni.filter(p=>p.net===id);
  for(const p of ps){const l=txPniFeeL(n,p).replace(/<\/?div[^>]*>/g,'');if(l&&!out.includes(l))out.push(l);}
  if(ppol()==='mine'&&!S.tx.ovr[id]&&txReach(n))out.push(Object.keys(S.myIx).some(x=>ixMember(x,id))?tr('paid_peering.sees_mine_member'):tr('paid_peering.sees_mine'));
  if(L&&!ps.length&&!txCust(id)&&txPpOpen(n)&&txPpCan(n,L)){const P=txPpG(n,L);
    if(P){const v={terms:tr(TX_PNI_L[P.t]),price:tr('common.price_mo',{price:fmt$(Math.round(P.cost))}),v:fmt$(Math.round(P.v))};out.push(P.g>Math.max(0,thrIn(id))?tr('paid_peering.sees_pni_yes',v):tr('paid_peering.sees_pni_no',v));}
    else if(n.type==='t1'&&S.tx.pp.pni==='paid')out.push(tr('paid_peering.sees_t1'));}
  return out.map(x=>'<br>'+x).join('');}
// The networks the policy declined in the last 30 days, newest first, with Let in (Transit Authority).
function txDeclined(){return S.tx.dl.filter(e=>NET[e.net]&&e.d>S.day-TX_DL_D).slice().reverse();}
// What your PNIs earn: the fees paid in use (a dark or unused PNI earns nothing).
// The dashboard's income list (dashRev(), 49-own-exchange-market.js) shows them as their own line.
DASH_REV.pf=N_('paid_peering.ta_income');
const txPfMo=()=>txOn()?S.pni.reduce((a,p)=>a+(p.fee&&pniOn(p)&&txPniUse(p)?p.fee:0),0):0;
const txPdbMo=()=>txListed()?TX_PDB:0;
