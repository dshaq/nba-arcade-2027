/* ── PACK OPENING (Dec 9) ───────────────────────────────────────────────────
   RULE (Dave, Dec 9): Card Studio is the source of truth for packs. Whatever pack design, ripping/opening flow and
   reveal Dave settles on in Card Studio gets mirrored here AND anywhere else a pack is opened. This file is that one place.
   Pack Lab's SIGNATURE flow is now the real Cards pack opening (replaces the old foil + Baller pack):
   OPEN → spin the ring and pick a pack → swipe across the top to cut it → cards rise out and the wrapper drops
   → tap/swipe through them (hits glow, shake and burst) → results → cards fly into your collection.
   The pull itself is the NEXT one (pullPack + keep from collect.js); the cards are the real NEXT cards.
   Pack art: the one-colour pixel dither designs; the ring mixes all four colours. */
(function(){
let st=null, RUN=0;
const pfSnd=()=>false;   // Dec 10: sounds are off for now
const RUN_WORD=()=>'WINTER';   // Dec 17: every pack reads WINTER RUN '27
const RUN_TXT=()=>`${RUN_WORD()} RUN '27`;
const pfColl=()=> (typeof met==='function') ? PL.filter(p=>p.n && met(p.n)).length : 0;
let AC=null;
function tone(f,{t=0,d=.08,type='square',v=.05,f2=null}={}){ if(!pfSnd()) return; try{ AC ||= new (window.AudioContext||window.webkitAudioContext)(); const T=AC.currentTime+t, o=AC.createOscillator(), g=AC.createGain(); o.type=type; o.frequency.setValueAtTime(f,T); if(f2) o.frequency.exponentialRampToValueAtTime(f2,T+d); g.gain.setValueAtTime(v,T); g.gain.exponentialRampToValueAtTime(.0001,T+d); o.connect(g); g.connect(AC.destination); o.start(T); o.stop(T+d+.02); }catch(e){} }
function noise(d=.3,f=800,f2=5000,v=.2){ if(!pfSnd()) return; try{ AC ||= new (window.AudioContext||window.webkitAudioContext)(); const T=AC.currentTime, b=AC.createBuffer(1,AC.sampleRate*d,AC.sampleRate), x=b.getChannelData(0); for(let i=0;i<x.length;i++) x[i]=Math.random()*2-1;
  const s=AC.createBufferSource(); s.buffer=b; const fl=AC.createBiquadFilter(); fl.type='bandpass'; fl.frequency.setValueAtTime(f,T); fl.frequency.exponentialRampToValueAtTime(f2,T+d); const g=AC.createGain(); g.gain.setValueAtTime(v,T); g.gain.exponentialRampToValueAtTime(.0001,T+d); s.connect(fl); fl.connect(g); g.connect(AC.destination); s.start(T); }catch(e){} }
const S_={ tick:()=>tone(1760,{d:.012,v:.03}), rip:()=>noise(.35), click:()=>{ tone(300,{d:.04,v:.08,type:'triangle'}); tone(180,{t:.05,d:.05,v:.08,type:'triangle'}); },
  drop:()=>{ tone(500,{f2:120,d:.35,type:'triangle',v:.12}); }, crack:()=>noise(.08,1500,3000,.3), pop:()=>{ noise(.3,500,4000,.15); [1047,1319,1568,2093].forEach((f,i)=>tone(f,{t:.15+i*.04,d:.4,type:'sine',v:.05})); },
  flip:()=>tone(500,{f2:1000,d:.06,type:'triangle',v:.1}), base:()=>tone(880,{d:.06,v:.04}), hit:()=>{ [784,1047,1319].forEach((f,i)=>tone(f,{t:i*.07,d:.2,v:.05})); tone(1568,{t:.22,d:.5,type:'triangle',v:.08}); },
  star:()=>{ [523,659,784,1047,1319,1568,2093].forEach((f,i)=>tone(f,{t:i*.045,d:.3,v:.05})); }, boot:()=>{ tone(1047,{d:.08}); tone(2093,{t:.09,d:.5}); }, insert:()=>{ tone(200,{f2:90,d:.15,type:'triangle',v:.12}); tone(1200,{t:.18,d:.04,v:.04}); } };

const el=(h)=>{ const d=document.createElement('div'); d.innerHTML=h.trim(); return d.firstChild; };
const hint=t=>{ st.querySelector('.q-hint')?.remove(); if(t) st.appendChild(el(`<div class="q-hint">${t}</div>`)); };
const flash=()=>{ const f=st.querySelector('.q-flash')||st.appendChild(el('<div class="q-flash"></div>')); f.classList.remove('q-go'); void f.offsetWidth; f.classList.add('q-go'); };
function burst(c,n=24){ const b=el('<div class="q-burst"></div>'); for(let i=0;i<n;i++){ const a=Math.random()*6.28, r=80+Math.random()*140; b.appendChild(el(`<i style="--c:${c};--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px"></i>`)); } st.appendChild(b); setTimeout(()=>b.remove(),1000); }

const DESIGNS={
  green:{name:'GREEN DITHER',dither:['#06140b','#1d4a2a','#4c9a4f','#b9ec8f']},
  amber:{name:'AMBER DITHER',dither:['#1a0a02','#6b2c06','#d9701c','#ffd08a']},
  blue:{name:'BLUE DITHER',dither:['#030a1f','#14306e','#3b78d8','#a9d4ff']},
  winter:{name:'WINTER ICE',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1},   // Dec 10: the standard Winter Run pack (blue, lighter and icier, ball turned 90°)
  /* Dec 15 · "special" packs for later rewards: Winter blue stays, the trim and lettering change (gold, silver, white…) */
  wgold:{name:'WINTER · GOLD',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1,lt:'linear-gradient(180deg,#fff6c2,#ffd93d 45%,#b8860b)',tint:'#d9a520',rule:'#ffd93d'},
  wsilver:{name:'WINTER · SILVER',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1,lt:'linear-gradient(180deg,#ffffff,#cfd6e2 45%,#7d8799)',tint:'#a7b0c0',rule:'#cfd6e2'},
  wwhite:{name:'WHITE · BLUE INK',dither:['#3f86c9','#a9d4ff','#e8f4ff','#ffffff'],rot:1,lt:'linear-gradient(180deg,#2b5bd2,#14306e)',sub:'#14306e',tint:'#ffffff',rule:'#14306e',shadow:'rgba(255,255,255,.6)'},
  wwgold:{name:'WHITE · GOLD',dither:['#7aa9d6','#cfe6fb','#f2f8ff','#ffffff'],rot:1,lt:'linear-gradient(180deg,#e7b52c,#a0700a)',sub:'#a0700a',tint:'#f5d061',rule:'#d9a520',shadow:'rgba(255,255,255,.6)'},
  wnavy:{name:'MIDNIGHT · GOLD',dither:['#020817','#0b2350','#1f5fae','#7fc1f2'],rot:1,lt:'linear-gradient(180deg,#fff6c2,#ffd93d 45%,#b8860b)',tint:'#1d2f5c',rule:'#ffd93d'},
  wplat:{name:'WINTER · PLATINUM',dither:['#123a66','#3f86c9','#9fd6f7','#f2fbff'],rot:1,lt:'linear-gradient(100deg,#ffffff,#dfe7f3 30%,#ffffff 50%,#b9c4d6 70%,#ffffff)',tint:'#e6ecf5',rule:'#ffffff',foil:1},
  purple:{name:'PURPLE DITHER',dither:['#0e0420','#3d1670','#8c4fd6','#e0c2ff'],rot:1},   // Dec 17: ball turned 90°, and it's the BIG PACK
  classic:{name:'CLASSIC FOIL'}};
/* one-colour pixel art: a dithered glow coming off a pixel basketball in the middle, 4 shades only */
const _dart={};
function ditherArt(pal,rot){ const key=pal.join()+(rot?'r':''); if(_dart[key]) return _dart[key];
  const W=48,H=72,cx=24,cy=39,R=11, B=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
  const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d');
  const pick=(v,x,y)=>{ const f=Math.max(0,Math.min(.999,v))*3, i=Math.floor(f); return pal[Math.min(3,i+((f-i)>B[(y&3)*4+(x&3)]?1:0))]; };
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const dx=x+.5-cx, dy=y+.5-cy, d=Math.hypot(dx,dy); let col;
    if(d<=R){ // the ball: lit from the top left, dark outline and seams
      const [ax,ay]=rot?[dy,dx]:[dx,dy], side=R*.42+R*.5*(ay/R)**2, seam=Math.abs(dx)<.6||Math.abs(dy)<.6||Math.abs(Math.abs(ax)-side)<.6;
      if(d>R-1.1||seam) col=pal[0]; else col=pick(1.3-((dx+dy*1.1)/R+1)*.3-(d/R)**3*.2,x,y); }
    else { const v=.85-Math.min(1,(d-R)/34)*1.0+.07*Math.sin((d-R)*.75)-(d-R<2.2?.5:d-R<4?.22:0); col=pick(Math.max(0,v),x,y); }
    g.fillStyle=col; g.fillRect(x,y,1,1); }
  // a few pixel sparkles in the lightest shade
  g.fillStyle=pal[3]; [[8,14],[39,20],[11,58],[37,62],[42,47]].forEach(([x,y])=>{ g.fillRect(x,y,1,1); g.fillRect(x-1,y,3,1); g.fillRect(x,y-1,1,3); });
  return _dart[key]=c.toDataURL(); }
/* Dec 16 · pack kinds. S.packs stays the total; S.pkq lists each pack's kind (anything earned the old way is a Standard pack) */
const PK={ std:{n:'STANDARD PACK',des:'winter',cards:3}, big:{n:'BIG PACK',des:'purple',cards:5}, rare:{n:'RARE PACK',des:'wwgold',cards:1} };
const PK_ORDER=['rare','big','std'];
function pkNorm(){ S.pkq ||= []; const n=S.packs||0; while(S.pkq.length<n) S.pkq.push('std'); if(S.pkq.length>n) S.pkq.splice(n); }
window.addPack=(t='std',n=1)=>{ pkNorm(); for(let i=0;i<n;i++) S.pkq.push(PK[t]?t:'std'); S.packs=(S.packs||0)+n; save(); };
window.pkHeld=t=>{ pkNorm(); return S.pkq.filter(x=>x===t).length; };
window.pkCur=()=>{ pkNorm(); if(S.pkSel && S.pkq.includes(S.pkSel)) return S.pkSel; return PK_ORDER.find(t=>S.pkq.includes(t))||'std'; };
let DES='winter'; const RING_DES=['green','amber','blue','purple'];
function packEl(w,des=DES){ const D=DESIGNS[des]||DESIGNS.classic, art=D.dither?`<div class="q-art a-dither" style="background-image:url(${ditherArt(D.dither,D.rot)})"></div><div class="q-wr"></div><i class="q-tb2"></i>`:D.p?`<div class="q-art a-${des}" style="--c1:${D.c1};--c2:${D.c2}">${D.p.map(([n,t],i)=>`<img class="p${i+1} ${D.p.length>1?'duo':''}" src="${pcut(t,n)}" alt="" onerror="this.remove()">`).join('')}</div><div class="q-wr"></div>`:'';
  const pk=_packEl(w); pk.classList.add('d-'+des); if(D.dither){ pk.classList.add('q-dith'); pk.style.setProperty('--tint',D.tint||D.dither[2]); }
  if(D.lt){ pk.classList.add('q-lt'); pk.style.setProperty('--lt',D.lt); pk.style.setProperty('--lsub',D.sub||'#fff'); pk.style.setProperty('--lrule',D.rule||'#fff'); if(D.shadow) pk.style.setProperty('--lsh',D.shadow); if(D.foil) pk.classList.add('q-foil'); } if(art){ pk.querySelector('.q-pb').insertAdjacentHTML('beforeend',art); pk.querySelector('.q-ball')?.remove(); } return pk; }
function _packEl(w){ return el(`<div class="q-pk" style="width:${w}px"><div class="q-pt"></div><div class="q-pb"><div class="q-ball"><svg viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="1.1"><circle cx="50" cy="50" r="48"/><path d="M2 50h96M50 2v96M16 16c18 16 18 52 0 68M84 16c-18 16-18 52 0 68"/></svg></div></div><div class="q-wm">NBA ARCADE</div><i class="q-rule"></i><div class="q-sub">${RUN_TXT()}</div><div class="q-stk q-rh">${(window.SC&&SC.EMB.find(e=>e[0]==='round'))?SC.EMB.find(e=>e[0]==='round')[3]('NYK'):`<span><b>'27</b><small>${RUN_WORD()} RUN</small></span>`}</div><div class="q-gl"></div></div>`); }
const S2={ whoosh:()=>noise(.35,250,1400,.12), swish:()=>noise(.14,1800,6000,.08), pip:(i=0)=>tone(1320+i*220,{t:i*.07,d:.05,v:.04}), thunk:()=>tone(160,{f2:80,d:.12,type:'triangle',v:.14}), cut:()=>tone(2400,{d:.01,v:.02}) };
const RANK={base:0,gold:1,holo:2,star:3}, PIPS={base:'◆',gold:'◆◆',holo:'◆◆◆',star:'★'}, PC={base:'#e8ecf2',gold:'#ffd93d',holo:'#b36bff',star:'#ff5fbf'};
/* Dec 17: steps change behind a soft dip to the room's dark (it used to be a bright white flash) */
function wo(then){ const w=st.appendChild(el('<div class="q-wo"></div>')); requestAnimationFrame(()=>requestAnimationFrame(()=>w.style.opacity=1)); S2.whoosh(); setTimeout(()=>{ then(); st.appendChild(w); requestAnimationFrame(()=>requestAnimationFrame(()=>w.style.opacity=0)); setTimeout(()=>w.remove(),520); },320); }
function clr(){ st.innerHTML=''; st.onclick=st.onpointermove=st.onpointerdown=st.onpointerup=st.onpointerleave=null; RUN++; }

function clr(){ const rm=st.querySelector('.q-room'); st.innerHTML=''; if(rm) st.appendChild(rm); else room(); st.onclick=st.onpointermove=st.onpointerdown=st.onpointerup=st.onpointerleave=null; RUN++; addX(); }
function addX(){ const x=el('<button class="ovx pfx-x" aria-label="Close">✕</button>'); x.onclick=e=>{ e.stopPropagation(); pfClose(); }; st.appendChild(x); }
/* ── Dec 16 · THE ROOM: the Mega Man tile pattern built as a real 3D room (back wall, side walls, ceiling, floor).
   It is darkest at the back, right behind the pack/card, and its colour follows the team of the card on screen. ── */
function room(){ if(st.querySelector('.q-room')) return; const r=el(`<div class="q-room"><div class="q-box"><i class="rw rbk"></i><i class="rw rl"></i><i class="rw rr"></i><i class="rw rt"></i><i class="rw rf"></i></div><i class="q-rvig"></i></div>`); st.prepend(r); sizeRoom(); roomTint(''); }
function sizeRoom(){ const r=st&&st.querySelector('.q-room'); if(!r) return; const W=st.clientWidth, H=st.clientHeight, p=Math.max(W,H)*.75, D=p*1.5;
  r.style.setProperty('--W',W+'px'); r.style.setProperty('--H',H+'px'); r.style.setProperty('--D',D+'px'); r.style.perspective=p+'px'; }
const hexRgb=h=>{ h=String(h||'#2160c8').replace('#',''); if(h.length===3) h=[...h].map(x=>x+x).join(''); const n=parseInt(h,16); return [n>>16&255,n>>8&255,n&255]; };
function hsl([r,g,b]){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2; if(mx===mn) return [0,0,l]; const d=mx-mn, s=l>.5?d/(2-mx-mn):d/(mx+mn);
  const h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; return [h*60,s,l]; }
function roomTint(team){ const r=st&&st.querySelector('.q-room'); if(!r) return;
  let h=215, s=.72;   // Mega Man blue before any card
  if(team){ const c=(window.TCOL?TCOL.get(team).p:'#2160c8'); const [H,S]=hsl(hexRgb(c)); h=H; s=S<.12?0:Math.max(.45,Math.min(.75,S)); }
  const C=(l,ss=s)=>`hsl(${h.toFixed(0)} ${(ss*100).toFixed(0)}% ${(l*100).toFixed(0)}%)`;
  r.style.setProperty('--t1',C(.36)); r.style.setProperty('--t2',C(.58)); r.style.setProperty('--t3',C(.52)); r.style.setProperty('--t4',C(.8,s*.8)); }
const teamOf=c=>{ try{ return c.p.c.t || (typeof P==='function'&&P(c.p.c.n)||{}).t; }catch(e){ return ''; } };
function light(p,x,y){ p.style.setProperty('--lx',(50+x*120).toFixed(1)); p.style.setProperty('--ly',(40+y*110).toFixed(1)); }
function shop(){
  if(!PF_DEMO) DES=PK[pkCur()].des;
  clr(); const W=st.clientWidth, H=st.clientHeight, pw=Math.min(210,W*.52,H*.5/1.6516), ph=pw*1.6516;
  /* Dec 14: no CHASE CARDS row; the pack's name sits on top, bigger; no PACKS/COLLECTION line under the button */
  const p=packEl(pw); p.classList.add('q-shopk'); p.style.left=(W/2-pw/2)+'px'; p.style.top=Math.max(80,(H-ph)/2-30)+'px';
  roomTint('');   // Dec 16: no box around the pack; the room is the backdrop
  st.appendChild(p);
  const by=Math.max(80,(H-ph)/2-30)+ph+48; const b=el(`<button class="q-btnp" style="top:${by+6}px">${S.packs>0||PF_DEMO?'OPEN':'NO PACKS LEFT'}</button>`); st.appendChild(b);
  { const t0=Math.max(80,(H-ph)/2-30); st.appendChild(el(`<div class="q-pcount q-ptitle" style="top:${Math.max(14,t0-22-62)}px">${S.welcome?'WELCOME PACK<small>5 CARDS INSIDE</small>':`${PF_DEMO?RUN_TXT():PK[pkCur()].n}<small>${PF_DEMO?5:PK[pkCur()].cards} CARD${PF_DEMO||PK[pkCur()].cards>1?'S':''} INSIDE</small>`}</div>`));
    /* more than one kind of pack waiting: chips to switch */
    if(!PF_DEMO){ const kinds=PK_ORDER.filter(t=>pkHeld(t)); if(kinds.length>1){ const row=el(`<div class="q-pkind" style="top:${by+56}px">${kinds.map(t=>`<button data-t="${t}" class="${t===pkCur()?'on':''}">${PK[t].n.replace(' PACK','')} ×${pkHeld(t)}</button>`).join('')}</div>`); row.querySelectorAll('button').forEach(x=>x.onclick=e=>{ e.stopPropagation(); S.pkSel=x.dataset.t; save(); wo(shop); }); st.appendChild(row); } } }
  const top0=Math.max(80,(H-ph)/2-30); const sh=el(`<div class="q-shd" style="left:${W/2-pw*.42}px;width:${pw*.84}px;top:${top0+ph+4}px"></div>`); st.insertBefore(sh,p);
  let tx=null, ty=0, cx=0, cy=0, my=RUN, t0=performance.now();
  st.onpointermove=e=>{ const r=st.getBoundingClientRect(); tx=(e.clientX-r.left)/r.width-.5; ty=(e.clientY-r.top)/r.height-.5; };
  st.onpointerleave=()=>{ tx=null; };
  (function sway(){ if(RUN!==my) return; const t=(performance.now()-t0)/1000, gx=tx===null?Math.sin(t*.7)*.28:tx, gy=tx===null?Math.sin(t*.9+1)*.18:ty; cx+=(gx-cx)*.08; cy+=(gy-cy)*.08;
    light(p,cx,cy); p.style.setProperty('--rx',(cx*26)+'deg'); p.style.setProperty('--ry',(-cy*18)+'deg'); p.style.translate=`0 ${Math.sin(t*2)*4}px`; sh.style.opacity=.75-Math.sin(t*2)*.15; requestAnimationFrame(sway); })();
  const go=()=>{ b.remove(); st.querySelectorAll('.q-pcount,.q-prow,.q-pkind').forEach(x=>x.remove()); RUN++; pfOpen(p); };
  b.onclick=e=>{ e.stopPropagation(); if(S.packs<=0 && !PF_DEMO){ pfClose(); return; } go(); };
  /* or swipe across the top of the pack, like tearing the strip */
  let sw=null; st.onpointerdown=e=>{ if(S.packs<=0 && !PF_DEMO) return; const r=p.getBoundingClientRect(); if(e.clientY>r.top-20 && e.clientY<r.top+r.height*.3 && e.clientX<r.left+r.width*.5) sw={x:e.clientX,r}; };
  st.onpointerup=e=>{ if(sw && e.clientX-sw.x>sw.r.width*.55) go(); sw=null; };
}
function ring(){
  clr(); const my=RUN, W=st.clientWidth, H=st.clientHeight, N=8, pw=Math.min(160,W*.4), ph=pw*1.6516, R=pw*1.7;
  const w=el(`<div class="q-ringw"><div class="q-floor"></div><div class="q-rot"></div></div>`), rot=w.querySelector('.q-rot'); st.appendChild(w);
  const ps=[...Array(N)].map((_,i)=>{ const p=packEl(pw, RING_DES[i%RING_DES.length]); p.dataset.des=RING_DES[i%RING_DES.length]; p.style.left=(-pw/2)+'px'; p.style.top=(-ph/2)+'px'; p.style.transform=`rotateY(${i*360/N}deg) translateZ(${R}px)`; rot.appendChild(p); return p; });
  hint('SWIPE TO SPIN · TAP TO PICK A PACK');
  let a=-360/N*3, v=-.25, drag=null, target=null, moved=0;
  const draw=()=>{ rot.style.transform=`translateZ(${-R}px) rotateY(${a}deg)`; ps.forEach((p,i)=>{ const ang=((i*360/N+a)%360+540)%360-180, c=Math.cos(ang*Math.PI/180); p.style.filter=`brightness(${.45+.55*Math.max(0,c)}) drop-shadow(0 14px 18px rgba(0,0,0,.5))`; light(p,-ang/90,-.05); }); };
  (function loop(){ if(RUN!==my) return; if(!drag){ if(target!==null){ a+=(target-a)*.16; if(Math.abs(target-a)<.3){ a=target; } } else a+=v; } draw(); requestAnimationFrame(loop); })();
  st.onpointerdown=e=>{ drag={x:e.clientX,a}; moved=0; target=null; };
  st.onpointermove=e=>{ if(!drag) return; const dx=e.clientX-drag.x; moved=Math.max(moved,Math.abs(dx)); a=drag.a+dx*.45; };
  st.onpointerup=e=>{ if(!drag) return; const was=drag; drag=null; const step=360/N; target=Math.round(a/step)*step;
    if(moved<8){ const fi=((Math.round(-target/step)%N)+N)%N; S_.click(); setTimeout(()=>{ if(RUN===my) choose(ps[fi]); },260); } else S2.whoosh(); };
  function choose(src){ const r=src.getBoundingClientRect(), sr=st.getBoundingClientRect(); hint('');
    const bw=Math.min(W*.66,H*.64/1.6516), big=packEl(r.width, src.dataset.des); big.classList.add('q-big'); big.style.left=(r.left-sr.left)+'px'; big.style.top=(r.top-sr.top)+'px'; st.appendChild(big);
    w.style.opacity=0; w.style.transform='scale(1.4)';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ big.style.width=bw+'px'; big.style.left=(W/2-bw/2)+'px'; big.style.top=(H*.14)+'px'; }));
    setTimeout(()=>{ w.remove(); cut(big,bw); },650); }
}
function cut(big,bw){
  const my=RUN, W=st.clientWidth, H=st.clientHeight, bh=bw*1.6516, x0=W/2-bw/2, y0=H*.14, ly=y0+bh*.066;
  st.appendChild(el(`<div class="q-cutl" style="left:${x0}px;width:${bw}px;top:${ly}px"></div>`));
  const tr=el(`<div class="q-trail" style="left:${x0}px;top:${ly}px;width:0"></div>`); st.appendChild(tr);
  const fg=el(`<div class="q-finger" style="left:${x0}px;top:${ly+6}px;--fx:${bw}px">👆</div>`); st.appendChild(fg);
  hint('SWIPE ACROSS THE TOP TO OPEN ▶');
  (function br(){ if(RUN!==my || big.classList.contains('q-torn')) return; const t=performance.now()/1000; light(big,Math.sin(t*.8)*.3,Math.sin(t*.6)*.2-.1); requestAnimationFrame(br); })();
  let on=false, t=0, lt=0; const sr=()=>st.getBoundingClientRect();
  st.onpointerdown=e=>{ const x=e.clientX-sr().left; if(x<x0+bw*.4){ on=true; fg.remove(); } };
  st.onpointermove=e=>{ if(!on) return; const x=e.clientX-sr().left; t=Math.max(t,Math.min(1,(x-x0)/bw)); tr.style.width=(t*bw)+'px'; if(t-lt>.05){ lt=t; S2.cut(); }
    if(t>=.92){ on=false; st.onpointermove=st.onpointerdown=st.onpointerup=null; open(); } };
  st.onpointerup=()=>{ on=false; if(t<.92){ t=0; lt=0; tr.style.width='0'; } };
  function open(){ tr.style.width=bw+'px'; S_.rip(); hint(''); st.querySelector('.q-cutl')?.remove(); setTimeout(()=>tr.remove(),250);
    big.classList.add('q-torn'); flash();
    const cards=pfPull().sort((a,b)=>RANK[a.r]-RANK[b.r]);
    setTimeout(()=>{ if(RUN===my){ big.remove(); deal(cards,bw); } },450); }
}

