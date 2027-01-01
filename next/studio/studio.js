/* Card Studio · tabs, KEEP / CUT picks and the copy-out list */
(function(){
const {card:card0,FIN,BOR,PFOIL,EMB,SLV,PLAYERS,TN,pcut,hasFoil,BGS,OVL}=SC;
/* one background for every card in the studio, so finishes and overlays can be judged on each (a card that names its own background keeps it) */
let VBG=''; try{ VBG=localStorage.getItem('studio-viewbg')||''; }catch(e){} if(VBG&&!BGS.some(b=>b[0]===VBG)) VBG='';
const card=o=>{ let h=card0(o.bg===undefined?{...o,bg:VBG}:o);
  /* the 8-bit plate's pixel font is much wider than Teko, so long surnames get a smaller size */
  if(/np-pixel/.test(o.cls||'')) h=h.replace(/class="ln" style="font-size:([\d.]+)cqw"/,(m,x)=>`class="ln" style="font-size:${Math.min(8.5,x*.7).toFixed(2)}cqw"`);
  return h; };
const {finalCourt,teamPal,FINAL_PAL,NBA_RED,TC,TC2}=BACKS2;
const $=s=>document.querySelector(s), pane=$('#pane');
const EDI=PLAYERS.length; PLAYERS.push(PLAYERS[0].slice());
const FOILP=PLAYERS.map((_,i)=>i).filter(hasFoil).sort((a,b)=>(PLAYERS[b][1]==='Doncic')-(PLAYERS[a][1]==='Doncic'));
const pidx=(f,l)=>PLAYERS.findIndex(p=>p[0]===f&&p[1]===l);

/* ── picks: {id: 'keep'|'cut'}, saved on this device ── */
let PK={}; try{ PK=JSON.parse(localStorage.getItem('studio-picks')||'{}')||{}; }catch(e){}
const savePK=()=>{ try{ localStorage.setItem('studio-picks',JSON.stringify(PK)); }catch(e){} bar(); cloudSave(); };
const kc=id=>{ const P=vPK(); return `<div class="kc" data-id="${id}"><button data-v="keep" class="${P[id]==='keep'?'on':''}">KEEP</button><button data-v="cut" class="${P[id]==='cut'?'on':''}">CUT</button></div>${others(id)}`; };
const tcls=id=>vPK()[id]||'';

/* ── shared picks (Dec 3): each signed-in person's picks + set changes are saved to the league database under their own name,
      so Dave and Dan can see each other's. Signed out, picks stay on this device only. ── */
const SB_URL='https://ipsngddnavymcmfbbcxu.supabase.co', SB_ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlwc25nZGRuYXZ5bWNtZmJiY3h1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyMDk3NDMsImV4cCI6MjA5MTc4NTc0M30.0MmQn49Y0FCn3r8GFI5XspZR12YwGWTcTbv765VoJEQ';
const CROW='card-studio-picks';
let ME=null, MYNAME='', PEOPLE={}, WHO=null, CLOUD='off';
let _sb; function sb(){ if(_sb) return Promise.resolve(_sb); return new Promise((res,rej)=>{ if(window.supabase) return res(_sb=supabase.createClient(SB_URL,SB_ANON));
  const sc=document.createElement('script'); sc.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/dist/umd/supabase.js'; sc.onload=()=>res(_sb=supabase.createClient(SB_URL,SB_ANON)); sc.onerror=rej; document.head.appendChild(sc); }); }
const mine=()=>!WHO||WHO===ME;
const vPK=()=>mine()?PK:((PEOPLE[WHO]||{}).picks||{});
const vSET=()=>mine()?SETX:((PEOPLE[WHO]||{}).set||{});
const nameOf=u=>u===ME?(MYNAME||'ME'):((PEOPLE[u]||{}).name||'?');
function others(id){ const o=Object.entries(PEOPLE).filter(([u,r])=>u!==(WHO||ME)&&r.picks&&r.picks[id]); if(!o.length&&!(WHO&&WHO!==ME&&PK[id])) return '';
  const list=o.map(([u,r])=>[nameOf(u),r.picks[id]]); if(WHO&&WHO!==ME&&PK[id]&&!o.some(([u])=>u===ME)) list.push([nameOf(ME),PK[id]]);
  return `<div class="om">${list.map(([n,v])=>`<span class="${v}">${n.toUpperCase()}: ${v.toUpperCase()}</span>`).join('')}</div>`; }
async function readRow(c){ const {data,error}=await c.from('leagues').select('state').eq('id',CROW).maybeSingle(); if(error) throw error; let st=data&&data.state; if(typeof st==='string') st=JSON.parse(st); return st||{}; }
async function cloudLoad(){ try{ const c=await sb(); const {data:{session}}=await c.auth.getSession(); if(!session){ CLOUD='signed-out'; people(); return; }
    ME=session.user.id; const {data:m}=await c.from('managers').select('display_name').eq('user_id',ME).maybeSingle(); MYNAME=(m&&m.display_name)||'Me';
    const st=await readRow(c); PEOPLE=st.people||{}; const r=PEOPLE[ME]; if(window.TCOL) TCOL.merge(st.teamColors);
    if(r){ PK={...PK,...(r.picks||{})}; SETX={...SETX,...(r.set||{})}; try{ localStorage.setItem('studio-picks',JSON.stringify(PK)); localStorage.setItem('studio-set',JSON.stringify(SETX)); }catch(e){} }
    CLOUD='ok'; if(!r||JSON.stringify(r.picks||{})!==JSON.stringify(PK)||JSON.stringify(r.set||{})!==JSON.stringify(SETX)) cloudSave(true); else people();
    const y=scrollY; draw(); bar(); scrollTo(0,y); }
  catch(e){ console.warn('[studio] cloud load',e); CLOUD='error'; people(); } }
let _st; function cloudSave(now){ if(!ME) return; clearTimeout(_st); CLOUD='saving'; people(); _st=setTimeout(async()=>{ try{ const c=await sb(); const st=await readRow(c); st.people=st.people||{};
      st.people[ME]={name:MYNAME,picks:PK,set:SETX,at:new Date().toISOString()}; const {error}=await c.from('leagues').upsert({id:CROW,state:JSON.stringify(st)}); if(error) throw error;
      PEOPLE=st.people; CLOUD='ok'; }catch(e){ console.warn('[studio] cloud save',e); CLOUD='error'; } people(); }, now?0:700); }
async function refreshOthers(){ if(!ME) return; try{ const c=await sb(); const st=await readRow(c); if(window.TCOL) TCOL.merge(st.teamColors); const mineR=PEOPLE[ME]; PEOPLE=st.people||{}; if(mineR) PEOPLE[ME]=mineR; const y=scrollY; draw(); bar(); scrollTo(0,y); }catch(e){} }
function people(){ const el=$('#people'); if(!el) return;
  if(CLOUD==='signed-out'||CLOUD==='off'){ el.innerHTML=`<span class="st">Picks are saved on this device only. <a href="/" target="_blank" rel="noopener">Sign in to NBA Arcade</a> in this browser, then reload, to save them to the league and see everyone's.</span>`; return; }
  if(CLOUD==='error'&&!ME){ el.innerHTML=`<span class="st">Couldn't reach the league. Picks are saved on this device for now.</span>`; return; }
  const st={ok:'SAVED',saving:'SAVING…',error:'NOT SAVED · RETRYING ON NEXT CHANGE'}[CLOUD]||'';
  const ids=[ME,...Object.keys(PEOPLE).filter(u=>u!==ME)];
  el.innerHTML=`<span class="lb">PICKS</span>${ids.map(u=>`<button class="${(WHO||ME)===u?'on':''}" data-who="${u}">${nameOf(u).toUpperCase()}${u===ME?' (YOU)':''}</button>`).join('')}<button data-rf="1" title="Check for new picks">↻</button><span class="st ${CLOUD}">${(WHO&&WHO!==ME)?`VIEWING ${nameOf(WHO).toUpperCase()}'S PICKS (READ ONLY)`:st}</span>`;
  el.querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{ WHO=b.dataset.who===ME?null:b.dataset.who; const y=scrollY; draw(); bar(); people(); scrollTo(0,y); });
  el.querySelector('[data-rf]').onclick=()=>{ toast('Checking for new picks'); refreshOthers(); }; }
addEventListener('focus',()=>{ if(ME) refreshOthers(); });
function wireKC(root=pane){ root.querySelectorAll('.kc').forEach(k=>k.querySelectorAll('button').forEach(b=>b.onclick=e=>{ e.stopPropagation(); if(!mine()){ toast(`These are ${nameOf(WHO)}'s picks. Tap your name to change yours.`); return; } const id=k.dataset.id, v=b.dataset.v;
  PK[id]=PK[id]===v?undefined:v; if(!PK[id]) delete PK[id]; savePK();
  k.querySelectorAll('button').forEach(x=>x.classList.toggle('on',PK[id]===x.dataset.v)); const t=k.closest('.tile'); if(t){ t.classList.remove('keep','cut'); if(PK[id]) t.classList.add(PK[id]); } })); }

/* everything that can be picked, by section, for the MY PICKS list */
const BACKITEMS=[['standard','STANDARD (red plaques)'],['redkeys','STANDARD · RED KEYS'],['series','TEAM SERIES']];
const MVPITEMS=[['mvp','HOLO MVP']];
const LVL=[['w','PIXEL WASH']];
/* Dec 10: the opening is now automatic (tap OPEN, no ring, no swipe). Five video-game openers to pick from; each TRY
   runs the real NEXT pack opening in sample mode (nothing saved). */
const OPEN=[['boss','BOSS BLAST','Mega Man: the pack flashes and shakes, then bursts into rings of pixel orbs and the cards are left behind. (Live now.)'],
 ['block','? BLOCK','Mario: the pack gets bumped from below twice, flashes like a ? block, and the cards pop out the top.'],
 ['warp','WARP','Zelda / Metroid: the pack dissolves upward in scanlines of light and the cards beam down in its place.'],
 ['chest','TREASURE','Zelda chest: the pack lifts, light rays pour out from behind it, and it opens.'],
 ['charge','CHARGE SHOT','Mega Man buster: the pack charges through three colours, then fires and splits open.']];
const PDES=[['winter','WINTER ICE (STANDARD)'],['wgold','WINTER · GOLD'],['wsilver','WINTER · SILVER'],['wplat','WINTER · PLATINUM'],['wwhite','WHITE · BLUE INK'],['wwgold','WHITE · GOLD'],['wnavy','MIDNIGHT · GOLD'],['green','GREEN DITHER'],['amber','AMBER DITHER'],['blue','BLUE DITHER'],['purple','PURPLE DITHER'],['classic','CLASSIC FOIL']];
const COMBOS=()=>BGS.flatMap(([b,bn])=>FIN.map(([f,fn])=>[b+'|'+f,bn+' + '+fn]));
/* ── THE SET (Dec 3): ten fixed cards per player instead of mix & match. Five look the same for everyone, four take the team's colours, one is the 1-of-1 chase ── */
const SET0=[
 ['base','BASE','UNIFORM','Dots backdrop and the silver frame. Every player starts here.',{}],
 ['gold','ALL GOLD','UNIFORM','Gold frame, etched-gold backdrop, a gold name plate and gold lettering.',{border:'gold',fx:'gold',cls:'v-gold',np:'gold'}],
 ['void','BLACK VOID','UNIFORM','Black chrome frame and a swirling 16-bit black vortex behind him, pulling inward like a black hole. Just the player and a silver name plate, on the edge of nothing.',{border:'chrome',cls:'v-void',bg:'vortex',np:'void'}],
 ['starlight','STARLIGHT','UNIFORM','The Starlight stars on a deep night-sky backdrop (the same for every team), in a gold frame.',{border:'gold',ovl:'starlight',cls:'v-night'}],
 ['ice','ICE','UNIFORM','Frosted, pale and cold: an icy backdrop for every team, with the ice finish over it, in the silver frame.',{fx:'ice',cls:'v-ice'}],
 ['tgalaxy','TEAM GALAXY','TEAM','Deep space tinted with the team\'s main colour, a nebula in both team colours, and a drifting starfield.',{fx:'tgalaxy'}],
 ['tsunset','TEAM SUNSET','TEAM','Arcade Sunset in the team\'s two colours.',{fx:'tsunset'}],
 ['tchecker','TEAM CHECKER','TEAM','The big checker backdrop inside a small black-and-team-colour checker frame.',{bg:'checker',border:'checker'}],
 ['tholo','TEAM HOLO','TEAM','Cosmos bubbles and stars, with the rainbow swapped for the team\'s own colours.',{fx:'cosmos',cls:'v-tspec'}],
 ['free','FREE SLOT','OPEN','An open slot to play with: it starts as Sparkle foil in a gold frame. Open CHANGE and build whatever you like.',{fx:'sparkle',border:'gold'}],
];
let SETX={}; try{ SETX=JSON.parse(localStorage.getItem('studio-set')||'{}')||{}; }catch(e){}
const saveSet=()=>{ try{ localStorage.setItem('studio-set',JSON.stringify(SETX)); }catch(e){} cloudSave(); };
const setOpts=k=>{ const d=SET0.find(x=>x[0]===k)[4]; return {...d,...(vSET()[k]||{})}; };
const setCard=(k,o)=>{ const c=setOpts(k); let h=card({...c,...o,bg:c.bg||'',cls:(c.cls||'')+(c.team==='1'?' v-team':'')+(c.bteam==='1'?' vb-team':'')+(c.np?' np-'+c.np:'')}); if(c.one) h=h.replace(/<b>#[^<]*<\/b>/,'<b>1/1</b>').replace(' · BASE</span>',' · 1 OF 1</span>'); return h; };
const TEAMV=[['holo','RAINBOW HOLO',{fx:'holo'},{fx:'holo',cls:'v-team'}],['prizm','PRIZM',{fx:'prizm'},{fx:'prizm',cls:'v-team'}],['ice','CRACKED ICE',{fx:'ice'},{fx:'ice',cls:'v-team'}],
  ['neon','NEON',{fx:'neon'},{fx:'neon',cls:'v-team'}],['disco','DISCO',{fx:'disco'},{fx:'disco',cls:'v-team'}],['cosmos','COSMOS',{fx:'cosmos'},{fx:'cosmos',cls:'v-team'}],
  ['sparkle','SPARKLE',{fx:'sparkle'},{fx:'sparkle',cls:'v-team'}],['starlight','STARLIGHT',{ovl:'starlight',cls:'v-night'},{ovl:'starlight',cls:'v-night v-team'}],
  ['galaxy','GALAXY',{fx:'galaxy'},{fx:'tgalaxy'}],['sunset','ARCADE SUNSET',{fx:'sunset'},{fx:'tsunset'}],
  ...[['neon','NEON'],['pixel','8-BIT'],['holo','HOLO'],['chrome','BLACK CHROME'],['carbon','CARBON FIBER'],['wood','HARDWOOD'],['marble','MARBLE'],['frost','FROSTED'],['matte','MATTE'],['bmarble','BLACK MARBLE']].map(([b,n])=>['f-'+b,n+' FRAME',{border:b},{border:b,cls:'vb-team'}])];
const NPS=[['','CHROME','The standard: silver-chrome lettering on a dark box, with the team abbreviation behind.'],['gold','GOLD','Gold lettering on a dark gold box with gold trim.'],['void','BLACK','Silver lettering on pure black, nothing else.'],
  ['neon','NEON','A dark glass box; his name is a glowing neon tube in the team\'s main colour, with the second colour on the small lines.'],['neonc','NEON SOLID','The letters themselves are the bright team colour (bright green TATUM), glowing on black.'],
  ['neon2','NEON · 2ND COLOUR','The neon tube in the team\'s second colour instead (gold for Boston, orange for OKC).'],['team','TEAM PLATE','The box filled with the team colour, white letters, trimmed in the second colour.'],
  ['pixel','8-BIT','His name in the pixel font, bright team colour with a hard shadow, like a game title screen.'],['ice','ICE','A frosted pale box with deep-blue letters.']];
/* OVERLAYS (round 3): one row per card type, a SLOW overlay then three TILT ones. Shared by the tab and COPY PICKS. */
/* Dec 18 round 4: Dave's 14 keeps stay; the cuts are swapped for two NEW tilt ideas each on Starter, Neon, Ink and Mosaic */
/* Dec 18 (Dave, card by card): each row is the reward order, 1 → 3 */
const OVX_ROWS=[['STARTER','base',['drift','holodots2','holodepth','depth']],['NEON','nsb',['embers','laserdepth','opwave']],['ICE','icec',['snowfall','diamond','icerays']],
  ['INK','ink',['inkdust','inkglint','inkfoil']],['MOSAIC','mosaic',['motes','prismg','rainbowpanes']],['GOLD','gold',['goldrift','glints','glitter']]];
const OVX_NEW=new Set(['icerays','flurry','liquid','laserdepth','skypanels','opwave','holodepth','rvholo','depth','checkpixels','checkpop','flakes2','inkdust','rainbowpanes']);
const OVX_ITEMS=OVX_ROWS.flatMap(([n,,ks])=>ks.map(k=>[n.toLowerCase()+':'+k, n+' · '+(((OVL.find(o=>o[0]===k)||[])[1])||k.toUpperCase())]));
const SECTIONS=[['shx','SHINY IDEAS',[...SIX.CLUB_IDEAS.map(([k,n])=>['club:'+k,'NIGHTCLUB · '+n]),...SIX.MOSAIC_IDEAS.map(([k,n])=>['mosaic:'+k,'MOSAIC SHINY · '+n])]],['ovx','OVERLAYS (TILT + SLOW)',OVX_ITEMS],['six','THE SIX',SIX.DES.flatMap(([k,n,,,sn])=>[[k,n],[k+'+',n+' '+sn]])],['set','THE SET',SET0],['np','NAME PLATES',NPS.map(([k,n])=>[k||'chrome',n])],['team','TEAM VERSIONS',TEAMV.map(([k,n])=>[k,'TEAM '+n])],['bg','BACKGROUNDS',BGS],['ovl','OVERLAYS',OVL],['fin','FINISHES',FIN],['bor','BORDERS',BOR],['emb','SEASON STICKER',EMB],['slv','SLEEVES',SLV],['back','CARD BACKS',BACKITEMS],['mvp','SPECIAL CARDS',MVPITEMS],['lvl','LEVEL-UP ANIMATION',LVL],['open','PACK OPENING',OPEN],['pack','PACK DESIGN',PDES],['combo','COMBOS',COMBOS()]];

/* ── tabs ── */
/* Dec 10 (Dave): THE SET, NAME PLATES, BASE CARD, BACKGROUNDS, FINISHES, TEAM VERSIONS and COMBOS tabs removed (we're going with THE SIX).
   Their views stay in VIEW below in case we need them; Sparkle, Starlight and Diamond Glints live on as REWARD OVERLAYS in OVERLAYS. */
const TABS=window.RS?RS.TABS:{six:'THE SIX',ovx:'OVERLAYS BY CARD',blr:'BALLERS',shx:'SHINY IDEAS',tcol:'TEAM COLORS',scol:'SMALL CARDS',ulv:'USER LEVEL-UP',all:'ALL PLAYERS',ovl:'OVERLAYS',bor:'BORDERS',emb:'STICKERS',slv:'SLEEVES',back:'BACKS',mvp:'HOLO MVP',lvl:'LEVEL UP',pack:'PACKS',cut:'CUT-OUTS',picks:'MY PICKS'};
let TAB=(location.hash.slice(1) in TABS)?location.hash.slice(1):Object.keys(TABS)[0];
const count=k=>{ const s=SECTIONS.filter(x=>x[0]===k||(k==='pack'&&x[0]==='open')); const ids=s.flatMap(([sk,,L])=>L.map(i=>sk+':'+i[0])); const n=ids.filter(i=>vPK()[i]).length; return ids.length?`<small>${n}/${ids.length}</small>`:''; };
function tabs(){ $('#tabs').innerHTML=Object.entries(TABS).map(([k,l])=>`<button class="${k===TAB?'on':''}" data-t="${k}">${l}${count(k)}</button>`).join('');
  $('#tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>go(b.dataset.t));
  const on=$('#tabs .on'); if(on) $('#tabs').scrollLeft=on.offsetLeft-$('#tabs').clientWidth/2+on.offsetWidth/2; }
function go(t){ TAB=t; try{ history.replaceState(null,'','#'+t); }catch(e){} draw(); window.scrollTo({top:0}); }
let MIX={border:'silver',fx:'holo',pfoil:'',emb:'',sleeve:'',bg:'',ovl:'',p:0};

const VBG_TABS=['base','fin','bor','ovl','foil','slv'];
function vbgBar(){ if(!VBG_TABS.includes(TAB)) return; const d=document.createElement('div'); d.className='vbg';
  d.innerHTML=`<span>BACKGROUND</span><div class="chips">${BGS.map(([k,n])=>`<button data-vbg="${k==='dots'?'':k}" class="${(k==='dots'?'':k)===VBG?'on':''}">${n}</button>`).join('')}</div>`;
  pane.prepend(d); d.querySelectorAll('[data-vbg]').forEach(b=>b.onclick=()=>{ VBG=b.dataset.vbg; try{ localStorage.setItem('studio-viewbg',VBG); }catch(e){} const y=scrollY; draw(); scrollTo(0,y); }); }
function draw(){ if(window.RS && !VIEW._rs){ Object.assign(VIEW, RS.VIEWS); VIEW._rs=1; } tabs(); (VIEW[TAB]||VIEW.base)(); vbgBar(); wireKC(); watch(); if($("#bar")) bar(); }
const tile=(id,inner,title,desc,i,extra='')=>`<div class="tile ${tcls(id)}" ${extra}><div class="cardbox">${inner}</div><h3>${i!=null?`<i>${String(i+1).padStart(2,'0')}</i>`:''}${title}</h3>${desc?`<p>${desc}</p>`:''}${kc(id)}</div>`;

const REWARD_OVL=[
 ['sparkle','SPARKLE','Two fields of glitter that only catch the light where you tilt, answering opposite angles, so it flickers like real glitter foil.',{fx:'sparkle',border:'gold'}],
 ['starlight','STARLIGHT','Dozens of little 4- and 8-point stars, blue to green to gold to red down the card, floating behind the player.',{ovl:'starlight'}],
 ['glints','DIAMOND GLINTS','Four-point star glints pop on and off around the card.',{fx:'glints'}],
];
/* ── TEAM COLORS + SMALL CARDS (Dec 10). Shared for everyone (not per person): the latest change to a team wins. */
let _tcs; function tcSave(t){ const c0=TCOL.all()[t]; if(c0) c0.by=MYNAME||''; try{ localStorage.setItem(TCOL.KEY,JSON.stringify(TCOL.all())); }catch(e){}
  if(!ME){ toast('Saved on this device · sign in to share with the league'); return; }
  clearTimeout(_tcs); _tcs=setTimeout(async()=>{ try{ const c=await sb(); const st=await readRow(c); st.teamColors=st.teamColors||{};
    for(const [k,v] of Object.entries(TCOL.all())) if(!st.teamColors[k]||!st.teamColors[k].at||(v.at&&v.at>=st.teamColors[k].at)) st.teamColors[k]=v;
    const {error}=await c.from('leagues').upsert({id:CROW,state:JSON.stringify(st)}); if(error) throw error; toast('Team colours saved for everyone'); }
    catch(e){ console.warn('[studio] team colours',e); toast("Couldn't save to the league · kept on this device"); } },600); }
const ulvCur=()=>'ring';
/* Dec 16 · LEVEL stamp options for the card level-up (TRY IT runs three level-ups in a row in NEXT, nothing saved) */
const PXS=[['center','NOW · BIG CENTRE STAMP','Today\'s stamp: slams down big in the middle and stays. Covers most of the card.'],
 ['corner','1 · CORNER STAMP','The same stamp, small, slammed onto the bottom-right corner. His face and the new card stay clear.'],
 ['lift','2 · SLAM, THEN LIFT OFF','Slams down in the middle, then after a second peels up and flies off the top, leaving the card clear.'],
 ['fade','3 · SLAM, THEN FADE','Slams down in the middle, then after a second fades away.'],
 ['small','4 · SMALLER CENTRE STAMP','Stays in the middle, at half the size.'],
 ['tag','5 · CORNER TAG','A small LEVEL tag that slides onto the top-left corner of the card, like a price tag.'],
 ['under','6 · UNDER THE CARD','The stamp lands just under the card instead of on it, so the whole card shows.']];
/* Dec 17 · several cards level up at once: one summary pop-up instead of a level-up per card. TRY IT opens NEXT with ?pxmulti */
const LVM=[['list','1 · SCOREBOARD','One row per card: a small card, his name, +EXP, LV old → new, and an EVOLVED badge in the new rarity\'s colour.'],
 ['fan','2 · CARD FAN','The cards fan out in a row with a LV chip on each. Cards that evolved flip over to their new rarity.'],
 ['grid','3 · TROPHY GRID','Two-column tiles; each EXP bar fills up to the new level. Evolutions get a banner on top.'],
 ['arcade','4 · HIGH SCORES','An arcade high-score table: rows type in one at a time, evolutions blink, TOTAL at the bottom.']];
function lvlMulti(){ setTimeout(()=>{ const h=`<h2 class="sec">SEVERAL CARDS LEVEL UP AT ONCE</h2><p class="intro" style="margin-top:0">When more than one card levels up at the same time (a Level-Up bonus gives the whole team EXP), show one summary instead of a level-up per card. One card on its own keeps today's animation. Each TRY IT shows five cards (three evolve). KEEP the one you want.</p>
  <div class="grid">${LVM.map(([k,n,d])=>`<div class="tile ${tcls('lvm:'+k)}"><h3>${n}</h3><p>${d}</p><button class="trybtn" data-lvm="${k}">▶ TRY IT</button>${kc('lvm:'+k)}</div>`).join('')}</div>`;
  pane.insertAdjacentHTML('afterbegin',h);
  pane.querySelectorAll('[data-lvm]').forEach(b=>b.onclick=()=>{ const o=document.createElement('div'); o.className='trymod'; o.innerHTML=`<div><button class="trx">✕ CLOSE</button><iframe src="../?sample&pxmulti=${b.dataset.lvm}" title="Level-Ups"></iframe></div>`; o.onclick=e=>{ if(e.target===o||e.target.classList.contains('trx')) o.remove(); }; document.body.appendChild(o); });
  if(typeof wireKC==='function') wireKC(pane); },0); }
function lvlStamps(){ setTimeout(()=>{ const h=`<h2 class="sec">LEVEL STAMP OPTIONS</h2><p class="intro" style="margin-top:0">So the card stays visible. Each TRY IT plays three level-ups in a row (also shows the backdrop now staying up between them). KEEP or CUT.</p>
  <div class="grid">${PXS.map(([k,n,d])=>`<div class="tile ${tcls('pxs:'+k)}"><h3>${n}</h3><p>${d}</p><button class="trybtn" data-pxs="${k}">▶ TRY IT</button>${kc('pxs:'+k)}</div>`).join('')}</div>`;
  pane.insertAdjacentHTML('afterbegin',h);
  pane.querySelectorAll('[data-pxs]').forEach(b=>b.onclick=()=>{ const o=document.createElement('div'); o.className='trymod'; o.innerHTML=`<div><button class="trx">✕ CLOSE</button><iframe src="../?sample&pxdemo=${b.dataset.pxs}" title="Level-Up"></iframe></div>`; o.onclick=e=>{ if(e.target===o||e.target.classList.contains('trx')) o.remove(); }; document.body.appendChild(o); });
  if(typeof wireKC==='function') wireKC(pane); },0); }   // Dec 15: EXP RING is the pick
const TNAME={ATL:'Hawks',BOS:'Celtics',BKN:'Nets',CHA:'Hornets',CHI:'Bulls',CLE:'Cavaliers',DAL:'Mavericks',DEN:'Nuggets',DET:'Pistons',GSW:'Warriors',HOU:'Rockets',IND:'Pacers',LAC:'Clippers',LAL:'Lakers',MEM:'Grizzlies',MIA:'Heat',MIL:'Bucks',MIN:'Timberwolves',NOP:'Pelicans',NYK:'Knicks',OKC:'Thunder',ORL:'Magic',PHI:'76ers',PHX:'Suns',POR:'Trail Blazers',SAC:'Kings',SAS:'Spurs',TOR:'Raptors',UTA:'Jazz',WAS:'Wizards'};
const tcCut=(t,n)=>`/cutouts/${t}/${encodeURIComponent(n).replace(/'/g,'%27')}.webp?v=4`;
/* a stand-in for NEXT's small card: cream sticker card, cut-out, team-colour name bar under him */
function miniSm(t,n,col){ const last=String(n||t).split(' ').slice(1).join(' ')||n||t; const ln=last.length>10?last.slice(0,9)+'…':last;
  return `<div class="msm"><div class="msm-art" style="--tc:${TCOL.get(t).p}"><img src="${tcCut(t,n)}" alt="" onerror="this.remove()"></div><div class="msm-bar" style="--nc:${col}"><span style="font-size:${Math.min(8.4,66/Math.max(4,ln.length)).toFixed(2)}cqw">${ln.toUpperCase()}</span></div><div class="msm-bot"><b>TIP</b><span>7:30</span><i>${(TCOL.get(t).p)}</i></div></div>`; }
/* USER LEVEL-UP (Dec 14): how the Level-Up splash animates. TRY IT runs the real splash in NEXT (nothing saved) */
const ULV=[['burst','ARCADE BURST','A spinning gold sunburst behind your Baller, the LEVEL UP! ribbon slams in, and the level number counts up to the new one.'],
 ['power','POWER-UP','Mega Man style: three white flashes, your Baller beams down in a blue light, and the level digits flip over.'],
 ['ring','EXP RING','Your EXP ring fills to the top and bursts gold, then the new level number swells inside it.'],
 ['marquee','MARQUEE','A blinking light-bulb frame, and slot-machine digits roll down to the new level.']];
const VIEW={
 ulv(){ pane.innerHTML=`<p class="intro">When you level up, a splash shows <b>your Baller</b>, your <b>new level</b> and your <b>reward</b> (a card pack for now). In NEXT, finishing a Daily Mission gives EXP, and (for testing) claiming the Daily Missions Reward always levels you up. Try each look below, then KEEP or CUT. NEXT uses <b>EXP RING</b>.</p>
   <div class="grid">${ULV.map(([k,n,d],i)=>`<div class="tile ${tcls('ulv:'+k)}"><h3><i>${String(i+1).padStart(2,'0')}</i>${n}</h3><p>${d}</p><button class="trybtn" data-ulv="${k}">▶ TRY IT</button>${ulvCur()===k?' <b class="inuse">✓ IN NEXT</b>':''}${kc('ulv:'+k)}</div>`).join('')}</div>`;
  pane.querySelectorAll('[data-ulv]').forEach(b=>b.onclick=()=>{ const o=document.createElement('div'); o.className='trymod'; o.innerHTML=`<div><button class="trx">✕ CLOSE</button><iframe src="../?sample&lvdemo=${b.dataset.ulv}" title="Level-Up"></iframe></div>`; o.onclick=e=>{ if(e.target===o||e.target.classList.contains('trx')) o.remove(); }; document.body.appendChild(o); });
  pane.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{ try{ const K='nba-next-proto-v2', st=JSON.parse(localStorage.getItem(K)||'{}'); st.lvLook=b.dataset.use; localStorage.setItem(K,JSON.stringify(st)); toast('NEXT will use '+ULV.find(x=>x[0]===b.dataset.use)[1]); }catch(e){} draw(); }); },
 tcol(){ const T=TCOL.teams();
  pane.innerHTML=`<p class="intro">Every team's colours in one place. <b>Primary</b> and <b>Secondary</b> are the ones we identified; tap a swatch to change it. <b>Alternate</b> is a third colour you or Dan pick (City Edition, throwback, anything). Changes save for everyone and NEXT picks them up. New Orleans (skeleton: neon green / black) and Miami (Vice: neon pink / Vice blue) are already set the way you asked.</p>
   <div class="tcl">${T.map(t=>{ const g=TCOL.get(t), b=TCOL.base(t), ch=TCOL.all()[t]||{};
     const sw=(k,lab)=>`<label class="tsw ${k==='a'&&!g.a?'empty':''}"><input type="color" data-t="${t}" data-k="${k}" value="${(k==='a'?g.a||'#888888':g[k])}"><i style="background:${k==='a'?g.a||'transparent':g[k]}"></i><span>${lab}<small>${k==='a'?(g.a||'NOT SET').toUpperCase():g[k].toUpperCase()}</small></span>${(k!=='a'&&ch[k]&&ch[k]!==b[k])||(k==='a'&&g.a)?`<button class="trs" data-t="${t}" data-k="${k}" title="${k==='a'?'Clear':'Back to '+b[k]}">↺</button>`:''}</label>`;
     return `<div class="trow"><div class="tid"><img src="/logos/jam/${t}.png" alt="" onerror="this.remove()"><b>${t}</b><small>${TNAME[t]||''}</small></div>${sw('p','PRIMARY')}${sw('s','SECONDARY')}${sw('a','ALTERNATE')}${g.by?`<em>${g.by.toUpperCase()}</em>`:''}</div>`; }).join('')}</div>`;
  pane.querySelectorAll('input[type=color]').forEach(i=>{ i.onchange=()=>{ TCOL.set(i.dataset.t,{[i.dataset.k]:i.value}); tcSave(i.dataset.t); const y=scrollY; draw(); scrollTo(0,y); }; });
  pane.querySelectorAll('.trs').forEach(b=>b.onclick=e=>{ e.preventDefault(); TCOL.set(b.dataset.t,{[b.dataset.k]:''}); tcSave(b.dataset.t); const y=scrollY; draw(); scrollTo(0,y); }); },
 scol(){ const T=TCOL.teams();
  pane.innerHTML=`<p class="intro">Pick the colour that sits <b>under the player's last name</b> on small cards (roster, waivers, lists). 1 is the Primary (what NEXT shows today), 2 the Secondary, 3 the Alternate from TEAM COLORS. Tap one to use it.</p><div class="scl"></div>`;
  roster().then(R=>{ const host=pane.querySelector('.scl'); if(!host) return;
    const top=t=>{ const r=R.filter(x=>x[1]===t).sort((a,b)=>(+b[3]||0)-(+a[3]||0))[0]; return r?r[0]:t; };
    host.innerHTML=T.map(t=>{ const g=TCOL.get(t), n=top(t);
      return `<div class="srow"><div class="tid"><img src="/logos/jam/${t}.png" alt="" onerror="this.remove()"><b>${t}</b><small>${TNAME[t]||''}</small></div><div class="sopts">${[['p','1 · PRIMARY',g.p],['s','2 · SECONDARY',g.s],['a','3 · ALTERNATE',g.a]].map(([k,l,c])=>
        `<button class="sopt ${g.n===k?'on':''} ${c?'':'off'}" data-t="${t}" data-k="${k}" ${c?'':'disabled'}>${c?miniSm(t,n,c):'<div class="msm none">PICK AN ALTERNATE IN TEAM COLORS</div>'}<span>${l}</span></button>`).join('')}</div></div>`; }).join('');
    host.querySelectorAll('.sopt:not(.off)').forEach(b=>b.onclick=()=>{ TCOL.set(b.dataset.t,{n:b.dataset.k}); tcSave(b.dataset.t); const y=scrollY; draw(); scrollTo(0,y); }); }); },
 base(){ const p=MIX.p;
  pane.innerHTML=`<p class="intro">The new base template: <b>big</b> (packs, collection, pop-ups) with name plate A, and <b>small</b> (roster, waivers, lists), the cream sticker card with the team-colour name bar. The player is cut out, keeps his CRT lines, and his head breaks out of the top. Search for anyone to see him on it.</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input type="search" id="q" placeholder="SEARCH A PLAYER" autocomplete="off" style="flex:1;min-width:0"><div id="qr" class="chips" style="width:100%"></div></div>
   <div class="stage"><div><div style="width:min(280px,72vw)">${card({p})}</div><div class="lab">BIG · PACKS, COLLECTION, POP-UPS</div></div>
   <div><div class="rowsm">${[p,...[0,1,2].filter(x=>x!==p)].slice(0,3).map(x=>`<div style="width:96px">${card({size:'sm',p:x})}</div>`).join('')}</div><div class="lab">SMALL · ROSTER, WAIVERS, LISTS</div></div></div>
   <p class="intro" style="text-align:center">Everything else in the studio is built on this card.</p>`;
  roster().then(R=>{ const q=$('#q'), qr=$('#qr'); if(!q) return; const show=()=>{ const v=q.value.trim().toLowerCase(); const L=(v?R.filter(r=>r[0].toLowerCase().includes(v)):R.slice(0,14)).slice(0,30);
     qr.innerHTML=L.map(([n,t])=>`<button data-pl="${n}|${t}">${n.toUpperCase()} <span style="color:var(--t3)">${t}</span></button>`).join('');
     qr.querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{ usePlayer(...b.dataset.pl.split('|')); draw(); }); };
   q.oninput=show; show(); }); },
 bg(){ const p=MIX.bp??pidx('Luka','Doncic'), pl=[0,1,2,...[3,4,5,6,7].filter(i=>PLAYERS[i])], hp=MIX.hp?'hidepl':'';
  pane.innerHTML=`<p class="intro">Options for what sits <b>behind the player</b>, all drawn as real low-res pixel art (64×68 pixels, like a SNES screen) in each team's colours. The spotlight is now its own effect in OVERLAYS, so it can go on any of these. Down the line these could be something people <b>unlock and choose</b> for their own cards. Tap a player to see his colours.</p>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-bp="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}<button class="${hp?'on':''}" data-hp="1">${hp?'SHOW':'HIDE'} PLAYER</button></div>
   <div class="grid" style="margin-top:18px">${BGS.map(([k,n,d],i)=>tile('bg:'+k,card({p,bg:k,cls:hp}),n,d,i,`data-bgk="${k}"`)).join('')}</div>
   <h2 class="sec">CHECKER + A FINISH</h2><p class="intro">With a finish on, <b>every other square turns to foil</b> and the team-colour squares stay put.</p>
   <div class="grid">${['holo','gold','galaxy','prizm'].map(fx=>`<div class="tile"><div class="cardbox">${card({p,bg:'checker',fx})}</div><h3>CHECKER + ${FIN.find(f=>f[0]===fx)[1]}</h3></div>`).join('')}</div>
   <h2 class="sec">CHECKER BORDER</h2><p class="intro">The new checker frame (it's also in BORDERS to keep or cut).</p>
   <div class="grid">${[['','DOTS'],['glow','DITHER GLOW'],['checker','BIG CHECKER'],['tiedye','PIXEL TIE-DYE']].map(([bg,n])=>`<div class="tile"><div class="cardbox">${card({p,bg,border:'checker'})}</div><h3>CHECKER FRAME · ${n}</h3></div>`).join('')}</div>
   <h2 class="sec">ON SMALL CARDS</h2><div class="rowsm" style="justify-content:flex-start">${BGS.map(([k,n])=>`<div style="width:96px">${card({size:'sm',p,bg:k})}<p style="font-size:5px;color:var(--t3);text-align:center">${n}</p></div>`).join('')}</div>`;
  pane.querySelectorAll('[data-bp]').forEach(b=>b.onclick=()=>{ MIX.bp=+b.dataset.bp; draw(); }); pane.querySelectorAll('[data-hp]').forEach(b=>b.onclick=()=>{ MIX.hp=!MIX.hp; draw(); });
  pane.querySelectorAll('[data-bgk]').forEach(t=>t.onclick=()=>{ MIX.bg=t.dataset.bgk; go('mix'); }); },
 ovl(){ const p=MIX.op??pidx('Luka','Doncic'), pl=[0,1,2,...[3,4,5,6,7].filter(i=>PLAYERS[i])];
  pane.innerHTML=`<p class="intro">Extra layers that go <b>on top of any card</b>: in front of the player, right behind him, or on the frame. They work with any background, finish and border. Most of them react as you <b>tilt or move</b> the card. Tap a card to try it in Mix &amp; Match.</p>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-op="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   <h2 class="sec">REWARD OVERLAYS · FUTURE</h2><p class="intro">Set aside as <b>rewards</b> to earn later. We'll work out how they're won and how they sit on THE SIX.</p>
   <div class="grid">${REWARD_OVL.map(([k,n,d,o],i)=>tile('rew:'+k,card({p,...o}),n,d,i)).join('')}</div>
   <h2 class="sec">ALL OVERLAYS</h2>
   <div class="grid" style="margin-top:18px">${OVL.filter(o=>!REWARD_OVL.some(r=>r[0]===o[0])).map(([k,n,d],i)=>tile('ovl:'+k,card({p,ovl:k}),n,d,i,`data-ok="${k}"`)).join('')}</div>
   <h2 class="sec">WITH OTHER PIECES</h2><p class="intro">A few combinations, to show how they stack.</p>
   <div class="grid">${[['stars','glow','','PARALLAX STARS · DITHER GLOW'],['snow','sky','','PIXEL SNOW · DITHER SKY'],['spot','','','SPOTLIGHT · DOTS'],['twinkle','checker','holo','TWINKLES · CHECKER + HOLO'],['fireworks','argyle','','FIREWORKS · ARGYLE'],['aura','tiedye','','AURA · PIXEL TIE-DYE']].map(([o,bg,fx,n])=>`<div class="tile"><div class="cardbox">${card({p,ovl:o,bg,fx})}</div><h3>${n}</h3></div>`).join('')}</div>
   <h2 class="sec">ON SMALL CARDS</h2><div class="rowsm" style="justify-content:flex-start">${OVL.map(([k,n])=>`<div style="width:96px">${card({size:'sm',p,ovl:k})}<p style="font-size:5px;color:var(--t3);text-align:center">${n}</p></div>`).join('')}</div>`;
  pane.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{ MIX.op=+b.dataset.op; draw(); });
  pane.querySelectorAll('[data-ok]').forEach(t=>t.onclick=()=>{ MIX.ovl=t.dataset.ok; go('mix'); }); },
 fin(){ pane.innerHTML=`<p class="intro">The ${FIN.length} finishes still in the running, on the silver frame. Each sits <b>behind the player</b>; only light, sparks, embers and confetti pass in front. Tap a card to try it in Mix &amp; Match.</p><div class="grid">${FIN.map(([k,n,d],i)=>tile('fin:'+k,card({fx:k}),n,d,i,`data-fx="${k}"`)).join('')}</div>`;
  pane.querySelectorAll('[data-fx]').forEach(t=>t.onclick=()=>{ MIX.fx=t.dataset.fx; go('mix'); }); },
 bor(){ pane.innerHTML=`<p class="intro">Seventeen frames with no finish, so the border is the only change. My suggestion: <b>borders show the card's level</b> (silver → gold → rose gold → black chrome) and finishes show rarity. Tap a card to try it in Mix &amp; Match.</p><div class="grid">${BOR.map(([k,n,d],i)=>tile('bor:'+k,card({border:k}),n,d,i,`data-bo="${k}"`)).join('')}</div>`;
  pane.querySelectorAll('[data-bo]').forEach(t=>t.onclick=()=>{ MIX.border=t.dataset.bo; go('mix'); }); },
 foil(){ const p=FOILP.includes(MIX.fp)?MIX.fp:pidx('Luka','Doncic'); MIX.fp=p;
  pane.innerHTML=`<p class="intro">From the Holo Lab: <b>foil on parts of the portrait itself</b>, like the jersey trim, while the face and skin stay clean. Each player needs a mask of his jersey, made from his cut-out. <u>I've made masks for these ${FOILP.length} players so far</u>; if you keep any of these, I'll make them for everyone. Tilt or hover to see the foil move.</p>
   <div class="chips">${FOILP.map(i=>`<button class="${i===p?'on':''}" data-fp="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   <div class="grid wide" style="margin-top:18px"><div class="tile"><div class="cardbox">${card({p})}</div><h3>NO FOIL</h3><p>For comparison: the portrait as it is now.</p></div>${PFOIL.map(([k,n,d],i)=>tile('foil:'+k,card({p,pfoil:k}),n,d,i)).join('')}</div>
   <h2 class="sec">ON THE GOLD FRAME</h2><div class="grid wide">${PFOIL.map(([k,n])=>`<div class="tile"><div class="cardbox">${card({p,pfoil:k,border:'gold'})}</div><h3>${n}</h3></div>`).join('')}</div>
   <h2 class="sec">ON SMALL CARDS</h2><div class="rowsm" style="justify-content:flex-start">${PFOIL.map(([k,n])=>`<div style="width:110px">${card({size:'sm',p,pfoil:k})}<p style="font-size:5px;color:var(--t3);text-align:center">${n}</p></div>`).join('')}</div>`;
  pane.querySelectorAll('[data-fp]').forEach(b=>b.onclick=()=>{ MIX.fp=+b.dataset.fp; draw(); }); },
 mask(){ WAND.editor(pane,{roster,cardFor:(k,pf,mk)=>{ const i=k.indexOf('/'), t=k.slice(0,i), n=k.slice(i+1), sp=n.indexOf(' ');
   PLAYERS[EDI]=[n.slice(0,sp),n.slice(sp+1),t,(TN[t]||[t])[0],(TN[t]||[0,'#1d428a'])[1],'7:30 PM','40',posOf(n)]; return card({p:EDI,pfoil:pf,mk}); }}).then(()=>watch()); },
 emb(){ const p=MIX.ep??0, pl=[0,1,2,3,4,5,6,7].filter(i=>PLAYERS[i]), t=PLAYERS[p][2], {AWARDS,stickerSVG}=SC;
  /* Dec 10: the stickers sit on THE SIX cards (pick the card + its shiny above), not on plain backgrounds */
  const es=MIX.es||'base', D=SIX.DES.find(d=>d[0]===es.replace('+',''))||SIX.DES[0], fn=es.endsWith('+')?D[6]:D[3];
  const onSix=(ext,size)=>SIX.build(fn,p,size,ext);
  pane.innerHTML=`<p class="intro"><b>STICKERS</b> (formerly emblems): up to <b>3 on a big card</b> and <b>1 on a small card</b>. Each THE SIX card type has its own default: Base torn paper (shiny: lenticular), Neon green neon (shiny: neon numbers), Ice frosted holo (shiny: bubble), Ink black outline (shiny: galaxy), Gold CD silver (shiny: holo foil).</p><p class="intro">A small <b>sticker for the 2026-27 season</b>, stuck in the top right of the name box. It takes the colours of the team on the card, uses 8-bit numbers, and looks peeled and slapped on, with a crease or two where it didn't go on flat. That corner is also the <b>sticker collector</b>: All-Star, MVP, Cup and other awards get added next to it over the season. Tap a player to see his team's colours.</p>
   <div class="vbg"><span>CARD</span><div class="chips">${SIX.DES.flatMap(([k,n])=>[[k,n],[k+'+',n+' <span style="font-family:system-ui,sans-serif">✦</span>']]).map(([k,n])=>`<button data-es="${k}" class="${k===es?'on':''}">${n}</button>`).join('')}</div></div>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-ep="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   <div class="grid wide" style="margin-top:18px">${EMB.map(([k,n,d],i)=>tile('emb:'+k,onSix({emb:k}),n,d,i)).join('')}</div>
   <h2 class="sec">CLOSE UP</h2><div class="bigsk">${EMB.map(([k,n,,f])=>`<div>${f(t)}<p>${n}</p></div>`).join('')}</div>
   <h2 class="sec">BASKETBALL · ONE PER TEAM</h2><div class="bigsk">${pl.map(i=>`<div>${EMB.find(e=>e[0]==='ball')[3](PLAYERS[i][2])}<p>${PLAYERS[i][2]}</p></div>`).join('')}</div>
   <h2 class="sec">ROUND HOLO · ONE PER TEAM</h2><div class="bigsk">${pl.map(i=>`<div>${EMB.find(e=>e[0]==='round')[3](PLAYERS[i][2])}<p>${PLAYERS[i][2]}</p></div>`).join('')}</div>
   <h2 class="sec">AWARD STICKERS</h2><div class="bigsk">${AWARDS.map(([k,n,o])=>`<div>${stickerSVG({...o,t})}<p>${n}</p></div>`).join('')}</div>
   <h2 class="sec">THE COLLECTOR</h2><p class="intro">How the corner fills up as a player racks up awards.</p>
   <div class="grid wide">${[[[],'JUST THE SEASON'],[['asg'],'+ ALL-STAR'],[['potw','asg'],'+ PLAYER OF THE WEEK'],[['cup','mvp','asg'],'+ MVP AND NBA CUP']].map(([aw,n])=>`<div class="tile"><div class="cardbox">${onSix({emb:'ball',awards:aw})}</div><h3>${n}</h3></div>`).join('')}</div>
   <h2 class="sec">ON SMALL CARDS</h2><p class="intro">Small cards show the season sticker at the end of the name bar (or his latest award).</p><div class="rowsm" style="justify-content:flex-start">${[...EMB.map(([k,n])=>[k,n,[]]),['ball','+ ALL-STAR',['asg']]].map(([k,n,aw])=>`<div style="width:110px">${onSix({emb:k,awards:aw},'sm')}<p style="font-size:5px;color:var(--t3);text-align:center">${n}</p></div>`).join('')}</div>`;
  pane.querySelectorAll('[data-ep]').forEach(b=>b.onclick=()=>{ MIX.ep=+b.dataset.ep; draw(); });
  pane.querySelectorAll('[data-es]').forEach(b=>b.onclick=()=>{ MIX.es=b.dataset.es; const y=scrollY; draw(); scrollTo(0,y); }); },
 slv(){ pane.innerHTML=`<p class="intro">From Card Forge: <b>protect your cards like real ones</b>. Sleeve it, then slide it into a toploader. Your cards would show this way everywhere you see them. Tilt to catch the glare on the plastic.</p>
   <div class="grid wide">${SLV.map(([k,n,d],i)=>tile('slv:'+k,`<div class="slvwrap">${card({sleeve:k,border:k==='top'||k==='slab'?'gold':'silver',fx:k==='top'?'holo':'',ovl:k==='slab'?'starlight':''})}</div>`,n,d,i)).join('')}</div>
   <h2 class="sec">ON SMALL CARDS</h2><div class="rowsm" style="justify-content:flex-start;gap:22px">${SLV.map(([k,n])=>`<div style="width:110px"><div class="slvwrap">${card({size:'sm',sleeve:k})}</div><p style="font-size:5px;color:var(--t3);text-align:center">${n}</p></div>`).join('')}</div>`; },
 back(){ const t=MIX.bt||'BOS', front=card({p:0}), teams=Object.keys(TC).sort();
  const fl=(id,svg,title,desc)=>tile('back:'+id,`<div class="flipbox"><div class="flipin"><div class="fa back">${svg}</div><div class="fb">${front}</div></div></div>`,title,desc,null);
  pane.innerHTML=`<p class="intro">From Card Lab: <b>THE COURT BACK</b>, the final candidates. One back for every card, symmetric so it reads the same either way up. <b>Tap a back to flip it</b> and see it with the new front.</p>
   <div class="grid wide">${fl('standard',finalCourt({pal:FINAL_PAL,id:'s1'}),'STANDARD','Darker painted keys, red name plaques (a nod to the NBA logo), orange ball.')}${fl('redkeys',finalCourt({pal:FINAL_PAL,id:'s2',keyColor:NBA_RED}),'STANDARD · RED KEYS','Red keys and centre circle: the red, white and blue of the logo, more boldly.')}</div>
   <h2 class="sec">TEAM SERIES</h2><p class="intro">The same back in a team's colours, for special packs. Pick any team:</p>
   <div class="chips" id="tp">${teams.map(x=>`<button class="${x===t?'on':''}" data-bt="${x}">${x}</button>`).join('')}</div>
   <div class="grid wide" style="margin-top:16px">${fl('series',finalCourt({pal:teamPal(t),id:'t1',parquet:t==='BOS',underlay:true}),t+' · TEAM SERIES',t==='BOS'?'Celtics green on a parquet floor, gold frame and lettering.':'Team colours with painted keys; lettering in the team\'s second colour.')}</div>`;
  pane.querySelectorAll('.flipbox').forEach(f=>f.onclick=()=>f.classList.toggle('on'));
  pane.querySelectorAll('[data-bt]').forEach(b=>b.onclick=()=>{ MIX.bt=b.dataset.bt; draw(); });
  const tp=$('#tp .on'); if(tp) $('#tp').scrollLeft=tp.offsetLeft-$('#tp').clientWidth/2; },
 mvp(){ const L=[0,pidx('Luka','Doncic'),2,pidx('Anthony','Edwards'),1,pidx('Nikola','Jokic')];
  pane.innerHTML=`<p class="intro">From Card Lab, for a <b>future special card</b>: the 90s hologram. Full-bleed art, a giant ghost of the player behind him, rainbow foil behind him that moves as you tilt (the player himself stays clean, with his CRT lines), and the name in chrome and gold. Now on the cut-outs. Could be the MVP-race card, an award card, or the top pull in a special pack.</p>
   <div class="grid wide">${L.map((i,j)=>j===0?tile('mvp:mvp',mvp(i),'HOLO MVP','Shown on six players.',null):`<div class="tile"><div class="cardbox">${mvp(i)}</div></div>`).join('')}</div>`; },
 blr(){ pane.innerHTML=`<p class="intro"><b>BALLER LAB.</b> Future unlockable Ballers, previewed before they join the roster. Nothing here changes anyone's Baller. Also at <b>/next/ballerlab/</b>.</p><iframe class="frame" src="../ballerlab/?embed" title="Baller Lab"></iframe>`; },
 lvl(){ lvlStamps(); lvlMulti(); return VIEW.lvl0(); },
 lvl0(){ pane.innerHTML=`<p class="intro">The level-up you picked: <b>Pixel Wash</b>. A band of pixels washes the card from silver to gold, top to bottom, in about 1.6 seconds. Tap <b>PLAY ALL</b>, then KEEP or CUT each one below.</p>
   <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin-bottom:18px">${LVL.map(([k,n])=>`<div class="tile ${tcls('lvl:'+k)}"><h3>${n}</h3>${kc('lvl:'+k)}</div>`).join('')}</div>
   <iframe class="frame" src="../levellab/?embed" title="Level-Up animations"></iframe>`; },
 pack(){ pane.innerHTML=`<p class="intro">Packs in NEXT: one pack on the Mega Man password-screen backdrop, the standard <b>WINTER ICE</b> design (light blue, ball turned 90°, Round Holo sticker). Tap OPEN and it opens <b>by itself</b>. Try each opening below (it runs the real NEXT pack in a preview; nothing is saved), then KEEP or CUT.</p>
   <h2 class="sec" style="border:0;padding:0;margin-top:0">OPENING</h2><div class="grid" style="margin-bottom:10px">${OPEN.map(([k,n,d],i)=>`<div class="tile ${tcls('open:'+k)}"><h3><i>${String(i+1).padStart(2,'0')}</i>${n}</h3><p>${d}</p><button class="trybtn" data-try="${k}">▶ TRY IT</button>${kc('open:'+k)}</div>`).join('')}</div>
   <h2 class="sec" style="border:0;padding:0">PACK DESIGN</h2><p class="intro" style="margin-top:0">Winter Ice is the standard pack. The new Winter combos (gold, silver, platinum, white, midnight) are ideas for <b>special packs</b> with better odds, earned as rewards later.</p><iframe class="frame" src="../?sample&packgrid" title="Pack designs" style="height:640px"></iframe><div class="grid" style="margin:14px 0 18px">${PDES.map(([k,n])=>`<div class="tile ${tcls('pack:'+k)}"><h3>${n}</h3>${kc('pack:'+k)}</div>`).join('')}</div>
   <h2 class="sec" style="border:0;padding:0">OLD PACK LAB</h2><iframe class="frame" src="../packlab/?embed" title="Pack Lab"></iframe>`;
  pane.querySelectorAll('[data-try]').forEach(b=>b.onclick=()=>{ const o=document.createElement('div'); o.className='trymod'; o.innerHTML=`<div><button class="trx">✕ CLOSE</button><iframe src="../?sample&autopack&pk=${b.dataset.try}" title="Pack opening"></iframe></div>`; o.onclick=e=>{ if(e.target===o||e.target.classList.contains('trx')) o.remove(); }; document.body.appendChild(o); }); },
 shx(){ const pl=PLAYERS.map((_,i)=>i).filter(i=>i!==EDI), p=MIX.shp??0, DE=k=>SIX.DES.find(d=>d[0]===k);
  const tile=(html,h,d,key)=>`<div class="six tile ${key?tcls(key):''}"><div class="cardbox">${html}</div><h3>${h}</h3><p>${d}</p>${key?kc(key):''}</div>`;
  pane.innerHTML=`<p class="intro"><b>SHINY IDEAS.</b> Shinies keep their own names: <b>Arcade</b> (Starter), <b>Nightclub</b> (Neon), <b>Black Ice</b>, <b>Marble</b> (Ink), <b>Tapestry</b> (Mosaic) and <b>Platinum</b>. Two of them looked too close to their regular card, so here are three ideas each. Every one keeps the card's frame and name plate; what changes is the room behind him. <b>Tilt them:</b> the dance floor pulses, the spotlights and lasers swing.</p>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-shp="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   <h2 class="sec">NIGHTCLUB <span style="color:var(--t3)">· the Neon shiny</span></h2><div class="sixrow">
     ${tile(SIX.build(DE('nsb')[3],p),'<span class="rk">REGULAR ·</span> NEON','For comparison.','')}
     ${tile(SIX.build(DE('nsb')[6],p),'<span class="rk">NOW ·</span> NIGHTCLUB','Today: the same sign in his second colour.','')}
     ${SIX.CLUB_IDEAS.map(([k,n,d])=>tile(SIX.build(SIX.clubDes(k),p),'<span class="rk">IDEA ·</span> '+n,d,'shx:club:'+k)).join('')}</div>
   <h2 class="sec">MOSAIC SHINY <span style="color:var(--t3)">· name to come</span></h2><div class="sixrow">
     ${tile(SIX.build(DE('mosaic')[3],p),'<span class="rk">REGULAR ·</span> MOSAIC','For comparison.','')}
     ${tile(SIX.build(DE('mosaic')[6],p),'<span class="rk">NOW ·</span> TAPESTRY','Today: his two colours swapped.','')}
     ${SIX.MOSAIC_IDEAS.map(([k,n,d])=>tile(SIX.build(SIX.mosaicIdea(k),p),'<span class="rk">IDEA ·</span> '+n,d,'shx:mosaic:'+k)).join('')}</div>`;
  pane.querySelectorAll('[data-shp]').forEach(b=>b.onclick=()=>{ MIX.shp=+b.dataset.shp; const y=scrollY; draw(); scrollTo(0,y); }); },
 ovx(){ const pl=PLAYERS.map((_,i)=>i).filter(i=>i!==EDI), p=MIX.oxp??3, DE=k=>SIX.DES.find(d=>d[0]===k), O=k=>(OVL.find(o=>o[0]===k)||[k,k.toUpperCase(),'']);
  /* Dec 18: card by card. Pick a card type; each overlay shows on the regular card and on its ✦ shiny, side by side. */
  const SLOW=new Set(['drift','embers','snowfall','motes','goldrift','inkdust']);
  const ct=MIX.oxc||'STARTER', row=OVX_ROWS.find(r=>r[0]===ct)||OVX_ROWS[0], [n,dk,ks]=row, d=DE(dk), reg=d[3], shy=d[6]||d[3];
  const desc=k=>String(O(k)[2]).replace(/\s*\((Starter|Neon|Ice|Ink|Mosaic|Gold)( only)?\)$/,'');
  const pair=(k,head,txt,key)=>`<h2 class="sec" style="margin-top:18px">${head}</h2><p class="intro" style="margin:0 0 8px">${txt}</p>
    <div class="sixrow ovxpair"><div class="six tile ${key?tcls(key):''}"><div class="cardbox">${SIX.build(reg,p,null,k?{ovl:k}:{})}</div><h3><span class="rk">REGULAR</span></h3>${key?kc(key):''}</div>
    <div class="six tile"><div class="cardbox">${SIX.build(shy,p,null,k?{ovl:k}:{})}</div><h3 class="sh"><span class="rk">✦ SHINY</span></h3></div></div>`;
  pane.innerHTML=`<p class="intro"><b>OVERLAYS, card by card.</b> Pick a card type. Each overlay is shown on the <b>regular</b> card and on its <b style="color:#ffd93d">✦ shiny</b>, side by side. Nothing runs on a timer: everything answers to the tilt (SLOW ones drift gently on their own). Overlays will be rewards, unlocked per card type, only for their own type. <b>Desktop: move the mouse over a card. Phone: drag it.</b></p>
   <div class="chips">${OVX_ROWS.map(([c])=>`<button class="${c===ct?'on':''}" data-oc="${c}">${c}</button>`).join('')}</div>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-op="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   ${pair('', n+' · NO OVERLAY', 'How every '+n.toLowerCase()+' card starts.', '')}
   ${ks.map((k,i)=>pair(k, `<span class="rk">REWARD ${ks.length>3&&i>=2?'3 · OPTION '+'ABCDE'[i-2]:i+1} · ${SLOW.has(k)?'SLOW':'TILT'} ·</span> ${O(k)[1]}${OVX_NEW.has(k)?' <b style="color:#39ff6a;font-weight:normal">NEW</b>':''}`, desc(k), 'ovx:'+n.toLowerCase()+':'+k)).join('')}`;
  pane.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{ MIX.oxp=+b.dataset.op; const y=scrollY; draw(); scrollTo(0,y); });
  pane.querySelectorAll('[data-oc]').forEach(b=>b.onclick=()=>{ MIX.oxc=b.dataset.oc; draw(); scrollTo(0,0); }); },
 six(){ const pl=PLAYERS.map((_,i)=>i).filter(i=>i!==EDI), p=MIX.sp??0, D=SIX.DES;
  pane.innerHTML=`<p class="intro">The six cards every player gets, in order of rarity. Each one is a whole design (frame, name plate, background and effects) built from <b>his team's colours</b>; the portrait never changes. Next to each is its <b style="color:#ffd93d">✦ shiny</b>: a rarer parallel of the same card. Tilt the cards (or move your mouse over them). KEEP or CUT anything.</p>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-sp="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   <div class="setrow">${D.map(([k,n,,f])=>`<div style="width:64px">${SIX.build(f,p,'sm')}<p>${n}</p></div>`).join('')}</div>
   ${D.map(([k,n,d,f,sn,sd,sf],i)=>`<h2 class="sec"><span style="color:var(--t3)">${i+1} ·</span> ${n}</h2><div class="sixrow">
     <div class="six tile ${tcls('six:'+k)}"><div class="cardbox">${SIX.build(f,p)}</div><h3>${n}</h3><p>${d}</p>${kc('six:'+k)}</div>
     <div class="six tile ${tcls('six:'+k+'+')}"><div class="cardbox">${SIX.build(sf,p)}</div><h3 class="sh">${n} ${sn}</h3><p>${sd}</p>${kc('six:'+k+'+')}</div></div>`).join('')}`;
  pane.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{ MIX.sp=+b.dataset.sp; const y=scrollY; draw(); scrollTo(0,y); }); },
 set(){ const pl=PLAYERS.map((_,i)=>i).filter(i=>i!==EDI), p=MIX.sp??0;
  const sel=(k,f,list,none)=>`<label>${({bg:'BACKGROUND',fx:'FINISH',border:'FRAME',ovl:'OVERLAY',team:'FINISH COLOURS',bteam:'FRAME COLOURS',np:'NAME PLATE'})[f]}<select data-sk="${k}" data-sf="${f}">${none?`<option value="">${none}</option>`:''}${list.map(([v,n])=>`<option value="${v==='dots'?'':v}" ${String(setOpts(k)[f]||'')===String(v==='dots'?'':v)?'selected':''}>${n}</option>`).join('')}</select></label>`;
  const tag={UNIFORM:'#3cc4ff',TEAM:'#ffd93d',CHASE:'#ff6fd8',OPEN:'#ff6fd8'};
  pane.innerHTML=`<p class="intro">The ten cards every player gets, found in packs or unlocked. <b style="color:#3cc4ff">UNIFORM</b> cards look the same for every player; <b style="color:#ffd93d">TEAM</b> cards take his team's colours; the <b style="color:#ff6fd8">FREE SLOT</b> is open to build anything. Pick a player to see his set. KEEP or CUT each one, or tap <b>CHANGE</b> to swap its pieces (changes save with your picks and go out with COPY PICKS).</p>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-sp="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   <div class="setrow">${SET0.map(([k,n])=>`<div style="width:64px" class="${setOpts(k).sleeve?'slvwrap':''}">${setCard(k,{p,size:'sm'})}<p>${n}</p></div>`).join('')}</div>
   <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">${SET0.map(([k,n,ty,d],i)=>`<div class="tile ${tcls('set:'+k)}"><div class="cardbox ${setOpts(k).sleeve?'slvwrap':''}">${setCard(k,{p})}</div>
     <h3><span class="num">${String(i+1).padStart(2,'0')}</span> ${n} <i class="stag" style="color:${tag[ty]};border-color:${tag[ty]}">${ty}</i>${vSET()[k]?' <i class="stag" style="color:#fff;border-color:#fff">CHANGED</i>':''}</h3><p>${d}</p>${kc('set:'+k)}
     <details class="sx" ${MIX.so===k?'open':''} data-k="${k}"><summary>CHANGE</summary><div class="mx">${sel(k,'bg',BGS)}${sel(k,'fx',FIN,'NONE')}${sel(k,'border',BOR)}${sel(k,'ovl',OVL,'NONE')}${sel(k,'team',[['1','TEAM']],'ORIGINAL')}${sel(k,'bteam',[['1','TEAM']],'ORIGINAL')}${sel(k,'np',NPS.slice(1),'CHROME')}</div>${vSET()[k]?`<button class="rs" data-rs="${k}">↺ BACK TO ORIGINAL</button>`:''}</details></div>`).join('')}</div>`;
  pane.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{ MIX.sp=+b.dataset.sp; const y=scrollY; draw(); scrollTo(0,y); });
  pane.querySelectorAll('[data-sk]').forEach(s=>s.onchange=()=>{ if(!mine()){ toast('Switch to your own picks to change the set'); draw(); return; } const k=s.dataset.sk, f=s.dataset.sf; SETX[k]={...(SETX[k]||{}),[f]:s.value}; saveSet(); MIX.so=k; const y=scrollY; draw(); scrollTo(0,y); });
  pane.querySelectorAll('[data-rs]').forEach(b=>b.onclick=()=>{ if(!mine()) return; delete SETX[b.dataset.rs]; saveSet(); MIX.so=b.dataset.rs; const y=scrollY; draw(); scrollTo(0,y); bar(); }); },
 np(){ const pl=PLAYERS.map((_,i)=>i).filter(i=>i!==EDI), p=MIX.sp??0;
  pane.innerHTML=`<p class="intro">Styles for the <b>name box</b>. Neon and 8-bit use the player's own team colours, so they change with every team. KEEP or CUT each one; any card in THE SET can use them under CHANGE → NAME PLATE.</p>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-sp="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}</div>
   <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:12px">${NPS.map(([k,n,d])=>{ const id='np:'+(k||'chrome'); return `<div class="tile ${tcls(id)}"><div class="cardbox">${card({p,cls:k?'np-'+k:''})}</div><h3>${n}</h3><p>${d}</p>${kc(id)}</div>`; }).join('')}</div>
   <h2 class="sec">ON SMALL CARDS</h2><div class="setrow">${NPS.map(([k,n])=>`<div style="width:64px">${card({p,size:'sm',cls:k?'np-'+k:''})}<p>${n}</p></div>`).join('')}</div>`;
  pane.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{ MIX.sp=+b.dataset.sp; const y=scrollY; draw(); scrollTo(0,y); }); },
 team(){ const pl=PLAYERS.map((_,i)=>i).filter(i=>i!==EDI), tf=MIX.tf||'holo', T=TEAMV.find(x=>x[0]===tf);
  pane.innerHTML=`<p class="intro">Team versions: a finish's own colours swapped for each player's <b>main</b> and <b>second</b> team colours. Pick a finish, compare the original (left) with the team version (right) on every player, then KEEP or CUT the team version. Any card in THE SET can use these: open CHANGE and set FINISH COLOURS or FRAME COLOURS to TEAM.</p>
   <div class="chips">${TEAMV.map(([k,n])=>`<button class="${k===tf?'on':''}" data-tf="${k}">${n}</button>`).join('')}</div>
   <div class="grid" style="grid-template-columns:1fr;margin:12px 0 4px"><div class="tile ${tcls('team:'+tf)}"><h3>TEAM ${T[1]}</h3>${kc('team:'+tf)}</div></div>
   ${pl.map(i=>`<h2 class="sec">${(PLAYERS[i][0]+' '+PLAYERS[i][1]).toUpperCase()} · ${PLAYERS[i][3].toUpperCase()}</h2><div class="cgrid" style="grid-template-columns:repeat(2,1fr);gap:12px">
     <div class="tile"><div class="cardbox">${card({p:i,...T[2]})}</div><h3>${T[1]}</h3></div><div class="tile"><div class="cardbox">${card({p:i,...T[3]})}</div><h3>TEAM ${T[1]}</h3></div></div>`).join('')}`;
  pane.querySelectorAll('[data-tf]').forEach(b=>b.onclick=()=>{ MIX.tf=b.dataset.tf; draw(); }); },
 combo(){ const p=MIX.cp??pidx('Luka','Doncic'), pl=[0,1,2,...[3,4,5,6,7].filter(i=>PLAYERS[i])], fb=MIX.cf||'';
  const fins=fb?FIN.filter(f=>f[0]===fb):FIN;
  pane.innerHTML=`<p class="intro">Every <b>background</b> (down) with every <b>finish</b> (across), so the great pairs and the garish ones are easy to spot. KEEP or CUT a pair under it. When a full finish (holo, prizm, galaxy…) goes on a busy pixel background, the background is now <b>dimmed and calmed automatically</b> so the finish leads; switch that off to compare.</p>
   <div class="chips">${pl.map(i=>`<button class="${i===p?'on':''}" data-cp="${i}">${PLAYERS[i][1].toUpperCase()}</button>`).join('')}<button class="${MIX.tameOff?'on':''}" data-tame="1">CALMING ${MIX.tameOff?'OFF':'ON'}</button></div>
   <div class="chips" style="margin-top:6px"><button class="${fb?'':'on'}" data-cf="">ALL FINISHES</button>${FIN.map(([k,n])=>`<button class="${fb===k?'on':''}" data-cf="${k}">${n}</button>`).join('')}</div>
   ${BGS.map(([b,bn])=>`<h2 class="sec">${bn}</h2><div class="cgrid">${fins.map(([f,fn])=>`<div class="tile ${tcls('combo:'+b+'|'+f)}"><div class="cardbox">${card({p,bg:b==='dots'?'':b,fx:f,cls:MIX.tameOff?'tame-off':''})}</div><h3>${fn}</h3>${kc('combo:'+b+'|'+f)}</div>`).join('')}</div>`).join('')}`;
  pane.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>{ MIX.cp=+b.dataset.cp; draw(); });
  pane.querySelectorAll('[data-cf]').forEach(b=>b.onclick=()=>{ MIX.cf=b.dataset.cf; draw(); });
  pane.querySelectorAll('[data-tame]').forEach(b=>b.onclick=()=>{ MIX.tameOff=!MIX.tameOff; draw(); }); },
 mix(){ const sel=(k,list,none)=>`<select data-m="${k}">${none?`<option value="">${none}</option>`:''}${list.map(([v,n])=>`<option value="${v}" ${String(MIX[k])===String(v)?'selected':''}>${n}</option>`).join('')}</select>`;
  const pl=PLAYERS.map((x,i)=>[i,(x[0]+' '+x[1]).toUpperCase()]);
  pane.innerHTML=`<p class="intro">Put any combination together. Portrait foil only works on players with a jersey mask (Tatum, SGA, Luka, Jokic, Brunson, Edwards, Maxey).</p>
   <div class="mx"><label>PLAYER ${sel('p',pl)}</label><label>BACKGROUND ${sel('bg',BGS)}</label><label>OVERLAY ${sel('ovl',OVL,'NONE')}</label><label>BORDER ${sel('border',BOR)}</label><label>FINISH ${sel('fx',FIN,'NONE')}</label><label>PORTRAIT FOIL ${sel('pfoil',PFOIL,'NONE')}</label><label>STICKER ${sel('emb',EMB,'NONE')}</label><label>SLEEVE ${sel('sleeve',SLV.slice(1),'RAW')}</label></div>
   <div class="stage"><div><div style="width:min(280px,72vw)" class="${MIX.sleeve?'slvwrap':''}">${card(MIX)}</div><div class="lab">BIG</div></div>
   <div><div class="rowsm">${[MIX.p,...[0,1,2].filter(x=>x!==MIX.p)].slice(0,3).map(p=>`<div style="width:96px" class="${MIX.sleeve?'slvwrap':''}">${card({...MIX,size:'sm',p})}</div>`).join('')}</div><div class="lab">SMALL</div></div></div>`;
  pane.querySelectorAll('[data-m]').forEach(s=>s.onchange=()=>{ MIX[s.dataset.m]=s.dataset.m==='p'?+s.value:s.value; draw(); }); },
 async all(){ const cols=MIX.ac||3, tf=MIX.at||'', fl=MIX.af||'';
  pane.innerHTML=`<p class="intro">Every player on the base card, team by team, so you can check how each one sits in his card. <b style="color:#ff4d5a">NO PORTRAIT</b> = we don't have him yet. <b style="color:#ffb347">REDO QUEUED</b> = on your list of portraits to re-make. Tap <b>REDO</b> to flag a portrait to re-make; it saves with your picks and goes out with COPY PICKS. If someone sits wrong in his card, send Claude his name and the change (e.g. "Tatum: left 3, up 2, bigger 5").</p>
   <div class="chips" id="atm"></div>
   <div class="chips" style="margin-top:6px">${[['','EVERYONE'],['miss','NO PORTRAIT'],['queued','REDO QUEUED'],['redo','MARKED REDO']].map(([k,n])=>`<button class="${fl===k?'on':''}" data-af="${k}">${n}</button>`).join('')}<span style="flex:1"></span>${[2,3,4].map(c=>`<button class="${cols===c?'on':''}" data-ac="${c}">${c} ACROSS</button>`).join('')}</div>
   <div id="allg"><p class="intro">Loading every player…</p></div>`;
  pane.querySelectorAll('[data-af]').forEach(b=>b.onclick=()=>{ MIX.af=b.dataset.af; draw(); });
  pane.querySelectorAll('[data-ac]').forEach(b=>b.onclick=()=>{ MIX.ac=+b.dataset.ac; draw(); });
  const [idx,np]=await Promise.all([fetch('/cutouts/index.json?'+Date.now()).then(r=>r.json()).catch(()=>[]),fetch('/cutouts/needs-portrait.json?'+Date.now()).then(r=>r.json()).catch(()=>({players:[]})),roster()]);
  if(TAB!=='all') return;
  const Q=new Set(np.players.map(p=>p.team+'/'+p.name)), have=new Set(idx);
  const all=new Map(); idx.forEach(k=>all.set(k,1)); np.players.forEach(p=>all.set(p.team+'/'+p.name,1)); ALL_EXTRA.forEach(k=>all.set(k,1));
  let list=[...all.keys()].map(k=>{ const i=k.indexOf('/'); return {k,t:k.slice(0,i),n:k.slice(i+1),miss:!have.has(k),q:Q.has(k)}; }).sort((a,b)=>a.t.localeCompare(b.t)||a.n.split(' ').slice(-1)[0].localeCompare(b.n.split(' ').slice(-1)[0]));
  const teams=[...new Set(list.map(x=>x.t))];
  $('#atm').innerHTML=`<button class="${tf?'':'on'}" data-at="">ALL ${list.length}</button>`+teams.map(t=>`<button class="${tf===t?'on':''}" data-at="${t}">${t}</button>`).join('');
  $('#atm').querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{ MIX.at=b.dataset.at; draw(); });
  const P=vPK(); if(tf) list=list.filter(x=>x.t===tf);
  if(fl==='miss') list=list.filter(x=>x.miss); if(fl==='queued') list=list.filter(x=>x.q); if(fl==='redo') list=list.filter(x=>P['redo:'+x.k]); if(fl==='fit') list=list.filter(x=>P['fit:'+x.k]);
  const byT={}; list.forEach(x=>(byT[x.t]=byT[x.t]||[]).push(x));
  $('#allg').innerHTML=Object.entries(byT).map(([t,L])=>`<h2 class="sec">${(TN[t]||[t])[0].toUpperCase()} · ${L.length}</h2><div class="allg" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${L.map(x=>`<div class="ac ${x.miss?'miss':''}" data-k="${x.k}"><div class="slot"></div>
     <div class="an">${x.n}</div><div class="atag">${x.miss?'<b class="m">NO PORTRAIT</b>':''}${x.q?'<b class="q">REDO QUEUED</b>':''}</div>
     <div class="abt"><button data-mk="redo" class="${P['redo:'+x.k]?'on':''}">REDO</button></div></div>`).join('')}</div>`).join('')||'<p class="intro">Nobody here.</p>';
  /* draw each card only when it scrolls near the screen (500 cards at once would be slow) */
  const io2=new IntersectionObserver(es=>es.forEach(e=>{ if(!e.isIntersecting) return; io2.unobserve(e.target); const el=e.target.closest('.ac'), k=el.dataset.k, i=k.indexOf('/'), t=k.slice(0,i), n=k.slice(i+1), sp=n.indexOf(' ');
    PLAYERS[EDI]=[n.slice(0,sp),n.slice(sp+1),t,(TN[t]||[t])[0],(TN[t]||[0,'#1d428a'])[1],'7:30 PM',fpOf(n),posOf(n)];
    e.target.innerHTML=card({p:EDI,bg:''}); const kk=e.target.querySelector('.k'); if(kk){ vis.add(kk); io.observe(kk); } }),{rootMargin:'600px 0px'});
  pane.querySelectorAll('.ac .slot').forEach(s=>io2.observe(s));
  pane.querySelectorAll('.ac [data-mk]').forEach(b=>b.onclick=()=>{ if(!mine()){ toast(`These are ${nameOf(WHO)}'s marks. Tap your name to change yours.`); return; }
    const id=b.dataset.mk+':'+b.closest('.ac').dataset.k; if(PK[id]) delete PK[id]; else PK[id]=b.dataset.mk; b.classList.toggle('on',!!PK[id]); savePK(); }); },
 async cut(){ pane.innerHTML='<p class="intro">Every player\'s cut-out on a bright test pattern, so anything left behind (or cut off) stands out. Red outline = new portrait coming. Tap one to see him on the base card.</p><div class="grid" id="cg" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:12px"></div>';
  const R=await roster(), NP=await fetch('/cutouts/needs-portrait.json?'+Date.now()).then(r=>r.json()).then(d=>new Set(d.players.map(p=>p.team+'/'+p.name))).catch(()=>new Set());
  const g=$('#cg'); if(!g) return;
  g.innerHTML=R.map(([n,t])=>`<div class="tile" data-pl="${n}|${t}" style="gap:5px"><div style="position:relative;aspect-ratio:1;border-radius:8px;overflow:hidden;${NP.has(t+'/'+n)?'outline:3px solid #ff3b5c;':''}background:repeating-conic-gradient(#ff2fb0 0 25%,#2fd0ff 0 50%) 0 0/16px 16px"><img loading="lazy" src="${pcut(t,n)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'NO CUT-OUT',style:'position:absolute;inset:0;display:grid;place-items:center;font-weight:normal;font-size:6px;background:#0b1a33;color:#ff8fa0'}))"></div><p style="font-size:5px;color:#fff">${n.toUpperCase()}${NP.has(t+'/'+n)?' <span style="color:#ff3b5c">· NEW PORTRAIT COMING</span>':''}</p></div>`).join('');
  g.querySelectorAll('[data-pl]').forEach(el=>el.onclick=()=>{ usePlayer(...el.dataset.pl.split('|')); go('base'); }); },
 picks(){ const txt=pickText();
  pane.innerHTML=`<p class="intro">Everything you've marked, by section. Tap <b>COPY PICKS</b> and paste it to Claude; anything you haven't marked stays open.</p><div class="picks">${SECTIONS.map(([sk,name,L])=>{ const P=vPK(), k=L.filter(i=>P[sk+':'+i[0]]==='keep').map(i=>i[1]), c=L.filter(i=>P[sk+':'+i[0]]==='cut').map(i=>i[1]), o=L.length-k.length-c.length;
     return `<h4>${name}</h4><div class="ln"><b style="color:var(--keep)">KEEP</b> ${k.join(', ')||'—'}</div><div class="ln"><b style="color:var(--cut)">CUT</b> ${c.join(', ')||'—'}</div>${o?`<div class="ln" style="color:var(--t3)">${o} not marked</div>`:''}`; }).join('')}
   <textarea readonly id="ptxt">${txt}</textarea><div style="display:flex;gap:10px;margin-top:10px"><button class="gy" id="clr" style="font-family:var(--px);font-size:6px;padding:10px;border-radius:9px;border:2px solid var(--edge);background:#0b1a33;color:var(--t3);cursor:pointer">CLEAR ALL PICKS</button></div></div>`;
  let arm=false; $('#clr').onclick=e=>{ if(!arm){ arm=true; e.target.textContent='TAP AGAIN TO CLEAR'; e.target.style.color='#ff4d5a'; return; } if(!mine()) return; PK={}; savePK(); draw(); }; },
};

