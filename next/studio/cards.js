/* Card Studio · card engine: the new base template (big + small), 20 finishes, 17 borders,
   plus portrait foil, season emblem and sleeves. Built from Card Shape Lab's fx.js. */
(function(){
const PORTRAITS='https://ipsngddnavymcmfbbcxu.supabase.co/storage/v1/object/public/player-portraits';
const pimg=(t,n)=>`${PORTRAITS}/${t}/${encodeURIComponent(n)}.jpeg`;
const pcut=(t,n)=>`/cutouts/${t}/${encodeURIComponent(n).replace(/'/g,'%27')}.webp?v=2`;
const PLAYERS=[['Jayson','Tatum','BOS','Boston Celtics','#007a33','7:30 PM','41','F'],['Shai','Gilgeous-Alexander','OKC','Oklahoma City Thunder','#007ac1','8:00 PM','52','G'],['Victor','Wembanyama','SAS','San Antonio Spurs','#8a96a0','8:30 PM','58','C']];

/* ── generated textures ── */
let seed=11; const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
const cv=(w,h,f)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; f(c.getContext('2d'),w,h); return c; };
const set=(k,c,t='image/png')=>document.documentElement.style.setProperty(k,`url(${c.toDataURL(t,.85)})`);
set('--glit',cv(256,256,(g,w,h)=>{ for(let i=0;i<260;i++){ const x=R()*w,y=R()*h,s=R()<.85?R()*1.6+.4:R()*2.5+2; g.fillStyle=['#fff','#fff6c4','#ffd1f4','#c4f4ff'][i%4]; g.globalAlpha=.5+R()*.5;
  if(s>2){ g.fillRect(x-s*2,y-.5,s*4,1); g.fillRect(x-.5,y-s*2,1,s*4); } g.beginPath(); g.arc(x,y,s/2,0,7); g.fill(); } }));
(function(){ const W=300,H=420,N=80, P=[...Array(N)].map(()=>[R()*W,R()*H,R()]);
  const lines=cv(W,H,(g)=>{}), shards=cv(W,H,()=>{}); const lg=lines.getContext('2d'), sg=shards.getContext('2d');
  const L=lg.createImageData(W,H), S=sg.createImageData(W,H);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let d1=1e9,d2=1e9,i1=0; for(let i=0;i<N;i++){ const dx=x-P[i][0],dy=y-P[i][1],d=dx*dx+dy*dy; if(d<d1){d2=d1;d1=d;i1=i;} else if(d<d2) d2=d; }
    const e=Math.sqrt(d2)-Math.sqrt(d1), o=(y*W+x)*4, a=e<.9?255:e<2?110:0; L.data[o]=L.data[o+1]=L.data[o+2]=255; L.data[o+3]=a;
    const v=P[i1][2]; S.data[o]=S.data[o+1]=S.data[o+2]=v>.5?255:0; S.data[o+3]=Math.round(40+v*90); }
  lg.putImageData(L,0,0); sg.putImageData(S,0,0); set('--ice',lines); set('--shards',shards); })();
set('--frost',cv(300,420,(g,w,h)=>{ g.strokeStyle='rgba(235,250,255,.75)'; g.lineCap='round';
  const br=(x,y,a,l,d)=>{ if(d>5||l<3) return; const x2=x+Math.cos(a)*l, y2=y+Math.sin(a)*l; g.lineWidth=Math.max(.5,2.2-d*.4); g.beginPath(); g.moveTo(x,y); g.lineTo(x2,y2); g.stroke();
    br(x2,y2,a+(R()-.5)*.6,l*.75,d+1); if(R()<.8) br(x+(x2-x)*.5,y+(y2-y)*.5,a+(R()<.5?1:-1)*(.6+R()*.5),l*.5,d+1); };
  for(let i=0;i<60;i++){ const s=Math.floor(R()*4); const [x,y,a]=[[R()*w,0,Math.PI/2],[R()*w,h,-Math.PI/2],[0,R()*h,0],[w,R()*h,Math.PI]][s]; br(x,y,a+(R()-.5)*.9,25+R()*40,0); } }));
set('--stars',cv(300,300,(g,w,h)=>{ for(let i=0;i<220;i++){ g.fillStyle=`rgba(255,255,255,${.3+R()*.7})`; const s=R()<.9?1:2.2; g.fillRect(R()*w,R()*h,s,s); }
  for(let i=0;i<7;i++){ const x=R()*w,y=R()*h; g.fillStyle='#fff'; g.fillRect(x-5,y-.5,10,1); g.fillRect(x-.5,y-5,1,10); } }));
set('--mosaic',cv(140,196,(g,w,h)=>{ for(let y=0;y<h;y+=7) for(let x=0;x<w;x+=7){ const v=R(); g.fillStyle=`rgba(255,255,255,${.15+v*.85})`; g.fillRect(x+.6,y+.6,5.8,5.8); } }));
set('--camo',cv(300,420,(g,w,h)=>{ g.fillStyle='#bbb'; g.fillRect(0,0,w,h); ['#888','#555','#e6e6e6','#333'].forEach(c=>{ g.fillStyle=c; for(let i=0;i<22;i++){ const x=R()*w,y=R()*h; g.beginPath(); for(let a=0;a<6.3;a+=.7){ const r=14+R()*24; g.lineTo(x+Math.cos(a)*r*1.4,y+Math.sin(a)*r); } g.fill(); } }); }));
set('--caus',cv(256,256,(g,w,h)=>{ const d=g.createImageData(w,h), k=Math.PI*2/w;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const v=Math.sin(x*k*3+Math.sin(y*k*2)*2.2)+Math.sin(y*k*3+Math.sin(x*k*4)*1.8)+Math.sin((x+y)*k*2+Math.sin(x*k*1)*1.5); const a=Math.max(0,1-Math.abs(v)*1.6); const o=(y*w+x)*4; d.data[o]=d.data[o+1]=d.data[o+2]=255; d.data[o+3]=Math.round(a*a*255); }
  g.putImageData(d,0,0); }));
