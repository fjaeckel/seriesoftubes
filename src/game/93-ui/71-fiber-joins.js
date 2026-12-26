// Real optics: a fiber's joins (20-world/67-fiber-joins.js). On a joined fiber its spans and the unjoin button; on any
// of your land fibers, the others that meet it at a POP, each with the join it would make. Nothing without the option.
function jnSection(l){if(!optRw()||l.kind!=='df'||!l.own||l.sub||l.cable||l.seat||l.cs||l.ready>S.day)return '';
  const N=c=>CITY[c].name,cs=jnCands(l);let h='';
  if(l.spans){const hs=jnHops(l,l.a),q=jnSplit(l),busy=S.biz.some(b=>b.link===l.id),nop=!S.pops[q.mid];
    h+=`<p class="lead">${tr('joins.joined_lead',{cities:hs.slice(1).map(x=>N(x[1])).join(', ')})}</p>`+hs.map(([s,f,t])=>`<div class="kv"><span>${tr('joins.span_a_b',{a:N(f),b:N(t)})}</span><b>${tr('joins.km_ms',{km:s.km.toLocaleString(),ms:linkLat(s).toFixed(1)})}</b></div>`).join('')+
      `<div class="btns">${btn(q.cost?tr('joins.unjoin_price',{city:N(q.mid),price:fmt$(q.cost)}):tr('joins.unjoin_at',{city:N(q.mid)}),'unjoinDf',{id:l.id},'ghost sm',busy||nop||!!q.why||S.cash<q.cost)}</div>`+
      `<p class="note">${busy?tr('joins.why_customers',{a:N(l.a),b:N(l.b)}):nop?tr('joins.why_no_pop',{city:N(q.mid)}):q.why?esc(q.why):tr('joins.unjoin_note',{city:N(q.mid)})}</p>`;}
  if(cs.length){h+=`<p class="note">${tr('joins.join_lead')}</p>`;
    for(const {l:x,b,why} of cs){const a=jnOther(l,b),c=jnOther(x,b),km=l.km+x.km,lat=linkLat(l)+linkLat(x),bz=why?[]:jnBiz(l,x),ask=bz.length>0&&UI.confirm===`jn:${l.id}:${x.id}:${bz.length}`;
      h+=`<div class="row"><div class="grow"><div class="nm">${tr('joins.with_a_b',{a:N(b),b:N(c)})}</div><div class="meta">${tr('joins.makes_a_c',{a:N(a),c:N(c),km:km.toLocaleString(),ms:lat.toFixed(1)})}</div>${why?`<div class="why">${esc(why)}</div>`:bz.length?`<div class="why">${trn('joins.ends_n_rentals',bz.length,{price:fmt$(bz.reduce((s,z)=>s+bizMo(z),0))})}</div>`:''}</div>${btn(ask?tr('joins.really_join'):tr('joins.join_at',{city:N(b)}),'joinDf',{id:l.id,to:x.id},ask?'red sm':'sm',!!why)}</div>`;}}
  return h?`<section><h3>${tr('joins.title')}</h3>${h}</section>`:'';}
