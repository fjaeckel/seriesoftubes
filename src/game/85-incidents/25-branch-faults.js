/* ---------- faults of branched cables: the branching units and their legs ----------
   A branch leg is a segment off the trunk that ends at a BU (a catalog cable's non-trunk segment, or a leg of your own
   cable system), named by its cut unit, so every fault downs exactly the routes that turn off the trunk there and
   leaves express pairs alone. Four ways it goes wrong, all rolled in failureRun() (20-failures.js):
   bufault  the BU itself fails on the seabed: a cable ship raises it (deep water, no permit), like a cut;
   bupow    a trunk cut next to a BU, and the BU's power switching does not isolate it: the leg is dark for a day or
            three until the shore stations re-feed it (no ship);
   buwss    a remote reconfiguration of a switchable (ROADM) BU steers the pairs down the wrong leg: a day;
   shunt    an insulation fault on a leg: no outage, the branch runs on power from one end. Book the repair, or it may
            give way (i.fail) into a real cut before the repair window (until) comes round. */
const BU_SHUNT_P=0.3,BU_TYPES=['bufault','bupow','buwss','shunt'];
// A shunt fault is a ticket, not an outage: whatever counts incidents as something broken (the Hyperscaler director,
// the HUD, the standing orders' mood) leaves it out.
const incBroke=i=>i.type!=='shunt';
// The branch legs your traffic rides now: [{ref, p: the BU [lon,lat]}], each once.
function buLegs(){const out=[],seen=new Set(),add=(ref,p)=>{if(p&&!seen.has(ref)){seen.add(ref);out.push({ref,p});}};
  for(const l of S.links){if(l.kind==='vxc'||linkDown(l))continue;
    if(l.cable&&CAB[l.cable]&&CAB[l.cable].segs){const p=cablePair(l.cable,l.a,l.b);if(!p||!p.segs)continue;const T=cabTrunk(l.cable);
      for(const i of p.segs){if(T.seg.has(i))continue;const g=CSEG.get('cab:'+l.cable+':'+i),b=g&&(!CITY[g.a]?g.a:!CITY[g.b]?g.b:null);if(b!=null)add('cab:'+l.cable+':'+i,CAB[l.cable].bu[b]);}}
    else if(l.cs&&sysUnits(l)){const s=sysOf(l);for(const i of l.cg){const g=s.segs[i],b=g&&g.l?(typeof g.a==='number'?g.a:typeof g.b==='number'?g.b:null):null;if(b!=null&&s.bus[b])add(sysKey(s.id,i),s.bus[b].p);}}}
  return out;}
// The legs hanging off the BUs at either end of a trunk segment (a cut ref), that your traffic rides.
function buLegsBy(ref){const L=buLegs();if(!L.length)return [];const g=CSEG.get(ref);
  if(g){const T=cabTrunk(g.cid);if(!T.seg.has(g.i))return [];const bs=[g.a,g.b].filter(e=>!CITY[e]);
    return L.filter(x=>{const h=CSEG.get(x.ref);return h&&h.cid===g.cid&&(bs.includes(h.a)||bs.includes(h.b));});}
  const o=sysSeg(ref);if(!o||o.g.l)return [];const bs=[o.g.a,o.g.b].filter(e=>typeof e==='number');
  return L.filter(x=>{const h=sysSeg(x.ref);return h&&h.s===o.s&&(bs.includes(h.g.a)||bs.includes(h.g.b));});}
// Down every route over a leg for dur days, as a cut does.
function buDown(ref,until){for(const x of S.links)if(cutHits(x,ref))x.cut=Math.max(x.cut||0,until);}
const buCost=ref=>Math.max(4000,Math.round(S.links.filter(x=>cutHits(x,ref)).reduce((a,x)=>a+x.mo,0)*0.5));
// A cable ship for a BU: the fault sits at the BU end of the leg, in deep water, so no permit and a longer job.
function buShip(i,l){if(!S.fleet)S.fleet={};i.sl=l.id;const g=shipSeg(i,l);if(!g){shipCut(i,l);return;}
  const u=g.c0?0.97:0.03;i.st=+(g.t0+(g.t1-g.t0)*u).toFixed(3);i.sw=rint(8,7);i.sp=0;shipAssign(i,l);}
