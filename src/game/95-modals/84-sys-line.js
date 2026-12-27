/* A cable system as its panel draws it: one line, top to bottom in trunk order. A landing on a branch stands beside the
   line, at its branching unit. A stretch is the glass between two landings on the line; a spare branching unit cuts it into
   two segments, but no route ends there, so both always hold the same pairs and it stays one stretch. */
// [{c: a landing, leg: its branch's segment or -1} | {a, b: the landings either side, segs: its segments in order, stubs}], in turn.
function sysLine(s){const T=sysTrunk(s),out=[];let g=null;
  T.forEach((n,k)=>{if(k)g.segs.push(s.segs.findIndex(x=>x.a===T[k-1]&&x.b===n||x.b===T[k-1]&&x.a===n));
    const c=sysCity(s,n);if(!c){g.stubs++;return;}
    if(g)g.b=c;out.push({c,leg:typeof n==='string'?-1:s.segs.findIndex(x=>x.l&&x.a===n)});if(k<T.length-1)out.push(g={a:c,b:null,segs:[],stubs:0});});
  return out;}
// What segment i belongs to: its stretch, or its branch as {c, segs}. null when the system has no such segment.
function sysStretch(s,i){for(const x of sysLine(s))if(x.segs?x.segs.includes(i):x.leg===i)return x.segs?x:{c:x.c,segs:[i]};return null;}
const sysStretchName=(s,x)=>x.c?tr('own_sys.city_on_a_branch',{city:CITY[x.c].name}):sysAB(x.a,x.b,s.lands);
/* The stretch picked on the system on show (UI.sel.seg: its first segment, set by ACT.sysOpen), or null. UI.sel.n is how many
   segments the system had then: a branch added or called off changes what a number means, so the pick is dropped. */
const sysPicked=s=>{const u=UI.sel;return u&&u.type==='sys'&&u.id===s.id&&u.n===s.segs.length?sysStretch(s,u.seg):null;};
// The fiber pairs of each segment: lit, given to a route but unlit, and spare.
function sysPairUse(s){const u=s.segs.map(()=>({lit:0,unlit:0,spare:0}));
  for(const l of S.links)if(l.cs===s.id&&Array.isArray(l.cg)){const lit=sysLit(l);for(const i of l.cg)if(u[i]){u[i].lit+=lit;u[i].unlit+=Math.max(0,sysFp(l)-lit);}}
  u.forEach((x,i)=>{x.spare=Math.max(0,s.segs[i].cap-x.lit-x.unlit);});return u;}
const sysPairUseTxt=u=>u.unlit||u.spare?tr('own_sys.n_lit_unlit_spare',u):tr('own_sys.all_n_pairs_lit',{n:u.lit});
// The line itself. A stretch has the colour of its tube on the map, says how many pairs it has left and lists its routes when tapped.
// Only a stretch being added to a cable in use says that it is being built: a new cable says so once, below.
function sysLineHtml(s){const U=sysPairUse(s),at=sysPicked(s),E=mapLinks(S.day).sys.by.get(s.id),bs=sysBuilding(s).length&&s.bs||[],part=bs.length<s.segs.length;
  const cut=segs=>{const refs=[s.tr,...segs.map(i=>sysKey(s.id,i))];return remainUntil(x=>LINKCUT_TR.includes(x.type)&&refs.includes(x.ref))>S.day;};
  const go=(segs,cls,name,stubs='')=>{const i=segs[0],on=!!at&&at.segs[0]===i,st=bs.includes(i)?part?tr('common.building'):'':cut(segs)?tr('common.cut'):'';
    return `<button class="syl-go ${cls}${on?' on':''}" style="--c:${E&&E.L[i]?E.L[i].look.col:'var(--ink2)'}" data-act="sysPick" data-args="${esc(JSON.stringify({id:s.id,seg:i}))}" aria-pressed="${on}" aria-label="${esc([name,sysPairUseTxt(U[i]),st,stubs].filter(Boolean).join(', '))}">${cls==='leg'?`<b>${esc(name)}</b> `:''}${sysPairUseTxt(U[i])}${st?` <span class="tag ${bs.includes(i)?'st':'restrictive'}">${st}</span>`:''}${stubs?`<small>◇ ${stubs}</small>`:''}</button>`;};
  return `<section class="syl">`+sysLine(s).map(x=>x.segs?go(x.segs,'str',sysStretchName(s,x),x.stubs?trn('own_sys.n_spare_branching_units',x.stubs):'')
    :x.leg<0?`<div class="syl-at"><b>${esc(CITY[x.c].name)}</b></div>`:`<div class="syl-at bu">${go([x.leg],'leg',sysStretchName(s,{c:x.c}))}</div>`).join('')+'</section>';}
