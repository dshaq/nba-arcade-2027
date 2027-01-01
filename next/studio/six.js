/* THE SIX (Dec 4) · the six card designs every player gets, in order of rarity, plus a rare "shiny" parallel of each.
   Each design themes the whole card (frame, name plate, background, overlay) around one idea; the portrait never changes.
   Every design is built from the player's team colours: A = main colour, B = accent colour (or a light main if the accent is too dark). */
(function(){
const {card,PLAYERS,TN}=SC;
const TC2=(window.BACKS2||{}).TC2||{};
const hx=h=>{ h=(h||'#1d428a').replace('#',''); if(h.length===3) h=[...h].map(c=>c+c).join(''); /* Dec 26: '#222' (Brooklyn) used to come out as NaN, so its colours fell back to white */ return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); };
const css=c=>`rgb(${c.map(v=>Math.round(Math.max(0,Math.min(255,v)))).join(',')})`;
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k), lum=c=>(c[0]*299+c[1]*587+c[2]*114)/1000;
const W=[255,255,255], K=[0,0,0];
function hsl([r,g,b]){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2; let h=0,s=0;
  if(mx!==mn){ const d=mx-mn; s=l>.5?d/(2-mx-mn):d/(mx+mn); h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; h/=6; } return [h,s,l]; }
function rgb(h,s,l){ if(!s) return [l*255,l*255,l*255]; const q=l<.5?l*(1+s):l+s-l*s, p=2*l-q, f=t=>{ t=(t+1)%1; return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p; }; return [f(h+1/3)*255,f(h)*255,f(h-1/3)*255]; }
/* push a colour to a given lightness, saturating it unless it's a grey (silver teams stay silver) */
const glow=(c,l,s=.9)=>{ const [h,ss]=hsl(c); return rgb(h,ss<.12?ss:Math.max(ss,s),l); };
/* Dec 7: shinies use a second team colour (secondary, City Edition or throwback) instead of a fixed palette.
   Registered as pseudo-team "BOS*" so every builder that reads the team palette just works. */
const TALT={ATL:'#C4D600',BOS:'#BA9653',BKN:'#CD1041',CHA:'#00788C',CHI:'#41B6E6',CLE:'#FDBB30',DAL:'#00843D',DEN:'#8B2131',DET:'#00818A',GSW:'#FFC72C',
  HOU:'#FDB927',IND:'#FDBB30',LAC:'#C8102E',LAL:'#FDB927',MEM:'#00B2A9',MIA:'#EE4B8E',MIL:'#6F2C91',MIN:'#78BE20',NOP:'#85714D',NYK:'#F58426',OKC:'#EF3B24',
  ORL:'#C4CED4',PHI:'#ED174C',PHX:'#E56020',POR:'#BAC3C9',SAC:'#63727A',SAS:'#00B2A9',TOR:'#753BBD',UTA:'#3E2680',WAS:'#E31837'};
for(const [t,c] of Object.entries(TALT)) if(TN[t]){ TN[t+'*']=[TN[t][0],c]; TC2[t+'*']=TN[t][1]; }
const shiny=f=>(f._alt=1,f);
/* Dec 26 (Dave): NEON's lit squares in one team colour, picked so the league isn't mostly blue. Navy-led teams light up
   in their other colour (Nuggets/Warriors/Pacers gold, Knicks/Thunder orange, Pelicans gold, Wizards red...). */
const NEON_COL={ATL:'#e03a3e',BKN:'#e6e6e6',BOS:'#17b04a',CHA:'#00a3b4',CHI:'#ce1141',CLE:'#a8124a',DAL:'#1e7fd6',DEN:'#fec524',DET:'#1d42ba',
  GSW:'#ffc72c',HOU:'#ce1141',IND:'#fdbb30',LAC:'#1d6fd8',LAL:'#7a3fc4',MEM:'#5fb4e8',MIA:'#e8336a',MIL:'#2f8f3a',MIN:'#78be20',NOP:'#c8a45a',
  NYK:'#f58426',OKC:'#ef3b24',ORL:'#0a8fe0',PHI:'#ed174c',PHX:'#e56020',POR:'#e03a3e',SAC:'#8a4fd8',SAS:'#a7b0b8',TOR:'#c8102e',UTA:'#9b6bd6',WAS:'#e31837'};
function teamPal(t,over){ if(over) return over; const A=hx((TN[t]||[0,'#1d428a'])[1]); let B=hx(TC2[t]||'#ffffff');
  if(lum(B)<40||Math.abs(lum(B)-lum(A))<35) B=mix(A,W,.55); return {A,B}; }

/* ── tiny pixel-art toolkit ── */
const BY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const dith=(R,v,x,y)=>{ const f=Math.max(0,Math.min(.9999,v))*(R.length-1), i=Math.floor(f); return R[Math.min(R.length-1,i+((f-i)>BY[(y&3)*4+(x&3)]?1:0))]; };
const hash=(x,y,s)=>{ let h=(x*374761393+y*668265263+s*982451653)|0; h=(h^(h>>>13))*1274126177|0; return ((h^(h>>>16))>>>0)/4294967295; };
const vn=(x,y,s)=>{ const xi=Math.floor(x), yi=Math.floor(y), fx=x-xi, fy=y-yi, u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy), a=hash(xi,yi,s), b=hash(xi+1,yi,s), c=hash(xi,yi+1,s), d=hash(xi+1,yi+1,s); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; };
const fbm=(x,y,s,o=4)=>{ let t=0,a=.5,f=1; for(let i=0;i<o;i++){ t+=a*vn(x*f,y*f,s+i); a*=.5; f*=2; } return t; };
let SEED=1; const rnd=()=>(SEED=(SEED*16807)%2147483647)/2147483647;
/* paint w×h pixels; fn returns [r,g,b] or [r,g,b,a] or null (transparent) */
function px(w,h,fn){ const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'), d=g.createImageData(w,h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const v=fn(x,y), o=(y*w+x)*4; if(!v) continue; d.data[o]=v[0]; d.data[o+1]=v[1]; d.data[o+2]=v[2]; d.data[o+3]=v[3]??255; }
  g.putImageData(d,0,0); return c; }
const url=c=>c.toDataURL('image/png');
const CACHE={}; const memo=(k,f)=>CACHE[k]||(CACHE[k]=f());

/* ══ NEON · a rainy night city, Blade Runner style: skyline in silhouette, lit windows and tall neon signs in the team colours ══ */
function neonArt(t,P){ return memo('neon'+t+JSON.stringify(P),()=>{ const {A,B}=P, a=glow(A,.62), b=glow(B,.66), W0=64,H0=68; SEED=7;
  const sky=[[2,2,6],mix([4,3,12],A,.12),mix([6,5,16],A,.25),mix([10,8,22],A,.45),glow(A,.32,.7)];
  const far=[]; for(let x=0;x<W0;){ const w=3+Math.floor(rnd()*5), h=18+Math.floor(rnd()*22); far.push([x,w,h]); x+=w; }
  const near=[]; for(let x=-2;x<W0;){ const w=5+Math.floor(rnd()*9), h=8+Math.floor(rnd()*20); near.push([x,w,h]); x+=w+(rnd()<.3?1:0); }
  const signs=[[6,30,'A'],[17,26,'B'],[45,24,'A'],[56,32,'B']].map(([x,y,k])=>[x+Math.floor(rnd()*3),y,k,6+Math.floor(rnd()*7)]);
  const back=px(W0,H0,(x,y)=>{ const hz=y/H0; let c=dith(sky,Math.pow(hz,1.6)*1.05,x,y);
    for(const [bx,w,h] of far) if(x>=bx&&x<bx+w&&y>H0*.66-h){ c=mix([8,8,16],A,.18); if((x-bx)%2===1&&(y%3===0)&&hash(x,y,3)<.18) c=mix(b,K,.35); }
    return c; });
  const front=px(W0,H0,(x,y)=>{ let c=null;
    for(const [bx,w,h] of near) if(x>=bx&&x<bx+w&&y>H0*.74-h){ c=[3,3,7]; if(x>bx&&x<bx+w-1&&(x-bx)%2===1&&y%3===1&&hash(x,y,9)<.22) c=hash(x,y,4)<.5?a:mix(b,K,.15); }
    for(const [sx,sy,k,len] of signs){ const col=k==='A'?a:b; if(x===sx&&y>=sy&&y<sy+len&&y%2===0) c=col; if((x===sx-1||x===sx+1)&&y>=sy&&y<sy+len) c=c||mix(col,K,.55); }
    if(y>=H0*.74){ const r=(y-H0*.74)/(H0*.26); if(!c) c=mix([4,4,9],A,.15);
      if(hash(x,Math.floor(y/2),5)<.07) c=mix(hash(x,1,6)<.5?a:b,K,.25+r*.4); }   // wet street reflections
    return c; });
  const rain=px(32,48,(x,y)=>{ const s=hash(x,Math.floor((y+x*2)/6),11); return s<.035&&(y+x*2)%6<3?[170,200,235,150]:null; });
  return {back:url(back),front:url(front),rain:url(rain)}; }); }

/* ══ FIRE · 16-bit flames in the team colours, rising from below and licking out past the card's sides; smoke curls at the top ══ */
function fireRamp(P){ const {A}=P; return [[6,3,3],mix(glow(A,.12,.8),K,.2),glow(A,.22),glow(A,.36),glow(A,.5),glow(A,.66),glow(mix(A,W,.3),.82),[255,252,236]]; }
function flames(R,w,h,seed,hot,cut){ return px(w,h,(x,y)=>{ const n=fbm(x*.11,y*.07-seed,seed,4), up=1-y/h;
    let v=(1-up)*hot-.42+(n-.5)*1.25; v*=1-Math.pow(Math.abs(x/w-.5)*2,6)*.25; if(v<cut) return null; return dith(R,v,x,y); }); }
function sideFlames(R,w,h,seed){ const x0=w*.075,x1=w*.925,y0=h*.035,y1=h*.965;
  return px(w,h,(x,y)=>{ const dx=x<x0?x0-x:x>x1?x-x1:0, dy=y<y0?y0-y:y>y1?y-y1:0, d=Math.max(dx/(w*.075),dy/(h*.035)); if(d<=0) return null;   // only outside the card
    const up=y/h, n=fbm(x*.16,y*.05-seed,seed,4), tongue=fbm(x*.35,y*.02,seed+5,2);
    let v=(n-.38)*1.9+up*.45-.2-d*(1.0-up*.3)+(tongue-.5)*.8; if(dy>0&&y<y0) v-=.6; if(v<.12) return null; return dith(R,v,x,y); }); }
function fireArt(t,P){ return memo('fire'+t+JSON.stringify(P),()=>{ const R=fireRamp(P), {A}=P;
  const back=px(64,68,(x,y)=>dith([[4,2,2],[9,5,5],mix([14,8,8],A,.12),mix([22,12,10],A,.22)],Math.pow(y/68,1.4)*.95+(fbm(x*.08,y*.08,3)-.5)*.3,x,y));
  const f1=flames(R,64,68,1,1.55,.08), f2=flames(R,64,68,7,1.45,.12);
  const smoke=px(64,68,(x,y)=>{ const n=fbm(x*.09,y*.12,21,4), top=1-y/(68*.5); if(top<=0) return null; const v=(n-.4)*2*top; if(v<.18) return null; return dith([[34,32,36,170],[60,57,62,200],[88,84,90,215]],v,x,y); });
  const side=sideFlames(R,120,160,13);
  const embers=px(48,64,(x,y)=>hash(x,y,31)<.012?glow(A,.8):hash(x,y,37)<.006?[255,240,200]:null);
  return {back:url(back),f1:url(f1),f2:url(f2),smoke:url(smoke),side:url(side),embers:url(embers)}; }); }


/* ══ FIRE v2 (Dec 4, from Dave's references): chunky 16-bit flames made with the classic "Doom fire" spread, run on one grid that
   covers the card plus a margin. Inside the picture window the flames sit behind him; over the frame and outside the card they sit
   in front, so the fire climbs the frame and breaks out of the card. Licks burst off the sides and a top corner. Embers show as you tilt. ══ */
function fireRamp2(A,blue){ return blue?[[20,40,120],[30,70,200],[50,120,255],[90,170,255],[150,210,255],[210,240,255],[255,255,255]]
  :[glow(A,.2,.85),glow(A,.3),glow(A,.42),glow(A,.54),glow(mix(A,W,.25),.68),glow(mix(A,W,.5),.84),[255,255,242]]; }
function fire2(t,P,blue){ return memo('fire2'+(blue?'b':'')+t+JSON.stringify(P),()=>{ const {A}=P, R=fireRamp2(A,blue);
  const GW=92, GH=128, X0=7, CW=78, Y0=8, CH=109, cx=f=>Math.round(X0+f*CW), cy=f=>Math.round(Y0+f*CH);
  /* flames as stacked pixel-art tongues: each tongue is a tapered, wavy column whose bands go dark at the edge and white-hot at the core */
  const FB=new Uint8Array(GW*GH), FF=new Uint8Array(GW*GH); let F=FB; SEED=blue?29:17; const MAX=7;
  const tongue=(bx,by,w,h,lean,ph)=>{ for(let y=Math.floor(by-h);y<=by;y++) for(let x=Math.floor(bx-w-Math.abs(lean)*h);x<=Math.ceil(bx+w+Math.abs(lean)*h);x++){
      if(x<0||y<0||x>=GW||y>=GH) continue; const v=(by-y)/h; if(v<0||v>1) continue;
      const xc=bx+lean*v*h+Math.sin(v*3.6+ph)*w*.55*v, half=w*Math.pow(1-v,.55)*(.8+.2*Math.sin(v*6+ph*2)); if(half<.4) continue;
      const d=Math.abs(x-xc)/half; if(d>1) continue; const heat=(1-d*d)*(1.2-v*.95), lv=1+Math.min(MAX-1,Math.floor(heat*MAX*.95)); const i=y*GW+x; if(lv>F[i]) F[i]=lv; } };
  const row=(x0,x1,by,hmin,hmax,wmin,wmax,lean)=>{ for(let x=x0;x<x1;){ const w=wmin+rnd()*(wmax-wmin), h=hmin+rnd()*rnd()*(hmax-hmin); tongue(x+w,by,w,h,(rnd()-.5)*.25+lean(x),rnd()*6); x+=w*(.9+rnd()*.6); } };
  // the fire lives in the background: big tongues rising from the floor of the picture, tallest at the sides so they frame him
  row(cx(.03),cx(.97),cy(.73),26,62,5,9,x=>(x-cx(.5))/CW*.35);
  row(cx(.03),cx(.97),cy(.73),12,30,4,7,x=>(x-cx(.5))/CW*.2);
  // a few small flames wrapping around the frame (their own layer, in front)
  F=FF;
  tongue(cx(1.0),cy(.36),3.6,15,.35,2); tongue(cx(-.005),cy(.6),3.2,13,-.35,1); tongue(cx(.93),cy(.035),3,12,.3,4);
  // sparks above the tips
  for(let k=0;k<40;k++){ const x=Math.floor(rnd()*GW), y=Math.floor(rnd()*GH); F=FB; const below=F[Math.min(GH-1,y+3)*GW+x]; if(below>1&&!F[y*GW+x]&&rnd()<.5) F[y*GW+x]=3+Math.floor(rnd()*3); }
  const col=v=>R[Math.min(R.length-1,v-1)];
  const inWin=(x,y)=>x>=cx(.055)&&x<cx(.945)&&y>=cy(.055)&&y<cy(.73), inPlate=(x,y)=>x>=cx(.055)&&x<cx(.945)&&y>=cy(.75)&&y<cy(.95);
  const front=px(GW,GH,(x,y)=>{ if(inWin(x,y)||inPlate(x,y)) return null; const v=FF[y*GW+x]; return v?col(v):null; });
  const wx0=cx(.055), wy0=cy(.055), ww=cx(.945)-wx0, wh=cy(.73)-wy0;
  const bgR=blue?[[3,4,12],[6,9,24],[10,16,40],[16,26,62]]:[mix(A,K,.93),mix(mix(A,[90,20,10],.3),K,.85),mix(mix(A,[90,20,10],.3),K,.74),mix(A,K,.6)];
  const art=px(ww,wh,(x,y)=>{ const v=Math.max(FB[(y+wy0)*GW+x+wx0],FF[(y+wy0)*GW+x+wx0]); if(v) return col(v); const n=fbm(x*.09,y*.09,blue?7:3,3); return dith(bgR,Math.pow(y/wh,1.3)*.9+(n-.5)*.55,x,y); });
  const emb=(seed)=>px(GW,GH,(x,y)=>{ if(inPlate(x,y)) return null; const edge=Math.min(Math.abs(x-cx(0)),Math.abs(x-cx(1)))<10||y>cy(.45), h=hash(x,y,seed); const p=edge?.0045:.0004; return h<p*.35?R[6]:h<p*.7?R[5]:h<p?R[4]:null; });
  return {art:url(art),front:url(front),eL:url(emb(41)),eR:url(emb(59))}; }); }

/* ══ FIRE v4 (Dec 4): Dave's own fire frame (made in Grok), cleaned up and recoloured for every team. The artwork is the frame and the
   fire; the picture window and the name plate are cut out of it, so the fire burns behind him and around the plate. ══ */