set('--wood',cv(300,420,(g,w,h)=>{ for(let p=0;p<w;p+=38){ const base=[201,138,75].map(v=>v+(R()-.5)*26); g.fillStyle=`rgb(${base})`; g.fillRect(p,0,38,h);
    for(let i=0;i<14;i++){ g.strokeStyle=`rgba(${R()<.5?'90,45,10':'255,220,170'},${.1+R()*.2})`; g.lineWidth=.6+R()*1.4; g.beginPath(); const x0=p+R()*38; for(let y=0;y<=h;y+=20) g.lineTo(x0+Math.sin(y*.02+i)*2.5,y); g.stroke(); }
    g.fillStyle='rgba(60,30,8,.55)'; g.fillRect(p,0,1.2,h); }
  const gl=g.createLinearGradient(0,0,w,h); gl.addColorStop(0,'rgba(255,255,255,.18)'); gl.addColorStop(.5,'rgba(255,255,255,0)'); gl.addColorStop(1,'rgba(255,255,255,.1)'); g.fillStyle=gl; g.fillRect(0,0,w,h); }));
set('--marble',cv(300,420,(g,w,h)=>{ g.fillStyle='#f3f1ee'; g.fillRect(0,0,w,h); g.lineCap='round';
  for(let i=0;i<16;i++){ g.strokeStyle=`rgba(${R()<.3?'170,140,90':'110,115,125'},${.15+R()*.35})`; g.lineWidth=.5+R()*2.5; g.filter=`blur(${R()<.5?0:1}px)`; g.beginPath(); let x=R()*w,y=0; g.moveTo(x,y); while(y<h){ x+=(R()-.45)*40; y+=20+R()*30; g.lineTo(x,y); } g.stroke(); } g.filter='none'; }),'image/jpeg');

/* ── catalogue ── */
const FIN=[
 ['shine','CHROME SHINE','A bright streak of light sweeps the whole card as you tilt it. The simplest upgrade.'],
 ['holo','RAINBOW HOLO','The classic: the backdrop turns to shifting rainbow foil.',1],
 ['ice','CRACKED ICE','The background splits into glassy shards with rainbow edges.'],
 ['gold','GOLD FOIL','The backdrop becomes etched gold that catches the light.',1],
 ['tiedye','TIE-DYE','A swirl of colour spirals out behind him and slowly cycles.',1],
 ['prizm','PRIZM','Fine rainbow lines run across the card, like a refractor.'],
 ['glitter','GLITTER','Sparkles twinkle across the card in two layers.'],
 ['galaxy','GALAXY','Deep space behind him: nebula colours and a starfield that drifts with the tilt.',1],
 ['fire','ON FIRE','Flames lick up from the bottom and embers rise. The heat-check card.'],
 ['frozen','FROZEN','Frost creeps in from the edges and the backdrop goes icy blue.',1],
 ['neon','NEON','A flickering neon tube rings the portrait and the name glows.'],
 ['glitch','GLITCH','The background splits into red and blue and jumps now and then.'],
 ['electric','ELECTRIC','Lightning crackles around the edges of the card.'],
 ['sunset','ARCADE SUNSET','A retro sunset sky with a glowing grid floor, very arcade.',1],
 ['disco','DISCO','The background breaks into tiny mirror tiles that flash rainbow.'],
 ['camo','TEAM CAMO','Camouflage in the team\'s own colours.',1],
 ['water','WATER','Rippling pool-light patterns wash across the card.'],
 ['confetti','CONFETTI','Confetti falls in front of the card. For a win or a milestone.'],
 ['glints','DIAMOND GLINTS','Four-point star glints pop on and off around the card.'],
 ['speed','SPEED LINES','Comic-book speed lines burst out from behind him.',1],
];
const BOR=[
 ['silver','SILVER','The current frame. Brushed silver with a light streak.'],
 ['gold','GOLD','Etched gold that shifts as you tilt.'],
 ['rose','ROSE GOLD','Warm pink-gold. A softer premium metal.'],
 ['chrome','BLACK CHROME','Dark mirror metal with bright edges. Very premium.'],
 ['holo','HOLO FRAME','A rainbow foil frame that turns with the tilt.'],
 ['prizm','PRIZM FRAME','Silver with fine rainbow refractor lines.'],
 ['team','TEAM STRIPES','The team colour with jersey-trim stripes down the sides.'],
 ['wood','HARDWOOD','Court floorboards with a painted boundary line.'],
 ['ball','BASKETBALL','Pebbled orange leather with black seams.'],
 ['neon','NEON TUBES','Black frame with pink and blue neon lines that flicker.'],
 ['bulbs','MARQUEE LIGHTS','Chasing arcade-marquee bulbs all the way round.'],
 ['pixel','8-BIT','Stepped pixel corners and a two-tone bevel, like an old game window.'],
 ['marble','MARBLE','White marble with gold trim.'],
 ['carbon','CARBON FIBER','Woven carbon with a team-colour pinline.'],
 ['filigree','FILIGREE','Black frame with ornate gold corners.'],
 ['ticket','TICKET STUB','Cream ticket paper with notched sides and ADMIT ONE.'],
 ['frost','FROSTED','Icy blue frame with frost crystals.'],
];
const corner='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 38V8q0-6 6-6h30"/><path d="M6 34V12q0-6 6-6h22"/><path d="M10 10c8 0 12 4 12 12M10 10c0 8 4 12 12 12"/><circle cx="10" cy="10" r="2.2" fill="currentColor"/></svg>';
function extras(fx,border){ let h='';
  if(fx==='fire') h+=[...Array(10)].map(()=>`<i style="left:${R()*96}%;--dx:${(R()-.5)*20}cqw;animation-delay:${-R()*2.2}s;animation-duration:${1.6+R()*1.4}s"></i>`).join('');
  if(fx==='confetti') h+=[...Array(18)].map((_,i)=>`<i style="left:${R()*100}%;background:${['#ff4f8b','#ffd93d','#4adfff','#5cff8a','#fff','#b36bff'][i%6]};--dx:${(R()-.5)*30}cqw;animation-delay:${-R()*3}s;animation-duration:${2.2+R()*1.8}s"></i>`).join('');
  if(fx==='glints') h+=[...Array(9)].map(()=>`<i style="left:${R()*85}%;top:${R()*88}%;animation-delay:${-R()*2.4}s"></i>`).join('');
  if(fx==='electric'){ const bolt=(pts)=>pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(''); const P=[];
    for(let b=0;b<5;b++){ const side=b%4; let pts=[]; for(let s=0;s<=10;s++){ const t=s/10, j=(R()-.5)*5; pts.push(side===0?[t*100,2+Math.abs(j)]:side===1?[98-Math.abs(j),t*140]:side===2?[t*100,138-Math.abs(j)]:[2+Math.abs(j),t*140]); } P.push(`<path d="${bolt(pts)}" style="animation-delay:${-R()*1.8}s;animation-duration:${1.2+R()*1.4}s"/>`); }
    h+=`<svg viewBox="0 0 100 140" preserveAspectRatio="none">${P.join('')}</svg>`; }
  return h; }
