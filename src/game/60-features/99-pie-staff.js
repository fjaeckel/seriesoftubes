/* ---------- Pie in the Sky: pie staff (#375) ----------
   A specialist for Pie Control's daily chores, hired once there is a rocket company. Like the intern (95-standing-orders.js)
   they run standing orders once a game day through the same buttons a click would (pieQuote/pieQueue, landing rights at
   pieLicPrice), within the orders' monthly budgets and above the cash floor. Once hired they take the launch order ('pie')
   over from the intern and add one of their own, landing rights ('lic'). Every specialist runs both, at the same price;
   each weighs the circumstances differently:
   - dir, the Launch Director, plans ahead: counts the pies that wear out before the booking window ends, books pads up to
     PST_AHEAD days out as they free up, and flies the heavy rocket's test flights once its research is bought.
   - reg, the Registrar: renews rights PST_LEAD_REG days before they run out (the others: PST_LEAD), and buys rights in
     countries that never had them where a dish or the Ex-Im loan needs them. Refused or suspended rights wait (pieFree).
   - cmp, the Comptroller: launches only while cash stays PST_RES months of the company's running costs above the floor and
     the shelf keeps PST_STOCK pies, insures every launch, holds launches to a crust in a solar storm and everything in safe
     mode, and keeps the Ex-Im covenants clear of trouble: its launch target booked to fly PST_WARN days before the deadline,
     its rights paid and a dish put up in its country.
   No dice: a game without pie staff draws the same random numbers. S.pst: who (null|dir|reg|cmp), hired (day), log. */
const PST_MO=1e6,PST_LOG=12,PST_AHEAD=90,PST_LEAD=30,PST_LEAD_REG=90,PST_RES=3,PST_STOCK=20,PST_WARN=60;
const PST={
 dir:{i:'🚀',n:N_('pst.dir_n'),s:N_('pst.dir_s'),d:N_('pst.dir_d'),g:N_('pst.dir_g')},
 reg:{i:'📜',n:N_('pst.reg_n'),s:N_('pst.reg_s'),d:N_('pst.reg_d'),g:N_('pst.reg_g')},
 cmp:{i:'🧮',n:N_('pst.cmp_n'),s:N_('pst.cmp_s'),d:N_('pst.cmp_d'),g:N_('pst.cmp_g')},
};
const pstNew=()=>({who:null,hired:0,log:[]});
function pstOn(){return !!(S&&S.pst&&S.pst.who&&own(PST,S.pst.who)&&S.pie&&S.pie.co);}
const pstIs=w=>pstOn()&&S.pst.who===w;
const pstCanHire=()=>pieOn()&&!!S.pie&&!!S.pie.co&&rule('clock');
const pstMo=()=>pstOn()?PST_MO:0;
const pstName=long=>pstOn()?tr(long?PST[S.pst.who].n:PST[S.pst.who].s):'';
// A country code of the world map, as a log line names landing rights ("DE").
const pieCcOk=x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x)&&CITIES.some(c=>c.cc===x);
// The launch order is theirs once hired; landing rights only they run. Renewing before the launches: a dish that lost its
// rights gets them back today.
OPSK.pie.pst=1;
OPS.push({k:'lic',i:'📜',pst:1,only:1,cap:250e6,caps:PIE_OPS_CAPS,t:N_('ops.o_lic'),d:N_('ops.o_lic_d'),show:()=>!!S.pie&&!!S.pie.co,
  p:{y:{d:1,v:PIE_LIC_YEARS,l:N_('ops.p_y'),f:v=>trn('pst.years',v)}}});
OPSK.lic=OPS.at(-1);OPS_SAY.lic=N_('ops.l_lic');OPS_SAY.pietest=N_('ops.l_pietest');OPS_SAY.pdish=N_('ops.l_pdish');
OPS_ORDER.splice(OPS_ORDER.indexOf('pie'),0,'lic');
// Pies still flying on day d (wear as pieAlive counts it, from day d's point of view).
function pstLiveAt(cr,d){const c=S.pie.crusts[cr],life=CRUSTS[cr].life,w=life*PIE_WEAR;let n=0;
  for(const k of c.cohorts){const left=life-(d-k.day);n+=left>=w?k.n:left>0?k.n*left/w:0;}return Math.round(n);}
