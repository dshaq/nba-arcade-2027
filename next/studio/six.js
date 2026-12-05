/* THE SIX (Dec 4) · the six card designs every player gets, in order of rarity, plus a rare "shiny" parallel of each.
   Each design themes the whole card (frame, name plate, background, overlay) around one idea; the portrait never changes.
   Every design is built from the player's team colours: A = main colour, B = accent colour (or a light main if the accent is too dark). */
(function(){
const {card,PLAYERS,TN}=SC;
const TC2=(window.BACKS2||{}).TC2||{};
const hx=h=>{ h=(h||'#1d428a').replace('#',''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); };
const css=c=>`rgb(${c.map(v=>Math.round(Math.max(0,Math.min(255,v)))).join(',')})`;
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k), lum=c=>(c[0]*299+c[1]*587+c[2]*114)/1000;
const W=[255,255,255], K=[0,0,0];
function hsl([r,g,b]){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2; let h=0,s=0;
  if(mx!==mn){ const d=mx-mn; s=l>.5?d/(2-mx-mn):d/(mx+mn); h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; h/=6; } return [h,s,l]; }
function rgb(h,s,l){ if(!s) return [l*255,l*255,l*255]; const q=l<.5?l*(1+s):l+s-l*s, p=2*l-q, f=t=>{ t=(t+1)%1; return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p; }; return [f(h+1/3)*255,f(h)*255,f(h-1/3)*255]; }
/* push a colour to a given lightness, saturating it unless it's a grey (silver teams stay silver) */
const glow=(c,l,s=.9)=>{ const [h,ss]=hsl(c); return rgb(h,ss<.12?ss:Math.max(ss,s),l); };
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
function fireTongues(seed){ SEED=seed; const T=[], {cx0,cw,cy0,ch,wx0,wx1,wy1}=FT;
  // bonfire: a wide clump of tall tongues on the floor of the picture, tallest in the middle
  for(let x=wx0+1;x<wx1-1;){ const w=3+rnd()*4, c=1-Math.abs(x-(wx0+wx1)/2)/((wx1-wx0)/2); T.push({x:x+w*.5,y:wy1+2,w,h:(14+c*34)*(.6+rnd()*.6),lean:(x-(wx0+wx1)/2)*.004,ph:rnd()*6,sp:.7+rnd()*.8}); x+=w*(.75+rnd()*.5); }
  // the frame: little tufts all the way round, bigger licks in a few spots (top-right corner tallest, like the drawing)
  const tuft=(x,y,h,lean,w)=>T.push({x,y,w:w||1.6+rnd()*1.4,h,lean,ph:rnd()*6,sp:.9+rnd()*.9,frame:1});
  for(let x=cx0+2;x<cx0+cw-2;x+=2.4+rnd()*2.6){ const big=x>cx0+cw*.76; tuft(x,cy0+1,big?(8+rnd()*16):(2+rnd()*5),0,big?2.4+rnd()*1.6:0); }
  for(let y=cy0+4;y<cy0+ch-2;y+=3+rnd()*3){ const bl=(y>cy0+ch*.38&&y<cy0+ch*.5), br=(y>cy0+ch*.26&&y<cy0+ch*.36); tuft(cx0,y,bl?7+rnd()*6:2+rnd()*3,-.35); tuft(cx0+cw-1,y,br?8+rnd()*6:2+rnd()*3,.35); }
  return T; }
function fireRaster(S,tm){ const {W:GW,H:GH}=FT, F=S.F; F.fill(0);
  for(const q of S.T){ const flick=1+.22*Math.sin(tm*q.sp*5.1+q.ph)+.12*Math.sin(tm*q.sp*11.3+q.ph*2), h=q.h*flick; if(h<1) continue;
    for(let y=Math.floor(q.y-h);y<=q.y;y++){ if(y<0||y>=GH) continue; const v=(q.y-y)/h;
      const xc=q.x+q.lean*(q.y-y)+Math.sin(v*3.4-tm*q.sp*3.2+q.ph)*q.w*.6*v, half=q.w*Math.pow(1-v,.6)*(.85+.15*Math.sin(v*7-tm*4+q.ph)); if(half<.45) continue;
      for(let x=Math.floor(xc-half);x<=Math.ceil(xc+half);x++){ if(x<0||x>=GW) continue; const d=Math.abs(x-xc)/half; if(d>1) continue;
        const heat=(1-d*d)*(1.15-v*.95)*(q.frame?.8:1), lv=Math.max(1,Math.min(7,Math.round(heat*7.4))), i=y*GW+x; if(lv>F[i]) F[i]=lv; } } }
  // sparks: a few cells that rise off the flame tips
  for(const k of S.sp){ k.y-=k.v; k.x+=Math.sin(tm*3+k.p)*.15; if(k.y<2){ const q=S.T[Math.floor(Math.random()*S.T.length)]; k.x=q.x; k.y=q.y-q.h; k.v=.35+Math.random()*.5; }
    const i=Math.floor(k.y)*GW+Math.floor(k.x); if(i>=0&&i<GW*GH&&!F[i]) F[i]=k.y%9<5?5:4; } }
function fireInit(id,cb,cf){ const t=cb.dataset.t, blue=!!cb.dataset.blue, {A}=teamPal(t);
  const pal=blue?[null,[16,34,110],[28,64,180],[44,110,240],[90,160,255],[150,205,255],[210,236,255],[255,255,255]]
    :[null,glow(A,.18,.85),glow(A,.3),glow(A,.42),glow(A,.54),glow(mix(A,W,.3),.7),glow(mix(A,W,.55),.86),[255,255,240]].map(c=>c&&c.map(Math.round));
  const bw=cb.width, bh=cb.height, bg=new Uint8ClampedArray(bw*bh*4), R=blue?[[2,3,10],[4,7,20],[8,14,36],[14,26,60]]:[mix(A,K,.95),mix(A,K,.88),mix(A,K,.78),mix(A,K,.62)];
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const c=dith(R,Math.pow(y/bh,1.6)*.95+(fbm(x*.1,y*.1,blue?7:3,3)-.5)*.5,x,y), o=(y*bw+x)*4; bg[o]=c[0]; bg[o+1]=c[1]; bg[o+2]=c[2]; bg[o+3]=255; }
  const S={F:new Uint8Array(FT.W*FT.H),pal,bg,cb,cf,T:fireTongues(blue?29:17+t.charCodeAt(0)),sp:[...Array(14)].map(()=>({x:0,y:0,v:0,p:Math.random()*6})),
    frame:blue?[[6,10,30],[12,24,70],[24,50,140]]:[mix(A,K,.86),glow(A,.18,.8),glow(A,.3)].map(c=>c.map(Math.round)),ib:cb.getContext('2d').createImageData(bw,bh),iF:cf.getContext('2d').createImageData(FT.W,FT.H)};
  return S; }