const FIREIMG=new Image(); FIREIMG.src='assets/fire-frame.png?v=1';
const READY=new Promise(r=>{ FIREIMG.onload=r; FIREIMG.onerror=r; });
function fireSkin(t,P,blue){ if(!FIREIMG.naturalWidth) return ''; return memo('skin'+(blue?'b':'')+t+JSON.stringify(P),()=>{ const {A}=P, w=FIREIMG.naturalWidth, h=FIREIMG.naturalHeight;
  const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.drawImage(FIREIMG,0,0); const d=g.getImageData(0,0,w,h), D=d.data;
  const R=blue?[[4,8,30],[10,20,70],[20,50,150],[40,95,220],[70,140,255],[120,185,255],[185,225,255],[245,250,255]]
    :[glow(A,.06,.8),glow(A,.13),glow(A,.22),glow(A,.33),glow(A,.45),glow(mix(A,W,.2),.6),glow(mix(A,W,.45),.77),[250,255,238]];
  for(let i=0;i<D.length;i+=4){ if(!D[i+3]) continue; const L=(D[i]*.3+D[i+1]*.59+D[i+2]*.11)/255, c2=R[Math.min(7,Math.floor(Math.min(.999,L*1.08)*8))]; D[i]=c2[0]; D[i+1]=c2[1]; D[i+2]=c2[2]; }
  g.putImageData(d,0,0); return c.toDataURL('image/png'); }); }
function fireBack(t,P,blue){ return memo('fback'+(blue?'b':'')+t+JSON.stringify(P),()=>{ const {A}=P;
  const R=blue?[[2,3,10],[4,7,20],[8,14,36],[14,26,60]]:[mix(A,K,.95),mix(A,K,.88),mix(A,K,.78),mix(A,K,.62)];
  const art=px(64,68,(x,y)=>dith(R,Math.pow(y/68,1.6)*.95+(fbm(x*.09,y*.09,blue?7:3,3)-.5)*.5,x,y));
  const emb=(seed)=>px(72,100,(x,y)=>{ const edge=(x<9||x>62)&&y<92, h=hash(x,y,seed), p=edge?.012:(y<70&&y>40?.0012:0); return h<p*.4?[255,255,240]:h<p?(blue?[150,200,255]:glow(A,.7)):null; });
  return {art:url(art),eL:url(emb(41)),eR:url(emb(59))}; }); }

/* ══ FIRE v5 (Dec 4): live, animated pixel fire laid out like Dave's frame. One small fire simulation per card (the classic "Doom fire"
   spread) covers the card plus room above it: the whole frame burns, flames lick up off the top, and a big bonfire rises from the
   bottom of the picture behind him. Two canvases share it: the picture window (behind him) and everything else (in front of the frame).
   The name plate is kept clear. Runs at ~15 frames a second, only while the card is on screen. ══ */
const FG={W:140,H:208,cx0:6,cw:128,cy0:28,ch:180}; FG.wx0=FG.cx0+7; FG.wx1=FG.cx0+FG.cw-7; FG.wy0=FG.cy0+10; FG.wy1=FG.cy0+131; FG.py0=FG.cy0+135; FG.py1=FG.cy0+171;
let FIRE_N=0; const SIMS={};
function fireLive(t,blue){ const id='fz'+(++FIRE_N);
  return {art:`<canvas class="thl fcv fb" data-fire="${id}" data-t="${t}"${blue?' data-blue="1"':''} width="${FT.wx1-FT.wx0}" height="${FT.wy1-FT.wy0}"></canvas>`,
          front:`<canvas class="thl fcv ff" data-fire="${id}" width="${FT.W}" height="${FT.H}"></canvas>`}; }
function firePal(t,blue){ const P=teamPal(t), A=P.A;
  const stops=blue?[[0,[2,4,16]],[.12,[10,20,70]],[.3,[20,50,150]],[.5,[40,100,225]],[.68,[80,150,255]],[.82,[150,205,255]],[.93,[215,238,255]],[1,[255,255,255]]]
    :[[0,mix(A,K,.92)],[.12,glow(A,.1,.8)],[.3,glow(A,.22)],[.5,glow(A,.36)],[.68,glow(A,.5)],[.82,glow(mix(A,W,.25),.66)],[.93,glow(mix(A,W,.5),.82)],[1,[255,255,240]]];
  const N=37, out=[]; for(let i=0;i<N;i++){ const v=i/(N-1); let k=0; while(k<stops.length-2&&v>stops[k+1][0]) k++; const [a0,c0]=stops[k],[a1,c1]=stops[k+1], f=(v-a0)/(a1-a0); out.push(mix(c0,c1,f).map(Math.round)); }
  return {pal:out,A}; }
function fireInit(id,cb,cf){ const t=cb.dataset.t, blue=!!cb.dataset.blue, {pal,A}=firePal(t,blue), {W:GW,H:GH}=FG;
  const bw=cb.width, bh=cb.height, bg=new Uint8ClampedArray(bw*bh*4), R=blue?[[2,3,10],[4,7,20],[8,14,36],[14,26,60]]:[mix(A,K,.95),mix(A,K,.88),mix(A,K,.78),mix(A,K,.62)];
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const c=dith(R,Math.pow(y/bh,1.6)*.95+(fbm(x*.1,y*.1,blue?7:3,3)-.5)*.5,x,y), o=(y*bw+x)*4; bg[o]=c[0]; bg[o+1]=c[1]; bg[o+2]=c[2]; bg[o+3]=255; }
  const S={F:new Uint8Array(GW*GH),pal,bg,cb,cf,frame:blue?[8,12,28]:mix(A,K,.86).map(Math.round),ib:cb.getContext('2d').createImageData(bw,bh),iF:cf.getContext('2d').createImageData(GW,GH),seed:1+(id.length*7919+FIRE_N*104729)%2147483646};
  for(let i=0;i<60;i++) fireStep(S); return S; }
/* v6: instead of a particle sim (reads as static at this size), the fire is drawn as pixel-art flame tongues, like Dave's drawing,
   and each frame they sway, stretch and flicker. The frame itself burns: a mottled band of flame colours that crawls upward. */
const FT={W:92,H:136,cx0:6,cw:80,cy0:16,ch:112}; FT.wx0=FT.cx0+5; FT.wx1=FT.cx0+FT.cw-5; FT.wy0=FT.cy0+6; FT.wy1=FT.cy0+82; FT.py0=FT.cy0+84; FT.py1=FT.cy0+107;
function fireTongues(seed){ SEED=seed; const T=[], {wx0,wx1,wy0,wy1}=FT, mid=(wx0+wx1)/2, hw=(wx1-wx0)/2, H=wy1-wy0;
  // Dec 5: all the fire lives behind him and fills the picture. Back row: tall tongues reaching near the top; front row: shorter, hotter.
  for(let x=wx0-3;x<wx1+3;){ const w=4+rnd()*5, c=1-Math.min(1,Math.abs(x-mid)/hw); T.push({x:x+w*.5,y:wy1+3,w,h:H*(.62+c*.3)*(.75+rnd()*.35),lean:(x-mid)*.006,ph:rnd()*6,sp:.6+rnd()*.6}); x+=w*(.8+rnd()*.5); }
  for(let x=wx0-2;x<wx1+2;){ const w=3+rnd()*4; T.push({x:x+w*.5,y:wy1+2,w,h:H*(.25+rnd()*.3),lean:(rnd()-.5)*.2,ph:rnd()*6,sp:.9+rnd()*.8}); x+=w*(.8+rnd()*.6); }
  return T; }
function fireRaster(S,tm){ const {W:GW,H:GH}=FT, F=S.F; F.fill(0); const TL=tiltOf(S.cb); S.fl=(S.fl||0)*.85+Math.min(1,TL.pd*1.1+TL.lean*.6)*.15; const flare=1+S.fl*.75;
  for(const q of S.T){ const flick=1+.22*Math.sin(tm*q.sp*5.1+q.ph)+.12*Math.sin(tm*q.sp*11.3+q.ph*2), h=q.h*flick*flare; if(h<1) continue;
    for(let y=Math.floor(q.y-h);y<=q.y;y++){ if(y<0||y>=GH) continue; const v=(q.y-y)/h;
      const xc=q.x+q.lean*(q.y-y)+Math.sin(v*3.4-tm*q.sp*3.2+q.ph)*q.w*.6*v, half=q.w*Math.pow(1-v,.6)*(.85+.15*Math.sin(v*7-tm*4+q.ph)); if(half<.45) continue;
      for(let x=Math.floor(xc-half);x<=Math.ceil(xc+half);x++){ if(x<0||x>=GW) continue; const d=Math.abs(x-xc)/half; if(d>1) continue;
        const heat=(1-d*d)*(1.15-v*.95)*(q.frame?.8:1)*(1+S.fl*.25), lv=Math.max(1,Math.min(7,Math.round(heat*7.4))), i=y*GW+x; if(lv>F[i]) F[i]=lv; } } }
  // a flick throws a spray of sparks up across the whole picture
  if(false&&TL.burst){ for(let n=0;n<40;n++) S.sp.push({x:FT.wx0+Math.random()*(FT.wx1-FT.wx0),y:FT.wy1-Math.random()*20,v:1.2+Math.random()*2.2,p:Math.random()*6,dx:(Math.random()-.5)*1.6,life:1}); }
  for(const k of S.sp) if(k.life!==undefined){ k.x+=k.dx; k.v*=.97; k.life-=.03; }
  S.sp=S.sp.filter(k=>k.life===undefined||k.life>0);
  // sparks: a few cells that rise off the flame tips
  for(const k of S.sp){ k.y-=k.v; k.x+=Math.sin(tm*3+k.p)*.15; if(k.y<2&&k.life!==undefined){ k.life=0; continue; } if(k.y<2){ const q=S.T[Math.floor(Math.random()*S.T.length)]; k.x=q.x; k.y=q.y-q.h; k.v=.35+Math.random()*.5; }
    const i=Math.floor(k.y)*GW+Math.floor(k.x); if(i>=0&&i<GW*GH&&!F[i]) F[i]=k.life!==undefined?(k.life>.5?7:6):(k.y%9<5?5:4); } }
function fireInit(id,cb,cf){ const t=cb.dataset.t, blue=!!cb.dataset.blue, {A}=teamPal(t);
  const pal=blue?[null,[16,34,110],[28,64,180],[44,110,240],[90,160,255],[150,205,255],[210,236,255],[255,255,255]]
    :[null,glow(A,.18,.85),glow(A,.3),glow(A,.42),glow(A,.54),glow(mix(A,W,.3),.7),glow(mix(A,W,.55),.86),[255,255,240]].map(c=>c&&c.map(Math.round));
  const bw=cb.width, bh=cb.height, bg=new Uint8ClampedArray(bw*bh*4), R=blue?[[2,3,10],[4,7,20],[8,14,36],[14,26,60]]:[mix(A,K,.95),mix(A,K,.88),mix(A,K,.78),mix(A,K,.62)];
  // Dec 7: a clean dark background (no mottling, no specks); the embers overlay does the sparks
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const v=Math.pow(y/bh,1.8)*.85, k=Math.min(R.length-1.001,v*(R.length-1)), i=Math.floor(k), c=mix(R[i],R[i+1],k-i), o=(y*bw+x)*4; bg[o]=c[0]; bg[o+1]=c[1]; bg[o+2]=c[2]; bg[o+3]=255; }
  const S={F:new Uint8Array(FT.W*FT.H),pal,bg,cb,cf,T:fireTongues(blue?29:17+t.charCodeAt(0)),sp:[],
    frame:blue?[[10,11,16],[18,19,26]]:[[14,12,12],[24,21,20]],ib:cb.getContext('2d').createImageData(bw,bh),iF:cf.getContext('2d').createImageData(FT.W,FT.H)};
  return S; }
function fireDraw(S,tm){ fireRaster(S,tm); const {W:GW,H:GH,cx0,cw,cy0,ch,wx0,wx1,wy0,wy1,py0,py1}=FT, F=S.F, pal=S.pal, B=S.ib.data, bw=S.cb.width, bh=S.cb.height;
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const v=F[(y+wy0)*GW+x+wx0], o=(y*bw+x)*4; if(v){ const c=pal[v]; B[o]=c[0]; B[o+1]=c[1]; B[o+2]=c[2]; } else { B[o]=S.bg[o]; B[o+1]=S.bg[o+1]; B[o+2]=S.bg[o+2]; } B[o+3]=255; }
  S.cb.getContext('2d').putImageData(S.ib,0,0);
  const Fd=S.iF.data; for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){ const o=(y*GW+x)*4, inWin=x>=wx0&&x<wx1&&y>=wy0&&y<wy1, inPl=x>=wx0&&x<wx1&&y>=py0&&y<py1, inCard=x>=cx0&&x<cx0+cw&&y>=cy0&&y<cy0+ch;
    if(inWin||inPl||!inCard){ Fd[o+3]=0; continue; }
    // smouldering: charcoal, with ember veins that glow and fade in slow waves
    const vein=Math.abs(vn(x*.16,y*.16,9)-.5)<.022||Math.abs(vn(x*.1+40,y*.1,19)-.5)<.016, glowv=.5+.5*Math.sin(tm*1.4+vn(x*.08,y*.08,23)*9);
    let c; if(vein){ const k=glowv>.8?3:glowv>.45?2:1; c=pal[k]; } else { const n=vn(x*.5,y*.5,31); c=n<.5?S.frame[0]:S.frame[1]; if(n>.86&&glowv>.9) c=pal[1]; }
    const edge=x===cx0||x===cx0+cw-1||y===cy0||y===cy0+ch-1; if(edge) c=[8,6,6];
    Fd[o]=c[0]; Fd[o+1]=c[1]; Fd[o+2]=c[2]; Fd[o+3]=255; }
  S.cf.getContext('2d').putImageData(S.iF,0,0); }
let _fl=0; (function fireLoop(ts){ requestAnimationFrame(fireLoop); if(ts-_fl<80) return; _fl=ts;
  const seen=new Set(); document.querySelectorAll('canvas.fb[data-fire]').forEach(cb=>{ const id=cb.dataset.fire; seen.add(id); const cf=cb.closest('.k')?.querySelector('canvas.ff[data-fire="'+id+'"]'); if(!cf) return;
    const rc=cb.getBoundingClientRect(); if(rc.bottom<-200||rc.top>innerHeight+200) return;
    const S=SIMS[id]||(SIMS[id]=fireInit(id,cb,cf)); if(S.cb!==cb){ S.cb=cb; S.cf=cf; } fireDraw(S,ts/1000); });
  for(const k in SIMS) if(!seen.has(k)) delete SIMS[k]; })(0);

/* ══ ICE v2 (Dec 4, built the way Fire is): a live frozen card. The frame is encased in ice that shimmers as light crawls across it,
   frost crystals grow off its edges, icicles hang off the bottom and drip, a cluster of ice shards rises behind him with the team
   colour glowing in their cores, and snow drifts down. Same grid and canvases as Fire. ══ */
let ICE_N=0; const ISIMS={};
/* a frame made of pixel ice: pale faceted ice, lit top-left and shaded bottom-right, white cracks and a few in the team colour */
function iceFrame(t,black){ return memo('ifr'+(black?'b':'')+t,()=>{ const {A}=teamPal(t), a=glow(A,.6,.95), w=80,h=112;
  const R=black?[[6,9,16],[14,20,34],[26,36,58],[48,64,96],[90,116,156]]:[[110,160,206],[146,192,230],[182,218,244],[214,236,250],[246,252,255]];
  const c=px(w,h,(x,y)=>{ const bx=Math.floor(x/4), by=Math.floor(y/4), f=fbm(bx*.35,by*.35,171,2), lit=1-(x/w*.35+y/h*.35); let v=f*.55+lit*.4; if(x<1||y<1) v=1; if(x>w-2||y>h-2) v=.1; return R[Math.max(0,Math.min(R.length-1,Math.round(v*(R.length-1))))]; });
  const g=c.getContext('2d'); SEED=181+t.charCodeAt(0); g.lineCap='square';
  for(let k=0;k<10;k++){ const side=k%4; let x=side===0?3+rnd()*3:side===1?w-6+rnd()*3:4+rnd()*(w-8), y=side<2?6+rnd()*(h-12):(side===2?3+rnd()*3:h-6+rnd()*3); let an=side<2?Math.PI/2+(rnd()-.5):(rnd()-.5);
    g.fillStyle=black?'#9fc0ea':'#ffffff'; for(let j=0;j<5+rnd()*7;j++){ x+=Math.cos(an); y+=Math.sin(an); an+=(rnd()-.5)*.5; const xi=Math.round(x), yi=Math.round(y); if(xi<3||yi<3||xi>w-4||yi>h-4) break; g.fillRect(xi,yi,1,1); } }
  return url(c); }); }
function iceLive(t,black,mode){ const id='iz'+(++ICE_N);
  return {art:`<canvas class="thl fcv ib" data-ice="${id}" data-t="${t}" data-mode="${mode||'crystal'}"${black?' data-black="1"':''} width="${FT.wx1-FT.wx0}" height="${FT.wy1-FT.wy0}"></canvas>`,
          front:''}; }