function baseCard({size='big',border='silver',fx='',p=0}){ const [f,l,t,tn,tc,tm,fp]=PLAYERS[p], src=pimg(t,f+' '+l), fil=border==='filigree'?[0,90,180,270].map((r,i)=>`<span style="position:absolute;${['left:2%;top:1.5%','right:2%;top:1.5%','right:2%;bottom:1.5%','left:2%;bottom:1.5%'][i]};transform:rotate(${r}deg);width:22cqw;height:22cqw;color:#e3c272">${corner}</span>`).join(''):'';
  const cut=pcut(t,f+' '+l), L=l.toUpperCase();
  const art=`<div class="in"><div class="art"><img class="bgi" src="${src}" alt="">${size==='big'?`<div class="wm">${t}</div>`:''}<div class="fx1"></div><div class="fx2"></div></div></div>`;
  const pl=`<div class="pl"><img src="${cut}" alt="" onload="kHead(this)" onerror="this.closest('.k').classList.add('nocut')"><div class="crt"></div></div>`;
  const pos={G:'GUARD',F:'FORWARD',C:'CENTER'}[PLAYERS[p][7]]||'FORWARD';
  const body= size==='big'
    ? `<div class="body"><div class="fr"></div>${art}<div class="plate"><div class="tw">${t}</div><div class="tx"><span class="fn">${f.toUpperCase()}</span><span class="ln" style="font-size:${Math.min(16,108/Math.max(4,L.length)).toFixed(2)}cqw">${L}</span><span class="tm">${tn.toUpperCase()} · ${pos}</span></div></div></div>`
    : `<div class="body"><div class="fr"></div>${art}<div class="tb" style="font-size:${Math.min(10,76/L.length).toFixed(2)}cqw">${L}</div><div class="ft"><div><span class="r">TIP</span>${tm.replace(' PM','P')}</div><div><span class="b">FP</span>${fp}<small>/G</small></div></div></div>`;
  return `<div class="k ${size==='big'?'':'sm'} b-${border} ${fx?'e-'+fx:''}" style="--tc:${tc};--src:url('${src}');--cut:url('${cut}')">${body}${pl}<div class="ov">${fil}${extras(fx,border)}</div><div class="glare"></div></div>`; }
/* centre each player's head in his card (same rule as the Base Card Lab) */
const K_HX={};
window.kHead=img=>{ const k=img.closest('.k'), put=v=>k&&k.style.setProperty('--hx',v.toFixed(1)+'%'); if(K_HX[img.src]!=null) return put(K_HX[img.src]);
  try{ const S=96, c=document.createElement('canvas'); c.width=c.height=S; const g=c.getContext('2d'); g.drawImage(img,0,0,S,S); const d=g.getImageData(0,0,S,S).data;
    let top=-1; for(let y=0;y<S&&top<0;y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ top=y; break; }
    let sx=0,n=0; for(let y=top;y<Math.min(S,top+S*.3);y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ sx+=x; n++; }
    K_HX[img.src]=Math.max(-14,Math.min(14,(.5-(n?sx/n/S:.5))*75)); }catch(e){ K_HX[img.src]=0; } put(K_HX[img.src]); };

