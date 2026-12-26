/* ---------- joins: two of your fibers spliced end to end at a POP (Real optics, #58) ----------
   docs/optical-rework.md Proposal 8, "Joins". A joined fiber is one link a–c that keeps the fibers it was made of in
   l.spans: [the span from a, the span to c], each the fiber as it was (jnKeep(), without its optics), and a span may be
   a joined fiber itself, so a chain grows one join at a time. It is one line system end to end with no ROADM at the
   join: the weaker span's line system and pair count, nothing drops at the join (its routers no longer see the fiber),
   reach over the whole length (spanKm() reads l.km, the sum) and latency the sum of the spans' (linkLat()).
   Its cut units are its spans' own trench keys (linkUnits()), the same keys a cut already uses on land, so a cut on
   either span takes it down, and a fiber leased into that trench still shares its fate. Unjoining puts the spans back.
   Only between two of your own land fibers, both built and up. Customers on either (jnBiz()) are let go by the join. */
const JN_MAX=8;// spans in one joined fiber, every level counted
const jnOther=(l,c)=>l.a===c?l.b:l.a;
// The leaf spans in order from city `from` (an end of l): [[span, from, to], …].
function jnHops(l,from){if(!l.spans)return [[l,from,jnOther(l,from)]];const [s0,s1]=from===l.a?l.spans:[l.spans[1],l.spans[0]];return [...jnHops(s0,from),...jnHops(s1,jnOther(s0,from))];}
const jnLeaves=l=>l.spans?l.spans.flatMap(jnLeaves):[l];
// A joined fiber's cut units: those of its spans, worked out once (the spans never change while joined).
const JN_U=new WeakMap();
function jnUnits(l){let u=JN_U.get(l);if(!u)JN_U.set(l,u=[...new Set(l.spans.flatMap(linkUnits))]);return u;}
// A fiber as it is kept in a join: the fields that make it, no optics, no state of the day. Also what sanitize() keeps.
function jnKeep(p){const q={id:String(p.id).slice(0,40),a:p.a,b:p.b,kind:'df',own:true,sys:own(DF_SYS,p.sys)?p.sys:'lite',ch:[],km:Math.max(1,num(p.km,kmBetween(p.a,p.b))),sub:false,cable:null,
  mo:Math.max(0,num(p.mo,0)),cut:0,day:Math.max(0,num(p.day,0)),ready:Math.max(0,num(p.ready,0)),spares:!!p.spares};
  if(typeof p.trench==='string'&&p.trench)q.trench=p.trench.slice(0,60);if(p.pairs!==undefined)q.pairs=int(p.pairs,1,PAIRS_RW,1);
  if(Array.isArray(p.sysP)&&p.sysP.length){q.sysP=p.sysP.slice(0,PAIRS_RW).map(y=>own(DF_SYS,y)?y:'roadm');q.sys=q.sysP[0];}
  if(p.regen)q.regen=int(p.regen,0,REGEN_MAX,0);if(p.straight===true)q.straight=true;if(p.hc===true&&q.km<=HC.km)q.hc=true;if(p.pc!==undefined&&!p.spans)q.pc=int(p.pc,1,PAIRS_RW,PAIRS_RW);return q;}
// A fiber as a span of a new join: a joined one keeps its own spans, so a chain knows every trench it runs through.
const jnSpan=l=>{const q=jnKeep(l);if(l.spans){q.spans=l.spans;delete q.trench;}return q;};
// The weakest line system on any pair of either fiber: least spectrum, then least reach (a span limit counts as none).
const jnRk=y=>[DF_SYS[y].ghz,DF_SYS[y].maxSpan?0:DF_SYS[y].reachX||1];
function jnWeak(x,y){let w=null;for(const l of [x,y])for(let p=0;p<pN(l);p++){const k=pSys(l,p),a=jnRk(k),b=w&&jnRk(w);if(!w||a[0]<b[0]||a[0]===b[0]&&a[1]<b[1])w=k;}return w;}
// The city two fibers meet in, or null.
const jnMid=(x,y)=>x.a===y.a||x.a===y.b?x.a:x.b===y.a||x.b===y.b?x.b:null;
// Can these two fibers be joined? '' if so, else why not; null when they are not two fibers that meet at one POP.
// Only dark fiber of your own joins: rented spectrum (kind 'spec') rides the host's line system and is never joined.
// part: only some of their spare pairs (68-fiber-pairs.js), so what is lit on the two does not matter.
function jnWhy(x,y,part){const ok=l=>l&&l.kind==='df'&&l.own&&!l.sub&&!l.cable&&!l.seat&&!l.cs;if(!optRw()||!ok(x)||!ok(y)||x===y)return null;
  const b=jnMid(x,y);if(!b||jnOther(x,b)===jnOther(y,b)||noTalk(jnOther(x,b),jnOther(y,b)))return null;
  // Two fibers in one trench would only double back through it.
  {const u=linkUnits(y);if(linkUnits(x).some(k=>u.includes(k)))return null;}
  for(const l of [x,y]){const v={a:CITY[l.a].name,b:CITY[l.b].name};
    if(l.ready>S.day||l.cut>S.day||l.eqDown>S.day||(l.chFail&&l.chFail.until>S.day))return tr('joins.why_down',v);
    if(pDown(l)>=0||l.mnt)return tr('joins.why_maint',v);}
  // One line system end to end: one with a span limit (Metro Gnome, no huts) must reach the joined spans too.
  {const w=jnWeak(x,y),km=spanKm({km:x.km+y.km,regen:part?0:Math.min(REGEN_MAX,(x.regen|0)+(y.regen|0))});if(!sysSpanOk(w,km))return tr('line_systems.spans_km_at_most',{sys:DF_SYS[w].n,max:DF_SYS[w].maxSpan,km:km.toLocaleString()});}
  if(jnLeaves(x).length+jnLeaves(y).length>JN_MAX)return tr('joins.why_too_many',{n:JN_MAX});
  if(part)return '';
  // Express waves (39-optical-grid.js) ride on only if they run from one span straight onto the other, on a ROADM.
  for(const k of [...lpsOn(x),...lpsOn(y)]){const i=k.fs.indexOf(x),j=k.fs.indexOf(y);if(i<0||j<0||Math.abs(i-j)!==1||!lpSysOk(jnWeak(x,y)))return tr('optical_grid.join_express',{city:CITY[b].name});}
  return '';}
