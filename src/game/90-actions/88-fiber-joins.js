// Real optics: joining two of your fibers at a POP, and unjoining (20-world/67-fiber-joins.js).
Object.assign(ACT,{
 joinDf:({id,to})=>{const x=S.links.find(l=>l.id===id),y=S.links.find(l=>l.id===to),why=jnWhy(x,y);if(why===null)return;if(why){toast(esc(why),'bad');sfx('err');return;}
   // Customers on them go with the join, so it asks first.
   const gone=new Set(jnBiz(x,y)),ck='jn:'+id+':'+to+':'+gone.size;if(gone.size&&UI.confirm!==ck){UI.confirm=ck;renderPanel();return;}UI.confirm=null;if(gone.size){S.biz=S.biz.filter(z=>!gone.has(z));CM_V++;}
   const {l,back}=jnMake(x,y),b=jnOther(l.spans[0],l.a);
   S.spares=S.spares||{};for(const o of [...(x.ch||[]),...(y.ch||[])])S.spares[o]=(S.spares[o]||0)+1;for(const o of l.ch)S.spares[o]--;
   S.offers=S.offers.filter(o=>o.link!==x.id&&o.link!==y.id);S.links=S.links.filter(z=>z!==x&&z!==y);S.links.push(l);lpJoin(x,y,l);prunePairMet();UI.sel={type:'link',id:l.id};
   toast(tr('joins.joined_toast',{a:CITY[l.a].name,b:CITY[b].name,c:CITY[l.b].name,km:l.km.toLocaleString(),ms:linkLat(l).toFixed(1)}),'good');if(back)toast(trn('links.n_optic_back_on_the_spares_shelf',back),'good');sfx('build');after();},
 // Some of their spare pairs only (20-world/68-fiber-pairs.js): nothing on the two fibers changes.
 jnPairs:({id,to,n})=>{UI.jnP={k:id+':'+to,n:+n};renderPanel();},
 joinPairs:({id,to,n})=>{const x=S.links.find(l=>l.id===id),y=S.links.find(l=>l.id===to),why=jnWhy(x,y,true);if(why===null)return;if(why){toast(esc(why),'bad');sfx('err');return;}
   n=+n;const mx=jnPairMax(x,y);if(!Number.isInteger(n)||n<1)return;if(n>mx){toast(trn('joins.only_n_spare',mx),'bad');sfx('err');return;}if(!spend(jnPairCost(x,y)))return;
   const l=jnMakePairs(x,y,n);S.links.push(l);S.offers=S.offers.filter(o=>o.type!=='pairs'||o.link!==x.id&&o.link!==y.id);UI.jnP=null;UI.confirm=null;UI.sel={type:'link',id:l.id};
   toast(trn('joins.pairs_joined_toast',n,{a:CITY[l.a].name,b:CITY[jnMid(x,y)].name,c:CITY[l.b].name}),'good');sfx('build');after();},
 unjoinDf:({id})=>{const l=S.links.find(z=>z.id===id);if(!optRw()||!l||!l.spans)return;
   const q=jnSplit(l),site=osOnly(q.mid);if(!rdmNode(q.mid)){toast(tr('joins.why_no_node',{city:CITY[q.mid].name}),'bad');sfx('err');return;}if(q.why){toast(esc(q.why),'bad');sfx('err');return;}
   // Customers on it go with it, so it asks first, as a join does.
   const gone=new Set(S.biz.filter(b=>b.link===l.id)),ck='uj:'+id+':'+gone.size;if(gone.size&&UI.confirm!==ck){UI.confirm=ck;renderPanel();return;}
   if(!site&&!portGate(q.mid,q.ls.reduce((a,z)=>z.ch.reduce((n,o)=>n+chPorts(o,q.mid,undefined,z),a),0))||!spend(q.cost))return;
   UI.confirm=null;if(gone.size){S.biz=S.biz.filter(z=>!gone.has(z));CM_V++;}S.offers=S.offers.filter(o=>o.link!==l.id);
   const [p,r]=q.ls;S.spares=S.spares||{};for(const o in q.used)S.spares[o]=(S.spares[o]||0)-q.used[o];lpUnjoin(l,p,r);S.links=S.links.filter(z=>z!==l);S.links.push(p,r);for(const z of q.ls)z.cut=cutLeft(z);
   const back=jnBack(p);jnBack(r);prunePairMet();UI.sel={type:'link',id:back.id};
   toast(tr('joins.unjoined_toast',{a:CITY[l.a].name,b:CITY[q.mid].name,c:CITY[l.b].name}),'good');sfx('build');after();},
});
FREEZE_ACTS.push('joinDf','joinPairs','unjoinDf');
