// The last 29 days plus today. Once dayTick() has written today into t.hist (S.hist then ends on today too), that
// sample is today's own: leave it out, or every recompute later that day counts today twice and drops a day.
const histToday=()=>{const H=S.hist,l=H&&H[H.length-1];return !!l&&l.d===S.day;};
function p95(t,cur,today=histToday()){const a=t.hist||[],n=Math.max(0,a.length-(today&&a.length?1:0)),h=a.slice(Math.max(0,n-29),n).concat([cur]).sort((a,b)=>a-b);return h[Math.max(0,Math.ceil(.95*h.length)-1)];}
const gulfPair=(a,b)=>!!((CITY[a].qa&&(CITY[b].gcc||CITY[b].uae))||(CITY[b].qa&&(CITY[a].gcc||CITY[a].uae)));
// A link a closed border has taken dark ('runet', 'gulf' or ''): no repair for it, so the panels name it instead (#329).
const borderShut=l=>S.ev.runet>S.day&&ruCity(l.a)!==ruCity(l.b)?'runet':S.ev.gulf>S.day&&gulfPair(l.a,l.b)?'gulf':'';
function linkDown(l){if(l.kind==='lp')return lpDown(l);return l.cut>S.day||!!borderShut(l)||(l.kind==='vxc'&&!!S.ev.fab&&S.ev.fab[l.prov]>S.day)||(l.kind==='df'&&!dfOn(l))||(l.kind==='spec'&&!rsOn(l));}
function remoteCities(){return [...new Set(S.links.filter(l=>l.kind==='vxc').flatMap(l=>[l.a,l.b]))].filter(c=>!S.pops[c]);}
function nniUsed(c,prov){return S.links.filter(l=>l.kind==='vxc'&&l.prov===prov&&(l.a===c||l.b===c)).reduce((a,l)=>a+VXC[l.vt].g,0)+S.biz.filter(b=>BIZ_T[b.type].nni&&b.prov===prov&&b.city===c).reduce((a,b)=>a+b.bw,0);}
/* Transit contracts (Real economics; otherwise there are none and each port bills alone): every port with one carrier is one contract (the premium crossing is a product of its own). Its
   volume is the sum of its ports' 95th percentiles, its price per Gbps falls with that volume (txVol), and its commit is
   a fifth of its biggest port: a contract below it pays the rest on that port. So a second port with a carrier you
   already buy from costs its port fee and its own traffic, as with real multi-site contracts. Of equally big ports the
   cheapest per Gbps holds the commit, then the lowest id, whichever was bought first. */
const txKey=t=>t.net+(premOn(t)?'+':'');
const txPer=t=>transitPerG(NET[t.net],t.city,premOn(t))*tmX(t),txHolds=(a,b)=>{const d=txPer(a)-txPer(b);return d?d<0:a.id<b.id;};
// The contracts these ports make at 95th percentiles q (port id → Gbps): volume, price factor, the port holding the commit.
function txDeals(q,ts=S.transit){const K={},B={};for(const t of ts){const k=txKey(t),c=K[k]||(K[k]={q:0,vd:1,big:null,cm:0,qs:{}}),cm=PORT[t.tier].g*(t.n||1)*0.2,v=q[t.id]||0;c.q+=v;c.qs[t.id]=v;if(cm>c.cm||cm===c.cm&&txHolds(t,B[k])){c.cm=cm;c.big=t.id;B[k]=t;}}
  for(const k in K)K[k].vd=txVol(Math.max(K[k].q,K[k].cm));return K;}
// The contract a port is part of: this month's, or none before compute() has run (the port then stands alone).
const txDeal=t=>(R&&R.txc&&R.txc[txKey(t)])||null;
/* Monthly price of one connection at q Gbps (95th percentile); compute() sums these, the connections overview lists
   them. What the bill would be with other traffic or other ports is txSaved()'s and txBill()'s to say: in Real economics a
   change re-prices the whole contract, and transitMo() alone would keep this month's price. A longer term is cheaper a month (tmX, 60-features/37-supplier-terms.js), on the port and the traffic, not the add-ons. */
function transitMo(t,q,c=txDeal(t)){const n=t.n||1;let b=q,vd;
  if(c&&t.id in c.qs){vd=c.vd;if(c.big===t.id)b=Math.max(q,c.cm-(c.q-c.qs[t.id]));}else{b=Math.max(q,PORT[t.tier].g*n*0.2);vd=txVol(b);}
  return (b*vd*transitPerG(NET[t.net],t.city,premOn(t))*S.priceMul+PORT[t.tier].tmo*n)*tmX(t)+(t.clean?cleanMo(t):0)+krFee(t,q);}
// Real economics: what these ports would bill together at 95th percentiles q, with their contracts priced afresh; without
// q, their committed bill, before any traffic.
const txBill=(ts,q={})=>{const K=txDeals(q,ts);return ts.reduce((a,t)=>a+transitMo(t,q[t.id]||0,K[txKey(t)]),0);};
/* What the transit bill drops by when ports lose traffic, all at once: L lists [port, its 95th percentile now, Gbps less].
   In Real economics less volume makes the rest of the contract dearer, so the contracts touched are priced before and after. */
function txSaved(L){if(!realEco()){let v=0;for(const [t,q,x] of L)v+=transitMo(t,q)-transitMo(t,Math.max(0,q-x));return v;}
  if(!L.length)return 0;const K=new Set(L.map(([t])=>txKey(t))),ts=S.transit.filter(t=>K.has(txKey(t))),a={},b={};
  for(const t of ts)a[t.id]=b[t.id]=R.p95[t.id]||0;for(const [t,q,x] of L){a[t.id]=q;b[t.id]=Math.max(0,q-x);}
  return txBill(ts,a)-txBill(ts,b);}
// Sender pays (Gangnam Style Peering): on top of the price, every Gbps delivered into Korea (95th percentile).
const krFee=(t,q)=>CITY[t.city].kr&&scnRule('sender')?Math.round(q*KR_FEE):0;
function pniMo(p,use){if(!pniOn(p)||txDark(p.net))return 0;// dark in a Wholesale dispute: not billed (48-peering-disputes.js)
  const m=(p.g1?Math.round(PORT[0].pni/2):PORT[p.tier].pni)*(p.n||1)+(NET[p.net].pol==='paid'&&!paidFree(NET[p.net])?NET[p.net].paidFee:0)+(NET[p.net].perG?Math.round(NET[p.net].perG*use):0);
  return p.sh&&txOn()?Math.round(m*(1-p.sh)):m;}// Wholesale: the network that asked for it pays its share (46-net-asks.js)
function ixMo(c){return S.myIx[c]?Math.round(myFab(c).mo*(0.5+0.5*((S.ixSite||{})[c]||'a').length)):ixPortMo(c,S.ixp[c])*((S.ixn||{})[c]||1)+dkAddonMo(c);}
function nniPort(c,prov){return (S.nni||[]).find(x=>x.city===c&&x.prov===prov);}
// What a fabric port can book: its speed times its members, a LAG at 95% like every bundle (lagCap).
function nniCap(pt){return pt&&NNI[pt.tier]?lagCap(NNI[pt.tier].g,pt.n):0;}
const nniMo=x=>NNI[x.tier]?NNI[x.tier].mo*(x.n||1):0;
function repayCost(l,B){return B.equity?Math.round(l.amount*3):Math.round(Math.max(l.bal,B.crypto&&l.got?l.got:0)*1.02);}