const TN={ATL:['Atlanta Hawks','#C8102E'],BOS:['Boston Celtics','#007A33'],BKN:['Brooklyn Nets','#222'],CHA:['Charlotte Hornets','#1D1160'],CHI:['Chicago Bulls','#CE1141'],CLE:['Cleveland Cavaliers','#860038'],DAL:['Dallas Mavericks','#00538C'],DEN:['Denver Nuggets','#0E2240'],DET:['Detroit Pistons','#C8102E'],GSW:['Golden State Warriors','#1D428A'],HOU:['Houston Rockets','#CE1141'],IND:['Indiana Pacers','#002D62'],LAC:['LA Clippers','#1D428A'],LAL:['Los Angeles Lakers','#552583'],MEM:['Memphis Grizzlies','#5D76A9'],MIA:['Miami Heat','#98002E'],MIL:['Milwaukee Bucks','#00471B'],MIN:['Minnesota Timberwolves','#0C2340'],NOP:['New Orleans Pelicans','#0C2340'],NYK:['New York Knicks','#006BB6'],OKC:['Oklahoma City Thunder','#007AC1'],ORL:['Orlando Magic','#0077C0'],PHI:['Philadelphia 76ers','#006BB6'],PHX:['Phoenix Suns','#1D1160'],POR:['Portland Trail Blazers','#E03A3E'],SAC:['Sacramento Kings','#5A2D81'],SAS:['San Antonio Spurs','#8A96A0'],TOR:['Toronto Raptors','#CE1141'],UTA:['Utah Jazz','#002B5C'],WAS:['Washington Wizards','#002B5C']};

/* ── card backgrounds: drawn at SNES resolution (64×68 px) in the team's colours, shown with hard pixels ── */
const hx=h=>{ h=h.replace('#',''); if(h.length===3) h=[...h].map(c=>c+c).join(''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); };
const mixc=(a,b,k)=>a.map((v,i)=>Math.round(v+(b[i]-v)*k));
const lumc=c=>(c[0]*299+c[1]*587+c[2]*114)/1000;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
function pal(t){ const a=hx((TN[t]||[0,'#1d428a'])[1]); let b=hx(((window.BACKS2||{}).TC2||{})[t]||'#ffffff');
  if(lumc(b)<40||Math.abs(lumc(b)-lumc(a))<35) b=mixc(a,[255,255,255],.55);
  return {a,b,dark:mixc(a,[0,0,0],.72),deep:mixc(a,[0,0,0],.45),lite:mixc(a,[255,255,255],.35),white:[240,244,255],black:[6,8,16]}; }
// pick between ramp steps with a 4×4 ordered dither: v in [0,1] across the ramp
const ramp=(R,v,x,y)=>{ const f=Math.max(0,Math.min(.9999,v))*(R.length-1), i=Math.floor(f); return R[Math.min(R.length-1,i+((f-i)>BAYER[(y&3)*4+(x&3)]?1:0))]; };
const W0=64,H0=68;
function paint(fn){ const c=document.createElement('canvas'); c.width=W0; c.height=H0; const g=c.getContext('2d'), d=g.createImageData(W0,H0);
  for(let y=0;y<H0;y++) for(let x=0;x<W0;x++){ const col=fn(x,y), o=(y*W0+x)*4; d.data[o]=col[0]; d.data[o+1]=col[1]; d.data[o+2]=col[2]; d.data[o+3]=255; }
  g.putImageData(d,0,0); return c.toDataURL(); }
