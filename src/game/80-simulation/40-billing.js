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
   already buy from costs its port fee and its own traffic, as with real multi-site contracts. */
const txKey=t=>t.net+(premOn(t)?'+':'');
// The contracts from this month's 95th percentiles (q: port id → Gbps): volume, price factor, the port holding the commit.
function txDeals(q){const K={};for(const t of S.transit){const k=txKey(t),c=K[k]||(K[k]={q:0,vd:1,big:null,cm:0,qs:{}}),cm=PORT[t.tier].g*(t.n||1)*0.2,v=q[t.id]||0;c.q+=v;c.qs[t.id]=v;if(cm>c.cm){c.cm=cm;c.big=t.id;}}
  for(const k in K)K[k].vd=txVol(Math.max(K[k].q,K[k].cm));return K;}
// The contract a port is part of: this month's, or none before compute() has run (the port then stands alone).
const txDeal=t=>(R&&R.txc&&R.txc[txKey(t)])||null;
/* Monthly price of one connection at q Gbps (95th percentile); compute() sums these, the connections overview lists
   them, and estimates of what moving traffic off a port saves call it with less (at the contract's present price). A longer
   term is cheaper a month (tmX, 60-features/37-supplier-terms.js), on the port and the traffic, not the add-ons. */
function transitMo(t,q,c=txDeal(t)){const n=t.n||1;let b=q,vd;
  if(c&&t.id in c.qs){vd=c.vd;if(c.big===t.id)b=Math.max(q,c.cm-(c.q-c.qs[t.id]));}else{b=Math.max(q,PORT[t.tier].g*n*0.2);vd=txVol(b);}
  return (b*vd*transitPerG(NET[t.net],t.city,premOn(t))*S.priceMul+PORT[t.tier].tmo*n)*tmX(t)+(t.clean?cleanMo(t):0)+krFee(t,q);}
// Sender pays (Gangnam Style Peering): on top of the price, every Gbps delivered into Korea (95th percentile).
const krFee=(t,q)=>CITY[t.city].kr&&scnRule('sender')?Math.round(q*KR_FEE):0;
function pniMo(p,use){if(!pniOn(p))return 0;return (p.g1?Math.round(PORT[0].pni/2):PORT[p.tier].pni)*(p.n||1)+(NET[p.net].pol==='paid'&&!paidFree(NET[p.net])?NET[p.net].paidFee:0)+(NET[p.net].perG?Math.round(NET[p.net].perG*use):0);}
function ixMo(c){return S.myIx[c]?Math.round(myFab(c).mo*((S.ixSite||{})[c]==='ab'?1.5:1)):ixPortMo(c,S.ixp[c])*((S.ixn||{})[c]||1)+dkAddonMo(c);}
function nniPort(c,prov){return (S.nni||[]).find(x=>x.city===c&&x.prov===prov);}
// What a fabric port can book: its speed times its members, a LAG at 95% like every bundle (lagCap).
function nniCap(pt){return pt&&NNI[pt.tier]?lagCap(NNI[pt.tier].g,pt.n):0;}
const nniMo=x=>NNI[x.tier]?NNI[x.tier].mo*(x.n||1):0;
function repayCost(l,B){return B.equity?Math.round(l.amount*3):Math.round(Math.max(l.bal,B.crypto&&l.got?l.got:0)*1.02);}
