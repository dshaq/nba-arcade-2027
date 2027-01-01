/* Card Studio · card engine: the new base template (big + small), 20 finishes, 17 borders,
   plus portrait foil, season stickers and sleeves. Built from Card Shape Lab's fx.js. */
(function(){
const PORTRAITS='https://ipsngddnavymcmfbbcxu.supabase.co/storage/v1/object/public/player-portraits';
const pimg=(t,n)=>`${PORTRAITS}/${t}/${encodeURIComponent(n)}.jpeg`;
/* Dec 17: a traded player whose cut-out is still filed under his old team used to 404, and the card fell back to his
   full portrait (team-colour backdrop) on top of the rarity's background. CUTIDX (built from /cutouts) finds the file. */
const cutTeam=(t,n)=>{ const I=window.CUTIDX&&CUTIDX[n]; return I&&!I.includes(t)?I[0]:t; };
/* Dec 22: the league spells some names differently from the cut-out files ("Ernest Udeh, Jr.", "Craig Porter", "Hugo González"); match on letters only, ignoring accents and Jr./Sr./II */
const cutKey=n=>String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'').replace(/(jr|sr|ii|iii|iv)$/,'');   // also 'Craig Porter' = 'Craig Porter Jr.'
const cutName=n=>{ const I=window.CUTIDX; if(!I||I[n]) return n; if(!cutName.m){ cutName.m={}; for(const k in I) cutName.m[cutKey(k)]=k; } return cutName.m[cutKey(n)]||n; };
const pcut=(t,n0)=>{ const n=cutName(n0); return `/cutouts/${cutTeam(t,n)}/${encodeURIComponent(n).replace(/'/g,'%27')}.webp?v=90`; };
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

/* black marble: near-black stone with faint smoky clouds and crisp white veins that branch (Dec 3) */
set('--bmarble',cv(300,420,(g,w,h)=>{ g.fillStyle='#0b0b0e'; g.fillRect(0,0,w,h);
  for(let i=0;i<22;i++){ const x=R()*w,y=R()*h,r=30+R()*90, rg=g.createRadialGradient(x,y,0,x,y,r); rg.addColorStop(0,`rgba(${R()<.5?'40,40,46':'26,26,32'},.55)`); rg.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=rg; g.fillRect(0,0,w,h); }
  g.lineCap='round'; g.lineJoin='round';
  const vein=(x,y,dx,len,wd,a,blur)=>{ g.filter=blur?'blur(1.2px)':'none'; g.strokeStyle=`rgba(245,245,250,${a})`; g.lineWidth=wd; g.beginPath(); g.moveTo(x,y);
    for(let k=0;k<len;k++){ const px=x,py=y; x+=dx*12+(R()-.5)*9; y+=16+R()*14; g.quadraticCurveTo(px+(R()-.5)*10,(py+y)/2,x,y); if(R()<.1&&wd>.8) { const sx=x,sy=y; g.stroke(); vein(sx,sy,(R()-.5)*1.6,4+Math.floor(R()*6),wd*.5,a*.8,false); g.filter=blur?'blur(1.2px)':'none'; g.strokeStyle=`rgba(245,245,250,${a})`; g.lineWidth=wd; g.beginPath(); g.moveTo(x,y); } } g.stroke(); };
  const dg=()=>(R()<.5?-1:1)*(1.1+R()*1.1), st=()=>R()*w*1.6-w*.3;
  for(let i=0;i<9;i++) vein(st(),-10,dg(),26,3.2,.22,true);
  for(let i=0;i<14;i++) vein(st(),-10,dg(),26,1.5,.85,false);
  for(let i=0;i<14;i++) vein(R()*w,R()*h*.8,dg(),6,.7,.55,false); g.filter='none'; }),'image/jpeg');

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
/* Dec 20: long two-part last names stack on two lines (as the NS style already did for SGA): "KONAN / NIEDERHAUSER" */
const lnHtml=L=>{ const m=L.length>12&&!/ (JR\.?|SR\.?|II|III|IV|V)$/i.test(L)&&L.match(/^(.+?)([- ])(.+)$/);
  if(m){ const a=m[1]+(m[2]==='-'?'-':''), b=m[3]; return `<span class="ln two" style="font-size:${Math.min(10,78/Math.max(a.length,b.length)).toFixed(2)}cqw">${a}<br>${b}</span>`; }
  return `<span class="ln" style="font-size:${Math.min(16,108/Math.max(4,L.length)).toFixed(2)}cqw">${L}</span>`; };
function baseCard({size='big',border='silver',fx='',p=0}){ const [f,l,t,tn,tc,tm,fp]=PLAYERS[p], src=pimg(t,f+' '+l), fil=border==='filigree'?[0,90,180,270].map((r,i)=>`<span style="position:absolute;${['left:2%;top:1.5%','right:2%;top:1.5%','right:2%;bottom:1.5%','left:2%;bottom:1.5%'][i]};transform:rotate(${r}deg);width:22cqw;height:22cqw;color:#e3c272">${corner}</span>`).join(''):'';
  const cut=pcut(t,f+' '+l), L=l.toUpperCase();
  const art=`<div class="in"><div class="art"><img class="bgi" src="${src}" alt="">${size==='big'?`<div class="wm">${t}</div>`:''}<div class="fx1"></div><div class="fx2"></div></div></div>`;
  const pl=`<div class="pl"><img src="${cut}" alt="" onload="kHead(this)" onerror="this.closest('.k').classList.add('nocut')"><div class="crt"></div></div>`;
  const pos={G:'GUARD',F:'FORWARD',C:'CENTER'}[PLAYERS[p][7]]||'FORWARD';
  const body= size==='big'
    ? `<div class="body"><div class="fr"></div>${art}<div class="plate"><div class="tw">${t}</div><div class="tx"><span class="fn">${f.toUpperCase()}</span>${lnHtml(L)}<span class="tm">${tn.toUpperCase()} · ${pos}</span></div></div></div>`
    : `<div class="body"><div class="fr"></div>${art}<div class="tb" style="font-size:${Math.min(10,76/L.length).toFixed(2)}cqw">${L}</div><div class="ft"><div><span class="r">TIP</span>${tm.replace(' PM','P')}</div><div><span class="b">FP</span>${fp}<small>/G</small></div></div></div>`;
  return `<div class="k ${size==='big'?'':'sm'} b-${border} ${fx?'e-'+fx:''}" style="--tc:${tc};--src:url('${src}');--cut:url('${cut}')">${body}${pl}<div class="ov">${fil}${extras(fx,border)}</div><div class="glare"></div></div>`; }
/* centre each player's head in his card (same rule as the Base Card Lab) */
const K_HX={};
/* Dec 18: players the head rule gets wrong (a big ponytail or arm up top pulls it off his face): fixed shift, same units as --hx */
const K_FIX=window.HX_FIX={'Kevin Durant':17,'Carlton Carrington':-10,'Bub Carrington':-10,'Jamal Shead':-1,'Domantas Sabonis':-2,'Jayson Kent':1,'Deni Avdija':-6.5,'Damian Lillard':-1,'Joel Embiid':-10,'Pacome Dadiet':6,'LaMelo Ball':-4,'Scotty Pippen Jr.':4,'Elijah Harkless':4,'Ugonna Onyenso':-3,'Brandon Miller':-4};
window.hxFix=src=>{ const n=decodeURIComponent((String(src).split('/').pop()||'').split('.webp')[0]); return K_FIX[n]; };   /* NEXT's own small cards ask this too */
window.kHead=img=>{ const k=img.closest('.k'), put=v=>k&&k.style.setProperty('--hx',v.toFixed(1)+'%');
  if(hxFix(img.src)!=null) return put(hxFix(img.src));
  if(K_HX[img.src]!=null) return put(K_HX[img.src]);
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
 ['vortex','BLACK VORTEX','Dense, layered darkness: three heavily dithered layers of swirling black murk, each a touch lighter than the one behind it. They only move when you tilt the card, at different depths, so it feels deep. Made for the Black Void card.',null],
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
/* BLACK VORTEX backdrop (Dec 3, v2): layered darkness. Three low-res, heavily dithered layers of swirling murk in near-black,
   each a little lighter and sparser than the one behind it; they only move with the tilt, at different depths, so it feels deep. */
let _vx=null; const VORTEX=()=>_vx||(_vx=(()=>{ const W=72,H=76, BY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const hash=(x,y,s)=>{ let h=(x*374761393+y*668265263+s*982451653)|0; h=(h^(h>>>13))*1274126177|0; return ((h^(h>>>16))>>>0)/4294967295; };
  const vn=(x,y,s)=>{ const xi=Math.floor(x), yi=Math.floor(y), fx=x-xi, fy=y-yi, u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy);
    const a=hash(xi,yi,s), b=hash(xi+1,yi,s), c=hash(xi,yi+1,s), d=hash(xi+1,yi+1,s); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; };
  const fbm=(x,y,s)=>{ let t=0,amp=.5,f=1; for(let o=0;o<4;o++){ t+=amp*vn(x*f,y*f,s+o); amp*=.5; f*=2; } return t; };
  const layer=(PAL,seed,scale,twist,cut,alpha)=>{ const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d'), im=g.createImageData(W,H);
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const dx=(x-W/2)/W, dy=(y-H*.42)/W, r=Math.hypot(dx,dy), an=Math.atan2(dy,dx)+twist/(r+.12);
      const sx=Math.cos(an)*r*scale, sy=Math.sin(an)*r*scale; let v=fbm(sx+5,sy+5,seed); v=(v-cut)/(1-cut); v*=Math.min(1,.35+r*1.6);
      const lv=v*(PAL.length-1)+(BY[(y&3)*4+(x&3)]/16-.5)*1.15, k=Math.round(lv), i=(y*W+x)*4;
      if(k<=0){ if(alpha){ im.data[i+3]=0; continue; } } const c=PAL[Math.max(0,Math.min(PAL.length-1,k))];
      im.data[i]=c[0]; im.data[i+1]=c[1]; im.data[i+2]=c[2]; im.data[i+3]=255; }
    g.putImageData(im,0,0); return cv.toDataURL('image/png'); };
  return [layer([[0,0,0],[3,3,6],[7,7,12],[11,10,18]],11,5,.9,.25,false),
          layer([[0,0,0],[8,8,14],[13,12,22],[20,18,32]],29,7,1.3,.42,true),
          layer([[0,0,0],[16,15,26],[28,25,44]],47,10,1.8,.58,true)]; })());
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
/* an ink splat as an SVG mask: a lumpy blob with spikes, plus flecks flung off it */
const blobURL=seed=>{ let S=seed*9301+49297; const r=()=>((S=(S*9301+49297)%233280)/233280); let d='';
  const n=26; for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2, k=i%n, R=(k%5===0?.92+r()*.08:.42+r()*.16), x=50+Math.cos(a)*R*48, y=50+Math.sin(a)*R*48; d+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1); }
  let dots=''; for(let i=0;i<9;i++){ const a=r()*Math.PI*2, R=30+r()*18; dots+=`<circle cx="${(50+Math.cos(a)*R).toFixed(1)}" cy="${(50+Math.sin(a)*R).toFixed(1)}" r="${(1+r()*3).toFixed(1)}"/>`; }
  return `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${d}Z"/>${dots}</svg>`).replace(/'/g,'%27')}')`; };   // single quotes: it goes inside a style="" attribute
/* a four-point star with bloom: x,y in %, size in cqw, hue (0 = white), depth for tilt parallax */
const star=(x,y,sz,h,z)=>`<i class="s4" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--s:${sz.toFixed(1)}cqw;--h:${h};--z:${z.toFixed(2)};--c:${h?`hsl(${h|0} 100% 82%)`:'#fff'};animation-duration:${rnd(1.8,3.4).toFixed(2)}s;animation-delay:-${rnd(0,3.4).toFixed(2)}s"><b></b></i>`;
/* a tile of scattered 1-pixel motes (SVG), for the slow constant pixel drifts */
const pxField=(seed,n,cols,w,h)=>{ let S=seed*9301+49297; const r=()=>((S=(S*9301+49297)%233280)/233280); let b='';
  for(let i=0;i<n;i++){ const sz=r()<.2?2:1; b+=`<rect x="${(r()*w)|0}" y="${(r()*h)|0}" width="${sz}" height="${sz}" fill="${cols[i%cols.length]}"/>`; }
  return `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${b}</svg>`).replace(/'/g,'%27')}')`; };
/* an angle-gated piece: x,y in %, (a,b) = the tilt (0–1 each way) where it shines brightest, k = how narrow that window is.
   1-D pieces (oneD) only care about left/right. */
const ag=(x,y,a,b,k,cls,oneD)=>{ const [cl,ex]=String(cls).split('" style="'); return `<i class="ag ${cl}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--a:${a.toFixed(2)};--b:${b.toFixed(2)};--k:${k}${oneD?';--yw:0':''}${ex?';'+ex:''}"></i>`; };
/* Dec 31 (Dave): Arcade (the Starter's pack-only twin) gets its own take on every Starter overlay, in its 8-bit pixel look.
   ARC_LIT = the Arcade backdrop's own lit pixels: same 48×64 grid and Bayer dither as ditherSky() in six.js, so the mask sits exactly on its pixels. */
const ARC_BY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const ARC_LIT=(()=>{ try{ const c=document.createElement('canvas'); c.width=192; c.height=256; const g=c.getContext('2d'); g.fillStyle='#000';
  for(let y=0;y<64;y++) for(let x=0;x<48;x++){ const f=Math.max(0,Math.min(.9999,Math.pow(y/64,1.15)))*5, i=Math.floor(f); if((f-i)>ARC_BY[(y&3)*4+(x&3)] || (x*7+y*13)%11===0) g.fillRect(x*4,y*4,3,3); }
  return `url(${c.toDataURL()})`; }catch(e){ return 'none'; } })();
const ARC_ALL=(()=>{ try{ const c=document.createElement('canvas'); c.width=192; c.height=256; const g=c.getContext('2d'); g.fillStyle='#000';
  for(let y=0;y<64;y++) for(let x=0;x<48;x++) g.fillRect(x*4,y*4,3,3); return `url(${c.toDataURL()})`; }catch(e){ return 'none'; } })();
/* pixel clusters (Arcade dust): little 8-bit blobs (2×2 blocks, plus signs, L shapes) on the same pixel grid as the backdrop */
const pxClusters=(seed,n,w,h)=>{ let S=seed*9301+49297; const r=()=>((S=(S*9301+49297)%233280)/233280); let b='';
  const SH=[[[0,0],[1,0],[0,1],[1,1]],[[1,0],[0,1],[1,1],[2,1],[1,2]],[[0,0],[0,1],[1,1]],[[0,0],[1,0]],[[0,0]]];
  for(let i=0;i<n;i++){ const x=(r()*w)|0, y=(r()*h)|0, sh=SH[(r()*SH.length)|0], o=(.45+r()*.55).toFixed(2); for(const [dx,dy] of sh) b+=`<rect x="${(x+dx)%w}" y="${(y+dy)%h}" width="1" height="1" fill-opacity="${o}"/>`; }
  return `url('data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${b}</svg>`).replace(/'/g,'%27')}')`; };