/* the real pull: one pack used, cards kept. Rarity for the reveal: a NEW player glows, a duplicate is a plain card */
const PF_DEMO=new URLSearchParams(location.search).has('autopack');   // Card Studio preview: nothing is saved
function pfPull(){ let got; if(PF_DEMO){ got=pullPack().map(p=>({...p,k:p.x?'x_'+p.r:p.r,isNew:Math.random()<.5})); } else { const kind=pkCur(); pkNorm(); const ki=S.pkq.lastIndexOf(kind); if(ki>=0) S.pkq.splice(ki,1); S.packs=Math.max(0,(S.packs||0)-1); try{ window.msNote&&msNote('pack'); }catch(e){} if(kind==='std' && S.dailyHeld>0){ S.dailyHeld--; S.dpOpened=(S.dpOpened||0)+1; } S.welcome=false; if(!S.done?.pack && typeof complete==='function') setTimeout(()=>complete('pack'),400); got=keep(pullPack(kind)); save(); }
  const TIER={starter:'base',neon:'base',ice:'gold',blackout:'gold',mosaic:'holo',gold:'star'};   // how big a hit each rarity is in the reveal
  return got.map(p=>({p, r: p.x ? 'star' : (TIER[p.r]||'base')})); }   /* Dec 30: a pack-only card gets the biggest reveal */