/* v3 (from Dave's references): a thick block of ice for a frame (lumpy outline, white rim, snow piled on top), thin white cracks,
   icicles hanging from the top edge into the picture and off the bottom, frozen ice behind him, ice chips floating around the card. */
/* Ice v4 (Dec 5): sleek frosted frame (CSS, like the first Ice), and a huge iceberg behind him: faceted pixel ice rising out of a dark
   sea under a night sky, the team colour glowing in its cracks and in a faint aurora. Light sweeps across the berg, the water ripples,
   snow drifts. Everything stays inside the picture. */
/* Ice v5 (Dec 5), two options from Dave's references, both inside a sleek frosted frame:
   A · CRYSTAL: a mass of tall ice blades behind him, each with a lit face and a shadow face, under a dusky sky; the light that sweeps
       across them is the team colour.  B · CRACKED: top-down cracked ice, deep dark cracks radiating from an impact behind him, the
       team colour glowing inside the cracks. */
function iceInit(cb){ const t=cb.dataset.t, black=!!cb.dataset.black, mode=cb.dataset.mode||'crystal', {A}=teamPal(t), bw=cb.width, bh=cb.height; SEED=41+t.charCodeAt(0)+t.charCodeAt(1);
  const team=glow(A,.62,.95).map(Math.round), teamL=glow(mix(A,W,.35),.8,.9).map(Math.round);
  const C=new Uint8ClampedArray(bw*bh*3), L=new Uint8Array(bw*bh);   // base colour per cell, and a light level used by the sweep (0 = sky / not ice)
  const put=(x,y,c,l)=>{ if(x<0||y<0||x>=bw||y>=bh) return; const i=y*bw+x; C[i*3]=c[0]; C[i*3+1]=c[1]; C[i*3+2]=c[2]; L[i]=l; };
  if(mode==='crystal'){
    const sky=black?[[4,5,12],[8,10,20],[12,15,28]]:[[34,40,86],[46,56,108],[62,76,130]];
    const ice=black?[[8,12,22],[16,24,40],[30,42,66],[56,72,104],[110,132,170],[200,220,245]]:[[28,48,96],[58,92,146],[100,142,192],[150,192,228],[206,230,246],[248,252,255]];
    for(let y=0;y<bh;y++) for(let x=0;x<bw;x++) put(x,y,dith(sky,1-y/bh*.95,x,y),0);
    const blade=(bx,tx,ty,w,dim)=>{ const by=bh+3; for(let y=Math.max(0,Math.floor(ty));y<Math.min(bh,by);y++){ const v=(y-ty)/(by-ty), cx=tx+(bx-tx)*v, half=w*Math.pow(v,.85); if(half<.4) continue;
        for(let x=Math.floor(cx-half);x<=Math.ceil(cx+half);x++){ const d=(x-cx)/half; if(Math.abs(d)>1.02) continue;
          let k=d<0?(d<-.7?4:5):(d<.45?2:1); if(Math.abs(d)<.08) k=d<0?5:3; if(x-cx<0&&Math.abs(d+.38)<.07) k=3;   // lit face, a facet edge, the ridge, the shadow face
          k=Math.max(0,k-dim); put(x,y,ice[k],k+1); } } };
    // back row (dimmer), then the front row; tallest blades near the edges so they show around his head
    const back=[[.05,.18,.04,16],[.42,.3,.14,15],[.62,.78,.08,16],[.98,.96,.18,14]];
    const front=[[-.1,.08,.22,15],[.2,.3,.42,13],[.55,.64,.48,12],[.88,.86,.24,15],[.35,.42,.66,10],[1.08,.98,.5,13]];
    for(const [b0,t0,ty,w] of back) blade(b0*bw,t0*bw,ty*bh,w,1);
    for(const [b0,t0,ty,w] of front) blade(b0*bw,t0*bw,ty*bh,w,0);
    // a rubble line of small chunks at the bottom
    for(let x=0;x<bw;x+=5+rnd()*6) blade(x,x+(rnd()-.5)*8,bh*(.78+rnd()*.1),5+rnd()*3,0);
  } else if(mode==='lake'){
    // FROZEN LAKE: looking down into deep, clear ice. Dark water far below, columns of trapped white bubbles, long straight plate cracks,
    // and the team colour glowing up from the deep in soft pools.
    const deep=black?[[0,0,2],[2,3,8],[5,7,14],[9,12,22]]:[[6,18,40],[12,32,64],[22,52,92],[38,78,124]];
    const pools=[[.2,.75],[.82,.3],[.75,.85],[.12,.2]].map(([x,y])=>[x*bw,y*bh]);
    for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const n=fbm(x*.07,y*.07,141,3); let v=n*.9; let pg=0; for(const [px,py] of pools){ const d=Math.hypot(x-px,y-py)/18; pg=Math.max(pg,1-d); }
      let c=dith(deep,v,x,y); if(pg>0){ c=mix(c,team,Math.min(.6,pg*pg*.7)); if(((x+y)&1)&&pg>.55) c=mix(c,teamL,.3); } put(x,y,c,1); }
    // bubbles: small vertical strings of white dots, bigger near the top of each string
    for(let k=0;k<26;k++){ const x=Math.floor(rnd()*bw); let y=Math.floor(rnd()*bh); const n=4+Math.floor(rnd()*9); for(let j=0;j<n;j++){ y-=2+Math.floor(rnd()*2); const sz=j>n-3?2:1, c=black?[150,170,200]:[220,236,250]; for(let a=0;a<sz;a++) for(let b=0;b<sz;b++) put(x+a,y+b,c,2); } }
    // long, straight-ish plate cracks: a bright white line with a pale halo
    for(let k=0;k<7;k++){ let x=rnd()*bw,y=rnd()*bh,an=rnd()*6.28; for(let j=0;j<60;j++){ x+=Math.cos(an); y+=Math.sin(an); an+=(rnd()-.5)*.08; put(Math.round(x),Math.round(y),[245,250,255],3); put(Math.round(x),Math.round(y)+1,black?[40,56,84]:[120,160,200],2); if(rnd()<.03){ let bx=x,by=y,ba=an+(rnd()<.5?-1:1)*1.2; for(let q=0;q<10+rnd()*14;q++){ bx+=Math.cos(ba); by+=Math.sin(ba); put(Math.round(bx),Math.round(by),[230,240,252],3); } } } }
  } else if(mode==='frost'){
    // FROST FEATHERS: pale ice with fern-like frost growing in from the corners and edges, and a few team-colour cracks across the middle
    const base=black?[[8,12,20],[14,20,32],[22,30,46]]:[[70,110,156],[94,134,178],[118,158,198]];
    for(let y=0;y<bh;y++) for(let x=0;x<bw;x++) put(x,y,dith(base,fbm(x*.09,y*.09,151,3),x,y),1);
    const fern=(x,y,an,len,depth)=>{ for(let j=0;j<len;j++){ x+=Math.cos(an); y+=Math.sin(an); an+=(rnd()-.5)*.15; put(Math.round(x),Math.round(y),black?[160,190,230]:[255,255,255],3); put(Math.round(x)+1,Math.round(y)+1,black?[50,70,100]:[170,204,232],2);
        if(depth<2&&j%3===1&&len-j>3){ fern(x,y,an+.95,Math.floor((len-j)*.45),depth+1); fern(x,y,an-.95,Math.floor((len-j)*.45),depth+1); } } };
    const seeds=[[0,0,.8],[bw,0,2.3],[0,bh,-.8],[bw,bh,-2.3],[0,bh*.5,0],[bw,bh*.45,3.14],[bw*.5,0,1.57]];
    for(const [x,y,an] of seeds) for(let k=0;k<3;k++) fern(x,y,an+(rnd()-.5)*.9,14+rnd()*14,0);
    for(let k=0;k<4;k++){ let x=bw*(.3+rnd()*.4),y=bh*(.3+rnd()*.4),an=rnd()*6.28; for(let j=0;j<30+rnd()*25;j++){ x+=Math.cos(an); y+=Math.sin(an); an+=(rnd()-.5)*.4; put(Math.round(x),Math.round(y),team,9); put(Math.round(x)+1,Math.round(y),black?[2,4,10]:[40,64,104],0); } }
  } else {
    const base=black?[[8,12,20],[14,20,32],[22,30,46],[32,42,62]]:[[150,170,192],[178,196,214],[204,220,234],[228,238,248]];
    for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const n=fbm(Math.floor(x/2)*.2,Math.floor(y/2)*.2,131,3); put(x,y,base[Math.min(3,Math.floor(n*4.6))],1); }
    // fine white crackle (hairlines between the plates)
    for(let k=0;k<26;k++){ let x=rnd()*bw,y=rnd()*bh,an=rnd()*6.28; for(let j=0;j<10+rnd()*12;j++){ x+=Math.cos(an); y+=Math.sin(an); an+=(rnd()-.5)*1.1; put(Math.round(x),Math.round(y),black?[70,90,120]:[246,250,255],2); } }
    // the impact behind him: deep dark cracks radiating out, thick near the centre, each lined with team colour on one side
    const cx=bw*.5, cy=bh*.4, deep=black?[0,0,0]:[18,28,54], side=black?[20,30,50]:[58,84,128];
    for(let k=0;k<11;k++){ let an=k/11*6.28+(rnd()-.5)*.4, x=cx, y=cy; const len=40+rnd()*40;
      for(let j=0;j<len;j++){ x+=Math.cos(an); y+=Math.sin(an); an+=(rnd()-.5)*.18; const th=Math.max(0,2.6*(1-j/len)); const px=-Math.sin(an), py=Math.cos(an);
        for(let o=-Math.ceil(th);o<=Math.ceil(th);o++) put(Math.round(x+px*o),Math.round(y+py*o),Math.abs(o)<=th*.5?deep:side,0);
        put(Math.round(x+px*(th+1)),Math.round(y+py*(th+1)),team,9);
        if(rnd()<.05){ let bx=x,by=y,ba=an+(rnd()<.5?-1:1)*(.7+rnd()*.5); for(let q=0;q<8+rnd()*12;q++){ bx+=Math.cos(ba); by+=Math.sin(ba); ba+=(rnd()-.5)*.3; put(Math.round(bx),Math.round(by),deep,0); put(Math.round(bx+1),Math.round(by),side,0); } } } }
    for(let y=-6;y<=6;y++) for(let x=-6;x<=6;x++) if(x*x+y*y<30+rnd()*12) put(Math.round(cx+x),Math.round(cy+y),deep,0);
  }
  return {C,L,mode,team,teamL,black,cb,snow:mode==='crystal'?[...Array(16)].map(()=>({x:Math.random()*bw,y:Math.random()*bh,v:.1+Math.random()*.16,p:Math.random()*6})):[],ib:cb.getContext('2d').createImageData(bw,bh)}; }
function iceDraw(S,tm){ const bw=S.cb.width, bh=S.cb.height, B=S.ib.data, band=((tm*.15)%1.8)-.4;
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const i=y*bw+x, o=i*4, l=S.L[i]; let c=[S.C[i*3],S.C[i*3+1],S.C[i*3+2]];
    const inBand=Math.abs((x/bw*.55+(1-y/bh)*.45)-band)<.07;
    if(S.mode==='crystal'){ if(l&&inBand) c=mix(c,l>=4?S.teamL:S.team,l>=4?.75:.55); }
    else { if(l===9) c=Math.sin(tm*2+x*.15+y*.1)>-.3?S.team:mix(S.team,[0,0,0],.4); else if(l&&inBand) c=mix(c,[255,255,255],.35); }
    B[o]=c[0]; B[o+1]=c[1]; B[o+2]=c[2]; B[o+3]=255; }
  for(const f of S.snow){ f.y+=f.v; f.x+=Math.sin(tm+f.p)*.06; if(f.y>=bh){ f.y=0; f.x=Math.random()*bw; } const o=(Math.floor(f.y)*bw+Math.floor(f.x))*4; B[o]=B[o+1]=B[o+2]=240; }
  S.cb.getContext('2d').putImageData(S.ib,0,0); }
let _il=0; (function iceLoop(ts){ requestAnimationFrame(iceLoop); if(ts-_il<80) return; _il=ts;
  const seen=new Set(); document.querySelectorAll('canvas.ib[data-ice]').forEach(cb=>{ const id=cb.dataset.ice; seen.add(id); const cf=null;
    const rc=cb.getBoundingClientRect(); if(rc.bottom<-200||rc.top>innerHeight+200) return;
    const S=ISIMS[id]||(ISIMS[id]=iceInit(cb)); if(S.cb!==cb){ S.cb=cb; } iceDraw(S,ts/1000); });
  for(const k in ISIMS) if(!seen.has(k)) delete ISIMS[k]; })(0);

/* singed texture for the fire borders: soot blotches thicker at the bottom and edges, grit, a few burnt-through specks */
function singe(t){ return memo('singe'+t,()=>{ const {A}=teamPal(t), e=glow(A,.55,.95), w=80,h=112;
  return url(px(w,h,(x,y)=>{ const edge=Math.min(x,w-1-x,y,h-1-y), n=fbm(x*.12,y*.12,191,3), g=hash(x,y,193), soot=n+(y/h)*.35-edge*.02;
    if(soot>.78) return [10,7,6,215]; if(soot>.66) return [24,18,15,150]; if(g<.05) return [0,0,0,90]; if(g>.985) return [255,255,255,40]; if(g<.004&&soot>.55) return e.map(Math.round).concat(255); return null; })); }); }

/* ══ NEON alternates (Dec 5, from Dave's references) · live canvases behind him, in his team colours ══
   OUTRUN: striped sunset sun, pixel city skyline, mountain outlines, a neon grid floor rolling toward you.
   SIGNS : a dark tiled wall of pixel neon signs (team letters, his name down the side, a ball, a star, an arrow) that pulse and light letter by letter.
   TUBES : a dark grid wall with neon bracket shapes and bars; light runs along the tubes. */