/* 8-bit stars for Arcade's Spotlight: positions snapped to the backdrop's pixel grid, each lights up at its own tilt */
const PX8=[[8,8,.1,.1],[22,5,.3,.12],[40,4,.45,.05],[62,5,.6,.08],[80,6,.75,.12],[93,10,.9,.18],[6,24,.08,.3],[94,26,.92,.32],[9,40,.15,.45],[91,42,.85,.48],[5,56,.05,.6],[95,58,.95,.62],[10,72,.2,.75],[90,74,.8,.78],[6,88,.1,.92],[94,90,.9,.95]];   /* around the edges and top, where he doesn't cover them */
/* Dec 31: sparkles along Arcade's Holo Depth wave: each one flares as the wave reaches its spot, then twinkles out */
const WVS=[[6,8,0],[14,22,1],[9,40,0],[17,58,0],[7,74,1],[24,10,0],[28,32,0],[33,6,1],[40,18,0],[46,4,0],[54,9,1],[62,5,0],[68,16,0],[76,8,1],[84,14,0],[92,6,0],[88,30,1],[94,44,0],[86,52,0],[92,66,1],[84,80,0],[95,88,0],[12,88,0],[22,70,1],[30,90,0]];
/* Dec 31 · Neon / Nightclub overlays drawn on the sign's own checkerboard: same 4-wide grid, same squares as neonSignArt('checker') */
const NSQ=(fn)=>{ let h=''; const S=25; for(let r=-1;r<=5;r++) for(let c=-1;c<=4;c++){ const lit=((r+c)%2+2)%2; h+=fn({r,c,x:c*S+1.2,y:r*S+1.2,w:S-2.4,lit,a:Math.max(0,Math.min(1,(c*S+12.5)/100)),b:Math.max(0,Math.min(1,(r*S+12.5)/100))}); } return h; };
const nsSvg=(cls,body,defs='')=>`<svg class="nsov ${cls}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${defs}${body}</svg>`;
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
 /* ── Dec 17: three overlays per card type (all of them rewards; every card starts with none) ── */
 ['confetti','CONFETTI','Pixel confetti in his team\'s colours fluttering down past him, like a championship parade. (Starter)',
   ()=>({front:scatter(36,i=>{ const z=rnd(.7,1.3); return `<i class="cf" style="left:${rnd(0,96).toFixed(1)}%;--z:${z.toFixed(2)};--c:${['var(--tc)','var(--tc2,#fff)','#fff','#ffd93d'][i%4]};animation-duration:${(7/z).toFixed(1)}s,${rnd(.4,.7).toFixed(2)}s;animation-delay:-${rnd(0,7).toFixed(1)}s,0s;--r:${rnd(-1,1).toFixed(2)}"></i>`; })})],
 ['rain','NEON RAIN','A rainy night: thin streaks of rain slanting down over him in two layers, catching the neon. (Neon)',
   ()=>({front:scatter(46,i=>{ const z=i%3?.7:1.2; return `<i class="rn" style="left:${rnd(-10,100).toFixed(1)}%;--z:${z};animation-duration:${(.9/z).toFixed(2)}s;animation-delay:-${rnd(0,1).toFixed(2)}s"></i>`; })})],
 ['glitch','VHS GLITCH','Faint scanlines, and every few seconds the picture tears: bars of colour jump sideways for a split second. (Neon)',
   ()=>({front:`<i class="scn"></i><i class="gb"></i><i class="gb" style="animation-delay:-1.1s;--o:.6"></i><i class="gb" style="animation-delay:-2.3s;--o:.8"></i>`})],
 ['frost','CREEPING FROST','Frost crystals growing in from the corners of the picture, breathing in and out, with a few glints. (Ice)',
   ()=>({front:`<i class="fz" style="left:0;top:0;--x:0%;--y:0%"></i><i class="fz" style="right:0;top:0;--x:100%;--y:0%;animation-delay:-2s"></i><i class="fz" style="left:0;bottom:0;--x:0%;--y:100%;animation-delay:-4s"></i><i class="fz" style="right:0;bottom:0;--x:100%;--y:100%;animation-delay:-6s"></i>`+scatter(6,i=>`<i class="tk" style="left:${[6,90,12,86,4,94][i]}%;top:${[8,10,80,76,40,46][i]}%;animation-delay:${(i*.45).toFixed(2)}s"></i>`)})],
 ['drips','INK DRIPS','Glossy ink running down from the top of the picture in slow drips, then fading so new ones can start. (Ink)',
   ()=>({front:`<i class="dtop"></i>`+scatter(7,i=>{ const x=[4,13,22,72,82,91,46][i]; return `<i class="dr" style="left:${x}%;--z:${rnd(.7,1.3).toFixed(2)};--hh:${rnd(18,58).toFixed(0)}%;animation-duration:${rnd(7,11).toFixed(1)}s;animation-delay:-${rnd(0,9).toFixed(1)}s"></i>`; })})],
 ['splat','INK SPLATTER','Splats of ink smacking onto the corners one after another, with flecks flying off, then soaking away. (Ink)',
   ()=>({front:scatter(6,i=>`<i class="sp" style="left:${[-4,72,-6,74,36,82][i]}%;top:${[-4,-6,62,58,-10,28][i]}%;--s:${[34,30,36,32,22,18][i]}cqw;--m:${blobURL(i*7+3)};--rot:${rnd(0,360).toFixed(0)}deg;animation-delay:-${(i*1.15).toFixed(2)}s"></i>`)})],
 ['wisps','INK SMOKE','Wisps of ink curling up from the bottom like ink in water, drifting and fading. (Ink)',
   ()=>({front:scatter(6,i=>`<i class="ws" style="left:${[-6,10,26,58,74,86][i]}%;--z:${rnd(.8,1.3).toFixed(2)};animation-duration:${rnd(7,10).toFixed(1)}s;animation-delay:-${rnd(0,9).toFixed(1)}s"></i>`)})],
 ['rays','CATHEDRAL LIGHT','Shafts of coloured light falling through the glass at a slant, slowly brightening and fading, swinging as you tilt. (Mosaic)',
   ()=>({front:scatter(4,i=>`<i class="ry" style="left:${[4,28,56,78][i]}%;--w:${[9,14,8,12][i]}cqw;animation-delay:-${(i*1.7).toFixed(1)}s;--c:${i%2?'var(--thB,#fff)':'var(--thA,#fff)'}"></i>`)})],
 ['motes','DUST IN THE LIGHT','Tiny motes of dust floating up through the light and glinting as they turn. (Mosaic)',
   ()=>({front:scatter(26,i=>`<i class="mt" style="left:${rnd(0,98).toFixed(1)}%;top:${rnd(10,100).toFixed(0)}%;--z:${rnd(.6,1.4).toFixed(2)};animation-duration:${rnd(6,11).toFixed(1)}s,${rnd(1.2,2.6).toFixed(1)}s;animation-delay:-${rnd(0,10).toFixed(1)}s,-${rnd(0,2).toFixed(1)}s"></i>`)})],
 ['prism','PRISM','Rainbow spots of light, the way sun through glass throws colours on a wall. They slide across him as you tilt. (Mosaic)',
   ()=>({front:scatter(5,i=>`<i class="pr" style="left:${[6,64,20,72,40][i]}%;top:${[12,6,58,52,30][i]}%;--z:${[1,.8,.9,1.1,.6][i]};--d:${[.6,1,.8,1.2,1.4][i]}"></i>`)})],
 ['leaf','GOLD LEAF','Flakes of gold leaf tumbling down slowly, flashing as they flip. (Gold)',
   ()=>({front:scatter(16,i=>`<i class="lf" style="left:${rnd(0,96).toFixed(1)}%;--z:${rnd(.7,1.3).toFixed(2)};--cp:${['polygon(0 20%,60% 0,100% 45%,70% 100%,10% 80%)','polygon(10% 0,100% 15%,80% 90%,0 70%)','polygon(30% 0,100% 40%,60% 100%,0 60%)'][i%3]};animation-duration:${rnd(7,11).toFixed(1)}s,${rnd(1.4,2.4).toFixed(1)}s;animation-delay:-${rnd(0,10).toFixed(1)}s,-${rnd(0,2).toFixed(1)}s"></i>`)})],
 /* ── Dec 17 PM, from Dave's Pokémon recordings: sparkles with bloom that pop in and out, some spilling past the card's
      edges, a flare riding the edge toward the light, a comet circling the card, a glitter field behind him. Plus the
      slow, constant pixel drifts Dave likes (Blackout's dust, Ice's snow) as overlays anyone can earn. ── */
 ['twinkles','TWINKLE FIELD','Crisp white four-point stars with a soft glow, popping in and out all over the picture at their own pace. Near ones slide more than far ones as you tilt.',
   ()=>({front:scatter(22,i=>star(rnd(4,96),rnd(4,96),rnd(5,12),0,rnd(.5,1.5)))})],
 ['starburst','RAINBOW STARBURST','Pastel rainbow stars bursting on and around the card, some spilling past its edges, each a different colour, big and small.',
   ()=>({out:scatter(26,i=>{ const edge=i%3===0; const x=edge?(i%2?rnd(-6,6):rnd(94,106)):rnd(2,98), y=edge?rnd(4,96):(i%2?rnd(-4,10):rnd(2,98)); return star(x,y,rnd(5,13),rnd(0,360),rnd(.6,1.4)); })})],
 ['flare','EDGE FLARE','A bright flare riding the edge of the card nearest the light: tilt left and it flares on the left edge, tilt right and it jumps to the right, sliding up and down with you.',
   ()=>({out:`<i class="fla l"></i><i class="fla r"></i><i class="fla t"></i>`})],
 ['comet','COMET RING','A bright streak of light racing round the outside of the card, trailing off behind it, with a couple of stars thrown off at the corners.',
   ()=>({out:`<i class="cmt"><b></b></i>`+star(-2,-1,6,40,1)+star(102,101,5,200,1)})],
 ['glitter','GLITTER FIELD','Fine glitter behind him that shimmers as you tilt, two layers catching the light at different angles.',
   ()=>({back:`<i class="gfl a" style="--g:${pxField(11,90,['#fff','#fff6c8','#ffe08a'],48,48)}"></i><i class="gfl b" style="--g:${pxField(23,70,['#fff','#d8f4ff'],40,40)}"></i>`})],
 ['drift','DRIFTING DUST','The dust that used to drift on the old Blackout card: dim pixel motes drifting slowly up the card, constant and quiet.',
   ()=>({front:`<i class="pdr a" style="--g:${pxField(557,26,['rgba(150,146,160,.75)','rgba(100,98,110,.7)'],64,96)}"></i><i class="pdr b" style="--g:${pxField(571,18,['rgba(190,186,200,.6)'],48,72)}"></i>`
     +`<i class="pdt a" style="--g:${pxField(557,26,['#000','rgba(0,0,0,.8)'],64,96)}"></i><i class="pdt b" style="--g:${pxField(571,18,['rgba(0,0,0,.75)'],48,72)}"></i>`})],   /* Dec 31: on Arcade the same dust, in his team's main colour (CSS picks by card) */
 ['snowfall','SNOWFALL','Ice\'s snow from today: fine 1–2 pixel flakes drifting down in two layers, constant and gentle.',
   ()=>({front:`<i class="psn c" style="--g:${pxField(347,30,['rgba(230,242,255,.55)'],56,56)}"></i><i class="psn a" style="--g:${pxField(313,52,['#fff','rgba(220,236,255,.75)'],64,64)}"></i><i class="psn b" style="--g:${pxField(331,34,['rgba(255,255,255,.8)'],48,48)}"></i>`})],
 ['glints','GOLD GLINTS','The diamond glints that used to come on every Gold card: each flashes at its own tilt angle, around him, never over him.',
   ()=>({card:[[8,10,.12],[90,7,.3],[5,46,.45],[94,38,.62],[7,80,.78],[93,74,.9],[20,92,.2],[78,93,.55],[50,3,.7],[52,95,.38]].map(([x,y,a])=>`<i class="twk" style="left:${x}%;top:${y}%;--a:${a}"></i>`).join('')})],
 /* ── Dec 18: TILT overlays. Nothing here runs on a timer: every piece has its own angle and only lights when the card is
      tilted to it (like Gold Glints), or slides with the tilt (like Glitter Field). Move the card and the overlay moves. ── */
 ['foil','FOIL CONFETTI','Pieces of foil confetti scattered behind him. Each one catches the light at its own angle and its colour shifts as you tilt.',
   ()=>({back:scatter(40,i=>ag(rnd(2,98),rnd(2,96),rnd(.05,.95),rnd(.05,.95),4,`fc" style="--w:${rnd(3.6,5.6).toFixed(1)}cqw;--r:${rnd(0,180)|0}deg;--h:${rnd(0,360)|0}`))})],
 ['starlight','STARLIGHT','A field of pixel stars in his team\'s colours. Each star has its own angle, so as you tilt, different stars light up and constellations sweep across.',
   ()=>({front:scatter(46,i=>ag(rnd(2,98),rnd(2,96),rnd(.02,.98),rnd(.02,.98),6,`st${i%6?'':' big'}${i%3===1?' t2':i%3===2?' t1':''}" style="--z:${rnd(.3,1.4).toFixed(2)}`))})],
 ['lamp','LIGHT POOL','A pool of light follows your tilt across the card, and fine glitter sparkles only where the light falls.',
   ()=>({back:`<i class="lpg" style="--g:${pxField(41,120,['#fff','#fff4c8','#cfeeff'],48,48)}"></i><i class="lpl"></i>`})],
 ['pixband','PIXEL LIGHTS','A grid of neon pixels behind him. A band of them lights up and runs across the card as you tilt.',
   ()=>({back:scatter(84,i=>{ const x=(i%12)*8.4+4, y=Math.floor(i/12)*14+5; return ag(x,y,(x/100*.8+y/100*.2),.5,7,`px${i%2?' m':''}`,1); })})],
 ['neonglint','NEON GLINTS','Cyan and pink pixel glints around the edges, each flashing at its own tilt angle.',
   ()=>({card:scatter(14,i=>{ const e=i%4, t=rnd(6,94); const [x,y]=e===0?[t,rnd(3,9)]:e===1?[rnd(91,97),t]:e===2?[t,rnd(88,95)]:[rnd(3,9),t]; return ag(x,y,rnd(.05,.95),rnd(.1,.9),3.2,`ng${i%2?' m':''}`); })})],
 /* Jan 1 · Ice Reward 3 tries */
 ['icerays','LIGHT FROM THE CRACKS','Light breaks out from inside the ice. The cracks themselves glow white-hot and rays of light stream out of them, brightest where you tilt toward, so as you tilt the light moves through the cracks and the rays swing with it. Ice: white light with a warm gold glow. Black Ice: white light glowing in his team colour.',
   ()=>({back:`<i class="icd"></i><div class="icl">${Array.from({length:15},(_,n)=>`<i class="r${n}" style="--n:${n}"></i>`).join('')}</div>`})],
 ['flurry','FLURRIES','Gusts of snow blowing across the card in front of him, whipping through in waves with wisps of spindrift, and the wind changes direction as you tilt.',
   ()=>({front:`<div class="flr"><i class="fa" style="--g:${pxField(417,34,['#fff','rgba(225,240,255,.8)'],64,64)}"></i><i class="fb" style="--g:${pxField(433,22,['#fff'],48,48)}"></i><i class="fw"></i></div>`})],
 ['diamond','DIAMOND GLINTS','Tiny diamond glints set into the ice behind him. Each one catches the light at its own angle, so as you tilt, glints flash on and off across the ice.',
   /* Jan 1 (Dave): now set INTO the ice behind him, not floating over him, so they shine from the ice as you tilt */
   ()=>({back:scatter(56,i=>ag(rnd(3,97),rnd(3,97),rnd(.02,.98),rnd(.02,.98),2.6,`dd ddi${i%6?'':' big'}`))})],
 ['flakes','SNOWFLAKE GLINTS','Six-point snowflakes around the edges that flash bright at their own tilt angle.',
   ()=>({card:scatter(10,i=>{ const e=i%4, t=rnd(8,92); const [x,y]=e===0?[t,rnd(3,8)]:e===1?[rnd(92,97),t]:e===2?[t,rnd(70,76)]:[rnd(3,8),t]; return ag(x,y,rnd(.05,.95),rnd(.1,.9),3.2,'sf'); })})],
 ['drops','INK DROPLETS','Glossy drops of ink sitting on the card. Their highlights slide as you tilt, as if the light is moving over real wet ink.',
   ()=>({card:scatter(9,i=>{ const P=[[7,9],[90,6],[94,30],[5,40],[8,66],[92,62],[30,4],[70,72],[48,3]][i]; return `<i class="idr" style="left:${P[0]}%;top:${P[1]}%;--s:${[11,7,5,6.5,9,5.5,4.5,7,4][i]}cqw"></i>`; })})],
 ['silver','SILVER GLITTER','Silver glitter behind him that catches the light in two layers as you tilt: a cooler, darker take on Glitter Field.',
   ()=>({back:`<i class="gfl a sv" style="--g:${pxField(61,100,['#fff','#d9dee8','#9aa3b5'],48,48)}"></i><i class="gfl b sv" style="--g:${pxField(73,80,['#e8ecf5','#bfc6d4'],40,40)}"></i>`})],
 ['prismg','PRISM GLINTS','Glints that split into rainbow colours. Each lights at its own angle, and its colour changes as you keep tilting.',
   ()=>({card:scatter(16,i=>{ const e=i%4, t=rnd(6,94); const [x,y]=e===0?[t,rnd(3,10)]:e===1?[rnd(90,97),t]:e===2?[t,rnd(66,74)]:[rnd(3,10),t]; return ag(x,y,rnd(.05,.95),rnd(.1,.9),3.2,`pg" style="--h:${rnd(0,360)|0}`); })})],
 ['caustic','CAUSTICS','A rainbow band of light, like sun through glass, that slides across the card with your tilt and brightens the further you lean.',
   ()=>({front:`<i class="cau"></i><i class="cau b"></i>`})],
 ['goldfoil','GOLD FLAKES','Flakes of gold leaf pressed behind him. Each flake flashes bright at its own angle as you tilt.',
   ()=>({back:scatter(36,i=>ag(rnd(2,98),rnd(2,96),rnd(.05,.95),rnd(.05,.95),4,`gf" style="--w:${rnd(4,6.5).toFixed(1)}cqw;--r:${rnd(0,180)|0}deg;--cp:${['polygon(0 20%,60% 0,100% 45%,70% 100%,10% 80%)','polygon(10% 0,100% 15%,80% 90%,0 70%)','polygon(30% 0,100% 40%,60% 100%,0 60%)'][i%3]}`))})],
 /* ── Dec 18 round 4: two more TILT overlays each for Starter, Neon, Ink and Mosaic ── */
 ['holodots','HOLO DOTS','A grid of dots behind him. A rainbow band runs through them as you tilt, each dot lighting up in its own colour when the light reaches it.',
   ()=>({back:scatter(120,i=>{ const x=(i%12)*8.4+4, y=Math.floor(i/12)*10+4; return ag(x,y,(x/100*.7+y/100*.3),.5,6,`hd" style="--h:${((x+y)*3.6)|0}`,1); })})],
 ['coinflip','COIN FLIP','Arcade coins behind him that spin as you tilt the card left and right, each flashing gold when it faces the light.',
   ()=>({back:scatter(9,i=>{ const P=[[10,12],[86,9],[7,44],[92,40],[12,74],[88,70],[30,6],[68,8],[50,90]][i]; return ag(P[0],P[1],rnd(.1,.9),.5,2.5,`cf2" style="--ph:${rnd(0,360)|0}deg`,1); })})],
 ['scanbar','NEON SCAN','A glowing neon line across the card that rides up and down with your tilt, leaving a faint trail of light.',
   ()=>({front:`<i class="nsb2"></i><i class="nsb2 t"></i>`})],
 ['signs','NEON SIGNS','Little neon signs behind him (a bolt, a star, a ball, a crown) that switch on when you tilt to them.',
   ()=>({back:scatter(6,i=>{ const P=[[14,14],[84,12],[10,50],[88,46],[18,80],[82,78]][i]; return ag(P[0],P[1],[.15,.85,.3,.7,.45,.6][i],[.2,.25,.55,.5,.85,.8][i],2.6,`nsg ${['bolt','star','ball','crown','bolt','star'][i]}${i%2?' m':''}`); })})],
 ['inkfoil','INK FOIL','The marbled streaks pick up a foil shine in his team colours as you tilt, like light on wet ink. On Marble the whole colour pool turns to foil. (Ink only)',
   ()=>({back:`<i class="ifo"></i>`})],
 ['inkglint','STREAK SPARKLE','Fine sparkles that live only in the marbled streaks, catching the light at their own angles as you tilt. On Marble the whole colour pool turns to glitter. (Ink only)',
   ()=>({back:`<i class="isp" style="--g:${pxField(97,120,['#fff','#e8eef8','#cfd8ea'],48,48)};--g2:${pxField(113,150,['#fff','rgba(255,255,255,.7)','rgba(255,240,220,.85)'],40,40)}"></i>`})],
 ['panes','LIT PANES','Shards of coloured glass behind him that light up one by one as you tilt, as if each pane catches the sun in turn.',
   ()=>({back:scatter(16,i=>ag(rnd(4,96),rnd(4,94),rnd(.05,.95),rnd(.05,.95),3,`pn" style="--w:${rnd(9,16).toFixed(1)}cqw;--r:${rnd(0,180)|0}deg;--c:${i%3===0?'#fff':i%2?'var(--thA,#9cf)':'var(--thB,#fc9)'};--cp:${['polygon(0 0,100% 18%,80% 100%,10% 75%)','polygon(20% 0,100% 30%,70% 100%,0 60%)','polygon(0 30%,60% 0,100% 70%,30% 100%)','polygon(50% 0,100% 50%,50% 100%,0 50%)'][i%4]}`))})],
 ['sunbeam','SUNBEAM','Shafts of sunlight through the glass. Their angle swings with your tilt and they brighten the further you lean.',
   ()=>({front:`<i class="sbm" style="--o2:0"></i><i class="sbm" style="--o2:1"></i><i class="sbm" style="--o2:2"></i>`})],
 /* ── Dec 18 round 5 (Dave's card-by-card notes) ── */
 ['holodots2','HOLO DOTS','The Starter card\'s own background dots light up in rainbow colours where the light hits, a band sweeping across them as you tilt.',
   ()=>({back:`<i class="hdg"></i><i class="hdx" style="--m:${ARC_LIT}"></i>`})],   /* Dec 31: on Arcade the backdrop's own pixels light up instead */
 /* Dec 31 · three new tries for reward 3, each working with the background itself (Starter vs Arcade picked by CSS) */
 ['holodepth','HOLO DEPTH','Starter: Reverse Holo and Parallax Depth together. The background turns to rainbow foil as you tilt, and floating in front of it is a layer of holo dots that slides the other way, so the foil has depth. Arcade: a wave of his team\'s main colour sweeps across the backdrop as you tilt, recolouring it in place: the same pixel pattern, just turning from his second colour to his first, brightest in the middle of the wave.',
   ()=>({back:`<i class="wvg"></i>`+WVS.map(([x,y,z],i)=>`<i class="ag wvs${z?' b':''}" style="left:${x}%;top:${y}%;--a:${((x+29)/130).toFixed(3)};--b:.5;--k:7;--yw:0;animation-delay:${(i*.37%1.6).toFixed(2)}s"></i>`).join('')+`<i class="rvh hd"></i><i class="dpl f"></i><i class="hdn"></i>`})],
 ['rvholo','REVERSE HOLO','Like a reverse-holo Pokémon card: the background turns to rainbow foil as you tilt, a band of colour sliding across it, while he stays matte. Starter: smooth foil with fine diagonal lines. Arcade: the rainbow is cut into hard 8-bit colour stripes that land on the backdrop\'s own pixels.',
   ()=>({back:`<i class="rvh"></i><i class="rvh ln"></i><i class="rvx" style="--m:${ARC_ALL}"></i>`})],
 ['ripple','DOT RIPPLE','Rings of light ripple outward through the background from where the light hits, and follow your tilt. Starter: soft rings that light up the dots as they pass. Arcade: hard-edged rings that step outward pixel by pixel, like an 8-bit shockwave.',
   ()=>({back:`<i class="rpl"></i><i class="rpx" style="--m:${ARC_ALL}"></i>`})],
 ['depth','PARALLAX DEPTH','The background gets depth, like looking into a box. Starter: two more layers of dots, big and dim far back, small and bright up close, slide against each other as you tilt. Arcade: old-school parallax scrolling, big blocky pixels far back and small pixels up front, moving in pixel steps.',
   ()=>({back:`<i class="dpl f"></i><i class="dpl n"></i><i class="dpx f" style="--m:${ARC_ALL}"></i><i class="dpx n" style="--m:${ARC_ALL}"></i>`})],
 ['pinscreen','PINSCREEN','The background itself comes alive. Starter: its dots swell and rise toward you around the light, like a pinscreen, casting little shadows, and the bulge follows your tilt. Arcade: its pixels lift off the backdrop as raised blocks around the light, each throwing a hard 8-bit shadow.',
   ()=>({back:`<i class="pns s"></i><i class="pns l1"></i><i class="pns l2"></i><i class="pns l3"></i><i class="prp s" style="--m:${ARC_ALL}"></i><i class="prp l1" style="--m:${ARC_ALL}"></i><i class="prp l2" style="--m:${ARC_ALL}"></i>`})],
 ['checkpixels','PIXEL LIGHTS','Neon pixels set inside the dark squares of the checkerboard. A band of them lights up and runs across the card as you tilt, filling the empty squares.',
   ()=>({back:`<svg class="nckov" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${(()=>{ let h=''; const S=25; for(let r=-1;r<=5;r++) for(let c=-1;c<=4;c++){ if(((r+c)%2+2)%2) continue; for(let i=0;i<3;i++) for(let j=0;j<3;j++){ const x=c*S+5+i*7.5, y=r*S+5+j*7.5, a=Math.max(0,Math.min(1,(x/100)*.75+(y/100)*.25)); h+=`<rect class="agp${(i+j)%2?' m':''}" x="${x}" y="${y}" width="4.6" height="4.6" rx=".8" style="--a:${a.toFixed(2)}"/>`; } } return h; })()}</svg>`})],
 /* Dec 31 · op-art tries (Dave's wavy-checkerboard inspo): these bend the sign's own checkerboard itself, not anything on top */
 ['opwave','OP-ART WAVE','Behind him the sign\'s checkerboard, at its own size, rolls in slow waves, and as you tilt the squares slide through the waves, so the whole pattern flows and bends with you. Neon: black and his neon colour, glowing. Nightclub: a psychedelic rainbow checkerboard, like a 70s poster.',
   ()=>({back:`<svg class="nsfx" width="0" height="0" aria-hidden="true"><filter id="nsw1" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.005 0.009" numOctaves="1" seed="4"><animate attributeName="baseFrequency" dur="10s" values="0.005 0.009;0.007 0.012;0.005 0.009" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" scale="48" xChannelSelector="R" yChannelSelector="G"/></filter></svg><div class="opw"><i></i></div>`})],
 ['optunnel','CHECKER TUNNEL','Behind him the board becomes a dense checkerboard floor that drops away into 3D as you tilt, the squares racing off into the distance like a neon tunnel. Neon: his neon colour on black. Nightclub: a rainbow disco floor, its colours flashing as it moves.',
   ()=>({back:`<div class="opt"><i></i></div><i class="opt-v"></i>`})],
 /* Jan 1 (Dave's two inspo pictures): a melting neon checkerboard, and glowing glass panels with depth and laser beams */
 ['melt','MELTING CHECKER','The sign\'s checkerboard starts to melt. Where the light falls the squares go soft and drip into each other like warm wax, and the melt follows your tilt around the card while the rest of the board stays crisp. Neon: his neon colour, glowing. Nightclub: hot pink and electric blue, with a glossy shine sliding over it.',
   ()=>{ const B=(cls)=>{ let h=''; const S=14; for(let r=-4;r<=11;r++) for(let c=-4;c<=11;c++){ const lit=((r+c)%2+2)%2; h+=lit?`<rect class="${(r%2+2)%2?'la':'lb'}" x="${c*S}" y="${r*S}" width="${S}" height="${S}"/>`:''; } return `<g class="${cls}">${h}</g>`; };
     return {back:nsSvg('melt',`<rect class="mbg" x="-30" y="-30" width="160" height="160"/>
       <g filter="url(#mlsoft)">${B('mlb')}</g>
       <g mask="url(#mlk)"><rect class="mbg" x="-30" y="-30" width="160" height="160"/><g filter="url(#mlf)">${B('mlb mlw')}</g></g>
       <rect class="mlgl" x="-30" y="-30" width="160" height="160" fill="url(#mlsh)"/>`,
       `<defs><filter id="mlsoft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".25"/></filter>
        <filter id="mlf" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.009 0.014" numOctaves="1" seed="11"><animate attributeName="baseFrequency" dur="16s" values="0.009 0.014;0.012 0.01;0.009 0.014" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" scale="48" xChannelSelector="R" yChannelSelector="B"/><feGaussianBlur stdDeviation=".2"/></filter>
        <radialGradient id="mlkg"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
        <mask id="mlk" maskUnits="userSpaceOnUse" x="-30" y="-30" width="160" height="160"><g class="mlkb"><ellipse cx="22" cy="66" rx="26" ry="30" fill="url(#mlkg)"/><ellipse cx="80" cy="22" rx="20" ry="22" fill="url(#mlkg)"/></g></mask>
        <linearGradient id="mlsh" x1="0" y1="0" x2="1" y2="1"><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".28"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`)}; }],
 /* Jan 1 (Dave: keep the sign's own board, bring in the best of Wave + Melting): this bends the card's REAL neon sign, nothing is drawn over it */
 ['liquid','LIQUID SIGN','His own neon sign, same squares, same colours, turns liquid. Slow waves roll through the board and the squares sag and drip at the edges like warm wax, and as you tilt the squares slide through the waves so the whole sign flows with you. Nightclub: the same, with a glossy shine gliding over the wet-looking sign.',
   ()=>({back:`<svg class="nsfx" width="0" height="0" aria-hidden="true"><filter id="lqf" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
     <feTurbulence type="fractalNoise" baseFrequency="0.011 0.016" numOctaves="1" seed="9" result="w"><animate attributeName="baseFrequency" dur="12s" values="0.011 0.016;0.014 0.012;0.011 0.016" repeatCount="indefinite"/></feTurbulence>
     <feDisplacementMap in="SourceGraphic" in2="w" scale="26" xChannelSelector="R" yChannelSelector="G" result="a"/>
     <feTurbulence type="fractalNoise" baseFrequency="0.022 0.004" numOctaves="1" seed="3" result="d"><animate attributeName="seed" dur="9s" values="3;4;5;6;3" calcMode="discrete" repeatCount="indefinite"/></feTurbulence>
     <feDisplacementMap in="a" in2="d" scale="16" xChannelSelector="A" yChannelSelector="R"/></filter></svg><i class="lqs"></i>`})],
 ['laserdepth','LASER DEPTH','The sign\'s squares become glowing glass panels set back into the card, with glowing seams between them. As you tilt you see down the sides of each panel, so the board opens up into real depth. Neon: his neon colour. Nightclub: every panel a different colour of the rainbow, like the Nightclub sign.',
   ()=>{ const beams=Array.from({length:12},(_,i)=>`<polygon class="lzb${i%3?'':' w'}" points="50,50 ${(50+160*Math.cos((i*30+8)*Math.PI/180)).toFixed(1)},${(50+160*Math.sin((i*30+8)*Math.PI/180)).toFixed(1)} ${(50+160*Math.cos((i*30+11+(i%2)*3)*Math.PI/180)).toFixed(1)},${(50+160*Math.sin((i*30+11+(i%2)*3)*Math.PI/180)).toFixed(1)}"/>`).join('');
     const lines=[-25,0,25,50,75,100,125].map(v=>`<line x1="-30" y1="${v}" x2="130" y2="${v}"/><line x1="${v}" y1="-30" x2="${v}" y2="130"/>`).join('');
     return {back:nsSvg('laser',`<rect class="lzbg" x="-30" y="-30" width="160" height="160"/>
       ${NSQ(q=>q.lit?`<g class="lzp" style="--a:${q.a.toFixed(2)};--b:${q.b.toFixed(2)};--h:${['#ff5c8a','#ffb347','#f4ff5c','#5cffa8','#5cd6ff','#8f7bff','#ff5cdb'][(((q.r*3+q.c*2)%7)+7)%7]}"><rect class="d3" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}"/><rect class="d2" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}"/><rect class="d1" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}"/><rect class="f" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}"/></g>`:'')}
       <g class="lzl">${lines}</g><g class="lzx"><line x1="-30" y1="50" x2="130" y2="50"/><line x1="50" y1="-30" x2="50" y2="130"/></g>`,
       `<defs><linearGradient id="lzg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--lzA)" stop-opacity=".75"/><stop offset=".55" stop-color="var(--lzB)" stop-opacity=".45"/><stop offset="1" stop-color="var(--lzA)" stop-opacity=".7"/></linearGradient>
        <linearGradient id="lzbg2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset="1" stop-color="#fff" stop-opacity=".0"/></linearGradient></defs>`)}; }],
 ['skypanels','NIGHT SKY PANELS','Every dark square of the sign becomes a window onto the night sky, and as you tilt you look through the windows at a different part of it, with stars twinkling. Neon: a deep starry sky. Nightclub: one better, a much busier sky full of stars, some glowing in the club\'s colours, gold and blue, with the odd shooting star.',
   ()=>{ const st=(seed,n,zmin,zmax)=>{ let h='', S=seed; const r=()=>((S=(S*9301+49297)%233280)/233280); for(let i=0;i<n;i++){ const x=(r()*160-30).toFixed(1), y=(r()*160-30).toFixed(1), z=(zmin+r()*(zmax-zmin)).toFixed(2); h+=r()<.12?`<path class="sx" d="M${x} ${(y-z*2.2).toFixed(1)}V${(+y+z*2.2).toFixed(1)}M${(x-z*2.2).toFixed(1)} ${y}H${(+x+z*2.2).toFixed(1)}" style="--d:${(r()*3).toFixed(2)}s"/>`:`<circle cx="${x}" cy="${y}" r="${z}" style="--d:${(r()*3).toFixed(2)}s"/>`; } return h; };
     return {back:nsSvg('sky',`<defs><clipPath id="nssk">${NSQ(q=>q.lit?'':`<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}" rx="2.2"/>`)}</clipPath>
       <radialGradient id="nsneb" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="var(--thB,#3cf)" stop-opacity=".55"/><stop offset="1" stop-color="var(--thB,#3cf)" stop-opacity="0"/></radialGradient>
       <linearGradient id="nspl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="var(--thA,#ff4fd8)"/><stop offset="1" stop-color="#120818"/></linearGradient>
       <linearGradient id="nspl2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="var(--thB,#3cf)"/><stop offset="1" stop-color="#05080f"/></linearGradient></defs>
       <g clip-path="url(#nssk)"><rect class="skb" x="-10" y="-30" width="120" height="160"/>
         <g class="skf">${st(31,120,.18,.42)}</g><g class="skn">${st(57,46,.35,.8)}</g><g class="skx">${st(83,90,.25,.65).replace(/<path[^>]*>/g,"")}</g>
         <g class="skp"><circle class="neb" cx="70" cy="30" r="28" fill="url(#nsneb)"/>
           <g class="pl1"><ellipse cx="22" cy="18" rx="15" ry="4.2" class="rng"/><circle cx="22" cy="18" r="8.5" fill="url(#nspl)"/><path d="M7.2 18.6 A15 4.2 0 0 0 36.8 18.6" class="rng f"/></g>
           <circle cx="78" cy="74" r="6" fill="url(#nspl2)"/><circle cx="76" cy="72.5" r="1.1" class="crt"/><circle cx="80" cy="76" r=".8" class="crt"/>
           <circle cx="30" cy="88" r="3.2" fill="url(#nspl)"/><circle cx="92" cy="8" r="2.2" fill="#fff" class="moon"/></g>
         <path class="shoot" d="M-10 10 L20 22"/></g>`)}; }],
 ['surge','POWER SURGE','The sign comes alive as you tilt. Neon: a white-hot current races around the tube of each lit square near the light, and those squares flare brighter, like power surging through the sign. Nightclub: the current runs in the club\'s two colours, square by square, like a light chase around a dance floor.',
   ()=>({back:nsSvg('surge',NSQ(q=>q.lit?`<rect class="sgp" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}" rx="2.2" style="--a:${q.a.toFixed(2)};--b:${q.b.toFixed(2)}"/><rect class="sgt ${(q.r+q.c+8)%4<2?'ca':'cb'}" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}" rx="2.2" pathLength="100" style="--a:${q.a.toFixed(2)};--b:${q.b.toFixed(2)};animation-delay:${(((q.c+1)*.31+(q.r+1)*.17)%1.4).toFixed(2)}s"/>`:''))})],
 ['reflect','GLASS REFLECTION','The black glass between the lit squares becomes a mirror. Neon: a soft reflection of the glowing squares slides across the dark squares opposite your tilt, with a glassy streak. Nightclub: a mirror ball\'s spots of light swirl across the dark squares as you tilt.',
   ()=>({back:nsSvg('refl',`<defs><clipPath id="nsdk">${NSQ(q=>q.lit?'':`<rect x="${q.x-1.2}" y="${q.y-1.2}" width="25" height="25"/>`)}</clipPath></defs><g clip-path="url(#nsdk)"><g class="rfl">${NSQ(q=>q.lit?`<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.w}" rx="2.2"/>`:'')}</g><g class="mbl">${(()=>{ let h='', S=7; for(let i=0;i<90;i++){ S=(S*9301+49297)%233280; const x=S/233280*110-5; S=(S*9301+49297)%233280; const y=S/233280*110-5; S=(S*9301+49297)%233280; const z=.5+S/233280*1.1; h+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${z.toFixed(2)}" height="${z.toFixed(2)}" style="--d:${(i%7*.23).toFixed(2)}s"/>`; } return h; })()}</g></g><rect class="rst" x="-50" y="-10" width="18" height="120"/>`)})],
 ['checkpop','CHECKER POP','The big neon checkers come alive: each holo square pops forward and flares when the light reaches it, the squares flipping on and off in turn as you tilt across.',
   ()=>({back:`<svg class="nckov pop" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${(()=>{ let h=''; const S=25; for(let r=-1;r<=5;r++) for(let c=-1;c<=4;c++){ if(!(((r+c)%2+2)%2)) continue; const x=c*S, y=r*S, a=Math.max(0,Math.min(1,((c+.5)/4)*.8+.1)), b=Math.max(0,Math.min(1,((r+.5)/4)*.8+.1)); h+=`<rect class="cpq${(r+c)%4?'':' alt'}" x="${x+1.2}" y="${y+1.2}" width="22.6" height="22.6" rx="2.2" style="--a:${a.toFixed(2)};--b:${b.toFixed(2)}"/>`; } return h; })()}</svg>`})],
 ['flakes2','SNOWFLAKE GLINTS','Big six-armed snowflakes with branches, set around the edges. Each one blazes and turns when you tilt to it.',
   ()=>({card:scatter(9,i=>{ const P=[[9,9],[90,7],[95,34],[5,36],[8,68],[93,64],[30,5],[70,6],[50,74]][i]; return ag(P[0],P[1],[.15,.85,.9,.1,.2,.8,.35,.65,.5][i],[.15,.15,.45,.45,.8,.8,.1,.1,.9][i],3,`sf2" style="--s:${[22,18,14,16,20,15,12,13,11][i]}cqw`); })})],
 ['inkdust','DRIFTING INK','Drifting Dust made of ink: specks of black drifting slowly up the card, constant and quiet.',
   ()=>({front:`<i class="pdr a ink" style="--g:${pxField(557,30,['rgba(4,4,6,.95)','rgba(12,12,16,.9)'],64,96)}"></i><i class="pdr b ink" style="--g:${pxField(571,20,['rgba(0,0,0,.9)'],48,72)}"></i>`})],
 ['rainbowpanes','RAINBOW PANES','Shards of glass behind him in every colour of the rainbow, each lighting up when the light reaches it as you tilt.',
   ()=>({back:scatter(18,i=>ag(rnd(4,96),rnd(4,94),rnd(.05,.95),rnd(.05,.95),3,`pn rb" style="--w:${rnd(9,16).toFixed(1)}cqw;--r:${rnd(0,180)|0}deg;--c:hsl(${(i*20)%360} 100% 62%);--cp:${['polygon(0 0,100% 18%,80% 100%,10% 75%)','polygon(20% 0,100% 30%,70% 100%,0 60%)','polygon(0 30%,60% 0,100% 70%,30% 100%)','polygon(50% 0,100% 50%,50% 100%,0 50%)'][i%4]}`))})],
 /* slow particles (constant, gentle) for the card types that didn't have one */
 ['embers','NEON EMBERS','Slow glowing pixels rising up the card, constant and quiet. Neon: in his sign\'s own neon colour, with white sparks. Nightclub: in the club\'s two colours.',
   ()=>({front:`<i class="pem a" style="--g:${pxField(811,24,['#000','rgba(0,0,0,.85)'],64,96)}"></i><i class="pem b" style="--g:${pxField(823,16,['#000','rgba(0,0,0,.7)'],48,72)}"></i>`})],   /* Dec 31: coloured by CSS per card */
 ['goldrift','GOLD DUST','Slow specks of gold drifting up the card, constant and quiet.',
   ()=>({front:`<i class="pdr a" style="--g:${pxField(911,26,['rgba(255,214,110,.85)','rgba(255,240,180,.7)'],64,96)}"></i><i class="pdr b" style="--g:${pxField(923,18,['rgba(255,226,140,.6)'],48,72)}"></i>`})],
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
/* ── season sticker (was: emblem): the set mark in the corner of every 2026-27 card ── */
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
// 5×7 pixel font for the stickers (8-bit lettering)
const PF={'0':'01110100011001110101110011000101110','1':'00100011000010000100001000010001110','2':'01110100010000100110010001000011111','3':'11110000010000101110000010000111110',
 '4':'00010001100101010010111110001000010','5':'11111100001111000001000011000101110','6':'00110010001000011110100011000101110','7':'11111000010001000100010000100001000',
 '8':'01110100011000101110100011000101110','9':'01110100011000101111000010001001100','-':'00000000000000011111000000000000000',"'":'00100001000100000000000000000000000',
 'M':'10001110111010110101100011000110001','V':'10001100011000110001100010101000100','P':'11110100011000111110100001000010000','C':'01110100011000010000100001000101110',
 'U':'10001100011000110001100011000101110','O':'01110100011000110001100011000101110','T':'11111001000010000100001000010000100','W':'10001100011000110101101011101110001',
 'A':'01110100011000111111100011000110001','S':'01111100001000001110000010000111110','R':'11110100011000111110101001001010001','L':'10000100001000010000100001000011111'};
function pxText(str,cx,y,sc,fill,ex){ const w=str.length*6-1, x0=cx-w*sc/2; let fg='',bg='';
  [...str].forEach((ch,i)=>{ const g=PF[ch]; if(!g) return; for(let j=0;j<35;j++) if(g[j]==='1'){ const X=x0+(i*6+j%5)*sc, Y=y+Math.floor(j/5)*sc;
    bg+=`<rect x="${(X+sc*.7).toFixed(2)}" y="${(Y+sc*.7).toFixed(2)}" width="${sc}" height="${sc}"/>`; fg+=`<rect x="${X.toFixed(2)}" y="${Y.toFixed(2)}" width="${(sc+.04).toFixed(2)}" height="${(sc+.04).toFixed(2)}"/>`; } });
  return `<g fill="${ex}">${bg}</g><g fill="${fill}">${fg}</g>`; }
const BALLSEAMS=`<g fill="none" stroke="#2a1200" stroke-width="1.4" stroke-linecap="round"><path d="M20 1.5V38.5M1.5 20H38.5"/><path d="M7 5.5C13 12 13 28 7 34.5M33 5.5C27 12 27 28 33 34.5"/></g>`;
// one sticker as SVG. Slapped on: thin white die-cut edge hugging the card, tiny shadow, one or two creases where it didn't go on flat.
function stickerSVG({kind='season',t,label,rot=-4,crease=1,shape='sq',face='holo'}){ const id='st'+(++_sid), C=stickerPal(kind,t), P=pal(t||'BOS'), tc=hex(P.a), tc2=hex(P.b);
  const round=shape!=='sq', clip=round?`<circle cx="20" cy="20" r="19.2"/>`:`<rect x="0" y="0" width="40" height="40" rx="4"/>`, rim=round?`<circle cx="20" cy="20" r="21"/>`:`<rect x="-2" y="-2" width="44" height="44" rx="5.5"/>`;
  let art='';
  if(face==='ball'||face==='goldball'){ const g1=face==='goldball'?['#fff3b0','#d9a520','#7a5200']:['#ffb36b','#f07a26','#8a3a08'];
    art=`<radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${g1[0]}"/><stop offset=".55" stop-color="${g1[1]}"/><stop offset="1" stop-color="${g1[2]}"/></radialGradient>
     <rect width="40" height="40" fill="url(#${id}b)"/><g opacity=".22" fill="#000">${Array.from({length:60},(_,i)=>`<rect x="${(i*7.3)%38+1}" y="${(i*11.7)%38+1}" width=".7" height=".7"/>`).join('')}</g>${BALLSEAMS}
     <rect x="0" y="13.2" width="40" height="13.6" fill="${face==='goldball'?'#2a1a00':tc}"/><rect x="0" y="13.2" width="40" height="1" fill="#fff" opacity=".35"/><rect x="0" y="25.8" width="40" height="1" fill="#000" opacity=".3"/>
     ${pxText(label||'26-27',20,16.2,1.08,'#ffffff',face==='goldball'?'#000':hex(P.dark))}`; }
  else if(face==='banner'){ art=`<radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffb36b"/><stop offset=".55" stop-color="#f07a26"/><stop offset="1" stop-color="#8a3a08"/></radialGradient><rect width="40" height="40" fill="url(#${id}b)"/>${BALLSEAMS}`; }
  else { art=`<rect width="40" height="40" fill="url(#${id}g)"/><rect width="40" height="40" fill="url(#${id}r)" style="mix-blend-mode:overlay" opacity=".55"/>
     <g stroke="#fff" stroke-opacity=".12" stroke-width=".5" fill="none">${[6,13,20,27,34].map(v=>`<path d="M${v} 0V40M0 ${v}H40"/>`).join('')}</g>
     ${round?`<circle cx="20" cy="20" r="16.6" fill="none" stroke="${C.ln}" stroke-width=".7" stroke-opacity=".9"/>`:`<path d="M4.5 3H35.5L37 4.5V35.5L35.5 37H4.5L3 35.5V4.5Z" fill="none" stroke="${C.ln}" stroke-width=".7" stroke-opacity=".9"/>`}
     ${kind==='asg'?`<path d="M20 6l2.8 5.8 6.3.8-4.6 4.3 1.2 6.3-5.7-3.1-5.7 3.1 1.2-6.3-4.6-4.3 6.3-.8z" fill="${C.ex}" transform="translate(.9 .9)"/><path d="M20 6l2.8 5.8 6.3.8-4.6 4.3 1.2 6.3-5.7-3.1-5.7 3.1 1.2-6.3-4.6-4.3 6.3-.8z" fill="#fff"/>${pxText('ASG',20,27,1.05,'#fff',C.ex)}`
      : label?pxText(label,20,16.5,label.length>3?1.2:1.6,'#fff',C.ex) : round?pxText('26',20,9,1.75,'#fff',C.ex)+pxText('27',20,22.5,1.75,'#fff',C.ex):pxText('26',20,7.5,2.05,'#fff',C.ex)+pxText('27',20,23,2.05,'#fff',C.ex)}`; }
  const banner=face==='banner'?`<path d="M-6 22H46L43 27.5L46 33H-6L-3 27.5Z" fill="${hex(P.dark)}"/><path d="M-4 20.5H44V31.5H-4Z" fill="${tc}"/><path d="M-4 20.5H44V21.5H-4Z" fill="#fff" opacity=".35"/>${pxText('2026-27',20,22.8,.98,'#fff',hex(P.dark))}`:'';
  const cr=crease?`<path d="M${-3} ${26+crease*2} L44 ${15+crease*3}" stroke="#000" stroke-opacity=".2" stroke-width=".8"/><path d="M-3 ${26.9+crease*2} L44 ${15.9+crease*3}" stroke="#fff" stroke-opacity=".5" stroke-width=".55"/>`
     +(crease>1?`<path d="M${9} -3 L${14} 44" stroke="#000" stroke-opacity=".14" stroke-width=".6"/><path d="M9.8 -3 L14.8 44" stroke="#fff" stroke-opacity=".38" stroke-width=".45"/>`:''):'';
  return `<svg viewBox="-3 -3 46 46" class="stk" style="--rot:${rot}deg"><defs>
   <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.g[0]}"/><stop offset=".38" stop-color="${C.g[1]}"/><stop offset=".7" stop-color="${C.g[2]}"/><stop offset="1" stop-color="${C.g[3]}"/></linearGradient>
   <linearGradient id="${id}r" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3dffd0"/><stop offset=".35" stop-color="#3d8bff"/><stop offset=".65" stop-color="#b44dff"/><stop offset="1" stop-color="#3dffd0"/></linearGradient>
   <linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
   <clipPath id="${id}c">${clip}</clipPath><clipPath id="${id}o">${rim}</clipPath></defs>
   <g fill="#f4f4f8">${rim}</g>
   <g clip-path="url(#${id}c)" shape-rendering="${face==='holo'?'auto':'auto'}">${art}<g transform="rotate(25 20 20)"><rect class="hsweep" x="-40" y="-10" width="30" height="60" fill="url(#${id}h)"/></g></g>
   ${banner}<g clip-path="url(#${id}o)">${cr}</g>
  </svg>`; }
const AWARDS=[['asg','ALL-STAR',{kind:'asg',rot:5,shape:'sq'}],['mvp','MVP',{kind:'mvp',label:'MVP',rot:-6,shape:'rd'}],['cup','NBA CUP',{kind:'cup',label:'CUP',rot:3,shape:'rd'}],['potw','PLAYER OF THE WEEK',{kind:'potw',label:'POTW',rot:-3,shape:'sq'}]];
/* STICKERS (Dec 7: emblems renamed). Dave's 26/27 stickers come first; each card type has its own default (six.js). */
const ISTK=(f,rot)=>t=>`<img class="istk" src="stickers/${f}.webp" style="--rot:${rot}deg" alt="">`;
const EMB=[
 ['s-paper','TORN PAPER','A rough torn-paper sticker with 26 over 27 in black.',ISTK('paper',-5)],
 ['s-lent','LENTICULAR','A round sticker with a rainbow lenticular shimmer and white 26/27.',ISTK('lenticular',4)],
 ['s-neon','NEON GREEN','A black sticker with 26/27 drawn in green neon tube, peeling at one edge.',ISTK('neon-green',-4)],
 ['s-neonnum','NEON NUMBERS','Just the numbers, bent from neon tube in green, blue and purple.',ISTK('neon-numbers',3)],
 ['s-cream','WORN BLACK','A worn black sticker with chunky cream numbers.',ISTK('black-cream',-3)],
 ['s-holo','HOLO FOIL','Rainbow holographic foil with white 26/27, peeling at one edge.',ISTK('holo-foil',5)],
 ['s-frost','FROSTED HOLO','A frosted, see-through holo sticker with black 26/27 and a rough edge.',ISTK('frost',-4)],
 ['s-bubble','BUBBLE','A glossy purple-pink bubble with white 26/27.',ISTK('bubble',3)],
 ['s-outline','BLACK OUTLINE','Black stone-like sticker with thin outlined 26/27.',ISTK('black-outline',-5)],
 ['s-galaxy','GALAXY','A round starfield sticker with icy 26/27.',ISTK('galaxy',4)],
 ['s-cd','CD SILVER','A silver CD-style holographic disc with black 26/27.',ISTK('cd',-3)],
 ['ball','BASKETBALL','A round basketball sticker with a team-colour band across the middle and 26-27 in 8-bit numbers.',t=>stickerSVG({t,shape:'rd',face:'ball',rot:-6,crease:1})],
 ['round','ROUND HOLO','Your 24/25 reference turned into a circle: a holo sticker in the team\'s colours with 26 over 27 in 8-bit numbers.',t=>stickerSVG({t,shape:'rd',rot:5,crease:2})],
 ['team','SQUARE HOLO','The square version of the holo sticker, now with 8-bit numbers.',t=>stickerSVG({t,rot:-4,crease:1})],
 ['banner','BALL + BANNER','A basketball with a team-colour ribbon wrapped across it reading 2026-27.',t=>stickerSVG({t,shape:'rd',face:'banner',rot:-3,crease:1})],
 ['gold','GOLD BALL','The basketball in gold foil with a black band, whatever the team. Could be for a special set.',t=>stickerSVG({kind:'gold',t,shape:'rd',face:'goldball',rot:4,crease:2})],
 ['px','16-BIT BALL','The basketball sticker drawn at low resolution, so it sits in the SNES world with the rest of the card.',t=>`<img class="pxs" data-px="${t}" src="${pxSticker(t)}" alt="">`],
];
const _px={};
function pxSticker(t){ if(_px[t]) return _px[t]; const svg=stickerSVG({t,shape:'rd',face:'ball',crease:0,rot:0}), img=new Image(); _px[t]='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" '));
  img.onload=()=>{ const c=document.createElement('canvas'); c.width=c.height=26; const g=c.getContext('2d'); g.drawImage(img,0,0,26,26); _px[t]=c.toDataURL(); document.querySelectorAll(`img.pxs[data-px="${t}"]`).forEach(i=>i.src=_px[t]); };
  img.src=_px[t]; return _px[t]; }
const STK_MAX={big:3,small:1};
function stickers(emb,t,awards=[],max=3){ const e=EMB.find(x=>x[0]===emb); const list=[...awards.map(a=>{ const A=AWARDS.find(x=>x[0]===a); return A?stickerSVG({...A[2],t,label:A[2].label}):''; })];
  if(e) list.push(e[3](t));
  return `<div class="emc">${list.slice(-max).map(x=>`<span class="sk">${x}</span>`).join('')}</div>`; }
const SLV=[['raw','RAW','No protection.'],['penny','PENNY SLEEVE','A thin soft sleeve, open at the top. Light glare as you tilt.'],['top','PENNY + TOPLOADER','Sleeved, then slid into a rigid toploader with a lip and thumb notch.'],
 ['slab','GRADED SLAB','Sealed in a thick graded case with a label on top: set, player, card number, a grade out of 10 and a barcode. The acrylic edge has a fine sparkle, like a real slab.'],
 ['onetouch','ONE-TOUCH','A clear magnetic case with a white tab on top carrying the NBA Arcade script. Thick bevelled edges catch the light.']];
const GRADES=[['GEM MT',10],['MINT',9],['NM-MT',8.5],['GEM MT',10],['MINT',9.5]];
function hashN(s){ let h=0; for(const c of s) h=(h*31+c.charCodeAt(0))|0; return Math.abs(h); }
function caseHtml(kind,f,l,t,tn){ const n=hashN(f+l), [gw,gn]=GRADES[n%GRADES.length], cert=String(1520000000+n%9999999), no=String(n%300+1).padStart(3,'0');
  const bars=[...Array(34)].map((_,i)=>`<i style="width:${1+((n>>i)&1)+((n>>(i+3))&1)}px"></i>`).join('');
  if(kind==='slab') return `<div class="cs slab"><div class="lbl"><div class="l1"><span>2026-27 NBA ARCADE · WINTER RUN</span><b>#${no}</b></div><div class="l2"><span>${(f+' '+l).toUpperCase()}</span><b>${gw}</b></div><div class="l3"><span>${(tn||t).toUpperCase()} · BASE</span><b class="g">${gn}</b></div><div class="l4"><span class="bc">${bars}</span><em>PXL</em><span>${cert}</span></div></div><div class="win"></div></div>`;
  return `<div class="cs ot"><div class="tab"><span>NBA</span><b>Arcade</b></div><div class="win"></div></div>`; }

function card({size='big',border='silver',fx='',p=0,pfoil='',emb='',sleeve='',cls='',bg='',awards=[],mk='',ovl=''}){
  let h=baseCard({size,border,fx,p});
  const [f,l,t]=PLAYERS[p], n=f+' '+l;
  const t2=((window.BACKS2||{}).TC2||{})[t]; if(t2) h=h.replace('style="--tc:','style="--tc2:'+t2+';--tc:');
  if(bg==='vortex'){ const V=VORTEX(); h=h.replace('<div class="art">',`<div class="art">${V.map((u,i)=>`<i class="vx vx${i}" style="background-image:url(${u})"></i>`).join('')}`); cls+=' bg-vortex'; }
  else if(bg&&bg!=='dots'){ h=h.replace('<div class="art">',`<div class="art"><div class="bgx" style="background-image:url(${bgURL(bg,t)})"></div>`); cls+=' bg-'+bg+' bgon'; if(bg==='checker') h=h.replace('style="--tc','style="--ckm:url('+ckMask()+');--tc'); }
  const SM=window.WAND&&WAND.masks[mk||(t+'/'+n)];
  if(pfoil && (SM||FOILS[t+'/'+n])){ const m1=SM?SM.trim:fmask(t,n,'trim'), m2=SM?SM.white:fmask(t,n,'white');
    const layers=(pfoil==='holo-trim'?[['holo',m1]]:pfoil==='gold-trim'?[['gold',m1]]:pfoil==='pearl'?[['pearl',m2]]:[['gold',m1],['pearl',m2]]);
    h=h.replace('<div class="crt"></div>','<div class="crt"></div>'+layers.map(([k,m])=>`<i class="pf ${k}" style="--pm:url('${m}')"></i>`).join('')); }
  if(emb||awards.length){ if(size==='big') h=h.replace('<div class="plate">','<div class="plate">'+stickers(emb,t,awards,STK_MAX.big)); else h=h.replace(/(<div class="tb"[^>]*>)/,'$1'+stickers(emb,t,awards,STK_MAX.small)); }
  if(sleeve==='penny'||sleeve==='top') h=h.replace(/<\/div>$/,`<div class="slv soft"></div>${sleeve==='top'?'<div class="slv hard"></div>':''}</div>`);
  if(sleeve==='slab'||sleeve==='onetouch') h=h.replace(/<\/div>$/,caseHtml(sleeve,f,l,t,PLAYERS[p][3])+'</div>');
  const O=OVL.find(o=>o[0]===ovl); if(O){ const L=O[3]();
    if(L.back) h=h.replace(/(<div class="art">(?:<div class="bgx"[^>]*><\/div>)?)/,'$1<div class="ob">'+L.back+'</div>');
    if(L.front) h=h.replace('<div class="ov">','<div class="ovl">'+L.front+'</div><div class="ov">');
    if(L.card) h=h.replace('<div class="glare"></div>','<div class="ovc">'+L.card+'</div><div class="glare"></div>');
    if(L.out) h=h.replace(/<\/div>$/,'<div class="ovo">'+L.out+'</div></div>');   // outside the card's clip: things can spill past its edges
    cls+=' o-'+ovl; }
  if(cls) h=h.replace('class="k ','class="k '+cls+' ');
  return h; }
const hasFoil=p=>{ const [f,l,t]=PLAYERS[p], k=t+'/'+f+' '+l; return !!(FOILS[k]||(window.WAND&&WAND.masks[k])); };
window.SC={OVL,SPR,BGS,AWARDS,stickerSVG,pxSticker,card,FIN,BOR,PFOIL,EMB,SLV,PLAYERS,TN,pimg,pcut,hasFoil,FOILS,pxball};
})();
