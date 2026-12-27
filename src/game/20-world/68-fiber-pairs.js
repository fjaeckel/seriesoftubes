/* ---------- joining some of a trench's pairs (Real optics) ----------
   Your own trench holds PAIRS_RW fiber pairs, and a join can take a few of its spare ones: strands are spliced one by
   one. The taken pairs leave both fibers and become a joined fiber of their own (67-fiber-joins.js), lit with one pair;
   what is lit, sold or rented on the two fibers stays as it is, and other spare pairs can go another way.
   p.pc is how many of its trench's pairs a fiber (or a joined fiber's span) holds; not there means all of them. Fibers
   that share a trench have its key (trench) in common, so one dig-up cuts them all. */
// The pairs a fiber may use: its own share, or for a joined one the smallest share among its spans.
const trCap=l=>l.spans?Math.min(...l.spans.map(trCap)):l.pc||PAIRS_RW;
const trLand=l=>l.kind==='df'&&!!l.own&&!l.sub&&!l.cable&&!l.cs&&!l.seat,trPart=l=>optRw()&&trLand(l)&&trCap(l)<PAIRS_RW;
const trSold=l=>S.biz.reduce((n,b)=>n+(b.link===l.id&&b.type==='dfpair'?1:0),0);
// How many pairs may be lit: on a fiber that holds only part of its trench, and on a Hyperscaler's cable, not the ones sold off it.
const pairTop=l=>trPart(l)?trCap(l)-trSold(l):pairsMax(l)-(l.cs&&hyper()?trSold(l):0);
// Pairs nobody lights or rents. A customer that took all the spare ones (pairs, capfib) leaves none.
const jnSpare=l=>S.biz.some(b=>b.link===l.id&&(b.type==='pairs'||b.type==='capfib'))?0:Math.max(0,trCap(l)-pN(l)-trSold(l));
const jnPairMax=(x,y)=>Math.min(jnSpare(x),jnSpare(y));
// n pairs of fiber l as a span of a joined fiber, with line system w on the one that is lit. Takes them from l.
function jnTake(l,n,w){const q=jnKeep(l);Object.assign(q,{id:uid(),mo:0,sys:w,sysP:[w],pairs:1,spares:false});delete q.regen;
  if(l.spans){q.spans=l.spans.map(s=>jnTake(s,n,w));delete q.trench;}
  else{q.trench=l.trench||l.id;q.pc=n;l.pc=(l.pc||PAIRS_RW)-n;}
  return q;}
// What it costs: a line system and amplifiers over the whole length for the first pair. More are lit later, as on any fiber.
const jnPairCost=(x,y)=>{const w=jnWeak(x,y);return pairCost({km:x.km+y.km,own:true,sub:false,sys:w},w);};
function jnMakePairs(x,y,n){const w=jnWeak(x,y),b=jnMid(x,y);
  return {id:uid(),a:jnOther(x,b),b:jnOther(y,b),kind:'df',own:true,sys:w,sysP:[w],pairs:1,ch:[],km:x.km+y.km,sub:false,cable:null,mo:0,cut:0,day:S.day,ready:S.day,spares:false,spans:[jnTake(x,n,w),jnTake(y,n,w)]};}
/* Pairs going back into fiber d from p, a fiber in the same trenches: their count and what the right of way costs. */
const digKey=s=>s.trench||s.id;
// What a joined fiber's right of way costs is the sum of its spans', at every level of a chain.
const jnMo=l=>l.spans?l.mo=l.spans.reduce((n,s)=>n+jnMo(s),0):l.mo||0;
function trGive(d,p){const by=new Map(jnLeaves(d).map(s=>[digKey(s),s]));
  for(const s of jnLeaves(p)){const t=by.get(digKey(s));if(!t)continue;const n=(t.pc||PAIRS_RW)+(s.pc||PAIRS_RW);if(n<PAIRS_RW)t.pc=n;else delete t.pc;
    t.mo+=s.mo;}
  jnMo(d);}
