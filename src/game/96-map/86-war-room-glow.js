/* ---------- Scrub Shift: where the flood comes in (93-ui/92-war-room.js) ----------
   While a fight is on, each POP the flood enters at pulses red, bigger for more flood arriving there (the fight's last
   second, WR_LAST: no work of its own), and the target wears a gold ring. Dots only, so the WebGL map batches them with
   its sprites and the 2D map draws them as circles. Nothing at all without a fight. */
function wrMapGlow(ks,now){if(!S.wr||!S.wr.f.length)return;const f=wrFight(UI.wrTab)||S.wr.f[0],r=WR_LAST.get(f);if(!r)return;
  let mx=0;for(const c in r.city)if(r.city[c].up>mx)mx=r.city[c].up;
  const k0=Math.min(1.5,Math.max(0.6,cam.z/1.4)),ph=(now%1500)/1500;
  for(const k of ks){
    if(mx>0)for(const c in r.city){const q=r.city[c],C=CITY[c];if(!C||!(q.up>0))continue;const [x,y]=toS(C.x,C.y,k);if(x<-90||x>CW+90||y<-90||y>CH+90)continue;
      const R0=(16+34*Math.sqrt(q.up/mx))*k0,leak=q.port>0?Math.min(1,q.out/q.port):0;
      dot(x,y,R0*(0.45+0.55*ph),'#FF4D5E',0.6*(1-ph));dot(x,y,R0*0.5,leak>0.5?'#FF4D5E':'#FF8A3D',0.3+0.2*leak);}
    const T=CITY[f.tc];if(T){const [x,y]=toS(T.x,T.y,k);if(x>-60&&x<CW+60&&y>-60&&y<CH+60){const b=0.5+0.5*Math.sin(now/260);dot(x,y,(20+4*b)*k0,'#FFD23F',0.22+0.12*(1-r.tf));}}}}
