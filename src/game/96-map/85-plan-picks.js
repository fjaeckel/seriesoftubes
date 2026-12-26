/* Picking the cities of a planned cable system (53-planned-system.js) on the map, while its planner is the panel in front
   (spPick()), and bringing them into view. */
// Why a city on the map cannot be a landing, or ''.
function spWhy(c){if(SPM.n.size>=OWNSYS_MAX)return tr('own_sys.a_system_has_2_to_n_landings',{n:OWNSYS_MAX});if(cnCity(c))return tr('own_cable.nobody_gives_a_foreign_network_a');if(!cityOn(c))return popOffWhy(c);
  if(!landing(c))return tr('own_cable.city_has_no_cable_landing_station',{city:CITY[c].name});return spLand(c)?'':sysFar(c);}
// The city under a finger: one that can be a landing, or is one, goes before a closer one that cannot, unless the tap
// is right on that one.
function spHit(x,y){const ok=c=>SPM.n.has(c)||SPM.add.has(c),h=hitCity(x,y);if(!h||ok(h.id)||Math.hypot(h.sx-x,h.sy+4-y)<=9*iconScale())return h;return hitCity(x,y,28,ok)||h;}
function spHover(x,y){const h=spHit(x,y);UI.hover=h?h.id:null;cv.style.cursor=!h?'grab':spStop(h.id)||SPM.add.has(h.id)?'pointer':'not-allowed';}
// A tap on the map: a new city joins the plan where the list would put it, a landing shows its row in the planner (its ×
// takes it out: a tap that did would undo a double tap), any other city says why not. Never a city's or a link's panel.
function spTap(x,y){const h=spHit(x,y),c=h&&h.id;if(!c)return;const why=spStop(c)?'':spWhy(c);if(why){toast(esc(why),'bad');sfx('err');return;}
  UI.spAt=c;if(spStop(c))renderPanel();else ACT.spAdd({v:c});sfx('click');const r=$('panelBody').querySelector('.sp-at');if(r&&r.scrollIntoView)r.scrollIntoView({block:'nearest'});}
// The part of the map nothing covers, the left panel and a sideways phone's tab bar included.
function spFree(){const F=mapFree(),L=$('left'),t=$('tabbar'),R=e=>e&&!e.hidden?e.getBoundingClientRect():null,l=isPhone()||isTablet()&&L.classList.contains('closed')?null:R(L),b=R(t);
  if(l&&l.width>0)F[0]=Math.max(F[0],l.right);if(b&&b.width>0&&b.width<CW/2)F[0]=Math.max(F[0],b.right);return F;}
function spCenter(x,y){const [l,r,t,b]=spFree();cam.x=x-((l+r)/2-CW/2)/cam.z;cam.y=y-((t+b)/2-CH/2)/cam.z;wrapCam();}
// Opening the planner brings its landings into view, zooming out if they need it; a view that shows them all is left alone.
function spFrame(){const L=UI.sp.lands.map(c=>CITY[c]);if(!L.length)return;const X=[L[0].x];for(let i=1;i<L.length;i++)X.push(X[i-1]+wrapDx(L[i-1].x,L[i].x));
  const x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...L.map(c=>c.y)),y1=Math.max(...L.map(c=>c.y)),[l,r,t,b]=spFree(),m=Math.min(56,(r-l)/6);
  for(const k of [-1,0,1]){const [a,c]=toS(x0,y0,k),[d,e]=toS(x1,y1,k);if(a>=l+m&&d<=r-m&&c>=t+m&&e<=b-m)return;}
  cam.z=clamp(Math.min(cam.z,Math.max(40,r-l-2*m-20)/Math.max(1,x1-x0),Math.max(40,b-t-2*m-20)/Math.max(1,y1-y0)),ZMIN,ZMAX);spCenter((x0+x1)/2,(y0+y1)/2);}
// The search box (93-ui/81-city-pick.js) and the map: the result pointed at lights up, and a city picked out of view is brought into it.
function spPeek(row){if(spPick())UI.hover=row?JSON.parse(row.dataset.args).v:null;}
$('panelBody').addEventListener('pointerover',e=>{if(e.pointerType!=='touch')spPeek(e.target.closest('.cplist [data-act="cpPick"]'));});
$('panelBody').addEventListener('pointerleave',()=>spPeek(null));
function spSeen(c){if(!spPick())return;const C=CITY[c],[l,r,t,b]=spFree();UI.hover=null;for(const k of [-1,0,1]){const [x,y]=toS(C.x,C.y,k);if(x>l+24&&x<r-24&&y>t+24&&y<b-24)return;}spCenter(C.x,C.y);}
