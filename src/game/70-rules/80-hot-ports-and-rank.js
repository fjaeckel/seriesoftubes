// Everything that can fill up at a POP: transit ports, IX ports, PNIs, caches and the routers themselves.
const HOT=0.9,HOTL={t:'T',ix:'IX',p:'P',c:'C',r:'R'},HOTC={t:'#7B61FF',ix:'#FFD23F',p:'#2C7A7B',c:'#C8102E',r:'#FF4F9A'};
/* A city whose users wait for a way out: it has no transit of its own, serves under 90% of its demand, and transit ports
   its traffic can reach over working links are full. The cities of those ports, none if it reaches no full port (a city cut
   off from everything has a different trouble). fullDoors(): the cities with a full port by island (POPs that working links
   or a dish's backhaul join), worked out once per compute(), since the NOC asks for every POP each time it draws. */
let FULL_DOORS={r:null};
function fullDoors(){if(FULL_DOORS.r===R)return FULL_DOORS;const full=new Set(),up={},at=new Map(),
    root=c=>{while(up[c]!==undefined&&up[c]!==c)c=up[c]=up[up[c]]??up[c];return c;},join=(a,b)=>{const x=root(a),y=root(b);if(x!==y)up[x]=y;};
  for(const t of S.transit)if(t.down<=S.day&&popUp(t.city)&&(R.useT[t.id]||0)>=lagCap(PORT[t.tier].g,t.n)*0.95)full.add(t.city);
  if(full.size){const rem=new Set(remoteCities()),on=c=>popUp(c)||rem.has(c);
    for(const l of lpAll())if(!linkDown(l)&&capOf(l)>0&&on(l.a)&&on(l.b))join(l.a,l.b);
    for(const b of R.pie&&R.pie.bh||[])if(b.cap>0&&b.land)join(b.city,b.land);
    for(const c of full){const k=root(c);if(at.has(k))at.get(k).push(c);else at.set(k,[c]);}}
  return FULL_DOORS={r:R,own:new Set(S.transit.map(t=>t.city)),root,at};}
function txStarved(c){const p=S&&S.pops[c];if(!p||!p.bb||!popUp(c)||!R||!R.cityDem)return [];const d=R.cityDem[c]||0;if(!(d>0)||(R.citySrv[c]||0)/d>=0.9)return [];
  const D=fullDoors();return D.own.has(c)?[]:D.at.get(D.root(c))||[];}
function hotPorts(){const out=[];if(!R||!S)return out;
  for(const t of S.transit){if(t.down>S.day)continue;const cap=lagCap(PORT[t.tier].g,t.n),u=(R.useT[t.id]||0)/cap;if(u>=HOT)out.push({k:'t',city:t.city,lab:tr('hot_ports_and_rank.net_transit_lag',{net:NET[t.net].name,lag:lagName(t.tier,t.n)}),u,tip:tr('hot_ports_and_rank.add_a_lag_member_upgrade_the')});}
  for(const c in S.ixp){const cap=ixCap(c);if(!cap)continue;const u=(R.useIx[c]||0)/cap;if(u>=HOT)out.push({k:'ix',city:ixCity(c),lab:tr('common.port_port',{port:ixName(c)}),u,tip:modeOn('outcast')&&S.myIx[c]?tr('hot_ports_and_rank.outcast_upgrade_your_ix_fabric'):tr('hot_ports_and_rank.upgrade_the_ix_port_or_add')});}
  for(const p of S.pni){if(!pniOn(p))continue;const cap=lagCap(pniG(p),p.n),u=(R.usePni[p.id]||0)/cap;if(u>=HOT)out.push({k:'p',city:p.city,lab:tr('common.pni_with_net',{net:NET[p.net].name}),u,tip:tr('hot_ports_and_rank.add_a_lag_member_or_upgrade')});}
  const cc={};for(const x of S.caches){const k=x.city+'|'+x.net;(cc[k]=cc[k]||{city:x.city,net:x.net,used:0,cap:0,n:0});cc[k].used+=R.useCache[x.id]||0;cc[k].cap+=cacheG(x);cc[k].n++;}
  for(const k in cc){const x=cc[k],u=x.used/x.cap;if(u>=HOT)out.push({k:'c',city:x.city,lab:x.n>1?tr('hot_ports_and_rank.name_caches',{name:NET[x.net].cache.name}):tr('common.name_cache',{name:NET[x.net].cache.name}),u,tip:tr('hot_ports_and_rank.ask_for_another_box_the_overflow')});}
  for(const c in S.pops){const cap=R.nodeCap[c];if(!cap)continue;const u=(R.nodeLoad[c]||0)/cap;if(u>=HOT)out.push({k:'r',city:c,lab:tr('common.routers'),u,tip:tr('hot_ports_and_rank.upgrade_the_router_or_add_a')});}
  return out.sort((a,b)=>b.u-a.u);}
