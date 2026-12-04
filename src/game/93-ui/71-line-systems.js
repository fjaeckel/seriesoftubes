/* Real optics: a fiber's pairs, each with its line system and what rides it (60-features/39-line-systems.js). Change opens
   the menu of line systems under that pair; the button to light the next pair opens it under the pair to come. */
// The line systems a fiber runs, for the folded section's one line.
const sysNames=l=>optRw()&&!l.sub?[...new Set(sysYs(l))].map(y=>DF_SYS[y].n).join(' + '):DF_SYS[l.sys].n;
function sysMenu(l,p){const nw=p>=pN(l),rs=!nw&&mntRiders(l).length;
  return `<div class="seg sysm">${Object.keys(DF_SYS).filter(sysOk).map(y=>{const Y=DF_SYS[y],why=pairSysWhy(l,p,y),c=pairSysCost(l,p,y),rx=Y.reachX&&Y.reachX!==1?` · ${tr('line_systems.reach_x',{p:(Y.reachX>1?'+':'−')+pct(Math.abs(Y.reachX-1))})}`:'';
    const plan=nw||why?'':migPlan(l,p,y),note=why||(plan==='grow'?tr('line_systems.in_place_no_outage'):plan==='move'?tr('line_systems.no_outage'):plan?(rs?tr('line_systems.a_booked_night',{n:MNT_NOTICE}):tr('line_systems.a_night_dark')):'');
    return btn(`${Y.n} <small>${fmt$(c)} · ${Y.ghz.toLocaleString()} GHz${rx}${note?`<br>${esc(note)}`:''}</small>`,nw?'addPair':'pairSys',nw?{id:l.id,sys:y}:{id:l.id,p,y},'ghost sm',!!why||S.cash<c);}).join('')}</div>`;}
function pairRows(l){if(!optRw()||l.sub||l.kind!=='df')return '';const ys=sysYs(l),k=sysPack(l,pDown(l),ys),o=UI.pairSys&&UI.pairSys.id===l.id?UI.pairSys.p:-1,dn=pDown(l);
  let h=ys.map((y,p)=>{const q=k.P[p],Y=DF_SYS[y];return `<div class="row"><div class="grow"><div class="nm">${tr('line_systems.pair_n_sys',{n:p+1,sys:Y.n})}${p===dn?` <span class="tag restrictive">${tr('line_systems.dark_tonight')}</span>`:''}${l.mnt&&l.mnt.p===p?` <span class="tag st">${tr('line_systems.to_sys_on_date',{sys:DF_SYS[l.mnt.y].n,date:dateStr(l.mnt.day)})}</span>`:''}</div>
    <div class="meta">${p===dn?'':trn('line_systems.n_optics_x_of_y_ghz',q.n,{x:(Y.ghz-q.room).toLocaleString(),y:Y.ghz.toLocaleString()})}</div></div>${btn(tr('line_systems.change'),'pairSysOpen',{id:l.id,p},o===p?'pink sm':'ghost sm',!!l.mnt)}</div>${o===p?sysMenu(l,p):''}`;}).join('');
  if(o===ys.length&&l.own)h+=`<p class="note">${tr('line_systems.pick_the_next_pair')}</p>${sysMenu(l,o)}`;
  return h;}