function fireDraw(S,tm){ fireRaster(S,tm); const {W:GW,H:GH,cx0,cw,cy0,ch,wx0,wx1,wy0,wy1,py0,py1}=FT, F=S.F, pal=S.pal, B=S.ib.data, bw=S.cb.width, bh=S.cb.height;
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const v=F[(y+wy0)*GW+x+wx0], o=(y*bw+x)*4; if(v){ const c=pal[v]; B[o]=c[0]; B[o+1]=c[1]; B[o+2]=c[2]; } else { B[o]=S.bg[o]; B[o+1]=S.bg[o+1]; B[o+2]=S.bg[o+2]; } B[o+3]=255; }
  S.cb.getContext('2d').putImageData(S.ib,0,0);
  const Fd=S.iF.data, crawl=tm*9; for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){ const o=(y*GW+x)*4, v=F[y*GW+x], inWin=x>=wx0&&x<wx1&&y>=wy0&&y<wy1, inPl=x>=wx0&&x<wx1&&y>=py0&&y<py1;
    if(inWin||inPl){ Fd[o+3]=0; continue; } const inCard=x>=cx0&&x<cx0+cw&&y>=cy0&&y<cy0+ch;
    if(v){ const c=pal[v]; Fd[o]=c[0]; Fd[o+1]=c[1]; Fd[o+2]=c[2]; Fd[o+3]=255; continue; }
    if(inCard){ const n=vn(x*.35,(y+crawl)*.22,9)*.7+vn(x*.9,(y+crawl*1.6)*.5,13)*.3, k=n<.42?0:n<.6?1:2, c=S.frame[k]; Fd[o]=c[0]; Fd[o+1]=c[1]; Fd[o+2]=c[2]; Fd[o+3]=255; } else Fd[o+3]=0; }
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
function iceLive(t,black){ const id='iz'+(++ICE_N);
  return {art:`<canvas class="thl fcv ib" data-ice="${id}" data-t="${t}"${black?' data-black="1"':''} width="${FT.wx1-FT.wx0}" height="${FT.wy1-FT.wy0}"></canvas>`,
          front:`<canvas class="thl fcv if" data-ice="${id}" width="${FT.W}" height="${FT.H}"></canvas>`}; }
