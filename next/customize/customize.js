/* Card customize mockups · LOCKER ROOM and WORKBENCH */
(function(){
const {card,FIN,BOR,BGS,OVL,EMB,SLV,PLAYERS}=SC;
const $=s=>document.querySelector(s);
const NONE=(n)=>[['',n,'']];
/* the slots, with the pieces in each (the first few are unlocked; the rest show how you'd earn them) */
const SLOTS=[
  ['bg','BACKDROP','🎨',BGS.map(b=>[b[0]==='dots'?'':b[0],b[1],b[2]])],
  ['fx','FOIL','✨',NONE('NO FOIL').concat(FIN.map(f=>[f[0],f[1],f[2]]))],
  ['border','FRAME','🖼',BOR.map(b=>[b[0],b[1],b[2]])],
  ['ovl','OVERLAY','🌟',NONE('NONE').concat(OVL.map(o=>[o[0],o[1],o[2]]))],
  ['emb','STICKER','🏷',NONE('NONE').concat(EMB.map(e=>[e[0],e[1],e[2]]))],
  ['sleeve','CASE','📦',[['','RAW','No protection.'],...SLV.filter(s=>s[0]!=='raw').map(s=>[s[0],s[1],s[2]])]],
];
const UNLOCK=['CARD LV 3','PULL FROM A HOLO PACK','7-DAY STREAK','CARD LV 5','ALL-STAR WEEK','WIN A RUN','PULL FROM A STAR PACK'];
const OPEN_N={bg:3,fx:4,border:2,ovl:3,emb:2,sleeve:3};
const lockOf=(slot,i)=> i<OPEN_N[slot]?null:UNLOCK[(i*3+slot.length)%UNLOCK.length];
/* shop picks: the backdrops each foil is tuned for. Anything else is allowed, but the backdrop gets toned down */
const ALL=['','glow','sky','checker','tiedye','argyle'];
const PAIR={'':ALL,shine:ALL,confetti:ALL,glints:ALL,starlight:['','glow'],cosmos:['','sky'],sparkle:['','glow','checker'],holo:['','glow'],ice:['','glow'],gold:['','checker','glow'],
  prizm:['','glow'],glitter:['','sky','checker'],galaxy:['glow',''],neon:['glow',''],sunset:['','sky'],disco:['glow','']};
const clash=(bg,fx)=>!!fx && !(PAIR[fx]||ALL).includes(bg);
const isPick=(bg,fx)=>!!fx && (PAIR[fx]||[]).includes(bg) && (PAIR[fx]||[]).length<ALL.length;

let LO={bg:'',fx:'',border:'silver',ovl:'',emb:'ball',sleeve:'',p:0}, MODE='shop', SLOT='fx', SEL=null;
try{ MODE=localStorage.getItem('cz-mode')||'shop'; }catch(e){}
const LOADS=[null,null,null]; let LD=0;
const nameOf=(slot,v)=>((SLOTS.find(s=>s[0]===slot)[3].find(x=>x[0]===v))||[])[1]||'—';
const cardFor=o=>card({...LO,...o,awards:[]});

/* the equipment manager's lines */
function say(o){ const fx=o.fx??LO.fx, bg=o.bg??LO.bg;
  if(SEL&&SEL.lock) return `That one's still locked up. ${SEL.lock.toLowerCase().replace(/^./,c=>c.toUpperCase())} and I'll hang it in your locker.`;
  if(clash(bg,fx)) return `Loud fit! I'll dim that backdrop so the ${nameOf('fx',fx).toLowerCase()} can shine.`;
  if(isPick(bg,fx)) return `${nameOf('fx',fx).replace(/^./,c=>c).toLowerCase().replace(/^./,c=>c.toUpperCase())} on ${nameOf('bg',bg).toLowerCase()}? Coach approves.`;
  if(!fx) return `Hey rook! Pick a cubby and I'll get your card game-ready.`;
  return `Lookin' sharp. Tilt it under the lights.`; }

function who(){ $('#who').innerHTML=PLAYERS.slice(0,8).map((p,i)=>`<button class="${i===LO.p?'on':''}" data-p="${i}">${p[1].toUpperCase()}</button>`).join('');
  $('#who').querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ LO.p=+b.dataset.p; SEL=null; draw(); }); }
function draw(){ document.querySelectorAll('.mode button').forEach(b=>b.classList.toggle('on',b.dataset.m===MODE)); who(); (MODE==='shop'?shop:bench)(); watch(); }

