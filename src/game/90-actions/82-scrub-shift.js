/* ---------- Scrub Shift: the War Room's actions (85-incidents/15-17-scrub-shift*.js) ----------
   A fight is picked by id (a pane names its own: a line typed into one fight never lands in another, even one that has
   ended meanwhile), or without one the fight the War Room shows (UI.wrTab). The console's lines live in UI.wrCon, never
   in S, as plain text: the War Room escapes them where it draws them. */
const wrCur=id=>id!==undefined&&id!==null&&id!==''?wrFight(String(id)):wrFight(UI.wrTab)||wrFight();
const wrBool=v=>v===true||v===1||v==='1'||v==='on'||v==='true';
function wrConPush(lines){const L=UI.wrCon||(UI.wrCon=[]);L.push(...lines);if(L.length>80)L.splice(0,L.length-80);}
Object.assign(ACT,{
 wrOpen:({id}={})=>{if(!wrOn())return;const was=UI.wrOpen;UI.wrOpen=true;UI.wrPeek=false;const f=wrFight(id);if(f)UI.wrTab=f.id;if(!was&&wrActive())UI.wrPanTo=UI.wrTab||S.wr.f[0].id;
   if(!$('dash').hidden)ACT.dashClose();if(!$('modal').hidden&&$('modal').className==='wrpm')closeModal();sfx('click');renderAll();},
 // Without handover the War Room only closes (the clock still holds); with it the night shift plays out the rest.
 wrClose:({id,handover}={})=>{if(!wrOn())return;if(wrBool(handover)){const L=id!==undefined&&id!==null?[wrFight(id)].filter(Boolean):(S.wr?S.wr.f.slice():[]);for(const f of L)wrResolve(f,true);if(!wrActive())UI.wrOpen=false;after();return;}
   UI.wrOpen=false;renderAll();},
 // Not on a clock an agent keeps (UI.clockLocked): nobody stops that one, as with the day clock's speed buttons.
 wrPause:()=>{if(!S.wr)return;if(UI.clockLocked)return {err:'clock locked'};S.wr.pz=!S.wr.pz;sfx('click');after();},
 // A speed also starts a paused clock, as the game's own speed buttons do (and a phone's one button cycles through them).
 wrSpeed:({v}={})=>{if(!S.wr||![1,2,4].includes(+v))return;if(UI.clockLocked)return {err:'clock locked'};S.wr.spd=+v;S.wr.pz=false;sfx('click');after();},
 wrAddRule:({id,where,act,val,conds}={})=>{const f=wrCur(id),r=wrRuleAdd(f,{where,act,val,conds});
   if(r.err){wrConPush([{k:'err',t:r.err}]);sfx('err');}else{wrConPush([{k:'out',t:tr('wr.con_added',{id:r.id,s:r.s})}]);sfx('click');}after();return r;},
 wrDelRule:({id}={})=>{if(!wrRuleDel(id))return;sfx('click');after();},
 wrDelAll:()=>{if(!S||!wrRules().length)return;S.wrRules=[];sfx('click');after();},
 wrRtbh:({id,on}={})=>{const f=wrCur(id);if(!f||!wrSet(f,'rtbh',wrBool(on)))return;sfx(wrBool(on)?'alert':'click');after();},
 wrDivert:({id,on}={})=>{const f=wrCur(id);if(!f||!wrSet(f,'divert',wrBool(on))){if(f)wrConPush([{k:'err',t:tr('wr.con_no_scrub')}]);renderAll();return;}sfx('click');after();},
 wrKnob:({id,k,on}={})=>{const f=wrCur(id);if(!f||!wrSet(f,k,wrBool(on))){if(f)wrConPush([{k:'err',t:tr('wr.con_knob_no',{k:String(k||'').slice(0,40)})}]);renderAll();return;}sfx('click');after();},
 wrCmd:({id,line}={})=>{if(!wrOn())return;const out=wrCmd(wrCur(id),line);wrConPush(out);after();return out;},
 /* ---------- the War Room's own screen: panes, the traffic view and the rule builder (93-ui/92-93-war-room*.js) ---------- */
 wrFocus:({id}={})=>{if(!wrFight(id))return;UI.wrTab=id;UI.wrArm=false;renderAll();},
 wrPane:({p}={})=>{if(!WR_PANES.includes(p))return;UI.wrPane=p;UI.wrPeek=false;wrRender();},
 wrField:({f}={})=>{if(!WR_FIELDS.includes(f))return;UI.wrFld=f;UI.wrPane='traffic';wrRender();},
 wrPoint:({p}={})=>{UI.wrPt=String(p||'target');UI.wrPane='traffic';wrRender();},
 wrUnit:({u}={})=>{UI.wrUnit=u==='pps'?'pps':'bps';wrRender();},
 // A tapped value becomes a match; the same value again takes it out. Another value of a field replaces the first (a
 // packet has one source port: two would match nothing).
 wrTap:({ins}={})=>{const T=String(ins||'').split(' ').filter(Boolean);if(!T.length||!wrConds(T.join(' ')).c.length)return;const B=wrB();
   if(T.every(t=>B.m.includes(t)))B.m=B.m.filter(t=>!T.includes(t));
   else{const F=new Set(T.map(t=>WR_CRE.exec(t)).filter(Boolean).filter(m=>m[2]==='=').map(m=>m[1]));B.m=B.m.filter(t=>{const m=WR_CRE.exec(t);return !(m&&F.has(m[1]));});for(const t of T)if(!B.m.includes(t))B.m.push(t);}
   UI.wrMsg=null;haptic(8);sfx('click');wrRender();},
 wrMatchAdd:()=>{const el=$('wrMatchIn'),v=el?el.value.trim():'';if(!v)return;const P=wrConds(v),B=wrB();
   if(P.bad){UI.wrMsg={k:'err',t:tr('wr.con_bad_cond',{c:P.bad})};sfx('err');wrRender();return;}
   for(const t of P.c.map(wrCondTxt).concat(P.all?['all']:[]))if(!B.m.includes(t))B.m.push(t);el.value='';UI.wrMsg=null;wrRender();},
 wrMatchDel:({m}={})=>{const B=wrB();B.m=B.m.filter(t=>t!==m);wrRender();},
 wrPlace:({w}={})=>{const B=wrB();w=String(w||'');B.w=B.w.includes(w)?B.w.filter(x=>x!==w):B.w.concat([w]);UI.wrMsg=null;wrRender();},
 wrActSet:({a,v}={})=>{const B=wrB();B.a=a==='limit'?'limit':'drop';if([10,100,1000].includes(+v))B.v=+v;wrRender();},
 wrClear:()=>{UI.wrB=null;UI.wrMsg=null;wrRender();},
 // The rule as built, at every place picked: one rule each, as the console would deploy them. A rule built somewhere else (the
 // NOC window's War Room) comes with its places (comma-separated), action and matches; what fails there comes back as a toast.
 wrDeploy:({id,where,act,val,conds}={})=>{const ext=where!==undefined,f=wrCur(id),B=ext?{w:String(where).split(',').filter(Boolean).slice(0,40),a:act,v:val,m:[String(conds||'')]}:wrB();
   if(!f||!B.w.length||!B.m.join('').trim())return;const ok=[],bad=[];
   for(const w of B.w){const r=wrRuleAdd(f,{where:w,act:B.a,val:B.v,conds:B.m.join(' ')});if(r.err)bad.push(r.err);else ok.push(r);}
   wrConPush(ok.map(r=>({k:'out',t:tr('wr.con_added',{id:r.id,s:r.s})})).concat(bad.map(t=>({k:'err',t}))));
   if(ext){if(bad.length)toast(esc(bad[0]),'bad');}else{UI.wrMsg=bad.length?{k:'err',t:bad[0]}:{k:'ok',t:trn('wr.deployed_n',ok.length)};if(!bad.length)B.w=[];}sfx(bad.length?'err':'click');after();},
 wrSend:({id}={})=>{const el=$('wrIn'),v=el?el.value.trim():'';if(!v)return;el.value='';UI.wrHi=-1;ACT.wrCmd({id,line:v});const e2=$('wrIn');if(e2&&!isPhone())e2.focus();},
 wrArm:({on}={})=>{UI.wrArm=wrBool(on);renderAll();},
 // Down to its peek, the sheet shows the map: other sheets get out of the way and the map moves to the fight.
 wrSheet:()=>{UI.wrPeek=!UI.wrPeek;if(UI.wrPeek){UI.sel=null;UI.leftOpen=false;UI.wrPanTo=UI.wrTab;renderAll();}else wrRender();},
 wrTutOff:()=>{UI.wrTutOff=true;wrRender();},
 wrPost:({i}={})=>{if(!(UI.wrDone||[])[+i])return;if(!$('dash').hidden)ACT.dashClose();wrPmOpen(+i);},
});