/* v3 (from Dave's references): a thick block of ice for a frame (lumpy outline, white rim, snow piled on top), thin white cracks,
   icicles hanging from the top edge into the picture and off the bottom, frozen ice behind him, ice chips floating around the card. */
function iceInit(cb,cf){ const t=cb.dataset.t, black=!!cb.dataset.black, {A}=teamPal(t), {W:GW,H:GH,cx0,cw,cy0,ch,wx0,wx1,wy0,wy1,py0,py1}=FT; SEED=41+t.charCodeAt(0)+t.charCodeAt(1);
  const tint=(c,k=.2)=>mix(c,glow(A,.6,.7),k).map(Math.round), a=glow(A,.6,.9).map(Math.round);
  // levels: 1 deep · 2 dark ice · 3 ice · 4 light ice · 5 pale · 6 white · 7 team glow (in the cracks)
  const pal=black?[null,[4,6,12],[10,15,26],[20,30,48],[40,56,84],[110,140,180],[215,235,255],a]
                 :[null,tint([24,58,104]),tint([52,104,160]),tint([92,152,206]),tint([150,200,238]),tint([205,234,252]),[255,255,255],a];
  const M=new Uint8Array(GW*GH), FR=new Uint8Array(GW*GH);   // FR marks cells that belong to the ice frame / icicles (drawn in front)
  const set=(x,y,l,f)=>{ x=Math.round(x); y=Math.round(y); if(x<0||y<0||x>=GW||y>=GH) return; const i=y*GW+x; M[i]=l; if(f) FR[i]=1; };
  // the block: the card's frame band, its outer edge pushed out by a lumpy amount
  const lump=(u,s)=>2+Math.floor(fbm(u*.13,s,77,3)*6)-1;
  for(let y=cy0-10;y<cy0+ch+7;y++) for(let x=cx0-7;x<cx0+cw+7;x++){ const inWin=x>=wx0&&x<wx1&&y>=wy0&&y<wy1, inPl=x>=wx0&&x<wx1&&y>=py0&&y<py1; if(inWin||inPl) continue;
    const ol=cx0-Math.max(0,lump(y,1)), or=cx0+cw-1+Math.max(0,lump(y,2)), ot=cy0-Math.max(0,lump(x,3))-Math.round(Math.max(0,fbm(x*.2,9,81,2)-.45)*12), ob=cy0+ch-1+Math.max(0,lump(x,4)-1);
    if(x<ol||x>or||y<ot||y>ob) continue;
    const edge=x===ol||x===or||y===ot||y===ob||x===ol+1&&rnd()<.5||y===ot+1, inner=(Math.abs(x-wx0)<=1||Math.abs(x-wx1+1)<=1)&&y>=wy0-1&&y<=py1||(Math.abs(y-wy0)<=1||Math.abs(y-wy1+1)<=1||Math.abs(y-py0)<=1||Math.abs(y-py1+1)<=1)&&x>=wx0-1&&x<=wx1;
    const n=fbm(x*.18,y*.18,91,3); let l=n<.42?2:n<.58?3:4; if(inner) l=5; if(edge) l=6; if(y<=cy0+1&&y>=ot) l=(y-ot<2||fbm(x*.4,y*.4,95,2)<.55)?6:5;   // snow on top
    set(x,y,l,1); }
  // white cracks across the frame and the ice behind him (team colour glows faintly along some)
  const crack=(x,y,ang,n,inFrame)=>{ for(let k=0;k<n;k++){ x+=Math.cos(ang); y+=Math.sin(ang); ang+=(rnd()-.5)*.5; const i=Math.round(y)*GW+Math.round(x); if(i<0||i>=GW*GH) return; if(M[i]||!inFrame) set(x,y,rnd()<.15?7:6,FR[i]); if(rnd()<.06) crack(x,y,ang+(rnd()<.5?-1:1),Math.floor(n*.4),inFrame); } };
  for(let k=0;k<7;k++) crack(cx0+rnd()*cw,rnd()<.5?cy0+1:cy0+ch-2,(rnd()-.5)*2+(rnd()<.5?.6:-2.5),18+rnd()*20,1);
  const BG=new Uint8Array((wx1-wx0)*(wy1-wy0)), bw=wx1-wx0, bh=wy1-wy0;
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ const n=fbm(x*.11,y*.11,101,3), f=fbm(x*.05+y*.03,y*.05,103,2); BG[y*bw+x]=n<.42?1:n<.56?2:(f>.6?3:2); }
  const bcrack=(x,y,ang,n)=>{ for(let k=0;k<n;k++){ x+=Math.cos(ang); y+=Math.sin(ang); ang+=(rnd()-.5)*.45; const xi=Math.round(x), yi=Math.round(y); if(xi<0||yi<0||xi>=bw||yi>=bh) return; BG[yi*bw+xi]=rnd()<.2?7:6; if(rnd()<.05) bcrack(x,y,ang+(rnd()<.5?-1.1:1.1),Math.floor(n*.5)); } };
  for(let k=0;k<5;k++) bcrack(rnd()*bw,rnd()*bh,rnd()*Math.PI*2,25+rnd()*35);
  // icicles: from the top edge down into the picture (near the corners, clear of his face) and off the bottom edge
  const icicle=(x,y0,len,w)=>{ for(let k=0;k<len;k++){ const half=w*(1-k/len); for(let dx=-Math.ceil(half);dx<=Math.ceil(half);dx++){ if(Math.abs(dx)>half+.25) continue; set(x+dx,y0+k,dx<0?4:dx>0?3:6,1); } } };
  const tips=[];
  for(const [f,len] of [[.1,10],[.17,6],[.24,14],[.32,5],[.72,8],[.8,16],[.88,7],[.94,11]]){ const x=Math.round(cx0+cw*f), l=Math.round(len*(.7+rnd()*.6)); icicle(x,wy0-1,l,2.2+rnd()*1.4); tips.push([x,wy0-1+l]); }
  for(let x=cx0+3;x<cx0+cw-3;x+=3+rnd()*4){ const l=Math.floor(3+rnd()*rnd()*14); icicle(Math.round(x),cy0+ch,l,1.2+rnd()*1.4); if(l>6) tips.push([Math.round(x),cy0+ch+l]); }
  const R=black?[[1,2,5],[3,5,10],[6,10,18]]:[tint([8,16,34],.12),tint([12,24,48],.12),tint([18,34,64],.12)];
  return {M,FR,BG,pal,tips,cb,cf,black,drops:tips.map(([x,y])=>({x,y,d:y,v:0,w:Math.random()*5})),
    chips:[...Array(16)].map(()=>({x:Math.random()*GW,y:Math.random()*GH,vx:(Math.random()-.5)*.06,vy:-.03-Math.random()*.05,p:Math.random()*6,s:Math.random()<.3?2:1})),
    snow:[...Array(18)].map(()=>({x:Math.random()*bw,y:Math.random()*bh,v:.12+Math.random()*.2,p:Math.random()*6})),
    ib:cb.getContext('2d').createImageData(bw,bh),iF:cf.getContext('2d').createImageData(GW,GH)}; }