/* ── HOLO MVP card ── */
function mvp(i){ const [f,l,t]=PLAYERS[i], c=pcut(t,f+' '+l), L=l.toUpperCase();
  return `<div class="mvp k0" style="--tc:${TC[t]};--tc2:${TC2[t]}"><div class="win"><img class="ghost" src="${c}" alt=""><div class="foil"></div><img class="in" src="${c}" alt="" onload="mvpHead(this)"><div class="crt" style="-webkit-mask:url('${c}') calc(-14% + var(--hx,0%)) 100%/128% auto no-repeat;mask:url('${c}') calc(-14% + var(--hx,0%)) 100%/128% auto no-repeat"></div><div class="shine"></div>
   <div class="mark">NBA<br>ARCADE<br>'27</div><div class="tag">MVP</div><div class="nm"><span>${f.toUpperCase()}</span><b style="font-size:${Math.min(17,110/Math.max(4,L.length)).toFixed(2)}cqw">${L}</b></div></div></div>`; }
window.mvpHead=img=>{ const k=img.closest('.mvp'); try{ const S=96, c=document.createElement('canvas'); c.width=c.height=S; const g=c.getContext('2d'); g.drawImage(img,0,0,S,S); const d=g.getImageData(0,0,S,S).data;
  let top=-1; for(let y=0;y<S&&top<0;y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ top=y; break; }
  let sx=0,n=0; for(let y=top;y<Math.min(S,top+S*.3);y++) for(let x=0;x<S;x++) if(d[(y*S+x)*4+3]>128){ sx+=x; n++; }
  k.style.setProperty('--hx',Math.max(-14,Math.min(14,(.5-(n?sx/n/S:.5))*90)).toFixed(1)+'%'); }catch(e){} };

