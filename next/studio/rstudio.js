/* ── REWARD STUDIO (Dec 16) · same picks + sharing as Card Studio, different tabs ─────────────────────────
   APP THEMES · 14 colour schemes (the 4 we have + 10 new), previewed live in NEXT on any screen
   BALLERS    · 10 new Baller ideas, round like the ones we have
   CHAT THEMES· the handheld chat skins from Dec 9                                                        */
(function(){
if(!window.RSTUDIO) return;
const THM=[['arcade','ARCADE','Today\'s look: deep navy and blue.','#020c18','#0d1530','#1e3258','#a8c0e8'],
 ['midnight','MIDNIGHT','Near-black with violet.','#05030f','#140c2e','#2e2058','#c0b0f0'],
 ['gameboy','POCKET','Handheld greens.','#0f1f0f','#1b3a1b','#2f5a2f','#a8d890'],
 ['sunset','SUNSET','Plum and peach.','#1a0610','#3a1022','#6a2440','#ffc0a0'],
 ['hardwood','HARDWOOD','Warm court-floor browns, cream text.','#1a0f07','#3a2412','#7a4e26','#f2d3a8'],
 ['icearena','ICE ARENA','Cold teal-blue, like a rink.','#04141c','#0f3140','#2b6a82','#bfeaff'],
 ['neon','NEON NIGHTS','Synthwave purple with hot-pink edges.','#0c0218','#250a45','#c41fae','#ffb6f3'],
 ['blacktop','BLACKTOP','Asphalt greys, no colour at all.','#0b0b0b','#1d1d1d','#3a3a3a','#d8d8d8'],
 ['amber','AMBER CRT','An old amber monitor: orange text on brown-black.','#120a00','#2a1900','#6b4200','#ffb340'],
 ['court','COURTSIDE','Deep green, like an old gym floor paint.','#031409','#0b301c','#1f6b3d','#b6f0c8'],
 ['crimson','CRIMSON','Dark reds.','#160306','#340a12','#7a1a28','#ffc2c8'],
 ['royal','ROYAL','Purple with gold edges.','#0d0618','#22113d','#a8861f','#e9d9ff'],
 ['ocean','OCEAN','Deep teal water.','#021619','#0a3a3f','#1f8a8a','#aef3ee'],
 ['steel','STEEL','Cool blue-grey metal.','#0c1116','#1d2731','#4a5a6c','#d2dde8']];
const SCR=[['home','HOME'],['fantasy','FANTASY'],['missions','MISSIONS'],['cards','CARDS'],['wlc','CHALLENGE'],['profile','PROFILE'],['chat','CHAT']];
const SKINS=[['pocket','GAME BOY','Four greens on an olive screen (in NEXT today).'],['color','GB COLOR','The colour handheld: brighter screen, purple shell.'],['red','VIRTUAL BOY','Red on black, stereo-goggle style.'],['dc','DREAMCAST','128-bit console look: white shell, blue screen (no logo).']];
let curT='hardwood', curS='home', curC='pocket';

/* ── preview frame: NEXT itself in a phone-sized frame, scaled to fit ── */
const frame=(src)=>`<div class="rsph"><iframe src="${src}" title="Preview" loading="lazy"></iframe></div>`;
function fitFrames(){ document.querySelectorAll('.rsph').forEach(p=>{ const f=p.querySelector('iframe'), k=Math.min(1,p.clientWidth/390); f.style.transform=`scale(${k})`; p.style.height=(844*k)+'px'; }); }
addEventListener('resize',fitFrames);

const VIEWS={
 themes(){ pane.innerHTML=`<p class="intro"><b>APP THEMES.</b> The 4 themes we have plus 10 new ones. Tap a theme to see it on the real app below, and pick a screen. <b>KEEP</b> the ones worth having, CUT the rest, and tap <b>★ REWARD</b> on the ones that should be earned (the rest are the 2–4 standard themes). Nothing changes in NEXT until we pick.</p>
  <div class="rsthm">${THM.map(([k,n,d,bg,card,edge,tx])=>`<div class="tile rst ${SX.tcls('thm:'+k)} ${k===curT?'sel':''}" data-t="${k}"><div class="sw" style="background:${bg}"><i style="background:${card};border-color:${edge}"><b style="background:${tx}"></b><b style="background:${tx};width:40%"></b></i></div>
    <h3>${n}</h3><p>${d}</p><button class="rwtag ${SX.PK['thmr:'+k]?'on':''}" data-r="${k}">★ REWARD</button>${SX.kc('thm:'+k)}</div>`).join('')}</div>
  <div class="rsbar">${SCR.map(([k,n])=>`<button data-s="${k}" class="${k===curS?'on':''}">${n}</button>`).join('')}</div>
  ${frame(`../?sample&theme=${curT}&scr=${curS}`)}`;
  pane.querySelectorAll('.rst').forEach(t=>t.onclick=e=>{ if(e.target.closest('.kc,.rwtag')) return; curT=t.dataset.t; VIEWS.themes(); SX.wireKC(); });
  pane.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ curS=b.dataset.s; VIEWS.themes(); SX.wireKC(); });
  pane.querySelectorAll('[data-r]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const id='thmr:'+b.dataset.r, P=SX.PK; if(P[id]) delete P[id]; else P[id]='keep'; SX.savePK(); b.classList.toggle('on',!!P[id]); });
  fitFrames(); },
 ballers(){ pane.innerHTML=`<p class="intro"><b>BALLERS.</b> Ten new Baller ideas, each still a round ball like the ones we have, so they fit every spot a Baller shows up (top bar, chat, the draft, Level-Up). KEEP the 4–5 worth unlocking as Level-Up rewards; once picked I'll build them properly with recolourable parts like the current ones.</p>
  <div class="grid rsbal">${BAL.map(([k,n,d],i)=>`<div class="tile ${SX.tcls('bal:'+k)}"><div class="bcv" data-b="${k}"></div><h3><i>${String(i+1).padStart(2,'0')}</i>${n}</h3><p>${d}</p>${SX.kc('bal:'+k)}</div>`).join('')}</div>`;
  pane.querySelectorAll('[data-b]').forEach(x=>x.appendChild(drawBal(x.dataset.b, 7))); },
 chat(){ pane.innerHTML=`<p class="intro"><b>CHAT THEMES.</b> The handheld chat skins from Dec 9. Game Boy is the one in NEXT now; the other three were parked. These become Level-Up rewards. Tap one to preview the real chat, then KEEP or CUT, and send more ideas.</p>
  <div class="grid">${SKINS.map(([k,n,d])=>`<div class="tile rsc ${SX.tcls('chat:'+k)} ${k===curC?'sel':''}" data-c="${k}"><h3>${n}</h3><p>${d}</p>${SX.kc('chat:'+k)}</div>`).join('')}</div>
  ${frame(`../?sample&scr=chat&chat=${curC}`)}`;
  pane.querySelectorAll('.rsc').forEach(t=>t.onclick=e=>{ if(e.target.closest('.kc')) return; curC=t.dataset.c; VIEWS.chat(); SX.wireKC(); });
  fitFrames(); }
};

/* ── 10 Baller ideas, drawn as pixel art on a 32×32 grid ── */
const BAL=[['robo','ROBO-BALL','Chrome ball with a visor and a red scanner eye, an antenna on top, bolts on the side.'],
 ['ninja','NINJA','Black mask across the eyes, red headband with the tails flying out the back.'],
 ['pirate','PIRATE','Eyepatch, red bandana, gold earring.'],
 ['astro','ASTRO','Inside a glass space helmet with a white collar ring.'],
 ['viking','VIKING','Iron helmet with two horns and a braided beard.'],
 ['wizard','WIZARD','Tall purple hat with stars and a long white beard.'],
 ['frosty','FROSTY','A snowball: coal eyes, carrot nose, red scarf.'],
 ['jack','JACK-O-BALL','Carved pumpkin: triangle eyes, zig-zag grin, a green stem.'],
 ['disco','DISCO','A mirror ball in sunglasses, sparkling.'],
 ['zombie','ZOMBIE','Green and stitched up, one X eye, one droopy eye.']];
const ORANGE=['#5a2406','#9c4a12','#d9782f','#f0a050','#ffd0a0'];
function drawBal(k, s){
  const N=32, G=[...Array(N)].map(()=>Array(N).fill(null)), set=(x,y,c)=>{ x=Math.round(x); y=Math.round(y); if(x>=0&&y>=0&&x<N&&y<N) G[y][x]=c; };
  const rect=(x,y,w,h,c)=>{ for(let j=0;j<h;j++) for(let i=0;i<w;i++) set(x+i,y+j,c); };
  const cx=16, cy=17, R=11.5;
  const inBall=(x,y)=>Math.hypot(x+.5-cx,y+.5-cy)<=R;
  const ball=(P,seam='#2a1206')=>{ for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const d=Math.hypot(x+.5-cx,y+.5-cy); if(d>R) continue;
      const l=1-Math.hypot(x+.5-(cx-4),y+.5-(cy-5))/(R*1.9); const i=Math.max(0,Math.min(4,Math.floor(l*5.2))); set(x,y,d>R-1?P[0]:P[i]); }
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ if(!inBall(x,y)||Math.hypot(x+.5-cx,y+.5-cy)>R-1) continue;
      if(x===cx||y===cy+3||Math.abs(Math.abs(x+.5-cx)-(7-Math.pow((y+.5-cy)/R,2)*4.5))<.55) set(x,y,seam); } };
  const eyes=(ey=15,c='#fff',p='#000')=>{ rect(11,ey,3,4,c); rect(18,ey,3,4,c); rect(12,ey+1,2,2,p); rect(19,ey+1,2,2,p); };
  const mouth=(y=23,c='#000')=>{ rect(13,y,6,1,c); set(12,y-1,c); set(19,y-1,c); };
  switch(k){
   case 'robo': ball(['#3a4250','#6a7488','#a0aabc','#cfd6e2','#f4f7fb'],'#4a5262'); rect(8,14,16,5,'#101418'); rect(10,16,12,1,'#ff3b30'); rect(14,16,4,1,'#ffb0a8');
     rect(15,2,1,4,'#8a93a5'); rect(14,1,3,2,'#ff3b30'); set(6,19,'#2a2e38'); set(25,19,'#2a2e38'); set(6,22,'#2a2e38'); set(25,22,'#2a2e38'); mouth(24,'#2a2e38'); break;
   case 'ninja': ball(ORANGE); rect(5,13,22,6,'#121218'); rect(11,15,3,2,'#fff'); rect(18,15,3,2,'#fff'); set(12,15,'#000'); set(19,15,'#000');
     rect(5,10,22,2,'#e02a2a'); rect(27,9,3,2,'#e02a2a'); rect(28,11,3,2,'#c41e1e'); rect(29,13,2,2,'#e02a2a'); mouth(24); break;
   case 'pirate': ball(ORANGE); eyes(); rect(10,14,5,6,'#121218'); for(let x=6;x<27;x++) set(x,13-Math.round((x-16)*(x-16)/60),'#121218');
     for(let y=4;y<11;y++) for(let x=6;x<27;x++) if(inBall(x,y)) set(x,y,y<6?'#a8161e':'#dc2e36'); rect(23,9,3,3,'#a8161e'); rect(26,10,2,4,'#dc2e36'); rect(6,21,2,3,'#ffd23d'); mouth(24); break;
   case 'astro': ball(ORANGE); eyes(); mouth(23); for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const d=Math.hypot(x+.5-cx,y+.5-cy+1); if(d>14.5&&d<15.6) set(x,y,'#bfe6ff'); else if(d<=14.5&&!G[y][x]) set(x,y,'rgba(150,210,255,.18)'); }
     rect(6,28,20,3,'#f2f4f8'); rect(6,29,20,1,'#c4ccd8'); rect(9,4,2,2,'#fff'); set(24,6,'#fff'); break;
   case 'viking': ball(ORANGE); eyes(16); for(let y=4;y<13;y++) for(let x=0;x<N;x++) if(inBall(x,y)) set(x,y,y===12?'#5a5f6a':'#8a93a5'); rect(15,4,2,9,'#b8bec8');
     for(let i=0;i<6;i++){ set(5-i*.6,11-i,'#efe6cc'); set(6-i*.6,11-i,'#efe6cc'); set(26+i*.6,11-i,'#efe6cc'); set(25+i*.6,11-i,'#efe6cc'); }
     for(let y=22;y<31;y++){ const w=Math.max(1,8-(y-22)); rect(16-w,y,w*2,1,y%2?'#c8641e':'#a04e14'); } break;
   case 'wizard': ball(ORANGE); eyes(17); for(let y=0;y<11;y++){ const w=Math.round(1+y*1.1); rect(16-w,y,w*2,1,'#5a1a8a'); } rect(5,10,22,2,'#3a0a5c'); set(13,4,'#ffd23d'); set(18,7,'#ffd23d'); set(15,8,'#fff0a0');
     for(let y=22;y<32;y++){ const w=Math.max(1,9-Math.floor((y-22)*.9)); rect(16-w,y,w*2,1,y%2?'#f4f4f8':'#d0d0da'); } break;
   case 'frosty': ball(['#8a9aac','#b9c6d4','#dbe4ee','#eef3f8','#ffffff'],'rgba(0,0,0,0)'); rect(11,15,3,3,'#16161a'); rect(18,15,3,3,'#16161a');
     rect(16,18,5,2,'#f07a1a'); rect(21,19,2,1,'#d0600e'); for(const x of [12,14,16,18,20]) set(x,23,'#16161a'); rect(6,25,20,3,'#dc2e36'); rect(20,27,3,5,'#b81e28'); break;
   case 'jack': ball(['#6a2a04','#b84e08','#f07a14','#ff9a30','#ffc070'],'#a8460a'); for(let i=0;i<4;i++){ rect(11-i/2,14+i,1+i,1,'#1a0a00'); rect(19-i/2,14+i,1+i,1,'#1a0a00'); }
     for(let x=10;x<23;x++) set(x,22+((x%2)?1:0),'#1a0a00'); for(let x=11;x<22;x++) set(x,23+((x%2)?0:1),'#ffd060'); rect(15,3,2,4,'#2a7a1a'); rect(17,3,2,1,'#3aa02a'); break;
   case 'disco': for(let y=0;y<N;y++) for(let x=0;x<N;x++){ if(!inBall(x,y)) continue; const g=((x>>1)+(y>>1))%2, l=1-Math.hypot(x-12,y-12)/24; set(x,y,(x%2===0||y%2===0)?'#5a6274':g?`hsl(220 15% ${Math.round(55+l*35)}%)`:`hsl(200 25% ${Math.round(45+l*35)}%)`); }
     rect(8,14,7,4,'#101014'); rect(17,14,7,4,'#101014'); rect(15,15,2,1,'#101014'); rect(9,15,2,1,'#5ab8ff'); rect(18,15,2,1,'#ff7ab0'); mouth(23,'#101014');
     for(const [x,y] of [[6,7],[25,9],[23,26],[4,20]]){ set(x,y,'#fff'); set(x-1,y,'#fff8c0'); set(x+1,y,'#fff8c0'); set(x,y-1,'#fff8c0'); set(x,y+1,'#fff8c0'); } break;
   case 'zombie': ball(['#1e3a14','#3a6a24','#5a9a3a','#7ec05a','#b4e090'],'#1e3a14'); rect(11,15,1,1,'#000'); rect(13,15,1,1,'#000'); rect(12,16,1,1,'#000'); rect(11,17,1,1,'#000'); rect(13,17,1,1,'#000');
     rect(18,16,3,3,'#f0f0e0'); rect(19,17,2,2,'#c81e1e'); for(let x=20;x<27;x++){ set(x,9+((x%2)?1:0),'#3a1a0a'); } for(const x of [21,23,25]) rect(x,8,1,3,'#3a1a0a'); mouth(23,'#1a0a00'); rect(14,24,1,2,'#f0f0e0'); break;
  }
  const cv=document.createElement('canvas'); cv.width=N*s; cv.height=N*s; cv.className='px'; const g=cv.getContext('2d');
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) if(G[y][x]){ g.fillStyle=G[y][x]; g.fillRect(x*s,y*s,s,s); }
  return cv; }