const BGS=[
 ['dots','DOTS','The current one: team colour with a dot screen. (The light rays it used to have are now the SPOTLIGHT overlay.)',null],
 ['glow','DITHER GLOW','Your original idea: a band of team colour glowing out of black, the edges breaking up in pixel dither, with scanlines.',P=>{ const R=[P.black,P.dark,P.deep,P.a,P.lite];
   return (x,y)=>{ const dy=Math.abs(y-H0*.55)/(H0*.5), dx=Math.abs(x-W0/2)/(W0*.5); return ramp(R,1.05-Math.pow(dy,1.6)-Math.pow(dx,4)*.35,x,y); }; }],
 ['sky','DITHER SKY','A SNES-style sky: bands of colour from deep at the top to bright at the bottom, blended with dither.',P=>{ const R=[P.dark,P.deep,P.a,P.lite,P.b];
   return (x,y)=>ramp(R,Math.pow(y/H0,1.1),x,y); }],
 ['checker','BIG CHECKER','Big team-colour squares with a pixel bevel on each one. With a finish on, every other square turns to foil.',P=>{ const S=13;
   return (x,y)=>{ const cx=Math.floor((x+6)/S), cy=Math.floor(y/S), on=(cx+cy)%2, lx=(x+6)%S, ly=y%S; let c=on?P.a:P.deep;
     if(lx===0||ly===0) c=mixc(c,[255,255,255],.22); else if(lx===S-1||ly===S-1) c=mixc(c,[0,0,0],.3); return c; }; }],
 ['tiedye','PIXEL TIE-DYE','A tie-dye spiral in the team\'s colours, cut down to a few colours and dithered like a 16-bit sprite.',P=>{ const R=[P.deep,P.a,P.lite,P.b,P.white,P.b,P.a];
   return (x,y)=>{ const dx=x-W0/2, dy=y-H0*.42, a=Math.atan2(dy,dx)/(2*Math.PI)+.5, r=Math.hypot(dx,dy)/W0; const v=((a*2+r*2.6)%1+1)%1; return ramp(R,v,x,y); }; }],
 ['burst','SUNBURST','Title-screen rays fanning out from behind his head, fading to dark at the edges.',P=>{ const N=14;
   return (x,y)=>{ const dx=x-W0/2, dy=y-H0*.36, a=(Math.atan2(dy,dx)/(2*Math.PI)+1)%1, ray=Math.floor(a*N)%2, r=Math.hypot(dx,dy)/(W0*.8);
     return ramp(ray?[P.black,P.dark,P.a,P.lite]:[P.black,P.black,P.dark,P.deep],1-r,x,y); }; }],
 ['court','MODE 7 COURT','A team-colour sky over a court floor that runs off into the distance, like an old 16-bit sports game.',P=>{ const hz=Math.round(H0*.5), R=[P.dark,P.deep,P.a,P.lite], wood=[[120,62,24],[168,96,44],[205,134,70]];
   return (x,y)=>{ if(y<hz) return ramp(R,y/hz,x,y); const d=(y-hz+1)/(H0-hz), z=1/d, u=(x-W0/2)/d/16; const line=Math.abs(((z*.9)%1))<.09*d+.04||Math.abs(u)%1<.04*d+.02;
     const plank=Math.floor(u*3)%2; let c=ramp(wood,.35+d*.65-(plank?.12:0),x,y); if(line) c=[235,235,235]; return y===hz?P.white:c; }; }],
 ['argyle','ARGYLE','Diamonds in two shades of the team colour with thin crossing lines. Sweater-vest energy.',P=>{ const S=16;
   return (x,y)=>{ const u=((x+y)%S+S)%S, v=((x-y)%S+S)%S, dia=(Math.floor((x+y)/S)+Math.floor((x-y+400)/S))%2; let c=dia?P.a:P.deep; if(u===0||v===0) c=P.lite; return c; }; }],
];
const _bg={};
let _ckm; function ckMask(){ if(_ckm) return _ckm; const c=document.createElement('canvas'); c.width=W0; c.height=H0; const g=c.getContext('2d'); g.fillStyle='#000';
  for(let y=0;y<H0;y++) for(let x=0;x<W0;x++){ if((Math.floor((x+6)/13)+Math.floor(y/13))%2===0) g.fillRect(x,y,1,1); } return _ckm=c.toDataURL(); }
function bgURL(k,t){ const id=k+t; if(_bg[id]) return _bg[id]; const B=BGS.find(b=>b[0]===k); if(!B||!B[3]) return ''; return _bg[id]=paint(B[3](pal(t))); }