// The Comptroller's reserve: cash after the launch stays this far above the floor, and pies stay on the shelf.
const pstReserve=()=>S.ops.floor+PST_RES*pieMo();
const pstMay=q=>!pstIs('cmp')||pieSand()||S.cash-q.cost>=pstReserve()&&S.pie.stock-q.n>=PST_STOCK;
// Held back: a crust in a solar storm (or out after one), for the Comptroller.
const pstStorm=cr=>pstIs('cmp')&&(!!pieIncOf('piestorm',cr)||S.pie.crusts[cr].down>S.day);
// The Ex-Im launch covenant: pies still to book so the target flies PST_WARN days before its deadline (0: on track).
function pstEximNeed(){const l=pieEximLoan(),q=l&&l.pie;if(!q||q.flown>=q.n||S.day>=q.by)return 0;
  const flying=S.pie.q.filter(L=>!L.test&&L.day<q.by).reduce((a,L)=>a+L.n,0);return Math.max(0,q.n-q.flown-flying);}
// The pie staff's launches (the intern's are in 99-pie-ops.js).
function* pstLaunch(X){const P=S.pie;if(!P||!P.co||!P.fac||!P.pads.length||!pieCanBuild())return;const w=S.pst.who;
  if(w==='cmp'&&P.safe)return;
  const goal=opsP('pie','goal')/100,pick=opsP('pie','rk'),o={ins:w==='cmp'||P.opt.ins,las:P.rd.las},due=S.day+leadDays(PIE_PREP+(w==='dir'?PST_AHEAD:PIE_OPS_AHEAD));
  const rks=pick==='cheap'?Object.keys(ROCKETS):[pick];
  const best=cr=>rks.map(rk=>({rk,q:pieQuote(rk,cr,o)})).filter(x=>x.q.ok&&!x.q.test&&x.q.day<=due&&pstMay(x.q)).sort((a,b)=>a.q.cost/a.q.n-b.q.cost/b.q.n)[0];
  const go=function*(cr,b,k='pie'){if(!X.can('pie',b.q.cost)||!X.pay('pie',()=>{if(!pieSpend(b.q.cost))return false;pieQueue(b.rk,cr,b.q,o);return true;}))return false;
    // A booked launch changes no route: no recompute for it.
    const dt=X.dirty;X.did(k,cr);X.dirty=dt;yield;return true;};
  // The Director counts what will have worn out by the end of the window, the others what flies today.
  const have=cr=>(w==='dir'?pstLiveAt(cr,due):pieLive(cr))+P.crusts[cr].queued;
  const crs=pieOpsCrusts().filter(cr=>!pstStorm(cr));
  for(const cr of crs)for(let i=0;i<PIE_OPS_MAX&&have(cr)<CRUSTS[cr].full*goal;i++){const b=best(cr);if(!b||!(yield* go(cr,b)))break;}
  // The Comptroller books the Ex-Im target early, over the goal if need be (the crusts in use, else Shortcrust).
  if(w==='cmp')for(const cr of crs.length?crs:['short'].filter(x=>!pstStorm(x)))for(let i=0;i<PIE_OPS_MAX&&pstEximNeed()>0;i++){const b=best(cr);if(!b||!(yield* go(cr,b)))break;}
  // The Director flies the heavy rocket's test flights once its research is bought and a rocket is wanted: one at a time.
  if(w==='dir'&&P.rd.heavy&&(pick==='cheap'||pick==='heavy')&&pieTests()<PIE_HEAVY_TESTS&&!P.q.some(L=>L.test)){
    const cr=crs[0]||'short',q=pieQuote('heavy',cr,o);if(q.ok&&q.test)yield* go(cr,{rk:'heavy',q},'pietest');}}