/* ── MISSION REWARDS + LEVEL-UP REWARDS (Dec 16): pick the reward for every mission and every level. Shared for everyone
   (like Team Colors: the latest change wins) and read by NEXT, which uses these picks in place of its defaults. ── */
const RWO=[['STD','+1 Standard Pack'],['STD2','+2 Standard Packs'],['BIG','+1 Big Pack'],['BIG2','+2 Big Packs'],['RARE','+1 Rare Pack'],['RARE2','+2 Rare Packs'],
 ['FPX','+Fantasy Player EXP'],['FTX','+Fantasy Team EXP'],['BACK','+Card Back Design'],['ELEM','+Card Element'],['CHAT','+Chat Theme'],['THEME','+App Theme'],['BALLER','+New Baller'],['FCARD','Fantasy Card']];
const MS_OK=c=>!['THEME','BALLER'].includes(c), LV_OK=c=>!['ELEM','TROPHY','FCARD'].includes(c);
const LV_DEF={2:'STD',3:'STD',4:'BIG',5:'STD2',6:'CHAT',7:'STD',8:'BIG',9:'STD2',10:'RARE',11:'STD',12:'BALLER',13:'BIG',14:'STD2',15:'THEME',16:'STD',17:'BIG',18:'CHAT',19:'STD2',20:'RARE',21:'STD',22:'BIG2',23:'STD2',24:'BALLER',25:'THEME',26:'STD',27:'BIG',28:'CHAT',29:'STD2',30:'RARE2'};
let RWP=(()=>{ try{ return JSON.parse(localStorage.getItem('studio-rewards')||'null')||{ms:{},lv:{}}; }catch(e){ return {ms:{},lv:{}}; } })();
let _rwLoaded=false, _rwT;
async function rwLoad(){ if(_rwLoaded) return; _rwLoaded=true; try{ const c=await SX.sb(); const st=await SX.readRow(c); if(st.rewards){ RWP={ms:{},lv:{},...st.rewards}; localStorage.setItem('studio-rewards',JSON.stringify(RWP)); SX.go(TABNOW()); } }catch(e){} }
const TABNOW=()=>location.hash.slice(1)||'themes';
function rwSave(){ RWP.at=new Date().toISOString(); try{ localStorage.setItem('studio-rewards',JSON.stringify(RWP)); }catch(e){} const s=document.querySelector('.rwsave'); if(s) s.textContent='Saving…';
  clearTimeout(_rwT); _rwT=setTimeout(async()=>{ try{ const c=await SX.sb(); const st=await SX.readRow(c); st.rewards={...(st.rewards||{}),ms:{...((st.rewards||{}).ms||{}),...RWP.ms},lv:{...((st.rewards||{}).lv||{}),...RWP.lv},at:RWP.at};
    const {error}=await c.from('leagues').upsert({id:SX.CROW,state:JSON.stringify(st)}); if(error) throw error; if(s) s.textContent='Saved for everyone ✓'; }catch(e){ if(s) s.textContent='Saved on this device (sign in to NBA Arcade to share)'; } },600); }
