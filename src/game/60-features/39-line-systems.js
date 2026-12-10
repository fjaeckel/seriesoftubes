/* A menu of line systems, one per fiber pair (Real optics, docs/optical-rework.md Proposal 7, #537). Changing a lit
   pair's line system is a migration: hitless where its channels fit on the fiber's other pairs (the team moves them
   first), and a ROADMaster grows into C+L in place; otherwise that pair's channels are dark for a night. With customers'
   waves on the fiber, that night is booked MNT_NOTICE days ahead (l.mnt) and each of them gets a day's credit. */
const MNT_NOTICE=7;
// The pairs' line systems, filled in from l.sys where a fiber has none yet (a fiber made before Real optics was on).
// Read only: the same, without writing it.
const sysYs=l=>l.sysP||Array(pN(l)).fill(l.sys);
const sysPOf=l=>l.sysP||(l.sysP=Array.from({length:l.own&&!l.sub?Math.max(1,l.pairs|0):1},()=>l.sys));
// Customers whose waves ride the fiber's spectrum. Dark pairs sold whole ride other glass, so they never hold it up (#537).
// Managed waves sold on an express path (39-optical-grid.js) ride it too when their wave passes through this fiber.
const mntRiders=l=>{const x=new Set();for(const k of lpsOn(l))if(k.x.sold)x.add(k.x.sold);return S.biz.filter(b=>b.link===l.id&&(b.type==='wwave'||b.type==='mwave')||x.has(b.id));};
// What moving pair p onto line system y does: 'grow' (C into C+L in place), 'move' (whatever it carries fits on the other
// pairs, so it moves there first, or it carries nothing), or 'night' (its channels are dark until tomorrow).
function migPlan(l,p,y){if(l.ready>S.day)return 'move';if(pSys(l,p)==='roadm'&&y==='cl')return 'grow';
  const k=sysPack(l,p,sysPOf(l));let room=0;for(const q of k.P)room+=q.room;return !k.lost&&!k.xd.length&&room>=soldGhz(l)?'move':'night';}
// Why pair p (p equal to the pairs lit: a new one) cannot run y; '' when it can.
function pairSysWhy(l,p,y){const Y=DF_SYS[y];if(!optRw()||!Y||!sysOk(y)||l.kind!=='df'||l.sub)return tr('line_systems.not_on_this_fiber');
  if(!techOk('sys',y,Y.lvl))return tr('action_helpers.unlocks_at_customer_level_n',{n:Y.lvl});
  if(!sysSpanOk(y,spanKm(l)))return tr('line_systems.spans_km_at_most',{sys:Y.n,max:Y.maxSpan,km:spanKm(l).toLocaleString()});
  if(l.mnt)return tr('line_systems.a_migration_is_booked',{date:dateStr(l.mnt.day)});
  if(p>=pN(l))return '';if(pSys(l,p)===y)return tr('line_systems.this_pair_runs_it');if(pDown(l)>=0)return tr('line_systems.a_pair_is_dark_today');
  // Everything lit and sold must still fit once it runs y: never a migration into over budget.
  const ys=sysPOf(l).slice();ys[p]=y;let g=0;for(const x of ys)g+=DF_SYS[x].ghz;
  const k=sysPack(l,-1,ys);if(k.xd.length>sysPack(l,-1).xd.length)return tr('line_systems.express_needs_roadm');
  return k.lost||ghzUsed(l)+soldGhz(l)>g?tr('line_systems.too_much_lit_for_it'):'';}
// While a migration is booked, whether adding optic o (or an express wave w GHz wide) would still fit once it is done:
// '' or why not. ghzMax() already caps the spectrum at the smaller of the two; this also sees widths and ROADMs.
function mntWhy(l,o,w){const m=l.mnt;if(!m||!optRw()||!l.sysP||!(m.p<l.sysP.length)||!DF_SYS[m.y])return '';const ys=l.sysP.slice();ys[m.p]=m.y;let g=0;for(const y of ys)g+=DF_SYS[y].ghz;
  const k=sysPack(o?Object.assign({},l,{ch:(l.ch||[]).concat(o)}):l,-1,ys),ok=!k.lost&&!k.xd.length&&(!w||k.P.some(q=>lpSysOk(q.y)&&w<=q.w&&q.room>=w))&&ghzUsed(l)+soldGhz(l)+(o?optGhz(o,l):0)+(w||0)<=g;
  return ok?'':tr('line_systems.booked_no_room',{n:m.p+1,sys:DF_SYS[m.y].n,date:dateStr(m.day)});}
