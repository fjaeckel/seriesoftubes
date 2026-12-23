/* ---------- Scrub Shift: clues (docs/scrub-shift.md) ----------
   What a NOC would have on its wall: what is normal here, what the flood is now (the attacker changes it), which field
   gives it away and where a filter would help. A clue names a field or a place, never the value to filter on. */
// The name of a component's flood. Reflectors that are no vector of the classic game go by their protocol.
const WR_FP_VEC={tls:'http',rackn:'racknet',tsp:'teamspooked'};
function wrFloodNm(c){const p=c.s.fp,v=WR_FP_VEC[p]||p;return own(DDOS_VEC,v)?DDOS_VEC[v].n:v==='gre'?tr('wr.now_gre'):v==='qname'?tr('wr.now_inside'):tr('wr.now_refl',{p:String(v||'?').toUpperCase()});}
// What is attacking right now, the biggest two; the first vector once nothing does.
function wrNowNm(f){const m=new Map();for(const c of f.cs)if(c.g>0){const n=wrFloodNm(c);m.set(n,(m.get(n)||0)+c.g);}
  return m.size?[...m].sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(' + '):DDOS_VEC[f.vec]?DDOS_VEC[f.vec].n:f.vec;}
// An ordinary second at a point: the same arithmetic with no flood and no rules. The snapshot never changes: once a point.
const WR_CALM=new WeakMap();
function wrCalm(f,pt){let M=WR_CALM.get(f);if(!M)WR_CALM.set(f,M=new Map());let L=M.get(pt);if(L)return L;
  L=pt==='net'||pt==='scrub'||pt==='target'?wrLegit(f).t.map(c=>({c,x:c.g})):wrEval({...f,cs:[],rt:-1,dv:-1,kn:{},calm:1},pt).pts;M.set(pt,L);return L;}
// How much a match catches there on an ordinary day. It asks the match, not the label: "any high port" is where real clients live too.
function wrUsual(f,ins,pt,amt){const r={c:wrConds(ins).c};let t=0;for(const {c,x} of wrCalm(f,pt)){const m=wrMatch(c.s,r);if(m>0)t+=amt(c,x)*m;}return t;}
// What the rule being built would match: shares of the flood, of the customer's real traffic and of everyone else's.
function wrPreview(f,B){const P=wrConds(B.m.join(' '));if(!B.m.length||P.bad)return null;const r={c:P.c},L=wrLegit(f),sh=(l,g)=>{let t=0,m=0;for(const c of l){t+=g(c);m+=g(c)*wrMatch(c.s,r);}return t>0?m/t:0;};
  // The scrubber and the customer's own box only ever see the customer's traffic.
  const own1=B.w.length&&B.w.every(w=>['scrub','host'].includes(wrKindOf(w)));
  return {a:sh(f.cs.filter(c=>!c.in),c=>c.g),u:sh(L.t,c=>c.g),o:own1||wrScoped(r)?0:sh(L.o,c=>c.sh)};}
// The flood that hurts most: the application, the connection table, the resolvers, or plain volume.
function wrWorst(f,r){const t=r.tg,fd=0.2+0.8*t.fdn,vol=r.tf/Math.max(1e-9,t.fl7*t.fst*fd),lo=Math.min(t.fl7,t.fst,fd,vol),A=f.cs.filter(c=>c.g>0),big=(L,g)=>L.reduce((a,b)=>!a||g(b)>g(a)?b:a,null);
  const k=lo===vol?null:lo===t.fl7?'l7':lo===t.fst?'st':'in';if(k)return big(A.filter(c=>c[k]),c=>c.g);
  const o=big(r.pts.filter(o=>wrAtk(o.c)&&!o.c.l7),o=>o.x);return o&&o.x>0.05*f.x.tb?o.c:big(A.filter(c=>!c.in&&!c.l7),c=>c.g)||big(A,c=>c.g);}
