// The ends of a circuit (an SD-WAN's spokes) that no live link path joins to its first city today. Shown on the offer only:
// it can be signed with this unmet, and the customer does not keep it (offerCustomer()).
let PN_C=null;
const pathEnds=b=>b.sites?b.sites.slice(1):b.city2?[b.city2]:[];
function pathLost(b){if(!R)return [];const hub=b.sites?b.sites[0]:b.city,ends=pathEnds(b);if(!ends.length)return [];
  const c=PN_C;if(!c||c.R!==R||c.S!==S||c.d!==S.day||c.n!==S.links.length)PN_C={R,S,d:S.day,n:S.links.length,g:latGraph(null,0),m:new Map()};
  const P=PN_C,on=(a,b)=>{let d=P.m.get(a);if(d===undefined)P.m.set(a,d=latRun(P.g,a));return isFinite(latAt(P.g,d,a,b));},up=trBh(hub);
  // A cut-off POP's own traffic reaches the backbone through its pie dish (35-pie-paths.js).
  return ends.filter(x=>{if(on(hub,x)||up&&on(up.land,x))return false;const q=trBh(x);return !(q&&on(hub,q.land));});}
function pathLabel(b){const lost=pathLost(b);
  return tr('requirements.a_path_between',{a:CITY[b.sites?b.sites[0]:b.city].name,b:(lost.length?lost:pathEnds(b)).map(c=>CITY[c].name).join(', ')});}
// The circuit offers the day brought (from n0 on) ask for it, so the list shows it before signing.
function pathReqs(n0){for(const o of S.offers.slice(n0)){const T=BIZ_T[o.type];if(T&&T.l2&&reqCan('path',o)&&!(o.reqs||[]).includes('path'))(o.reqs=o.reqs||[]).push('path');}}