/* ═══ LOCKER ROOM ═══ */
function shop(){
  const S=SLOTS.find(s=>s[0]===SLOT), view={...LO, ...(SEL?{[SLOT]:SEL.v}:{})}, P=PLAYERS[LO.p], {TC,TC2}=window.BACKS2||{TC:{},TC2:{}};
  const keeper=window.BB?(()=>{ try{ const ch=BB.ORDER[0]; return BB.url(BB.token(ch,BB.fresh(ch))); }catch(e){ return ''; } })():'';
  $('#view').innerHTML=`<div class="shop" style="--tc:${TC[P[2]]||P[4]||'#1d428a'};--tc2:${TC2[P[2]]||'#ffd93d'}"><div class="lights"><i></i><i></i><i></i></div><div class="sign"><b>${(P[3]||'HOME').toUpperCase()}</b><small>LOCKER ROOM · CARDS SUITED UP HERE</small></div>
    <div class="room"><div class="keeper" style="position:absolute">${keeper?`<img src="${keeper}" alt="">`:''}<div class="bub">${say(view)}</div></div>
      <div class="stall" id="stall"><span class="np">${P[1].toUpperCase()}</span><i class="door l"></i><i class="door r"></i>
        <div class="back"><div class="cwrap ${view.sleeve?'slvwrap':''}">${cardFor(view)}<div class="stamp" id="stamp">GAME READY!</div></div></div></div></div>
    <div class="counter"></div>
    <div class="stations">${SLOTS.map(([k,n,ic])=>`<button class="st ${k===SLOT?'on':''}" data-s="${k}"><i>${ic}</i><b>${n}</b><small>${nameOf(k,LO[k])}</small></button>`).join('')}</div>
    <div class="shelf"><h4>${S[1]} CUBBY <span>${S[3].filter((_,i)=>!lockOf(SLOT,i)).length}/${S[3].length} UNLOCKED</span></h4>
      <div class="row" id="row">${S[3].map(([v,n],i)=>{ const lk=lockOf(SLOT,i), o={[SLOT]:v}, b=SLOT==='bg'?v:LO.bg, f=SLOT==='fx'?v:LO.fx, cur=(SEL?SEL.v:LO[SLOT])===v;
        return `<div class="sw ${lk?'lk':''} ${cur?'sel':''}" data-i="${i}">${isPick(b,f)&&(SLOT==='bg'||SLOT==='fx')?'<span class="ctag pick">★ COACH\'S PICK</span>':clash(b,f)&&(SLOT==='bg'||SLOT==='fx')?'<span class="ctag clash">TONED DOWN</span>':''}
          <div class="cb">${cardFor({...o,size:'sm'})}</div>${lk?'<span class="lock">🔒</span>':''}<p>${n}${lk?`<br><span style="color:#ff8fa0">${lk}</span>`:''}</p></div>`; }).join('')}</div>
      <button class="print ${SEL&&SEL.lock?'lk':''}" id="pr">${SEL&&SEL.lock?'🔒 LOCKED · '+SEL.lock:'SUIT UP ▶'}</button></div></div>`;
  $('#view').querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ SLOT=b.dataset.s; SEL=null; draw(); });
  $('#view').querySelectorAll('.sw').forEach(w=>w.onclick=()=>{ const i=+w.dataset.i, [v]=S[3][i], lk=lockOf(SLOT,i); SEL={v,lock:lk}; if(!lk){ LO[SLOT]=v; SEL=null; } const x=$('#row').scrollLeft; draw(); $('#row').scrollLeft=x; });
  $('#pr').onclick=()=>{ if(SEL&&SEL.lock){ toast('Not unlocked yet'); return; } const s=$('#stamp'), st=$('#stall'); [s,st].forEach(e=>e.classList.remove('go','slam')); void s.offsetWidth; s.classList.add('go'); st.classList.add('slam'); toast('Saved to your card'); };
  const r=$('#row'), sel=r.querySelector('.sel'); if(sel) r.scrollLeft=sel.offsetLeft-r.clientWidth/2+sel.offsetWidth/2;
}