const opts=(cur,ok)=>RWO.filter(([c])=>ok(c)||c===cur).map(([c,l])=>`<option value="${c}" ${c===cur?'selected':''}>${l}</option>`).join('');
const xpFor=m=>m.kind==='award'?(m.s==='season'?200:150):m.kind==='esc'?'25 → 150':m.s==='weekly'?50:40;
VIEWS.msrw=function(){ rwLoad(); const sets=[...new Set(RS_MS.map(m=>m.s))];
  pane.innerHTML=`<p class="intro"><b>MISSION REWARDS.</b> Every mission in NEXT, with its reward. They start on my suggested ladder (rarer further down each list); change any of them and NEXT uses your pick. User EXP is added to every mission on top (shown on the right). Shared with everyone: the latest change wins. <span class="rwsave">${RWP.at?'Saved':''}</span></p>
  <h2 class="sec">BONUSES</h2><div class="rwtab">${[['daily','DAILY BONUS','Finish every Daily mission','STD',0],['weekly','WEEKLY BONUS','Finish every Weekly mission','RARE',50]].map(([k,n,d,def,x])=>{ const key='bonus:'+k, cur=RWP.ms[key]||def;
    return `<div class="rwr ${RWP.ms[key]?'chg':''}"><div class="rwm"><b>${n}</b><small>${d}</small></div><select data-ms="${key}">${opts(cur,MS_OK)}</select><span class="rwx">${x?'+'+x+' EXP':''}</span></div>`; }).join('')}</div>
  ${sets.map(s=>{ const L=RS_MS.filter(m=>m.s===s); return `<h2 class="sec">${L[0].n}</h2><div class="rwtab">${L.map(m=>{ const k=m.s+':'+m.i, cur=RWP.ms[k]||m.def;
    return `<div class="rwr ${RWP.ms[k]?'chg':''}"><div class="rwm"><b>${m.t}</b>${m.lad&&m.lad.length>1?`<small>Steps: ${m.lad.join(' → ')}</small>`:m.kind==='every'?'<small>Repeats</small>':m.kind==='award'?'<small>End-of-'+(m.s==='run'?'run':'season')+' award</small>':''}</div>
      <select data-ms="${k}">${opts(cur,MS_OK)}</select><span class="rwx">+${xpFor(m)} EXP</span></div>`; }).join('')}</div>`; }).join('')}`;
  pane.querySelectorAll('[data-ms]').forEach(x=>x.onchange=()=>{ RWP.ms[x.dataset.ms]=x.value; x.closest('.rwr').classList.add('chg'); rwSave(); }); };