function iceDraw(S,tm){ const {W:GW,H:GH,wx0,wx1,wy0,wy1,py0,py1}=FT, M=S.M, pal=S.pal, band=((tm*.2)%1.8)-.4, bw=wx1-wx0, bh=wy1-wy0;
  const sweep=(x,y)=>Math.abs((x/GW*.55+(1-y/GH)*.45)-band)<.045;
  const B=S.ib.data;
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++){ let l=S.BG[y*bw+x]; if(l<6&&sweep(x+wx0,y+wy0)) l=Math.min(5,l+2); if(l===7&&Math.sin(tm*2.2+x*.4+y*.2)<.2) l=6; const c=pal[l], o=(y*bw+x)*4; B[o]=c[0]; B[o+1]=c[1]; B[o+2]=c[2]; B[o+3]=255; }
  for(const f of S.snow){ f.y+=f.v; f.x+=Math.sin(tm+f.p)*.06; if(f.y>=bh){ f.y=0; f.x=Math.random()*bw; } const o=(Math.floor(f.y)*bw+Math.floor(f.x))*4; B[o]=B[o+1]=B[o+2]=240; }
  S.cb.getContext('2d').putImageData(S.ib,0,0);
  const Fd=S.iF.data; Fd.fill(0);
  for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){ const i=y*GW+x; if(!S.FR[i]) continue; let l=M[i]; if(l<6&&sweep(x,y)) l=Math.min(6,l+2); if(l===7&&Math.sin(tm*2.2+x*.4)<.2) l=6;
    const c=pal[l], o=i*4; Fd[o]=c[0]; Fd[o+1]=c[1]; Fd[o+2]=c[2]; Fd[o+3]=255; }
  for(const d of S.drops){ d.w-=.08; if(d.w>0) continue; d.v+=.1; d.d+=d.v; if(d.d>GH+2||(S.FR[Math.floor(d.d)*GW+d.x]===0&&d.d>wy0&&d.d<py1&&d.x>wx0&&d.x<wx1&&d.d>wy1)){ d.d=d.y; d.v=0; d.w=2+Math.random()*6; }
    const y=Math.floor(d.d); if(y>=0&&y<GH){ const o=(y*GW+d.x)*4; Fd[o]=200; Fd[o+1]=235; Fd[o+2]=255; Fd[o+3]=255; } }
  for(const c of S.chips){ c.x+=c.vx+Math.sin(tm*.7+c.p)*.03; c.y+=c.vy; if(c.y<0){ c.y=GH-1; c.x=Math.random()*GW; } const xi=Math.floor(c.x), yi=Math.floor(c.y); if(S.FR[yi*GW+xi]) continue;
    const inCard=xi>=wx0-6&&xi<wx1+6&&yi>=wy0-8&&yi<py1+8; if(inCard) continue; const tw=Math.sin(tm*3+c.p)>-.3;
    for(let dy=0;dy<c.s;dy++) for(let dx=0;dx<c.s;dx++){ const o=((yi+dy)*GW+xi+dx)*4; if(o<0||o>=Fd.length) continue; const col=tw?pal[5]:pal[4]; Fd[o]=col[0]; Fd[o+1]=col[1]; Fd[o+2]=col[2]; Fd[o+3]=255; } }
  S.cf.getContext('2d').putImageData(S.iF,0,0); }
