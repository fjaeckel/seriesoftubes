// A Wholesale game with a peering dispute running, for the routing suites (route-cache, routing-reference): the
// Wholesale market changes who reaches whom without touching the graph,
// so its every state has to route the same with the kept tables and with the reference allocation.
// BUILD: a dozen POPs with broadband, a backbone, two carriers each, every exchange with a route server, a Selective
// policy with the highest bar, 90 days of signing transit prospects, then PNIs with content and big selective networks.
// DISPUTE(ga): three networks the dispute machinery would touch, each its own way, kept in window.__D as {pni, ix, let}:
//   pni  a network with a PNI and sessions, in a dispute (a grudge in effect, 'ratio'): its PNIs and sessions go dark;
//   ix   a network with sessions only, under notice until day ga, dark from then (one that does not decide, and so
//        cannot withdraw it, in the coming week);
//   let  a network the policy refuses, let in by the player (an exception, ovr 'peer').
const BUILD = String.raw`(()=>{UI.pitched=true;beginGame('Wholesale','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale'],chaos:'none'}});if(UI.pendGame)ACT.pitchSkip();closeModal();
  S.cash=1e13;S.lvl=LEVELS.length;S.won=true;for(const g of GOALS)S.done[g.id]=0;S.tut=null;UI.speed=0;
  const top=RG.findIndex(r=>r.lvl===LEVELS.length&&r.maxP===PORT.length-1),cs=ALLC.filter(c=>!CITY[c].ixOnly&&!CITY[c].cn).sort((a,b)=>CITY[b].P-CITY[a].P||(a<b?-1:1)).slice(0,12);
  for(const c of cs){if(!S.pops[c])ACT.buildPop({city:c});const p=S.pops[c];if(!p)continue;p.rgen=top>=0?top:RG.length-1;p.routers=RMAX;if(!p.bb)ACT.launchBB({city:c});}
  const pops=Object.keys(S.pops),T=PORT.length-1;
  const L=(a,b)=>{for(let t=T;t>0;t--){if(a===b||pairLinks(a,b).length)return;UI.pending=null;UI.via=null;UI.lmode='wave';UI.route='diverse';try{openLinkModal(a,b);ACT.buildLink({tier:t});}catch(e){}closeModal();}};
  for(const a of pops)for(const b of pops.filter(b=>b!==a).sort((x,y)=>kmBetween(a,x)-kmBetween(a,y)||(x<y?-1:1)).slice(0,3))L(a,b);
  for(const l of S.links)l.ready=0;
  for(const c of pops)for(const t of NETS.filter(n=>n.price&&sellsAt(n,c)&&(n.type==='t1'||n.type==='t2')).slice(0,2))ACT.buyTransit({city:c,net:t.id,tier:T});
  for(const c of pops)for(const x of ixIdsIn(c)){try{ACT.buyIx({city:x,tier:T,signed:true});}catch(e){}closeModal();if(S.ixp[x]!==undefined&&!S.rs[x])ACT.rs({city:x});}
  compute();ACT.peerPol({p:'selective',bar:TX_BAR.length-1,ok:true});closeModal();ACT.txCut({i:TX_CUT.length-1});
  S.nextFail=S.nextEvent=S.day+9999;compute();
  for(let d=0;d<90;d++){for(const o of S.offers.slice())if(o.type==='tcust')ACT.accept({id:o.id});closeModal();dayTick();}
  for(const c of pops.slice(1,7))for(const n of NETS.filter(n=>(n.type==='cdn'||txBigSel(n))&&n.pops.includes(c)).slice(0,4)){ACT.pni({city:c,net:n.id,tier:T-1});closeModal();}
  for(const p of S.pni)p.ready=0;compute();
})()`;
const DISPUTE = (ga) => String.raw`(()=>{const ses=id=>Object.keys(S.ixp).some(x=>ixSessions(x).has(id)),bad=id=>txCust(id)||S.tx.m[id]||S.tx.ovr[id],
    busy=id=>{const k=(TX_SLOT-txH(id,'slot')%TX_SLOT)%TX_SLOT;for(let d=1;d<8;d++)if((S.day+d)%TX_SLOT===k)return true;return false;};
  const lit=[...new Set(S.pni.filter(p=>pniOn(p)).map(p=>p.net))].filter(id=>!bad(id)),
    pni=lit.sort((a,b)=>txBigSel(NET[b])-txBigSel(NET[a])||(a<b?-1:1))[0],
    ix=NETS.find(n=>n.type!=='t1'&&!lit.includes(n.id)&&!bad(n.id)&&ses(n.id)&&!busy(n.id)).id,
    let_=NETS.find(n=>{if(n.fed||bad(n.id)||lit.includes(n.id)||!txLetCan(n))return false;S.tx.ovr[n.id]={k:'peer',d:S.day};if(ses(n.id))return true;delete S.tx.ovr[n.id];return false;}).id;
  S.tx.m[pni]={md:-30,gu:S.day+180,gw:'ratio'};
  S.tx.m[ix]={md:-10,gu:${ga}+180,gw:'vol',ga:${ga}};
  window.__D={pni,ix,let:let_};return JSON.stringify(__D);})()`;
module.exports = { BUILD, DISPUTE };