VIEWS.lvrw=function(){ rwLoad();
  pane.innerHTML=`<p class="intro"><b>USER LEVEL-UP REWARDS.</b> What each User Level gives, from Level 2 to 30. Every level-up also gives <b>+50 Card EXP</b> to the whole Fantasy team on top. They start on my suggested table (App Themes, Ballers and Chat Themes spread out, rarer packs at round numbers). Shared with everyone: the latest change wins. <span class="rwsave">${RWP.at?'Saved':''}</span></p>
  <div class="rwtab">${Object.keys(LV_DEF).map(L=>{ const cur=RWP.lv[L]||LV_DEF[L]; return `<div class="rwr ${RWP.lv[L]?'chg':''}"><div class="rwm"><b>LEVEL ${L}</b><small>+50 Card EXP · Fantasy team</small></div><select data-lv="${L}">${opts(cur,LV_OK)}</select></div>`; }).join('')}</div>`;
  pane.querySelectorAll('[data-lv]').forEach(x=>x.onchange=()=>{ RWP.lv[x.dataset.lv]=x.value; x.closest('.rwr').classList.add('chg'); rwSave(); }); };
window.RS={ TABS:{msrw:'MISSION REWARDS', lvrw:'LEVEL-UP REWARDS', themes:'APP THEMES', ballers:'BALLERS', chat:'CHAT THEMES'}, VIEWS };
document.head.insertAdjacentHTML('beforeend',`<style>
.rsthm{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.rst{cursor:pointer}.rst.sel,.rsc.sel{outline:3px solid #ffd93d;outline-offset:2px}
.rst .sw{height:70px;border-radius:8px;display:grid;place-items:center;margin-bottom:8px}.rst .sw i{width:70%;height:44px;border:3px solid;border-radius:6px;padding:7px;display:flex;flex-direction:column;gap:5px}.rst .sw b{display:block;height:5px;border-radius:2px}
.rwtag{font:inherit;font-size:7px;padding:6px 8px;border-radius:6px;border:2px solid #4a5a7a;background:none;color:#8aa0c8;cursor:pointer;margin:6px 0}.rwtag.on{border-color:#ffd93d;color:#ffd93d;background:rgba(255,217,61,.12)}
.rsbar{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}.rsbar button{font:inherit;font-size:8px;padding:8px 10px;border-radius:6px;border:2px solid #2a3a5a;background:#0b1430;color:#cfe0ff;cursor:pointer}.rsbar button.on{border-color:#ffd93d;color:#ffd93d}
.rsph{position:relative;width:min(390px,100%);margin:0 auto 20px;overflow:hidden;border-radius:18px;border:3px solid #2a3a5a}
.rsph iframe{width:390px;height:844px;border:0;transform-origin:0 0;display:block}
.rsbal .bcv{display:grid;place-items:center;padding:10px 0;animation:rsb 1.6s ease-in-out infinite}.rsbal .bcv canvas{width:min(190px,80%);height:auto;image-rendering:pixelated}
@keyframes rsb{50%{transform:translateY(-5px)}}
.rwtab{display:flex;flex-direction:column;gap:6px;margin-bottom:18px}
.rwr{display:grid;grid-template-columns:1fr minmax(150px,210px) 70px;gap:10px;align-items:center;padding:10px;border:2px solid #1e3258;border-radius:8px;background:#0b1430}
.rwr.chg{border-color:#ffd93d}
.rwm b{display:block;font-weight:normal;font-size:8px;line-height:1.6;color:#e8f0ff}.rwm small{display:block;font-size:6px;color:#7f93b8;margin-top:4px}
.rwr select{font:inherit;font-size:7px;padding:8px 6px;border-radius:6px;border:2px solid #2a3a5a;background:#06102a;color:#ffd93d;width:100%}
.rwx{font-size:6px;color:#4adfff;text-align:right}
.rwsave{color:#39ff6a}
@media (max-width:560px){ .rwr{grid-template-columns:1fr 1fr} .rwx{grid-column:1/-1;text-align:left} }
</style>`);
})();