const PXF={A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'110101101101101',O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111','0':'111101101101111','1':'010110010010111','2':'110001010100111','3':'110001010001110','4':'101101111001001','5':'111100110001110','6':'011100111101010','7':'111001010010010','8':'010101010101010','9':'010101011001110','-':'000000111000000','.':'000000000000010',"'":'010010000000000',' ':'000000000000000'};
let NEON_N=0; const NSIMS={};
function neonLive(t,mode,synth){ const id='nz'+(++NEON_N); return `<canvas class="thl fcv nb" data-neon="${id}" data-t="${t}" data-mode="${mode}"${synth?' data-synth="1"':''} width="${FT.wx1-FT.wx0}" height="${FT.wy1-FT.wy0}"></canvas>`; }
function neonInit(cb){ const t=cb.dataset.t, mode=cb.dataset.mode, synth=!!cb.dataset.synth, bw=cb.width, bh=cb.height, P=teamPal(t); SEED=71+t.charCodeAt(0)*3+t.charCodeAt(1);
  const A=synth?[255,60,200]:glow(P.A,.6,1), B=synth?[60,235,255]:glow(P.B,.64,1);
  const name=((cb.closest('.k')?.querySelector('.ln')?.textContent)||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,10);
  return {mode,A:A.map(Math.round),B:B.map(Math.round),t,name,bw,bh,cb,ib:cb.getContext('2d').createImageData(bw,bh),seed:rnd()*100}; }
function neonDraw(S,tm){ const {bw,bh,A,B}=S, D=S.ib.data; const buf=new Float32Array(bw*bh*3); const TL=tiltOf(S.cb); S.sg=(S.sg||0)*.8+TL.pd*.2; const surge=1+S.sg*1.1;
  const set=(x,y,c,k=1)=>{ x=Math.round(x); y=Math.round(y); if(x<0||y<0||x>=bw||y>=bh) return; const i=(y*bw+x)*3; buf[i]=buf[i]*(1-k)+c[0]*k; buf[i+1]=buf[i+1]*(1-k)+c[1]*k; buf[i+2]=buf[i+2]*(1-k)+c[2]*k; };
  const add=(x,y,c,k)=>{ x=Math.round(x); y=Math.round(y); if(x<0||y<0||x>=bw||y>=bh) return; const i=(y*bw+x)*3; buf[i]=Math.min(255,buf[i]+c[0]*k); buf[i+1]=Math.min(255,buf[i+1]+c[1]*k); buf[i+2]=Math.min(255,buf[i+2]+c[2]*k); };
  // a neon tube pixel: white-hot core plus a soft halo of its colour
  const tube=(x,y,c,on=1)=>{ if(on<=0) return; for(let dy=-3;dy<=3;dy++) for(let dx=-3;dx<=3;dx++){ const d=Math.abs(dx)+Math.abs(dy); if(d&&d<=4) add(x+dx,y+dy,c,on*surge*(d===1?.28:d===2?.12:d===3?.05:.02*S.sg)); } set(x,y,mix(c,[255,255,255],.45*on),on); };
  const text=(str,x,y,sc,c,on=1,vert=false,lit=99)=>{ let cx=x,cy=y; [...str].forEach((ch,n)=>{ const g=PXF[ch]||PXF[' ']; if(n<lit) for(let r=0;r<5;r++) for(let q=0;q<3;q++) if(g[r*3+q]==='1') for(let a=0;a<sc;a++) for(let b=0;b<sc;b++) tube(cx+q*sc+a,cy+r*sc+b,c,on); if(vert) cy+=6*sc; else cx+=4*sc; }); };
  const line=(x0,y0,x1,y1,c,on=1)=>{ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0)); for(let i=0;i<=n;i++) tube(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,c,on); };
  if(S.mode==='outrun'){ const hz=Math.round(bh*.6), cx=bw/2;
    for(let y=0;y<hz;y++) for(let x=0;x<bw;x++){ const v=y/hz; set(x,y,dith([[4,2,10],mix([20,6,40],A,.15),mix([50,14,80],A,.25),mix([90,30,120],B,.25)],v*v*1.05,x,y)); }
    // stepped cloud bars
    for(let k=0;k<9;k++){ const y=Math.floor(hash(k,1,7)*hz*.7), x=Math.floor(hash(k,2,7)*bw), w=6+Math.floor(hash(k,3,7)*14); for(let i=0;i<w;i++) for(let j=0;j<2;j++) set(x+i-w/2,y+j,mix([40,10,70],A,.2)); }
    // the sun: accent colour on top melting into the main colour, sliced by widening gaps
    const sy=hz*.5, r=bw*.42; for(let y=Math.floor(sy-r);y<hz;y++) for(let x=Math.floor(cx-r);x<=cx+r;x++){ const d=Math.hypot(x-cx,y-sy); if(d>r) continue; const v=(y-(sy-r))/(2*r), rel=y-sy; if(rel>0){ const band=Math.floor(Math.pow(rel,.75)*1.4)%3; if(band===0&&rel>2) continue; } set(x,y,mix(mix(B,[255,240,170],.3),A,Math.min(1,v*1.15))); }
    // skyline: dark towers with neon outlines and lit windows
    SEED=11; let x=Math.floor(bw*.08); while(x<bw*.92){ const w=3+Math.floor(rnd()*5), h=Math.floor(hz*(.18+rnd()*.42)*(1-Math.abs(x-cx)/bw*.8)), y0=hz-h;
      for(let yy=y0;yy<hz;yy++) for(let xx=x;xx<x+w;xx++) set(xx,yy,[6,4,14]); for(let yy=y0;yy<hz;yy++){ set(x,yy,B,.8); set(x+w-1,yy,B,.8); } for(let xx=x;xx<x+w;xx++) set(xx,y0,B);
      for(let yy=y0+2;yy<hz-2;yy+=3) for(let xx=x+1;xx<x+w-1;xx+=2) if(hash(xx,yy,5)<.35) set(xx,yy,mix(B,[255,255,255],.3),.9); x+=w+(rnd()<.3?1:0); }
    // mountain outlines
    for(let xx=0;xx<bw;xx++){ const m=hz-2-Math.abs(((xx+3)%18)-9)*.5; set(xx,Math.round(m),A,.7); }
    // the floor: dark, with a grid that rolls toward you
    for(let y=hz;y<bh;y++) for(let xx=0;xx<bw;xx++) set(xx,y,[4,2,10]);
    const thin=(x0,y0,x1,y1,c,k)=>{ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0)); for(let i=0;i<=n;i++){ const x=x0+(x1-x0)*i/n, y=y0+(y1-y0)*i/n; set(x,y,c,k); add(x+1,y,c,.12); add(x-1,y,c,.12); } };
    for(let xx=-bw*1.5;xx<=bw*2.5;xx+=14) thin(cx+(xx-cx)*.1,hz,xx,bh+8,A,.9);
    const off=(tm*.9)%1; for(let k=0;k<7;k++){ const z=(k+1-off)/7, y=Math.round(hz+Math.pow(z,2.2)*(bh-hz+6)); if(y>hz&&y<bh) for(let xx=0;xx<bw;xx++){ set(xx,y,A,.9); add(xx,y-1,A,.12); add(xx,y+1,A,.12); } }
    line(0,hz,bw,hz,mix(A,[255,255,255],.3),1);
  } else if(S.mode==='signs'){
    // dark tiled wall
    for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const tile=(x%5===0||y%5===0); let c=tile?[16,15,22]:[9,8,13]; if(!tile&&hash(Math.floor(x/5),Math.floor(y/5),3)<.15) c=[12,11,17]; set(x,y,c); }
    const p=(ph,sp=1.3)=>.72+.28*Math.sin(tm*sp+ph);
    // team letters, top left, lighting up letter by letter on a slow loop
    const ab=S.t, cyc=(tm*.5)%6, lit=cyc<4?Math.floor(cyc/4*(ab.length+1))+1:99; text(ab,3,3,2,A,p(0),false,lit);
    // his name down the right side
    text(S.name.slice(0,7),bw-6,3,1,B,p(1.7),true);
    // a basketball sign, left side
    const bx=9, by=bh*.52, br=6; for(let a=0;a<48;a++){ const an=a/48*6.283; tube(bx+Math.cos(an)*br,by+Math.sin(an)*br,mix(B,[255,150,40],synthless(S)?.0:.0),p(3)); }
    line(bx-br,by,bx+br,by,B,p(3)); line(bx,by-br,bx,by+br,B,p(3));
    // a star, upper right
    const st=[[0,-5],[1.5,-1.5],[5,-1.5],[2.3,.8],[3.3,4.5],[0,2.3],[-3.3,4.5],[-2.3,.8],[-5,-1.5],[-1.5,-1.5],[0,-5]]; const sx=bw-16, sy=bh*.3; for(let i=0;i<st.length-1;i++) line(sx+st[i][0],sy+st[i][1],sx+st[i+1][0],sy+st[i+1][1],[255,255,255],p(5,1.7));
    // an arrow, lower right, and a bar sign, lower left
    const ax=bw-12, ay=bh*.68; line(ax,ay,ax,ay+12,A,p(2)); line(ax-3,ay+3,ax,ay,A,p(2)); line(ax+3,ay+3,ax,ay,A,p(2));
    line(3,bh-6,22,bh-6,A,p(4)); line(3,bh-3,22,bh-3,B,p(4.6));
  } else {
    // TUBES: dark grid wall, corner brackets, bars and chevrons; a bright pulse runs along each tube
    for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const g=(x%6===0||y%6===0); set(x,y,g?mix([10,10,18],A,.06):[5,5,10]); }
    const paths=[ [[3,16],[3,3],[16,3]], [[bw-17,3],[bw-4,3],[bw-4,16]], [[3,bh-17],[3,bh-4],[16,bh-4]], [[bw-17,bh-4],[bw-4,bh-4],[bw-4,bh-17]],
      [[8,bh*.4],[8,bh*.62]], [[bw-9,bh*.36],[bw-9,bh*.6]], [[20,bh-9],[bw-21,bh-9]], [[6,9],[12,9]], [[bw-13,9],[bw-7,9]] ];
    paths.forEach((P2,k)=>{ const col=k%2?B:A; let segs=[], L=0; for(let i=0;i<P2.length-1;i++){ const [x0,y0]=P2[i],[x1,y1]=P2[i+1], n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0)); for(let j=0;j<=n;j++) segs.push([x0+(x1-x0)*j/n,y0+(y1-y0)*j/n]); }
      const head=((tm*22+k*13)%(segs.length+20)); segs.forEach(([x,y],j)=>{ const d=Math.abs(j-head); tube(x,y,col,.7+(d<4?.3*(1-d/4):0)); if(d<2) set(x,y,[255,255,255]); }); });
    // chevrons
    for(let k=0;k<3;k++){ const x=bw/2-9+k*6, y=bh-17; line(x,y,x+3,y+3,B,.6+.4*((Math.floor(tm*3)-k)%3===0)); line(x+3,y+3,x,y+6,B,.6+.4*((Math.floor(tm*3)-k)%3===0)); }
  }
  // the hidden sign: at the sweet spot an 'MVP' sign blinks on above his shoulder
  if(TL.peak>0){ const on=Math.min(1,TL.peak*1.8), y0=3; for(let x=2;x<27;x++){ tube(x,y0-2,B,on*.8); tube(x,y0+12,B,on*.8); } for(let y=y0-2;y<=y0+12;y++){ tube(2,y,B,on*.8); tube(26,y,B,on*.8); } text('MVP',4,y0+1,2,[255,255,255],on); }
  for(let i=0,j=0;i<buf.length;i+=3,j+=4){ D[j]=buf[i]; D[j+1]=buf[i+1]; D[j+2]=buf[i+2]; D[j+3]=255; } S.cb.getContext('2d').putImageData(S.ib,0,0); }
function synthless(){ return true; }
let _nl=0; (function neonLoop(ts){ requestAnimationFrame(neonLoop); if(ts-_nl<70) return; _nl=ts;
  const seen=new Set(); document.querySelectorAll('canvas.nb[data-neon]').forEach(cb=>{ const id=cb.dataset.neon; seen.add(id); const rc=cb.getBoundingClientRect(); if(rc.bottom<-200||rc.top>innerHeight+200) return;
    const S=NSIMS[id]||(NSIMS[id]=neonInit(cb)); if(S.cb!==cb) S.cb=cb; neonDraw(S,ts/1000); });
  for(const k in NSIMS) if(!seen.has(k)) delete NSIMS[k]; })(0);

/* ══ BLACKOUT options (Dec 5, from Dave's references: dark, mysterious, astrological, medieval) · live canvases ══
   HOLE : a pure black hole behind his head inside slowly turning grey-violet swirls, four-point stars twinkling around it.
   HALO : stepped dark arches radiating from behind him like a shrine, pulsing slowly outward, dust drifting.
   ABYSS: square layers receding into endless black, dark orbs drifting past.
   A hint of team colour in the stars / innermost ring / deepest rim. The ✦ ECLIPSE shiny gilds those accents in old gold. */
let VOID_N=0; const VSIMS={};
function voidLive(t,mode,gold){ const id='vz'+(++VOID_N); return `<canvas class="thl fcv vb" data-void="${id}" data-t="${t}" data-mode="${mode}"${gold?' data-gold="1"':''} width="${FT.wx1-FT.wx0}" height="${FT.wy1-FT.wy0}"></canvas>`; }
function voidInit(cb){ const t=cb.dataset.t, gold=!!cb.dataset.gold, bw=cb.width, bh=cb.height, P=teamPal(t); SEED=91+t.charCodeAt(0);
  const acc=gold?[226,184,92]:glow(P.A,.6,.9).map(Math.round);
  const stars=[...Array(14)].map(()=>({x:rnd()*bw,y:rnd()*bh,p:rnd()*6,s:rnd()<.35?2:1,team:rnd()<.3}));
  const orbs=[...Array(9)].map(()=>({x:rnd()*bw,y:rnd()*bh,r:2+rnd()*5,v:.03+rnd()*.05,p:rnd()*6}));
  return {mode:cb.dataset.mode,acc,gold,bw,bh,cb,stars,orbs,ib:cb.getContext('2d').createImageData(bw,bh)}; }
function voidDraw(S,tm0){ const {bw,bh,acc}=S, D=S.ib.data, cx=bw/2, cy=bh*.36; const TL=tiltOf(S.cb); S.ph=(S.ph||tm0)+(.07+TL.pd*.5+TL.flick*1.2)*(S.lt?Math.min(.2,tm0-S.lt):.07); S.lt=tm0; const tm=S.ph; S.bu=Math.max((S.bu||0)*.9,TL.peak,TL.flick*.8); const lift=TL.pd*.25;
  const G=[[2,2,4],[8,8,12],[16,15,22],[26,25,34],[40,38,50],[60,57,72],[90,86,104]];
  const put=(x,y,c)=>{ x=Math.round(x); y=Math.round(y); if(x<0||y<0||x>=bw||y>=bh) return; const o=(y*bw+x)*4; D[o]=c[0]; D[o+1]=c[1]; D[o+2]=c[2]; D[o+3]=255; };
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const dx=x-cx, dy=(y-cy)*1.05, r=Math.hypot(dx,dy)/bw, an=Math.atan2(dy,dx); let c;
    if(S.mode==='hole'){ if(r<.3){ c=G[0]; } else { const a2=an-tm*.15+r*6, sw=.5+.5*Math.sin(an*2-Math.log(r+.05)*5-tm*.6+fbm(r*6,an,201,2)*2), ring=Math.exp(-Math.pow((r-.34)/.05,2));
        const arm=Math.pow(sw,3); let v=(.25+arm*.85+lift)*Math.max(.15,1.3-r*1.2)+ring*(.6+S.bu*.6)+(fbm(x*.15,y*.15,203,2)-.5)*.25; c=dith(G,Math.min(.99,v),x,y); if(ring>.55&&((x*3+y+Math.floor(tm*5))%7===0)) c=mix(c,acc,.5); if(S.bu>.05){ const wave=Math.exp(-Math.pow((r-.34-S.bu*.3)/.06,2)); c=mix(c,mix(acc,[255,255,255],.35),Math.min(1,S.bu*(ring+wave)*1.2)); } } }
    else if(S.mode==='halo'){ const k=r*7-tm*.3, band=Math.floor(k), f=k-band; const lvl=6-Math.floor(r*6.5); c=G[Math.max(1,Math.min(6,lvl))];
      if(f<.1) c=G[0]; if(r<.22) c=mix(G[5],acc,.25+S.bu*.6); if(y>bh*.72) c=mix(c,G[0],Math.min(1,(y-bh*.72)/(bh*.28))); }
    else { const d=Math.max(Math.abs(x-cx)/(bw/2),Math.abs(y-cy)/(bh*.6)), z=Math.log(d+.02)*3+tm*.4, band=Math.floor(z), f=z-band;
      c=G[Math.max(1,Math.min(6,1+Math.floor(d*6)))]; if(f<.16) c=G[0]; if(d<.18) c=G[0]; if(d>.17&&d<.2+S.bu*.06) c=mix(G[1],acc,.4+S.bu*.6);
      const n=fbm(x*.25,y*.25,207,2); if(n>.68&&d>.3) c=mix(c,G[0],.5); }
    const o=(y*bw+x)*4; D[o]=c[0]; D[o+1]=c[1]; D[o+2]=c[2]; D[o+3]=255; }
  if(S.mode==='abyss'||S.mode==='hole') for(const b of S.orbs){ b.y-=b.v; if(b.y<-b.r) { b.y=bh+b.r; b.x=Math.random()*bw; } for(let y=-b.r;y<=b.r;y++) for(let x=-b.r;x<=b.r;x++){ const d=Math.hypot(x,y); if(d<=b.r) put(b.x+x,b.y+y,d>b.r-1?G[2]:G[0]); } if(S.mode==='hole') break; }
  // four-point stars that twinkle
  // stars get pulled in as the card tilts, streaking toward the hole
  const pull=Math.max(0,TL.pd-.35)*.9+TL.flick; for(const s of S.stars){ if(pull>.05){ const dx=cx-s.x, dy=cy-s.y, d=Math.hypot(dx,dy)||1; for(let k=1;k<4;k++) put(s.x-dx/d*k*pull*2,s.y-dy/d*k*pull*2,mix(acc,G[0],.3+k*.2)); s.x+=dx/d*pull*.9; s.y+=dy/d*pull*.9; if(d<6){ s.x=Math.random()*bw; s.y=Math.random()<.5?2:bh-2; } } }
  for(const s of S.stars){ const tw=.5+.5*Math.sin(tm*1.6+s.p), c=s.team?mix(acc,[255,255,255],.3):[230,228,240]; if(tw<.15) continue; const L=Math.round(s.s*(1+tw*1.5));
    put(s.x,s.y,[255,255,255]); for(let k=1;k<=L;k++){ const cc=mix(c,G[0],k/(L+1)); put(s.x+k,s.y,cc); put(s.x-k,s.y,cc); put(s.x,s.y+k,cc); put(s.x,s.y-k,cc); } }
  S.cb.getContext('2d').putImageData(S.ib,0,0); }
let _vl=0; (function voidLoop(ts){ requestAnimationFrame(voidLoop); if(ts-_vl<70) return; _vl=ts;
  const seen=new Set(); document.querySelectorAll('canvas.vb[data-void]').forEach(cb=>{ const id=cb.dataset.void; seen.add(id); const rc=cb.getBoundingClientRect(); if(rc.bottom<-200||rc.top>innerHeight+200) return;
    const S=VSIMS[id]||(VSIMS[id]=voidInit(cb)); if(S.cb!==cb) S.cb=cb; voidDraw(S,ts/1000); });
  for(const k in VSIMS) if(!seen.has(k)) delete VSIMS[k]; })(0);
/* worn stone frame: dark grainy slate, lighter worn patches and chipped edges */
function stoneFrame(t,gold){ return memo('stone'+(gold?'g':'')+t,()=>{ const w=80,h=112; return url(px(w,h,(x,y)=>{ const n=fbm(x*.18,y*.18,211,3), g=hash(x,y,213), edge=Math.min(x,y,w-1-x,h-1-y);
    let c=dith([[14,13,16],[24,22,26],[36,33,38],[52,48,54]],n*.9+(edge<2?.25:0),x,y); if(g<.06) c=[8,8,10]; if(g>.97) c=[70,66,72]; if(edge===0) c=gold?[150,120,60]:[60,57,64]; if(edge===1&&gold&&hash(x,y,9)<.5) c=[110,88,44]; return c; })); }); }

/* ══ TILT MOMENTS (Dec 5): every live card reads its own tilt each frame. pd = how far from straight-on (0..1),
   lean = forward tilt (top of the card toward you), flick = a burst set when the card is moved fast, decaying over ~1s. ══ */
