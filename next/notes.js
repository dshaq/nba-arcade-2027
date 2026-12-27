/* Dec 27 (Dave): NOTES · Dave and Dan leave notes and screenshots for Claude right on the site.
   Each note is its own row in the leagues table (<league>:note:<time>-<manager id>), so two people
   saving at once never overwrite each other. Staff only (managers 1 and 2), live league only. */
const NOTES_ON = () => typeof LIVE!=='undefined' && LIVE.on && LIVE.W && ['1','2'].includes(String(LIVE.mid));
const NOTE_KEY = () => { try{ return (LIVE.E('typeof LEAGUE_KEY!=="undefined"?LEAGUE_KEY:"nba-arcade-2027"'))||'nba-arcade-2027'; }catch(e){ return 'nba-arcade-2027'; } };
const NT = { shots:[], busy:false };
const ntEsc = s => String(s??'').replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ntMe = () => { const ls=LIVE.E('leagueState')||{}; const m=(ls.managers||[]).find(x=>String(x.id)===String(LIVE.mid)); return m?.display_name || ('Manager '+LIVE.mid); };

/* shrink a screenshot to at most 1100px on its long side, as a JPEG, so a note stays small */
function ntShrink(file){ return new Promise((ok,no)=>{ const r=new FileReader(); r.onerror=no; r.onload=()=>{ const im=new Image(); im.onerror=no; im.onload=()=>{
  const k=Math.min(1, 1100/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=Math.round(im.width*k); c.height=Math.round(im.height*k);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height); ok(c.toDataURL('image/jpeg',.72)); }; im.src=r.result; }; r.readAsDataURL(file); }); }

async function ntList(){
  const r = await LIVE.W.db.from('leagues').select('id,state').like('id', NOTE_KEY()+':note:%').order('id',{ascending:false}).limit(60);
  if(r.error) throw new Error(r.error.message);
  return (r.data||[]).map(x=>{ let s=x.state; try{ for(let i=0;i<2&&typeof s==='string';i++) s=JSON.parse(s); }catch(e){} return {id:x.id, ...(s||{})}; });
}
async function ntSave(id, note){
  const r = await LIVE.W.db.from('leagues').upsert({id, state:JSON.stringify(note)},{onConflict:'id'});
  if(r.error) throw new Error(r.error.message);
}

function notesPop(){
  if(!NOTES_ON()) return say('Notes are for Dave and Dan');
  NT.shots=[];
  const o=overlay(`<div class="sheet ntp"><h3>📝 NOTES FOR CLAUDE</h3>
    <p>Write what you'd like changed or fixed. Add screenshots if it helps. Dave asks Claude to check the notes, and Claude works through them.</p>
    <textarea id="ntx" rows="6" maxlength="4000" placeholder="e.g. On the Duel page, the timer overlaps the names on my phone"></textarea>
    <div class="ntsh" id="ntsh"></div>
    <div class="ntb"><label class="btn alt">📷 ADD SCREENSHOT<input type="file" id="ntf" accept="image/*" multiple hidden></label><button class="btn" id="ntgo">SAVE NOTE ▶</button></div>
    <p class="ntst" id="ntst"></p>
    <h4>NOTES SO FAR</h4><div id="ntl" class="ntl"><p>Loading…</p></div></div>`);
  const st=o.querySelector('#ntst'), sh=o.querySelector('#ntsh');
  const drawShots=()=>{ sh.innerHTML=NT.shots.map((u,i)=>`<span><img src="${u}" alt=""><button data-i="${i}" aria-label="Remove">✕</button></span>`).join('');
    sh.querySelectorAll('button').forEach(b=>b.onclick=()=>{ NT.shots.splice(+b.dataset.i,1); drawShots(); }); };
  o.querySelector('#ntf').onchange=async e=>{ for(const f of [...e.target.files].slice(0,4-NT.shots.length)){ try{ NT.shots.push(await ntShrink(f)); }catch(err){ say('Could not read that picture'); } } e.target.value=''; drawShots(); };
  o.querySelector('#ntgo').onclick=async()=>{ if(NT.busy) return; const text=o.querySelector('#ntx').value.trim();
    if(!text && !NT.shots.length) return say('Write a note first');
    NT.busy=true; st.textContent='Saving…';
    const id=`${NOTE_KEY()}:note:${Date.now()}-${LIVE.mid}`;
    const note={by:ntMe(), mid:String(LIVE.mid), at:new Date().toISOString(), text, shots:NT.shots.slice(), page:(typeof cur!=='undefined'?cur:''),
      device:(/Mobi|iPhone|Android/i.test(navigator.userAgent)?'phone':'computer')+' · '+innerWidth+'×'+innerHeight, status:'new'};
    try{ await ntSave(id, note); o.querySelector('#ntx').value=''; NT.shots=[]; drawShots(); st.textContent='Saved ✓ Claude will see it next time Dave asks.'; ntDraw(o); }
    catch(err){ st.textContent='Could not save: '+err.message; }
    NT.busy=false; };
  ntDraw(o);
}