let _il=0; (function iceLoop(ts){ requestAnimationFrame(iceLoop); if(ts-_il<80) return; _il=ts;
  const seen=new Set(); document.querySelectorAll('canvas.ib[data-ice]').forEach(cb=>{ const id=cb.dataset.ice; seen.add(id); const cf=cb.closest('.k')?.querySelector('canvas.if[data-ice="'+id+'"]'); if(!cf) return;
    const rc=cb.getBoundingClientRect(); if(rc.bottom<-200||rc.top>innerHeight+200) return;
    const S=ISIMS[id]||(ISIMS[id]=iceInit(cb,cf)); if(S.cb!==cb){ S.cb=cb; S.cf=cf; } iceDraw(S,ts/1000); });
  for(const k in ISIMS) if(!seen.has(k)) delete ISIMS[k]; })(0);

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

/* ── the designs ── */
const L=(cls,u,extra='')=>`<i class="thl ${cls}" style="background-image:url(${u});${extra}"></i>`;
const DES=[
 ['base','BASE','The everyday card. Set: no changes.',
   P=>({o:{}}),
  '✦ REFRACTOR','Base, but the backdrop runs with fine rainbow refractor lines that slide as you tilt.',
   P=>({o:{fx:'prizm'}})],
 ['neon','NEON','A whole card of neon: a rainy night city behind him, skyline and tall signs lit in his team colours, a steady double neon tube around the picture and his name as a glowing tube. No flicker.',
   P=>{ const Z=neonArt(P.t,P.p); return {cls:'th th-neon np-neon', art:L('d1',Z.back)+L('d2',Z.front)+L('rain',Z.rain,'background-size:50% auto'), over:'<i class="th-scan"></i>'}; },
  '✦ SYNTHWAVE','The same night city in the classic 80s pink and cyan, whatever the team.',
   P=>{ const p={A:[255,47,180],B:[47,232,255]}, Z=neonArt(P.t,p); return {cls:'th th-neon np-neon th-synth', vars:`--nA:rgb(255,80,200);--nB:rgb(90,240,255);--thA:rgb(255,80,200);--thB:rgb(90,240,255)`, art:L('d1',Z.back)+L('d2',Z.front)+L('rain',Z.rain,'background-size:50% auto'), over:'<i class="th-scan"></i>'}; }],
 ['fire','FIRE','Live pixel fire laid out like your drawing: the whole frame burns, flames lick up off the top (hottest at the top-right corner) and a bonfire rises behind him from the bottom of the picture, all in his team colours. Tilt left and right to see the embers.',
   P=>{ const Z=fireBack(P.t,P.p), Q=fireLive(P.t); return {cls:'th th-fire th-live', art:Q.art, front:Q.front, top:L('eL',Z.eL)+L('eR',Z.eR)}; },
  '✦ BLUE FLAME','The hottest fire there is: white-blue flames for every team.',
   P=>{ const Z=fireBack(P.t,P.p,1), Q=fireLive(P.t,1); return {cls:'th th-fire th-live th-blue', vars:'--thA:rgb(90,170,255);--thB:rgb(200,235,255)', art:Q.art, front:Q.front, top:L('eL',Z.eL)+L('eR',Z.eR)}; }],
 ['ice','ICE','A frozen card, from your references: the frame is a thick block of ice with a lumpy edge, a white rim and snow piled on top, thin white cracks run through it, icicles hang from the top into the picture and off the bottom (and drip), frozen cracked ice behind him, ice chips floating around the card, and a shimmer of light that sweeps across it all.',
   P=>{ const Z=iceArt(P.t,P.p), Q=iceLive(P.t); return {cls:'th th-ice th-ice2', art:Q.art, front:Q.front, top:L('spk',Z.sparks,'background-size:60% auto')}; },
  '✦ BLACK ICE','The same frozen card in glossy black ice, with the team colour burning bright in the shard cores.',
   P=>{ const Z=iceArt(P.t,P.p,1), Q=iceLive(P.t,1); return {cls:'th th-ice th-ice2 th-bice', art:Q.art, front:Q.front, top:L('spk',Z.sparks,'background-size:60% auto')}; }],
 ['blackout','BLACKOUT','A black hole tearing the card open: a faint ring of his team colour around a pit of nothing, black tendrils creeping in from the frame and reaching out past the card\'s edges, ash drifting up, a cracked black frame with the team colour seeping through.',
   P=>{ const Z=voidArt(P.t,P.p); return {cls:'th th-void', vars:`--thFr:url(${Z.frame})`, art:L('d1',Z.hole)+L('d3',Z.tin)+L('ash',Z.ash,'background-size:55% auto'), out:L('tout',Z.tout)}; },
  '✦ RED STORM','The same black hole with a blood-red storm in it, for every team.',
   P=>{ const Z=voidArt(P.t,P.p,1); return {cls:'th th-void th-red', vars:`--thFr:url(${Z.frame})`, art:L('d1',Z.hole)+L('d3',Z.tin)+L('ash',Z.ash,'background-size:55% auto'), out:L('tout',Z.tout)}; }],
 ['gold','GOLD','All gold: gold frame, etched-gold backdrop, the argyle pattern under it, gold name plate and lettering. (Your version.)',
   P=>({o:{border:'gold',fx:'gold',bg:'argyle'},cls:'v-gold np-gold'}),
  '✦ PLATINUM','Gold\'s rarer twin: cool white platinum with diamond glints.',
   P=>({o:{border:'silver',fx:'gold',bg:'argyle'},cls:'th-plat np-void'})],
];

/* build one design's card for player p */
function build(fn,p,size){ const t=PLAYERS[p][2], P={t,p:teamPal(t)}, D=fn(P);
  let h=card({...(D.o||{}),p,size:size||'big',cls:D.cls||''});
  const a=hx((TN[t]||[0,'#1d428a'])[1]), {A,B}=P.p, ga=glow(A,.62), gb=glow(B,.66);
  h=h.replace('style="','style="--thA:'+css(ga)+';--thB:'+css(gb)+';--thD:'+css(mix(A,K,.55))+';'+(D.vars?D.vars+';':''));
  if(D.art) h=h.replace('<div class="art">','<div class="art">'+D.art);
  if(D.out) h=h.replace('<div class="body">','<div class="thx">'+D.out+'</div><div class="body">');
  if(D.over) h=h.replace('<div class="pl">','<div class="thover">'+D.over+'</div><div class="pl">');
  if(D.front) h=h.replace('<div class="pl">','<div class="thfront">'+D.front+'</div><div class="pl">');
  if(D.top) h=h.replace('<div class="ov">','<div class="thtop">'+D.top+'</div><div class="ov">');
  return h; }
window.SIX={DES,build,ready:READY};
})();