function hotByCity(){const m={};for(const h of hotPorts())(m[h.city]=m[h.city]||{})[h.k]=Math.max((m[h.city]||{})[h.k]||0,h.u);return m;}
function isTier2(){return Object.keys(S.pops).length>=5&&Object.keys(S.ixp).length>=3&&R.sessions>=15;}
// Sparkly Seabone joined the Tier 1s in 1.12. Older saves keep the five they were playing for.
// Tier 1s added later only count for games started after them, so old saves keep their win (#155, #194).
const T1_SINCE={att:3,dtk:4,gnt:5,skl:2,tng:4};
const t1Need=()=>NETS.filter(n=>n.type==='t1'&&(!T1_SINCE[n.id]||(S&&S.t1v>=T1_SINCE[n.id])));
/* Reach is counted through customer cones (#85): a PNI with a Tier 1 reaches everyone who buys transit from it, and
   their customers. That only ever adds reach, so the rule is easier for every save, old ones included, and needs no
   version: what was Tier 1 stays Tier 1. Networks in nobody's cone still need peering of their own. */
// The reach the game counts and shows (Tier 1, customers, offers, covenants, HUD): other players' networks you cannot
// reach are left out. A player Tier 1 is in nobody's cone, and nothing may hang on who joins.
const reachSolo=()=>(R.reach||0)+fedLost();
// A Wholesale game holds it for a month with grace (t1Held(), 49-transit-policy.js).
function isTier1(){if(txOn())return t1Held();return t1Need().every(n=>S.pni.some(p=>p.net===n.id&&pniOn(p)))&&S.transit.length===0&&reachSolo()>0.999;}
// What you are now, not what you once were (#46): buying transit again or losing reach drops the label.
// A Hyperscaler has no Tier 1 win to keep: being transit-free and peering with every Tier 1 is the label (37-hyper.js).
function tierLabel(){return (S.won||hyper())&&isTier1()?'Tier 1':isTier2()?'Tier 2':'Tier 3';}
function t1Why(){if(txOn())return t1WhyTx();if(S.transit.length)return tr('hot_ports_and_rank.you_buy_transit_again');const miss=t1Need().filter(n=>!S.pni.some(p=>p.net===n.id&&pniOn(p)));if(miss.length)return tr('hot_ports_and_rank.no_pni_with_list',{list:miss.map(n=>esc(n.name)).join(', ')});{const lost=NETS.filter(n=>!R.reachable[n.id]&&!n.fed).sort((a,b)=>NSH[b.id]-NSH[a.id]);if(lost.length)return tr('hot_ports_and_rank.you_cannot_reach_list_outside_cones',{list:lost.slice(0,3).map(n=>esc(n.name)).join(', ')+(lost.length>3?' '+tr('hot_ports_and_rank.and_n_more',{n:lost.length-3}):'')});}return tr('hot_ports_and_rank.your_reach_is_p_not_100',{p:reachPct(reachSolo())});}