/* ── roster (players with cut-outs) ── */
const ALL_EXTRA=['ORL/Kevin Porter Jr.','SAC/Gabe Vincent','UTA/Cam Thomas','MEM/Lawson Lovering','LAL/AK Okereke'];
let _R,_RR; function roster(){ return _R||(_R=fetch('../data.js?v=2').then(r=>r.text()).then(t=>(_RR=JSON.parse(t.match(/const RAW = (\[[\s\S]*?\]);/)[1]).filter(r=>r[0]))).catch(()=>[])); }
roster();
/* Dec 18: official positions (team rosters on nba.com / ESPN), filled in team by team as Dave reviews them. Beats the Nov 15 list. */
const POS_FIX={"Bilal Coulibaly":"G","Tristan Vukcevic":"F","Tre Mann":"G","Trae Young":"G","AJ Dybantsa":"F","Jamir Watkins":"F","Carlton Carrington":"G","Bub Carrington":"G","Deandre Ayton":"C","Justin Champagnie":"G","Tre Johnson":"G","Anthony Gill":"F","KyShawn George":"F","Alexandre Sarr":"C","Khris Middleton":"F","Anthony Davis":"F","Will Riley":"F","Felix Okpara":"C","Jonas Aidoo":"C","Ace Bailey":"G","Mo Bamba":"C","Kobe Bufkin":"G","Isaiah Collier":"G","Kyle Filipowski":"F","Keyonte George":"G","Josh Green":"G","Jaxson Hayes":"C","Harrison Ingram":"F","Jaren Jackson Jr.":"F","Lauri Markkanen":"F","Svi Mykhailiuk":"G","Jusuf Nurkic":"C","Josh Okogie":"G","Darryn Peterson":"G","Brice Sensabaugh":"F","Cam Thomas":"G","Nate Bittle":"C","Jamal Shead":"G","Kawhi Leonard":"F","Scottie Barnes":"F","Immanuel Quickley":"G","Jaden Bradley":"G","RJ Barrett":"F","Kyle Anderson":"F","Ja'Kobe Walter":"G","Malachi Smith":"G","Jakob Poeltl":"C","Allen Graves":"F","Collin Murray-Boyles":"F","Trayce Jackson-Davis":"F","Alijah Martin":"G","Jamison Battle":"F","Kevin McCullar Jr.":"G","Jordan McLaughlin":"G","Victor Wembanyama":"F","Dylan Harper":"G","Keldon Johnson":"F","De'Aaron Fox":"G","Stephon Castle":"G","Luke Kornet":"C","Tarris Reed Jr.":"C","Carter Bryant":"F","Maliq Brown":"F","Ja'Kobi Gillespie":"G","Jayden Quaintance":"F","Tobias Harris":"F","Devin Vassell":"G","David Jones Garcia":"G","Julian Champagnie":"F","Harrison Barnes":"F","Precious Achiuwa":"F","Darius Acuff Jr.":"G","Leaky Black":"F","Dylan Cardwell":"C","De'Andre Hunter":"F","Alex Karaban":"F","Zach LaVine":"G","Jonathan Mogbo":"F","Malik Monk":"G","Keegan Murray":"F","Sean Pedulla":"G","Daeqwon Plowden":"G","Maxime Raynaud":"C","Domantas Sabonis":"F","Emanuel Sharp":"G","Ben Simmons":"G","Gabe Vincent":"G","Jayson Kent":"F","Damian Lillard":"G","Scoot Henderson":"G","Ja Morant":"G","Chris Youngblood":"G","Jrue Holiday":"G","John Tonje":"G","Deni Avdija":"F","Micah Potter":"C","Branden Carlson":"C","Yang Hansen":"C","Hansen Yang":"C","Shaedon Sharpe":"G","Jeremy Sochan":"F","Donovan Clingan":"C","Vit Krejci":"G","Toumani Camara":"F","Robert Williams III":"C","Sidy Cissoko":"G","Ryan Dunn":"F","Drew Timme":"F","Dillon Brooks":"G","Dejounte Murray":"G","Luke Kennard":"G","Khaman Maluach":"C","Oso Ighodaro":"F","Collin Gillespie":"G","Devin Booker":"G","Jamaree Bouyea":"G","Koa Peat":"F","Rasheer Fleming":"F","Miles Bridges":"F","Jordan Goodwin":"G","Mark Williams":"C","Duop Reath":"C","Pat Spencer":"G","Dominick Barlow":"F","Adem Bona":"C","Jaylen Brown":"G","Kentavious Caldwell-Pope":"G","VJ Edgecombe":"G","Justin Edwards":"F","Joel Embiid":"C","Tacko Fall":"C","Ariel Hukporti":"C","LeBron James":"F","Caleb Love":"G","Tyrese Maxey":"G","Labaron Philon Jr.":"G","Rayan Rupert":"G","Anfernee Simons":"G","Dean Wade":"F","Jabari Walker":"F","Franz Wagner":"F","Paolo Banchero":"F","Desmond Bane":"G","Anthony Black":"G","Tristan Da Silva":"F","Tristan da Silva":"F","Wendell Carter Jr.":"C","Jalen Suggs":"G","Jevon Carter":"G","Jase Richardson":"G","Jamal Cain":"F","Goga Bitadze":"C","Nikola Vucevic":"C","Colin Castleton":"C","Alex Morales":"G","Jonathan Isaac":"F","Kevin Porter Jr.":"G","Izaiyah Nelson":"F","Noah Penda":"F","Shai Gilgeous-Alexander":"G","Jared McCain":"G","Jaylin Williams":"F","Chet Holmgren":"C","Jalen Williams":"G","Alex Caruso":"G","Thomas Sorber":"C","Bennett Stirtz":"G","Aday Mara":"C","Micah Peavy":"G","Nique Clifford":"G","Josh Dix":"G","Cason Wallace":"G","Brooks Barnhizer":"G","Ajay Mitchell":"G","Kenrich Williams":"G","Nikola Topic":"G","Isaiah Hartenstein":"C","Jordan Clarkson":"G","Andre Drummond":"C","Dalton Knecht":"F","Miles McBride":"G","Josh Hart":"G","Pacome Dadiet":"F","Jose Alvarado":"G","OG Anunoby":"F","Jalen Brunson":"G","Tyler Kolek":"G","Jaden Akins":"G","Mikal Bridges":"G","Karl-Anthony Towns":"C","James Wiseman":"C","Landry Shamet":"G","Mohamed Diawara":"F","Tyler Nickel":"F","Jeremiah Fears":"G","Zion Williamson":"F","Herb Jones":"F","Jalen Green":"G","Michael Porter Jr.":"F","DeAndre Jordan":"C","Malik Dia":"F","Trendon Watford":"G","Jaron Pierre Jr.":"G","Bryce McGowens":"G","Julian Reese":"F","Terance Mann":"G","Karlo Matkovic":"F","Yves Missi":"C","Derik Queen":"C","Bennedict Mathurin":"G","Saddiq Bey":"F","Jordan Poole":"G","Trey Murphy III":"F","AJ Johnson":"G","Donte DiVincenzo":"G","LaMelo Ball":"G","Jaden McDaniels":"F","Terrence Shannon Jr.":"G","Anthony Edwards":"G","Jaylen Clark":"G","Bones Hyland":"G","Cody Williams":"F","Ayo Dosunmu":"G","Zyon Pullin":"G","Joan Beringer":"F","Jonathan Kuminga":"F","Rudy Gobert":"C","Isaiah Evans":"F","Trey Lyles":"F","Rocco Zikarsky":"C","Johni Broome":"F","Jericho Sims":"C","Brayden Burries":"G","Myles Turner":"C","Gary Trent Jr.":"G","Kel'el Ware":"C","Tyler Herro":"G","Caris LeVert":"G","Ryan Rollins":"G","Nate Ament":"F","Kyle Kuzma":"F","Kam Jones":"G","A.J. Green":"G","AJ Green":"G","Ousmane Dieng":"F","Bogoljub Markovic":"F","Jaime Jaquez Jr.":"G","Kasparas Jakucionis":"G","Cormac Ryan":"G","Pete Nance":"F","Simone Fontecchio":"F","Davion Mitchell":"G","Ryan Conwell":"G","Nikola Jovic":"F","Giannis Antetokounmpo":"F","Nick Richards":"C","Pelle Larsson":"G","Tim Hardaway Jr.":"G","Dru Smith":"G","Bam Adebayo":"C","Myron Gardner":"F","Keshad Johnson":"F","Klay Thompson":"G","Andrew Wiggins":"F","Tre Donaldson":"G","Vladislav Goldin":"C","Bobby Portis":"F","Jaylen Wells":"F","Scotty Pippen Jr.":"G","Ty Jerome":"G","Jerami Grant":"F","Richie Saunders":"G","Javon Small":"G","Zach Edey":"C","Kris Murray":"F","Olivier-Maxence Prosper":"F","Jahmai Mashack":"G","Taylor Hendricks":"F","Cedric Coward":"G","Cam Spencer":"G","Cameron Boozer":"F","Isaiah Stewart":"F","Karim Lopez":"F","Quinten Post":"C","GG Jackson":"F","Lawson Lovering":"C","Cameron Carr":"G","Carson Cooper":"C","Luka Doncic":"G","Quentin Grimes":"G","Jaden Hardy":"G","Bronny James":"G","Arthur Kaluma":"F","Walker Kessler":"C","Jake LaRavia":"F","Kevon Looney":"F","Sandro Mamukelashvili":"F","Chris Manon":"G","AK Okereke":"F","Austin Reaves":"G","Collin Sexton":"G","Adou Thiero":"F","Matisse Thybulle":"G","Jarred Vanderbilt":"F","Ziaire Williams":"F","Bradley Beal":"G","Cam Christie":"G","Gradey Dick":"G","Darius Garland":"G","Aaron Gordon":"F","Brandon Ingram":"F","Isaiah Jackson":"F","Brook Lopez":"C","Nick Martinelli":"F","Baba Miller":"F","Jordan Miller":"G","Yanic Konan Niederhauser":"C","Zeke Nnaji":"F","Jalen Pickett":"G","Kobe Sanders":"G","Max Strus":"G","Keaton Wagler":"G","Blake Wesley":"G","Marvin Bagley III":"F","Christian Braun":"G","Trevon Brazile":"F","DeMar DeRozan":"G","Alpha Diallo":"F","Kris Dunn":"G","Rui Hachimura":"F","DaRon Holmes II":"F","Bryce Hopkins":"F","Cameron Johnson":"F","Nikola Jokic":"C","Spencer Jones":"F","Tyus Jones":"G","Derrick Jones Jr.":"F","Jamal Murray":"G","Ryan Nembhard":"G","Julian Strawther":"G","Cam Whitmore":"F","Kobe Brown":"G","Johnny Furphy":"G","Tyrese Haliburton":"G","Jay Huff":"C","Quenton Jackson":"G","T.J. McConnell":"G","Larry Nance Jr.":"F","Andrew Nembhard":"G","Aaron Nesmith":"G","Kelly Oubre Jr.":"G","Ben Sheppard":"G","Pascal Siakam":"F","Jalen Slawson":"F","Braden Smith":"G","Obi Toppin":"F","Jarace Walker":"F","Ivica Zubac":"C","Steven Adams":"C","Bogdan Bogdanovic":"G","Clint Capela":"C","Quadir Copeland":"G","Isaiah Crawford":"F","Kevin Durant":"F","Tari Eason":"F","Julian Phillips":"F","Alperen Sengun":"C","Reed Sheppard":"G","Marcus Smart":"G","Jabari Smith Jr.":"F","Jae'Sean Tate":"F","Amen Thompson":"G","Bruce Thornton":"G","Oscar Tshiebwe":"C","Fred VanVleet":"G","Charles Bassey":"C","Jimmy Butler":"F","Jimmy Butler III":"F","LJ Cryer":"G","Stephen Curry":"G","Draymond Green":"F","Al Horford":"C","Graham Ike":"F","Yaxel Lendeborg":"F","Malevy Leons":"F","De'Anthony Melton":"G","Moses Moody":"G","Georges Niang":"F","Gary Payton II":"G","Brandin Podziemski":"G","Kristaps Porzingis":"C","Will Richard":"G","Gui Santos":"F","Brandon Williams":"G","John Collins":"F","Cade Cunningham":"G","Jalen Duren":"C","Javonte Green":"G","Elijah Harkless":"G","Ronald Holland II":"F","Ron Holland":"F","Kevin Huerter":"G","Daniss Jenkins":"G","Isaiah Joe":"G","Isaac Jones":"C","Chaz Lanier":"G","Ebuka Okorie":"G","Ugonna Onyenso":"C","Taurean Prince":"F","Paul Reed":"F","Duncan Robinson":"F","Tolu Smith":"F","Ausar Thompson":"G","Santi Aldama":"F","Tarik Biberovic":"F","Max Christie":"G","Moussa Cisse":"C","Walter Clayton Jr.":"G","Sergio De Larrea":"F","Cooper Flagg":"F","Daniel Gafford":"C","Jett Howard":"G","Kyrie Irving":"G","Morez Johnson Jr.":"F","Tobi Lawal":"F","Dereck Lively II":"C","Naji Marshall":"F","Caleb Martin":"F","Zaccharie Risacher":"F","Marcus Sasser":"G","P.J. Washington":"F","Jarrett Allen":"C","Zack Austin":"G","Thomas Bryant":"C","Khalifa Diop":"C","James Harden":"G","Mario Hezonja":"F","Sam Merrill":"G","Donovan Mitchell":"G","Evan Mobley":"C","Norchad Omier":"C","Craig Porter Jr.":"G","Tyrese Proctor":"G","Meleek Thomas":"G","Nae'Qwan Tomlin":"F","Jaylon Tyson":"G","Ernest Udeh Jr.":"C","Peyton Watson":"G","Tobe Awaka":"F","Matas Buzelis":"F","Nicolas Claxton":"C","Nic Claxton":"C","Zach Collins":"F","Noa Essengue":"F","Josh Giddey":"G","Jordan Hawkins":"G","Buddy Hield":"G","Tre Jones":"G","Leonard Miller":"F","Isaac Okoro":"F","Drew Peterson":"F","Norman Powell":"G","Orlando Robinson":"C","Jaylin Sellers":"G","Jalen Smith":"F","Dailyn Swain":"G","Patrick Williams":"F","Caleb Wilson":"F","Michael Ajayi":"F","Grayson Allen":"G","Christian Anderson":"G","Kylan Boswell":"G","Moussa Diabate":"F","PJ Hall":"C","Sion James":"G","Ryan Kalkbrenner":"C","Kon Knueppel":"G","Liam McNeeley":"G","Brandon Miller":"F","Royce O'Neale":"F","Naz Reid":"C","Tidjane Salaun":"F","Dennis Schroder":"G","Hannes Steinbach":"F","Coby White":"G","Grant Williams":"F","Devin Carter":"G","Chris Cenac Jr.":"F","Mike Conley":"G","Luka Garza":"C","Paul George":"F","Hugo Gonzalez":"G","Ron Harper Jr.":"G","Sam Hauser":"F","Dillon Mitchell":"F","Payton Pritchard":"G","Neemias Queta":"C","Mitchell Robinson":"C","Baylor Scheierman":"G","Jayson Tatum":"F","Jordan Walsh":"G","Derrick White":"G","Amari Williams":"F","Tyler Bilodeau":"F","Mikel Brown Jr.":"G","Noah Clowney":"F","Egor Demin":"G","Keon Ellis":"G","Joshua Jefferson":"F","Chaney Johnson":"F","Josh Minott":"F","Grant Nelson":"F","Drake Powell":"G","Julius Randle":"F","Ben Saraf":"G","Day'Ron Sharpe":"C","Nolan Traore":"G","Moritz Wagner":"C","Danny Wolf":"F","Nickeil Alexander-Walker":"G","Rafael Castro":"F","Dyson Daniels":"G","RayJ Dennis":"G","Luguentz Dort":"G","Zuby Ejiofor":"F","Dorian Finney-Smith":"F","Kingston Flemings":"G","Mouhamed Gueye":"F","Jalen Johnson":"F","Corey Kispert":"F","Jock Landale":"C","CJ McCollum":"G","Asa Newell":"F","Onyeka Okongwu":"C","Henri Veesaar":"C","Aaron Wiggins":"G","Jalen Wilson":"F"};
const posOf=n=>POS_FIX[n]||((_RR||[]).find(r=>r[0]===n)||[])[2]||'F', fpOf=n=>String(Math.round(((_RR||[]).find(r=>r[0]===n)||[])[3]||40));
function usePlayer(n,t){ const sp=n.indexOf(' ');
  PLAYERS[0]=[n.slice(0,sp),n.slice(sp+1),t,(TN[t]||[t])[0],(TN[t]||[0,'#1d428a'])[1],'7:30 PM',fpOf(n),posOf(n)]; MIX.p=0; }

