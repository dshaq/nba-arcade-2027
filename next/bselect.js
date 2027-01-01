/* BALLER SELECT · copied from the live NBA Arcade (app.js, Dec 8) so NEXT's screen is the same one.
   Ballers no longer level up: every Baller and every color is open to everyone.
   The shims below point the copied code at NEXT: the test league when NEXT is live, a local stand-in otherwise. */
const _bbLive = () => typeof LIVE!=='undefined' && LIVE.on && LIVE.E;
const _BBS = { prefs:{}, managers:[] };
function _bbSample(){
  _BBS.managers = TEAMS.map((t,i)=>({id:i===0?'me':'cpu'+i, display_name:i===0?ME.name:String(t.m||'').replace(' (CPU)','')}));
  _BBS.prefs.me = {...(_BBS.prefs.me||{}), avatar: S.ballTok ? {ball:S.ballTok} : undefined, looks: S.ballLooks||[]};
  return _BBS;
}
Object.defineProperty(window,'leagueState',{configurable:true,get:()=>_bbLive()?LIVE.E('leagueState'):_bbSample()});
Object.defineProperty(window,'myProfile',{configurable:true,get:()=>_bbLive()?LIVE.E('myProfile'):{id:'me'}});
Object.defineProperty(window,'_lastSaveOk',{configurable:true,get:()=>_bbLive()?LIVE.E('_lastSaveOk')!==false:true});
Object.defineProperty(window,'_saveTimedOut',{configurable:true,get:()=>_bbLive()?!!LIVE.E('_saveTimedOut'):false});
var _lastStallStep='', _lastNetHang='';
function getMyId(){ return _bbLive() ? LIVE.mid : 'me'; }
function toast(m){ say(m); }
async function saveLeagueState(){ if(_bbLive()) return LIVE.W.saveLeagueState(); const p=_BBS.prefs.me||{}; S.ballTok=p.avatar?.ball||S.ballTok; S.ballLooks=p.looks||[]; save(); }
function renderProfileScreen(){} function updateUserChip(){} function renderHomeScreen(){}
const currentScreen = '';
let _bb = null;
function bbIsComm(){ return !!(myProfile?.is_commissioner || myProfile?.email===COMMISSIONER_EMAIL); }
function bbTaken(mid){
  const t = new Map();
  for(const [id,p] of Object.entries(leagueState?.prefs||{})){
    if(String(id)!==String(mid) && p?.avatar?.ball) t.set(p.avatar.ball, (leagueState.managers||[]).find(m=>String(m.id)===String(id)));
  }
  return t;
}
function bbStyleName(ch, pick){
  const tok = BB.token(ch, pick);
  const w = (BB.COLORWAYS[ch]||[]).find(([,o])=>BB.token(ch,{...BB.fresh(ch),...o})===tok); if(w) return w[0];
  const t = BB.TEAMS.find(tm=>BB.token(ch,BB.teamPick(ch,tm))===tok); if(t) return t[0];
  return 'Custom';
}
function openAvatarEditor(forMid){
  if(!window.BB){ toast('Avatar art is still loading'); return; }
  const myId = getMyId(), isComm = bbIsComm();
  const mid = (isComm && forMid) ? forMid : myId; if(!mid) return;
  const saved = BB.parse(leagueState?.prefs?.[mid]?.avatar?.ball);
  const ch = saved?.ch && BB.CHARS[saved.ch] ? saved.ch : BB.ORDER[0], pick = saved?.pick || BB.fresh(ch);
  // Someone with a Baller lands on the color screen with their look; a first-timer starts on the roster
  // Always opens on the roster (top of the screen); picking your current Baller brings back your look
  _bb = {mid, ch, pick, style: bbStyleName(ch, pick), stage: 'roster', mode:'styles', part:null, taken: bbTaken(mid), saved: saved||null};
  _bb.order = bbOrder(mid, ch);
  document.getElementById('avatar-modal')?.remove();
  const modal = document.createElement('div');
  modal.id = 'avatar-modal'; modal.className = 'modal-overlay'; modal.style.display = 'flex';
  modal.onclick = e => { if(e.target===modal) modal.remove(); };
  const mgrs = [...(leagueState?.managers||[])].sort((a,b)=>String(a.display_name).localeCompare(String(b.display_name)));
  modal.innerHTML = `
    <div class="modal-box bb-box bs-box">
      <div class="bb-head">
        <div class="bs-title">SELECT YOUR BALLER</div>
        <button type="button" class="bb-x" onclick="document.getElementById('avatar-modal').remove()" aria-label="Close">✕</button>
      </div>
      ${isComm ? `<label class="bb-for">FOR <select onchange="openAvatarEditor(this.value)">${mgrs.map(m=>`<option value="${m.id}" ${String(m.id)===String(mid)?'selected':''}>${leagueState.prefs?.[m.id]?.avatar?.ball?'✓ ':'· '}${escHtmlBB(m.display_name)}</option>`).join('')}</select></label>` : ''}
      <div class="bs-stage" id="bs-stage">
        <div class="bs-1p">1P</div>
        <canvas id="bb-hero" aria-label="Avatar preview"></canvas>
        <div class="bs-bio"><div class="bs-tag" id="bs-tag"></div><div class="bs-league" id="bs-league"></div><div class="bs-name" id="bb-who"></div><div class="bs-style" id="bb-style"></div></div>
        <div class="bs-flash" id="bs-flash"></div>
      </div>
      <div id="bs-roster">
        <div id="bs-gridwrap">${bbGridHtml()}</div>
        <div class="bb-bar"><button type="button" data-act="pick" class="primary bs-go">PICK <i class="tri"></i></button></div>
      </div>
      <div id="bs-pad" hidden>
        <button type="button" data-act="roster" class="bs-backroster">◀ CHANGE BALLER</button>
        <div class="bs-padhead"><span>NOW MAKE IT YOURS</span></div>
        <div class="bb-seg" role="tablist"><button type="button" data-mode="styles">STYLES</button><button type="button" data-mode="teams">TEAMS</button><button type="button" data-mode="custom">CUSTOM</button><button type="button" data-mode="looks">MY LOOKS</button></div>
        <div class="bb-panel" id="bb-panel"></div>
        <div class="bb-bar"><button type="button" data-act="rand" class="bs-go bs-rand">RANDOM</button><button type="button" data-act="save" class="primary bs-go">SAVE <i class="tri"></i></button></div>
      </div>
    </div>`;
  modal.querySelector('.bb-box').addEventListener('click', bbClick);
  document.body.appendChild(modal);
  bbGridDraw();
  bbRender(false);
}
// ── Secret Ballers ──────────────────────────────────────────────────────────────
// Hidden from the roster until unlocked (prefs[mid].secrets): no tile, no count, no hint.
// LEMON: dress Nova in a Gold hood, Espresso seams and a Gold mask -> he goes supernova.
const BB_SECRET_COMBOS = { lemon: {from:'nova', pick:{ball:9, seam:3, mask:1}} };
function bbUnlocked(mid){ return (leagueState?.prefs?.[mid]?.secrets) || []; }
/* Dec 17: Lemon, Fade (karl) and Jack become unlockable rewards later. Until then the roster is the other 10 Ballers,
   plus 4 "?" tiles for the ones still to come. Someone already using one of the three keeps it. */
