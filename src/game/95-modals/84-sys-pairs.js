/* Fiber pairs that move from one route of a cable system to another. A route owns its pairs POP to POP (l.fp), and those it does
   not light can be given to a full route, or to a new branch, where no pair is spare: switched over at the branching units from
   shore, so no ship and no outage. The giver keeps at least one pair, a lit pair never moves, and neither does a pair of a route
   that is being built or that a customer rents pairs of. */
/* Unlit pairs from the routes in from ([{l, cg: its segments}]) until no segment is short: u: the pairs wanted on each segment,
   which drop by what is taken, segs[i].cap: the pairs there. One route after the other, the one that misses them least: not a
   route at 80% (or one that is out, whose load nobody knows) while another can give, then the one over the most short segments,
   with the most unlit pairs, with the least traffic. Returns [{lid, n}]; a segment may still be short after it. */
function sysTake(from,segs,u){const fu=fiberUse(),need=i=>u[i]-segs[i].cap;
  const G=from.filter(x=>x.l.ready<=S.day&&!fu.pairs.has(x.l.id)&&!fu.dfp.has(x.l.id)).map(x=>({id:x.l.id,cg:x.cg,n:0,free:sysFp(x.l)-sysLit(x.l),hot:sysUse(x.l)>=0.8||sysOut(x.l)?1:0,load:(R.load&&R.load[x.l.id])||0}));
  for(;;){let b=null;for(const x of G){x.short=x.free>0?x.cg.filter(i=>need(i)>0).length:0;
      if(x.short&&(!b||(x.hot-b.hot||b.short-x.short||b.free-x.free||x.load-b.load||(String(x.id)<String(b.id)?-1:1))<0))b=x;}
    if(!b)break;const n=Math.min(b.free,Math.max(...b.cg.map(need)));b.n+=n;b.free-=n;for(const i of b.cg)u[i]-=n;}
  return G.filter(x=>x.n).map(x=>({lid:x.id,n:x.n}));}
// Take them (checked and paid by the caller).
function sysTakeGo(take){for(const t of take)S.links.find(l=>l.id===t.lid).fp-=t.n;}
/* The next pair of route l: one it owns, else one spare all the way, else unlit ones of other routes (take: [{lid, n}]) where none is
   spare. {full: its lit pairs are, cost: lighting it and the fee (sysPairFee) for owning one more, fee, take, why}. */
function sysLitQuote(l){const s=sysOf(l),f=sysFp(l),own=Math.max(1,l.pairs|0)<pairTop(l),o={full:dfFull(l),fee:own?0:sysPairFee(f+1)-sysPairFee(f),own,take:[],why:''};o.cost=pairCost(l)+o.fee;
  if(!o.full)o.why=pairFillWhy(l);if(own||o.why)return o;
  const u=sysAlloc(s);for(const i of l.cg)u[i]++;const T=sysTake(S.links.filter(x=>x.cs===s.id&&x!==l&&Array.isArray(x.cg)).map(x=>({l:x,cg:x.cg})),s.segs,u),i=l.cg.find(i=>u[i]>s.segs[i].cap);
  if(i===undefined)o.take=T;else o.why=sysNoPair(s,i,l);return o;}
// Why route l can have no pair on segment i of system s, and how many others over it nobody uses: giving one up frees its pairs.
function sysNoPair(s,i,l){const over=sysOver(s,i),fu=fiberUse(),rent=sysRenters(over),v={n:s.segs[i].cap,where:sysWhere(sysKey(s.id,i),false)};
  const unlit=over.filter(x=>sysFp(x)>sysLit(x)),idle=over.filter(x=>x!==l&&sysIdle(x,rent.get(x.id))).length;
  return (!unlit.length?tr('own_sys.all_n_pairs_on_where_are_lit',v):unlit.some(x=>fu.pairs.has(x.id)||fu.dfp.has(x.id))?tr('own_sys.unlit_pairs_on_where_are_rented',v):tr('own_sys.unlit_pairs_on_where_wait_for_routes',v))
    +(idle?' '+trn('own_sys.n_unused_routes_hold_pairs',idle):'');}
// Light it (checked and paid by the caller, but for l.pairs).
function sysLitGo(l,q){sysTakeGo(q.take);if(!q.own)sysPairsGo(l,{n:1,cost:q.fee});}
// The button for it, which names the routes that give a pair, or why there is none.
function sysLitBtn(l,cls){const q=sysLitQuote(l),n=Math.max(1,l.pairs|0)+1,price=fmt$(q.cost),s=sysOf(l);if(q.full&&q.why)return `<span class="why">${q.why}</span>`;
  const from=q.take.length?sysListFmt(q.take.map(t=>{const x=S.links.find(x=>x.id===t.lid);return esc(sysAB(x.a,x.b,s.lands));})):'';
  return btn(from?tr('own_sys.light_pair_n_from_routes',{n,price,routes:from}):tr('action_helpers.light_fiber_pair_n_price',{n,price}),'addPair',{id:l.id},(cls||(q.full?'pink sm':'ghost sm'))+(from?' wrap':''),!q.full||S.cash<q.cost);}
