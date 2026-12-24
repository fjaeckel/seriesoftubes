/* ---------- CapAIcity: the capacity planner that runs on GPUs ----------
   A hire, from Backbone of backbones (level 10) on, and a tad expensive: a base fee plus tokens for every POP it has to think about. It
   reads what the game already knows and says it with great confidence:
   - Forecast: when each link, port and router fills up. The growth is a least-squares fit of the log of your daily
     demand (S.hist) over the model's last fit days, applied to what each one carries tonight; the fit's R² is its
     confidence. Each row has a fix it ships in one tap (the button a player would press).
   - Customers: what each pays a month against what carrying its traffic costs, at your average cost per Gbps
     served. The best payers and the money pits.
   - Services: the same per kind of customer, and home broadband.
   And it hallucinates: in one week out of a few (the model's hal) it adds a link or port that is nowhere near full, "full in a few
   weeks", at 99% confidence. What it says right now on the row is still the real number, so a player who reads it
   catches it. Shipping it buys capacity nobody needs. Worked out when the sheet or the card draws, once per routing
   result; never in the day loop. Every roll is a hash, so a game without it keeps its random stream.
   Three models, each a base fee plus tokens per POP: Nano only forecasts (two months ahead, from three weeks of history,
   and makes things up every other week); Pro sees six months, ranks customers and services and ships fixes; Ultra Max
   sees a year from four months of history and rarely makes anything up.
   S.cai: m (the model, or null), hired (the day). */
const CAI_M={
 nano:{i:'🐣',n:N_('cai.m_nano'),d:N_('cai.m_nano_d'),id:'nano-1b-q4',mo:150000,pop:5000,fit:21,days:60,rows:4,hal:2,cust:false,ship:false},
 pro:{i:'🤖',n:N_('cai.m_pro'),d:N_('cai.m_pro_d'),id:'4o-turbo-mini-max',mo:350000,pop:12000,fit:60,days:180,rows:8,hal:3,cust:true,ship:true},
 max:{i:'🧠',n:N_('cai.m_max'),d:N_('cai.m_max_d'),id:'ultra-405b-reasoning',mo:900000,pop:30000,fit:120,days:365,rows:12,hal:8,cust:true,ship:true},
};
const CAI_LV=10,CAI_MIN=14,CAI_FULL=0.9;
const caiNew=()=>({m:null,hired:-1});
const caiOn=()=>!!(S&&S.cai&&own(CAI_M,S.cai.m));
const caiM=()=>caiOn()?CAI_M[S.cai.m]:null;
const caiCanHire=()=>glassLvl()>=CAI_LV;
const caiPrice=m=>CAI_M[m].mo+CAI_M[m].pop*Object.keys(S.pops).length;
const caiMo=()=>caiOn()?caiPrice(S.cai.m):0;
const caiR=q=>(hstr(((S&&S.asn)||0)+'|cai|'+q)%100000)/100000;
// Daily growth of demand (a fraction a day) and how well a straight line fits its log (0..1); null with too little history.
function caiGrowth(fit){const H=(S.hist||[]).filter(r=>r.dem>0).slice(-fit);if(H.length<CAI_MIN)return null;
  const n=H.length,xs=H.map(r=>r.d),ys=H.map(r=>Math.log(r.dem)),mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n;
  let sxy=0,sxx=0,syy=0;for(let i=0;i<n;i++){const dx=xs[i]-mx,dy=ys[i]-my;sxy+=dx*dy;sxx+=dx*dx;syy+=dy*dy;}
  if(!(sxx>0))return null;const b=sxy/sxx,r2=syy>0?sxy*sxy/(sxx*syy):1;
  return {rate:clamp(Math.exp(b)-1,-0.02,0.05),r2:clamp(r2,0,1),n};}
// Everything that fills up: {k (l link, t transit, ix exchange port, p PNI, r routers), id, city, lab, u (how full now)}.
function caiThings(){const out=[];
  for(const l of S.links){if(linkDown(l)||l.ready>S.day)continue;const c=capOf(l);if(!(c>0))continue;out.push({k:'l',id:l.id,city:l.a,lab:`${CITY[l.a].name} ⇄ ${CITY[l.b].name} · ${capName(l)}`,u:((R.load&&R.load[l.id])||0)/c});}
  for(const t of S.transit){if(t.down>S.day)continue;out.push({k:'t',id:t.id,city:t.city,lab:`${CITY[t.city].name} · ${tr('hot_ports_and_rank.net_transit_lag',{net:NET[t.net].name,lag:lagName(t.tier,t.n)})}`,u:(R.useT[t.id]||0)/lagCap(PORT[t.tier].g,t.n)});}
  for(const x in S.ixp){const c=ixCap(x);if(!c)continue;out.push({k:'ix',id:x,city:ixCity(x),lab:`${CITY[ixCity(x)].name} · ${tr('common.port_port',{port:ixName(x)})}`,u:(R.useIx[x]||0)/c});}
  for(const p of S.pni){if(!pniOn(p))continue;out.push({k:'p',id:p.id,city:p.city,lab:`${CITY[p.city].name} · ${tr('common.pni_with_net',{net:NET[p.net].name})}`,u:(R.usePni[p.id]||0)/lagCap(pniG(p),p.n)});}
  for(const c in S.pops){const cap=R.nodeCap[c];if(!cap)continue;out.push({k:'r',id:c,city:c,lab:`${CITY[c].name} · ${tr('common.routers')}`,u:(R.nodeLoad[c]||0)/cap});}
  return out;}
