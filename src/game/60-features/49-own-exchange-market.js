/* ---------- Wholesale: your own exchange as a market ----------
   An exchange of yours next to a city's public one is a rival exchange (city~you, 22-rival-ix.js, in every game). In
   a Wholesale game the rules here run it instead of that file's slow trickle: networks join and leave it
   at their monthly decision on its price against what it is worth to them, you price it as a level (S.tx.pp.mf) and a
   style (S.tx.pp.ms: the list, or DE-KICKS style), and a public exchange that loses members to yours cuts its port price
   (S.tx.ixw). On an exchange of yours: j the day each member joined, lv the day a network left (kept a year), dk DE-KICKS
   style's harmonisation and add-ons. A classic game keeps its own exchange as it was (members drawn by chance, MYIX_FEE
   each, nobody leaving). Everything asks txOn() first and draws no Math.random. */
// A peered Gbps is worth TX_PEERV times what its transit costs a network;
// a member stays at least TX_IXSTAY days; every TX_IXW_N members a public exchange loses to yours in a year cut it a step.
const TX_PEERV=3,TX_IXSTAY=90,TX_IXW_N=3;
// DE-KICKS style: a month with add-ons, and a harmonisation, cost every member some mood.
Object.assign(TX_MOOD,{dk:-2,harm:-5});

/* ---------- the going rate and the member price ---------- */
/* The cheapest public exchange in city c for a port of tier t: its list price there with its cuts (ixMul()), without a
   remote fee and without DE-KICKS's personal quote to you (that is your price, not its list). Where c has no public
   exchange, the port ladder (a 100G port is MYIX_FEE). */
function goRate(c,t){const l=ixStatic(c);if(!l.length)return PORT[t].ix;let v=Infinity;
  for(const x of l){const X=XIXM[x];v=Math.min(v,X&&t<=(X.freeTo??-1)?0:Math.round(PORT[t].ix*ixMul(x)));}return v;}
/* A member's port in city c for g Gbps, the traffic it exchanges there (txIxG()): the cheapest at the going rate of
   one port size, or a LAG of up to LAG_MAX of them, that takes it (at least one 10G port). [tier, ports, $ a month]:
   without LAGs a little more traffic than a port would jump to the next size and its whole price. */
function txIxPort(c,g){let b=null;for(let t=0;t<PORT.length;t++){const k=Math.max(1,Math.ceil(g/PORT[t].g-1e-9));if(k>LAG_MAX)continue;
  const v=k*goRate(c,t);if(!b||v<b[2])b=[t,k,v];}return b||[PORT.length-1,LAG_MAX,LAG_MAX*goRate(c,PORT.length-1)];}
const txIxPortN=([t,k])=>(k>1?k+'×':'')+PORT[t].n;
// DE-KICKS style's personal quote: the bigger the member, the more it pays.
const dkq=n=>0.95+0.45*Math.min(1,(n.share||0)/0.03);
/* What network id pays a month at x, or would pay to join: the level times the going rate for its port. DE-KICKS style
   adds the harmonisation and its quote (never under the list bill) and every add-on. */
/* An older save's member keeps the flat MYIX_FEE and stays, as in a classic game, until you first move the price off
   market at the list (f on the exchange, set when the save is first loaded; a member without a join day is one too). */
const myIxFlat=(M,id)=>S.tx.pp.mf===1&&S.tx.pp.ms==='list'&&M.members.includes(id)&&(!(M.j&&id in M.j)||!!M.f&&M.f.includes(id));
function txIxBill(id,x,G){const n=NET[id],M=S.myIx[x],P=S.tx.pp;if(!n||!M)return 0;if(myIxFlat(M,id))return MYIX_FEE;const g=txIxPort(ixCity(x),G??txIxG(n,x))[2],l=Math.round(TX_IXL[P.mf]*g);
  if(P.ms!=='dk')return l;const k=M.dk||{h:1,add:[]};return Math.max(l,Math.round(TX_IXL[P.mf]*g*k.h*dkq(n)))+k.add.reduce((a,b)=>a+b.mo,0);}
/* Every exchange's members' bills, once a day and setting; a join, a leave, a cut or a DE-KICKS change starts over
   (myIxBust()). v: each member's bill, t: their sum. */