/* ── overlays: extra layers in FRONT of (or right behind) the player. Any background, finish or border can take one. ── */
const svgURL=s=>`url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}")`;
const pxSprite=(rows,cols)=>{ const w=rows[0].length,h=rows.length; return svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rows.map((r,y)=>[...r].map((c,x)=>cols[c]?`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${cols[c]}"/>`:'').join('')).join('')}</svg>`); };
const SPR={
 twinkle:pxSprite(['...a...','...b...','..aba..','abbwbba','..aba..','...b...','...a...'],{a:'rgba(255,255,255,.45)',b:'#fff6c8',w:'#ffffff'}),
 coin:pxSprite(['..oooo..','.oyyyyo.','oyywwyyo','oyyyyyyo','oyyyyyyo','oyyyyyyo','.oyyyyo.','..oooo..'],{o:'#7a4b00',y:'#f5c33b',w:'#fff6c8'}),
 snow:pxSprite(['.w.','www','.w.'],{w:'#ffffff'}),
 bolt:pxSprite(['....yy','...yy.','..yy..','.yyyy.','...yy.','..yy..','.yy...','yy....'],{y:'#fff27a'}),
 heart:pxSprite(['.rr.rr.','rrrrrrr','rrrrrrr','.rrrrr.','..rrr..','...r...'],{r:'#ff4d7a'}),
};
const rnd=(a,b)=>a+Math.random()*(b-a);
const scatter=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const OVL=[
 ['stars','PARALLAX STARS','The stars from the Holo Lab: two layers of sparkles that slide across the card as you tilt it, the near ones faster than the far ones, so they feel in front of him. They fade out around his face.',
   ()=>({front:`<i class="st far"></i><i class="st near"></i>`})],
 ['twinkle','8-BIT TWINKLES','Little pixel sparkles dotted around him that blink on and off at their own pace, and drift a touch as you tilt.',
   ()=>({front:scatter(11,i=>{ const x=i%2?rnd(2,30):rnd(70,96), y=rnd(4,70), z=rnd(.6,1.4); return `<i class="tk" style="left:${x}%;top:${y}%;--z:${z};animation-delay:${rnd(0,2.4).toFixed(2)}s;animation-duration:${rnd(1.6,2.8).toFixed(2)}s"></i>`; })})],
 ['spot','SPOTLIGHT','The spotlight that used to come with the dots: light rays fanning out behind him from above, plus a soft beam on top. It swings as you tilt.',
   ()=>({back:`<i class="rays"></i>`,front:`<i class="beam"></i>`})],
 ['leak','LIGHT LEAK','A warm film-camera light leak bleeding in from the corner. It slides as you tilt.',
   ()=>({front:`<i class="lk"></i>`})],
 ['snow','PIXEL SNOW','Big square flakes drifting down in three layers, near ones bigger and faster. A Winter Run special.',
   ()=>({front:scatter(26,i=>{ const z=[.55,.8,1.15][i%3]; return `<i class="sn" style="left:${rnd(0,98)}%;--z:${z};animation-duration:${(9/z).toFixed(1)}s;animation-delay:-${rnd(0,9/z).toFixed(1)}s;--dx:${rnd(-6,6).toFixed(1)}cqw"></i>`; })})],
 ['fireworks','FIREWORKS','Pixel fireworks bursting behind him in his team\'s colours, one after another.',
   ()=>({back:scatter(4,i=>`<i class="fw" style="left:${[16,82,30,70][i]}%;top:${[18,24,46,52][i]}%;animation-delay:${i*.75}s;--c:${i%2?'var(--tc2,#fff)':'var(--tc)'}"></i>`)})],
 ['coins','ARCADE COINS','Spinning 16-bit coins tumbling past him, like a jackpot.',
   ()=>({front:scatter(7,i=>`<i class="cn" style="left:${i%2?rnd(4,24):rnd(74,92)}%;animation-duration:${rnd(3.6,5).toFixed(2)}s,${rnd(.5,.8).toFixed(2)}s;animation-delay:-${rnd(0,4).toFixed(2)}s,0s;--z:${rnd(.8,1.2).toFixed(2)}"></i>`)})],
 ['bolts','LIGHTNING','Pixel lightning cracks behind him every few seconds, and the whole picture flashes.',
   ()=>({back:`<i class="bt" style="left:8%;top:6%"></i><i class="bt" style="right:8%;top:14%;animation-delay:1.3s;transform:scaleX(-1)"></i><i class="fl"></i>`})],
 ['aura','AURA','A glow traced around his outline in his team\'s colours, like he\'s powered up.',
   ()=>({})],
 ['glints','CORNER GLINTS','Star glints pop on the corners of the frame as the light passes over them.',
   ()=>({card:`<i class="gl" style="left:3%;top:2%"></i><i class="gl" style="right:3%;top:2%;--d:.3"></i><i class="gl" style="left:3%;bottom:2%;--d:.6"></i><i class="gl" style="right:3%;bottom:2%;--d:.9"></i>`})],
 ['dust','GLITTER DUST','Fine pixel glitter over the whole picture that only catches the light where you tilt it.',
   ()=>({front:`<i class="gd"></i>`})],
 ['hearts','FAN HEARTS','Pixel hearts floating up past him, like a live-stream reaction. For a fan-favourite card.',
   ()=>({front:scatter(8,i=>`<i class="ht" style="left:${i%2?rnd(4,22):rnd(76,92)}%;animation-duration:${rnd(3.2,4.6).toFixed(2)}s;animation-delay:-${rnd(0,4).toFixed(2)}s;--z:${rnd(.7,1.2).toFixed(2)};--dx:${rnd(-5,5).toFixed(1)}cqw"></i>`)})],
];

/* ── portrait foil: per-player masks of the jersey trim and the white of the jersey (made from the cut-out) ── */
const FOILS={'BOS/Jayson Tatum':1,'OKC/Shai Gilgeous-Alexander':1,'LAL/Luka Doncic':1,'DEN/Nikola Jokic':1,'NYK/Jalen Brunson':1,'MIN/Anthony Edwards':1,'PHI/Tyrese Maxey':1};
const fmask=(t,n,k)=>`foil/${t}-${n.replace(/'/g,'').replace(/ /g,'_')}-${k}.png`;
const PFOIL=[
 ['holo-trim','HOLO TRIM','Only the jersey trim turns to rainbow foil that shifts as you tilt. Face and skin are never foiled.'],
 ['gold-trim','GOLD TRIM','The jersey trim becomes etched gold. Pairs with the gold frame from LV 2.'],
 ['pearl','PEARL JERSEY','The white of the jersey picks up a soft pearl shimmer. Subtle.'],
 ['full-gold','GOLD KIT','Trim in gold and the white in pearl together. The loudest one.'],
];
/* ── season emblem: the set mark in the corner of every 2026-27 card ── */
const PXBALL=['..XXXXX..','.XoXoXoX.','XooXoXooX','XoooXoooX','XXXXXXXXX','XoooXoooX','XooXoXooX','.XoXoXoX.','..XXXXX..'];
const pxball=(s=4,c1='#2a1000',c2='#f07a26')=>`<svg viewBox="0 0 ${9*s} ${9*s}" shape-rendering="crispEdges">${PXBALL.map((r,j)=>[...r].map((ch,i)=>ch==='.'?'':`<rect x="${i*s}" y="${j*s}" width="${s}" height="${s}" fill="${ch==='X'?c1:c2}"/>`).join('')).join('')}</svg>`;
const yrs=(a,b,sz=8)=>`<svg class="yr" viewBox="0 0 40 40"><text x="20" y="18.5" text-anchor="middle" font-family="'Press Start 2P',monospace" font-size="${sz}" fill="#fff" stroke="#28100a" stroke-width="2.6" paint-order="stroke">${a}</text><text x="20" y="29.5" text-anchor="middle" font-family="'Press Start 2P',monospace" font-size="${sz}" fill="#fff" stroke="#28100a" stroke-width="2.6" paint-order="stroke">${b}</text></svg>`;
const baller=()=>window.BB?BB.url('ball:jalen:'):'';
/* ── stickers: the 2026-27 season mark (team colours) + award stickers, collected in the top right of the name box ── */
// chunky chamfered numerals on a 10×10 grid (after the reference "24/25" mark)
const DIG={
 '2':'M0 0H8L10 2V5L8 6H3V7H10V10H0V5L2 4H7V3H0Z',
 '6':'M2 0H10V3H3V4H8L10 6V8L8 10H2L0 8V2ZM3 6.2V7.6H7V6.2Z',
 '7':'M0 0H10V3L6 10H2.4L6.4 3H0Z',
};
let _sid=0;
const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
function stickerPal(kind,t){ const P=pal(t||'BOS');
  if(kind==='gold') return {g:['#fff3b0','#e2b23a','#fff8dc','#b7851c'],num:['#ffffff','#fff1c4'],ex:'#6b4300',ln:'#fff6cf'};
  if(kind==='asg') return {g:['#2b63ff','#ffffff','#e0263b','#2b63ff'],num:['#ffffff','#e8f0ff'],ex:'#0b1d5a',ln:'#ffffff'};
  if(kind==='mvp') return {g:['#fff3b0','#d9a520','#fff8dc','#c8901a'],num:['#ffffff','#fff1c4'],ex:'#5a3a00',ln:'#fff6cf'};
  if(kind==='cup') return {g:['#9ef0e0','#c8d4e6','#7fd6ff','#e8eef7'],num:['#ffffff','#eaf6ff'],ex:'#24406b',ln:'#ffffff'};
  if(kind==='potw') return {g:['#7dffa0','#2bd47a','#c8ffd8','#18a85a'],num:['#ffffff','#eafff0'],ex:'#0b4a26',ln:'#ffffff'};
  return {g:[hex(mixc(P.a,[255,255,255],.45)),hex(P.a),hex(mixc(P.b,[255,255,255],.25)),hex(mixc(P.a,[90,60,255],.35))],num:['#ffffff','#e6ecff'],ex:hex(P.dark),ln:hex(mixc(P.b,[255,255,255],.6))}; }
// one sticker as SVG: die-cut white rim, holo gradient, inset frame with cut corners, extruded numerals or a label, a crease and a lifted corner
function stickerSVG({kind='season',t,label,rot=-4,crease=1}){ const id='st'+(++_sid), C=stickerPal(kind,t);
  const glyphs=(label!=null||kind==='asg')?'' :[['2',8,8],['6',22,8],['2',8,22],['7',22,22]].map(([d,x,y])=>`<g transform="translate(${x} ${y}) scale(1)"><path d="${DIG[d]}" transform="translate(1.1 1.1)" fill="${C.ex}"/><path d="${DIG[d]}" fill="url(#${id}n)" fill-rule="evenodd" stroke="${C.ex}" stroke-width=".25"/></g>`).join('');
  const lab=label?`<text x="20" y="${label.length>3?24:25}" text-anchor="middle" font-family="'Press Start 2P',monospace" font-size="${label.length>3?6.4:9}" fill="${C.ex}" transform="translate(1 1)">${label}</text><text x="20" y="${label.length>3?24:25}" text-anchor="middle" font-family="'Press Start 2P',monospace" font-size="${label.length>3?6.4:9}" fill="url(#${id}n)">${label}</text>`:'';
  const icon=kind==='asg'?`<path d="M20 5.5l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="${C.ex}" transform="translate(.8 .8)"/><path d="M20 5.5l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="#fff"/>`:'';
  return `<svg viewBox="-3 -3 46 46" class="stk" style="--rot:${rot}deg"><defs>
   <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.g[0]}"/><stop offset=".38" stop-color="${C.g[1]}"/><stop offset=".7" stop-color="${C.g[2]}"/><stop offset="1" stop-color="${C.g[3]}"/></linearGradient>
   <linearGradient id="${id}n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.num[0]}"/><stop offset=".5" stop-color="${C.num[1]}"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
   <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
   <linearGradient id="${id}r" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3dffd0"/><stop offset=".35" stop-color="#3d8bff"/><stop offset=".65" stop-color="#b44dff"/><stop offset="1" stop-color="#3dffd0"/></linearGradient>
   <clipPath id="${id}c"><rect x="0" y="0" width="40" height="40" rx="4"/></clipPath></defs>
   <rect x="-2" y="-2" width="44" height="44" rx="5.5" fill="#f7f7fb"/>
   <g clip-path="url(#${id}c)"><rect width="40" height="40" fill="url(#${id}g)"/>
    <rect width="40" height="40" fill="url(#${id}r)" style="mix-blend-mode:overlay" opacity=".55"/>
    <g stroke="#fff" stroke-opacity=".12" stroke-width=".5" fill="none">${[6,13,20,27,34].map(v=>`<path d="M${v} 0V40M0 ${v}H40"/>`).join('')}</g>
    <path d="M4.5 3H35.5L37 4.5V35.5L35.5 37H4.5L3 35.5V4.5Z" fill="none" stroke="${C.ln}" stroke-width=".7" stroke-opacity=".9"/>
    ${glyphs}${icon}${lab}
    <g transform="rotate(25 20 20)"><rect class="hsweep" x="-40" y="-10" width="30" height="60" fill="url(#${id}h)"/></g>
    ${crease?`<path d="M-2 ${27+crease*3} L44 ${13+crease*2}" stroke="#000" stroke-opacity=".16" stroke-width=".7"/><path d="M-2 ${27.8+crease*3} L44 ${13.8+crease*2}" stroke="#fff" stroke-opacity=".45" stroke-width=".5"/>`:''}
   </g>
   <path d="M44 34 L44 44 L34 44 Z" fill="#000" fill-opacity=".18"/><path d="M42 36.5 L42 42 L36.5 42 Z" fill="#fff" fill-opacity=".9"/>
  </svg>`; }
const AWARDS=[['asg','ALL-STAR',{kind:'asg',rot:5}],['mvp','MVP',{kind:'mvp',label:'MVP',rot:-6}],['cup','NBA CUP',{kind:'cup',label:'CUP',rot:3}],['potw','PLAYER OF THE WEEK',{kind:'potw',label:'POTW',rot:-3}]];
const EMB=[
 ['team','TEAM HOLO','The season mark from your reference: chunky 26 over 27 on a holo sticker that takes the colours of the team on the card.',t=>stickerSVG({t})],
 ['gold','GOLD FOIL','The same sticker, always in gold foil, whatever the team.',t=>stickerSVG({kind:'gold',t,rot:-3,crease:2})],
 ['px','16-BIT','The team holo sticker drawn at low resolution, so it sits in the SNES world with the rest of the card.',t=>`<img class="pxs" data-px="${t}" src="${pxSticker(t)}" alt="">`],
];
const _px={};
function pxSticker(t){ if(_px[t]) return _px[t]; const svg=stickerSVG({t,crease:0,rot:0}), img=new Image(); _px[t]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" '));
  img.onload=()=>{ const c=document.createElement('canvas'); c.width=c.height=30; const g=c.getContext('2d'); g.drawImage(img,0,0,30,30); _px[t]=c.toDataURL(); document.querySelectorAll(`img.pxs[data-px="${t}"]`).forEach(i=>i.src=_px[t]); };
  img.src=_px[t]; return _px[t]; }
function stickers(emb,t,awards=[]){ const e=EMB.find(x=>x[0]===emb); const list=[...awards.map(a=>{ const A=AWARDS.find(x=>x[0]===a); return A?stickerSVG({...A[2],t,label:A[2].label}):''; })];
  return `<div class="emc">${list.map(x=>`<span class="sk">${x}</span>`).join('')}${e?`<span class="sk">${e[3](t)}</span>`:''}</div>`; }
const SLV=[['raw','RAW','No protection.'],['penny','PENNY SLEEVE','A thin soft sleeve, open at the top. Light glare as you tilt.'],['top','PENNY + TOPLOADER','Sleeved, then slid into a rigid toploader with a lip and thumb notch.']];

function card({size='big',border='silver',fx='',p=0,pfoil='',emb='',sleeve='',cls='',bg='',awards=[],mk='',ovl=''}){
  let h=baseCard({size,border,fx,p});
  const [f,l,t]=PLAYERS[p], n=f+' '+l;
  const t2=((window.BACKS2||{}).TC2||{})[t]; if(t2) h=h.replace('style="--tc:','style="--tc2:'+t2+';--tc:');
  if(bg&&bg!=='dots'){ h=h.replace('<div class="art">',`<div class="art"><div class="bgx" style="background-image:url(${bgURL(bg,t)})"></div>`); cls+=' bg-'+bg+' bgon'; if(bg==='checker') h=h.replace('style="--tc','style="--ckm:url('+ckMask()+');--tc'); }
  const SM=window.WAND&&WAND.masks[mk||(t+'/'+n)];
  if(pfoil && (SM||FOILS[t+'/'+n])){ const m1=SM?SM.trim:fmask(t,n,'trim'), m2=SM?SM.white:fmask(t,n,'white');
    const layers=(pfoil==='holo-trim'?[['holo',m1]]:pfoil==='gold-trim'?[['gold',m1]]:pfoil==='pearl'?[['pearl',m2]]:[['gold',m1],['pearl',m2]]);
    h=h.replace('<div class="crt"></div>','<div class="crt"></div>'+layers.map(([k,m])=>`<i class="pf ${k}" style="--pm:url('${m}')"></i>`).join('')); }
  if(emb||awards.length){ if(size==='big') h=h.replace('<div class="plate">','<div class="plate">'+stickers(emb,t,awards)); else h=h.replace(/(<div class="tb"[^>]*>)/,'$1'+stickers(emb,t,awards.slice(0,1))); }
  if(sleeve==='penny'||sleeve==='top') h=h.replace(/<\/div>$/,`<div class="slv soft"></div>${sleeve==='top'?'<div class="slv hard"></div>':''}</div>`);
  const O=OVL.find(o=>o[0]===ovl); if(O){ const L=O[3]();
    if(L.back) h=h.replace(/(<div class="art">(?:<div class="bgx"[^>]*><\/div>)?)/,'$1<div class="ob">'+L.back+'</div>');
    if(L.front) h=h.replace('<div class="ov">','<div class="ovl">'+L.front+'</div><div class="ov">');
    if(L.card) h=h.replace('<div class="glare"></div>','<div class="ovc">'+L.card+'</div><div class="glare"></div>');
    cls+=' o-'+ovl; }
  if(cls) h=h.replace('class="k ','class="k '+cls+' ');
  return h; }
const hasFoil=p=>{ const [f,l,t]=PLAYERS[p], k=t+'/'+f+' '+l; return !!(FOILS[k]||(window.WAND&&WAND.masks[k])); };
window.SC={OVL,SPR,BGS,AWARDS,stickerSVG,pxSticker,card,FIN,BOR,PFOIL,EMB,SLV,PLAYERS,TN,pimg,pcut,hasFoil,FOILS,pxball};
})();
