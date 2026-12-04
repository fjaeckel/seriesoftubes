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
const mntRiders=l=>S.biz.filter(b=>b.link===l.id&&(b.type==='wwave'||b.type==='mwave'));
// What moving pair p onto line system y does: 'grow' (C into C+L in place), 'move' (whatever it carries fits on the other
// pairs, so it moves there first, or it carries nothing), or 'night' (its channels are dark until tomorrow).
function migPlan(l,p,y){if(l.ready>S.day)return 'move';if(pSys(l,p)==='roadm'&&y==='cl')return 'grow';
  const k=sysPack(l,p,sysPOf(l));let room=0;for(const q of k.P)room+=q.room;return !k.lost&&room>=soldGhz(l)?'move':'night';}
// Why pair p (p equal to the pairs lit: a new one) cannot run y; '' when it can.
function pairSysWhy(l,p,y){const Y=DF_SYS[y];if(!optRw()||!Y||!sysOk(y)||l.kind!=='df'||l.sub)return tr('line_systems.not_on_this_fiber');
  if(!techOk('sys',y,Y.lvl))return tr('action_helpers.unlocks_at_customer_level_n',{n:Y.lvl});
  if(!sysSpanOk(y,spanKm(l)))return tr('line_systems.spans_km_at_most',{sys:Y.n,max:Y.maxSpan,km:spanKm(l).toLocaleString()});
  if(l.mnt)return tr('line_systems.a_migration_is_booked',{date:dateStr(l.mnt.day)});
  if(p>=pN(l))return '';if(pSys(l,p)===y)return tr('line_systems.this_pair_runs_it');if(pDown(l)>=0)return tr('line_systems.a_pair_is_dark_today');
  // Everything lit and sold must still fit once it runs y: never a migration into over budget.
  const ys=sysPOf(l).slice();ys[p]=y;let g=0;for(const x of ys)g+=DF_SYS[x].ghz;
  return sysPack(l,-1,ys).lost||ghzUsed(l)+soldGhz(l)>g?tr('line_systems.too_much_lit_for_it'):'';}
// What it costs: a new pair's ROADM and amplifiers, or the new line system on a lit pair (and the amplifiers it adds).
const pairSysCost=(l,p,y)=>p>=pN(l)?pairCost(l,y):sysCost(y)+(l.own&&!l.sub?Math.max(0,sysHx(y)-sysHx(pSys(l,p)))*ampCount(l.km)*ampUp(true):0);
// Pair p onto y now (already paid for): 'book' when customers ride a night of it, else what migPlan() said.
function pairSysSet(l,p,y){const plan=migPlan(l,p,y);if(plan==='night'&&mntRiders(l).length){l.mnt={p,y,day:S.day+MNT_NOTICE};return 'book';}
  sysPOf(l)[p]=y;if(!p)l.sys=y;if(plan==='night')l.pDown={p,until:S.day+1};return plan;}
// The booked nights come round: moved without a hit if room has turned up since, else the night with a day's credit each.
function mntDay(d){for(const l of S.links){const m=l.mnt;if(!m||m.day>d)continue;delete l.mnt;if(l.kind!=='df'||!(m.p<pN(l))||!DF_SYS[m.y])continue;
  const plan=migPlan(l,m.p,m.y),rs=mntRiders(l),A=CITY[l.a].name,B=CITY[l.b].name;sysPOf(l)[m.p]=m.y;if(!m.p)l.sys=m.y;
  if(plan!=='night'){ntc('build',tr('line_systems.migrated_without_a_hit',{a:A,b:B,n:m.p+1,sys:DF_SYS[m.y].n}),'good');continue;}
  l.pDown={p:m.p,until:d+1,mnt:1};const c=rs.reduce((a,b)=>a+Math.round((b.rate||0)/30),0);S.cash-=c;
  ntc('build',trn('line_systems.maintenance_night_tonight',rs.length,{a:A,b:B,p:m.p+1,sys:DF_SYS[m.y].n,price:fmt$(c)}),'warn',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);}}
