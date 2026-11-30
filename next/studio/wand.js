/* Card Studio · MASK MAKER: a magic wand for the portrait foil.
   Tap the jersey trim (or the white of the jersey) on a player's cut-out and every touching pixel of that
   colour is selected. A mask is saved as the list of taps (not a picture), so it's tiny and is rebuilt from
   the cut-out wherever it's shown. Saved masks live in the `leagues` table under the id 'card-studio'
   (written only when the commissioner taps SAVE, with his own sign-in). */
(function(){
const SB_URL='https://ipsngddnavymcmfbbcxu.supabase.co', SB_ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlwc25nZGRuYXZ5bWNtZmJiY3h1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyMDk3NDMsImV4cCI6MjA5MTc4NTc0M30.0MmQn49Y0FCn3r8GFI5XspZR12YwGWTcTbv765VoJEQ';
const ROW='card-studio', N=600;
const W={ops:{}, masks:{}, drafts:{}, ready:null};   // ops: {"TEAM/Name": [{l:'t'|'w', e:0|1, x, y, tol, g:0|1}]}  masks: {"TEAM/Name": {trim:dataURL, white:dataURL}}
window.WAND=W;
const cutURL=(k)=>{ const i=k.indexOf('/'); return `/cutouts/${k.slice(0,i)}/${encodeURIComponent(k.slice(i+1)).replace(/'/g,'%27')}.webp?v=2`; };

/* ── pixels + selection ── */
const _px={};
function pixels(k){ return _px[k]||(_px[k]=new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>{ const c=document.createElement('canvas'); c.width=c.height=N; const g=c.getContext('2d'); g.drawImage(im,0,0,N,N); res({img:im,data:g.getImageData(0,0,N,N).data}); }; im.onerror=rej; im.src=cutURL(k); })); }
function select(d,x,y,tol,global){ const out=new Uint8Array(N*N); x=Math.max(0,Math.min(N-1,x|0)); y=Math.max(0,Math.min(N-1,y|0)); const o=(y*N+x)*4; if(d[o+3]<128) return out;
  const r=d[o],g=d[o+1],b=d[o+2], ok=i=>{ const q=i*4; return d[q+3]>=128 && Math.abs(d[q]-r)<=tol && Math.abs(d[q+1]-g)<=tol && Math.abs(d[q+2]-b)<=tol; };
  if(global){ for(let i=0;i<N*N;i++) if(ok(i)) out[i]=1; return out; }
  const st=[y*N+x]; out[y*N+x]=1; while(st.length){ const i=st.pop(), px=i%N, py=(i/N)|0;
    if(px>0&&!out[i-1]&&ok(i-1)){ out[i-1]=1; st.push(i-1); } if(px<N-1&&!out[i+1]&&ok(i+1)){ out[i+1]=1; st.push(i+1); }
    if(py>0&&!out[i-N]&&ok(i-N)){ out[i-N]=1; st.push(i-N); } if(py<N-1&&!out[i+N]&&ok(i+N)){ out[i+N]=1; st.push(i+N); } }
  return out; }
function build(d,ops){ const L={t:new Uint8Array(N*N),w:new Uint8Array(N*N)}; for(const o of ops){ const s=select(d,o.x,o.y,o.tol,o.g), m=L[o.l]; for(let i=0;i<m.length;i++) if(s[i]) m[i]=o.e?0:1; } return L; }
function toURL(m){ const c=document.createElement('canvas'); c.width=c.height=N; const g=c.getContext('2d'), im=g.createImageData(N,N); for(let i=0;i<m.length;i++) if(m[i]){ im.data[i*4+3]=255; } g.putImageData(im,0,0); return c.toDataURL(); }
async function bake(k){ const ops=W.ops[k]; if(!ops||!ops.length){ delete W.masks[k]; return; } const {data}=await pixels(k); const L=build(data,ops); W.masks[k]={trim:toURL(L.t),white:toURL(L.w)}; }

/* ── load saved masks (public read) ── */
W.ready=(async()=>{ try{ const r=await fetch(`${SB_URL}/rest/v1/leagues?id=eq.${ROW}&select=state`,{headers:{apikey:SB_ANON,Authorization:'Bearer '+SB_ANON}}).then(r=>r.json());
    let st=r&&r[0]&&r[0].state; if(typeof st==='string') st=JSON.parse(st); Object.assign(W.ops,(st&&st.foilMasks)||{}); }catch(e){}
  try{ const loc=JSON.parse(localStorage.getItem('studio-mask-drafts')||'{}'); W.drafts=loc||{}; }catch(e){ W.drafts={}; }
  await Promise.all(Object.keys(W.ops).map(k=>bake(k).catch(()=>{}))); return W; })();