let MYIXB=null,MYIXS=null;
function myIxBills(x){const P=S.tx.pp,k=P.mf+P.ms,M=S.myIx[x];if(!MYIXB||MYIXB.s!==S||MYIXB.d!==S.day||MYIXB.k!==k)MYIXB={s:S,d:S.day,k,m:{}};
  let b=MYIXB.m[x];if(b&&b.n===M.members.length)return b;b={n:M.members.length,v:{},t:0};
  for(const id of M.members){const v=txIxBill(id,x);b.v[id]=v;b.t+=v;}return MYIXB.m[x]=b;}
function myIxBust(){MYIXB=null;MYIXS=null;}
// The month's member income: compute()'s V.ix in a Wholesale game.
function myIxIncome(){let v=0;for(const x in S.myIx)v+=myIxBills(x).t;return v;}

/* ---------- members by ledger ---------- */
// Who could join x: myIxCands()'s rule (in the city or its region, never a Tier 1), not merged away.
const txIxCan=(n,x)=>{const c=ixCity(x);return n.type!=='t1'&&!n.fed&&!merged(n.id)&&(n.pops.includes(c)||n.pops.some(p=>CITY[p].reg===CITY[c].reg));};
const myIxRoom=x=>S.myIx[x].members.length<myFab(x).max;
// It joins when the worth beats the bill by more than it needs to come (thrIn()), and leaves when the bill beats the
// worth by more than it needs to go (thrOut()); never at a loss, never while it gains, so nobody joins and leaves at once.
const txIxIn=(o,id)=>o.g>Math.max(0,thrIn(id)),txIxGo=(o,id)=>-o.g>Math.max(0,thrOut(id));
/* The share of all traffic that x's members are, leaving out those n already meets on a public exchange in the city
   (and n itself), kept per exchange, public exchanges n is on, and day. */
function txIxSh(n,x){const pub=ixStatic(ixCity(x)).filter(p=>ixMember(p,n.id)),k=x+'|'+pub.join(',');
  if(!MYIXS||MYIXS.s!==S||MYIXS.d!==S.day)MYIXS={s:S,d:S.day,m:{}};let v=MYIXS.m[k];
  if(v===undefined){v=0;for(const m of S.myIx[x].members)if(!pub.some(p=>ixMember(p,m)))v+=NSH[m]||0;MYIXS.m[k]=v;}
  return !pub.length&&ixMember(x,n.id)?Math.max(0,v-(NSH[n.id]||0)):v;}
// Where it reaches you for free today: a PNI in use ('pni') and every exchange with a session.
function txIxFree(id){const o=[];if(S.pni.some(p=>p.net===id&&pniOn(p)&&!(p.q<=S.day)))o.push('pni');for(const k in S.ixp)if(ixSesHas(k,id))o.push(k);return o;}
/* The Gbps n would exchange at x: with you, when you would peer with it there and it reaches you nowhere else for free
   (free: txIxFree()), and with the members it meets only there; never more than it needs. Its port is sized by it: a
   member buys a port for what it exchanges, not for its whole transit. */
function txIxG(n,x,free){const id=n.id,bw=txBwAt(n);free=free||txIxFree(id);
  const me=(n.pol==='open'||n.pol==='selective')&&!txRefuses(id,x)&&free.every(k=>k===x)?(R&&R.demTo[id])||0:0;
  return Math.min(bw,me+bw*txIxSh(n,x));}
// What x is worth to n a month and its gain, (worth − bill) over what its traffic costs it (L its ledger).
function txIxGain(n,x,L,free){if(!L||!(L.pay>0)||!(L.bw>0))return null;const g=txIxG(n,x,free),V=L.pay*TX_PEERV*g,bill=txIxBill(n.id,x,g),pb=L.pay*L.bw;
  return {x,V,bill,pb,g:(V-bill)/pb};}
// The ledger's ix: the best exchange of yours with room that it could join, or null.
function txIxBest(n,L){if(!txOn()||!R)return null;let b=null,free=null;
  for(const x in S.myIx){if(S.myIx[x].members.includes(n.id)||!myIxRoom(x)||!txIxCan(n,x))continue;
    const o=txIxGain(n,x,L,free||(free=txIxFree(n.id)));if(o&&(!b||o.g>b.g))b=o;}return b;}