const BB_REWARD = ['karl','jack','lemon'], BB_SLOTS = 14;
const bbOwned = c => Array.isArray(S.ballerUnlocks) && S.ballerUnlocks.includes(c);   // filled by the future Baller rewards
function bbOrder(mid, cur){ return [...BB.ORDER, ...(BB.SECRET||[])].filter(c=>!BB_REWARD.includes(c) || c===cur || bbOwned(c)); }
function bbGridHtml(){
  const order = _bb.order, fill = Math.max(0, BB_SLOTS - order.length) || (7 - order.length % 7) % 7;   // "?" tiles: Ballers still to unlock
  return `<div class="bs-rhead"><span>ROSTER · <b>${order.length} BALLERS</b></span><span>TAP AGAIN TO PICK</span></div>
    <div class="bs-grid" role="listbox" aria-label="Characters">${order.map(c=>`<button type="button" class="bs-tile" role="option" data-c="${c}" aria-label="${escHtmlBB(BB.CHARS[c].name)}"><span class="in"></span><canvas></canvas></button>`).join('')}${'<div class="bs-tile locked" aria-hidden="true"><span class="in"></span><span class="q">?</span></div>'.repeat(fill)}</div>`;
}
function bbGridDraw(){ document.querySelectorAll('#avatar-modal .bs-tile[data-c] canvas').forEach(cv=>{ const c=cv.parentNode.dataset.c; BB.draw(cv, BB.fresh(c), c); }); }
function bbCheckSecret(){
  if(!_bb || _bb.busy) return false;
  for(const [sec, combo] of Object.entries(BB_SECRET_COMBOS)){
    if(_bb.ch!==combo.from || !BB.CHARS[sec]) continue;
    if(bbUnlocked(_bb.mid).includes(sec)) continue;   // already found: the combo is just a normal look now
    if(Object.entries(combo.pick).every(([k,v])=>_bb.pick[k]===v)){ bbSupernova(sec); return true; }
  }
  return false;
}
async function bbSupernova(sec){
  _bb.busy = true;
  const st = document.getElementById('bs-stage'), wait = ms => new Promise(r=>setTimeout(r, ms));
  bbRender(false);
  st.classList.add('sn-charge');                        // he flickers brighter and brighter…
  await wait(1100);
  st.classList.remove('sn-charge'); st.classList.add('sn-boom');   // …white-out and a burst of rays
  await wait(380);
  const mid = _bb.mid, first = !bbUnlocked(mid).includes(sec);
  _bb.ch = sec; _bb.pick = BB.fresh(sec); _bb.style = 'Original'; _bb.mode = 'styles'; _bb.part = null; _bb.stage = 'color';
  _bb.order = bbOrder(mid, sec);
  const gw = document.getElementById('bs-gridwrap'); if(gw){ gw.innerHTML = bbGridHtml(); bbGridDraw(); }
  bbRender(false);
  await wait(500);
  st.classList.remove('sn-boom');
  st.insertAdjacentHTML('beforeend', `<div class="sn-banner"><b>${first ? 'NEW CHALLENGER!' : 'SUPERNOVA!'}</b><span>${escHtmlBB(BB.CHARS[sec].name)} ${first?'UNLOCKED':'IS BACK'}</span></div>`);
  _bb.busy = false;
  if(first){
    if(!leagueState.prefs) leagueState.prefs = {};
    leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), secrets:[...bbUnlocked(mid), sec]};
    saveLeagueState();   // keep the unlock even if they close without saving a look
  }
  await wait(2600);
  st.querySelector('.sn-banner')?.remove();
}
function escHtmlBB(s){ return String(s??'').replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function bbTile(attr, label, on, takenBy){
  return `<button type="button" class="bb-tile${on?' on':''}${takenBy?' taken':''}" ${attr} ${takenBy?`disabled title="${escHtmlBB(takenBy.display_name)} has this look"`:''}><canvas></canvas><span>${takenBy?'TAKEN':label}</span></button>`;
}
function bbMainColor(ch, p){
  const v = p?.ball; if(typeof v==='string') return v;
  if(typeof v==='number'){ const pal = BB.PALETTES.ball?.[v]?.[1]; if(pal) return pal[Math.floor(pal.length/2)]; }
  return BB.ORIG[ch]?.ball || '#ff6a1a';
}
function bbFlash(){ const f = document.getElementById('bs-flash'); if(!f) return; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
// Draws the stage (and, on the color screen, the Styles / Teams / Custom panel)
function bbRender(slide){
  if(!_bb || !document.getElementById('bb-panel')) return;
  const {ch, pick, taken} = _bb, C = BB.CHARS[ch], color = _bb.stage==='color';
  const hero = document.getElementById('bb-hero');
  if(color) _bb.shown = pick;
  else if(_bb.shownCh!==ch || _bb.lastStage==='color'){ _bb.shown = BB.fresh(ch); _bb.cycleIdx = 0; _bb.cycleAt = Date.now()+1800; }
  _bb.shownCh = ch; _bb.lastStage = _bb.stage;
  if(_bb.fxCh !== ch){ _bb.fx = {}; _bb.fxStart = 0; _bb.fxCh = ch; _bb.nextFx = Date.now() + 1200; }
  bbDrawHero();
  if(slide){ hero.classList.remove('swap'); void hero.offsetWidth; hero.classList.add('swap'); }
  document.getElementById('bb-who').textContent = C.name;
  document.getElementById('bb-style').textContent = color && _bb.style!=='Original' ? _bb.style.toUpperCase() : '';
  document.getElementById('bs-tag').textContent = BB_TAGLINES[ch] || '';
  document.getElementById('bs-league').innerHTML = bbLeagueHtml(ch);
  bbAnimStart();
  document.querySelectorAll('#avatar-modal .bs-tile[data-c]').forEach(t=>{ const on = t.dataset.c===ch; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); });
  document.getElementById('bs-roster').hidden = color;
  document.getElementById('bs-pad').hidden = !color;
  if(!color) return;
  document.querySelectorAll('#avatar-modal .bb-seg button').forEach(b=>{ b.classList.toggle('on', b.dataset.mode===_bb.mode); b.setAttribute('aria-selected', b.dataset.mode===_bb.mode); });
  const P = document.getElementById('bb-panel'), curTok = BB.token(ch, pick);
  if(_bb.mode==='looks'){
    // Saved loadouts: any Baller + colors, one tap to put back on
    const looks = bbLooks(_bb.mid);
    P.innerHTML = `<div class="bb-strip">${looks.map((tok,i)=>{ const r = BB.parse(tok); if(!r) return '';
        return `<div class="bb-look"><button type="button" class="bb-tile${tok===curTok?' on':''}" data-look="${i}"><canvas></canvas><span>${escHtmlBB(BB.CHARS[r.ch].name)}</span></button><button type="button" class="bb-look-x" data-lookdel="${i}" aria-label="Remove this look">✕</button></div>`; }).join('')}
      ${looks.length < BB_MAX_LOOKS ? `<button type="button" class="bb-tile bb-look-add" data-act="lookadd"><span class="plus">＋</span><span>SAVE LOOK</span></button>` : ''}</div>
      <p class="bb-hint">${looks.length ? 'Tap a look to put it back on. ＋ saves the one you\'re wearing now.' : 'Save up to '+BB_MAX_LOOKS+' looks (any Baller, any colors) and switch between them in one tap.'}</p>`;
    P.querySelectorAll('.bb-look canvas').forEach((cv,i)=>{ const r = BB.parse(looks[i]); if(r) BB.draw(cv, r.pick, r.ch); });
  } else if(_bb.mode==='styles' || _bb.mode==='teams'){
    const list = _bb.mode==='styles'
      ? (BB.COLORWAYS[ch]||[['Original',{}]]).map(([n,o])=>[n, {...BB.fresh(ch),...o}])
      : BB.TEAMS.map(tm=>[tm[0], BB.teamPick(ch,tm)]);
    P.innerHTML = `<div class="bb-strip">${list.map(([n,p],i)=>{ const t=BB.token(ch,p); return bbTile(`data-${_bb.mode==='styles'?'way':'team'}="${i}"`, escHtmlBB(n.toUpperCase()), t===curTok, taken.get(t)); }).join('')}</div>
      <p class="bb-hint">${_bb.mode==='styles'?'Swipe or use the arrows for more. Pick one, then tweak any part in Custom.':'All 30 teams. Swipe or use the arrows for more.'}</p>`;
    P.querySelectorAll('.bb-strip canvas').forEach((cv,i)=>BB.draw(cv, list[i][1], ch));
  } else {
    const parts = C.parts, MO = BB.MOUTHS&&BB.MOUTHS[ch];
    if(!_bb.part || !(parts.find(p=>p[0]===_bb.part) || (_bb.part==='mouth'&&MO))) _bb.part = parts[0][0];
    const chips = `<div class="bb-chips">${parts.map(([pk,l])=>`<button type="button" class="bb-chip${pk===_bb.part?' on':''}" data-part="${pk}">${l}</button>`).join('')}${MO?`<button type="button" class="bb-chip${_bb.part==='mouth'?' on':''}" data-part="mouth">MOUTH</button>`:''}</div>`;
    if(_bb.part==='mouth'){
      // Jan 1: a second mouth for some Ballers (the default face stays the default)
      const opts = [['ORIGINAL',0],[MO.name,1]];
      P.innerHTML = `${chips}<div class="bb-strip">${opts.map(([n,v])=>{ const p={...pick}; if(v) p.mouth=1; else delete p.mouth; return bbTile(`data-mouth="${v}"`, n, !!pick.mouth===!!v, null); }).join('')}</div>
        <p class="bb-hint">Pick his mouth. Your colors stay the same.</p>`;
      P.querySelectorAll('.bb-strip canvas').forEach((cv,i)=>{ const p={...pick}; if(i) p.mouth=1; else delete p.mouth; BB.draw(cv, p, ch); });
      bbStrips(); return;
    }
    const k = _bb.part, label = parts.find(p=>p[0]===k)[1], pal = BB.PALETTES[k];
    const swc = i => { const c=pal[i][1]; return c ? (c[Math.floor(c.length*.6)]||c[0]) : (BB.ORIG[ch]?.[k]||'#888888'); };
    // A swatch that looks the same as the Original (e.g. Jack's black face and "Black") is shown once
    const near = (a,b) => { const x=[1,3,5].map(j=>parseInt(a.slice(j,j+2),16)), y=[1,3,5].map(j=>parseInt(b.slice(j,j+2),16)); return x.every((v,j)=>Math.abs(v-y[j])<28); };
    const origI = pal.findIndex(p=>!p[1]), dup = i => origI>=0 && i!==origI && /^#[0-9a-f]{6}$/i.test(swc(i)) && /^#[0-9a-f]{6}$/i.test(swc(origI)) && near(swc(i), swc(origI));
    const isOn = i => pick[k]===i || (pick[k]==null && !pal[i][1]) || (i===origI && typeof pick[k]==='number' && dup(pick[k]));
    const hex = typeof pick[k]==='string' ? pick[k] : null;
    const hexNow = hex || swc(typeof pick[k]==='number' ? pick[k] : 0);
    P.innerHTML = `${chips}
      <div class="bb-sw">${pal.map(([nm],i)=>dup(i) ? '' : `<button type="button" data-k="${k}" data-i="${i}" class="${isOn(i)?'on':''}" title="${nm}" aria-label="${label} ${nm}" style="background:${swc(i)}"></button>`).join('')}
        <label class="bs-any${hex?' on':''}" title="Any color" style="${hex?`background:${hex}`:''}">${hex?'':'＋'}<input type="color" id="bs-anycolor" value="${/^#[0-9a-f]{6}$/i.test(hexNow)?hexNow:'#888888'}" aria-label="${label}: any color"></label></div>
      <p class="bb-hint">Pick a part, then a swatch. ＋ opens a full color picker for any color.</p>`;
    const inp = document.getElementById('bs-anycolor');
    inp.addEventListener('input', e=>{ _bb.pick = {..._bb.pick, [k]: e.target.value}; _bb.style = bbStyleName(ch, _bb.pick); bbStageOnly(); });
    inp.addEventListener('change', ()=>bbRender(false));
  }
  bbStrips();
}
function bbStageOnly(){
  _bb.shown = _bb.pick; bbDrawHero();
  document.getElementById('bb-style').textContent = _bb.style!=='Original' ? _bb.style.toUpperCase() : '';
}
// One line of personality for each Baller (shown in the stage's open space)
const BB_TAGLINES = {
  jalen:'Mean mug. Meaner jumper.', hops:'Leaps first. Asks later.', jake:'Too cool to box out.',
  bolt:'Runs on batteries and buckets.', lars:'Charges the lane. Literally.', karl:'Now you see him. Now he scored.',
  hoot:'Sees the pass before you do.', bee:'Stings on the fast break.', jack:'King of the fourth quarter.',
  zorp:'Range from another galaxy.', gabe:'Unbothered. Still drops 30.', nova:'Steals in the night.',
  lemon:'Went supernova.'
};
// Who in the league already plays as this Baller (their own colors)
function bbLeagueHtml(ch){
  const users = (leagueState?.managers||[]).map(m=>({m, tok:leagueState.prefs?.[m.id]?.avatar?.ball})).filter(x=>x.tok && BB.parse(x.tok)?.ch===ch && String(x.m.id)!==String(_bb.mid));
  if(!users.length) return '<span class="bs-lg-t">NO ONE IN YOUR LEAGUE YET</span>';
  return `<span class="bs-lg-t">IN YOUR LEAGUE</span><span class="bs-lg-av">${users.slice(0,6).map(x=>`<img src="${BB.url(x.tok)}" alt="" title="${escHtmlBB(x.m.display_name)}">`).join('')}${users.length>6?`<i>+${users.length-6}</i>`:''}</span>`;
}
// Size the hero so the tallest Baller (crown, horns) still fits the stage while he bobs
const BB_PAD = {jack:9};   // extra room above/right of Jack for his smoke
function bbDrawHero(){
  const hero = document.getElementById('bb-hero'), st = document.getElementById('bs-stage'); if(!hero || !_bb) return;
  const ch = _bb.shownCh || _bb.ch, k = BB.fit(ch), pad = BB_PAD[ch]||0, S = BB.size(ch), fx = _bb.fx||{};
  BB.draw(hero, _bb.shown || _bb.pick, ch, 1, {blink:fx.blink, shine:fx.shine, smoke:fx.smoke, pad});
  if(st){ const avail = st.clientHeight - 8 - 7 - 10;   // bottom gap, bob, headroom
    const w = Math.max(60, Math.min(160, st.clientWidth*0.48, avail/k));
    hero.style.width = (w*(S+pad)/S) + 'px'; }
  hero.style.transformOrigin = `${(S/2)/(S+pad)*100}% 100%`;
  hero.style.scale = k;
  // the stage keeps the Baller's own color while his styles flip by on the roster
  const tint = _bb.stage==='color' ? (_bb.shown || _bb.pick) : BB.fresh(ch);
  document.querySelector('#avatar-modal .bs-box')?.style.setProperty('--bc', bbMainColor(ch, tint));
}
// Idle animation on the stage: a blink every few seconds (Jake's glasses shine, Jack puffs
// smoke instead), and on the roster the Baller slowly shows off his styles
let _bbAnim = null;
function bbAnimStart(){
  if(_bbAnim) return;
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  _bb.fx = {}; _bb.nextFx = Date.now() + 1500;
  _bbAnim = setInterval(bbAnimTick, 70);
}
function bbAnimTick(){
  if(!_bb || !document.getElementById('bs-stage')){ clearInterval(_bbAnim); _bbAnim = null; return; }
  const now = Date.now(), ch = _bb.shownCh || _bb.ch, fx = _bb.fx || (_bb.fx = {});
  let dirty = false;
  if(_bb.stage==='roster' && now >= (_bb.cycleAt||0)){
    const W = BB.COLORWAYS[ch] || [];
    if(W.length > 1){ _bb.cycleIdx = ((_bb.cycleIdx||0) + 1) % W.length; _bb.shown = {...BB.fresh(ch), ...W[_bb.cycleIdx][1]}; dirty = true; }
    _bb.cycleAt = now + 3200;
  }
  const kind = BB.FX[ch] || (BB.canBlink(ch) ? 'blink' : null);
  if(_bb.fxCh !== ch){ _bb.fxCh = ch; _bb.fx = {}; _bb.fxStart = 0; _bb.nextFx = now + 1200; dirty = true; }
  const len = {blink:140, shine:650, smoke:1900}[kind];
  if(kind && _bb.fxStart){
    const t = (now - _bb.fxStart) / len;
    if(t >= 1){ _bb.fx = {}; _bb.fxStart = 0;
      _bb.nextFx = now + (kind==='blink' ? (Math.random() < .25 ? 220 : 2400 + Math.random()*2200) : 2600 + Math.random()*2400); }
    else _bb.fx = kind==='blink' ? {blink:true} : {[kind]: t};
    dirty = true;
  } else if(kind && now >= _bb.nextFx){ _bb.fxStart = now; _bb.fx = kind==='blink' ? {blink:true} : {[kind]:0}; dirty = true; }
  if(dirty) bbDrawHero();
}
// Side-scrolling strips: arrows (mouse users can't swipe) + mouse wheel scrolls sideways
function bbStrips(){
  document.querySelectorAll('#avatar-modal .bb-strip').forEach(st=>{
    let wrap = st.parentNode;
    if(!wrap.classList.contains('bb-sc')){
      wrap = document.createElement('div'); wrap.className = 'bb-sc';
      st.parentNode.insertBefore(wrap, st); wrap.appendChild(st);
      wrap.insertAdjacentHTML('beforeend', `<button type="button" class="bb-arr l" aria-label="Scroll left" tabindex="-1">‹</button><button type="button" class="bb-arr r" aria-label="Scroll right" tabindex="-1">›</button>`);
      const step = d => st.scrollBy({left: d*Math.max(120, st.clientWidth*0.8), behavior:'smooth'});
      wrap.querySelector('.l').onclick = e=>{ e.stopPropagation(); step(-1); };
      wrap.querySelector('.r').onclick = e=>{ e.stopPropagation(); step(1); };
      st.addEventListener('wheel', e=>{ if(Math.abs(e.deltaY) > Math.abs(e.deltaX) && st.scrollWidth > st.clientWidth){ e.preventDefault(); st.scrollBy({left:e.deltaY}); } }, {passive:false});
      st.addEventListener('scroll', ()=>bbArrowState(wrap, st), {passive:true});
    }
    // keep the picked tile in view, then show/hide the arrows
    const on = st.querySelector('.bb-tile.on');
    if(on && (on.offsetLeft < st.scrollLeft || on.offsetLeft+on.offsetWidth > st.scrollLeft+st.clientWidth)) st.scrollLeft = on.offsetLeft - 8;
    bbArrowState(wrap, st);
  });
}
function bbArrowState(wrap, st){
  const max = st.scrollWidth - st.clientWidth;
  wrap.querySelector('.l').hidden = st.scrollLeft <= 2;
  wrap.querySelector('.r').hidden = st.scrollLeft >= max - 2;
}
function bbToColor(){
  if(_bb.stage!=='color'){
    if(_bb.saved?.ch === _bb.ch){ _bb.pick = {..._bb.saved.pick}; _bb.style = bbStyleName(_bb.ch, _bb.pick); }
    else { _bb.pick = BB.fresh(_bb.ch); _bb.style = 'Original'; }
  }
  _bb.stage = 'color'; _bb.mode = 'styles'; _bb.part = null; bbFlash(); bbRender(false);
}
function bbRandomFor(c){
  const W = BB.COLORWAYS[c]||[];
  for(let n=0; n<20; n++){
    let p, nm;
    if(Math.random()<.5 && W.length){ const w = W[Math.floor(Math.random()*W.length)]; p = {...BB.fresh(c), ...w[1]}; nm = w[0]; }
    else { const tm = BB.TEAMS[Math.floor(Math.random()*BB.TEAMS.length)]; p = BB.teamPick(c, tm); nm = tm[0]; }
    if(!_bb.taken.has(BB.token(c,p))) return [p, nm];
  }
  return null;
}
const BB_MAX_LOOKS = 8;
function bbLooks(mid){ return [...(leagueState?.prefs?.[mid]?.looks || [])]; }
function bbSetLooks(mid, looks){
  if(!leagueState.prefs) leagueState.prefs = {};
  leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), looks};
  saveLeagueState();
}
function bbClick(e){
  const t = e.target.closest('[data-c],[data-mode],[data-way],[data-team],[data-part],[data-k],[data-mouth],[data-act],[data-look],[data-lookdel]'); if(!t || t.disabled || !_bb || _bb.busy) return;
  const d = t.dataset, ch = _bb.ch;
  if(d.lookdel!=null){ const looks = bbLooks(_bb.mid); looks.splice(+d.lookdel, 1); bbSetLooks(_bb.mid, looks); bbRender(false); return; }
  if(d.look!=null){ const r = BB.parse(bbLooks(_bb.mid)[+d.look]); if(r){ const sw = r.ch!==_bb.ch; _bb.ch = r.ch; _bb.pick = r.pick; _bb.style = bbStyleName(r.ch, r.pick); _bb.part = null; _bb.order = bbOrder(_bb.mid, r.ch); bbFlash(); bbRender(sw); } return; }
  if(d.act==='lookadd'){ const tok = BB.token(ch, _bb.pick), looks = bbLooks(_bb.mid);
    if(looks.includes(tok)){ toast('That look is already saved'); return; }
    bbSetLooks(_bb.mid, [...looks, tok].slice(-BB_MAX_LOOKS)); toast('Look saved ✓'); bbRender(false); return; }
  if(d.c){
    if(d.c===ch){ bbToColor(); return; }           // tap the highlighted Baller again to pick him
    _bb.ch = d.c; _bb.pick = BB.fresh(d.c); _bb.style = 'Original'; _bb.part = null; bbRender(true); return;
  }
  else if(d.act==='pick'){ bbToColor(); return; }
  else if(d.act==='roster'){ _bb.stage = 'roster'; bbRender(true); return; }
  else if(d.mode){ _bb.mode = d.mode; }
  else if(d.mouth!=null){ const p={..._bb.pick}; if(+d.mouth) p.mouth=1; else delete p.mouth; _bb.pick=p; }
  else if(d.way){ const w = BB.COLORWAYS[ch][+d.way]; _bb.pick = {...BB.fresh(ch), ...w[1], ...(_bb.pick.mouth?{mouth:1}:{})}; _bb.style = w[0]; bbFlash(); }
  else if(d.team){ const tm = BB.TEAMS[+d.team]; _bb.pick = {...BB.teamPick(ch, tm), ...(_bb.pick.mouth?{mouth:1}:{})}; _bb.style = tm[0]; bbFlash(); }
  else if(d.part){ _bb.part = d.part; }
  else if(d.k){ _bb.pick = {..._bb.pick, [d.k]: +d.i}; _bb.style = bbStyleName(ch, _bb.pick); if(bbCheckSecret()) return; }
  else if(d.act==='rand'){ const r = bbRandomFor(ch); if(r){ [_bb.pick, _bb.style] = r; _bb.part = null; bbFlash(); } }
  else if(d.act==='save'){ saveAvatarChoice(); return; }
  bbRender(false);
}
// Keyboard: arrows move the roster cursor like a joystick, Enter picks, Esc steps back / closes
document.addEventListener('keydown', e=>{
  const modal = document.getElementById('avatar-modal');
  if(!modal || !_bb || !modal.querySelector('.bs-box')) return;
  if(e.target.tagName==='INPUT' || e.target.tagName==='SELECT') return;
  if(e.key==='Escape'){ e.preventDefault(); if(_bb.stage==='color'){ _bb.stage='roster'; bbRender(true); } else modal.remove(); return; }
  if(_bb.stage!=='roster') return;
  const O = _bb.order || BB.ORDER, i = O.indexOf(_bb.ch), mv = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-6, ArrowDown:6}[e.key];
  if(mv!=null){ e.preventDefault(); const nx = i + mv; if(nx>=0 && nx<O.length){ _bb.ch = O[nx]; _bb.pick = BB.fresh(_bb.ch); _bb.style='Original'; bbRender(true); } }
  else if(e.key==='Enter' && !e.target.closest?.('button')){ e.preventDefault(); bbToColor(); }
});
// After a good save: a quick "LOCKED IN" moment on the stage before the window closes
async function bbLockedIn(){
  const st = document.getElementById('bs-stage'); if(!st) return;
  bbFlash();
  st.insertAdjacentHTML('beforeend', `<div class="bs-locked"><b>${escHtmlBB(BB.CHARS[_bb.ch].name)}!</b><span>LOCKED IN</span></div>`);
  await new Promise(r=>setTimeout(r, 1000));
}
function bbStatus(msg, kind){
  const btn = document.querySelector('#avatar-modal [data-act=save]');
  if(btn){ btn.disabled = kind==='busy'; btn.innerHTML = kind==='busy' ? 'SAVING…' : kind==='ok' ? 'SAVED ✓' : 'SAVE <i class="tri"></i>'; }
  let el = document.getElementById('bb-msg');
  if(!el){ const bar = document.querySelector('#bs-pad .bb-bar'); if(!bar) return; bar.insertAdjacentHTML('beforebegin','<div id="bb-msg" class="bb-msg" role="status"></div>'); el = document.getElementById('bb-msg'); }
  el.textContent = msg || ''; el.className = 'bb-msg' + (kind==='err' ? ' err' : '');
}
let _bbSaving = false;
async function saveAvatarChoice(){
  if(!_bb || _bbSaving) return;
  const {mid, ch, pick} = _bb, tok = BB.token(ch, pick);
  const owner = bbTaken(mid).get(tok);
  if(owner){ bbStatus(`${owner.display_name} already has this exact look. Change a color and save again.`, 'err'); return; }
  _bbSaving = true; bbStatus('', 'busy');
  try{ await _saveAvatarChoice(mid, ch, pick, tok); } finally { _bbSaving = false; }
}
async function _saveAvatarChoice(mid, ch, pick, tok){
  if(!leagueState.prefs) leagueState.prefs = {};
  leagueState.prefs[mid] = {...(leagueState.prefs[mid]||{}), avatar:{ball:tok, at:new Date().toISOString()}};
  const m = (leagueState.managers||[]).find(x=>String(x.id)===String(mid));
  if(m){ m.photo = tok; m.icon = null; m._customAvatar = true; }
  if(myProfile && String(mid)===String(getMyId())){ myProfile.photo = tok; myProfile.icon = null; try{ localStorage.removeItem(`avatar-${mid}`); }catch(e){} }
  await saveLeagueState();
  if(!_lastSaveOk && _saveTimedOut){ bbStatus('Slow connection… trying again', 'busy'); await saveLeagueState(); }
  if(!_lastSaveOk){
    bbStatus(_saveTimedOut ? `The connection stalled and it did NOT save (stuck while ${_lastStallStep}${_lastNetHang?`; the ${_lastNetHang} didn't answer`:''}). Tap SAVE to try again.` : 'It did NOT save. Tap SAVE to try again.', 'err');
    return;
  }
  bbStatus('', 'ok');
  await bbLockedIn();
  document.getElementById('avatar-modal')?.remove();
  renderProfileScreen(); updateUserChip();
  if(currentScreen==='home') renderHomeScreen();
  toast(String(mid)===String(getMyId()) ? 'Baller saved!' : `Saved for ${m?.display_name||'them'}`);
}

/* NEXT: after a save, your Baller everywhere on the page is the look you saved */
const _bbSaveLive = _saveAvatarChoice;
_saveAvatarChoice = async function(mid, ch, pick, tok){ await _bbSaveLive(mid, ch, pick, tok); if(String(mid)===String(getMyId())){ S.active=ch; S.ballTok=tok; save(); render(); } };

/* commissioner check comes from the live engine (sample mode: you're the commissioner) */
bbIsComm = () => _bbLive() ? !!LIVE.W.bbIsComm() : true;