function pfLabel(c){ const p=c.p, key=p.k||p.r; const R=(typeof CRK!=='undefined'&&CRK[key])||{n:''}, chip=`<b class="rch rc-${key}">${R.n}</b>`;
  const lg = p.x ? `<span class="pflg">★ LEGEND CARD ★</span>` : '';   /* Dec 31 (Dave): blinking LEGEND CARD under a Legend pull */
  return (p.isNew ? `NEW ${chip} CARD!${p.x?' +'+XR_XP+' EXP':''}` : `${chip} DUPLICATE · +${p.x?XR_XP:(typeof DUPE_XP!=='undefined'?DUPE_XP:40)} EXP`)+lg; }
/* preload + decode every image the cards will show; deal() waits for it (at most ~1.2 s) */
function pfPreload(cards){ const srcs=new Set(); cards.forEach(c=>{ try{ cardEl(c).querySelectorAll('img').forEach(i=>i.getAttribute('src')&&srcs.add(i.src)); }catch(_){} });
  cards._pre=Promise.all([...srcs].map(s=>{ const im=new Image(); im.src=s; return (im.decode?im.decode():new Promise(r=>{ im.onload=im.onerror=r; })).catch(()=>{}); })); return cards._pre; }
function pfReady(cards){ const p=cards._pre||pfPreload(cards); return Promise.race([p, new Promise(r=>setTimeout(r,1200))]); }
function cardEl(c){ const p=c.p, inner = pcard(p.c.n,{r:p.k||p.r,noTap:1});
  return el(`<div class="q-cd q-nx r-${c.r}"><div class="q-in"><div class="q-bk">${window.cbCur?cbCur():CARD_BACK}</div><div class="q-fc">${inner}</div></div></div>`); }