// The customers on either fiber: they rent it up to the POP in the middle, so a join ends their contracts.
const jnBiz=(x,y)=>S.biz.filter(b=>b.link&&(b.link===x.id||b.link===y.id));
// Your other fibers that meet this one at either end, for its panel: [{l, b (the POP), why}].
const jnCands=l=>S.links.filter(x=>x!==l&&(x.a===l.a||x.b===l.a||x.a===l.b||x.b===l.b)).map(x=>{const why=jnWhy(l,x);return why===null?null:{l:x,b:x.a===l.a||x.b===l.a?l.a:l.b,why};}).filter(Boolean);
// The fiber x and y make: weaker line system and pair count, the optics lit on both spans end to end (the rest to the
// shelf), as many as the joined spectrum holds. Returns {l, back} (optics put on the shelf); changes nothing.
function jnMake(x,y){const b=jnMid(x,y),a=jnOther(x,b),c=jnOther(y,b),w=jnWeak(x,y),n=Math.min(pN(x),pN(y));
  const left={};for(const o of y.ch||[])left[o]=(left[o]||0)+1;const ch=[];for(const o of x.ch||[])if(left[o]>0){left[o]--;ch.push(o);}
  const l={id:uid(),a,b:c,kind:'df',own:true,sys:w,ch,km:x.km+y.km,sub:false,cable:null,mo:(x.mo||0)+(y.mo||0),cut:0,day:Math.min(num(x.day,S.day),num(y.day,S.day)),ready:S.day,spares:!!(x.spares||y.spares),spans:[jnSpan(x),jnSpan(y)]};
  if(isRdm(w))l.pairs=n;if(optRw())l.sysP=Array(isRdm(w)?n:1).fill(w);
  l.ch=l.ch.filter(o=>optGhz(o,l)<=sysWmax(l));const r=(x.regen|0)+(y.regen|0);if(r)l.regen=Math.min(REGEN_MAX,r);
  while(l.ch.length&&ghzUsed(l)>ghzMax(l))l.ch.pop();
  // jnKeep() keeps each span's own ids; the spans carry no optics while joined.
  const back=(x.ch||[]).length+(y.ch||[]).length-l.ch.length;return {l,back};}