const TLS=new WeakMap();
function tiltOf(el){ const k=el.closest('.k'); if(!k) return {pd:0,mx:.5,my:.5,lean:0,flick:0,peak:0}; const st=k.style, mx=+st.getPropertyValue('--mx')||.5, my=+st.getPropertyValue('--my')||.5, pd=+st.getPropertyValue('--pd')||0;
  let T=TLS.get(k); const now=performance.now(); if(!T){ T={mx,my,t:now,flick:0,peak:0,fired:0}; TLS.set(k,T); }
  const dt=Math.max(16,now-T.t)/1000, v=Math.hypot(mx-T.mx,my-T.my)/dt; T.flick=Math.max(T.flick*Math.pow(.25,dt),Math.min(1,(v-1.4)/2.5)); T.mx=mx; T.my=my; T.t=now;
  T.peak=Math.max(0,Math.min(1,(pd-.72)/.2)); const fresh=T.flick>.35&&now-T.fired>700; if(fresh) T.fired=now;
  return {pd,mx,my,lean:Math.max(0,Math.min(1,(.5-my)*2.4)),flick:T.flick,burst:fresh,peak:T.peak}; }

/* ══ NEON SIGN (Dec 6): the whole card is one neon sign. A glossy black acrylic board on four metal standoffs, a neon tube
   bent around its edge and another around the picture, a big neon shape glowing behind him, and his name bent in tube
   lettering. Tubes have a white-hot core and a halo in the team colours; tilting surges the glow and slides a shine across
   the acrylic. Vector, so it stays crisp and sleek. ══ */
function neonSignArt(kind,t){
  if(kind==='checker'||kind==='diamond'){ const N=4, S=100/N; let sq='', tb='', en='', mk='';
    for(let r=-1;r<=N+1;r++) for(let c=-1;c<=N;c++){ const x=c*S, y=r*S*1.0; if(((r+c)%2+2)%2){ const R=`x="${x+1.2}" y="${y+1.2}" width="${S-2.4}" height="${S-2.4}" rx="2.2"`; sq+=`<rect ${R}/>`; mk+=`<rect ${R} fill="#fff"/>`; en+=`<rect ${R} pathLength="100" style="--o:${(c*23+r*11)%100}"/>`; } else tb+=`<rect x="${x+2.6}" y="${y+2.6}" width="${S-5.2}" height="${S-5.2}" rx="1.6"/>`; }
    const rot=kind==='diamond'?' transform="rotate(45 50 50) scale(1.25)" transform-origin="50 50"':'';
    const mask=`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g${rot.replace(' transform-origin="50 50"','').replace('rotate(45 50 50) scale(1.25)','translate(50 50) rotate(45) scale(1.25) translate(-50 -50)')}>${mk}</g></svg>`)}`;
    return `<div class="nholo" style="-webkit-mask-image:url('${mask}');mask-image:url('${mask}')"></div><svg class="nsvg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><g${rot}><g class="tA">${sq}</g><g class="tB thin">${tb}</g><g class="tE">${en}</g></g></svg>`; }
  if(kind==='ball') return `<svg class="nsvg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><g class="tA">
      <circle cx="50" cy="48" r="44"/><path d="M6 48 H94"/><path d="M50 4 V92"/><path d="M20 16 Q38 48 20 80"/><path d="M80 16 Q62 48 80 80"/></g>
      <g class="tB"><path d="M8 92 H30"/><path d="M70 92 H92"/><circle cx="12" cy="12" r="1.6"/><circle cx="88" cy="14" r="1.6"/><circle cx="90" cy="70" r="1.3"/><circle cx="9" cy="62" r="1.3"/></g></svg>`;
  return `<svg class="nsvg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><text class="tA nst" x="50" y="70" text-anchor="middle">${t}</text>
      <g class="tB"><path d="M6 8 H20 M6 8 V22"/><path d="M94 8 H80 M94 8 V22"/><path d="M14 90 L24 90"/><path d="M76 90 L86 90"/></g></svg>`; }

/* ══ ICE · a frozen block: pale cracked ice with the team colour glowing in the cracks, frost in the corners, icicles hanging off the bottom ══ */
function cracks(g,w,h,n,col,glowc){ SEED=5; for(let i=0;i<n;i++){ let x=rnd()*w,y=rnd()*h,a=rnd()*Math.PI*2; g.beginPath(); g.moveTo(x,y);
    for(let k=0;k<6+rnd()*8;k++){ a+=(rnd()-.5)*1.1; x+=Math.cos(a)*(4+rnd()*8); y+=Math.sin(a)*(4+rnd()*8); g.lineTo(x,y); }
    if(glowc){ g.strokeStyle=glowc; g.lineWidth=3.4; g.globalAlpha=.6; g.stroke(); g.globalAlpha=1; } g.strokeStyle=col; g.lineWidth=1.4; g.stroke(); } }
function iceArt(t,P,black){ return memo((black?'bice':'ice')+t+JSON.stringify(P),()=>{ const {A}=P, a=glow(A,black?.58:.5), W0=96,H0=102;
  const base=black?[[2,3,6],[6,8,14],[10,14,24],[16,22,36],[26,34,52]]:[[120,170,205],[160,205,232],[196,228,245],[226,244,252],[248,253,255]];
  const c=px(W0,H0,(x,y)=>{ const n=fbm(x*.05,y*.05,41,4); return dith(base,.25+(n-.5)*1.3+(1-y/H0)*.35,x,y); });
  const g=c.getContext('2d'); g.lineCap='round'; g.lineJoin='round';
  cracks(g,W0,H0,20,black?css(mix(a,W,.3)):css(mix(a,K,.45)),css(a));
  for(let i=0;i<40;i++){ const x=Math.floor(rnd()*W0), y=Math.floor(rnd()*H0); g.fillStyle=black?'rgba(200,230,255,.7)':'#fff'; g.fillRect(x,y,1,1); if(rnd()<.3){ g.fillRect(x-1,y,3,1); g.fillRect(x,y-1,1,3); } }
  const frost=px(64,90,(x,y)=>{ if(y>58) return null; const cd=Math.min(Math.hypot(x,y),Math.hypot(63-x,y))/40, ed=Math.min(x,63-x)/9, n=fbm(x*.18,y*.18,51,3); const v=Math.max(1-cd*1.6,(1-ed)*.8*(1-y/58))+(n-.5)*.9; if(v<.3) return null;
    return dith(black?[[160,200,240,120],[210,235,255,170],[245,250,255,210]]:[[230,245,255,140],[245,252,255,190],[255,255,255,230]],v,x,y); });
  const ic=document.createElement('canvas'); ic.width=200; ic.height=48; { const g2=ic.getContext('2d'); g2.scale(2,2); SEED=61; let x=1; while(x<98){ const w=2+Math.floor(rnd()*5), len=4+Math.floor(rnd()*rnd()*20);
      g2.fillStyle=black?'#2a3c58':'#b4dcf2'; g2.beginPath(); g2.moveTo(x,0); g2.lineTo(x+w,0); g2.lineTo(x+w/2,len); g2.closePath(); g2.fill();
      g2.fillStyle=black?'#cfe6ff':'#ffffff'; g2.fillRect(x+Math.floor(w/2)-1,0,1,Math.max(1,len-3)); g2.fillStyle=css(black?mix(a,W,.2):mix(a,W,.5)); g2.fillRect(x+Math.floor(w/2)-1,Math.max(0,len-2),1,1);
      x+=w+(rnd()<.35?1+Math.floor(rnd()*3):0); } }
  const sparks=px(48,64,(x,y)=>hash(x,y,81)<.01?[255,255,255]:null);
  return {back:url(c),frost:url(frost),ic:ic.toDataURL(),sparks:url(sparks)}; }); }

/* ══ BLACKOUT · a black hole tearing the card open: a faint team-colour event horizon, tendrils creeping out past the edges, ash drifting up ══ */
function voidArt(t,P,red){ return memo((red?'red':'void')+t+JSON.stringify(P),()=>{ const {A}=P, a=red?[200,20,30]:glow(A,.45,.8), W0=72,H0=76, cx=W0/2, cy=H0*.32;
  const hole=px(W0,H0,(x,y)=>{ const dx=(x-cx)/W0, dy=(y-cy)/W0, r=Math.hypot(dx,dy*1.15), an=Math.atan2(dy,dx);
    const sw=fbm(Math.cos(an+r*9)*r*6+3,Math.sin(an+r*9)*r*6+3,91,4); const ring=Math.exp(-Math.pow((r-.34)/.07,2));
    let v=ring*.9+(sw-.5)*.6*Math.min(1,r*3)+Math.max(0,r-.35)*.25; if(r<.22) v=Math.min(v,(r-.16)*4);
    return dith([[0,0,0],[4,3,6],mix([8,6,12],a,.2),mix([10,8,14],a,.45),mix(a,K,.25),a],v,x,y); });
  const tendril=(w,h,seed,out)=>{ const c=document.createElement('canvas'); c.width=w*2; c.height=h*2; const g=c.getContext('2d'); g.scale(2,2); SEED=seed; g.lineCap='round'; g.lineJoin='round';
    const x0=w*.06,x1=w*.94,y0=h*.04,y1=h*.96;
    const arm=(x,y,ang,len,wd,depth)=>{ let pts=[[x,y]]; for(let k=0;k<len;k++){ ang+=(rnd()-.5)*(out?.32:.5); x+=Math.cos(ang)*2.4; y+=Math.sin(ang)*2.4; pts.push([x,y]); }
      const path=(n)=>{ g.beginPath(); g.moveTo(...pts[0]); for(let i=1;i<Math.max(2,Math.floor(pts.length*n));i++) g.lineTo(...pts[i]); g.stroke(); };
      if(out){ g.shadowColor=css(mix(a,K,.3)); g.shadowBlur=4; g.strokeStyle=css(mix(a,K,.7)); g.lineWidth=wd*.45+.8; path(1); g.lineWidth=wd+.8; path(.4); g.shadowBlur=0; }
      g.strokeStyle=out?'#040306':'#000'; g.lineWidth=wd*.45; path(1); g.lineWidth=wd*.75; path(.66); g.lineWidth=wd; path(.33);
      g.shadowBlur=0; if(depth<2) for(let i=4;i<pts.length-3;i+=4+Math.floor(rnd()*5)) if(rnd()<.55) arm(pts[i][0],pts[i][1],ang+(rnd()<.5?-1:1)*(.7+rnd()*.7),Math.floor(len*.45),wd*.5,depth+1); };
    const N=out?22:12; for(let i=0;i<N;i++){ const side=i%4, f=.08+rnd()*.84; let x,y,ang;
      if(side===0){ x=x0+(x1-x0)*f; y=out?y0:0; ang=-Math.PI/2; } else if(side===1){ x=out?x1:w; y=y0+(y1-y0)*f; ang=0; } else if(side===2){ x=x0+(x1-x0)*f; y=out?y1:h; ang=Math.PI/2; } else { x=out?x0:0; y=y0+(y1-y0)*f; ang=Math.PI; }
      if(!out) ang+=Math.PI; arm(x,y,ang+(rnd()-.5)*.9,out?7+Math.floor(rnd()*7):10+Math.floor(rnd()*12),out?2.8:2.6,0); }
    return c.toDataURL(); };
  const ash=px(40,60,(x,y)=>hash(x,y,97)<.014?(hash(x,y,98)<.5?[200,196,190,200]:mix(a,W,.4).concat(200)):null);
  const fr=document.createElement('canvas'); fr.width=120; fr.height=168; { const g=fr.getContext('2d'); g.fillStyle='#050407'; g.fillRect(0,0,120,168); g.lineCap='round'; g.lineJoin='round'; cracks(g,120,168,16,'#000',css(mix(a,K,.15))); }
  return {hole:url(hole),tin:tendril(140,190,3,false),tout:tendril(150,206,17,true),ash:url(ash),frame:fr.toDataURL()}; }); }

/* base shiny: SNES-style dither gradient in the alt colour (from The Set's Dither Sky) */
/* Dec 31 (Dave): the same Arcade sky in his OTHER team colour, for Holo Depth's wave (purple for Luka) */
function ditherSky2(t){ return memo('dsky2'+t,()=>{ const B=hx(TC2[t]||'#ffffff'), A0=hx((TN[t]||[0,'#1d428a'])[1]), C=(lum(B)<30||Math.abs(lum(B)-lum(A0))<30)?mix(A0,W,.45):B, R=[mix(C,K,.82),mix(C,K,.6),mix(C,K,.32),glow(C,.48),glow(C,.64),glow(mix(C,W,.4),.82)];
  return url(px(48,64,(x,y)=>dith(R,Math.pow(y/64,1.15),x,y))); }); }
function ditherSky(t){ return memo('dsky'+t,()=>{ const {A}=teamPal(t), R=[mix(A,K,.82),mix(A,K,.6),mix(A,K,.32),glow(A,.48),glow(A,.64),glow(mix(A,W,.4),.82)];
  return url(px(48,64,(x,y)=>dith(R,Math.pow(y/64,1.15),x,y))); }); }
/* gentle pixel snow (Ice overlay): 1–2 px flakes, tiled and drifting down */
const SNOW=memo('snow',()=>url(px(64,64,(x,y)=>{ const h=hash(x,y,313); return h<.006?[255,255,255,235]:h<.012?[220,236,255,170]:null; })));
const SNOW2=memo('snow2',()=>url(px(48,48,(x,y)=>{ const h=hash(x,y,331); return h<.008?[255,255,255,200]:null; })));
/* blackout overlay: a few dim motes of dust drifting up */
const DUST=memo('dust',()=>url(px(64,96,(x,y)=>{ const h=hash(x,y,557); return h<.004?[120,116,128,150]:h<.007?[70,68,78,130]:null; })));
/* diamond twinkles (Gold / Platinum overlay): each one flashes at its own tilt angle, on the gold around him, never over him */
const TWK=[[8,10,.12],[90,7,.3],[5,46,.45],[94,38,.62],[7,80,.78],[93,74,.9],[20,92,.2],[78,93,.55],[50,3,.7],[52,95,.38]];
const twinkles=()=>TWK.map(([x,y,a])=>`<i class="twk" style="left:${x}%;top:${y}%;--a:${a}"></i>`).join('');
/* ══ FIRE · STAINED GLASS (Dec 15, Dave): Fire's moving pixel fire is replaced by a still stained-glass window of fire.
   Same Fire border and name plate, embers stay as the overlay. The flames are cut from glass in the team's colours:
   primary for the outer flame, secondary for the hot core (ALT swaps them), on deep tinted glass, joined by black lead.
   Five ways to cut the glass:
     shard  · CATHEDRAL   irregular glass shards, flames built from many pieces
     ribbon · TIFFANY     long flowing flame tongues, each band its own piece of glass
     rose   · ROSE WINDOW a round rose window behind him, flame petals radiating out
     tile   · MOSAIC      small square tiles, like a pixel mosaic
     lancet · LANCETS     tall gothic arched panes side by side, the fire rising through them ══ */
const FG_W=210, FG_H=228;
// Flame tongues as shapes: level 0 = background glass, 1 = outer flame (primary) … 4 = white-hot heart (secondary, lightened).
// Tongues are tallest at the sides so they frame him; each has a fat belly, a pointed tip and a lean.
const FG_TG=[[.05,.96,.13],[.19,.78,.12],[.33,.58,.11],[.5,.47,.13],[.67,.6,.11],[.81,.8,.12],[.95,.97,.13],[.27,.36,.08],[.73,.38,.08]];
function fgLevel(x,y,seed){ const u=x/FG_W, v=1-y/FG_H; let lv=0;
  for(let i=0;i<FG_TG.length;i++){ let [cx,h,w]=FG_TG[i]; cx+=(hash(i,1,seed)-.5)*.035; h*=.93+hash(i,2,seed)*.1;
    for(let L=1;L<=4;L++){ const hh=h*(1-(L-1)*.2), ww=w*(1-(L-1)*.24); if(v>hh) break; const p=v/hh, sway=Math.sin(p*3.2+i*1.7)*.045*p*(1+i%2);
      const half=ww*Math.pow(1-p,.7)*(1+.4*Math.sin(Math.min(1,p*1.3)*3.14)); if(Math.abs(u-cx-sway)<half) lv=Math.max(lv,L); else break; } }
  const bed=v<.09?3:v<.15?2:v<.2?1:0; return Math.max(lv,bed); }
