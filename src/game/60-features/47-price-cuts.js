/* ---------- Wholesale: sellers fight back ----------
   A seller that loses customers to you in a city cuts its price there: S.tx.war['seller|city'] = {n, d, p}, n its
   losses with less than a year between them, d the day of the last one (or of its last easing), p the cut. Every
   TX_WAR_N losses deepen the cut by TX_WAR_STEP up to TX_WAR_MAX; it holds TX_WAR_HOLD days after the last loss and
   then eases a step a year. The cut is a retention price for the networks buying there: txSeller(), txStreet() and
   the day's table (42-transit-market.js) read it, your own transit bill and transitPerG() never do. */
const TX_WAR_N=2,TX_WAR_HOLD=365;
// Said in the log, with the way to the city: a new or deeper cut, an easing, the end.
function txWarSay(s,c,p,was){const v={net:esc(NET[s].name),city:esc(CITY[c].name),p:Math.round(p*100)},go=[{l:tr('common.show_me'),act:'focusCity',args:{city:c}}];
  if(p>was)toast(was>0?tr('price_cuts.cut_deeper',v):tr('price_cuts.cut_new',v),'warn',go);
  else toast(p>0?tr('price_cuts.eased',v):tr('price_cuts.ended',v),'good',go);}
// A network that buys from a seller signed with you (txSigned()): its seller in that city counts a loss, and every TX_WAR_N-th cuts deeper.
function txLoss(net,city){if(!txOn()||!NET[net]||!isCity(city))return;const s=txUpAt(NET[net],city);if(!s)return;
  const W=S.tx.war,k=s+'|'+city,e=W[k]||(W[k]={n:0,d:S.day,p:0}),was=e.p;e.n=Math.min(99,e.n+1);e.d=S.day;
  if(e.n%TX_WAR_N||was>=TX_WAR_MAX)return;e.p=Math.round(Math.min(TX_WAR_MAX,was+TX_WAR_STEP)*100)/100;txPx(true);txWarSay(s,city,e.p,was);}
// A prospect signed (txAnswer()): its last signing is kept a year (S.tx.m[id].sg). One that signs again within that year
// left you and came back: its seller lost it once already, so it counts no new loss (a churn would fake a fight).
function txSigned(net,city){if(!txOn()||!NET[net])return;const e=S.tx.m[net],re=!!e&&'sg' in e&&S.day-e.sg<TX_WAR_HOLD;
  txMSet(net,x=>{x.sg=S.day;});if(!re)txLoss(net,city);}
// From txDay(): a year with no loss ends the count and eases the cut a step; an entry with neither is dropped.
function txWarDay(d){if(!txOn())return;const W=S.tx.war;let ch=false;
  for(const k in W){const e=W[k];if(d-e.d<TX_WAR_HOLD)continue;const [s,c]=k.split('|'),was=e.p;e.n=0;
    if(was>0){e.p=Math.round(Math.max(0,was-TX_WAR_STEP)*100)/100;e.d=d;ch=true;}
    if(!(e.p>0))delete W[k];if(was>0&&NET[s]&&isCity(c))txWarSay(s,c,e.p,was);}
  if(ch)txPx(true);}
// A city's running cuts, a line each: who, how much, since (the city panel's Transit tab and Transit Authority).
const txCutSec=c=>!txOn()?'':(txPx().w[c]||[]).map(([s,p])=>{const e=S.tx.war[s+'|'+c];
  return e&&NET[s]?`<div class="meta">📉 ${tr('price_cuts.line',{net:esc(NET[s].name),p:Math.round(p*100),date:dateStr(e.d)})}</div>`:'';}).join('');
// Transit Authority's section: every city with a cut, the deepest first, with its street price now and the way there.
function taCuts(){const t=txPx(),l=Object.keys(t.w).filter(isCity).sort((a,b)=>txCutIn(t,b,null)-txCutIn(t,a,null)||(a<b?-1:1));if(!l.length)return '';
  return `<div class="panel2 ta-war"><h3>📉 ${tr('price_cuts.title')}</h3><p class="meta" style="margin-top:0">${tr('price_cuts.lead')}</p>`
    +l.map(c=>`<div class="row ta-w"><div class="grow"><div class="nm">${CITY[c].name}</div>${txCutSec(c)}<div class="meta">${tr('transit_authority.street_price')} <b>${taPx(t.p[c])}</b>`
      +`${S.pops[c]?` · ${tr('transit_authority.your_price')} <b>${taPx(t.p[c]*(1-TX_CUT[S.tx.cut]))}</b>`:''}</div></div>${btn(tr('common.go_there'),'taGo',{city:c},'ghost sm')}</div>`).join('')+'</div>';}
