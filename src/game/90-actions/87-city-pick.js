// The city picker inside the cable planner and the branch window (93-ui/81-city-pick.js). Only cpPick changes a draft, by
// running the action the picker belongs to; the rest is what the search box shows.
Object.assign(ACT,{
 cpOpen:({act,q})=>{if(!own(CP,act)||!cpBox(act)||cpBox(act).closest('[hidden]'))return;cpShut();UI.cpFrom=UI.cpGot='';UI.cpMore=false;UI.findQ=typeof q==='string'?q:'';UI.findAt=fold(UI.findQ)?0:-1;findFit();
   cpBox(act).outerHTML=cpHtml(act,true,UI.findQ);$('findIn').focus({preventScroll:true});const b=cpBox(act);if(!isPhone()&&b.scrollIntoView)b.scrollIntoView({block:'nearest'});},
 cpClose:()=>cpShut(),
 cpFrom:({c})=>{const el=cpIn();if(!el)return;UI.cpFrom=CP[el.dataset.cp].near.includes(c)?c:'';const f=()=>cpBox(el.dataset.cp).querySelector('.cpfrom'),x=f()?f().scrollLeft:0;if(f()){f().outerHTML=cpFromRow(el.dataset.cp);f().scrollLeft=x;}findDraw();},
 cpMore:()=>{const el=cpIn(),L=$('findList');if(!el)return;UI.cpMore=true;const y=L.scrollTop;L.innerHTML=cpRows(el.dataset.cp,el.value);L.scrollTop=y;},
 // A landing or a spare leaves the box open, empty and in its place on the screen for the next one; the branch window needs just one city.
 cpPick:({act,v})=>{const el=cpIn(act);if(!el||!CP[act].cs.includes(v))return;const top=()=>el.getBoundingClientRect().top,y=top();
   if(CP_STAY.includes(act)){el.value=UI.findQ='';UI.cpMore=false;UI.cpGot=v;UI.findAt=-1;$('findList').scrollTop=0;}else cpShut();
   ACT[act]({v});spSeen(v);const sc=el.isConnected&&el.closest('.scroll');if(sc)sc.scrollTop+=top()-y;if(byKeys){const f=cpIn(act)||cpBox(act)&&cpBox(act).querySelector('button');if(f)f.focus({preventScroll:true});}},
});
