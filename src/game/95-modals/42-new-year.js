/* "Happy New Year" with fireworks over the map, once per device and year, for a player who comes back to a network in
   January (their own clock, from 00:01 on the 1st). It waits for an open window (the release notes) to close, takes no
   clicks (the first tap or key ends it), and with animations off it is a still picture. */
const NY_MS=9000,NY_COLS=['#FF4F9A','#FFD23F','#22C47A','#57C4E5','#B79CFF','#FF8A3D'];
const nyYear=d=>d.getFullYear()>=2027&&d.getMonth()===0&&(d.getDate()>1||d.getHours()*60+d.getMinutes()>=1)?d.getFullYear():0;
function nyGreet(){UI.nyWait=false;const y=nyYear(new Date());
  if(!y||NOC.win||!S||!UI.started||S.lost||pzOn()||wrActive()||document.visibilityState==='hidden'||$('ny'))return;
  if(+lsGet('sot-new-year')>=y)return;
  if(!$('modal').hidden){UI.nyWait=true;return;}
  try{localStorage.setItem('sot-new-year',y);}catch(e){return;} // nowhere to remember it: rather never than on every return
  nyShow(y);}
// The rockets, all of it known at the start, so a frame is a pure function of the time: x and y (0 to 1) of the burst,
// when it goes off (ms), its size, its colours and its sparks (direction and speed; every third one is a ring).
// _rand(), not Math.random(): a seeded game's own dice must not move.
function nyBursts(){const out=[];
  for(let i=0;i<24;i++){const ring=i%3===2,n=ring?36:64,sp=[];
    for(let j=0;j<n;j++){const a=j/n*2*Math.PI+(ring?0:_rand()*.3),v=ring?1:Math.sqrt(.08+.92*_rand());sp.push([Math.cos(a)*v,Math.sin(a)*v]);}
    out.push({x:.1+.8*((i*.618)%1),y:.1+.34*_rand(),t:900+i*275+_rand()*200,r:.8+.4*_rand(),c:NY_COLS[i%6],c2:NY_COLS[(i+(ring?0:1))%6],sp});}
  return out;}
function nyDraw(g,w,h,t,bs){g.clearRect(0,0,w,h);g.lineCap='round';const R0=Math.min(190,Math.max(90,Math.min(w,h)*.27));
  for(const b of bs){const x=b.x*w,y=b.y*h,dt=t-b.t;
    if(dt<0){if(dt<-800)continue; // the rocket on its way up
      const e=1+dt/800,at=k=>h+(y-h)*(1-(1-k)*(1-k)),y1=at(e);g.globalAlpha=1;g.strokeStyle=b.c;g.lineWidth=3.5;g.beginPath();g.moveTo(x,Math.min(h,y1+26*(1-e)+6));g.lineTo(x,y1);g.stroke();continue;}
    const s=dt/1000,life=1.7;if(s>life)continue;
    // Air drag: fast at first, then hanging and falling. A spark is a short line from where it just was.
    const pos=u=>1-Math.exp(-3.2*u),q=pos(s),q0=pos(Math.max(0,s-.09)),R=R0*b.r,f=55*s*s,f0=55*Math.max(0,s-.09)**2;
    g.globalAlpha=Math.min(1,(life-s)/.7);g.lineWidth=1.5+3*(1-s/life);
    for(let k=0;k<2;k++){g.strokeStyle=k?b.c2:b.c;g.beginPath();
      for(let j=k;j<b.sp.length;j+=2){const p=b.sp[j];g.moveTo(x+p[0]*q0*R,y+p[1]*q0*R+f0);g.lineTo(x+p[0]*q*R+.1,y+p[1]*q*R+f);}
      g.stroke();}
    if(s<.12){g.globalAlpha=1-s/.12;g.fillStyle='#fff';g.beginPath();g.arc(x,y,R*.22,0,7);g.fill();}}
  g.globalAlpha=1;}
function nyShow(y){const el=document.createElement('div');el.id='ny';el.setAttribute('role','status');
  el.innerHTML=`<canvas aria-hidden="true"></canvas><div class="ny-t"><b>${tr('new_year.happy_new_year',{year:y})}</b><span>${tr('new_year.may_your_paths_be_diverse')}</span></div>`;
  document.body.appendChild(el);const cv=el.firstChild,g=cv.getContext('2d'),bs=nyBursts(),dpr=Math.min(2,window.devicePixelRatio||1),still=!animOn();
  let w=0,h=0,t=0,was=0,out=false;
  const end=()=>{if(out)return;out=true;removeEventListener('pointerdown',end,true);removeEventListener('keydown',end,true);el.classList.add('out');setTimeout(()=>el.remove(),still?0:600);};
  addEventListener('pointerdown',end,true);addEventListener('keydown',end,true);
  const step=now=>{if(!el.isConnected)return;t+=was?Math.min(50,now-was):0;was=now; // a hidden tab gets no frames: it goes on when seen
    const sized=w!==innerWidth||h!==innerHeight;if(sized){w=innerWidth;h=innerHeight;cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);g.setTransform(dpr,0,0,dpr,0,0);}
    if(!still)nyDraw(g,w,h,t,bs);else if(sized)nyDraw(g,w,h,600,bs.slice(0,7).map((b,i)=>({...b,t:i*60})));
    if(t>=NY_MS)end();requestAnimationFrame(step);};
  requestAnimationFrame(step);}