// For txLedger() (45-net-ledger.js): the ledger with ix and its gain.
function txLedgerIx(n,L){if(!S.myIx||!Object.keys(S.myIx).length)return L;const o=txIxBest(n,L);L.ix=o;L.g.ix=o?o.g:null;return L;}
/* For the policy card's preview: the networks that would join x at member level mf, most eager first, as many as its
   fabric has room for. */
function ixWouldJoin(x,mf=S.tx.pp.mf){if(!txOn()||!S.myIx[x]||!R)return [];const P=S.tx.pp,was=P.mf;P.mf=mf;myIxBust();
  try{const M=S.myIx[x],o=[];for(const n of NETS){const id=n.id;if(M.members.includes(id)||!txIxCan(n,x))continue;
      const L=txLedger(n),g=L&&txIxGain(n,x,L);if(g&&txIxIn(g,id))o.push([id,g.g]);}
    return o.sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).slice(0,Math.max(0,myFab(x).max-M.members.length)).map(a=>a[0]);}
  finally{P.mf=was;myIxBust();}}
// The members of x that find it too dear at level mf and style ms: they leave at their next decision once their stay is over.
function ixWouldLeave(x,mf=S.tx.pp.mf,ms=S.tx.pp.ms){if(!txOn()||!S.myIx[x]||!R)return [];const P=S.tx.pp,w=[P.mf,P.ms];P.mf=mf;P.ms=ms;myIxBust();
  try{const M=S.myIx[x];return M.members.filter(id=>{const n=NET[id],L=n&&!myIxFlat(M,id)&&txLedger(n),g=L&&txIxGain(n,x,L);return !!g&&txIxGo(g,id);});}
  finally{[P.mf,P.ms]=w;myIxBust();}}

// The preview's members line at level mf and style ms over every exchange of yours: networks that would join, members
// that would leave, and the month's member income now (mo0) and at those settings for the members that stay (mo1).
function ixPrevMembers(mf=S.tx.pp.mf,ms=S.tx.pp.ms){if(!txOn()||!R||!Object.keys(S.myIx).length)return null;const X=Object.keys(S.myIx),P=S.tx.pp,mo0=myIxIncome();
  let won=0,lost=0,mo1=0;for(const x of X){won+=ixWouldJoin(x,mf).length;const l=ixWouldLeave(x,mf,ms);lost+=l.length;
    const w=[P.mf,P.ms];P.mf=mf;P.ms=ms;myIxBust();try{const b=myIxBills(x);for(const id in b.v)if(!l.includes(id))mo1+=b.v[id];}finally{[P.mf,P.ms]=w;myIxBust();}}
  return {won,lost,mo0,mo1};}

/* ---------- the month: joins and leaves at each network's own day ---------- */
// Every network that could ever join, by its day of the month (txCands()'s slot), once per game and salt.
let MYIXL=null;
function myIxSlots(){const k=txSalt();if(MYIXL&&MYIXL.s===S&&MYIXL.k===k)return MYIXL.b;const b=Array.from({length:TX_SLOT},()=>[]);
  for(const n of NETS)if(!n.fed&&n.type!=='t1')b[(TX_SLOT-txH(n.id,'slot')%TX_SLOT)%TX_SLOT].push(n);MYIXL={s:S,k,b};return b;}
// From txDay(), after the networks' own decisions: public exchanges' cuts ease, DE-KICKS style's extras, the day's networks.
function myIxDay(d){if(!txOn())return;txIxwDay(d);const X=Object.keys(S.myIx);if(!X.length)return;
  if(S.tx.pp.mf!==1||S.tx.pp.ms!=='list')for(const x of X){const M=S.myIx[x];if(M.f){delete M.f;myIxBust();}}
  for(const x of X)myIxDk(x,d);for(const n of myIxSlots()[d%TX_SLOT])myIxMonth(n,d);}
