/* ════════════════════════════════════════════════════════════════════════════
   MATCH-UP LAB · Dec 29 (Dave and Dan only)
   · FLAVOR TEXT: every line the Match-up text box picks from, set by set, in editable rows.
   · BOSS NAMES: the top 100 players by FP/G, each with a Boss Name. Blank = a random boss name, as before.
   Saved for everyone in the shared studio row (card-studio-picks → matchup), like Card Studio's team colours.
   ════════════════════════════════════════════════════════════════════════════ */
(function(){
const SETS = [
  ['highlight',  'YESTERDAY’S HIGHLIGHT', 'First sentence, every day but Monday.'],
  ['scoreLead',  'SCORE · YOU LEAD',      'Second sentence when you lead by more than 20.'],
  ['scoreClose', 'SCORE · CLOSE',         'Second sentence when it’s within 20.'],
  ['scoreTrail', 'SCORE · YOU TRAIL',     'Second sentence when you trail by more than 20.'],
  ['today',      'PLAYING TODAY',         'Last sentence when you have players today.'],
  ['todayNone',  'NOBODY PLAYS TODAY',    'Last sentence when nobody on your team plays.'],
];
const TAGS = [['{hi}','your top scorer yesterday'],['{hifp}','his FP'],['{ohi}','their top scorer yesterday'],['{ohifp}','his FP'],['{opp}','opponent’s team name'],['{d}','points between you'],['{n}','your players playing today'],['{first}','who tips off first'],['{time}','his tip-off time']];
const DEF = {}; try{ for(const [k] of SETS) DEF[k]=[...(BATTLE[k]||[])]; }catch(e){}
const LS='mulab-v1';

/* use the saved lab everywhere: flavor sets replace the built-in ones (an empty set keeps the built-in lines) */
window.muLabApply = function(m, fromCloud){ if(!m) return; window.MU_LAB=m;
  try{ for(const [k] of SETS){ const L=(m.flavor||{})[k]; BATTLE[k] = Array.isArray(L)&&L.filter(x=>String(x).trim()).length ? L.filter(x=>String(x).trim()) : [...DEF[k]]; } }catch(e){}
  if(fromCloud){ try{ localStorage.setItem(LS, JSON.stringify(m)); }catch(e){} } };
try{ const c=JSON.parse(localStorage.getItem(LS)||'null'); if(c) muLabApply(c); }catch(e){}

const esc = s => String(s??'').replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const db = () => { try{ return (typeof LIVE!=='undefined'&&LIVE.E)?LIVE.E('db'):null; }catch(e){ return null; } };
/* Dec 31 (Dave: SAVING… hung): the Lab now has its own row, a plain upsert with a time limit and a clear error, no read-modify-write of the studio row */
const ML_ROW='nba-arcade-2027:matchup-lab';
const mlTo=(p,ms,what)=>Promise.race([Promise.resolve(p),new Promise((_,rej)=>setTimeout(()=>rej(new Error(what+' timed out')),ms))]);
async function mlLoad(){ const c=db(); if(!c||!c.from) return false;
  try{ const {data,error}=await mlTo(c.from('leagues').select('state').eq('id',ML_ROW).maybeSingle(),12000,'load'); if(error) throw error;
    let st=data&&data.state; if(typeof st==='string') st=JSON.parse(st); if(st&&st.flavor) muLabApply(st,true); return true; }catch(e){ console.warn('[mulab] load',e); return false; } }
(function wait(n){ if(typeof LIVE!=='undefined'&&LIVE.on&&db()) mlLoad(); else if(n<60) setTimeout(()=>wait(n+1),2000); })(0);
async function readRow(c){ const {data,error}=await c.from('leagues').select('state').eq('id','card-studio-picks').maybeSingle(); if(error) throw error; let st=data&&data.state; if(typeof st==='string') st=JSON.parse(st); return st||{}; }

const LZ = {tab:'flavor', m:null, dirty:false};
window.muLab = async function(){
  if(typeof STAFF==='function' && !STAFF()) return;
  const base = window.MU_LAB || {};
  LZ.m = {flavor:{}, boss:{...(base.boss||{})}}; for(const [k] of SETS) LZ.m.flavor[k]=[...(BATTLE[k]||DEF[k]||[])];
  LZ.dirty=false;
  const o=overlay(`<div class="sheet mlab"><h3>🧪 MATCH-UP LAB</h3><div class="mlseg"><button data-t="flavor">FLAVOR TEXT</button><button data-t="boss">BOSS NAMES</button></div><div class="mlb"></div>
    <div class="mlbar"><span class="mlst">${base.at?`LAST SAVED ${new Date(base.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).toUpperCase()}${base.by?' · '+esc(String(base.by).toUpperCase()):''}`:'NOT SAVED YET · BUILT-IN LINES'}</span><button class="mlsave">SAVE FOR EVERYONE</button></div></div>`);
  const sh=o.querySelector('.sheet'), body=o.querySelector('.mlb');
  const draw=()=>{ sh.querySelectorAll('.mlseg button').forEach(b=>b.classList.toggle('on',b.dataset.t===LZ.tab));
    if(LZ.tab==='flavor'){
      body.innerHTML=`<p class="mlh">The Match-up box reads one line from each set, picked fresh every day. Tap a line to edit it. Tags fill in on their own:</p>
        <div class="mltags">${TAGS.map(([t,d])=>`<span><b>${t}</b> ${d}</span>`).join('')}</div>
        ${SETS.map(([k,l,d])=>`<div class="mlset"><div class="mlsh"><b>${l}</b><small>${d}</small></div>
          ${LZ.m.flavor[k].map((x,i)=>`<div class="mlrow"><i>${i+1}</i><textarea rows="2" data-k="${k}" data-i="${i}">${esc(x)}</textarea><button class="mldel" data-k="${k}" data-i="${i}" aria-label="Delete line">✕</button></div>`).join('')}
          <button class="mladd" data-k="${k}">+ ADD A LINE</button></div>`).join('')}
        <div class="mlnote">Monday’s text (the opponent’s record and streak) is built differently and isn’t in the Lab yet.</div>
        <button class="mlreset">RESET ALL TO THE BUILT-IN LINES</button>`;
    } else {
      const top=(typeof PL!=='undefined'?PL:[]).filter(p=>p&&p.n&&+p.f>0).slice().sort((a,b)=>b.f-a.f).slice(0,100);
      body.innerHTML=`<p class="mlh">Today’s Boss is the opponent’s best player with a game. Give the top 100 (by FP/G) a Boss Name. Leave it blank for a random one (THE SNIPER, RIM REAPER…).</p>
        <input class="mlfind" placeholder="Find a player" aria-label="Find a player">
        <div class="mlboss">${top.map((p,k)=>`<div class="mlbr" data-n="${esc(p.n.toLowerCase())}"><i>${k+1}</i><span>${esc(p.n)}<small>${p.t} · ${p.f} FP/G</small></span><input maxlength="28" data-p="${esc(p.n)}" value="${esc(LZ.m.boss[p.n]||'')}" placeholder="RANDOM"></div>`).join('')||'<div class="mlnote">Players are still loading. Try again in a moment.</div>'}</div>`;
      const f=body.querySelector('.mlfind'); if(f) f.oninput=()=>{ const q=f.value.trim().toLowerCase(); body.querySelectorAll('.mlbr').forEach(r=>r.hidden=!!q&&!r.dataset.n.includes(q)); };
    }
    body.querySelectorAll('textarea[data-k]').forEach(t=>t.oninput=()=>{ LZ.m.flavor[t.dataset.k][+t.dataset.i]=t.value; LZ.dirty=true; });
    body.querySelectorAll('.mldel').forEach(b=>b.onclick=()=>{ const L=LZ.m.flavor[b.dataset.k]; if(L.length<=1){ say('Each set needs at least one line'); return; } L.splice(+b.dataset.i,1); LZ.dirty=true; draw(); });
    body.querySelectorAll('.mladd').forEach(b=>b.onclick=()=>{ LZ.m.flavor[b.dataset.k].push(''); LZ.dirty=true; draw(); const t=body.querySelector(`textarea[data-k="${b.dataset.k}"][data-i="${LZ.m.flavor[b.dataset.k].length-1}"]`); t&&t.focus(); });
    const rs=body.querySelector('.mlreset'); if(rs) rs.onclick=()=>{ if(rs.dataset.ok){ for(const [k] of SETS) LZ.m.flavor[k]=[...DEF[k]]; LZ.dirty=true; draw(); return; } rs.dataset.ok=1; rs.textContent='TAP AGAIN TO RESET (THEN SAVE)'; };
    body.querySelectorAll('input[data-p]').forEach(i=>i.oninput=()=>{ const v=i.value.trim(); if(v) LZ.m.boss[i.dataset.p]=v; else delete LZ.m.boss[i.dataset.p]; LZ.dirty=true; });
  };
  sh.querySelectorAll('.mlseg button').forEach(b=>b.onclick=()=>{ LZ.tab=b.dataset.t; draw(); body.scrollTop=0; sh.scrollTop=0; });
  sh.querySelector('.mlsave').onclick=async()=>{ const btn=sh.querySelector('.mlsave');
    const m={flavor:{}, boss:LZ.m.boss, at:Date.now(), by:(typeof ME!=='undefined'&&ME.name)||''};
    for(const [k] of SETS) m.flavor[k]=LZ.m.flavor[k].map(x=>String(x).trim()).filter(Boolean);
    const c=db(); if(!c||!c.from){ muLabApply(m,true); say('Saved on this device only (not connected)'); return; }
    btn.disabled=true; btn.textContent='SAVING…';
    try{ const {error}=await mlTo(c.from('leagues').upsert({id:ML_ROW, state:JSON.stringify(m)},{onConflict:'id'}),15000,'save'); if(error) throw error;
      muLabApply(m,true); LZ.dirty=false; sh.querySelector('.mlst').textContent='SAVED JUST NOW · EVERYONE SEES IT ON THEIR NEXT LOAD'; say('Match-up Lab saved for everyone'); }
    catch(e){ console.warn('[mulab] save',e); say('Didn’t save: '+String(e&&e.message||e).slice(0,60), 4000); }
    btn.disabled=false; btn.textContent='SAVE FOR EVERYONE'; };
  draw();
};

document.head.insertAdjacentHTML('beforeend',`<style>
.sheet.mlab{--c:var(--teal);padding-bottom:0!important}.mlab h3{text-align:center}
.mlseg{display:flex;gap:6px;margin:4px 0 12px}.mlseg button{flex:1;font:inherit;font-size:7px;padding:10px 4px;border-radius:8px;border:2px solid var(--edge);background:var(--bg);color:var(--t2);cursor:pointer}.mlseg button.on{border-color:var(--teal);color:#00201c;background:var(--teal)}
.mlh{font-size:6px;line-height:1.9;color:var(--t2);margin:0 0 8px}
.mltags{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px}.mltags span{font-size:5px;color:var(--t3);border:1px solid var(--edge);border-radius:6px;padding:4px 6px;line-height:1.5}.mltags b{font-weight:normal;color:var(--gold)}
.mlset{border:2px solid var(--edge);border-radius:10px;background:var(--card);padding:10px;margin-bottom:10px}
.mlsh{margin-bottom:8px}.mlsh b{display:block;font-weight:normal;font-size:7px;color:var(--teal)}.mlsh small{display:block;font-size:5px;color:var(--t3);margin-top:4px;line-height:1.6}
.mlrow{display:grid;grid-template-columns:16px minmax(0,1fr) 26px;gap:6px;align-items:center;margin-bottom:6px}.mlrow i{font-style:normal;font-size:6px;color:var(--t3);text-align:center}
.mlrow textarea{font:12px/1.4 system-ui,-apple-system,sans-serif;color:var(--t1);background:#0b1530;border:1px solid var(--edge);border-radius:6px;padding:6px 8px;resize:vertical;min-width:0;width:100%;box-sizing:border-box}
.mldel{font:inherit;font-size:8px;height:26px;border-radius:6px;border:2px solid #000;background:#ff3d5a;color:#fff;cursor:pointer}
.mladd{font:inherit;font-size:6px;padding:8px 10px;border-radius:6px;border:1px dashed var(--teal);background:none;color:var(--teal);cursor:pointer;width:100%;margin-top:2px}
.mlnote{font-size:5.5px;color:var(--t3);line-height:1.8;text-align:center;margin:8px 0}
.mlreset{font:inherit;font-size:6px;padding:9px;border-radius:6px;border:1px solid var(--edge);background:none;color:var(--t3);cursor:pointer;width:100%;margin:4px 0 12px}
.mlfind{width:100%;box-sizing:border-box;font:13px system-ui,sans-serif;padding:8px 10px;border-radius:8px;border:2px solid var(--edge);background:#0b1530;color:var(--t1);margin-bottom:8px}
.mlboss{border:2px solid var(--edge);border-radius:10px;background:var(--card)}
.mlbr{display:grid;grid-template-columns:20px minmax(0,1fr) minmax(0,44%);gap:6px;align-items:center;padding:7px 8px;border-top:1px solid var(--edge)}.mlbr:first-child{border-top:0}
.mlbr i{font-style:normal;font-size:6px;color:var(--t3)}.mlbr span{font-size:6.5px;line-height:1.5;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mlbr small{display:block;font-size:5px;color:var(--t3)}
.mlbr input{font:12px system-ui,sans-serif;text-transform:uppercase;padding:6px 8px;border-radius:6px;border:1px solid var(--edge);background:#0b1530;color:var(--gold);min-width:0;width:100%;box-sizing:border-box}
.mlbar{position:sticky;bottom:0;display:flex;align-items:center;gap:8px;justify-content:space-between;margin:10px -4px 0;padding:10px 4px calc(12px + env(safe-area-inset-bottom,0px));background:var(--card);border-top:2px solid var(--edge);z-index:3}
.mlst{font-size:5px;color:var(--t3);line-height:1.7}
.mlsave{font:inherit;font-size:7px;padding:10px 12px;border-radius:8px;border:2px solid #000;background:var(--teal);color:#00201c;cursor:pointer;box-shadow:0 3px 0 #000;flex:none}
</style>`);
})();