/* ═══ WORKBENCH ═══ */
function bench(){
  const S=SLOTS.find(s=>s[0]===SLOT), L=S[3];
  let i=SEL?SEL.i:Math.max(0,L.findIndex(x=>x[0]===LO[SLOT]));
  const [v,n,d]=L[i], lk=lockOf(SLOT,i), view={...LO,[SLOT]:v}, b=view.bg, f=view.fx;
  const status=lk?`<span class="lkt">🔒 ${lk}</span>`:clash(b,f)?`<span class="cl">⚠ BACKDROP TONED DOWN SO THE FOIL LEADS</span>`:isPick(b,f)?`<span class="pk">★ GREAT PAIR</span>`:'';
  $('#view').innerHTML=`<div class="bench"><div class="bt">CARD WORKBENCH<span>${(PLAYERS[LO.p][0]+' '+PLAYERS[LO.p][1]).toUpperCase()}</span></div>
    <div class="pod"><div class="cwrap ${view.sleeve?'slvwrap':''}" style="${lk?'filter:saturate(.5) brightness(.75)':''}">${cardFor(view)}</div></div>
    <div class="slots">${SLOTS.map(([k,nn,ic])=>`<button class="${k===SLOT?'on':''}" data-s="${k}"><i>${ic}</i>${nn}</button>`).join('')}</div>
    <div class="bpick"><button class="ar" data-d="-1" aria-label="Previous">◀</button><div class="plate2"><small>${S[1]} · ${i+1} / ${L.length}</small><b>${n}</b><p>${status?status+'<br>':''}${d||''}</p></div><button class="ar" data-d="1" aria-label="Next">▶</button></div>
    <div class="dots">${L.map((_,j)=>`<i class="${j===i?'on':lockOf(SLOT,j)?'lk':''}"></i>`).join('')}</div>
    <div class="bacts"><button id="rnd">🎲 RANDOM</button><button id="rst">↺ RESET</button><button class="go ${lk?'lk':''}" id="eq">${lk?'🔒 LOCKED':'✓ EQUIP'}</button></div>
    <div class="loads">LOADOUTS ${LOADS.map((l,j)=>`<button class="${j===LD?'on':''}" data-l="${j}">${j+1}</button>`).join('')}</div></div>`;
  const go=di=>{ i=(i+di+L.length)%L.length; SEL={i}; const [vv]=L[i]; if(!lockOf(SLOT,i)) LO[SLOT]=vv; draw(); };
  $('#view').querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>go(+b.dataset.d));
  $('#view').querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ SLOT=b.dataset.s; SEL=null; draw(); });
  $('#rnd').onclick=()=>{ for(const [k,,,LL] of SLOTS){ const ok=LL.map((x,j)=>[x,j]).filter(([,j])=>!lockOf(k,j)); LO[k]=ok[Math.floor(Math.random()*ok.length)][0][0]; } SEL=null; draw(); };
  $('#rst').onclick=()=>{ LO={...LO,bg:'',fx:'',border:'silver',ovl:'',emb:'ball',sleeve:''}; SEL=null; draw(); };
  $('#eq').onclick=()=>{ if(lk){ toast('Not unlocked yet'); return; } LOADS[LD]={...LO}; toast(`Equipped · saved to loadout ${LD+1}`); };
  $('#view').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{ LD=+b.dataset.l; if(LOADS[LD]) LO={...LOADS[LD]}; SEL=null; draw(); });
}
document.addEventListener('keydown',e=>{ if(MODE!=='bench') return; if(e.key==='ArrowLeft') $('[data-d="-1"]')?.click(); if(e.key==='ArrowRight') $('[data-d="1"]')?.click(); });

/* modes */
document.querySelectorAll('.mode button').forEach(b=>b.onclick=()=>{ MODE=b.dataset.m; try{ localStorage.setItem('cz-mode',MODE); }catch(e){} SEL=null; draw(); });
let tt; function toast(m){ const t=$('#toast'); t.textContent=m; t.classList.add('on'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('on'),1600); }

/* tilt: follow the finger/mouse on the big card, otherwise sway; small swatches drift gently */
let hov=null; const vis=new Set(); const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting?vis.add(e.target):vis.delete(e.target)));
function watch(){ vis.clear(); io.disconnect(); document.querySelectorAll('#view .k').forEach(k=>io.observe(k)); }
document.addEventListener('pointermove',e=>{ const k=e.target.closest&&e.target.closest('#view .k'); hov=k; if(!k) return; const r=k.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
  k.style.setProperty('--mx',x.toFixed(3)); k.style.setProperty('--my',y.toFixed(3)); k.style.setProperty('--pd',Math.min(1,Math.hypot(x-.5,y-.5)*2).toFixed(3)); });
(function loop(){ const t=performance.now()/1000; let i=0; vis.forEach(k=>{ i++; if(k===hov) return; const a=.33*Math.sin(t*.7+i*1.3), b=.22*Math.sin(t*.9+i*.7);
  k.style.setProperty('--mx',(.5+a).toFixed(3)); k.style.setProperty('--my',(.45+b).toFixed(3)); k.style.setProperty('--pd',Math.min(1,Math.hypot(a,b)*2.4).toFixed(3)); }); requestAnimationFrame(loop); })();

draw();
})();