// One network's month: as a member it may leave (after its stay), and it may join the best exchange of yours with room.
// While a request or an offer of its own waits for your answer it joins nothing.
function myIxMonth(n,d){const id=n.id;if(merged(id))return;const X=Object.keys(S.myIx),mem=X.filter(x=>S.myIx[x].members.includes(id));
  if(!mem.length&&!X.some(x=>txIxCan(n,x)))return;const L=txLedger(n);if(!L)return;const free=txIxFree(id);
  for(const x of mem){const M=S.myIx[x],k=M.dk;if(S.tx.pp.ms==='dk'&&k&&k.add.length)txMood(id,'dk',k.add.length);
    if(d-((M.j&&M.j[id])??d)<TX_IXSTAY||myIxFlat(M,id))continue;const o=txIxGain(n,x,L,free);if(o&&txIxGo(o,id))myIxLeave(n,x,o,d);}
  // One that joined an exchange of yours today (txChoose() may take ix as its best option) joins no second one, and a
  // network the monthly driver visits (txCands(), txCandOf()) joins only through txChoose(): one decider.
  if(txCandOf(n)||txAskOf(id)||S.offers.some(o=>o.net===id)||X.some(x=>S.myIx[x].j&&S.myIx[x].j[id]===d))return;const o=txIxBest(n,L);if(o&&txIxIn(o,id))myIxJoin(n,o.x,d);}
function myIxJoin(n,x,d){const M=S.myIx[x],id=n.id;txIxLoss(x,id,d);M.members.push(id);(M.j||(M.j={}))[id]=d;if(M.lv)delete M.lv[id];myIxBust();
  ntc('peer',tr('own_ix_market.joined',{net:esc(n.name),ix:esc(M.name),price:fmt$(myIxBills(x).v[id]||0)}),'good',[{l:tr('common.show_me'),act:'focusCity',args:{city:ixCity(x)}}]);}
/* A member leaves, saying why: nothing it does not meet elsewhere, the DE-KICKS bill (at the list price it would have
   stayed), or too dear. Its leaving day is kept a year (a quick return is no loss for the public exchange). */
function myIxLeave(n,x,o,d){const M=S.myIx[x],id=n.id,P=S.tx.pp;M.members=M.members.filter(y=>y!==id);if(M.j){delete M.j[id];if(!M.members.length)delete M.j;}(M.lv||(M.lv={}))[id]=d;myIxBust();
  const list=Math.round(TX_IXL[P.mf]*txIxPort(ixCity(x),txIxG(n,x))[2]),why=!(o.V>0)?'none':P.ms==='dk'&&!txIxGo({g:(o.V-list)/o.pb},id)?'dk':'dear',
    v={net:esc(n.name),ix:esc(M.name),price:fmt$(o.bill)};
  toast(why==='none'?tr('own_ix_market.left_none',v):why==='dk'?tr('own_ix_market.left_dk',v):tr('own_ix_market.left_dear',v),'warn',[{l:tr('common.show_me'),act:'focusCity',args:{city:ixCity(x)}}]);}

/* ---------- DE-KICKS style: harmonisation and add-ons by hash; back to the list drops them ---------- */
function myIxDk(x,d){const M=S.myIx[x];if(S.tx.pp.ms!=='dk'){if(M.dk){delete M.dk;myIxBust();}return;}const k=M.dk||(M.dk={h:1,add:[]}),v={ix:esc(M.name)};
  // Once a year on the exchange's own day, up to TX_DKH_MAX.
  if(d%365===txH(x,'dkh')%365&&k.h<TX_DKH_MAX){const was=k.h;k.h=Math.round(Math.min(TX_DKH_MAX,was*(1.08+0.07*(txH(x+'|'+d,'dkh')%1000)/1000))*1000)/1000;myIxBust();
    for(const id of M.members)txMood(id,'harm');toast(tr('own_ix_market.dk_harm',{...v,p:Math.round((k.h/was-1)*100)}),'good');}
  // At most three add-ons, one on average every 150 days, $300–1,500 a month on every member's bill.
  if(k.add.length<3&&txH(x+'|'+d,'dka')%150===0){const l=DK_ADDONS.filter(a=>!k.add.some(b=>b.n===a[0]));if(!l.length)return;
    const a=l[txH(x+'|'+d,'dkn')%l.length],mo=300+txH(x+'|'+d,'dkm')%25*50;k.add.push({n:a[0],mo,d});myIxBust();
    toast(tr('own_ix_market.dk_addon',{...v,addon:esc(a[0]),blurb:esc(a[1]),price:fmt$(mo)}),'good');}}