// Rights renewed before they run out, in whole years; countries that never had rights only by the Registrar (or the
// Comptroller for the Ex-Im country). Never where a spat refused or suspended them: they wait until it ends.
function* pstLic(X){const P=S.pie;if(!P||!P.co||!pieCanBuild())return;const w=S.pst.who,y=opsP('lic','y'),lead=w==='reg'?PST_LEAD_REG:PST_LEAD,l=pieEximLoan(),ex=l&&l.pie?l.pie.cc:null;
  const need=new Set(P.dishes.filter(x=>S.pops[x.city]).map(x=>CITY[x.city].cc));if(ex&&w!=='dir')need.add(ex);
  for(const cc of [...need].sort()){if(!pieFree(cc))continue;const L=P.lic[cc];
    if(!L&&w!=='reg'&&!(w==='cmp'&&cc===ex))continue;
    if(L&&L.state==='ok'&&L.until-S.day>lead)continue;
    const n=pieLicYears(cc,y),cost=n*pieLicPrice(cc);if(!n||!X.can('lic',cost))continue;
    if(X.pay('lic',()=>{if(!pieSpend(cost))return false;pieLicAdd(cc,n);return true;})){X.did('lic',cc);yield;}}
  // The Comptroller keeps a dish in the Ex-Im country: the cheapest, at the first POP there.
  if(w==='cmp'&&l&&!pieEximDishOk(l)){const c=pieDishFree(ex).sort()[0];if(c&&X.can('lic',pieDishPrice())&&X.pay('lic',()=>pieDishAdd(c)===true)){X.did('pdish',c);yield;}}}
OPS_RUN.lic=function*(X){if(OPS_WHO==='pst')yield* pstLic(X);};
{const intern=OPS_RUN.pie;OPS_RUN.pie=function*(X){if(OPS_WHO==='pst')yield* pstLaunch(X);else yield* intern(X);};}
// Their day, after the intern's and the optical team's: their orders, and a line in their log.
function* pstRun(d){if(!pstOn())return;const T=S.pst;opsMonth(d);
  const X=opsShift();yield* opsOrders(OPS_ORDER.filter(k=>opsPst(k)&&opsUse(k)),X,'pst');
  if(X.dirty)yield;
  const e={d,r:[]};for(const [k,x] of X.r)e.r.push([k,x.n,x.w]);if(X.broke.size)e.r.push(['broke',X.broke.size,[...X.broke]]);
  if(X.up)e.up=Math.round(X.up);if(Math.round(X.mo))e.mo=Math.round(X.mo);
  if(e.r.length){T.log.unshift(e);T.log.length=Math.min(T.log.length,PST_LOG);}}
const pstLine=e=>{const name=pstName(),parts=e.r.map(([k,n,w])=>trn(OPS_SAY[k],n,{where:w.map(x=>opsWhere(x,k)).join(', ')}));
  return (parts.length?tr('ops.l_line',{name,list:parts.join(', ')}):tr('ops.l_quiet',{name}))+opsPaid(e);};
// Saves are untrusted: a known specialist only with a company to work for, log lines from the known jobs and places.
function pstFix(s){const o=s.pst&&typeof s.pst==='object'&&!Array.isArray(s.pst)?s.pst:{},n=pstNew();
  n.who=typeof o.who==='string'&&own(PST,o.who)&&s.pie&&s.pie.co?o.who:null;n.hired=int(o.hired,0,1e7,0);
  if(Array.isArray(o.log))n.log=o.log.filter(e=>e&&typeof e==='object'&&Array.isArray(e.r)).map(e=>{
    const r=e.r.filter(x=>Array.isArray(x)&&own(OPS_SAY,x[0])&&Array.isArray(x[2])).map(x=>[x[0],int(x[1],1,1e6,1),x[2].filter(opsWhereOk).slice(0,3)]).slice(0,16);
    const up=int(e.up,0,1e12,0),mo=int(e.mo,-1e9,1e9,0);return r.length?{d:int(e.d,0,1e7,0),r,...(up?{up}:{}),...(mo?{mo}:{})}:null;}).filter(Boolean).slice(0,PST_LOG);
  s.pst=n;}