/* After an unjoin: pairs that came from a fiber still there go back into it, with their line systems, optics and the
   express waves on them. Not while that fiber is in maintenance or broken: then they stay a fiber of their own. */
function jnBack(p){if(!jnLeaves(p).some(s=>s.pc))return p;const key=l=>jnLeaves(l).map(digKey).sort().join('|'),k=key(p);
  const d=S.links.find(z=>z!==p&&trLand(z)&&edgeKey(z)===edgeKey(p)&&z.ready<=S.day&&!z.mnt&&pDown(z)<0&&!(z.eqDown>S.day)&&!(z.chFail&&z.chFail.until>S.day)&&key(z)===k);if(!d)return p;
  const ys=sysPOf(d).concat(sysPOf(p));trGive(d,p);d.sysP=ys;d.pairs=ys.length;d.ch=(d.ch||[]).concat(p.ch||[]);d.spares=!!(d.spares||p.spares);
  {const r=Math.max(d.regen|0,p.regen|0);if(r)d.regen=r;}
  if(S.lps)for(const w of S.lps)w.path=w.path.map(id=>id===p.id?d.id:id);LPV++;S.links=S.links.filter(z=>z!==p);return d;}
/* The amplifier huts along a trench are powered once, however many of your fibers run through it: the part of its huts a
   fiber pays for, 1 for one that has its trenches to itself. use: how many fibers are in each trench (trUse()). */
function trUse(){const m=new Map();for(const l of S.links)if(trLand(l))for(const s of jnLeaves(l)){const k=digKey(s);m.set(k,(m.get(k)||0)+1);}return m;}
function trHuts(l,use){const ps=jnLeaves(l);return ps.some(s=>s.pc)?ps.reduce((n,s)=>n+s.km/(use().get(digKey(s))||1),0)/ps.reduce((n,s)=>n+s.km,0):1;}
/* Fibers given up (already out of S.links): their pairs and right of way go to a fiber left in the same trench, a plain
   one before a joined one, so the trench is never lost or paid for by nobody. */
function trHand(gone){for(const g of gone)if(g&&trLand(g))for(const s of jnLeaves(g)){const k=digKey(s);
  const d=S.links.filter(l=>trLand(l)&&jnLeaves(l).some(t=>digKey(t)===k)).sort((x,y)=>!!x.spans-!!y.spans)[0];if(d)trGive(d,{...s,spans:undefined});}}
/* sanitize(): a share is 1 to PAIRS_RW-1 pairs of your own land trench, all shares of one trench together are never more
   than it holds, and no fiber lights more pairs than its share. Runs on the save's links (jnSanitize()). */
function trSanitize(s){const by=new Map(),bad=new Set();
  for(const l of s.links){if(!trLand(l)){delete l.pc;continue;}
    if(l.trench!==undefined&&typeof l.trench!=='string')delete l.trench;if(l.spans)delete l.pc;for(const p of jnLeaves(l)){if(p.pc!==undefined){const n=Math.round(num(p.pc,0));if(n>0&&n<PAIRS_RW)p.pc=n;else delete p.pc;}
      const k=digKey(p),a=by.get(k);a?a.push([p,l]):by.set(k,[[p,l]]);}}
  for(const a of by.values()){if(a.length<2)continue;for(const [,l] of a.splice(PAIRS_RW))bad.add(l);
    let t=a.reduce((n,[p])=>n+(p.pc||PAIRS_RW),0);while(t>PAIRS_RW){const p=a.reduce((m,[q])=>(q.pc||PAIRS_RW)>(m.pc||PAIRS_RW)?q:m,a[0][0]);p.pc=(p.pc||PAIRS_RW)-1;t--;}}
  if(bad.size)s.links=s.links.filter(l=>!bad.has(l));
  for(const l of s.links)if(trLand(l)){const n=trCap(l);if(n<PAIRS_RW&&(l.pairs|0)>n){l.pairs=n;if(Array.isArray(l.sysP))l.sysP.length=Math.min(l.sysP.length,n);}}}