// What it costs: a new pair's ROADM and amplifiers, or the new line system on a lit pair (and the amplifiers it adds).
const pairSysCost=(l,p,y)=>p>=pN(l)?pairCost(l,y):sysCost(y)+(l.own&&!l.sub?Math.max(0,sysHx(y)-sysHx(pSys(l,p)))*ampCount(l.km)*ampUp(true):0);
// Pair p onto y now (already paid for): 'book' when customers ride a night of it, else what migPlan() said.
function pairSysSet(l,p,y){const plan=migPlan(l,p,y);if(plan==='night'&&mntRiders(l).length){l.mnt={p,y,day:S.day+MNT_NOTICE};return 'book';}
  sysPOf(l)[p]=y;if(!p)l.sys=y;LPV++;if(plan==='night')l.pDown={p,until:S.day+1};return plan;}
// One line system per fiber (no Real optics, or subsea): the swap to `to`, paid for. Under construction it simply
// goes in; with customers' waves on it the night is booked MNT_NOTICE days ahead, as for a pair (#537); otherwise every
// channel is dark until tomorrow. 'move', 'book' or 'night'.
function sysUpSet(l,to){if(l.ready>S.day){l.sys=to;return 'move';}if(mntRiders(l).length){l.mnt={p:0,y:to,day:S.day+MNT_NOTICE};return 'book';}
  l.sys=to;l.eqDown=S.day+1;return 'night';}
// Its night: the fiber is dark until tomorrow, but the customers were told, so it is no outage to them (l.mntDn,
// fiberOk()); each gets a day's credit. Gone if the fiber has moved on meanwhile.
function mntDayOne(l,m,d){if(l.kind!=='df'||!DF_SYS[m.y]||sysNext(l)!==m.y)return;const rs=mntRiders(l);l.sys=m.y;
  l.eqDown=Math.max(l.eqDown|0,d+1);l.mntDn=d+1;const c=rs.reduce((a,b)=>a+Math.round((b.rate||0)/30),0);S.cash-=c;
  ntc('build',trn('line_systems.fiber_maintenance_night',rs.length,{a:CITY[l.a].name,b:CITY[l.b].name,sys:DF_SYS[m.y].n,price:fmt$(c)}),'warn',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);}
// The booked nights come round: moved without a hit if room has turned up since, else the night with a day's credit each.
// Checked again first: one that no longer fits (more lit since it was booked) is called off, its price paid back.
function mntDay(d){for(const l of S.links){const m=l.mnt;if(!m||m.day>d)continue;delete l.mnt;if(!optRw()||l.sub){mntDayOne(l,m,d);continue;}if(l.kind!=='df'||!(m.p<pN(l))||!DF_SYS[m.y])continue;
  const A=CITY[l.a].name,B=CITY[l.b].name,why=pairSysWhy(l,m.p,m.y);
  if(why){const c=pairSysCost(l,m.p,m.y);S.cash+=c;ntc('build',tr('line_systems.migration_called_off',{a:A,b:B,p:m.p+1,sys:DF_SYS[m.y].n,why,price:fmt$(c)}),'warn',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);continue;}
  const plan=migPlan(l,m.p,m.y),rs=mntRiders(l);sysPOf(l)[m.p]=m.y;if(!m.p)l.sys=m.y;LPV++;
  if(plan!=='night'){ntc('build',tr('line_systems.migrated_without_a_hit',{a:A,b:B,n:m.p+1,sys:DF_SYS[m.y].n}),'good');continue;}
  l.pDown={p:m.p,until:d+1,mnt:1};const c=rs.reduce((a,b)=>a+Math.round((b.rate||0)/30),0);S.cash-=c;
  ntc('build',trn('line_systems.maintenance_night_tonight',rs.length,{a:A,b:B,p:m.p+1,sys:DF_SYS[m.y].n,price:fmt$(c)}),'warn',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);}}