/* ---------- the public exchange answers ---------- */
// The deeper of the classic price war's cut (S.ixCut) and a Wholesale cut against your exchange (S.tx.ixw), never both.
function ixCutMul(x){const c=(S&&S.ixCut&&S.ixCut[x])||1,e=S&&S.tx&&S.tx.ixw&&S.tx.ixw[x];return e&&e.p>0&&txOn()?Math.min(c,1-e.p):c;}
/* A network joins your exchange in its city from public ones there: each it is on counts a loss, unless it left yours
   there less than a year before (a churn would fake a fight). Every TX_IXW_N-th deepens the cut a step, as a seller's. */
function txIxLoss(x,id,d){const M=S.myIx[x];if(M.lv&&d-M.lv[id]<TX_WAR_HOLD)return;const W=S.tx.ixw;
  for(const p of ixStatic(ixCity(x))){if(!ixMember(p,id))continue;const e=W[p]||(W[p]={n:0,d,p:0}),was=e.p;e.n=Math.min(99,e.n+1);e.d=d;
    if(e.n%TX_IXW_N||was>=TX_WAR_MAX)continue;e.p=Math.round(Math.min(TX_WAR_MAX,was+TX_WAR_STEP)*100)/100;myIxBust();txIxwSay(p,e.p,was);}}
// A year with no loss ends the count and eases the cut a step; an entry with neither is dropped (as txWarDay()).
function txIxwDay(d){const W=S.tx.ixw;for(const k in W){const e=W[k];if(d-e.d<TX_WAR_HOLD)continue;const was=e.p;e.n=0;
  if(was>0){e.p=Math.round(Math.max(0,was-TX_WAR_STEP)*100)/100;e.d=d;myIxBust();}if(!(e.p>0))delete W[k];if(was>0)txIxwSay(k,e.p,was);}}
// In the log, with the way to the city. DE-KICKS calls its cut a loyalty discount.
function txIxwSay(x,p,was){const c=ixCity(x),v={ix:esc(ixName(x)),city:esc(CITY[c].name),p:Math.round(p*100)},go=[{l:tr('common.show_me'),act:'focusCity',args:{city:c}}];
  if(p>was)toast(isDk(x)?tr('own_ix_market.cut_dk',v):was>0?tr('own_ix_market.cut_deeper',v):tr('own_ix_market.cut_new',v),'warn',go);
  else toast(p>0?tr('own_ix_market.cut_eased',v):tr('own_ix_market.cut_ended',v),'good',go);}
// A public exchange's running cut against yours, one line (its panel and Transit Authority).
function ixwLine(x){const e=txOn()&&S.tx.ixw[x];return e&&e.p>0?`<p class="note">📉 ${tr('own_ix_market.cut_line',{ix:esc(ixName(x)),p:Math.round(e.p*100),date:dateStr(e.d)})}</p>`:'';}

/* ---------- shown: the exchange's panel, Transit Authority, the money ---------- */
const MYIX_LV=[N_('own_ix_market.lv_cheap'),N_('own_ix_market.lv_market'),N_('own_ix_market.lv_premium')],myIxLvL=i=>tr(MYIX_LV[i]);
// Your exchange's panel, under its members line: the price, the going rate beside a public exchange, DE-KICKS style's
// extras, and why nobody joins a full fabric.
function myIxPanel(x){const M=S.myIx[x],P=S.tx.pp,c=ixCity(x),k=P.ms==='dk'&&M.dk,m=x=>`<div class="meta">${x}</div>`;
  let h=m(tr('own_ix_market.price_line',{lv:myIxLvL(P.mf),pct:Math.round(TX_IXL[P.mf]*100),style:P.ms==='dk'?tr('own_ix_market.style_dk'):tr('own_ix_market.style_list')}))
    +m((v=>ixStatic(c).length?tr('own_ix_market.rate_pub',v):tr('own_ix_market.rate_none',v))({a:fmt$(goRate(c,0)),b:fmt$(goRate(c,1))}));
  if(k)h+=m(tr('own_ix_market.dk_line',{p:Math.round((k.h-1)*100)}))+k.add.map(a=>m(`${esc(a.n)} <span class="tag paid">${tr('common.auto_enrolled')}</span> · ${tr('common.price_mo',{price:fmt$(a.mo)})}`)).join('');
  if(!myIxRoom(x))h+=`<p class="why">${tr('own_ix_market.full')}</p>`;
  return h+`<div class="btns">${btn(tr('own_ix_market.set_price'),'taOpen',{},'ghost sm')}</div>`;}
