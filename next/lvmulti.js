/* Dec 17 · MULTI LEVEL-UP SUMMARY: options for one pop-up when several cards level up at once
   (e.g. a Level-Up bonus gives the whole Fantasy team EXP). A single level-up keeps today's animation.
   Card Studio › LEVEL UP › TRY IT opens NEXT with ?sample&pxmulti=<option>; nothing is wired into the real flow
   until Dave and Dan pick one.
     list   · 1 SCOREBOARD   one row per card: thumbnail, name, +EXP, LV old → new, an EVOLVED badge
     fan    · 2 CARD FAN     the cards fanned out in a row, a LV chip on each; evolved cards flip to their new rarity
     grid   · 3 TROPHY GRID  two-column tiles with an EXP bar that fills to the new level; evolutions get a banner
     arcade · 4 HIGH SCORES  an arcade high-score table in pixel type, rows typing in one by one, total at the bottom */
(function(){
const MZ_STYLES = ['list','fan','grid','arcade'];
const thumb = (n, r, w) => `<div class="lmt" style="width:${w}px">${pcard(n,{r,noTap:1,noinj:1})}</div>`;
const rc = r => (CRK[r]||CRK.starter);
const lvTxt = x => `<span class="lvl">LV ${x.from} <i>&gt;</i> <b>${x.lv}</b></span>`;

function body(items, st){
  const tot = items.reduce((a,x)=>a+x.xp, 0), nev = items.filter(x=>x.evo).length;
  if(st==='list'){ const PG=5, pages=Math.ceil(items.length/PG);
    return `<div class="lmh"><b>${items.length} CARDS LEVELED UP</b><small>+${tot} CARD EXP${nev?` · ${nev} EVOLVED`:''}</small></div>
    <div class="lmpg" data-pages="${pages}">${Array.from({length:pages},(_,g)=>`<div class="lml" data-pg="${g}" ${g?'hidden':''}>${items.slice(g*PG,g*PG+PG).map((x,i)=>`<div class="lmr ${x.evo?'ev':''}" style="--d:${i*.12}s;--ec:${x.evo?rc(x.evo).c:'#fff'}">${thumb(x.n, x.evo||x.r, 40)}
      <div class="lmn"><b>${P(x.n).s.toUpperCase()}</b><small>+${x.xp} EXP</small></div><div class="lmv">${lvTxt(x)}${x.evo?`<em>${rc(x.evo).n}!</em>`:''}</div></div>`).join('')}</div>`).join('')}</div>
    ${pages>1?`<div class="lmnav"><button class="lmgo" data-d="-1" disabled>◀</button><span class="lmpi">1 / ${pages}</span><button class="lmgo" data-d="1">▶</button></div>`:''}`; }
  if(st==='fan') return `<div class="lmh"><b>LEVEL UP ×${items.length}</b><small>+${tot} CARD EXP</small></div>
    <div class="lmf" style="--n:${items.length}">${items.map((x,i)=>{ const a=(i-(items.length-1)/2); return `<div class="lmc ${x.evo?'ev':''}" style="--a:${a};--d:${.15+i*.12}s;--ec:${x.evo?rc(x.evo).c:'#ffd93d'}">
      <div class="lmflip"><div class="lmfa">${thumb(x.n, x.r, 74)}</div>${x.evo?`<div class="lmfb">${thumb(x.n, x.evo, 74)}</div>`:''}</div>
      <span class="lmchip">LV ${x.lv}</span><small>+${x.xp}</small></div>`; }).join('')}</div>
    ${nev?`<p class="lmev">${items.filter(x=>x.evo).map(x=>`<b style="color:${rc(x.evo).c}">${P(x.n).s.toUpperCase()} &gt; ${rc(x.evo).n}</b>`).join('')}</p>`:''}`;
  if(st==='grid') return `<div class="lmh"><b>CARD LEVEL-UPS</b><small>${items.length} cards · +${tot} EXP</small></div>
    <div class="lmg">${items.map((x,i)=>`<div class="lmt2 ${x.evo?'ev':''}" style="--d:${i*.1}s;--ec:${x.evo?rc(x.evo).c:'#39ff6a'}">${x.evo?`<span class="lmban">EVOLVED · ${rc(x.evo).n}</span>`:''}
      ${thumb(x.n, x.evo||x.r, 40)}<div class="lmtx"><b>${P(x.n).s.toUpperCase()}</b><span>${lvTxt(x)}</span><div class="lmbar"><i></i></div><small>+${x.xp} EXP</small></div></div>`).join('')}</div>`;
  /* arcade */
  return `<div class="lma"><div class="lmat">- LEVEL-UP REPORT -</div><div class="lmah"><span>CARD</span><span>EXP</span><span>LV</span></div>
    ${items.map((x,i)=>`<div class="lmar ${x.evo?'ev':''}" style="--d:${.2+i*.22}s;--ec:${x.evo?rc(x.evo).c:'#fff'}"><span>${String(i+1).padStart(2,'0')} ${P(x.n).s.toUpperCase().slice(0,11)}</span><span>+${x.xp}</span><span>${x.from}&gt;${x.lv}</span>${x.evo?`<em>${rc(x.evo).n} UNLOCKED</em>`:''}</div>`).join('')}
    <div class="lmaf" style="--d:${.3+items.length*.22}s"><span>TOTAL</span><span>+${tot}</span><span>${nev?`${nev} EVO`:''}</span></div></div>`;
}

window.pxMulti = function(items, st='list'){
  document.getElementById('pxbd')?.remove();
  const o = overlay(`<div class="lmx lm-${st}">${body(items, st)}<div class="acts"><button class="btn" id="lmok">DONE</button></div></div>`, true);
  o.querySelector('#lmok').onclick = () => { o.remove(); render(); };
  /* more than 5 cards: arrows page through them, 5 at a time */
  let pg=0; const pgs=[...o.querySelectorAll('.lml[data-pg]')];
  o.querySelectorAll('.lmgo').forEach(b=>b.onclick=()=>{ pg=Math.max(0,Math.min(pgs.length-1,pg+(+b.dataset.d))); pgs.forEach((x,i)=>x.hidden=i!==pg);
    o.querySelector('.lmpi').textContent=`${pg+1} / ${pgs.length}`; o.querySelector('.lmgo[data-d="-1"]').disabled=pg===0; o.querySelector('.lmgo[data-d="1"]').disabled=pg===pgs.length-1;
    pgs[pg].querySelectorAll('.lmr').forEach(r=>{ r.style.animation='none'; r.offsetWidth; r.style.animation=''; }); });
  setTimeout(()=>o.querySelector('.lmx')?.classList.add('go'), 60);
  return o;
};

/* demo for Card Studio */
const DEMO = new URLSearchParams(location.search).get('pxmulti');
if(DEMO) setTimeout(()=>{ document.querySelectorAll('.ov,.greet,.tip,.dsplash').forEach(e=>e.remove());
  const ns = S.fl.act.filter(Boolean).slice(0,5), sh = n => (typeof shownR==='function' ? shownR(n) : 'starter');
  const items = [
    {n:ns[0], xp:120, from:5, lv:7, r:'neon', evo:'ice'},
    {n:ns[1], xp:120, from:3, lv:4, r:sh(ns[1])},
    {n:ns[2], xp:120, from:12, lv:13, r:'ice', evo:'blackout'},
    {n:ns[3], xp:120, from:8, lv:9, r:sh(ns[3])},
    {n:ns[4], xp:120, from:1, lv:2, r:'starter', evo:'neon'} ].filter(x=>x.n);
  pxMulti(items, MZ_STYLES.includes(DEMO) ? DEMO : 'list'); }, 2200);

document.head.insertAdjacentHTML('beforeend', `<style>
.lmx{width:min(94%,380px);max-height:min(88vh,calc(100% - 24px));overflow:auto;background:linear-gradient(180deg,#141a3a,#090b1c);border:3px solid #ffd93d;border-radius:14px;padding:16px 12px 14px;box-shadow:0 0 0 3px #000,0 18px 40px #000c;color:#fff;font-family:'Press Start 2P',monospace}
.lmx .acts{display:flex;justify-content:center;margin-top:14px}
.lmh{text-align:center;margin-bottom:12px}.lmh b{display:block;font-weight:normal;font-size:12px;color:#ffd93d;text-shadow:2px 2px 0 #000}.lmh small{display:block;margin-top:7px;font-size:6.5px;color:#9ad8ff}
.lmt{flex:none;container-type:inline-size;pointer-events:none}.lmt .kc6{width:100%}.lmt .itape,.lmt .iribw{display:none}
/* 1 list */
.lml{display:flex;flex-direction:column;gap:7px}
.lmr{display:flex;align-items:center;gap:9px;padding:6px 8px;border-radius:9px;background:rgba(255,255,255,.05);border:2px solid rgba(255,255,255,.08);opacity:0;transform:translateX(-14px)}
.lmx.go .lmr{animation:lmin .35s var(--d) ease-out forwards}
.lmnav{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:10px}.lmnav .lmgo{font:inherit;font-size:9px;width:34px;height:28px;border-radius:6px;border:2px solid #000;background:var(--gold,#ffd93d);color:#000;cursor:pointer;box-shadow:0 2px 0 #000}.lmnav .lmgo:disabled{opacity:.3}.lmpi{font-size:7px;color:#9ad8ff}
.lml[hidden]{display:none!important}
.lmr.ev{border-color:var(--ec);box-shadow:0 0 12px color-mix(in srgb,var(--ec) 45%,transparent)}
.lmn{flex:1;min-width:0}.lmn b{display:block;font-weight:normal;font-size:7.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lmn small{display:block;margin-top:5px;font-size:6px;color:#39ff6a}
.lmv{text-align:right;font-size:6.5px;color:#aab;display:flex;flex-direction:column;align-items:flex-end}.lmv .lvl{display:inline-flex;align-items:center;gap:4px;line-height:1}.lmv i{font-style:normal;color:#666}.lmv b{font-weight:normal;font-size:10px;line-height:1;color:#ffd93d;position:relative;top:1px}.lmv em{display:block;margin-top:5px;font-style:normal;font-size:6px;color:var(--ec)}
@keyframes lmin{to{opacity:1;transform:none}}
/* 2 fan */
.lmf{display:flex;justify-content:center;padding:18px 10px 6px;min-height:150px}
.lmc{position:relative;margin:0 calc(-4px - var(--n)*1.6px);display:flex;flex-direction:column;align-items:center;gap:5px;transform:translateY(40px) rotate(calc(var(--a)*7deg));opacity:0;transform-origin:50% 120%}
.lmx.go .lmc{animation:lmfan .5s var(--d) cubic-bezier(.2,1.4,.4,1) forwards}
@keyframes lmfan{to{opacity:1;transform:translateY(calc(var(--a)*var(--a)*3px)) rotate(calc(var(--a)*7deg))}}
.lmflip{position:relative;width:74px;transform-style:preserve-3d}.lmfb{position:absolute;inset:0;backface-visibility:hidden;transform:rotateY(180deg)}.lmfa{backface-visibility:hidden}
.lmx.go .lmc.ev .lmflip{animation:lmflip .7s calc(var(--d) + .9s) ease-in-out forwards}@keyframes lmflip{to{transform:rotateY(180deg)}}
.lmc.ev .lmflip{filter:drop-shadow(0 0 8px var(--ec))}
.lmchip{font-size:7px;padding:4px 6px;border-radius:5px;background:var(--ec);color:#111;border:2px solid #000;box-shadow:0 2px 0 #000}.lmc small{font-size:6px;color:#39ff6a}
.lmev{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 12px;font-size:6.5px;line-height:1.6;margin:10px 0 0}.lmev b{font-weight:normal}
/* 3 grid */
.lmg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 8px;padding-top:6px}
.lmt2{position:relative;display:flex;gap:7px;align-items:center;padding:12px 7px 8px;border-radius:9px;background:rgba(255,255,255,.05);border:2px solid rgba(255,255,255,.1);opacity:0;transform:scale(.85)}
.lmx.go .lmt2{animation:lmpop .35s var(--d) ease-out forwards}@keyframes lmpop{to{opacity:1;transform:none}}
.lmt2.ev{border-color:var(--ec)}.lmban{position:absolute;top:-7px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:5.5px;padding:3px 5px;border-radius:4px;background:var(--ec);color:#111;border:2px solid #000}
.lmtx{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}.lmtx b{font-weight:normal;font-size:6.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lmtx span{font-size:6px;color:#aab}.lmtx span b{font-size:9px;color:#ffd93d}.lmtx span i{font-style:normal}
.lmtx small{font-size:5.5px;color:#39ff6a}.lmbar{height:5px;border-radius:3px;background:#000;border:1px solid #333;overflow:hidden}.lmbar i{display:block;height:100%;width:0;background:var(--ec)}
.lmx.go .lmbar i{animation:lmbar .8s calc(var(--d) + .3s) ease-out forwards}@keyframes lmbar{to{width:100%}}
/* 4 arcade */
.lm-arcade{background:#000;border-color:#ff3b5c;padding-top:40px}
.lma{font-size:7px;line-height:1}.lmat{text-align:center;color:#ff3b5c;font-size:9px;margin:2px 0 14px;animation:lmbl 1s steps(2) infinite}@keyframes lmbl{50%{opacity:.35}}
.lmah,.lmar,.lmaf{display:grid;grid-template-columns:minmax(0,1fr) 46px 50px;gap:6px;padding:6px 2px}.lmah{color:#4adfff;border-bottom:2px dashed #333}.lmah span:not(:first-child),.lmar span:not(:first-child),.lmaf span:not(:first-child){text-align:right}
.lmar{opacity:0;color:#fff}.lmx.go .lmar,.lmx.go .lmaf{animation:lmtype .01s var(--d) forwards}@keyframes lmtype{to{opacity:1}}
.lmar span:nth-child(2){color:#39ff6a}.lmar span:nth-child(3){color:#ffd93d}
.lmar.ev{color:var(--ec)}.lmar em{grid-column:1/-1;font-style:normal;font-size:6px;color:var(--ec);padding-left:20px;animation:lmbl .6s steps(2) infinite}
.lmaf{opacity:0;border-top:2px dashed #333;margin-top:4px;color:#ffd93d}
</style>`);
})();
