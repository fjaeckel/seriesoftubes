/* ---------- cut units: what one cut takes out ---------- */
/* A link fails with the smallest piece of glass it shares with others: its trench, a whole flat cable ('cab:'+cid),
   or on a branched cable each segment its pair runs over ('cab:'+cid+':'+i, see 60-cables.js). A cut incident's ref
   names one of these; a whole-cable ref still hits every link on the cable, so old saves and the sea events keep working. */
const CAB_PK=new Map(),CSEG=new Map();
for(const p of CABLE_PAIRS){CAB_PK.set(p.cid+'|'+p.a+'|'+p.b,p.units);CAB_PK.set(p.cid+'|'+p.b+'|'+p.a,p.units);}
for(const s of CABLE_SEGS)CSEG.set('cab:'+s.cid+':'+s.i,s);
// The cut keys a link hangs on (shared arrays: never mutate). A pair moved off an inland hub (CAB_MOVED) is looked up
// once through cablePair() and remembered. A route on your own cable system (95-modals/82-own-systems.js) hangs on
// its segments ('own:'+system+':'+i) once the system has more than one; its trench stays, so a ref to the whole cable
// still hits every route of it.
function linkUnits(l){if(l.kind==='lp')return lpUnits(l);if(!l.cable)return l.spans?jnUnits(l):l.cs&&sysUnits(l)||[l.trench||l.id];const k=l.cable+'|'+l.a+'|'+l.b;let u=CAB_PK.get(k);
  if(!u){const p=cablePair(l.cable,l.a,l.b);u=p&&p.units||['cab:'+l.cable];CAB_PK.set(k,u);}return u;}
// Does a cut with this ref take the link down? Its own trench or id, the whole cable, or one of its segments.
// Two links one dig-up takes down together: a joined fiber lies in every trench of its spans.
const sameTrench=(x,y)=>x.spans||y.spans?linkUnits(x).some(k=>linkUnits(y).includes(k)):(x.trench||x.id)===(y.trench||y.id);
const cutHits=(l,ref)=>ref===(l.trench||l.id)||linkUnits(l).includes(ref);
// The cut keys of a cable with a point inside a lon/lat box [west,south,east,north] (west<east; longitudes are
// folded into -180..180): the segments there on a branched cable, the whole cable on a flat one, [] when it misses.
function segsIn(cid,box){const [w,s,e,n]=box,fold=x=>((x+540)%360)-180,in_=q=>{const x=fold(q[0]);return x>=w&&x<=e&&q[1]>=s&&q[1]<=n;};
  if(CAB[cid]&&CAB[cid].segs)return CABLE_SEGS.filter(g=>g.cid===cid&&g.ll.some(in_)).map(g=>'cab:'+cid+':'+g.i);
  return CABLE_PAIRS.some(p=>p.cid===cid&&p.ll.some(in_))?['cab:'+cid]:[];}
// What a cut ref names: a segment {cid,i,a,b} (ends a city or a BU id), a whole cable {cid,i:null,a:null,b:null}, or null.
function segName(ref){if(typeof ref!=='string')return null;const s=CSEG.get(ref);if(s)return {cid:s.cid,i:s.i,a:s.a,b:s.b};
  const m=/^cab:([^:]+)$/.exec(ref);return m&&own(CAB,m[1])?{cid:m[1],i:null,a:null,b:null}:null;}
