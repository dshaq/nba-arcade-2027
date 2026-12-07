/* Card Studio · the curated set: Dave's cuts and additions, shared by Card Studio and the customize mockups */
(function(){
const {FIN,BOR,BGS,OVL,PLAYERS,TN}=SC;
// cut by Dave on Nov 30: On Fire, Frozen, Glitch, Electric, Team Camo, Water, Speed Lines
for(const k of ['fire','frozen','glitch','electric','camo','water','speed','tiedye']){ const i=FIN.findIndex(f=>f[0]===k); if(i>=0) FIN.splice(i,1); }
// cut by Dave on Dec 2: Tie-Dye finish; Prizm Frame, Team Stripes, Basketball, Marquee Lights, Filigree, Ticket Stub borders
for(const k of ['prizm','team','ball','bulbs','filigree','ticket']){ const i=BOR.findIndex(f=>f[0]===k); if(i>=0) BOR.splice(i,1); }
// cut by Dave on Dec 1: Sunburst + Mode 7 Court backgrounds, Corner Glints + Glitter Dust overlays
for(const [L,k] of [[BGS,'burst'],[BGS,'court'],[OVL,'glints'],[OVL,'dust']]){ const i=L.findIndex(f=>f[0]===k); if(i>=0) L.splice(i,1); }
// Dec 2: holo-card style finishes (see holo.js)
// Dec 3: team-colour versions of Galaxy and Arcade Sunset (test)
FIN.push(['tgalaxy','TEAM GALAXY','Galaxy in the player\'s team colours: a nebula in his two team colours over deep space in a dark shade of his main colour, with the same drifting starfield.',1],
  ['tsunset','TEAM SUNSET','Arcade Sunset in the player\'s team colours: the sky fades from a dark shade of his main colour into his second colour, with a glowing sun and grid floor to match.',1]);
// Dec 3: Starlight moved from Finishes to Overlays (Dave), without its black backdrop
FIN.unshift(['cosmos','COSMOS','Holo bubbles and stars that glow in the background\'s own colours plus a shifting rainbow, in three layers that move at different speeds.'],
  ['sparkle','SPARKLE','Two fields of glitter that only catch the light where you tilt, answering opposite angles, so it flickers like real glitter foil.']);
SC.OVL.unshift(['starlight','STARLIGHT','From your photo: dozens of little 4- and 8-point stars, coloured blue to green to gold to red down the card, floating over the backdrop behind him. Tilt and the colour band slides across them, and the big flares blaze at an angle.',()=>({back:'<i class="sl"></i>'})],
  ['starsheen','STARLIGHT SHEEN','Faint starlight over the whole card, frame and player included. Invisible head-on; it appears as you tilt, like the foil layer on a real holo card.',()=>({card:'<i class="ss"></i><i class="ss"></i>'})]);
BOR.push(['matte','MATTE WHITE','Solid white with a soft matte finish: no shine, no streak, just clean and flat, like a premium print.'],['bmarble','BLACK MARBLE','Polished black stone with crisp white veins that branch across it, and a thin white trim around the picture.']);
BOR.push(['checker','CHECKER','Small checks in the team colour and black, like a racing flag in the team\'s colours.']);
// extra players for the foil + MVP tabs: [first,last,team,team name,colour,tip,FP/G,pos]
[['Luka','Doncic','LAL','G'],['Nikola','Jokic','DEN','C'],['Jalen','Brunson','NYK','G'],['Anthony','Edwards','MIN','G'],['Tyrese','Maxey','PHI','G'],
  // Dec 7: a wider spread of looks and team colours for THE SIX
  ['Stephen','Curry','GSW','G'],['Domantas','Sabonis','SAC','C'],['Alperen','Sengun','HOU','C'],['Giannis','Antetokounmpo','MIA','F'],['Cooper','Flagg','DAL','F'],['Zion','Williamson','NOP','F'],['Scottie','Barnes','TOR','F'],['Brandon','Miller','CHA','F'],['Bam','Adebayo','MIA','C'],['Deni','Avdija','POR','F']]
  .forEach(([f,l,t,p])=>PLAYERS.push([f,l,t,TN[t][0],TN[t][1],'7:30 PM','45',p]));
Object.entries(SC.SPR).forEach(([k,v])=>document.documentElement.style.setProperty('--spr-'+k,v));
})();
