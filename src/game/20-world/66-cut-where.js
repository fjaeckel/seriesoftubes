/* ---------- where a cut is, in words ---------- */
/* A branched cable's trunk is its longest run between two landings (by km, over the segments); every other segment is
   a branch, named after the first landing past it. So Grace Hopscotch's trunk runs New York to London through the BU
   and Bilbao hangs off it, and a segment between two BUs on that run is trunk too. Worked out once a cable. */
const CUT_TRUNK=new Map();
function cabTrunk(cid){let t=CUT_TRUNK.get(cid);if(t)return t;
  const cs=[...new Set(CABLE_SEGS.filter(s=>s.cid===cid).flatMap(s=>[s.a,s.b]))].filter(e=>CITY[e]);let best=null,bk=-1,from=null;
  for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){const r=cabRoute(cid,cs[i],cs[j]);if(!r)continue;const k=r.reduce((a,s)=>a+s.km,0);if(k>bk){bk=k;best=r;from=cs[i];}}
  t={seg:new Set(best?best.map(s=>s.i):[]),from,cs};CUT_TRUNK.set(cid,t);return t;}
// The landing a branch segment leads to: the nearest one whose way from the trunk runs over it.
function cabBranchCity(cid,i){const t=cabTrunk(cid);let c=null,ck=Infinity;
  for(const x of t.cs){if(x===t.from)continue;const r=cabRoute(cid,t.from,x);if(!r||!r.some(s=>s.i===i))continue;const k=r.reduce((a,s)=>a+s.km,0);if(k<ck){ck=k;c=x;}}
  return c;}
// A cut ref (a segment, or a whole cable) in words: "the Bilbao branch of Grace Hopscotch", "the trunk of Grace
// Hopscotch", or the cable's name. A segment of your own cable system the same way (sysWhere). '' for a ref that names
// no cable (a trench, a link).
function cutWhere(ref){const g=segName(ref);if(!g)return sysWhere(ref,true);const cable=CAB[g.cid].name;if(g.i===null)return cable;
  const c=cabTrunk(g.cid).seg.has(g.i)?null:cabBranchCity(g.cid,g.i),x=!c&&cabApart(g.cid,g.i);
  return c?tr('cut_where.the_city_branch_of_cable',{city:CITY[c].name,cable}):x?tr('cut_where.the_a_b_section_of_cable',{...x,cable}):tr('cut_where.the_trunk_of_cable',{cable});}
// A segment of a part the trunk never reaches (AAG's Brunei–Singapore, Falcon's Gulf festoon) is neither trunk nor branch:
// {a, b} as the landings at its ends say it, or null.
function cabApart(cid,i){const t=cabTrunk(cid),s=CABLE_SEGS.find(x=>x.cid===cid&&x.i===i);if(!s||t.seg.has(i)||!t.from||cabRoute(cid,t.from,CITY[s.a]?s.a:s.b))return null;
  return CITY[s.a]&&CITY[s.b]?{a:CITY[s.a].name,b:CITY[s.b].name}:null;}
// The sentence a cut incident adds when it hit one segment of a branched cable; '' otherwise (the message names the rest).
function cutNote(ref){const g=segName(ref);return g&&g.i!==null||!g&&sysSeg(ref)?' '+tr('cut_where.cut_location_where',{where:cutWhere(ref)}):jnCutNote(ref);}
// Which parts of a branched cable a pair runs over, for the link panel and modal: '' on a flat cable.
function cabViaNote(cid,a,b){const p=cid&&CAB[cid]&&CAB[cid].segs?cablePair(cid,a,b):null;if(!p||!p.segs)return '';const T=cabTrunk(cid),parts=[];
  for(const i of p.segs){const c=T.seg.has(i)?null:cabBranchCity(cid,i),x=!c&&cabApart(cid,i),s=c?tr('cut_where.the_city_branch',{city:CITY[c].name}):x?tr('cut_where.the_a_b_section',x):tr('cut_where.the_trunk');if(parts[parts.length-1]!==s)parts.push(s);}
  let list;try{list=new Intl.ListFormat(LANG,{type:'conjunction'}).format(parts);}catch(e){list=parts.join(', ');}
  return `<p class="note">${esc(tr('cut_where.route_on_this_cable_list',{list}))}</p>`;}
