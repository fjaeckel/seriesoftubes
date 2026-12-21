/* ---------- Supplier terms and early termination fees (#561) ----------
   What you buy from other networks comes with a term, as real contracts do. Transit is signed for 12, 24 or 36 months
   (cheaper a month the longer), a leased wave for a year, a dark fiber lease for five, a PNI's cross-connect, a fabric
   port and a virtual circuit for a month. Leaving before the term ends owes an early termination fee: the months left
   (rounded up, from the handover if it is still to come) × the monthly price × the product's share (TERM_P.x); for
   transit the price is the committed bill; in Real economics what the carrier's whole contract commits you to now, less
   what it would after the change, so cancelling its ports one by one owes what it still commits you to. A smaller port or one LAG member less mid-term owes the difference. After its
   term a service runs month to month and goes for free. IX ports are month to month from the start, and rented spectrum
   keeps its own term, renewal and hand-back (37-spectrum-rent.js).
   A challenge (Fine Print, S.rules.mods 'contracts'), so only a Normal game that starts with it signs terms.
   Saved as tEnd (the term's last day) on the transit port, PNI, fabric port or link, and tm (the months signed) on
   transit, which keeps its discount after the term. Anything without a tEnd is past its term: nobody gets a bill they
   never signed for. */
const MO_DAYS=30.42,TERM_T=[12,24,36],TERM_TX={12:1,24:0.9,36:0.8};
const TERM_P={t:{m:12,x:0.6},wave:{m:12,x:1},df:{m:60,x:1},pni:{m:1,x:1},nni:{m:1,x:1},vxc:{m:1,x:1}};
const termsOn=()=>modeOn('contracts');
const termEnd=(k,from=S.day,m=TERM_P[k].m)=>Math.round(from+m*MO_DAYS),termOf=(k,from,m)=>termsOn()?{tEnd:termEnd(k,from,m)}:{};
const tmX=t=>TERM_TX[t.tm]||1;
const termLeft=x=>x&&x.tEnd>S.day?Math.ceil((x.tEnd-Math.max(S.day,x.ready>S.day?x.ready:S.day))/MO_DAYS):0;
// The fee for leaving now, for each kind of service; o: the same service changed (a smaller port, one member less).
const etfT=(t,o)=>{const n=termLeft(t);return !n?0:realEco()?etfTx([t]):Math.round(n*transitMo({...t,...o,clean:false},0)*TERM_P.t.x);};
/* Real economics: the fee for giving up these transit ports, or (o) for changing one. Several go shortest term first, each
   paid for its own months: what the contract would have billed had every term run out. */
function etfTx(ts,o){let f=0;
  for(const net of new Set(ts.map(t=>t.net))){let P=S.transit.filter(t=>t.net===net).map(t=>({...t,clean:false})),b=txBill(P),v=0;
    for(const t of ts.filter(t=>t.net===net).sort((a,b)=>termLeft(a)-termLeft(b))){P=o?P.map(x=>x.id===t.id?{...x,...o}:x):P.filter(x=>x.id!==t.id);const c=txBill(P);v+=termLeft(t)*(b-c);b=c;}
    f+=Math.max(0,Math.round(v*TERM_P.t.x));}
  return f;}
const pniPortMo=p=>(p.g1?Math.round(PORT[0].pni/2):PORT[p.tier].pni)*(p.n||1);
const etfP=(p,o)=>{const n=termLeft(p);return n?Math.round(n*pniPortMo({...p,...o})*TERM_P.pni.x):0;};
const etfN=(x,o)=>{const n=termLeft(x);return n?Math.round(n*nniMo({...x,...o})*TERM_P.nni.x):0;};
const etfKind=l=>l.kind==='vxc'?'vxc':l.kind==='wave'&&!l.fwv&&!l.fsw?'wave':l.kind==='df'&&!l.own?'df':'';
function etfL(l){if(!l)return 0;if(l.kind==='spec')return rsBreak(l);const k=etfKind(l),n=k?termLeft(l):0;return n?Math.round(n*(l.mo||0)*TERM_P[k].x):0;}
// What leaving one change owes: the fee now less the fee after it.
const etfDiff=(f,x,o)=>Math.max(0,f(x)-f(x,o));
// The same for a transit port, and for its premium switch: free in the classic game, but in Real economics it moves the
// port to another contract and can take the commit with it. etfTs(): several ports given up at once.
const etfTo=(t,o)=>!termLeft(t)?0:realEco()?etfTx([t],o):etfDiff(etfT,t,o),etfPrem=t=>realEco()?etfTo(t,{premium:!t.premium}):0;
// Real economics: the premium crossing's commit is in the term too, so say so before it is switched on.
const premTermNote=t=>realEco()&&!t.premium&&termLeft(t)?`<p class="note">${tr('terms.premium_commits',{date:dateStr(t.tEnd)})}</p>`:'';
const etfTs=ts=>realEco()?ts.some(termLeft)?etfTx(ts):0:ts.reduce((a,t)=>a+etfT(t),0);
// Pays a fee before what it is for; false (with the bank's toast) when the cash is not there.
function etfPay(c){if(!(c>0))return true;if(!spend(c))return false;toast(tr('terms.fee_paid',{price:fmt$(c)}),'');return true;}
// A panel's line under a service in its term, the second tap's label, and the price on a downgrade button.
const etfLine=(fee,x)=>fee>0?`<p class="note">${trn('terms.cancel_now_owes',termLeft(x),{price:fmt$(fee),date:dateStr(x.tEnd)})}</p>`:'';
const etfSure=(fee,txt)=>fee>0?tr('terms.really_owe',{price:fmt$(fee)}):txt;
const etfSfx=fee=>fee>0?` <small>${tr('terms.plus_fee',{price:fmt$(fee)})}</small>`:'';
// The term picker over the transit sellers: the months, the discount, what leaving early owes.
function termPick(){const k=UI.tTerm||12;
  return `<div class="seg">${TERM_T.map(m=>btn(TERM_TX[m]<1?tr('terms.n_mo_off',{n:m,p:Math.round((1-TERM_TX[m])*100)}):tr('terms.n_mo',{n:m}),'tTerm',{m},k===m?'pink sm':'ghost sm')).join('')}</div><p class="note">${tr('terms.transit_note',{p:Math.round(TERM_P.t.x*100)})}</p>`;}
/* A save's terms: a known length on transit, and an end no further off than the longest term sold for that service
   (from its handover, if one is still to come). Past or unknown: month to month. Without the challenge, no terms at all. */
function termSanitize(s){if(!(s.mode==='normal'&&s.rules.mods.includes('contracts'))){for(const x of [...s.transit,...s.pni,...s.nni,...s.links])if(x&&typeof x==='object'){delete x.tEnd;delete x.tm;}return;}
  const ok=(x,m)=>{if(x.tEnd===undefined)return;const e=Math.round(+x.tEnd),c=Math.max(s.day,num(x.ready,0))+Math.ceil(m*MO_DAYS);if(Number.isFinite(e)&&e>s.day)x.tEnd=Math.min(e,c);else delete x.tEnd;};
  for(const t of s.transit){if(!TERM_T.includes(t.tm))delete t.tm;ok(t,TERM_T.at(-1));}
  for(const p of s.pni)ok(p,TERM_P.pni.m);for(const x of s.nni)if(x&&typeof x==='object')ok(x,TERM_P.nni.m);
  for(const l of s.links){const k=etfKind(l);if(k)ok(l,TERM_P[k].m);else delete l.tEnd;}}