/* ── copy-out ── */
function pickText(){ const P=vPK(), lines=['CARD STUDIO PICKS'+(ME?' · '+nameOf(WHO||ME).toUpperCase():'')+(TAB!=='picks'&&TABS[TAB]?' · '+TABS[TAB]:'')]; for(const [sk,name,L] of (window.TAB_ONLY===false?SECTIONS:tabSecs())){ const k=L.filter(i=>P[sk+':'+i[0]]==='keep').map(i=>i[1]), c=L.filter(i=>P[sk+':'+i[0]]==='cut').map(i=>i[1]); if(!k.length&&!c.length) continue;
  lines.push('',name); if(k.length) lines.push('  keep: '+k.join(', ')); if(c.length) lines.push('  cut: '+c.join(', ')); }
  for(const [m,lab] of (TAB==='picks'||TAB==='all'||TAB==='cut'?[['redo','PORTRAITS TO REDO'],['fit','PLAYERS TO FIX IN THE CARD']]:[])){ const L=Object.keys(P).filter(k=>k.startsWith(m+':')).map(k=>k.slice(m.length+1)).sort(); if(L.length) lines.push('',lab,...L.map(x=>'  '+x.replace('/',' · '))); }
  const ch=TAB==='picks'?SET0.filter(([k])=>vSET()[k]):[]; if(ch.length){ /* old THE SET changes: only on MY PICKS */ lines.push('','THE SET · CHANGES'); const nm=(L,v)=>((L.find(x=>x[0]===v)||[])[1])||'NONE'; ch.forEach(([k,n])=>{ const o=setOpts(k); lines.push(`  ${n}: background ${nm(BGS,o.bg||'dots')}, finish ${nm(FIN,o.fx)}, frame ${nm(BOR,o.border||'silver')}, overlay ${nm(OVL,o.ovl)}${o.team==='1'?', team finish colours':''}${o.bteam==='1'?', team frame colours':''}${o.np?', name plate '+nm(NPS,o.np):''}`); }); }
  return lines.length>1?lines.join('\n'):'CARD STUDIO PICKS\n(nothing marked yet)'; }
