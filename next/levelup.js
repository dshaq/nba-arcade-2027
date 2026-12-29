/* ── USER LEVEL-UP (Dec 14 · dummy for testing) ─────────────────────────────────────────────────────────
   Finishing a Daily Mission now gives your Baller EXP (each mission's own amount). In this test build, claiming
   the Daily Missions Reward also tops you up to the next level, so the Level-Up splash always plays.
   The splash: your Baller, the new level, and the reward (a card pack for now).
   Four looks, picked in Card Studio › USER LEVEL-UP (TRY IT opens ?sample&lvdemo=<look>):
     burst   · ARCADE BURST: spinning sunburst, LEVEL UP ribbon slams in, the number counts up
     power   · POWER-UP: three white flashes, your Baller beams down, the digits flip over
     ring    · EXP RING: the ring fills to the top, bursts, the new number swells inside it
     marquee · MARQUEE: light-bulb frame, slot-machine digits roll to the new level */
(function(){
const LOOKS = { burst:'ARCADE BURST', power:'POWER-UP', ring:'EXP RING', marquee:'MARQUEE' };
const LV_DEMO = new URLSearchParams(location.search).get('lvdemo');
const look = () => LOOKS[LV_DEMO] ? LV_DEMO : 'ring';   // Dec 15: Dave & Dan picked EXP RING;

function lvSplash(ch, from, to, reward, onDone){
  ch = ch || S.active; const k = look(), name = (typeof ME!=='undefined' && ME.name) || (BB.CHARS[ch]||{}).name || 'You';   // Dec 28: your display name, not the Baller's
  const g = document.createElement('div'); g.className = `ulv ulv-${k}`;
  const digits = n => String(n).split('').map(d=>`<span class="dg"><i>${d}</i></span>`).join('');
  g.innerHTML = `<div class="ulv-in">
      ${k==='burst'?'<div class="rays"></div>':''}${k==='marquee'?'<div class="bulbs"></div>':''}${k==='power'?'<div class="flash"></div><div class="beam"></div>':''}
      <div class="rib">LEVEL UP!</div>
      <div class="hero">${k==='ring'?`<svg class="ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="tr"/><circle cx="60" cy="60" r="52" class="fl"/></svg>`:''}<span class="bal"></span></div>
      <div class="lvn"><small>LV</small><b class="num" data-from="${from}" data-to="${to}">${k==='marquee'?digits(from):from}</b></div>
      <p class="who">${name.toUpperCase()} REACHED <b>LEVEL ${to}</b></p>
      <div class="rwd"><span class="rpk"></span><div><small>REWARD</small><b>${reward||'+1 CARD PACK'}</b></div></div>
      <button class="btn" id="ulvok">COLLECT ▶</button></div>`;
  document.getElementById('app').appendChild(g);
  try{ g.querySelector('.bal').appendChild(ballerCv(ch, 4)); }catch(e){}
  try{ g.querySelector('.rpk').innerHTML = (window.pfPackHtml && pfPackHtml(150)) || ''; }catch(e){}
  const num = g.querySelector('.num');
  // the number: count, flip or roll from the old level to the new one
  setTimeout(()=>{
    if(k==='marquee'){ num.innerHTML = digits(to); num.classList.add('roll'); }
    else if(k==='power'){ num.textContent = to; num.classList.add('flip1'); }
    else { let v=from; const step=()=>{ v++; num.textContent=v; if(v<to) setTimeout(step,120); else num.classList.add('pop'); }; if(to>from) step(); else num.classList.add('pop'); }
  }, k==='ring' ? 1300 : k==='power' ? 1100 : 700);
  g.querySelector('#ulvok').onclick = () => { g.classList.add('out'); setTimeout(()=>{ g.remove(); onDone&&onDone(); }, 260); };
}
window.lvSplash = lvSplash; window.LV_LOOKS = LOOKS;

// Every finished Daily Mission gives EXP to your active Baller
const _complete = complete;
complete = function(k, fromEl, val){
  const had = !!S.done[k]; _complete(k, fromEl, val);
  if(had || !S.done[k] || LV_DEMO || (window.LAUNCH && LAUNCH.look && LAUNCH.locked.includes('cards'))) return;
  /* Dec 28: one User Level for you (all your EXP), paid once per level, through userExp */
  const m = MISSIONS.find(x=>x.k===k); if(m && m.xp) { const b=userLv().lv; window.userExp ? userExp(m.xp) : (B(S.active).exp += m.xp, save()); if(userLv().lv<=b) say(`+${m.xp} EXP`); }
};
// Test build: claiming the Daily Missions Reward tops your Baller up to the next level → Level-Up splash + a pack
const _claim = claim;
claim = function(){
  _claim();
  /* Dec 28 (Dan: levels too fast): the Daily Checklist reward is +50 User EXP (FULL_BONUS) and its pack. It used to top
     your Baller up to the next level every day, left over from the test build. The full level is kept only for ?lvdemo */
  if(!LV_DEMO){ if(window.userExp) userExp(FULL_BONUS); render(); return; }
  const ch=S.active, L=lvOf(B(ch).exp); B(ch).exp += (L.next - L.into); save(); render();
  setTimeout(()=>window.lvRewards?lvRewards(ch, L.lv, L.lv+1):lvSplash(ch, L.lv, L.lv+1, '+1 STANDARD PACK'), 700);
};
// Card Studio preview: ?sample&lvdemo=<look> plays the splash on load (nothing is saved)
if(LV_DEMO) setTimeout(()=>{ document.querySelectorAll('.ov,.greet,.dsplash,.tip').forEach(e=>e.remove()); const L=lvOf(B(S.active).exp).lv; lvSplash(S.active, L, L+1, '+1 CARD PACK'); }, 2400);

document.head.insertAdjacentHTML('beforeend', `<style>
.ulv{position:absolute;inset:0;z-index:400;display:grid;place-items:center;background:radial-gradient(circle at 50% 42%,#1d2a66,#050818 70%);overflow:hidden;animation:ulvIn .25s ease-out}
.ulv.out{animation:ulvOut .25s ease-in forwards}
@keyframes ulvIn{from{opacity:0}}@keyframes ulvOut{to{opacity:0;transform:scale(1.04)}}
.ulv-in{position:relative;width:min(330px,88%);display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}
.ulv .rib{position:relative;z-index:3;font-size:18px;color:#ffd93d;background:#c4122f;padding:10px 18px 8px;border:3px solid #000;box-shadow:0 4px 0 #000;text-shadow:2px 2px 0 #000;animation:ulvSlam .45s .15s cubic-bezier(.2,1.6,.4,1) both}
@keyframes ulvSlam{from{transform:scale(2.4);opacity:0}}
.ulv .hero{position:relative;z-index:2;width:150px;height:150px;display:grid;place-items:center}
.ulv .bal{display:grid;place-items:center;animation:ulvHop 1.2s .5s ease-in-out infinite}.ulv .bal canvas{image-rendering:pixelated;width:128px;height:128px}
@keyframes ulvHop{50%{transform:translateY(-8px)}}
.ulv .lvn{position:relative;z-index:3;display:flex;align-items:baseline;gap:8px;color:#fff}.ulv .lvn small{font-size:10px;color:#9ad8ff}
.ulv .num{font-weight:normal;font-size:40px;text-shadow:3px 3px 0 #c4122f,6px 6px 0 #000;display:inline-flex}
.ulv .num.pop{animation:ulvPop .5s cubic-bezier(.2,1.8,.4,1)}@keyframes ulvPop{40%{transform:scale(1.6)}}
.ulv .who{font-size:7px;line-height:1.9;color:#cfd8ff;margin:0}.ulv .who b{color:#ffd93d;font-weight:normal}
.ulv .rwd{display:flex;align-items:center;gap:12px;background:#0b1430;border:3px solid #ffd93d;border-radius:10px;padding:8px 16px 8px 10px;box-shadow:0 4px 0 #000;animation:ulvUp .5s 1.6s both}
@keyframes ulvUp{from{transform:translateY(30px);opacity:0}}
.ulv .rwd small{display:block;font-size:5.5px;color:#9ad8ff;margin-bottom:5px;text-align:left}.ulv .rwd b{font-weight:normal;font-size:8px;color:#fff;line-height:1.8}
.ulv .rpk{position:relative;width:34px;height:50px;flex:none}.ulv .rpk .pfmini{position:absolute;left:0;top:0;width:150px;transform:scale(.226) rotate(-6deg);transform-origin:0 0}.ulv .rpk .q-pk{animation:none!important}
.ulv .btn{animation:ulvUp .4s 2s both}
/* ARCADE BURST */
.ulv-burst .rays{position:absolute;left:50%;top:38%;width:900px;height:900px;margin:-450px;z-index:0;background:repeating-conic-gradient(from 0deg,rgba(255,217,61,.22) 0 9deg,transparent 9deg 18deg);border-radius:50%;animation:ulvSpin 14s linear infinite;-webkit-mask:radial-gradient(circle,#000 20%,transparent 60%);mask:radial-gradient(circle,#000 20%,transparent 60%)}
@keyframes ulvSpin{to{transform:rotate(360deg)}}
/* POWER-UP */
.ulv-power{background:#000}.ulv-power .flash{position:absolute;inset:-50vh -50vw;background:#fff;z-index:5;pointer-events:none;animation:ulvFl .9s steps(1) forwards}
@keyframes ulvFl{0%{opacity:1}16%{opacity:0}33%{opacity:1}50%{opacity:0}66%{opacity:1}83%,100%{opacity:0}}
.ulv-power .beam{position:absolute;left:50%;top:-40px;width:20px;margin-left:-10px;height:190px;background:linear-gradient(#7df9ff,#3cf);box-shadow:0 0 18px #3cf;z-index:2;animation:ulvBeam .55s .9s ease-in both}
@keyframes ulvBeam{0%{transform:scaleY(0);transform-origin:top}60%{transform:scaleY(1);opacity:1}100%{transform:scaleY(1);opacity:0}}
.ulv-power .bal{animation:ulvBeamIn .4s 1.3s both,ulvHop 1.2s 1.8s ease-in-out infinite}@keyframes ulvBeamIn{from{opacity:0;transform:scaleX(.1)}}
.ulv-power .rib{background:#1d5bd8;color:#fff}
.ulv .dg{display:inline-block;overflow:hidden;height:1.1em;line-height:1.1em}.ulv .dg i{display:block;font-style:normal}
.ulv .num.flip1{animation:ulvFlip .5s cubic-bezier(.3,1.5,.5,1) both}@keyframes ulvFlip{from{transform:perspective(200px) rotateX(90deg)}}
/* EXP RING */
.ulv-ring .ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
/* Dec 15: the ring fills in the same yellow as the ring round your Baller icon, then snaps to bright green with a soft green flash */
.ulv-ring .ring circle{fill:none;stroke-width:9}.ulv-ring .ring .tr{stroke:#18224a}.ulv-ring .ring .fl{stroke:var(--gold,#ffd93d);stroke-dasharray:327;stroke-dashoffset:200;stroke-linecap:round;animation:ulvFill 1.1s .2s ease-in forwards,ulvGreen .45s 1.3s ease-out forwards;filter:drop-shadow(0 0 5px #ffd93d88)}
@keyframes ulvFill{to{stroke-dashoffset:0}}@keyframes ulvGreen{0%{stroke:#ffd93d}40%{stroke:#b6ffcb;stroke-width:13}100%{stroke:#39ff6a;stroke-width:10;filter:drop-shadow(0 0 8px #39ff6a)}}
.ulv-ring .hero::after{content:'';position:absolute;inset:-30px;border-radius:50%;background:radial-gradient(circle,rgba(57,255,106,.55),rgba(57,255,106,0) 65%);opacity:0;animation:ulvFlash .7s 1.3s ease-out;pointer-events:none}
@keyframes ulvFlash{30%{opacity:1}100%{opacity:0}}
.ulv-ring .rib{background:#138a4a;color:#fff}
/* MARQUEE */
.ulv-marquee{background:#1a0510}.ulv-marquee .bulbs{position:absolute;inset:-14px -14px;border-radius:14px;z-index:0;border:10px dotted #fff3a0;filter:drop-shadow(0 0 6px #ffb300);animation:ulvBlink .5s steps(2) infinite}
@keyframes ulvBlink{50%{border-color:#ffb300}}
.ulv-marquee .num{color:#ffd93d}.ulv-marquee .num .dg{background:#000;border:2px solid #555;border-radius:4px;margin:0 2px;padding:2px 4px}
.ulv .num.roll .dg i{animation:ulvRoll .9s cubic-bezier(.2,.8,.3,1) both}@keyframes ulvRoll{0%{transform:translateY(-500%)}100%{transform:none}}
</style>`);
})();