function stack(cards,big,bw){
  const my=RUN, W=st.clientWidth, H=st.clientHeight, cw=Math.min(250,W*.64,H*.6/1.4), ch=cw*1.4, cx=W/2-cw/2, cy=H*.07;
  const bx=parseFloat(big.style.left), byy=parseFloat(big.style.top), bh=bw*1.6516;
  const els=cards.map((c,i)=>{ const e=cardEl(c); e.classList.add('q-sk'); if(RANK[c.r]<2) e.classList.add('q-up'); e.style.width=bw*.86+'px'; e.style.left=(bx+bw*.07)+'px'; e.style.top=(byy+bh*.08)+'px'; e.style.zIndex=15-i; st.insertBefore(e,big); return e; });
  big.style.zIndex=20;
  // cards peek out of the open top, then the wrapper drops away and the stack settles in the middle
  requestAnimationFrame(()=>requestAnimationFrame(()=>els.forEach(e=>e.style.top=(byy-bh*.18)+'px')));
  setTimeout(()=>{ big.classList.add('q-drop'); S2.whoosh(); els.forEach((e,i)=>{ e.style.width=cw+'px'; e.style.left=(cx+i*1.5)+'px'; e.style.top=(cy+i*1.5)+'px'; e.style.zIndex=30-i; }); },500);
  setTimeout(()=>big.remove(),1400);
  const pips=el(`<div class="q-pips" style="top:${cy+ch+16}px"></div>`); st.appendChild(pips);
  const ff=el('<button class="q-ffb">SKIP ⏩</button>'); ff.onclick=e=>{ e.stopPropagation(); done(); }; st.appendChild(ff);
  let k=0, down=null, busy=true, over=false;
  const show=()=>{ const c=cards[k], e=els[k]; if(!e) return; const n=PIPS[c.r];
    pips.innerHTML=[...n].map((s,i)=>`<i style="--pc:${PC[c.r]};animation-delay:${i*.08}s">${s}</i>`).join('')+`<small class="q-pfl" style="color:${PC[c.r]}">${pfLabel(c)}</small>`; [...n].forEach((_,i)=>S2.pip(i));
    if(c.r!=='base'){ e.style.setProperty('--tz',PC[c.r]); e.classList.add('q-hitglow'); }
    if(RANK[c.r]>=2 && !e.classList.contains('q-up')){ e.classList.add('q-tease','q-shake'); hint('A HIT! TAP TO FLIP'); }
    else { sparkle(e,c); hint(k===0?'TAP OR SWIPE FOR THE NEXT CARD':''); }
    busy=false; };
  function sparkle(e,c){ if(c.r==='base') return; const s=el(`<div class="q-spk" style="--sc:${PC[c.r]}">${[...Array(c.r==='star'?12:7)].map((_,i)=>`<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;font-size:${10+Math.random()*12}px;animation-delay:${Math.random()*1.4}s">✦</i>`).join('')}</div>`); e.appendChild(s); }
  setTimeout(()=>{ if(RUN===my) show(); },1150);
  st.onpointerdown=e=>{ if(busy||over) return; down={x:e.clientX}; const t=els[k]; if(t){ t.style.transition='none'; } };
  st.onpointermove=e=>{ if(!down||busy) return; const dx=e.clientX-down.x, t=els[k]; if(t && t.classList.contains('q-up')) t.style.transform=`translateX(${dx}px) rotate(${dx*.06}deg)`; };
  st.onpointerup=e=>{ if(!down||busy) return; const dx=e.clientX-down.x; down=null; const t=els[k], c=cards[k]; if(!t) return; t.style.transition='';
    if(!t.classList.contains('q-up')){ busy=true; t.classList.remove('q-shake'); t.classList.add('q-up'); S_.flip(); setTimeout(()=>{ t.classList.remove('q-tease'); flash(); burst(PC[c.r],c.r==='star'?44:28); c.r==='star'?S_.star():S_.hit(); sparkle(t,c); hint('SWIPE FOR THE NEXT CARD'); busy=false; },300); return; }
    busy=true; const dir=dx>25?1:-1; t.style.transform=`translate(${dir*W*1.1}px,-30px) rotate(${dir*22}deg)`; t.classList.add('q-gone'); S2.swish(); pips.innerHTML='';
    setTimeout(()=>t.style.display='none',450); k++; if(k>=cards.length){ over=true; setTimeout(done,350); } else setTimeout(show,260); };
  function done(){ if(RUN!==my || done.d) return; done.d=1; wo(()=>results(cards)); }
}
/* ── Dec 16 · THE DEAL, after Pokémon TCG Pocket: the cards rise up from the bottom one at a time and slide
   sideways as you go (swipe or tap). Mosaic and Gold cards spin in 3D with a flash. The room takes each card's team colour. ── */
function deal(cards, bw){
  const my=RUN, W=st.clientWidth, H=st.clientHeight, cw=Math.min(260,W*.66,H*.56/1.4), ch=cw*1.4;
  const cx=W/2-cw/2, cy=Math.max(54,(H-ch-70)/2);
  const pips=el(`<div class="q-pips" style="top:${cy+ch+16}px"></div>`); st.appendChild(pips);
  const ff=el('<button class="q-ffb">SKIP ⏩</button>'); ff.onclick=e=>{ e.stopPropagation(); done(); }; st.appendChild(ff);
  let k=0, down=null, busy=true, over=false, e=null;
  const big=c=>RANK[c.r]>=2;
  function make(i, from){ const c=cards[i], x=cardEl(c); x.classList.add('q-sk','q-deal2','q-up'); x.style.width=cw+'px'; x.style.left=cx+'px'; x.style.top=cy+'px'; x.style.zIndex=10;
    x.style.transform = from==='up' ? `translateY(${H-cy+40}px)` : `translateX(${W}px)`; st.appendChild(x);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ x.style.transform='none'; }));
    /* Dec 17: the Dec 16 fix rebuilt the card face after it landed, which made the player vanish for a moment on phones.
       Now the art is preloaded before the deal (pfPreload), and a landed card only gets a gentle repaint nudge that keeps its images. */
    setTimeout(()=>{ const f=x.querySelector('.q-fc'); if(f){ f.style.opacity='.999'; requestAnimationFrame(()=>{ f.style.opacity=''; }); } }, 700);
    roomTint(teamOf(c));
    try{ attachTilt(x, ()=>x.querySelector('.kc6'), .55); }catch(_){}
    return x; }
  const show=()=>{ const c=cards[k]; if(!e) return; const n=PIPS[c.r];
    const pip=()=>{ pips.innerHTML=[...n].map((s,i)=>`<i style="--pc:${PC[c.r]};animation-delay:${i*.08}s">${s}</i>`).join('')+`<small class="q-pfl">${pfLabel(c)}</small>`; [...n].forEach((_,i)=>S2.pip(i)); };
    if(big(c)){ busy=true; e.style.setProperty('--tz',PC[c.r]); e.classList.add('q-spin'); st.classList.add('q-lit'); S_.flip();
      setTimeout(()=>{ if(RUN!==my) return; flash(); burst(PC[c.r],c.r==='star'?44:28); c.r==='star'?S_.star():S_.hit(); sparkle(e,c); if(c.r==='star') e.classList.add('q-hitglow'); pip(); hint(''); busy=false; },650);
      setTimeout(()=>{ e&&e.classList.remove('q-spin'); },1300); }
    else { sparkle(e,c); pip(); hint(k===0?'TAP OR SWIPE FOR THE NEXT CARD':''); busy=false; } };
  function sparkle(x,c){ return;   /* Dec 16: no sparkles on the cards */ if(c.r==='base') return; const s=el(`<div class="q-spk" style="--sc:${PC[c.r]}">${[...Array(c.r==='star'?12:7)].map(()=>`<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;font-size:${10+Math.random()*12}px;animation-delay:${Math.random()*1.4}s">✦</i>`).join('')}</div>`); x.appendChild(s); }
  busy=true; pfReady(cards).then(()=>{ if(RUN!==my) return; e=make(0,'up'); setTimeout(()=>{ if(RUN===my) show(); }, 700); });
  st.onpointerdown=ev=>{ if(busy||over||!e) return; down={x:ev.clientX}; e.style.transition='none'; };
  st.onpointermove=ev=>{ if(!down||busy||!e) return; const dx=ev.clientX-down.x; e.style.transform=`translateX(${dx}px)`; };
  st.onpointerup=ev=>{ if(!down||busy||!e) return; const dx=ev.clientX-down.x; down=null; const t=e; t.style.transition='';
    /* Dec 17: a tap or a swipe either way shows the next card (the card leaves the way it was swiped) */
    busy=true; st.classList.remove('q-lit'); t.style.transform=`translateX(${dx>25?W:-W}px)`; t.classList.add('q-gone'); S2.swish(); pips.innerHTML=''; hint('');
    setTimeout(()=>t.remove(),500); k++;
    if(k>=cards.length){ over=true; setTimeout(done,350); } else { e=make(k,'side'); setTimeout(()=>{ if(RUN===my) show(); },480); } };
  function done(){ if(RUN!==my || done.d) return; done.d=1; st.classList.remove('q-lit'); roomTint(''); wo(()=>results(cards)); }
}
function results(cards){
  clr(); const my=RUN, W=st.clientWidth, H=st.clientHeight, N=cards.length;
  /* Dec 16: layout by pack: Standard 2 + 1, Big 3 + 2, Rare one big card in the middle */
  const rw = N===1 ? Math.min(190,W*.5,H*.42/1.4) : Math.min(N===3?118:104, W*(N===3?.34:.27)), rh=rw*1.4, g=12, y1 = N===1 ? Math.max(70,(H-rh)/2-50) : H*.2, y2=y1+rh+30;
  st.appendChild(el(`<div class="q-res-t">PACK RESULTS</div>`));
  let COLL=pfColl()-cards.filter(c=>c.p.isNew).length;
  const top = N===3 ? 2 : N===1 ? 1 : 3;
  const rowX = (k, n) => W/2 - (n*rw + (n-1)*g)/2 + k*(rw+g);
  const pos=cards.map((c,i)=> i<top ? [rowX(i, Math.min(top,N)), y1] : [rowX(i-top, N-top), y2]);
  const els=cards.map((c,i)=>{ const e=cardEl(c); e.classList.add('q-rc','q-up','q-pop'); e.style.width=rw+'px'; e.style.left=pos[i][0]+'px'; e.style.top=pos[i][1]+'px'; e.style.animationDelay=(.25+i*.09)+'s'; st.appendChild(e);
    const dupe=!c.p.isNew; const t=el(`<div class="q-rtag ${dupe?'q-d':'q-n'}" style="left:${pos[i][0]}px;width:${rw}px;right:auto;top:${pos[i][1]+rh+7}px">${dupe?`DUPE · +${c.p.x?XR_XP:(typeof DUPE_XP!=='undefined'?DUPE_XP:40)} EXP`:'★ NEW'}</div>`); st.appendChild(t);
    setTimeout(()=>{ if(RUN===my) S2.pip(0); },250+i*90); return e; });
  const by=(N===1?y1:y2)+rh+34; const b=el(`<button class="q-btnp" style="top:${Math.min(by,H-150)}px">NEXT ▶</button>`); st.appendChild(b);
  const bd=el('<div class="q-binder">CARDS</div>'), tot=el(`<div class="q-tot">COLLECTION<b>${COLL.toLocaleString()}</b></div>`); st.appendChild(bd); st.appendChild(tot);
  b.onclick=e=>{ e.stopPropagation(); b.remove(); st.querySelectorAll('.q-rtag,.q-res-t').forEach(x=>x.style.opacity=0); tot.style.opacity=1;
    const tx=W/2-rw/2, ty=H-16-44/2-rh/2;
    els.forEach((c,i)=>setTimeout(()=>{ if(RUN!==my) return; c.classList.remove('q-pop'); c.style.left=tx+'px'; c.style.top=ty+'px'; c.style.transform='scale(.18) rotate(-8deg)'; c.style.opacity='.0';
      setTimeout(()=>{ bd.classList.add('bump'); S2.thunk(); if(cards[i].p.isNew) COLL++; tot.querySelector('b').textContent=COLL.toLocaleString(); setTimeout(()=>bd.classList.remove('bump'),140); },520); },i*130));
    setTimeout(()=>{ if(RUN!==my) return; if(PF_DEMO) wo(shop); else if(S.packs>0) wo(shop); else pfClose(true); },cards.length*130+1500); };
}


/* ── OPENING (Dec 10): one pack, no ring, no swipe. Tap OPEN and the pack opens itself with one of these
   video-game openers (chosen in Card Studio → PACKS; ?pk=<key> to try one). Then the cards rise as before. ── */
const OPENERS={
  boss:{n:'BOSS BLAST',d:'Mega Man: the pack flashes and shakes, then bursts into rings of pixel orbs and the cards are left behind.'},
  block:{n:'? BLOCK',d:'Mario: the pack gets bumped from below twice, flashes like a ? block, and the cards pop out the top.'},
  warp:{n:'WARP',d:'Zelda / Metroid: the pack dissolves upward in scanlines of light and the cards beam down in its place.'},
  chest:{n:'TREASURE',d:'Zelda chest: the pack lifts, light rays pour out from behind it, and it opens with a fanfare.'},
  charge:{n:'CHARGE SHOT',d:'Mega Man buster: the pack charges up through three colours, then fires and splits open.'},
};
const pkOpener_=()=>{ const q=new URLSearchParams(location.search).get('pk'); return OPENERS[q]?q:'charge'; };   // Dec 15: CHARGE SHOT is the opener (then the wrapper dissolves)
function pfOpen(p){
  const my=RUN, W=st.clientWidth, H=st.clientHeight, pw=parseFloat(p.style.width);
  /* Dec 16: measure in the stage's own units (on desktop the whole app is scaled, so screen rects don't line up) */
  const x0=parseFloat(p.style.left), y0=parseFloat(p.style.top), ph=pw*1057/640, cutY=y0+ph*.075;
  st.querySelector('.q-shd')?.classList.add('q-gone'); hint('');
  /* Dec 17: pull the cards now and start loading their art while the pack rips, so every card lands with its player */
  const pulled=pfPull().sort((a,b)=>RANK[a.r]-RANK[b.r]); pfPreload(pulled);
  /* 1 · a streak of light runs across the top strip */
  const sk=el(`<div class="q-streak" style="left:${x0}px;top:${cutY}px;width:${pw}px"></div>`); st.appendChild(sk); S2.cut&&S2.cut();
  setTimeout(()=>{ if(RUN!==my) return; S_.rip();
    /* 2 · the strip tears off and flies away (Dec 27: no rainbow light out of the opening, Dave) */
    const fl=p.cloneNode(true); fl.classList.add('q-flap'); fl.style.clipPath='inset(0 0 92.5% 0)'; p.style.clipPath='inset(7.5% 0 0 0)'; st.appendChild(fl);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ fl.style.translate=`${pw*.75}px ${-ph*.45}px`; fl.style.rotate='24deg'; fl.style.opacity='0'; }));
    sk.remove();
    const sp=el(`<div class="q-spk q-spk2" style="left:${x0}px;top:${cutY-ph*.5}px;width:${pw}px;height:${ph*.5}px;--sc:#fff">${[...Array(10)].map(()=>`<i style="left:${Math.random()*100}%;top:${Math.random()*100}%;font-size:${8+Math.random()*12}px;animation-delay:${Math.random()*.6}s">✦</i>`).join('')}</div>`); st.appendChild(sp);
    setTimeout(()=>{ fl.remove(); },900);
    /* 3 · the pack drops away off the bottom and the first card rises in its place */
    setTimeout(()=>{ if(RUN!==my) return; p.classList.add('q-sink'); p.style.translate=`0 ${H-y0+40}px`; S2.whoosh();
      const cards=pulled;
      setTimeout(()=>{ if(RUN!==my) return; deal(cards,pw); },260);
      setTimeout(()=>{ p.remove(); sp.remove(); },900); },700);
  },380);
}
function pfClose(toCards){ RUN++; if(st){ st.remove(); st=null; } if(toCards && cur!=='cards') go('cards'); else render(); }
openPack = function(){
  if((S.packs||0)<=0 && !PF_DEMO){ say('No packs yet · fill your Missions bar to earn one'); return; }
  document.getElementById('pfx')?.remove();
  st=document.createElement('div'); st.id='pfx'; st.className='q-stage pro'; document.getElementById('app').appendChild(st);
  if(!window._pfRs){ window._pfRs=1; addEventListener('resize',()=>sizeRoom()); }
  RUN++; shop();
};
// static pack art for the Cards page panel (uses packflow.css via .pfmini)
window.pfPackHtml=(w=64,opened)=>{ try{ const p=packEl(w, S.packs>0?PK[pkCur()].des:'winter');
  if(opened){ p.classList.add('q-torn'); return `<div class="pfmini pfopen" style="--w:${w}px"><div class="cbpeek">${typeof cbCur==='function'?cbCur():''}</div>${p.outerHTML}</div>`; }   /* Dec 31: today's pack opened: torn open, a card back sticking out */
  return `<div class="pfmini">${p.outerHTML}</div>`; }catch(e){ return ''; } };