/* Dec 18: the bar counts THIS tab's picks, and COPY PICKS copies this tab's (old picks on other tabs stay saved, they just
   don't pile into the count). The PICKS tab still copies everything. */
const tabSecs=()=>TAB==='picks'?SECTIONS:SECTIONS.filter(x=>x[0]===TAB||(TAB==='pack'&&x[0]==='open'));
function bar(){ const P=vPK(), ids=tabSecs().flatMap(([sk,,L])=>L.map(i=>sk+':'+i[0])), v=ids.map(i=>P[i]).filter(x=>x==='keep'||x==='cut'), k=v.filter(x=>x==='keep').length, c=v.filter(x=>x==='cut').length;
  const lab=TAB==='picks'?'ALL TABS':(TABS[TAB]||'').toUpperCase();
  $('#bar').innerHTML=`<span><small style="color:var(--t3)">${lab} ·</small> <b class="k1">${k} KEEP</b> · <b class="c1">${c} CUT</b></span><button id="cp">COPY PICKS</button>`;
  $('#cp').onclick=()=>{ const t=pickText(); const done=()=>toast('Copied. Paste it to Claude.');
    const fall=()=>{ go('picks'); const a=$('#ptxt'); if(a){ a.focus(); a.select(); } toast('Select all and copy'); };
    try{ navigator.clipboard.writeText(t).then(done,fall); }catch(e){ fall(); } };
  const tb=$('#tabs'); if(tb&&tb.innerHTML) { const s=tb.scrollLeft; tabs(); tb.scrollLeft=s; } }
