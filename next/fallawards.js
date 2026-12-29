/* Dec 28 (Dave): FALL AWARDS · two one-time pop-ups the first time each person opens the site after the Fall Run:
   1. the Merry Swishmas Weekly Challenge results, in the original NBA Arcade look (the old app's own results sheet,
      shown in its frame like the Commissioner Panel)
   2. FALL RUN CHAMPIONS: Fantasy best record and most FP, Duel longest streak, Challenge most wins and most points
   They wait until Merry Swishmas (week of Dec 21) is final. Seen once per person (S.fallAw, synced). ?fallaw shows them again. */
(function(){
const WK = '2026-12-21', FALL = {from:'2026-10-20', to:'2026-12-27'};
const FORCE = /[?&]fallaw\b/.test(location.search);
const esc = s => String(s??'').replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ready = () => typeof LIVE!=='undefined' && LIVE.on && LIVE.W && LIVE.synced && (LIVE.E('leagueState')?.wlc?.results||{})[WK];

/* ── 1 · Merry Swishmas, the old app's results sheet ── */
function swishmas(next){
  const fr=document.getElementById('eng'), W=LIVE.W, d=W.document;
  let D=null; try{ D=W.wlcResultsData(WK); }catch(e){}
  if(!fr || !D){ next(); return; }
  document.querySelectorAll('.ov').forEach(o=>o.remove());
  fr._css=fr._css||fr.style.cssText;
  fr.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100000;background:#000';
  fr.removeAttribute('aria-hidden');
  d.getElementById('fall-wlc-modal')?.remove();
  const m=d.createElement('div'); m.id='fall-wlc-modal'; m.className='top-sheet-overlay';
  let theme='Merry Swishmas'; try{ theme=W.wlcThemeName(D.week, WK)||theme; }catch(e){}
  m.innerHTML=`<div class="top-sheet"><div class="top-sheet-body" style="padding-top:16px">
      <div class="wr-head"><div class="wr-trophy">🎄</div><div class="wr-title">${esc(theme).toUpperCase()}</div>
        <div class="wr-sub">WEEKLY CHALLENGE · DEC 21 – DEC 27 · LAST OF THE FALL RUN</div></div>
      ${W.wlcResultsHtml(D)}</div>
    <div class="top-sheet-actions"><button class="btn btn-primary btn-full" id="fall-wlc-go">CONTINUE ▶</button></div></div>`;
  d.body.appendChild(m);
  d.getElementById('fall-wlc-go').onclick=()=>{ m.remove(); if(fr._css){ fr.style.cssText=fr._css; fr.setAttribute('aria-hidden','true'); fr.tabIndex=-1; } next(); };
}

/* ── 2 · Fall Run Champions ── */
const PX = (c1,c2) => `<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="2" y="11" width="12" height="4" fill="#000"/><rect x="3" y="12" width="10" height="2" fill="${c2}"/><rect x="7" y="6" width="2" height="6" fill="#000"/><rect x="5" y="1" width="6" height="6" fill="#000"/><rect x="6" y="2" width="4" height="4" fill="${c1}"/><rect x="6" y="2" width="2" height="1" fill="#fff"/><rect x="11" y="12" width="1" height="1" fill="#ff3b5c"/></svg>`;
function champsData(){
  const W=LIVE.W, ls=LIVE.E('leagueState')||{}, M=Object.fromEntries((ls.managers||[]).map(m=>[String(m.id),m]));
  const who = id => { const m=M[String(id)]||{}; return {team:(m.team_name||m.display_name||'?'), name:(m.display_name||'?').replace(' (CPU)','')}; };
  const fs = (W.fantasyStandings(1)||[]).map(r=>({...r, ...who(r.id)}));
  const rec = fs.slice(0,5).map(r=>({...r, k:`${r.wins}-${r.losses}-${r.ties||0}`, v:`${r.wins}-${r.losses}${r.ties?'-'+r.ties:''}`}));
  const fp = fs.slice().sort((a,b)=>b.fp-a.fp).slice(0,5).map(r=>({...r, k:Math.round(r.fp), v:Math.round(r.fp).toLocaleString('en-US')+' FP'}));
  /* Duel: longest run of correct Daily Duel picks in the Fall Run */
  const streak = {}; for(const id of Object.keys(M)){ let run=0, b=0; for(const d of Object.keys(ls.duels||{}).filter(d=>d>=FALL.from&&d<=FALL.to).sort()){ const x=ls.duels[d], p=(x.picks||{})[id];
      if(p==null || x.result==null || x.result==='void' || x.result==='push') continue; run = String(p)===String(x.result) ? run+1 : 0; b=Math.max(b,run); } streak[id]=b; }
  const du = Object.entries(streak).filter(([,b])=>b>0).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([id,b])=>({...who(id), k:b, v:`${b} IN A ROW`}));
  /* Challenge: Fall weeks only (through Dec 27); points = standings points (beat a line-up +1, a win +3) */
  const C = LIVE.cRun || {}, nW = Object.keys(ls.wlc?.results||{}).filter(w=>w<'2026-12-28' && !ls.wlc.weeks?.[w]?.testers && ls.wlc.weeks?.[w]?.status==='final').length;
  const cr = Object.entries(C).map(([id,t])=>({...who(id), id, fall:t.fall||0, fw:t.fw||0, fwk:t.fwk||0}));
  const cw = cr.filter(x=>x.fw>0).sort((a,b)=>b.fw-a.fw||b.fall-a.fall).slice(0,5).map(x=>({...x, k:x.fw, v:`${x.fw} OF ${nW} · ${Math.round(100*x.fw/Math.max(1,nW))}%`}));
  const cp = cr.sort((a,b)=>b.fall-a.fall).slice(0,5).map(x=>({...x, k:x.fall, v:`${x.fall} PTS`}));
  return {rec, fp, du, cw, cp, nW};
}
function plaque(c, ic, title, L, wide, team){
  if(!L.length) return '';
  /* Dec 28: ties share the top spot (the final Fall had three of them) */
  const top=L.filter(x=>x.k===L[0].k), a=top[0], rest=L.slice(top.length, top.length+2);
  const rk=x=>1+L.filter(y=>y.k!==x.k && L.indexOf(y)<L.indexOf(x)).length;
  return `<div class="faq ${wide?'w':''}" style="--c:${c}"><div class="fai">${ic}</div><div class="fat">${title}</div>
    <div class="faw">${top.map(x=>esc(team?x.team:x.name).toUpperCase()).join(' · ')}</div>${team&&top.length===1?`<div class="fam">${esc(a.name).toUpperCase()}</div>`:''}<div class="fav">${esc(a.v)}${top.length>1?` · ${top.length===2?'TIE':top.length+'-WAY TIE'}`:''}</div>
    <div class="far">${rest.map(x=>`<div>${rk(x)}. ${esc(team?x.team+' · '+x.name:x.name).toUpperCase()} <b>${esc(x.v)}</b></div>`).join('')}</div></div>`;
}
function champs(done, chalOnly){   // chalOnly (Dec 28): the Challenge plaques for people who saw it while they were missing
  let D; try{ D=champsData(); }catch(e){ console.warn('[fall awards]', e); done(); return; }
  const o=overlay(`<div class="fawr"><div class="fatt"><span>FALL RUN</span> CHAMPIONS</div>
    ${chalOnly?'<div class="fan" style="margin-top:-6px">THE CHALLENGE CHAMPIONS (MISSING FROM THE FIRST POP-UP)</div>':''}
    <div class="fag">${chalOnly?'':plaque('#ff8a3d', PX('#ff3b5c','#3c8cff'), 'FANTASY · BEST RECORD', D.rec, true, true)}
      ${chalOnly?'':plaque('#ff8a3d', PX('#ffd23f','#ff8a3d'), 'FANTASY · MOST FANTASY POINTS', D.fp, false, true)}
      ${chalOnly?'':plaque('#ff5fbf', '<span class="fae">⚡</span>', 'DUEL · LONGEST STREAK', D.du)}
      ${plaque('#ffd23f', '<span class="fae">🔮</span>', 'CHALLENGE · MOST POINTS', D.cp)}
      ${plaque('#ffd23f', '<span class="fae">🔮</span>', 'CHALLENGE · MOST WINS', D.cw)}</div>
    <div class="fan">CHALLENGE POINTS = STANDINGS POINTS (1 FOR EVERY LINE-UP YOU BEAT, +3 FOR A WIN) · ${D.nW} FALL WEEKS</div>
    <button class="btn" id="fago">ON TO THE WINTER RUN ▶</button></div>`, true);
  if(chalOnly && !D.cp.length && !D.cw.length){ o.remove(); done(); return; }   // Challenge numbers not ready: try again next visit
  S.fallAw=1; S.fallAw2=1; save();   // seen once it's on screen (tapping outside closes it too)
  o.querySelector('#fago').onclick=()=>{ o.remove(); done(); };
}

function run(){ swishmas(()=>champs(()=>{ S.fallAw=1; save(); try{ render(); }catch(e){} })); }
window.fallAwards = run;
let tries=0; const tick=setInterval(()=>{ if(++tries>240){ clearInterval(tick); return; }
  if(!ready() || (S.fallAw && S.fallAw2 && !FORCE) || !LIVE.cRun || !Object.keys(LIVE.cRun).length) return;
  if(document.querySelector('.ov,#pfx,.pxlv,.lmx') || document.getElementById('commx')) return;   // after whatever pop-up is up now
  clearInterval(tick); setTimeout(()=> (S.fallAw && !FORCE) ? champs(()=>{ try{ render(); }catch(e){} }, true) : run(), 800); }, 2500);

document.head.insertAdjacentHTML('beforeend',`<style>
.fawr{background:linear-gradient(180deg,#0b1533,#060b1d);border:3px solid #1f2f60;border-radius:18px;padding:18px 14px;max-width:560px;margin:auto;max-height:86vh;overflow:auto}
.fatt{font-family:Bungee,'Press Start 2P',monospace;font-size:24px;color:#ffb020;text-align:center;margin:2px 0 14px;text-shadow:2px 2px 0 #000}.fatt span{color:#3c8cff}
.fag{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.faq{background:radial-gradient(circle at 50% 0,color-mix(in srgb,var(--c) 24%,#0a1230),#0a1230 70%);border:3px solid var(--c);border-radius:14px;padding:12px 8px;text-align:center;box-shadow:0 0 16px color-mix(in srgb,var(--c) 30%,transparent)}
.faq.w{grid-column:span 2}.fai svg{width:34px;height:34px;image-rendering:pixelated}.fae{font-size:28px;line-height:34px}
.fat{font-size:6px;color:var(--c);margin:6px 0 8px;line-height:1.6}.faw{font-family:Bungee,'Press Start 2P',monospace;font-size:15px;line-height:1.15;color:#fff}.faq.w .faw{font-size:21px}
.fam{font-size:5.5px;color:#8a97b5;margin-top:4px}.fav{font-size:9px;margin:8px 0;color:#fff}.far{font-size:5px;color:#8a97b5;line-height:2.1}.far b{font-weight:normal;color:#cdd6ea}
.fan{font-size:5px;color:#8a97b5;text-align:center;margin:12px 0;line-height:1.9}.fawr #fago{display:block;margin:0 auto}
</style>`);
})();