// Card Studio › PACKS shows every pack design through ?sample&packgrid (the real pack art, side by side)
if(/[?&]packgrid/.test(location.search)) setTimeout(()=>{ document.querySelectorAll('.ov,.greet,.dsplash,.tip').forEach(e=>e.remove());
  const g=document.createElement('div'); g.id='pkgrid'; g.innerHTML=`<style>#pkgrid{position:fixed;inset:0;z-index:5000;overflow:auto;background:#0b1428;padding:16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:18px 12px;align-content:start}
    #pkgrid figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:8px}#pkgrid .pw{position:relative;width:110px;height:182px}#pkgrid .pfmini{position:absolute;left:0;top:0;width:150px;transform:scale(.733);transform-origin:0 0}
    #pkgrid .q-pk{animation:none!important}#pkgrid figcaption{font-family:'Press Start 2P',monospace;font-size:6px;color:#ffd93d;text-align:center;line-height:1.7}</style>`+
    Object.entries(DESIGNS).map(([k,D])=>{ const p=packEl(150,k); return `<figure><div class="pw"><div class="pfmini">${p.outerHTML}</div></div><figcaption>${D.name}${k==='winter'?'<br>(STANDARD)':''}</figcaption></figure>`; }).join('');
  document.body.appendChild(g); }, 2200);
// Card Studio's PACKS tab opens NEXT with ?sample&autopack&pk=<opener> to preview an opening
if(PF_DEMO) setTimeout(()=>{ document.querySelectorAll('.ov,.greet,.dsplash').forEach(e=>e.remove()); openPack(); setTimeout(()=>document.querySelector('#pfx .q-btnp')?.click(),1200); },2600);
})();