function fgCells(v,seed){ const id=new Int32Array(FG_W*FG_H);
  if(v==='tile'){ const S=8; for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++) id[y*FG_W+x]=Math.floor(x/S)+Math.floor(y/S)*1000; return id; }
  if(v==='ribbon'){ for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++) id[y*FG_W+x]=Math.floor((y+Math.sin(x*.05)*9)/46)*100+Math.floor((x+Math.sin(y*.04)*12)/70); return id; }
  if(v==='rose'){ const cx=FG_W/2, cy=FG_H*.4; for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++){ const dx=x-cx, dy=y-cy, r=Math.hypot(dx,dy), a=(Math.atan2(dy,dx)+Math.PI)/(2*Math.PI);
      const ring=r<16?0:r<36?1:r<60?2:r<88?3:r<118?4:5, secs=[1,8,16,24,32,40][ring]; id[y*FG_W+x]=ring*100+Math.floor((a+ring*.04)*secs); } return id; }
  if(v==='lancet'){ const n=5, pw=FG_W/n; for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++){ const col=Math.floor(x/pw), lx=(x-col*pw)/pw-.5, top=FG_H*.14-Math.sqrt(Math.max(0,.25-lx*lx))*FG_H*.2;
      id[y*FG_W+x]= (y<top||Math.abs(lx)>.44)? -1 : col*100+Math.floor((y+Math.sin(x*.08+col)*5)/30); } return id; }
  const S=19, seeds=[]; for(let gy=-1;gy<FG_H/S+1;gy++) for(let gx=-1;gx<FG_W/S+1;gx++) seeds.push([gx*S+hash(gx,gy,seed+5)*S, gy*S+hash(gx,gy,seed+9)*S]);
  for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++){ let bi=0,bd=1e9; for(let i=0;i<seeds.length;i++){ const dx=seeds[i][0]-x, dy=seeds[i][1]-y; if(dx*dx>4*S*S||dy*dy>4*S*S) continue; const d=dx*dx+dy*dy; if(d<bd){bd=d;bi=i;} } id[y*FG_W+x]=bi; }
  return id; }
/* CATHEDRAL v2 (Dec 15, from Dave's references): the fire is a bundle of long, wavy, overlapping flame ribbons, each its own
   piece of glass in one flat colour (primary, lit primary, secondary, pale secondary, deep primary), outlined in lead, a few
   cut once across; tips lean and curl. Behind: dark cathedral glass in angular shards, a few accent shards in the team's
   second colour and tiny mirror squares catching the light. */
function fgRibbons(seed){ const R=[], n=17;
  for(let i=0;i<n;i++){ const r=k=>hash(i,k,seed);
    const cx=.04+.92*((i+r(1)*.8)/n), side=Math.abs(cx-.5)*2;
    R.push({cx, h:.42+side*.42+r(2)*.2, w:.035+r(3)*.045, amp:.05+r(4)*.09, fr:1.6+r(5)*1.6, ph:r(6)*6.3, z:r(7), cut:r(8)<.45?.3+r(9)*.4:-1, col:Math.floor(r(10)*5)}); }
  return R.sort((a,b)=>a.z-b.z); }   // back to front
function fgRibbonAt(R,x,y){ const u=x/FG_W, v=1-y/FG_H+.02;
  for(let i=R.length-1;i>=0;i--){ const T=R[i]; if(v<0||v>T.h) continue; const p=v/T.h;
    const c=T.cx+Math.sin(p*T.fr*3.14+T.ph)*T.amp*Math.pow(p,1.2)+ (p>.75?(p-.75)*.25*(T.ph>3.14?1:-1):0);   // sway grows upward, tip curls over
    const half=T.w*(.55+.75*Math.sin(Math.min(1,p*1.25)*3.14)*.6+.25*(1-p))*Math.pow(1-p,.55);
    if(Math.abs(u-c)<half) return [i, T.cut>0&&p>T.cut+((u-c)/half)*.07*(T.ph>3.14?1:-1)?1:0]; }   // the seam runs on a slant, like a cut piece
  return null; }
function fireGlassCathedral(t,alt){
  let {A,B}=teamPal(t); if(alt) [A,B]=[B,A]; const seed=7+t.charCodeAt(0)+(t.charCodeAt(1)||0), R=fgRibbons(seed), N=FG_W*FG_H;
  // background shards: sparse Voronoi, stretched so pieces look angular and long
  const S=26, seeds=[]; for(let gy=-1;gy<FG_H/S+1;gy++) for(let gx=-1;gx<FG_W/S+1;gx++) seeds.push([gx*S+hash(gx,gy,seed+5)*S, gy*S+hash(gx,gy,seed+9)*S]);
  const key=new Int32Array(N), ribbon=new Int16Array(N).fill(-1);
  for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++){ const i=y*FG_W+x, hit=fgRibbonAt(R,x,y);
    if(hit){ ribbon[i]=hit[0]; key[i]=100000+hit[0]*2+hit[1]; continue; }
    let bi=0,bd=1e9; for(let k=0;k<seeds.length;k++){ const dx=(seeds[k][0]-x)*1.35, dy=seeds[k][1]-y; if(dx*dx>9*S*S||dy*dy>9*S*S) continue; const d=dx*dx+dy*dy+Math.abs(dx*dy)*.6; if(d<bd){bd=d;bi=k;} } key[i]=bi; }
  const flame=[A, glow(A,.6), B, mix(B,W,.45), mix(A,K,.3)];
  const bgc=[mix(A,K,.86),[14,12,16],mix(mix(A,B,.2),K,.8)], acc=mix(B,K,.25);
  const cv=document.createElement('canvas'); cv.width=FG_W; cv.height=FG_H; const g=cv.getContext('2d'), im=g.createImageData(FG_W,FG_H), D=im.data;
  for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++){ const i=y*FG_W+x, o=i*4, k=key[i];
    let lead=false; for(let d=1;d<=2&&!lead;d++){ if(x>=d&&key[i-d]!==k) lead=true; if(y>=d&&key[i-d*FG_W]!==k) lead=true; }
    if(lead){ const sh=18+hash(x,y,1)*10; D[o]=sh;D[o+1]=sh;D[o+2]=sh+4;D[o+3]=255; continue; }
    let base, tex;
    if(ribbon[i]>=0){ const T=R[ribbon[i]], half=k%2; base=flame[(T.col+half*2)%5];
      tex=1+(fbm(x/9,y/5,k%97,2)-.5)*.34+(hash(x,y,3)-.5)*.05+ (1-y/FG_H)*.12; }   // streaky glass, a touch brighter low down
    else { const h=hash(k,4,seed); base = h<.1? acc : bgc[Math.floor(hash(k,6,seed)*3)];
      tex=1+(fbm(x/5,y/12,k%89,2)-.5)*.6; }                                    // wavy reflections in the dark glass
    for(let q=0;q<3;q++) D[o+q]=Math.max(0,Math.min(255,base[q]*tex)); D[o+3]=255; }
  // tiny mirror squares scattered in the dark glass
  for(let m=0;m<16;m++){ const mx=Math.floor(hash(m,1,seed+3)*(FG_W-6)), my=Math.floor(hash(m,2,seed+3)*FG_H*.8); if(ribbon[my*FG_W+mx]>=0||ribbon[(my+4)*FG_W+mx+4]>=0) continue;
    for(let yy=0;yy<5;yy++) for(let xx=0;xx<5;xx++){ const o=((my+yy)*FG_W+mx+xx)*4, edge=xx===0||yy===0||xx===4||yy===4, c=edge?30:200+((xx+yy)%3)*18; D[o]=c;D[o+1]=c;D[o+2]=c+6; } }
  g.putImageData(im,0,0); return cv.toDataURL(); }
/* ══ FIRE AS A MATERIAL (Dec 15): flame shapes get hidden behind the portrait, so these read as "fire" from any corner ══ */
const FGW=FG_W, FGH=FG_H;
function fgVor(x,y,S,seed,stretch=1){ // F1/F2/F3 distances + nearest cell id on a jittered grid (cell size S)
  const gx=Math.floor(x/S), gy=Math.floor(y/S); let d1=1e9,d2=1e9,d3=1e9,id=0;
  for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++){ const cx=gx+i, cy=gy+j, px=(cx+hash(cx,cy,seed))*S, py=(cy+hash(cx,cy,seed+1))*S, dx=(px-x)*stretch, dy=py-y, d=Math.sqrt(dx*dx+dy*dy);
    if(d<d1){ d3=d2; d2=d1; d1=d; id=cx*1000+cy; } else if(d<d2){ d3=d2; d2=d; } else if(d<d3) d3=d; }
  return [d1,d2,id,d3]; }
const heatCol=(A,B,h)=>{ // 0 = dark … 1 = white-hot, through the primary then the secondary
  const st=[[0,mix(A,K,.92)],[.25,mix(A,K,.55)],[.45,A],[.62,glow(A,.6)],[.78,B],[.9,mix(B,W,.55)],[1,mix(B,W,.9)]];
  for(let i=1;i<st.length;i++) if(h<=st[i][0]){ const k=(h-st[i-1][0])/(st[i][0]-st[i-1][0]); return mix(st[i-1][1],st[i][1],k); } return st[st.length-1][1]; };
function fgImg(fn){ const cv=document.createElement('canvas'); cv.width=FGW; cv.height=FGH; const g=cv.getContext('2d'), im=g.createImageData(FGW,FGH), D=im.data;
  for(let y=0;y<FGH;y++) for(let x=0;x<FGW;x++){ const c=fn(x,y), o=(y*FGW+x)*4; D[o]=Math.max(0,Math.min(255,c[0]));D[o+1]=Math.max(0,Math.min(255,c[1]));D[o+2]=Math.max(0,Math.min(255,c[2]));D[o+3]=255; }
  g.putImageData(im,0,0); return cv.toDataURL(); }
// 1 · MOLTEN: rounded plates of cooling lava crust (not shards) floating on glowing rivers of molten rock; the rivers widen and
//     brighten toward the bottom, where it's mostly molten with a few plates.
function fireMolten(t,alt){ let {A,B}=teamPal(t); if(alt) [A,B]=[B,A]; const seed=11+t.charCodeAt(0);
  return fgImg((x,y)=>{ const v=y/FGH, wx=x+(fbm(x/40,y/40,seed,3)-.5)*26, wy=y+(fbm(x/40,y/40,seed+7,3)-.5)*26;   // warped, so the seams curve
    const [d1,d2,id,d3]=fgVor(wx,wy,30,seed), e2=d2-d1, e3=d3-d1, edge=2*e2*e3/(e2+e3+.001)-1.5, w=2.2+Math.pow(v,2.2)*16;   // harmonic blend rounds the plate corners                              // seam width grows downward
    if(edge<w){ const k=1-edge/w, h=.5+.5*k*k+v*.12+(fbm(x/9,y/9,seed+3,2)-.5)*.2; return heatCol(A,B,Math.min(1,h)); }
    const rim=Math.max(0,1-(edge-w)/7)*(.45+v*.4), crust=mix(mix(A,K,.9),[28,24,26],.5), tex=.75+fbm(x/5,y/5,id%97,3)*.55;   // dark crust, glowing rim
    return mix(crust.map(q=>q*tex), heatCol(A,B,.5), rim*.55); }); }
// 2 · EMBER BED: no flames drawn. Smoky glass that glows hotter toward the bottom, heat shimmer rising, a bank of glowing coals along the base.
function fireEmbers(t,alt){ let {A,B}=teamPal(t); if(alt) [A,B]=[B,A]; const seed=21+t.charCodeAt(0);
  return fgImg((x,y)=>{ const v=y/FGH, u=x/FGW;
    const top=.52+(fbm(u*3,0,seed+4,3)-.5)*.14;   // at shoulder height, so the coals show either side of him                                                 // ragged top of the coal bank
    const streak=fbm(x/14,y/70+fbm(x/30,y/30,seed+2,2)*.8,seed,4);                              // heat shimmer: tall soft wisps
    let heat=Math.pow(Math.max(0,(v-.05)/(top-.05)),2.2)*.62+(streak-.5)*.3*v;
    let c=heatCol(A,B,Math.max(0,Math.min(.72,heat)));
    const smoke=fbm(x/34,y/20,seed+5,4); c=mix(c,[6,6,8],Math.max(0,smoke-.42)*(1-v)*1.4);       // smoke drifting up top
    if(v>top-.02){ const [d1,d2,id]=fgVor(x+(fbm(x/12,y/12,seed+6,2)-.5)*8,y*1.2,15,seed+9), depth=Math.min(1,(v-top)/(1-top)), gap=d2-d1;
      const fire=heatCol(A,B,Math.min(1,.62+depth*.4));                                          // the fire showing between the coals
      const crust=mix(mix(A,K,.82),[22,18,20],.4).map(q=>q*(.8+fbm(x/4,y/4,id%89,2)*.5));
      const speck=Math.pow(Math.max(0,fbm(x/3,y/3,id%53+7,2)-.58)*3.2,1.4)*(.4+depth);           // embers glinting on the lumps
      const lump=mix(mix(crust,heatCol(A,B,.55+hash(id,2,seed)*.3),Math.min(1,speck)), fire, Math.max(0,1-gap/(3+depth*5)));  // gaps glow, wider and hotter lower down
      const k=Math.min(1,(v-top+.02)/.04); c=mix(c,lump,k); }
    return c; }); }
// 3 · FIRE-LIT GLASS: plain stained-glass shards with lead, no flame shapes; the glass is lit from a fire below it, white-hot at the
//     bottom through the team colours to near-black at the top.
function fireLitGlass(t,alt){ let {A,B}=teamPal(t); if(alt) [A,B]=[B,A]; const seed=31+t.charCodeAt(0);
  const S=24, key=new Int32Array(FGW*FGH), hv=new Map();
  for(let y=0;y<FGH;y++) for(let x=0;x<FGW;x++){ const [d1,d2,id]=fgVor(x,y,S,seed,1.3); key[y*FGW+x]=id; if(!hv.has(id)) hv.set(id,[0,0,0]); const h=hv.get(id); h[0]+=y; h[1]++; h[2]+=x; }
  return fgImg((x,y)=>{ const i=y*FGW+x, k=key[i];
    for(let d=1;d<=2;d++){ if((x>=d&&key[i-d]!==k)||(y>=d&&key[i-d*FGW]!==k)) { const s2=18+hash(x,y,1)*10; return [s2,s2,s2+4]; } }
    const [sy,n,sx]=hv.get(k), v=Math.min(1,sy/n/FGH*1.4), cx=sx/n, tongue=(fbm(cx/FGW*4,0,seed+8,3)-.5)*.5+Math.sin(cx/FGW*Math.PI*3+seed)*.1, h=Math.pow(Math.min(1,v+tongue*v),1.6)*1.05-.05+(hash(k,5,seed)-.5)*.18;
    const base=heatCol(A,B,Math.max(0,Math.min(1,h))), tex=1+(fbm(x/6,y/6,k%97,2)-.5)*.32+(hash(x,y,3)-.5)*.05; return base.map(q=>q*tex); }); }
function fireGlass(t,v,alt){ if(v==='magma') return memo('fm'+(alt?'a':'')+t,()=>fireMolten(t,alt)); if(v==='embers') return memo('fe'+(alt?'a':'')+t,()=>fireEmbers(t,alt)); if(v==='litglass') return memo('fl'+(alt?'a':'')+t,()=>fireLitGlass(t,alt));
  if(v==='shard') return memo('fglass3'+(alt?'a':'')+t,()=>fireGlassCathedral(t,alt)); return memo('fglass2'+v+(alt?'a':'')+t,()=>{
  let {A,B}=teamPal(t); if(alt) [A,B]=[B,A]; const seed=7+t.charCodeAt(0)+(t.charCodeAt(1)||0);
  const cell=fgCells(v,seed), N=FG_W*FG_H, lv=new Uint8Array(N);
  for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++) lv[y*FG_W+x]=fgLevel(x,y,seed);
  const bg=[mix(A,K,.8), mix(mix(A,B,.25),K,.86), mix(A,K,.7)], fl=[null, A, glow(A,.62), B, mix(B,W,.6)];   // no muddy blend of the two colours: primary, lit primary, secondary, white-hot secondary
  const cv=document.createElement('canvas'); cv.width=FG_W; cv.height=FG_H; const g=cv.getContext('2d'), im=g.createImageData(FG_W,FG_H), D=im.data;
  const key=i=>cell[i]<0?-1:cell[i]*8+lv[i];
  for(let y=0;y<FG_H;y++) for(let x=0;x<FG_W;x++){ const i=y*FG_W+x, o=i*4, k=key(i);
    if(k<0){ D[o]=12;D[o+1]=10;D[o+2]=14;D[o+3]=255; continue; }
    const thick=v==='tile'?1:2; let lead=false; for(let d=1;d<=thick&&!lead;d++){ if(x>=d&&key(i-d)!==k) lead=true; if(y>=d&&key(i-d*FG_W)!==k) lead=true; }
    if(lead){ const sh=20+hash(x,y,1)*12; D[o]=sh;D[o+1]=sh;D[o+2]=sh+5;D[o+3]=255; continue; }
    const L=lv[i], base= L? fl[L] : bg[Math.floor(hash(cell[i],6,seed)*3)], j=1+(hash(cell[i]*8+L,3,seed)-.5)*.16;
    const tex=1+(fbm(x/6,y/6,(cell[i]*8+L)%97,2)-.5)*.3+(hash(x,y,7)-.5)*.05, lit=1+.3*Math.max(0,1-Math.hypot(x/FG_W-.5,y/FG_H-.55)*1.8);
    for(let q=0;q<3;q++) D[o+q]=Math.max(0,Math.min(255,base[q]*j*tex*lit)); D[o+3]=255; }
  g.putImageData(im,0,0); return cv.toDataURL(); }); }
const FG_VARS=[['magma','MOLTEN','Rounded plates of cooling lava crust floating on glowing rivers of molten rock, the rivers widening and brightening toward the bottom. Curved and flowing, nothing like Ice\'s sharp shards.'],
 ['embers','EMBER BED','No flames drawn: smoky glass that glows hotter toward the bottom, heat shimmer rising, and a bank of glowing coals along the base.'],
 ['litglass','FIRE-LIT GLASS','Plain stained-glass shards with lead, no flame shapes, lit by a fire below: white-hot at the bottom through his team colours to near-black at the top.']];
