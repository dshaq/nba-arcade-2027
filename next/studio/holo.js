/* Card Studio · HOLO ENGINE (our own; techniques learned from studying how holo cards are recreated on the web):
   · a texture says WHERE the foil is (stars, glitter, bubbles), drawn here on a canvas
   · it's multiplied by a big rainbow whose position follows the tilt, so each spot's colour depends on where it is AND the angle
   · two or three textures move at different speeds, so different sparkles light up at different angles
   · strength follows the tilt (--pd = how far from straight-on), so it's quiet head-on and blazes when tilted */
(function(){
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(20261202);
function cv(w,h,draw,clear){ const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); if(!clear){ g.fillStyle='#000'; g.fillRect(0,0,w,h); } draw(g,w,h); return c.toDataURL(); }
function star(g,x,y,r,pts,thin){ g.save(); g.translate(x,y); g.rotate(rnd()*Math.PI/pts);
  const grd=g.createRadialGradient(0,0,0,0,0,r); grd.addColorStop(0,'#fff'); grd.addColorStop(.35,'rgba(255,255,255,.9)'); grd.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=grd;
  g.beginPath(); for(let i=0;i<pts*2;i++){ const a=i*Math.PI/pts, rr=i%2?r*thin:r; g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr); } g.closePath(); g.fill();
  g.fillStyle='#fff'; g.beginPath(); g.arc(0,0,Math.max(.8,r*.16),0,7); g.fill(); g.restore(); }
function dot(g,x,y,r){ const grd=g.createRadialGradient(x,y,0,x,y,r); grd.addColorStop(0,'#fff'); grd.addColorStop(.5,'rgba(255,255,255,.7)'); grd.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=grd; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
const W=300,H=420;
const T={
  // STARLIGHT: three layers like the photo: fine dots, small 4/8-point stars, a few big flares
  st1: cv(W,H,g=>{ for(let i=0;i<260;i++) dot(g,rnd()*W,rnd()*H,1+rnd()*2.4); }),
  st2: cv(W,H,g=>{ for(let i=0;i<90;i++) star(g,rnd()*W,rnd()*H,4+rnd()*5,rnd()<.6?4:8,.16+rnd()*.1); }),
  st3: cv(W,H,g=>{ for(let i=0;i<16;i++) star(g,rnd()*W,rnd()*H,9+rnd()*8,rnd()<.5?4:8,.11); }),
  // COSMOS: soft bubbles of different sizes with a few stars
  cos: cv(W,H,g=>{ for(let i=0;i<26;i++){ const x=rnd()*W,y=rnd()*H,r=5+rnd()*20, grd=g.createRadialGradient(x,y,r*.55,x,y,r); grd.addColorStop(0,'rgba(255,255,255,.08)'); grd.addColorStop(.85,'rgba(255,255,255,.55)'); grd.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=grd; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
    for(let i=0;i<40;i++) star(g,rnd()*W,rnd()*H,2+rnd()*4,4,.2); }),
  // SPARKLE: glitter flecks, two sets that flash at different angles
  gl1: cv(120,168,g=>{ for(let i=0;i<520;i++){ g.fillStyle=`rgba(255,255,255,${.55+rnd()*.45})`; g.fillRect(Math.floor(rnd()*120),Math.floor(rnd()*168),1,1); } },1),
  gl2: cv(120,168,g=>{ for(let i=0;i<520;i++){ g.fillStyle=`rgba(255,255,255,${.55+rnd()*.45})`; g.fillRect(Math.floor(rnd()*120),Math.floor(rnd()*168),1,1); }
    for(let i=0;i<14;i++){ const x=Math.floor(rnd()*118)+1,y=Math.floor(rnd()*166)+1; g.fillStyle='#fff'; g.fillRect(x-1,y,3,1); g.fillRect(x,y-1,1,3); } },1),
};
const R=document.documentElement.style; for(const [k,v] of Object.entries(T)) R.setProperty('--h-'+k,`url(${v})`);
window.HOLO=T;
})();