// What to look at: [text, field]. No field: a switch, not a match.
function wrWhat(f,c){const s=c.s;if(c.in)return [tr('wr.clue_inside'),null];if(c.l7)return [tr('wr.clue_http'),'rate'];if(c.st)return [wrLive(f,f.kn.syncookies)?tr('wr.clue_syn_volume'):tr('wr.clue_syn'),'flags'];if(s.frag==='yes')return [tr('wr.clue_frag'),'frag'];
  if(s.src==='refl')return [tr('wr.clue_refl'),'sport'];if(s.proto==='gre')return [tr('wr.clue_gre'),'proto'];if(s.proto==='tcp')return [tr('wr.clue_ack'),'sport'];return [tr('wr.clue_game'),'fp'];}
// Where it helps, or what is wrong with where the rules are now; '' when the place is not the question.
function wrWhereClue(f,r,c){const R2=wrRules(),names=l=>l.map(wrCityNm).join(', '),// Ports below the ones real clients use are just under half of a random source port: that rule counts as an answer.
  hits=x=>wrM(f,x,c)>0.4,at=w=>R2.filter(x=>x.w===w&&hits(x));
  // One rule at every POP shares the damage: their sum decides, the worst is named.
  const bad=Object.entries(r.rules).sort((a,b)=>b[1].fpo-a[1].fpo)[0],fpo=Object.values(r.rules).reduce((n,s)=>n+s.fpo,0);if(bad&&r.colS>0.004&&fpo>r.col/2)return tr('wr.clue_fp',{id:bad[0]});
  if(!c||r.tf>=0.9)return '';
  const L=wrLegit(f).t;if(r.rt&&L.reduce((n,o)=>n+o.g*wrBhShare(f,o),0)>0.5*r.lgO)return tr('wr.clue_rtbh');
  if(c.in||c.l7||c.st&&!wrLive(f,f.kn.syncookies))return '';
  if(f.dv>=0)return R2.some(x=>x.w==='scrub'&&hits(x))||f.kn.synauth>=0&&c.s.proto==='tcp'?'':tr('wr.clue_at_scrub');
  if(f.x.sc&&R2.some(x=>x.w==='scrub'&&hits(x)))return tr('wr.clue_divert');
  // A full port loses real users before any edge filter sees them.
  const full=f.x.ex.filter(e=>{const q=r.ex[e.k];return q&&q.fac<0.9&&q.up>0&&!at('fs:'+e.k).length&&!at('tk:'+e.k).length;}).sort((a,b)=>r.ex[a.k].fac-r.ex[b.k].fac),e=full[0];
  if(e)return e.fs?tr('wr.clue_port_fs',{x:e.nm}):e.t1?tr('wr.clue_port_ticket',{x:e.nm}):f.x.sc?tr('wr.clue_port_divert',{x:e.nm}):e.rl<0.5?tr('wr.clue_port_none',{x:e.nm}):tr('wr.clue_port_lost',{x:e.nm});
  if(c.s.src!=='refl'&&c.s.proto==='udp'&&c.s.frag!=='yes')return '';// looks like players: no edge rule tells them apart
  const cs=Object.keys(r.city).filter(x=>r.city[x].out>0.05*f.x.tb),miss=cs.filter(x=>!at('edge:'+x).length);
  if(!cs.length)return '';if(!miss.length)return at('edge:'+cs[0]).some(x=>x.on>wrNow(f))?tr('wr.clue_wait'):'';
  return R2.some(x=>wrKindOf(x.w)==='edge'&&hits(x))?tr('wr.clue_miss',{cities:names(miss)}):tr('wr.clue_in',{cities:names(cs)});}
// The clues of this second: {ok, what, fld, where}, plain text.
function wrClue(f){const r=wrEval(f,'target');
  if(f.at.pu&&Math.floor(f.t/10)%2)return {ok:false,what:tr('wr.clue_pulse'),fld:null,where:wrWhereClue(f,r,null)};
  if(r.tf>=0.9)return {ok:true,what:tr('wr.clue_hold'),fld:null,where:wrWhereClue(f,r,null)};
  const c=wrWorst(f,r);if(!c)return null;const [what,fld]=wrWhat(f,c);return {ok:false,what,fld,where:wrWhereClue(f,r,c)};}