/* ── save (commissioner's own sign-in) ── */
let _sb; function sb(){ if(_sb) return Promise.resolve(_sb); return new Promise((res,rej)=>{ if(window.supabase) return res(_sb=supabase.createClient(SB_URL,SB_ANON));
  const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/dist/umd/supabase.js'; s.onload=()=>res(_sb=supabase.createClient(SB_URL,SB_ANON)); s.onerror=rej; document.head.appendChild(s); }); }
W.save=async(k,ops)=>{ const c=await sb(); const {data:{session}}=await c.auth.getSession(); if(!session) return {err:'not signed in'};
  const {data,error:e1}=await c.from('leagues').select('state').eq('id',ROW).maybeSingle(); if(e1) return {err:e1.message};
  let st=data&&data.state; if(typeof st==='string') st=JSON.parse(st); st=st||{}; st.foilMasks=st.foilMasks||{};
  if(ops.length) st.foilMasks[k]=ops; else delete st.foilMasks[k];
  const {error}=await c.from('leagues').upsert({id:ROW,state:JSON.stringify(st)}); if(error) return {err:error.message};
  W.ops[k]=ops; await bake(k); return {ok:1}; };

/* ── the editor ── */
W.editor=async(pane,{roster,cardFor,onPlayer})=>{
  await W.ready;
  const S=W.ed||(W.ed={k:'LAL/Luka Doncic',l:'t',e:0,g:0,tol:22,zoom:2,prev:'gold-trim'});
  const k=S.k, saved=W.ops[k]||[], draft=W.drafts[k];
  S.ops=S.ops&&S.okey===k?S.ops:(draft||saved).slice(); S.okey=k;
  const dirty=JSON.stringify(S.ops)!==JSON.stringify(saved);
  pane.innerHTML=`<p class="intro">Make a player's foil mask by hand. <b>Tap the jersey trim</b> and every touching pixel of that colour is selected (pixel art uses flat colours, so it stops right at the edge). Pink = trim, which gets the gold or holo foil. Blue = the white of the jersey, which gets the pearl. Zoom in for thin trim. Watch the card on the right update, then tap <b>SAVE</b>.</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><input type="search" id="wq" placeholder="SEARCH A PLAYER" autocomplete="off" style="flex:1;min-width:0"></div><div id="wqr" class="chips" style="margin-top:6px"></div>
   <div class="wand">
    <div class="wl">
     <div class="wtools">
      <div class="seg"><button data-s="l" data-v="t" class="${S.l==='t'?'on':''}"><i style="background:#ff2fb0"></i>TRIM</button><button data-s="l" data-v="w" class="${S.l==='w'?'on':''}"><i style="background:#2fd0ff"></i>WHITE</button></div>
      <div class="seg"><button data-s="e" data-v="0" class="${!S.e?'on':''}">＋ ADD</button><button data-s="e" data-v="1" class="${S.e?'on':''}">－ ERASE</button></div>
      <div class="seg"><button data-s="g" data-v="0" class="${!S.g?'on':''}">TOUCHING</button><button data-s="g" data-v="1" class="${S.g?'on':''}">SAME COLOUR ALL OVER</button></div>
      <label class="tol">MATCH ${S.tol}<input type="range" min="0" max="70" value="${S.tol}" id="wtol"></label>
      <div class="seg"><button data-z="1" class="${S.zoom===1?'on':''}">1×</button><button data-z="2" class="${S.zoom===2?'on':''}">2×</button><button data-z="4" class="${S.zoom===4?'on':''}">4×</button></div>
     </div>
     <div class="wbox" id="wbox"><canvas id="wcv" width="${N}" height="${N}" style="width:${S.zoom*100}%"></canvas></div>
     <div class="wtools"><button class="wb" id="wundo" ${S.ops.length?'':'disabled'}>↶ UNDO</button><button class="wb" id="wclr">CLEAR ${S.l==='t'?'TRIM':'WHITE'}</button><span class="wst">${S.ops.length} TAPS · ${dirty?'<b style="color:#ffd93d">NOT SAVED</b>':saved.length?'<b style="color:#5cff8a">SAVED</b>':'NO MASK YET'}</span></div>
    </div>
    <div class="wr"><div id="wprev" style="width:100%"></div>
     <div class="seg" style="margin-top:10px">${[['gold-trim','GOLD'],['holo-trim','HOLO'],['pearl','PEARL'],['full-gold','KIT']].map(([v,n])=>`<button data-pv="${v}" class="${S.prev===v?'on':''}">${n}</button>`).join('')}</div>
     <button class="savebtn" id="wsave" ${dirty?'':'disabled'}>SAVE ${k.split('/')[1].toUpperCase()}</button><div class="wmsg" id="wmsg"></div></div>
   </div>`;
  const $=s=>pane.querySelector(s), cv=$('#wcv'), g=cv.getContext('2d');
  // player search
  roster().then(R=>{ const q=$('#wq'), qr=$('#wqr'); if(!q) return; const show=()=>{ const v=q.value.trim().toLowerCase(); const done=Object.keys(W.ops);
    const L=(v?R.filter(r=>r[0].toLowerCase().includes(v)):R.filter(r=>done.includes(r[1]+'/'+r[0])).concat(R.slice(0,12))).filter((r,i,a)=>a.findIndex(x=>x[0]===r[0])===i).slice(0,30);
    qr.innerHTML=L.map(([n,t])=>`<button data-k="${t}/${n}" class="${t+'/'+n===k?'on':''}">${W.ops[t+'/'+n]?'✓ ':''}${n.toUpperCase()} <span style="color:var(--t3)">${t}</span></button>`).join('');
    qr.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{ S.k=b.dataset.k; S.ops=null; S.sx=null; W.editor(pane,{roster,cardFor,onPlayer}); }); }; q.oninput=show; show(); });
  let data; try{ ({data}=await pixels(k)); }catch(e){ pane.querySelector('.wbox').innerHTML='<p class="intro" style="padding:20px">No cut-out for this player yet.</p>'; return; }
  const img=(await pixels(k)).img;
  const redraw=async()=>{ const L=build(data,S.ops); g.clearRect(0,0,N,N); g.drawImage(img,0,0,N,N);
    const ov=g.getImageData(0,0,N,N), o=ov.data; for(let i=0;i<N*N;i++){ const q=i*4; if(L.t[i]){ o[q]=o[q]*.35+255*.65; o[q+1]=o[q+1]*.35+47*.65; o[q+2]=o[q+2]*.35+176*.65; } else if(L.w[i]){ o[q]=o[q]*.35+47*.65; o[q+1]=o[q+1]*.35+208*.65; o[q+2]=o[q+2]*.35+255*.65; } }
    g.putImageData(ov,0,0);
    W.masks['__ed']={trim:toURL(L.t),white:toURL(L.w)}; $('#wprev').innerHTML=cardFor(k,S.prev,'__ed'); };
  const saveDraft=()=>{ try{ if(JSON.stringify(S.ops)===JSON.stringify(saved)) delete W.drafts[k]; else W.drafts[k]=S.ops; localStorage.setItem('studio-mask-drafts',JSON.stringify(W.drafts)); }catch(e){} };
  const again=()=>{ saveDraft(); W.editor(pane,{roster,cardFor,onPlayer}); };
  await redraw();
  cv.onclick=e=>{ const r=cv.getBoundingClientRect(), x=Math.floor((e.clientX-r.left)/r.width*N), y=Math.floor((e.clientY-r.top)/r.height*N);
    S.ops.push({l:S.l,e:S.e,x,y,tol:S.tol,g:S.g}); again(); };
  // keep the zoomed view where it was; a fresh zoom starts on the jersey (bottom middle)
  const box=$('#wbox'); if(S.sx!=null){ box.scrollLeft=S.sx; box.scrollTop=S.sy; } else if(S.zoom>1){ box.scrollTop=box.scrollHeight; box.scrollLeft=(box.scrollWidth-box.clientWidth)/2; }
  box.onscroll=()=>{ S.sx=box.scrollLeft; S.sy=box.scrollTop; };
  pane.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ const s=b.dataset.s; S[s]=s==='l'?b.dataset.v:+b.dataset.v; again(); });
  pane.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{ S.zoom=+b.dataset.z; S.sx=null; again(); });
  pane.querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{ S.prev=b.dataset.pv; again(); });
  $('#wtol').oninput=e=>{ S.tol=+e.target.value; e.target.parentNode.firstChild.textContent='MATCH '+S.tol; };
  $('#wundo').onclick=()=>{ S.ops.pop(); again(); };
  $('#wclr').onclick=()=>{ S.ops=S.ops.filter(o=>o.l!==S.l); again(); };
  $('#wsave').onclick=async()=>{ const b=$('#wsave'), m=$('#wmsg'); b.disabled=true; b.textContent='SAVING…';
    let r; try{ r=await W.save(k,S.ops); }catch(e){ r={err:e.message||'failed'}; }
    if(r.ok){ delete W.drafts[k]; saveDraft(); W.editor(pane,{roster,cardFor,onPlayer}); return; }
    b.disabled=false; b.textContent='SAVE '+k.split('/')[1].toUpperCase();
    m.innerHTML=r.err==='not signed in'?'Sign in to NBA Arcade in this browser first (open NEXT, sign in, then come back). Your taps are kept on this device.'
      :`Couldn't save: ${String(r.err).replace(/</g,'&lt;')}. Your taps are kept on this device. <button class="wb" id="wcopy">COPY MASK CODE</button>`;
    const cp=m.querySelector('#wcopy'); if(cp) cp.onclick=()=>{ const txt='FOIL MASK '+k+' '+JSON.stringify(S.ops); try{ navigator.clipboard.writeText(txt).then(()=>cp.textContent='COPIED',()=>{}); }catch(e){} }; };
};
})();