let tt; function toast(m){ const t=$('#toast'); t.textContent=m; t.classList.add('on'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('on'),1800); }

/* ── tilt: follow the pointer, otherwise drift (visible cards only) ── */
const vis=new Set(); const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting?vis.add(e.target):vis.delete(e.target)));
function watch(){ vis.clear(); io.disconnect(); pane.querySelectorAll('.k,.mvp').forEach(k=>io.observe(k)); }
let hov=null; document.addEventListener('pointermove',e=>{ const k=e.target.closest&&e.target.closest('.k,.mvp'); hov=k;   /* Dec 28: every card in Card Studio follows the pointer (pop-ups too), not only the main pane */ if(!k) return; const r=k.getBoundingClientRect(); k.style.setProperty('--mx',((e.clientX-r.left)/r.width).toFixed(3)); k.style.setProperty('--my',((e.clientY-r.top)/r.height).toFixed(3)); const x=(e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5; k.style.setProperty('--pd',Math.min(1,Math.hypot(x,y)*2).toFixed(3)); });
/* idle sway (Dec 5): a gentle drift that swings out to the "sweet spot" every ~7s so every card shows off its tilt moment;
   on a phone, the phone's own tilt drives every visible card */
let DEV=null; const devOn=e=>{ if(e.gamma==null) return; DEV={mx:Math.max(0,Math.min(1,.5+e.gamma/50)),my:Math.max(0,Math.min(1,.5+(e.beta-40)/50))}; };
addEventListener('deviceorientation',devOn);
document.addEventListener('touchstart',()=>{ try{ if(window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().catch(()=>{}); }catch(e){} },{once:true});
(function loop(){ const t=performance.now()/1000; let i=0; vis.forEach(k=>{ i++; if(k===hov) return; let mx,my;
    if(DEV){ mx=DEV.mx; my=DEV.my; }
    else { const cyc=(t+i*1.7)%7, swing=cyc>5.2?Math.sin((cyc-5.2)/1.8*Math.PI):0; mx=.5+.3*Math.sin(t*.7+i*1.3)+swing*.2*Math.sign(Math.sin(i*2.1)+.01); my=.45+.2*Math.sin(t*.9+i*.7)-swing*.25; }
    k.style.setProperty('--mx',mx.toFixed(3)); k.style.setProperty('--my',my.toFixed(3)); k.style.setProperty('--pd',Math.min(1,Math.hypot(mx-.5,my-.5)*2.4).toFixed(3)); }); requestAnimationFrame(loop); })();


addEventListener('hashchange',()=>{ const h=location.hash.slice(1); if(h in TABS && h!==TAB){ TAB=h; draw(); window.scrollTo({top:0}); } });
window.SX={tcls,kc,wireKC,savePK,go,sb,readRow,CROW,get PK(){ return PK; },get ME(){ return ME; }};
bar(); draw(); people(); cloudLoad();
SIX.ready.then(()=>{ if(TAB==='six'){ const y=scrollY; draw(); scrollTo(0,y); } });
})();