// The fix a row ships: the same action as the button a player would press, or null where it takes a decision (dark
// fiber, a fabric) and the row only offers Inspect.
function caiFix(x){
  if(x.k==='l'){const l=S.links.find(q=>q.id===x.id);return l&&l.kind==='wave'&&LT[l.tier+1]?{act:'upLink',args:{id:l.id,tier:l.tier+1},w:LT[l.tier+1].n}:null;}
  if(x.k==='t'){const t=S.transit.find(q=>q.id===x.id);return t&&(t.n||1)<LAG_MAX?{act:'lagT',args:{id:t.id,d:1},w:'+1×'+PORT[t.tier].n}:null;}
  if(x.k==='ix')return S.myIx[x.id]||!S.pops[ixCity(x.id)]||((S.ixn||{})[x.id]||1)>=LAG_MAX?null:{act:'lagIx',args:{city:x.id,d:1},w:'+1×'+PORT[S.ixp[x.id]].n};
  if(x.k==='p'){const p=S.pni.find(q=>q.id===x.id);return p&&!p.up&&(p.n||1)<pniLagMax(p.city)?{act:'lagP',args:{id:p.id,d:1},w:'+1×'+PORT[p.tier].n}:null;}
  if(x.k==='r'){const p=S.pops[x.id];return p&&(p.routers||1)<rMax(x.id)?{act:'addRouter',args:{city:x.id},w:'+1'}:null;}
  return null;}
/* The forecast: what reaches CAI_FULL within the model's days at today's growth, soonest first, at most its rows; and in one
   week out of the model's hal, one thing that will not (h: true), slotted in among them at 99%. {g (caiGrowth), rows}. */
let CAI_C=null;
function caiForecast(){const M=caiM()||CAI_M.pro;if(CAI_C&&CAI_C.R===R&&CAI_C.s===S&&CAI_C.d===S.day&&CAI_C.M===M)return CAI_C.v;
  const g=caiGrowth(M.fit),rows=[];
  if(g){const all=caiThings();
    for(const x of all){const days=x.u>=CAI_FULL?0:g.rate>0&&x.u>0?Math.log(CAI_FULL/x.u)/Math.log(1+g.rate):Infinity;if(days<=M.days)rows.push({...x,days:Math.ceil(days),conf:Math.round(55+44*g.r2)});}
    rows.sort((a,b)=>a.days-b.days||b.u-a.u);rows.length=Math.min(rows.length,M.rows);
    const w=Math.floor(S.day/7);
    if(caiR(w+'|h')<1/M.hal){const calm=all.filter(x=>x.u>0.05&&x.u<0.4&&!rows.some(r=>r.k===x.k&&r.id===x.id));
      if(calm.length){const x=calm[Math.floor(caiR(w+'|x')*calm.length)],days=10+Math.floor(caiR(w+'|d')*30),at=Math.min(rows.length,Math.floor(caiR(w+'|i')*(rows.length+1)));
        rows.splice(at,0,{...x,days,conf:99,h:true,why:Math.floor(caiR(w+'|y')*CAI_WHY.length)});rows.length=Math.min(rows.length,M.rows);}}}
  const v={g,rows};CAI_C={R,s:S,d:S.day,M,v};return v;}
const CAI_WHY=[N_('cai.why_vibes'),N_('cai.why_pattern'),N_('cai.why_trust')];
// What carrying one Gbps costs you a month, on average: every monthly cost over everything you serve.
const caiCpg=()=>R.served>0?R.costMo/R.served:0;
// Customers by margin: {b, rev, cost, m}, best first.
function caiCust(){const cpg=caiCpg();return S.biz.filter(b=>!BIZ_T[b.type].event&&!capPend(b)).map(b=>{const rev=bizMo(b),cost=b.bw*cpg;return {b,rev,cost,m:rev-cost};}).sort((a,b)=>b.m-a.m);}
// Per kind of customer, and home broadband: {k, l, n, g, rev, cost, m}, by margin.
function caiServices(){const cpg=caiCpg(),by=new Map();
  for(const x of caiCust()){const k=x.b.type;let o=by.get(k);if(!o)by.set(k,o={k,l:BIZ_T[k].l,n:0,g:0,rev:0,cost:0});o.n++;o.g+=x.b.bw;o.rev+=x.rev;o.cost+=x.cost;}
  if(!hyper()){let g=0,rev=0,n=0;for(const c in S.pops){if(!S.pops[c].bb)continue;const sf=sfOf(R,c)*(R.bbF[c]??1),e=(R.cityEye[c]||0)*sf;n++;g+=e;rev+=e*EYE_RATE*arpuOf(c);}
    if(n)by.set('bb',{k:'bb',l:tr('common.home_broadband'),n,g,rev,cost:g*cpg});}
  return [...by.values()].map(o=>({...o,m:o.rev-o.cost})).sort((a,b)=>b.m-a.m);}
// Saves are untrusted.
function caiFix1(s){const o=s.cai&&typeof s.cai==='object'&&!Array.isArray(s.cai)?s.cai:{},m=typeof o.m==='string'&&own(CAI_M,o.m)?o.m:null;s.cai={m,hired:m?int(o.hired,0,1e7,0):-1};}