async function ntDraw(o){
  const L=o.querySelector('#ntl'); let list;
  try{ list=await ntList(); }catch(e){ L.innerHTML=`<p class="bad">Could not load notes: ${ntEsc(e.message)}</p>`; return; }
  if(!list.length){ L.innerHTML='<p>No notes yet.</p>'; return; }
  const when=t=>new Date(t).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  L.innerHTML=list.map(n=>`<div class="ntn ${n.status==='done'?'dn':''}"><div class="nth"><b>${ntEsc(n.by)}</b><span>${when(n.at)}</span><i>${n.status==='done'?'DONE':'NEW'}</i></div>
    ${n.text?`<div class="ntt">${ntEsc(n.text).replace(/\n/g,'<br>')}</div>`:''}
    ${(n.shots||[]).length?`<div class="ntsh">${n.shots.map(u=>`<span><img src="${ntEsc(u)}" alt="" data-big></span>`).join('')}</div>`:''}
    ${String(n.mid)===String(LIVE.mid)?`<button class="ntdn" data-id="${ntEsc(n.id)}">${n.status==='done'?'MARK AS NEW':'MARK AS DONE'}</button>`:''}</div>`).join('');
  L.querySelectorAll('.ntdn').forEach(b=>b.onclick=async()=>{ const n=list.find(x=>x.id===b.dataset.id); if(!n) return; b.disabled=true;
    const {id,...rest}=n; try{ await ntSave(id,{...rest,status:n.status==='done'?'new':'done'}); }catch(e){ say('Could not change it'); } ntDraw(o); });
  L.querySelectorAll('img[data-big]').forEach(im=>im.onclick=()=>{ const v=overlay(`<div class="ntbig"><img src="${im.src}" alt=""></div>`,true); v.onclick=()=>v.remove(); });
}

document.head.insertAdjacentHTML('beforeend',`<style>
.ntp p{font-size:6.5px;line-height:2;color:var(--t2)}.ntp>p:first-of-type{padding-right:36px}.ntp h4{font-size:7px;font-weight:normal;color:var(--gold);margin:16px 0 6px}
.ntp textarea{width:100%;box-sizing:border-box;font:13px/1.45 system-ui,-apple-system,sans-serif;color:#fff;background:#0b1226;border:2px solid #2a3866;border-radius:8px;padding:10px;resize:vertical}
.ntb{display:grid;grid-template-columns:1fr 1.2fr;gap:8px;margin-top:10px}.ntb label.btn{display:flex;align-items:center;justify-content:center;cursor:pointer}
.ntst{min-height:12px;color:var(--gold)!important;margin-top:8px}.ntp .bad{color:#ff5f7a}
.ntsh{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.ntsh span{position:relative}.ntsh img{width:64px;height:64px;object-fit:cover;border-radius:6px;border:2px solid #2a3866;display:block;cursor:pointer}
.ntsh button{position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:50%;border:0;background:#ff3d5a;color:#fff;font-size:10px;cursor:pointer;padding:0}
.ntl{display:flex;flex-direction:column;gap:8px}.ntn{background:#0b1226;border:2px solid #1f2a4a;border-radius:8px;padding:9px}.ntn.dn{opacity:.55}
.nth{display:flex;gap:8px;align-items:center;font-size:6px;color:var(--t2)}.nth b{font-weight:normal;color:#fff}.nth i{margin-left:auto;font-style:normal;color:var(--gold)}.ntn.dn .nth i{color:#39ff6a}
.ntt{font:12.5px/1.45 system-ui,-apple-system,sans-serif;color:#e6ebf8;margin-top:6px;word-break:break-word}
.ntdn{margin-top:8px;font:inherit;font-size:5.5px;padding:6px 8px;border-radius:6px;border:2px solid #2a3866;background:none;color:var(--t2);cursor:pointer}
.ntbig{display:flex;align-items:center;justify-content:center;padding:12px}.ntbig img{max-width:100%;max-height:85vh;border-radius:8px}
</style>`);