/* ══ GLASS (Dec 15 idea): the whole card is leaded stained glass in his team colours. Original emblems only (no team logos).
   Each build also makes three "glint" masks (a third of the panes each), so different panes light up as the card tilts. ══ */
const GW=420, GH=456;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function glassBuild(t,alt,region,o={}){ let {A,B}=teamPal(t); if(alt) [A,B]=[B,A]; const seed=41+t.charCodeAt(0), sc=o.res||1, W=Math.round(GW*sc), H=Math.round(GH*sc);
  const id=new Int32Array(W*H), col=[];
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const r=region(x/W,y/H,A,B);
    let k=r[0]*4096; if(r[2]){ const [, , vid]=fgVor(x,y,r[2]*sc*(o.sub||1),seed+r[0]); k+=((vid%4096)+4096)%4096; } id[y*W+x]=k; col[k]=col[k]||r[1]; }
  return glassRender(id,col,W,H,seed,o); }
function glassRender(id,col,W,H,seed,o){ const lead=o.lead||3, pix=!!o.pix, isLead=new Uint8Array(W*H);
  const img=fgImgWH(W,H,(x,y)=>{ const i=y*W+x, k=id[i];
    const LC=o.leadCol;
    if(k===1){ isLead[i]=1; return LC||[34,32,36]; }
    for(let d=1;d<=lead;d++){ if((x>=d&&id[i-d]!==k)||(y>=d&&id[i-d*W]!==k)){ isLead[i]=1; const hi=(d===1&&!pix)?14:0; return LC?LC.map(c=>c*(d===1?1.15:.85)):[26+hi,24+hi,28+hi]; } }
    const v=hash(k,7,seed);
    if(pix){ // 16-bit: flat panes, a 1px bevel, light stepped in bands with ordered dithering
      const bev=(x>0&&id[i-1]!==k)||(y>0&&id[i-W]!==k)?1.25:(x<W-1&&id[i+1]!==k)||(y<H-1&&id[i+W]!==k)?.72:1;
      const L=1.1-Math.hypot(x/W-.5,y/H-.32)*.6, q=Math.floor(L*4+BAYER[(y%4)*4+x%4]/16)/4;
      return col[k].map(c=>Math.round(c*(.85+Math.round(v*2)/2*.25)*q*bev/12)*12); }
    const tex=1+(fbm(x/9,y/9,(k%97)+seed,3)-.5)*.28+(hash(x,y,5)-.5)*.04, light=(o.light??1)?1.08-Math.hypot(x/W-.5,y/H-.32)*.55:1;
    const out=col[k].map(q=>q*(.82+v*.32)*tex*light); return o.tone?o.tone(out,v,k):out; });
  const masks=[0,1,2].map(g=>{ const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const c=cv.getContext('2d'), im=c.createImageData(W,H), D=im.data;
    for(let i=0;i<W*H;i++){ const k=id[i]; if(isLead[i]||(o.ring&&!o.ring(i%W,(i/W)|0))) continue; if(Math.floor(hash(k,11,seed)*3)===g){ D[i*4]=D[i*4+1]=D[i*4+2]=255; D[i*4+3]=255; } }
    c.putImageData(im,0,0); return cv.toDataURL(); });
  return {img,masks}; }
function fgImgWH(W,H,fn){ const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d'), im=g.createImageData(W,H), D=im.data;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const c=fn(x,y), o=(y*W+x)*4; D[o]=Math.max(0,Math.min(255,c[0]));D[o+1]=Math.max(0,Math.min(255,c[1]));D[o+2]=Math.max(0,Math.min(255,c[2]));D[o+3]=255; }
  g.putImageData(im,0,0); return cv.toDataURL(); }
const dk=(c,k)=>mix(c,K,k), lt=(c,k)=>mix(c,W,k);
const quarry=(u,v,A,B)=>{ const a=(u*7+v*6.4), b=(u*7-v*6.4), ia=Math.floor(a), ib=Math.floor(b); return [900+((ia*31+ib)&255), (ia+ib)%2?dk(A,.55):dk(mix(A,B,.3),.62), 0]; };
const GL_VARS=[
 ['rose','ROSE WINDOW','A round rose window behind his head like a halo: petals in his primary and secondary colours radiating out, set in a lattice of darker glass.',
  (u,v,A,B)=>{ const dx=(u-.5)*1.0, dy=(v-.34)*1.09, r=Math.hypot(dx,dy), an=(Math.atan2(dy,dx)/Math.PI/2+1)%1;
    if(r<.1) return [1,lt(B,.35),0];
    if(r<.22){ const s=Math.floor(an*12); return [10+s, s%2?A:lt(A,.25),0]; }
    if(r<.36){ const s=Math.floor(an*24+.5)%24, petal=Math.abs(((an*24+.5)%1)-.5)*2; return petal<.8?[40+s, s%2?B:lt(B,.15),0]:[70+s, dk(A,.3),0]; }
    if(r<.42){ const s=Math.floor(an*36); return [100+s, s%2?lt(A,.1):dk(B,.2),0]; }
    if(r<.46) return [150+Math.floor(an*48), dk(A,.45),0];
    return quarry(u,v,A,B); }],
 ['ball','BASKETBALL','A huge basketball in glass sitting behind his head like a halo, cut along its black seams: panels in his primary colour, his secondary colour in the glass around it.',
  (u,v,A,B)=>{ const cx=.5, cy=.36, R=.46, dx=(u-cx)/R, dy=(v-cy)/R*1.09, r=Math.hypot(dx,dy);
    if(r>1.06) return [800, dk(B,.3), 34];
    if(r>1) return [700, [30,28,32], 0];                                                   // heavy rim
    const side=.55+dy*dy*.42, sc=Math.abs(Math.abs(dx)-side);                               // the two curved side seams
    if(Math.abs(dx)<.035||Math.abs(dy)<.035||sc<.035) return [600,[24,22,26],0];             // seams = thick black lead
    const q=(dx<0?0:1)+(dy<0?0:2)+(Math.abs(dx)>side?4:0);
    return [10+q, [lt(A,.18),lt(A,.08),A,dk(A,.1),lt(A,.3),lt(A,.22),lt(A,.1),A][q], 60]; }],
 ['court','HALF COURT','Seen from above: the key, the free-throw circle and the three-point arc as bright glass lines, so he stands in the paint. Paint in his secondary colour, the floor in his primary.',
  (u,v,A,B)=>{ const x=(u-.5), y=v*1.09, LN=lt(mix(A,B,.2),.75), w=.018;
    const arc=Math.hypot(x,y-1.0), ft=Math.hypot(x,y-.52);
    if(Math.abs(arc-.6)<w && y<1.0) return [500, LN, 0];                                     // three-point arc
    if(Math.abs(ft-.16)<w && y<.52) return [501, LN, 0];                                     // free-throw circle (top half)
    if(y>.52 && Math.abs(Math.abs(x)-.17)<w) return [502, LN, 0];                            // lane lines
    if(Math.abs(y-.52)<w && Math.abs(x)<.17) return [503, LN, 0];                            // free-throw line
    if(Math.abs(y-.06)<w) return [504, LN, 0];                                              // half-court line
    if(Math.abs(Math.hypot(x,y-.06)-.16)<w && y>.06) return [505, LN, 0];                    // centre circle
    if(Math.abs(x)<.17 && y>.52) return [1, B, 44];
    if(ft<.16) return [2, lt(B,.15), 0];
    if(arc<.6) return [3, A, 50];
    return [4, dk(A,.45), 50]; }],
 ['harle','HARLEQUIN','Simple diamond panes alternating his two colours, brightest right behind him and fading darker to the edges. The calmest option.',
  (u,v,A,B)=>{ const a=u*5+v*4.6, b=u*5-v*4.6, ia=Math.floor(a), ib=Math.floor(b), r=Math.hypot(u-.5,v-.34); const c=(ia+ib)%2?A:B; return [((ia+50)*200+ib+50), mix(lt(c,.08),dk(c,.6),Math.min(1,r*1.3)),0]; }]];
// looks: 'ball' (standard), 'big' (fewer, bigger pieces), 'b16' (16-bit: low-res pixels, flat dithered panes)
const GL_LOOK={std:{}, big:{sub:2.1,fsub:2}, b16:{res:1/4,sub:1.5,lead:1,pix:1,fsub:1.1,fres:1/2.5}};
/* Dec 18 · ideas for the Mosaic shiny (Dave: too close to the regular). Same ball window, a different kind of glass. */
const glum=c=>c[0]*.3+c[1]*.59+c[2]*.11;
GL_LOOK.night={sub:2.1,fsub:2,light:0,tone:(c,v)=>v>.78?c.map(q=>Math.min(255,q*1.7+30)):c.map(q=>q*.26)};                       // NIGHT WINDOW: lit from behind at night
GL_LOOK.etched={sub:2.1,fsub:2,leadCol:null,tone:(c,v)=>{ const l=glum(c); return [1,1,1].map((_,j)=>Math.min(255,212+l*.12+v*18+(c[j]-l)*.12)); }};   // ETCHED: frosted white glass, colour only in the lead
GL_LOOK.jewel={sub:2.1,fsub:2,leadCol:[196,150,52],tone:(c,v)=>{ const l=glum(c); return c.map(q=>Math.max(0,Math.min(255,l+(q-l)*1.9)*.92)); }};  // CATHEDRAL: gold leading, jewel-deep panes
function glassArt(t,v,alt,look='std'){ return memo('gl'+v+look+(alt?'a':'')+t,()=>{ const d=GL_VARS.find(q=>q[0]===v); let L=GL_LOOK[look]; if(look==='etched'){ const {A}=teamPal(t); L={...L,leadCol:glow(A,.34,.85)}; } return glassBuild(t,alt,d[3],L); }); }
function glassFrame(t,alt,look='std'){ return memo('glf'+look+(alt?'a':'')+t,()=>{ let {A,B}=teamPal(t); if(alt) [A,B]=[B,A]; const L=GL_LOOK[look], fr=L.fres||1, W=Math.round(200*fr),H=Math.round(280*fr), seed=61+t.charCodeAt(0), id=new Int32Array(W*H), col=[];
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const e=Math.min(x,y,W-1-x,H-1-y); let k, c;
    /* Dec 25 (Dave): no dark band at the very edge; the glass runs right to it */ if(false && e<Math.max(1,Math.round(3*fr))){ k=1; c=[34,32,36]; } else { const [, , vid]=fgVor(x,y,16*fr*(L.fsub||1),seed); k=10+(((vid%4096)+4096)%4096); c=hash(vid,3,seed)>.5?lt(A,.18):lt(B,.1); if(hash(vid,4,seed)>.8) c=lt(mix(A,B,.5),.55); }
    id[y*W+x]=k; col[k]=col[k]||c; }
  const ring=(x,y)=>Math.min(x,y,W-1-x)<W*.06||H-1-y<W*.06;                          // only the border panes glint (the middle is under his picture)
  return glassRender(id,col,W,H,seed,{lead:L.pix?1:2,pix:L.pix,light:0,ring}); }); }
const glassDes=(v,alt,look='std')=>{ const f=P=>{ const G=glassArt(P.t,v,alt,look), F=glassFrame(P.t,alt,look), g=(m,c)=>`<i class="gsh ${c}" style="--m:url(${m})"></i>`;
    return {cls:'th th-glass'+(look==='b16'?' th-g16':''), vars:`--glFr:url(${F.img})`, art:L('glart',G.img)+g(G.masks[0],'gs0')+g(G.masks[1],'gs1')+g(G.masks[2],'gs2'),
      over:`<div class="gfr">${g(F.masks[0],'gs0')+g(F.masks[1],'gs1')+g(F.masks[2],'gs2')}</div>`}; }; if(alt) f._alt=false; return f; };
const fireGlassDes=(v,alt)=>{ const f=P=>{ const Z=fireBack(P.t,P.p); return {cls:'th th-fire th-fb fb3 fbs th-fglass', art:L('fglass',fireGlass(P.t,v,alt)), top:L('eL',Z.eL)+L('eR',Z.eR)}; }; if(alt) f._alt=false; return f; };
/* ══ INK · MARBLED (Dec 17, Dave picked Marbled): suminagashi, rings of ink dropped on water at the corners, pushed into
   each other and combed into waves. Nothing behind his head. Still (a live tilting pool was tried and dropped).
   Three colour schemes, each with a ✦ shiny:
     classic · CLASSIC   black ink on cream, black frame        ✦ dark team-colour ink, dark team-colour frame
     swap    · SWAPPED   black ink on cream, team-colour frame  ✦ team-colour ink, black frame
     inverse · INVERSE   black pool with team-colour streaks, black plate, dark lettering   ✦ same with the secondary colour */
const IKW=240, IKH=256, PAPER=[238,232,218], INKBLK=[14,13,16];
const sstep=(a,b,x)=>{ const k=Math.max(0,Math.min(1,(x-a)/(b-a))); return k*k*(3-2*k); };
/* the marbling itself, at 2× (one per team): 0 = water/paper, .42 = diluted ink, 1 = ink */
function marbleD(t){ return memo('mD'+t,()=>{ const ss=2, W=IKW*ss, H=IKH*ss, D=new Float32Array(W*H); SEED=501+((String(t||'')+'XX').charCodeAt(1)||7);   // (a player with no team has t='': keep the seed a number)
  const C=[[.06,.1],[.94,.18],[.1,.88],[.9,.86],[.5,1.06],[.5,-.08],[-.06,.5],[1.06,.52]], drops=[];
  C.forEach(([cu,cv],ci)=>{ const n=26+(ci%3)*4; for(let k=0;k<n;k++) drops.push({x:(cu+(rnd()-.5)*.02)*W,y:(cv+(rnd()-.5)*.02)*H,r:(.06+rnd()*.045)*W*(ci>3?.85:1),c:k%4}); });
  for(let i=drops.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); if((i^j)&1){ const tmp=drops[i]; drops[i]=drops[j]; drops[j]=tmp; } }
  const tone=[1,0,.42,0];
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    let px=x+Math.sin(y/H*Math.PI*4.2)*W*.05+Math.sin(y/H*Math.PI*11)*W*.008, py=y+Math.sin(x/W*Math.PI*2.6+1)*H*.04, v=0;
    for(let k=drops.length-1;k>=0;k--){ const d=drops[k], dx=px-d.x, dy=py-d.y, r2=dx*dx+dy*dy;
      if(r2<d.r*d.r){ v=tone[d.c]; break; } const f=Math.sqrt(1-d.r*d.r/r2); px=d.x+dx*f; py=d.y+dy*f; }
    D[y*W+x]=v; }
  return D; }); }
const FIBRE=memo('fibre',()=>{ const F=new Float32Array(IKW*IKH); for(let y=0;y<IKH;y++) for(let x=0;x<IKW;x++) F[y*IKW+x]=(hash(x>>1,y,7)-.5)*7+(vn(x*.06,y*.5,9)-.5)*9; return F; });
/* colours for a scheme: [water, ink, frame/plate] */
function inkScheme(t,v,alt){ const {A,B}=teamPal(t), dark=glow(A,.11,.7), team=glow(A,.36,.85);
  // secondary colour for the Inverse shiny; if it's the same hue as the primary (Philly's two blues), use the team's shiny colour instead
  const hA=hsl(A), hB=hsl(B), dh=Math.min(Math.abs(hA[0]-hB[0]),1-Math.abs(hA[0]-hB[0])), B2=(dh<.06&&hB[1]>.12)||hB[1]<.08&&TALT[t]?hx(TALT[t]):B, team2=glow(B2,.46,.85);
  if(v==='swap') return alt?{w:PAPER,i:dark,f:INKBLK}:{w:PAPER,i:INKBLK,f:dark};
  if(v==='inverse') return alt?{w:team2,i:[12,12,15],f:INKBLK,pl:INKBLK}:{w:[12,12,15],i:team,f:INKBLK,pl:INKBLK};   // ✦ shiny: flipped again, a secondary-colour pool with black streaks
  return alt?{w:PAPER,i:dark,f:dark}:{w:PAPER,i:INKBLK,f:INKBLK}; }
function marblePal(C){ return [C.w, mix(C.w,C.i,.42), C.i]; }
const toneIx=v=>v>.7?2:v>.2?1:0;
/* the pattern continued under the name plate (mirrored at the bottom edge, so it flows on), blurred by CSS into frosted glass */
function marblePlate(t,v,alt){ return memo('mP'+v+(alt?'a':'')+t,()=>{ const D=marbleD(t), P=marblePal(inkScheme(t,v,alt)), W2=IKW*2, H2=IKH*2, h=84;
  const c=document.createElement('canvas'); c.width=IKW; c.height=h; const g=c.getContext('2d'), im=g.createImageData(IKW,h), d=im.data;
  for(let y=0;y<h;y++) for(let x=0;x<IKW;x++){ const yy=Math.max(0,H2-1-y*2), q=P[toneIx(D[yy*W2+x*2])], o=(y*IKW+x)*4; d[o]=q[0]; d[o+1]=q[1]; d[o+2]=q[2]; d[o+3]=255; }
  g.putImageData(im,0,0); return c.toDataURL(); }); }