// Unjoining: each span comes back as it was (its own line systems and pairs) with the joined fiber's optics, as many as
// its spectrum holds after the express waves through it (they ride on, over both spans, lpUnjoin()). Optics short come
// from the shelf or are bought, any left over go on it: {ls, cost, used:{optic:±n}, mid, why: '' or why it cannot}.
// At an optical site there is no router to plug them into: they all go on the shelf. Pairs lit since the join stay lit.
function jnSplit(l){const [s0,s1]=l.spans,mid=jnOther(s0,l.a),dark=osOnly(mid),used={},xs=lpsOn(l);let cost=0,why='',xw=0;for(const k of xs)xw+=OPT[k.x.o].ghz;
  const ls=[s0,s1].map(s=>{const q=Object.assign({},s,{ch:dark?[]:(l.ch||[]).slice()});
    {const ys=sysYs(q).slice(),Y=sysYs(l);for(let i=ys.length;i<Math.min(Y.length,trCap(q));i++)if(sysSpanOk(Y[i],spanKm(q)))ys.push(Y[i]);if(ys.length>pN(q)){q.sysP=ys;q.pairs=ys.length;}}while(q.ch.length&&(ghzUsed(q)+xw>ghzMax(q)||q.ch.some(o=>optGhz(o,q)>sysWmax(q))))q.ch.pop();
    let r=0;for(const y of sysYs(q))if(lpSysOk(y))r+=DF_SYS[y].ghz;if(!why&&(xw>r||xs.some(k=>!lpRide(q,OPT[k.x.o].ghz))))why=tr('joins.why_express_room',{a:CITY[q.a].name,b:CITY[q.b].name});return q;});
  // The join POP's ROADM passes them from one span to the other: two more degrees in use there, if it has them.
  if(!why&&xs.length){const t=new Set((lpIx().thru.get(mid)||new Map()).keys());t.add(s0.id);t.add(s1.id);if(t.size>rdmDeg(mid))why=tr('optical_grid.no_degree_in',{city:CITY[mid].name,n:rdmDeg(mid)});}
  // Apart, one that already passes the city in the middle would run through it twice.
  if(!why&&xs.some(k=>k.cs.includes(mid)))why=tr('optical_grid.join_express',{city:CITY[mid].name});
  const need={};for(const q of ls)for(const o of q.ch)need[o]=(need[o]|0)+1;for(const o of l.ch||[])need[o]=(need[o]|0)-1;
  for(const o in need){const d=need[o];if(d<=0){if(d)used[o]=d;continue;}const sp=Math.min(d,spareN(o));if(sp)used[o]=sp;cost+=(d-sp)*optCost(o);}
  return {ls,cost,used,mid,why};}
// The sentence a cut adds when it lands on one span of a joined fiber: which span.
function jnCutNote(ref){if(!optRw()||!S)return '';for(const l of S.links)if(l.spans)for(const [s,f,t] of jnHops(l,l.a))if(ref===(s.trench||s.id))return ' '+tr('joins.cut_on_span',{a:CITY[f].name,b:CITY[t].name});return '';}
// A cut on a joined fiber lands on one of its spans, the longer more often.
function jnCutUnit(l){const hs=jnLeaves(l);let r=Math.random()*l.km;for(const s of hs)if((r-=s.km)<0)return cutUnit(s);return cutUnit(hs[hs.length-1]);}
// The map draws a joined fiber along its spans, through the POPs where it was joined.
function jnPts(l){const pts=[];for(const [s,f,t] of jnHops(l,l.a)){const g=bezGeom({id:s.id+'>'+f,a:f,b:t},0);for(let j=pts.length?1:0;j<=20;j++)pts.push(qpt(g,j/20));}return pts;}
/* sanitize(): a join keeps its spans only in a Real optics game, as two fibers that meet at one POP and end at the
   joined fiber's ends, with ids no other link has; shares of a trench are checked by trSanitize(). One whose spans are gone or broken is dropped and its optics go on
   the shelf (never more capacity than the save had); without Real optics a join goes back to its spans, dark. */
function jnSanitize(s,rw){const ids=new Set(s.links.map(l=>l.id)),out=[];
  const chk=(sp,a,c,n)=>{if(!Array.isArray(sp)||sp.length!==2||!sp.every(p=>p&&typeof p==='object'&&isCity(p.a)&&isCity(p.b)&&p.a!==p.b&&p.kind==='df'&&p.own===true&&!p.sub&&!p.cable&&!p.cs&&!p.seat))return null;
    const [x,y]=sp;if(x.a!==a&&x.b!==a||y.a!==c&&y.b!==c)return null;const m=jnOther(x,a);if(m===a||m===c||jnOther(y,c)!==m)return null;
    const q=[];for(const p of sp){const id=String(p.id).slice(0,40);if(ids.has(id))return null;ids.add(id);const k=jnKeep(p);
      if(p.spans!==undefined){const z=chk(p.spans,p.a,p.b,n);if(!z)return null;k.spans=z;k.km=z.reduce((t,v)=>t+v.km,0);}else if(++n.n>JN_MAX)return null;q.push(k);}
    return q;};
  for(const l of s.links){if(l.spans===undefined){out.push(l);continue;}
    const sp=l.kind==='df'&&l.own&&!l.sub&&!l.cable?chk(l.spans,l.a,l.b,{n:0}):null;
    if(sp&&rw){l.spans=sp;l.km=sp.reduce((t,v)=>t+v.km,0);delete l.trench;out.push(l);continue;}
    if(!s.spares||typeof s.spares!=='object')s.spares={};
    for(const o of Array.isArray(l.ch)?l.ch:[])if(own(OPT,o))s.spares[o]=Math.min(999,(s.spares[o]|0)+1);
    if(sp)for(const p of sp.flatMap(jnLeaves)){if(p.pc){const k=p.trench||p.id;if([...s.links,...out].some(z=>z.kind==='df'&&z.own&&!z.spans&&(z.trench||z.id)===k))continue;delete p.pc;}if(p.pairs!==undefined)p.pairs=Math.min(p.pairs,s.lvl>=PAIRS_LV?PAIRS_BIG:PAIRS_MAX);out.push(p);}}
  s.links=out;if(rw)trSanitize(s);else for(const l of s.links)delete l.pc;}