// A member's row in that panel: its port, its bill and since when, and whether it finds the exchange too dear.
// Does member id find x too dear (it leaves at its next decision once its stay is over)?
function myIxDear(x,id){const n=NET[id],M=S.myIx[x],L=n&&M&&!myIxFlat(M,id)&&txLedger(n),g=L&&txIxGain(n,x,L);return !!g&&txIxGo(g,id);}
// The panel's member list (Wholesale): those that find it too dear first, then the biggest bills, so leavers show unfolded.
const myIxOrder=(x,ids)=>{const b=myIxBills(x).v;return ids.map(id=>[id,myIxDear(x,id)?0:1,b[id]||0]).sort((p,q)=>p[1]-q[1]||q[2]-p[2]||(p[0]<q[0]?-1:1)).map(r=>r[0]);};
function myIxRowMeta(x,id){if(!txOn()||!S.myIx[x])return '';const n=NET[id],M=S.myIx[x],j=M.j&&M.j[id];
  return `<div class="meta">${tr('own_ix_market.member_row',{port:txIxPortN(txIxPort(ixCity(x),txIxG(n,x))),price:fmt$(myIxBills(x).v[id]||0),date:dateStr(j??S.day)})}${myIxDear(x,id)?` <span class="tag restrictive">${tr('own_ix_market.too_dear')}</span>`:''}</div>`;}
// Transit Authority: your exchanges with their members and income, and the public exchanges cutting against them.
function taIx(){const X=Object.keys(S.myIx),W=Object.keys(S.tx.ixw).filter(k=>S.tx.ixw[k].p>0&&txPubIx(k));if(!X.length&&!W.length)return '';
  let h=`<div class="panel2 ta-ix"><h3>🔀 ${tr('own_ix_market.ta_t')}</h3>`;
  if(X.length)h+=`<p class="meta" style="margin-top:0">${tr('own_ix_market.ta_d',{price:fmt$(myIxIncome()),lv:myIxLvL(S.tx.pp.mf)})}</p>`+X.map(x=>{const M=S.myIx[x];
    return `<div class="row ta-w"><div class="grow"><div class="nm">${esc(M.name)}</div><div class="meta">${tr('link_panels.n_of_up_to_max_price',{n:M.members.length,max:myFab(x).max,price:fmt$(myIxBills(x).t)})}</div></div>${btn(tr('common.go_there'),'taGo',{city:ixCity(x)},'ghost sm')}</div>`;}).join('');
  return h+W.map(ixwLine).join('')+'</div>';}
/* The dashboard's income list (Wholesale): every revenue line of compute() with transit customers apart from other
   business, and the members of your exchanges. Other features add their line to DASH_REV. */
const DASH_REV={eyeballs:N_('dashboard.rev_eyeballs'),business:N_('common.business_customers'),tcust:N_('dashboard.rev_transit'),ix:N_('dashboard.rev_ix'),grant:N_('dashboard.rev_grants'),gov:N_('dashboard.rev_grants')};
function dashRev(){if(!txOn())return '';const V={...R.rev},t=txCusts().reduce((a,b)=>a+bizMo(b),0);if(t>0){V.tcust=t;V.business=Math.max(0,(V.business||0)-t);}
  const o={};for(const [k,v] of Object.entries(V))if(v>0){const l=DASH_REV[k]||N_('dashboard.rev_other');o[l]=(o[l]||0)+v;}
  return `<h3 style="margin-top:8px">${tr('dashboard.where_the_money_comes_from')}</h3>`+Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([l,v])=>`<div class="kv"><span>${tr(l)}</span><b>${tr('common.price_mo',{price:fmt$(v)})}</b></div>`).join('');}