/* still image (small cards) and the wet-ink sheen mask */
function marbleStill(t,v,alt){ return memo('mS'+v+(alt?'a':'')+t,()=>{ const D=marbleD(t), P=marblePal(inkScheme(t,v,alt)), W2=IKW*2, F=FIBRE;
  const c=document.createElement('canvas'); c.width=IKW; c.height=IKH; const g=c.getContext('2d'), im=g.createImageData(IKW,IKH), d=im.data;
  for(let y=0;y<IKH;y++) for(let x=0;x<IKW;x++){ const q=P[toneIx(D[(((y*.9+IKH*.05)*2)|0)*W2+(((x*.9+IKW*.05)*2)|0)])], o=(y*IKW+x)*4, n=F[y*IKW+x]; d[o]=q[0]+n; d[o+1]=q[1]+n; d[o+2]=q[2]+n; d[o+3]=255; }
  g.putImageData(im,0,0); return c.toDataURL(); }); }
function marbleMask(t){ return memo('mM'+t,()=>{ const D=marbleD(t), W2=IKW*2; const c=document.createElement('canvas'); c.width=IKW; c.height=IKH; const g=c.getContext('2d'), im=g.createImageData(IKW,IKH), d=im.data;
  for(let i=0;i<IKW*IKH;i++){ const x=i%IKW, y=(i/IKW)|0, v=D[(((y*.9+IKH*.05)*2)|0)*W2+(((x*.9+IKW*.05)*2)|0)]; d[i*4]=d[i*4+1]=d[i*4+2]=255; d[i*4+3]=v>.7?255:v>.2?110:0; } g.putImageData(im,0,0); return c.toDataURL(); }); }
/* Jan 1 (Dave): the pool (not the streaks), for Marble's Foil and Streak Sparkle */
function marbleMaskPool(t){ return memo('mMp'+t,()=>{ const D=marbleD(t), W2=IKW*2; const c=document.createElement('canvas'); c.width=IKW; c.height=IKH; const g=c.getContext('2d'), im=g.createImageData(IKW,IKH), d=im.data;
  for(let i=0;i<IKW*IKH;i++){ const x=i%IKW, y=(i/IKW)|0, v=D[(((y*.9+IKH*.05)*2)|0)*W2+(((x*.9+IKW*.05)*2)|0)]; d[i*4]=d[i*4+1]=d[i*4+2]=255; d[i*4+3]=v<.2?255:v<.45?140:v<.7?40:0; } g.putImageData(im,0,0); return c.toDataURL(); }); }
const INK_VARS=[['classic','CLASSIC','Black ink rings on cream with a clean black glossy frame. ✦ Shiny: the ink and the frame in a deep, dark version of his team colour.','Ink and frame in a deep, dark version of his team colour.'],
 ['swap','SWAPPED FRAMES','Classic with the frames swapped: the regular card gets the dark team-colour frame, the ✦ shiny gets the black one.','Dark team-colour ink on cream, black frame.'],
 ['inverse','INVERSE','Flipped: a black pool with his team colour in the streaks; the name plate is frosted glass with the ink carrying on underneath it, dark lettering like Blackout. ✦ Shiny: his team\'s secondary colour as the pool, with black streaks.','His team\'s secondary colour as the pool, black streaks, the same frosted plate.']];
const inkDes=(v,alt)=>{ const f=P=>{ const C=inkScheme(P.t,v,alt), fr=css(C.f), pl=css(C.pl||C.f);
    const art=L('inkart',marbleStill(P.t,v,alt));   // Dec 17: still again (the live pool didn't work)
    return {cls:'th th-ink ink-'+v+(alt?' ink-alt':''), vars:`--inkC:${fr};--inkP:${pl};--inkM:url(${marbleMask(P.t)})`+(alt?`;--inkMp:url(${marbleMaskPool(P.t)})`:'')+(v==='inverse'?`;--inkPl:url(${marblePlate(P.t,v,alt)})`:''), art, over:'<i class="ish"></i>'}; };
  if(alt) f._alt=false; return f; };
/* ── the designs ── */
const L=(cls,u,extra='')=>`<i class="thl ${cls}" style="background-image:url(${u});${extra}"></i>`;
const DES=[
 ['base','STARTER','The everyday card, collected by using a player anywhere.',
   P=>({o:{}}),
  '✦ ARCADE','Base, with a pixel dither gradient backdrop in the team\'s second colour (gold for Boston).',
   shiny(P=>({o:{},cls:'th-dsky',art:L('dsky',ditherSky(P.t))+L('dsky dsky2',ditherSky2(P.t))}))],
 ['nsb','NEON SIGN','The whole card is a neon sign: a glossy black acrylic board, a neon tube around its edge and another around the picture, a big neon checkerboard glowing behind him (every other square a bright holographic panel), and his name lit up in neon, all in his team colours. An electric sheen runs across the glass as you tilt; soft neon glows drift over it.',
   P=>({cls:'th th-ns ns-solid'+(P.ln.length>9?' ns-long':''), art:neonSignArt('checker',P.t), over:'<i class="nglow g1"></i><i class="nglow g2"></i><i class="nsheen"></i>'}),   // Dec 22: Neon's panels stay the team's main colour (Nightclub keeps the rainbow)
  '✦ NIGHTCLUB','The same sign lit in the team\'s second colour.',
   shiny(P=>({cls:'th th-ns'+(P.ln.length>9?' ns-long':''), art:neonSignArt('checker',P.t), over:'<i class="nglow g1"></i><i class="nglow g2"></i><i class="nsheen"></i>'}))],
 ['icec','ICE','Natural white-blue ice behind him, shattered into glassy shards with his team colour in the cracks. Pixel-ice frame. A soft sun glint slides across the ice as you tilt, and gentle pixel snow falls over the card.',
   P=>({o:{fx:'ice'},cls:'th th-ice th-ice2 th-icec ice7 v-team',vars:`--iceFr:url(${iceFrame(P.t)})`,over:'<i class="isun"></i>'}),   // Dec 17: snow is the SNOWFALL overlay now
  '✦ BLACK ICE','The same ice in black, the team\'s second colour sharp in every crack.',
   shiny(P=>({o:{fx:'ice'},cls:'th th-ice th-ice2 th-icec th-bice ice7 v-team',vars:`--iceFr:url(${iceFrame(P.t,1)})`,over:'<i class="isun"></i>'}))],
 ['ink','INK','A black pool of marbled ink (suminagashi: rings of ink dropped on water, pushed into each other and combed into waves) with his team colour in the streaks. Glossy black frame; the name plate is frosted glass with the ink carrying on underneath, dark lettering. The wet ink catches a sweep of light as you tilt.',
   P=>inkDes('inverse',false)(P),
  '✦ MARBLE','Flipped: his team\'s secondary colour as the pool, with black streaks.',
   P=>inkDes('inverse',true)(P)],
 ['mosaic','MOSAIC','The whole card is stained glass in his team colours: a leaded glass border, a glass name plate, and a huge basketball cut in big panes of glass behind his head. As you tilt, different pieces of glass catch the light.',
   P=>glassDes('ball',false,'big')(P),
  '✦ TAPESTRY','The same window with his team\'s two colours swapped.',
   shiny(P=>glassDes('ball',false,'big')(P))],   // Dec 18 fix: shiny() already gives his alt colours; swapping again here undid it
 ['gold','GOLD','All gold: gold frame, etched-gold backdrop, the argyle pattern under it, gold name plate and lettering. Diamond glints twinkle on the gold as you tilt (never over him).',
   P=>({o:{border:'gold',fx:'gold',bg:'argyle'},cls:'v-gold np-gold g7'}),   // Dec 17: glints are the GOLD GLINTS overlay now
  '✦ PLATINUM','Gold\'s rarer twin: cool white platinum, its diamond glints flashing in the team\'s second colour.',
   shiny(P=>({o:{border:'silver',fx:'gold',bg:'argyle'},cls:'th-plat np-void g7'}))],
];

/* ── ARCHIVE (Dec 17): retired from THE SIX and from Card Studio, kept for down the road. FIRE (replaced by MOSAIC, Dec 15) and
   BLACKOUT (replaced by INK, Dec 17). Same shape as DES entries; SIX.ARCHIVE + SIX.build can still draw them. ── */
const ARCHIVE=[
 ['fire4','FIRE','A wall of live pixel fire behind him in his team colours, on a clean dark background. Clean dark steel border with a faint shimmer. Tilt left and right for the embers.',
   P=>{ const Z=fireBack(P.t,P.p), Q=fireLive(P.t); return {cls:'th th-fire th-live th-fb fb3 fbs', art:Q.art, front:Q.front, top:L('eL',Z.eL)+L('eR',Z.eR)}; },
  '✦ ALT FLAME','The same fire burning in the team\'s second colour.',
   shiny(P=>{ const Z=fireBack(P.t,P.p), Q=fireLive(P.t); return {cls:'th th-fire th-live th-fb fb3 fbs', art:Q.art, front:Q.front, top:L('eL',Z.eL)+L('eR',Z.eR)}; })],
 ['voida','BLACKOUT','Dark stepped arches radiating out from behind him like a shrine, pulsing slowly outward, the innermost ring touched with his team colour, stars glinting in the dark. Worn stone frame, grey lettering on black, and faint dust drifting up.',
   P=>({cls:'th th-void th-blk blk7', vars:`--stFr:url(${stoneFrame(P.t)})`, art:voidLive(P.t,'halo'), top:L('dust',DUST)}),
  '✦ ECLIPSE','The same darkness with its accents in the team\'s second colour.',
   shiny(P=>({cls:'th th-void th-blk blk7', vars:`--stFr:url(${stoneFrame(P.t)})`, art:voidLive(P.t,'halo'), top:L('dust',DUST)}))],
];
/* ══ Dec 18 · NIGHTCLUB ideas (the Neon shiny): Dave wants it more than Neon in the second colour ══ */
function clubArt(kind,t){ const {A,B}=teamPal(t), a=css(glow(A,.55,1)), b=css(glow(B,.55,1));
  if(kind==='floor'){ let tiles=''; const rows=6; for(let r=0;r<rows;r++){ const y0=52+r*r*1.5+r*6, y1=52+(r+1)*(r+1)*1.5+(r+1)*6, w0=30+r*14, w1=30+(r+1)*14, n=6;
      for(let c=0;c<n;c++){ const x00=50-w0+c*(2*w0/n), x01=50-w0+(c+1)*(2*w0/n), x10=50-w1+c*(2*w1/n), x11=50-w1+(c+1)*(2*w1/n);
        tiles+=`<polygon class="cfl ${(r+c)%2?'b':'a'}" style="--i:${(r*7+c*3)%5}" points="${x00},${y0} ${x01},${y0} ${x11},${y1} ${x10},${y1}"/>`; } }
    return `<svg class="nsvg club" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style="--ca:${a};--cb:${b}"><defs><linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <rect width="100" height="100" fill="#06040c"/><g class="cones"><polygon class="cn a" points="8,-4 18,-4 62,70 26,70"/><polygon class="cn b" points="82,-4 92,-4 74,70 38,70"/></g><g>${tiles}</g></svg>`; }
  if(kind==='laser'){ let L=''; for(let i=0;i<14;i++){ const ang=-70+i*10; L+=`<line class="lz ${i%2?'b':'a'}" x1="50" y1="104" x2="${50+Math.sin(ang*Math.PI/180)*150}" y2="${104-Math.cos(ang*Math.PI/180)*150}"/>`; }
    return `<svg class="nsvg club" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style="--ca:${a};--cb:${b}"><rect width="100" height="100" fill="#05030a"/><g class="haze"><ellipse cx="50" cy="70" rx="60" ry="26" fill="${b}" opacity=".12"/></g><g class="lzr">${L}</g><circle cx="50" cy="104" r="6" fill="#fff" opacity=".8"/></svg>`; }
  /* vip: a dark brick wall, his name in a neon sign script behind him */
  let br=''; for(let r=0;r<14;r++) for(let c=-1;c<8;c++) br+=`<rect x="${c*14+(r%2?7:0)+.6}" y="${r*7.4+.6}" width="12.8" height="6.2" rx=".6"/>`;
  return `<svg class="nsvg club" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style="--ca:${a};--cb:${b}"><rect width="100" height="100" fill="#0a0709"/><g fill="#1b1216">${br}</g><rect width="100" height="100" fill="url(#vg)" opacity="0"/></svg>`; }
const CLUB_IDEAS=[['floor','DANCE FLOOR','A nightclub dance floor: a lit tile floor running away behind him in his team\'s two colours, and two spotlights sweeping down. The tiles pulse as you tilt.'],
  ['laser','LASER SHOW','Black room, a fan of lasers in his two team colours firing up from the floor behind him, swinging as you tilt.'],
  ['vip','VIP NEON','A dark brick wall, and his own outline traced in a neon tube in his team\'s second colour, like the sign over the VIP door.']];
const clubDes=k=>shiny(P=>({cls:'th th-ns th-club club-'+k+(P.ln.length>9?' ns-long':''), art:clubArt(k,P.t), over:'<i class="nglow g1"></i><i class="nglow g2"></i><i class="nsheen"></i>'}));
const MOSAIC_IDEAS=[['night','NIGHT WINDOW','The same ball window at night, lit from behind: most panes dark, a few glowing bright in his team colours.'],
  ['etched','ETCHED GLASS','Frosted white glass, the colour moved into the leading: his team colour traces every pane.'],
  ['jewel','CATHEDRAL','Gold leading and deep jewel-tone panes, like a cathedral window.']];
const mosaicIdea=k=>shiny(P=>glassDes('ball',false,k)(P));
/* build one design's card for player p */
function build(fn,p,size,ext){ const t0=PLAYERS[p][2], t=fn._alt&&TN[t0+'*']?t0+'*':t0, P={t,p:teamPal(t),ln:PLAYERS[p][1],size:size||'big'}, D=fn(P);
  let h=card({...(D.o||{}),...(ext||{}),p,size:size||'big',cls:(D.cls||'')+(t!==t0?' alt':'')});
  if(t!==t0) h=h.replace(/--tc2:[^;"]*;?/,'').replace(/--tc:[^;"]*/,'--tc2:'+TN[t0][1]+';--tc:'+TN[t][1]);
  const a=hx((TN[t]||[0,'#1d428a'])[1]), {A,B}=P.p, nc=/\bns-solid\b/.test(D.cls||'')&&NEON_COL[t0]?hx(NEON_COL[t0]):null, ga=glow(nc||A,.62), gb=glow(B,.66);
  h=h.replace('style="','style="--thA:'+css(ga)+';--thB:'+css(gb)+';--thD:'+css(mix(A,K,.55))+';'+(D.vars?D.vars+';':''));
  if(/\bth-ns\b/.test(D.cls||'')&&size!=='sm') h=h.replace(/<span class="ln" style="font-size:[\d.]+cqw">([^<]*)<\/span>/,(m,L)=>{
    if(L.length>10&&L.includes('-')){ const [a,b]=L.split(/-(.+)/); const f=Math.min(12,78/Math.max(a.length+1,b.length)).toFixed(2); return `<span class="ln two" style="font-size:${f}cqw">${a}-<br>${b}</span>`; }
    if(L.length>9){ const f=Math.min(16,112/L.length/.78).toFixed(2); return `<span class="ln cond" style="font-size:${f}cqw">${L}</span>`; }
    return m; });
  if(D.art) h=h.replace('<div class="art">','<div class="art">'+D.art);
  if(D.out) h=h.replace('<div class="body">','<div class="thx">'+D.out+'</div><div class="body">');
  if(D.over) h=h.replace('<div class="pl">','<div class="thover">'+D.over+'</div><div class="pl">');
  if(D.front) h=h.replace('<div class="pl">','<div class="thfront">'+D.front+'</div><div class="pl">');
  if(D.top) h=h.replace('<div class="ov">','<div class="thtop">'+D.top+'</div><div class="ov">');
  return h; }
// Dec 7: one design per slot (Neon Sign checker, Fire border 3, Ice cracked, Blackout halo, Gold)
/* default season sticker by card type (Dec 7): [regular, shiny] */
const DEF_STK={base:['s-paper','s-lent'],nsb:['s-neon','s-neonnum'],fire4:['s-cream','s-holo'],icec:['s-frost','s-bubble'],voida:['s-outline','s-galaxy'],ink:['s-outline','s-galaxy'],gold:['s-cd','s-holo']};
for(const d of [...DES,...ARCHIVE]){ const [k0]=d, S=DEF_STK[k0]; if(!S) continue;
  for(const [i,j] of [[3,0],[6,1]]){ const f=d[i]; if(typeof f!=='function') continue; const g=P=>{ const D=f(P); D.o={...(D.o||{}),emb:(D.o&&D.o.emb)||S[j]}; return D; }; if(f._alt) g._alt=1; d[i]=g; } }
window.SIX={DES,ARCHIVE,build,CLUB_IDEAS,clubDes,MOSAIC_IDEAS,mosaicIdea,ready:READY,DEF_STK,FG_VARS,fireGlassDes,fireGlass,GL_VARS,glassDes,glassArt,GL_LOOK,INK_VARS,inkDes};
})();