// A fault that needs a ship: a BU, or a shunt that gave way (then a plain cut on the leg).
function buSea(type,ref,msg){const l=S.links.find(x=>cutHits(x,ref));if(!l)return null;const until=S.day+(type==='cut'?10+Math.floor(Math.random()*8):14+Math.floor(Math.random()*10));
  buDown(ref,until);addInc({type,ref,until,msg,cost:buCost(ref)});const i=S.inc[S.inc.length-1];
  if(l.sub&&!pzOn()&&shipsOn()){if(type==='bufault')buShip(i,l);else shipCut(i,l);}return i;}
// One of the four, on one leg; false when no leg of yours is out there. bupow comes with a trunk cut (buPow).
function buFault(type){const L=buLegs();if(!L.length)return false;const x=pick(L),where=cutWhere(x.ref);
  if(type==='bufault')return !!buSea('bufault',x.ref,tr(pick([N_('bu_faults.bu_failed_on_the_seabed'),N_('bu_faults.bu_relay_stuck')]),{where}));
  if(type==='buwss'){const until=S.day+1;buDown(x.ref,until);
    addInc({type,ref:x.ref,until,msg:tr(pick([N_('bu_faults.bu_reconfig_wrong_leg'),N_('bu_faults.bu_new_wavelength_plan')]),{where}),cost:1500,fix:tr('bu_faults.roll_back_the_bu')});return true;}
  // On a consortium's cable your share of the repair is what a fault on that leg costs you; on your own, the ship.
  if(type==='shunt'){const own=!CSEG.has(x.ref),w=60+Math.floor(Math.random()*30);
    addInc({type,ref:x.ref,until:S.day+w,msg:tr(own?N_('bu_faults.shunt_fault_own'):N_('bu_faults.shunt_fault_consortium'),{where}),cost:own?Math.round(SHIP_FIX*0.6):buCost(x.ref),fix:tr(own?N_('bu_faults.book_the_repair'):N_('bu_faults.chip_in_for_the_repair'))});
    const i=S.inc[S.inc.length-1];if(Math.random()<BU_SHUNT_P)i.fail=S.day+10+Math.floor(Math.random()*(w-15));return true;}
  return false;}
// A trunk cut next to a BU: now and then its power switching fails and the branch goes dark too. The sentence the
// cut's message gets, or ''. Only a leg with a route the cut itself leaves up: one it already took down has nothing to lose.
function buPow(ref){const L=buLegsBy(ref).filter(x=>S.links.some(l=>cutHits(l,x.ref)&&!cutHits(l,ref)));if(!L.length||Math.random()>=0.25)return '';
  const x=pick(L),where=cutWhere(x.ref),until=S.day+1+Math.floor(Math.random()*3);buDown(x.ref,until);
  addInc({type:'bupow',ref:x.ref,until,msg:tr('bu_faults.bu_did_not_switch_power',{where}),cost:Math.max(3000,Math.round(buCost(x.ref)*0.4)),fix:tr('bu_faults.re_feed_it_from_shore')});
  // the cut stays the newest incident: failureRun() reports and routes that one
  S.inc.unshift(S.inc.pop());return ' '+tr('bu_faults.and_the_branch_went_dark_too',{where});}
// Every day: a shunt fault whose luck ran out gives way into a cut on its leg.
function buShuntDay(d){for(const i of S.inc.slice()){if(i.type!=='shunt'||!(i.fail<=d)||!(i.until>d))continue;S.inc=S.inc.filter(x=>x!==i);
  const c=buSea('cut',i.ref,tr('bu_faults.the_shunt_fault_gave_way',{where:cutWhere(i.ref)}));if(c)toast(`<b>${incTitle('cut')}</b><br>${esc(c.msg)}`,'bad',c.cost?[{l:`${c.fix||tr('common.rush_repair')} ${fmt$(c.cost)}`,act:'fixInc',args:{id:c.id}}]:[],incOpen(c));}}
