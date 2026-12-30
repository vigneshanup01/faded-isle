// ---------- setup ----------
const $=id=>document.getElementById(id);
// The world: building land on the left, raw materials past the sea on the right. 96x90 tiles (it was 96x45; old saves grow south).
// The view shows one screen and slides along.
const W=96,H=90,OLD_H=45,T=16,N=W*H,OLD_N=W*OLD_H,ISLE_Y=44.5,ISLE_R=35.5,KEY='faded-isle-1',VW=384,VH=240,ZONE=72,MZ=80,MID=22,TOWN_X=35;
// The boss of a level comes once the town is big enough: this many homes with someone living in them, and this much colour.
const HOMES_NEED=[4,5,6,7,8,9],COLOUR_NEED=25;
const view=$('view'),cx=view.getContext('2d',{alpha:false});
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd=n=>Math.floor(Math.random()*n);

// Palette: letter -> [colour, faded grey]
const P={k:['#1a1628','#1a1628'],w:['#fbf6ea','#d9d6de'],s:['#8f97b8','#8d8a96'],b:['#3f8fe0','#5c5966'],
 B:['#2f6fc4','#524f5c'],g:['#62c462','#a3a0ab'],G:['#2c8a56','#6d6a77'],n:['#a5633f','#7d7a87'],
 N:['#74402f','#5a5764'],y:['#f7c948','#c9c6cf'],p:['#ef5d78','#8d8a96'],a:['#f3dc9c','#c4c1ca'],
 r:['#b8456a',greyOf('#b8456a')],m:['#dcd6e2',greyOf('#dcd6e2')],R:['#7e2c4c',greyOf('#7e2c4c',true)]};
// Each level paints the land with its own letters: e E ground, c C shore, o O water, u U leaves, q Q rock.
// Their grey copies are worked out from the colour, so the faded world looks alike everywhere.
function greyOf(hex,dark){const n=parseInt(hex.slice(1),16),l=.3*(n>>16)+.59*(n>>8&255)+.11*(n&255),v=Math.round(dark?.45*l+30:.75*l+45);
 return '#'+[v,v-3,v+8].map(c=>Math.max(0,Math.min(255,c)).toString(16).padStart(2,'0')).join('')}
let LV=0;
// Each path's colours: base, surface, the light marks (the road's white dashes), kerb. Grey copies as for everything else.
// Footpath: joints, slab, light, kerb. Cycle track: grit, surface, line, kerb.
const PATHC={3:['#24212b','#24212b','#f4f1ea','#4b4656'],4:['#9d927f','#e2d8c3','#f4eddf','#776a59'],5:['#8a4740','#b65a4d','#f6ede6','#5a2d2a'],7:['#3e3a49','#3e3a49','#f7c948','#5f5970']};
for(const k in PATHC)PATHC[k]=[PATHC[k],PATHC[k].map(c=>greyOf(c))];
function setPalette(lv){for(const[k,v]of Object.entries(LEVELS[lv].pal))P[k]=Array.isArray(v)?v:[v,greyOf(v,k=='o'||k=='O')]}

// Every sprite lives in one sheet: a colour copy and a grey copy, drawn once at load.
// Sprites that belong to a level (land, trees, rocks, the boss) are painted again in the same place when the level changes,
// so six levels cost no more memory than one.
// 512x128 is all the sprites need (124 rows), so no memory is kept for empty space.
const sheet=document.createElement('canvas');sheet.width=512;sheet.height=128;
const shc=sheet.getContext('2d'),rows={},byLevel=[];let rowsEnd=0;
function slot(w,h){let r=rows[h];if(!r||r.x+w>512){r=rows[h]={x:0,y:rowsEnd};rowsEnd+=h;if(rowsEnd>sheet.height)throw Error('sprite sheet is full')}const x=r.x;r.x+=w;return[x,r.y]}
function paintSprite(s){
 for(const m of s.one?[0]:[0,1]){const X0=m?s.gx:s.x,Y0=m?s.gy:s.y,{w,h}=s;shc.clearRect(X0,Y0,w,h);
  s.draw((col,X,Y,W1=1,H1=1)=>{const a=Math.max(0,X),b=Math.max(0,Y),c=Math.min(w,X+W1),d=Math.min(h,Y+H1);if(c>a&&d>b){shc.fillStyle=P[col][m];shc.fillRect(X0+a,Y0+b,c-a,d-b)}})}
}
function sprite(w,h,draw,colourOnly,level){
 const s={w,h,x:0,y:0,gx:0,gy:0,draw,one:colourOnly};
 for(const m of colourOnly?[0]:[0,1]){const[X0,Y0]=slot(w,h);if(m){s.gx=X0;s.gy=Y0}else{s.x=X0;s.y=Y0}}
 paintSprite(s);if(level)byLevel.push(s);return s;
}
const land=(w,h,draw)=>sprite(w,h,draw,0,1);
// Trees, 16x24. Leaves are u (light) and U (dark), so each level tints them its own way.
const tree=r=>{
 r('k',5,17,6,7);r('n',6,16,4,7);r('N',9,16,1,7);
 r('k',3,1,10,17);r('k',1,4,14,11);r('k',2,2,12,15);
 r('U',3,3,10,13);r('U',2,5,12,9);r('u',4,3,6,5);r('u',3,5,5,5);r('w',5,5,2,1);r('u',10,10,2,1);r('u',6,12,2,1)};
const bloom=r=>{r('k',6,17,5,7);r('n',7,16,3,7);r('N',9,16,1,7);r('k',2,4,12,13);r('k',4,2,8,16);r('U',3,5,10,11);r('U',5,3,6,14);r('u',4,5,4,4);r('u',6,3,4,3);r('u',9,8,3,2);r('u',5,12,3,1);r('w',6,5);r('p',4,9);r('p',10,6);r('p',9,13)};
const pine=(r,snow)=>{r('k',6,19,4,5);r('n',7,19,2,4);for(const[y,w]of[[0,2],[3,5],[8,6],[13,7]]){r('k',8-w,y,w*2,6)}r('U',7,1,2,3);r('U',4,4,8,4);r('U',3,9,10,4);r('U',2,14,12,4);r('u',7,1,1,2);r('u',5,4,4,2);r('u',4,9,5,2);r('u',3,14,6,2);r('w',6,4);r('w',5,9);
 if(snow){r('w',7,1,2,1);r('w',4,4,8,1);r('w',3,9,10,1);r('w',2,14,12,1);r('w',5,5,2,1);r('w',10,10,2,1)}};
const palm=r=>{for(let y=9;y<24;y++){const x=6+Math.round((23-y)/5);r('k',x-1,y,4,1);r('n',x,y,2,1);if(y%3==0)r('N',x,y,2,1)}
 r('k',1,3,14,6);r('k',3,1,10,3);r('k',0,6,4,5);r('k',12,6,4,5);r('U',2,4,12,4);r('u',4,2,8,3);r('U',1,7,3,3);r('U',12,7,3,3);r('u',5,4,6,2);r('u',1,7,1,2);r('u',14,7,1,2);r('N',7,8,2,2);r('N',9,8,2,1)};
const cactus=r=>{r('k',5,3,6,21);r('k',1,8,5,8);r('k',10,6,5,9);r('u',6,4,4,19);r('u',2,9,3,6);r('u',11,7,3,7);r('u',4,13,2,2);r('u',10,11,1,2);
 r('U',7,5,1,17);r('U',3,10,1,4);r('U',12,8,1,5);r('w',8,7);r('w',8,13);r('w',3,11);r('p',7,3,2,1)};
// ---------- levels ----------
// Six islands, one after another. Each has its own colours, trees, weather, boss and one twist.
const M_PAL={e:['#62c462','#a3a0ab'],E:['#2c8a56','#6d6a77'],c:['#f3dc9c','#c4c1ca'],C:['#f7c948','#c9c6cf'],o:['#3f8fe0','#5c5966'],O:['#2f6fc4','#524f5c'],
 u:['#62c462','#a3a0ab'],U:['#2c8a56','#6d6a77'],q:['#8f97b8','#8d8a96'],Q:['#fbf6ea','#d9d6de']};
const LEVELS=[
 {name:'Meadow',pal:M_PAL,trees:[tree,bloom,r=>pine(r)],wood:.2,rock:.09,
  hi:'Build on this side. Raw materials grow past the bridge to the east.'},
 {name:'Beach',pal:{e:'#efdca4',E:'#79b45a',c:'#dcc189',C:'#c8a56c',o:'#39b8e0',O:'#2393c4',u:'#5cc45a',U:'#2f8a4a',q:'#c9b7a0',Q:'#fff3e0'},trees:[palm,palm,tree],wood:.18,rock:.1,sand:.7,
  wx:{clear:5,rain:2,storm:2,wind:2},hi:'Watch the tide: at midday the sea comes in over the sand. Floors keep a path dry.'},
 {name:'Jungle',pal:{e:'#3fa64e',E:'#1f6b3c',c:'#d9c27a',C:'#b8963f',o:'#2f8f8a',O:'#226e6a',u:'#3db457',U:'#17603a',q:'#6f8a7a',Q:'#a8d49a'},trees:[tree,bloom,tree],wood:.32,rock:.07,
  wx:{rain:5,storm:2,clear:2,fog:2},hi:'The trees keep it dim even by day, and more creatures come at night. Lamps help.'},
 {name:'Desert',pal:{e:'#e8c27a',E:'#c99a4e',c:'#f6e7b8',C:'#d9b46a',o:'#3fa7d6',O:'#2f84b8',u:'#6fae4a',U:'#3f7a35',q:'#c47a4a',Q:'#f0b27a'},trees:[cactus,cactus,cactus],wood:.12,rock:.14,
  wx:{clear:6,wind:3},hi:'The heat dries out watered crops. Water them often.'},
 {name:'Mountains',pal:{e:'#7fa36a',E:'#4f6e4a',c:'#a39c92',C:'#7a736b',o:'#4f86c6',O:'#3a68a3',u:'#3f7a5a',U:'#22513f',q:'#8a8f9e',Q:'#d8dce6'},trees:[r=>pine(r),r=>pine(r),tree],wood:.18,rock:.16,
  wx:{wind:5,fog:3,clear:2,snow:2},hi:'When it is windy up here, the gusts push you around.'},
 {name:'Polar',pal:{e:'#eef4fb',E:'#b9cbe0',c:'#d4e4f2',C:'#a9c4de',o:'#5f9fd0',O:'#3f7fb8',u:'#3f7a6a',U:'#234f48',q:'#a9d4ef',Q:'#f4fbff'},trees:[r=>pine(r,1),r=>pine(r,1),r=>pine(r,1)],wood:.16,rock:.12,
  wx:{snow:6,fog:2,wind:2,clear:1},hi:'The cold gets to you outdoors. Warm up next to a lamp or under a roof.'}];
const LAST=LEVELS.length-1;
// How many tiles of sand run along the building land's coast. The beach has a proper one, for the tide to come in over.
const SHORE=[2,5,2,2,2,2];
// Bosses: one per level. Each player has to calm it once, one at a time, before the level is done.
// Saying the same thing twice in a row does nothing, so a boss needs some thought.
const BOSSES=[
 {name:'The Bramble',like:'sing',moves:['vines','smudge','scribble'],
  art:r=>{r('k',1,2,14,13);r('k',0,5,16,8);r('G',2,3,12,11);r('G',1,6,14,6);r('g',4,4,4,3);r('g',9,5,3,2);for(const[x,y]of[[0,4],[15,6],[3,1],[12,1],[1,13],[14,12],[7,1]])r('w',x,y);r('k',5,7,2,2);r('k',9,7,2,2);r('w',5,7);r('w',9,7);r('k',6,11,4,1);r('p',3,4);r('p',12,9);r('p',4,12)},
  idle:['The Bramble has grown over the path. It looks pleased about it.','Thorns everywhere. It wants the whole island for itself.','It rustles, though there is no wind.'],
  listen:'It creaks a long story about being cut back, every spring.',sing:'You sing. A few thorns fold away.',joke:'It does not laugh. A berry falls off, though.',
  calm:'"Fine. I will stay on my side of the fence."'},
 {name:'Old Crab',like:'joke',moves:['bubbles','sweep','moth'],
  art:r=>{r('k',2,5,12,9);r('k',0,1,5,5);r('k',11,1,5,5);r('p',3,6,10,7);r('p',1,2,3,3);r('p',12,2,3,3);r('k',2,3);r('k',13,3);r('w',5,4,2,2);r('w',9,4,2,2);r('k',5,4);r('k',10,4);r('k',6,10,4,1);r('y',4,7);r('y',11,8);for(const x of[1,3,12,14])r('k',x,13,1,3)},
  idle:['Old Crab clacks at the waves, then at you.','"Sideways," it says. "Everything should go sideways."','It buries itself, then pops up again, crosser.'],
  listen:'It complains about the tide for a long time. You agree with all of it.',sing:'It clacks along, mostly out of time.',joke:'"Why did the crab never share? Because it is shellfish." It snaps with joy.',
  calm:'"You are all right, for someone with only two legs."'},
 {name:'Vine Serpent',like:'listen',moves:['moth','smudge','scribble'],
  art:r=>{r('k',2,6,12,9);r('k',4,1,7,6);r('g',3,7,10,7);r('G',4,9,8,1);r('G',4,12,8,1);r('g',5,2,5,5);r('y',6,3);r('y',9,3);r('k',6,4);r('k',9,4);r('p',7,6,1,3);r('y',5,10);r('y',10,11);r('G',2,14,12,1)},
  idle:['The Vine Serpent hangs from nothing at all.','It hisses something. It might have been your name.','It wraps itself around a tree that is not there.'],
  listen:'It tells you about the jungle before people. It needed someone to hear it.',sing:'It sways along, which is either good or bad.',joke:'It stares. Snakes are hard to read.',
  calm:'"Go on, then. Mind the roots."'},
 {name:'Sand Worm',like:'sing',moves:['burst','smudge','sweep'],
  art:r=>{r('k',3,1,10,15);r('a',4,2,8,14);r('n',4,6,8,1);r('n',4,10,8,1);r('n',4,14,8,1);r('k',5,2,6,3);r('w',5,2,1,2);r('w',10,2,1,2);r('w',7,2,2,1);r('p',5,7,2,2);r('p',9,7,2,2);r('k',5,8);r('k',10,8)},
  idle:['The Sand Worm comes up through the dune, then goes back down.','It is very big, and very bored.','Sand pours off it like an hourglass.'],
  listen:'It tells you how quiet it is down there. Too quiet.',sing:'You sing. It rumbles under your feet, in tune.',joke:'It does not get it. It goes back under to think.',
  calm:'"Sing that again some time. I will be listening from below."'},
 {name:'Stone Golem',like:'listen',moves:['boulder','roll','scribble'],
  art:r=>{r('k',1,2,14,14);r('k',0,7,16,6);r('s',2,3,12,12);r('s',1,8,14,4);r('w',3,4,4,2);r('k',4,7,3,2);r('k',9,7,3,2);r('y',5,7);r('y',10,7);r('k',5,12,6,1);r('k',8,3,1,3);r('k',12,10,1,2);r('w',11,4,2,1)},
  idle:['The Stone Golem has been standing here since the mountain was small.','It grinds its teeth. It sounds like a landslide.','Pebbles roll off its shoulders.'],
  listen:'It talks very slowly about very old things. You let it finish.',sing:'The mountain hums back. The golem looks surprised.',joke:'Nothing. Then, a minute later, a crack that might be a laugh.',
  calm:'"Climb carefully. I will keep the rocks where they are."'},
 {name:'The Eraser',like:'',moves:['smudge','scribble','moth','sweep','burst','boulder'],
  art:r=>{r('k',1,1,14,14);r('p',2,2,12,6);r('w',2,2,12,1);r('b',2,8,12,6);r('w',2,8,12,1);r('k',4,4,2,3);r('k',10,4,2,3);r('w',4,4);r('w',10,4);r('k',6,10,4,1);r('k',5,11);r('k',10,11);r('w',0,14,3,2);r('w',12,14,4,2)},
  idle:['The Eraser fills the shore. It has come to tidy up.','"Mistakes everywhere," it says. "Crooked walls. Look at them."','"If nothing is drawn, nothing is wrong."','It is smaller than it was. It has been rubbing itself away.'],
  listen:'"Every page I cleaned was somebody\'s," it says, quietly.',sing:'You sing it badly, all the way through. It does not correct you.',joke:'You show it the most crooked wall. It almost smiles.',
  calm:'"Leave it in, then," says the Eraser. "All of it. Even the crooked parts."',shoo:'You wave your arms. It rubs out the wave.'}];
setPalette(0);
const S={
 grass:land(16,16,r=>r('e',0,0,16,16)),
 grass3:land(16,16,r=>{r('e',0,0,16,16);r('E',3,3,2,1);r('E',12,6,1,2);r('E',7,12,2,1);r('w',9,4);r('y',9,5);r('w',4,10)}),
 grass4:land(16,16,r=>{r('e',0,0,16,16);r('E',2,8,1,2);r('E',4,7,1,3);r('E',10,2,1,2);r('s',12,12,2,1);r('E',12,13,2,1)}),
 grass2:land(16,16,r=>{r('e',0,0,16,16);r('E',4,5,1,2);r('E',6,4,1,3);r('E',11,11,1,2);r('E',13,10,1,3)}),
 sand:land(16,16,r=>{r('c',0,0,16,16);r('C',3,4);r('C',10,9);r('C',6,13)}),
 water:land(16,16,r=>{r('o',0,0,16,16);r('O',2,4,5,1);r('O',10,11,4,1)}),
 water2:land(16,16,r=>{r('o',0,0,16,16);r('O',4,4,5,1);r('O',8,11,4,1)}),

 // Edges: grass hanging over sand (g), foam around the shore (f). Suffix: 0 top, 1 bottom, 2 left, 3 right.
 g0:land(16,16,r=>{for(let x=0;x<16;x++){const d=2+(x*7%5>2)+(x%6==1);r('E',x,d);r('e',x,0,1,d)}}),
 g1:land(16,16,r=>{for(let x=0;x<16;x++){const d=1+(x*5%7>3);r('e',x,16-d,1,d)}}),
 g2:land(16,16,r=>{for(let y=0;y<16;y++){const d=1+(y*7%5>2);r('E',d,y);r('e',0,y,d,1)}}),
 g3:land(16,16,r=>{for(let y=0;y<16;y++){const d=1+(y*5%7>3);r('e',16-d,y,d,1)}}),
 f0:land(16,16,r=>{r('C',0,0,16,3);r('O',0,3,16,2);for(let x=0;x<16;x++)r('w',x,2+(x*7%5>2))}),
 f1:sprite(16,16,r=>{for(let x=0;x<16;x++)r('w',x,14-(x*5%7>3),1,2)}),
 f2:sprite(16,16,r=>{for(let y=0;y<16;y++)r('w',0,y,1+(y*7%5>2),1)}),
 f3:sprite(16,16,r=>{for(let y=0;y<16;y++){const d=1+(y*5%7>3);r('w',16-d,y,d,1)}}),
 floor:sprite(16,16,r=>{r('n',0,0,16,16);for(const y of[3,7,11,15])r('N',0,y,16,1);r('N',5,0,1,3);r('N',11,4,1,3);r('N',4,8,1,3);r('N',12,12,1,3)}),
 // Three kinds of tree, whose shapes the level picks.
 T:land(16,24,r=>LEVELS[LV].trees[0](r)),
 T2:land(16,24,r=>LEVELS[LV].trees[1](r)),
 T3:land(16,24,r=>LEVELS[LV].trees[2](r)),
 S:land(16,24,r=>LV==3?(r('k',6,15,4,9),r('u',7,16,2,8),r('U',7,18,1,5)):(r('U',7,17,2,6),r('u',4,16,3,2),r('u',9,14,3,3))),
 R:land(16,24,r=>{r('k',2,13,12,10);r('k',4,11,8,12);r('q',3,14,10,8);r('q',5,12,6,2);r('Q',5,13,4,2);r('Q',4,15,2,2);r('k',9,17,1,3);r('k',8,19)}),
 B:land(16,24,r=>{r('k',0,9,16,15);r('k',2,6,12,18);r('q',1,10,14,13);r('q',3,7,10,3);r('Q',4,8,6,2);r('Q',2,10,3,4);r('y',10,12,2,2);r('y',5,17,2,2);r('y',11,18,2,1);r('k',8,13,1,4);r('k',7,16)}),
 d:sprite(16,24,r=>{r('k',0,4,16,20);r('n',1,5,14,3);r('N',2,9,12,15);r('p',3,10,10,14);r('k',7,10,2,14);r('y',5,16,1,2);r('y',10,16,1,2)}),
 D:sprite(16,24,r=>{r('k',0,4,16,5);r('n',1,5,14,3);r('k',0,8,3,16);r('k',13,8,3,16);r('p',1,9,1,14);r('p',14,9,1,14)}),
 l:sprite(16,24,r=>{r('k',7,12,2,11);r('k',5,22,6,2);r('k',4,3,8,10);r('y',5,4,6,8);r('w',6,5,3,5);r('k',6,1,4,2)}),
 f:sprite(16,24,r=>{r('G',4,18,1,5);r('G',11,17,1,6);r('G',8,20,1,3);r('p',3,15,3,3);r('y',4,16);r('w',10,14,3,3);r('y',11,15);r('y',7,18,3,2);r('p',8,18)}),
 soil:sprite(16,16,r=>{r('n',1,2,14,13);for(const y of[4,8,12])r('N',2,y,12,1)}),
 soilwet:sprite(16,16,r=>{r('N',1,2,14,13);for(const y of[4,8,12])r('k',2,y,12,1);r('b',4,6,2,1);r('b',10,10,2,1)}),
 0:sprite(16,24,r=>{r('G',7,18,2,2);r('g',6,17);r('g',9,17)}),
 1:sprite(16,24,r=>{r('G',7,14,2,7);r('g',4,14,3,2);r('g',9,12,3,2)}),
 2:sprite(16,24,r=>{r('G',7,10,2,11);r('g',3,14,4,2);r('g',9,12,4,2);r('g',5,9,6,3)}),
 3:sprite(16,24,r=>{r('G',7,8,2,5);r('g',3,8,4,2);r('g',9,7,4,2);r('k',3,11,10,10);r('p',4,12,8,8);r('y',5,13,2,2);r('w',5,12,1,1)}),
 food:sprite(16,16,r=>{r('G',7,1,2,4);r('g',3,2,4,2);r('g',9,2,4,2);r('k',3,4,10,10);r('p',4,5,8,8);r('y',5,6,2,2)}),
 smudge:sprite(16,16,r=>{r('k',3,3,10,11);r('k',1,7,14,7);r('b',4,4,8,9);r('b',2,8,12,5);r('B',2,11,12,2);r('w',5,6,2,3);r('w',9,6,2,3);r('k',6,7,1,2);r('k',9,7,1,2);r('k',6,10,4,1);r('b',3,14,2,2);r('b',10,14,2,1)}),
 moth:sprite(16,16,r=>{r('k',0,3,7,9);r('k',9,3,7,9);r('a',1,4,5,7);r('a',10,4,5,7);r('n',2,6,3,3);r('n',11,6,3,3);r('k',6,3,4,11);r('w',7,4,2,9);r('k',7,5);r('p',8,5);r('k',5,0,1,3);r('k',10,0,1,3)}),
 scribble:sprite(16,16,r=>{r('k',2,2,12,12);r('w',3,3,10,10);for(const y of[4,6,8,10,12])r('k',y%4?3:1,y,12,1);r('k',4,1,1,14);r('k',11,1,1,14);r('w',5,5,3,3);r('w',9,5,3,3);r('p',6,6);r('p',10,6);r('k',0,13,4,1);r('k',13,3,3,1)}),
 // The boss of the level you are on. Each level paints its own into this one place.
 boss:land(16,16,r=>BOSSES[LV].art(r)),
 // A rowing boat: just the hull, so whoever is in it shows above.
 boat:sprite(16,16,r=>{r('k',0,5,16,7);r('k',2,11,12,3);r('n',1,7,14,4);r('a',1,6,14,1);r('N',1,9,14,1);r('N',3,11,10,2);r('k',0,4,2,1);r('k',14,4,2,1);r('w',4,8,1,1);r('w',11,8,1,1)},1),
 plane:sprite(32,16,r=>{r('k',2,5,26,7);r('w',3,6,24,5);r('p',3,9,24,1);r('k',27,4,3,9);r('k',30,1,1,14);r('y',29,7,1,2);r('b',22,6,3,2);r('b',17,6,3,2);r('b',12,6,3,2);
  r('k',9,0,10,5);r('s',10,1,8,3);r('k',9,11,10,5);r('s',10,12,8,3);r('k',0,1,5,7);r('p',1,2,3,5);r('k',6,12,2,4);r('k',22,12,2,4)},1),
 wood:sprite(16,16,r=>{r('k',1,5,14,7);r('n',2,6,9,5);r('a',11,6,3,5);r('N',12,7,1,3);r('N',4,8,4,1)}),
 stone:sprite(16,16,r=>{r('k',2,5,12,9);r('s',3,6,10,7);r('w',4,7,4,2)}),
 seed:sprite(16,16,r=>{r('k',5,3,6,11);r('k',4,6,8,6);r('y',5,6,6,6);r('y',6,4,4,9);r('w',6,6,1,3)}),
 frog:sprite(16,16,r=>{r('k',2,2,5,4);r('k',9,2,5,4);r('k',1,5,14,9);r('g',2,6,12,7);r('g',3,3,3,3);r('g',10,3,3,3);r('w',3,3,2,2);r('w',11,3,2,2);r('k',4,4);r('k',11,4);r('k',4,9,8,1);r('p',3,8);r('p',12,8);r('G',3,12,3,1);r('G',10,12,3,1)}),
 ghost:sprite(16,16,r=>{r('k',3,1,10,14);r('k',2,3,12,11);r('w',4,2,8,11);r('w',3,4,10,9);r('k',5,5,2,3);r('k',9,5,2,3);r('k',7,9,2,2);r('k',5,13,1,2);r('k',10,13,1,2);r('p',4,8);r('p',11,8)}),
 snail:sprite(16,16,r=>{r('k',4,2,10,11);r('k',0,10,16,5);r('p',5,3,8,9);r('y',7,5,4,5);r('p',8,6,2,2);r('a',1,11,14,3);r('k',1,6,1,5);r('k',3,6,1,5);r('w',1,5);r('w',3,5);r('k',2,12)}),
 // A bed for two: headboard, pillows, a blanket.
 e:sprite(16,24,r=>{r('k',0,3,16,21);r('N',1,4,14,4);r('n',2,5,12,2);r('w',2,8,5,4);r('w',9,8,5,4);r('a',2,11,5,1);r('a',9,11,5,1);
  r('p',1,12,14,11);r('w',1,12,14,2);r('y',4,16,2,2);r('y',10,19,2,2);r('y',6,21,2,1);r('N',1,23,2,1);r('N',13,23,2,1)}),
 // Roof shingles, tiled over a whole room.
 r:sprite(16,16,r=>{r('N',0,0,16,16);for(const y of[0,4,8,12]){r('n',0,y+1,16,2);for(let x=y%8?0:4;x<16;x+=8)r('N',x,y+1,1,2)}})
};
// Walls join up with their neighbours. Bits: 1 left, 2 right, 4 above, 8 below.
const WALL={w:[],s:[]};
for(let b=0;b<16;b++){const L=b&1?0:1,R=b&2?16:15,D=b&8,U=b&4;
 WALL.w.push(sprite(16,24,r=>{r('k',0,U?5:4,16,20);r('n',L,5,R-L,D?19:6);if(!U)r('a',L,5,R-L,1);if(L)r('a',L,5,1,D?19:6);r('N',4,8,3,1);r('N',10,9,2,1);
  if(!D){r('N',L,11,R-L,12);for(const x of[1,5,9,13])r('n',x,13,2,10);r('k',L,11,R-L,1)}else{r('N',6,15,3,1);r('N',11,19,2,1)}}));
 WALL.s.push(sprite(16,24,stoneArt(b)));
}
// A stone wall's picture, as a recipe, so a painted wall can be drawn from it in the paint's colours.
function stoneArt(b){const L=b&1?0:1,R=b&2?16:15,D=b&8,U=b&4;
 return r=>{r('k',0,U?5:4,16,20);r('w',L,5,R-L,D?19:6);r('s',4,7,3,1);r('s',10,9,3,1);
  if(!D){r('s',L,12,R-L,11);r('k',L,17,R-L,1);r('k',8,12,1,5);r('k',4,18,1,5);r('k',12,18,1,5);r('w',L,12,7,1);r('w',9,12,R-9,1)}else{r('s',5,15,3,1);r('s',10,19,3,1)}};
}
S.w=WALL.w[0];S.s=WALL.s[0];
// Heroes: [player][direction 0 down,1 up,2 left,3 right][frame]
// Outfits: 0 is everyday clothes, each player's own colour and headgear. The rest change the shirt and the hat.
// A player's sprites are painted again in place when they change (dressTick), so outfits take no room on the sheet.
function heroDraw(c,who,dir,fr,o){return r=>{
 r('k',3,3,10,14);r('w',4,5,8,6);r([c,'w','B','p','y','g','B'][o]||c,4,11,8,4);
 if(o==1){r('B',4,12,8,1);r('B',4,14,8,1)}else if(o==2){r(c,4,11,8,1);r('y',5,13,1,1);r('y',10,13,1,1)}
 else if(o==3){r('w',5,12,1,1);r('w',7,13,1,1);r('w',9,12,1,1);r('w',11,13,1,1)}else if(o==4){r('p',5,12,1,1);r('p',8,13,1,1);r('p',10,11,1,1)}
 else if(o==5){r('y',5,12,1,1);r('p',8,13,1,1);r('y',10,12,1,1)}else if(o==6){r('y',5,12,1,1);r('y',9,13,1,1);r('w',7,11,1,1)}
 r(who%2?'N':'n',4,4,8,dir==1?6:2);
 if(o==0||o==5){if(who%2){r('k',2,2,12,2);r(who>1?'p':'b',4,0,8,3);r('k',4,2,8,1)}else{r('G',7,0,2,3);r('g',9,0,3,2);r('g',4,1,3,1)}}
 else if(o==1){r('k',4,1,8,4);r('w',5,2,6,1);r('B',5,3,6,1)}
 else if(o==2){r('k',5,0,6,2);r('y',6,0,4,2);r('k',2,2,12,2);r('y',3,2,10,1)}
 else if(o==3){r('k',4,1,8,4);r('p',5,2,6,2);r('w',7,0,2,1)}
 else if(o==4){r('k',7,0,2,1);r('k',6,1,4,2);r('k',5,3,6,2);r('p',7,1,2,1);r('y',6,2,4,1);r('p',6,3,4,1)}
 else if(o==6){r('k',6,0,4,3);r('k',4,3,8,2);r('B',7,1,2,2);r('B',5,3,6,1);r('y',7,1,1,1)}
 if(dir==0){r('k',5,7,1,2);r('k',10,7,1,2);r('p',4,9);r('p',11,9)}
 if(dir==2)r('k',5,7,1,2);if(dir==3)r('k',10,7,1,2);
 if(o==5){if(dir==0){r('k',4,7,8,1);r('k',5,7,2,2);r('k',9,7,2,2)}else if(dir==2)r('k',4,7,3,2);else if(dir==3)r('k',9,7,3,2)}
 r('k',4,16+(fr?0:1),3,fr?2:3);r('k',9,16+(fr?1:0),3,fr?3:2)}}
const HERO=['p','y','b','G'].map((c,who)=>[0,1,2,3].map(dir=>[0,1].map(fr=>sprite(16,20,heroDraw(c,who,dir,fr,0),1))));

// ---------- items ----------
const ITEMS=[{id:'w',name:'Wood wall',cost:{wood:1},tip:'Place on a wood wall to make it taller'},{id:'d',name:'Door',cost:{wood:2}},{id:'F',name:'Floor',cost:{wood:1}},{id:'^',name:'Marble floor',cost:{stone:2},tip:'Smooth marble tiles: a floor like any other, only grander. Lay it over a wooden floor to change it (you get the wood back), or a wooden floor over marble to change it back'},{id:'_',name:'Carpet',cost:{coin:2},tip:'Soft carpet tiles in ten patterns: place it to choose which. A floor like any other (rooms, roofs, doorways), only cosier. Lay it over another floor to change it, and that floor comes back to you'},{id:'L',name:'Grass',cost:{seed:1},tip:'Sow on bare ground, or over a floor to turn it back into grass. Brings colour back like a floor'},
 {id:'s',name:'Stone wall',cost:{stone:1},tip:'Place on a stone wall to make it taller'},
 {id:'i',name:'Inner wall',cost:{wood:1},tip:'Divides a house into rooms. It is not an outer wall, so a roof stays up. Doors can go in it'},{id:'l',name:'Lamp',cost:{wood:1,stone:1}},{id:'f',name:'Flowers',cost:{seed:1}},{id:'0',name:'Crop',cost:{seed:1}},
 {id:'r',name:'Roof',cost:{wood:4},tip:'Covers a closed room whose walls are at least 4 high'},
 {id:'e',name:'Bed',cost:{wood:4},tip:'Goes inside a closed room. Two players with over '+100+' love can sleep in it'},
 {id:'u',name:'Furniture',cost:{wood:2},tip:'A couch, table, bookshelf, kitchen counter, TV, plant, rug, chair, wardrobe, fireplace, piano, music box, clock, mailbox, bathtub, hammock, wind chimes, sign, gift box or campfire. Place it to choose which'},
 {id:'P',name:'Road',cost:{stone:1},tip:'A tarmac road, for vehicles. Townsfolk walk around it; you can cross it. Roads side by side join up'},
 {id:'Q',name:'Footpath',cost:{stone:1},tip:'Paving for people on foot. You walk a little faster on it, and townsfolk like to stroll along it'},
 {id:'V',name:'Cycle track',cost:{stone:1},tip:'A track for bicycles. Townsfolk keep off it; you can cross it'},
 {id:'M',name:'Car',cost:{wood:4,stone:4},tip:'Built on a road, and drives only on roads. Face it and press the love key to get in. A second player can sit beside the driver'},
 {id:'7',name:'Motorbike',cost:{wood:3,stone:4},tip:'Built on a road, and rides only on roads: the quickest thing on wheels. Face it and press the love key to get on. A second player can ride on the back'},
 {id:'8',name:'Scooter',cost:{wood:2,stone:3},tip:'Built on a road, and rides only on roads, at an easy pace. Face it and press the love key to get on. A second player can ride on the back'},
 {id:'O',name:'Bicycle',cost:{wood:2,stone:1},tip:'Built on a cycle track, and rides only on those. Face it and press the love key to get on. A second player can ride on the back'},
 {id:'Z',name:'Zebra crossing',cost:{stone:1},tip:'Paint it on a road. Townsfolk cross the road there, and cars stop for anyone on it'},
 {id:'=',name:'Parking road',cost:{stone:1},tip:'A slow road with speed bumps, to lead to a car park: everything drives at half speed on it. It joins up with roads and car parks'},
 {id:'#',name:'Car park',cost:{stone:6},tip:'Six parking spaces, three along the top and three along the bottom, with a lane across the middle: 4 tiles wide and 6 deep, built whole. It belongs to the nearest town building or house. Drive into a space and get out to park neatly; visitors park there too'},
 {id:'J',name:'Traffic light',cost:{wood:1,stone:2},tip:'Stands beside a road or cycle track. On red, nothing drives onto the road beside it. Lights round a crossroads take turns'},
 {id:'W',name:'Town building',cost:{},tip:'A hospital, museum, cinema, party club, restaurant, library, gym, shop, café or school, built whole. One of each per island. Place it to choose which; its door goes on the square you face'},
 {id:'+',name:'Outdoors',cost:{},tip:'Things that stand outside and do a job: a market stall to sell your goods for coins, a sawmill and a quarry that make wood and stone, a lighthouse, a tent to sleep out in, bus stops and a bus to go round them, and a noticeboard with jobs for the day. Place it to choose which'},
 {id:'%',name:'Tools',cost:{},tip:'Make an axe, a pickaxe or a shovel, once, for everyone to share. Use it to choose which'},
 {id:'&',name:'Farm',cost:{},tip:'Animals, a fruit tree and a beehive. A hen lays an egg a day, a sheep gives wool and a cow gives milk; a fruit tree grows apples and bees make honey. Face one and press the love key to collect, and sell it all at the market stall. Place it to choose which'},
 {id:'~',name:'Paint',cost:{coin:1},tip:'Face a stone wall and use it to choose a colour: 1 coin a wall tile, for one tile or the whole wall. Scrubbing it off is free'}];
// The kinds of path, by item, and the floor number each one is: 3 road, 4 footpath, 5 cycle track, 7 parking road.
// (6 is a zebra crossing, and 8 and 9 a car park: see parking.)
const PATHS={P:3,Q:4,V:5,'=':7};
// Flat ground you walk over: it can go right up to a door, in front of it and behind it.
// The marble floor pattern (drawn by marbleTile).
const MARBLE=[['w',0,0,16,16],['m',15,0,1,16],['m',0,15,16,1],['m',2,3,2,1],['m',4,4,2,1],['m',6,5,1,1],['m',7,6,1,1],['m',9,9,2,1],['m',11,10,1,1],['m',12,11,2,1],['m',3,11,1,1],['m',4,12,2,1]];
// The carpets: [name, colours, rects]. A rect starts with its colour's number; carpetTile draws them.
const zig=(c,y)=>Array.from({length:16},(_,x)=>[c,x,y+(x%8<4?x%4:7-x%8),1,2]);
const CARPET_LOOK=[
 ['Red plush',['#b8323c','#982a33','#d45a62'],[[0,0,0,16,16],[1,0,15,16,1],[1,15,0,1,15],[2,3,4,1,1],[2,10,2,1,1],[2,7,9,1,1],[2,12,12,1,1],[2,2,12,1,1],[2,13,6,1,1]]],
 ['Blue check',['#4a7cc4','#36609e','#7aa4dc'],[[0,0,0,16,16],[1,0,0,8,8],[1,8,8,8,8],[2,0,4,16,1],[2,4,0,1,16],[2,0,12,16,1],[2,12,0,1,16]]],
 ['Green diamond',['#4f9a5c','#3c7a48','#8cc98f'],[[0,0,0,16,16],[1,0,15,16,1],[1,15,0,1,15],[2,7,3,2,1],[2,6,4,4,1],[2,5,5,6,1],[2,4,6,8,1],[2,3,7,10,1],[2,4,8,8,1],[2,5,9,6,1],[2,6,10,4,1],[2,7,11,2,1],[1,7,7,2,1]]],
 ['Cream shag',['#efe3c4','#d6c59c','#fff8e4'],[[0,0,0,16,16],[1,1,2,1,2],[1,5,6,1,2],[1,9,1,1,2],[1,13,4,1,2],[1,3,10,1,2],[1,7,13,1,2],[1,11,9,1,2],[1,14,13,1,2],[2,3,4,1,1],[2,11,6,1,1],[2,6,11,1,1],[2,14,1,1,1]]],
 ['Royal purple',['#6b3f9e','#e0b440','#54307e'],[[0,0,0,16,16],[1,0,0,16,1],[1,0,0,1,16],[2,1,1,15,1],[2,1,1,1,15],[1,7,6,2,1],[1,6,7,4,2],[1,7,9,2,1],[0,7,7,2,2]]],
 ['Terracotta stripe',['#c9673a','#a44e28','#f0d3a8'],[[0,0,0,16,16],[1,0,2,16,2],[1,0,10,16,2],[2,0,6,16,1],[2,0,14,16,1]]],
 ['Pink hearts',['#f2a7c3','#e0607e','#f9cddd'],[[0,0,0,16,16],[1,2,3,2,1],[1,5,3,2,1],[1,2,4,5,1],[1,3,5,3,1],[1,4,6,1,1],[1,10,11,2,1],[1,13,11,2,1],[1,10,12,5,1],[1,11,13,3,1],[1,12,14,1,1],[2,12,4,1,1],[2,4,12,1,1]]],
 ['Teal zigzag',['#2f8f8a','#7fd0c4','#226c68'],[[0,0,0,16,16],...zig(1,1),...zig(2,9)]],
 ['Grey tartan',['#7d8494','#5f6575','#c05050'],[[0,0,0,16,16],[1,3,0,3,16],[1,0,3,16,3],[1,11,0,1,16],[1,0,11,16,1],[2,8,0,1,16],[2,0,8,16,1]]],
 ['Patterned rug',['#8a2c2c','#2c3a6b','#d9a441'],[[0,0,0,16,16],[1,7,2,2,1],[1,5,3,6,1],[1,3,4,10,1],[1,2,5,12,6],[1,3,11,10,1],[1,5,12,6,1],[1,7,13,2,1],[2,7,5,2,1],[2,5,7,6,2],[2,7,10,2,1],[0,7,7,2,2],[2,0,0,1,1],[2,15,0,1,1],[2,0,15,1,1],[2,15,15,1,1]]]];
const CARPETS=CARPET_LOOK.map(([name],n)=>({id:'_',n,name,cost:{coin:2}}));
// Each colour by day and faded (as the rest of the palette): the faded one a grey of the same lightness.
const CARPET_PAL=CARPET_LOOK.map(([,cols])=>cols.map(h=>{const v=parseInt(h.slice(1),16),L=.2126*(v>>16)+.7152*(v>>8&255)+.0722*(v&255),g=Math.max(40,Math.min(235,1.1*L-53))|0;return[h,'rgb('+g+','+(g-3)+','+(g+8)+')']}));
// A floor's kind: 0 wood, 1 marble, 2 and up a carpet.
const flKind=it=>it.id=='^'?1:it.id=='_'?it.n+2:0;
const flatItem=id=>id=='F'||id=='^'||id=='_'||id=='L'||!!PATHS[id];
// The pieces the Furniture item can be. Each is its own thing on the island once placed; hitting it gives the cost back.
const FURN=[{id:'c',name:'Couch',cost:{wood:3}},{id:'t',name:'Table',cost:{wood:2}},{id:'b',name:'Bookshelf',cost:{wood:3}},
 {id:'k',name:'Kitchen counter',cost:{wood:2,stone:2}},{id:'v',name:'TV',cost:{wood:1,stone:3}},
 {id:'p',name:'Plant',cost:{seed:1,stone:1}},{id:'g',name:'Rug',cost:{seed:2}},{id:'h',name:'Chair',cost:{wood:1}},{id:'o',name:'Wardrobe',cost:{wood:4}},
 {id:'m',name:'Fireplace',cost:{stone:4,wood:1}},
 {id:'n',name:'Piano',cost:{wood:4,stone:1}},{id:'j',name:'Music box',cost:{wood:1,stone:1}},{id:'a',name:'Clock',cost:{wood:2,stone:1}},
 {id:'q',name:'Mailbox',cost:{wood:2}},{id:'A',name:'Bathtub',cost:{stone:3}},{id:'H',name:'Hammock',cost:{wood:2,seed:1}},
 {id:'C',name:'Wind chimes',cost:{wood:1,stone:1}},{id:'N',name:'Sign',cost:{wood:1}},{id:'G',name:'Gift box',cost:{wood:1,seed:1}},{id:'K',name:'Campfire',cost:{wood:2,stone:2}},
 {id:'!',name:'Big armchair',cost:{wood:4,seed:1}},{id:'*',name:'Mirror',cost:{wood:2,stone:1}}];
// What the Outdoors item can put up. Each is its own thing on the island once placed; hitting it gives the cost back.
const OUTS=[{id:'6',name:'Market stall',cost:{wood:4,stone:2}},{id:'4',name:'Sawmill',cost:{wood:8,stone:4}},{id:'5',name:'Quarry',cost:{wood:4,stone:8}},
 {id:'9',name:'Lighthouse',cost:{wood:4,stone:10}},{id:'D',name:'Tent',cost:{wood:3,wool:1}},
 {id:'U',name:'Bus stop',cost:{wood:2,stone:2}},{id:'bus',name:'Bus',cost:{wood:6,stone:6}},{id:'@',name:'Noticeboard',cost:{wood:3}}];
// What the Farm item can bring: three animals, bought with coins, that wander near where they were put, and two things that stand.
const FARM=[{id:'hen',name:'Hen',cost:{coin:5}},{id:'sheep',name:'Sheep',cost:{coin:10}},{id:'cow',name:'Cow',cost:{coin:15}},
 {id:'E',name:'Fruit tree',cost:{seed:1}},{id:'I',name:'Beehive',cost:{wood:3}}];
// Items that are a menu of pieces: which list, and where each player keeps the piece they last chose.
const GROUPS={u:{list:FURN,k:'fu',name:'Furniture',title:'Which piece?'},'+':{list:OUTS,k:'ou',name:'Outdoors',title:'What to put up?'},'&':{list:FARM,k:'fa',name:'Farm',title:'What to keep?'},_:{list:CARPETS,k:'cp',name:'Carpet',title:'Which carpet?'}};
const piece=p=>FURN[p.fu]||FURN[0],pieceOf=(p,id)=>{const g=GROUPS[id];return g.list[p[g.k]|0]||g.list[0]},
 itemOf=p=>{const id=ITEMS[p.it]?.id;return GROUPS[id]?pieceOf(p,id):id=='W'?BLD[p.bk|0]:ITEMS[p.it]};
const COST=Object.fromEntries([...ITEMS,...FURN,...OUTS,...FARM].map(i=>[i.id,i.cost]));COST.X=COST.Y={}; // snowmen and sandcastles are free
// The furniture, drawn as a few rectangles in the island's colours (colour, or grey where the colour has not come back),
// so the pieces take no room on the sprite sheet. Each fits the 16 x 24 box a thing stands in: the tile, and 8 pixels above it.
// [colour, x, y, width, height]
// A canvas tent: a sunlit side and a shaded side meeting at the ridge, a yellow hem, an open door with a red sleeping
// bag inside, a pennant on the pole and two pegs. The door is tentDoor(y) wide each side of the middle, from row 12 down.
const tentDoor=y=>Math.min(3,1+((y-13)>>1));
function tentArt(){const a=[['N',7,0,1,6],['p',8,0,3,1],['p',8,1,2,1],['p',8,2,1,1]];
 for(let y=5;y<22;y++){const h=Math.min(8,1+((y-5)*3>>2));a.push(['k',8-h,y,h*2,1]);if(h>1)a.push(['b',9-h,y,h-1,1],['B',8,y,h-1,1])}
 a.push(['w',6,9,1,2],['w',5,11,1,2],['y',1,19,6,1],['y',9,19,6,1],['k',1,20,6,1],['k',9,20,6,1]);
 for(let y=13;y<22;y++){const h=tentDoor(y);a.push(['k',8-h,y,h*2,1],['a',7-h,y,1,1],['a',8+h,y,1,1])}
 a.push(['N',6,19,4,1],['r',6,20,4,2],['R',6,21,4,1],['w',6,20,1,1],['N',0,21,1,3],['N',15,21,1,3]);return a}
const FURN_ART={
 // a tall standing mirror in a wooden frame, on two feet
 '*':[['k',2,0,12,20],['n',3,1,10,18],['N',3,18,10,1],['s',4,2,8,15],['k',4,19,2,5],['k',10,19,2,5],['n',4,19,1,4],['n',10,19,1,4],['k',2,22,12,2]],
 // a big wingback armchair in deep velvet, wide enough for two to squeeze in
 '!':[['k',3,0,10,1],['k',1,1,14,13],['R',4,1,8,1],['R',2,2,12,11],['r',4,2,8,10],['R',5,4,1,1],['R',10,4,1,1],['R',7,7,2,1],['R',5,10,1,1],['R',10,10,1,1],
  ['k',0,5,2,10],['R',1,6,1,8],['k',14,5,2,10],['R',14,6,1,8],
  ['k',0,12,4,9],['k',12,12,4,9],['r',1,13,2,7],['r',13,13,2,7],['p',1,13,2,1],['p',13,13,2,1],['R',1,18,2,2],['R',13,18,2,2],
  ['k',3,14,10,7],['r',4,15,8,3],['p',4,15,8,1],['R',4,18,8,2],
  ['k',1,20,14,2],['n',2,20,12,1],['k',2,22,2,2],['k',12,22,2,2],['N',2,22,1,1],['N',13,22,1,1]],
 c:[['k',0,9,16,12],['B',1,10,14,5],['b',1,10,14,1],['B',1,13,3,7],['B',12,13,3,7],['b',1,13,3,1],['b',12,13,3,1],['b',4,15,8,4],['B',8,15,1,4],['k',1,21,2,2],['k',13,21,2,2]],
 t:[['k',0,12,16,6],['n',1,13,14,4],['a',1,13,14,1],['N',1,16,14,1],['k',1,18,3,5],['k',12,18,3,5],['N',2,18,1,4],['N',13,18,1,4],['k',9,9,4,4],['w',10,10,2,2],['p',4,11,3,2]],
 b:[['k',1,1,14,22],['N',2,2,12,20],['n',2,8,12,1],['n',2,14,12,1],['n',2,20,12,2],
  ['p',3,3,2,5],['b',5,4,2,4],['y',7,3,1,5],['g',9,4,2,4],['w',11,3,2,5],['g',3,9,2,5],['p',5,10,1,4],['b',7,9,2,5],['a',10,11,3,3],['b',3,16,3,4],['y',7,15,2,5],['p',10,16,2,4],['g',12,15,1,5]],
 k:[['k',10,4,5,6],['s',11,5,3,4],['w',11,5,3,1],['k',0,8,16,15],['s',1,9,14,3],['w',1,9,14,1],['o',3,10,5,1],['n',1,12,14,9],['N',7,13,1,8],['y',5,16,1,2],['y',9,16,1,2],['N',1,21,14,1]],
 // a potted plant
 p:[['G',4,4,8,11],['G',2,7,12,7],['g',5,5,5,8],['g',3,8,4,4],['g',10,7,3,5],['G',7,2,2,3],['g',8,3,1,2],['G',6,9,1,3],['G',9,6,1,3],
  ['k',4,15,8,8],['n',5,16,6,6],['N',5,16,6,1],['a',6,18,1,3]],
 // a wooden chair, from the front
 h:[['k',3,4,10,9],['n',4,5,8,7],['N',4,8,8,1],['N',4,10,8,1],['k',2,13,12,4],['n',3,14,10,2],['a',3,14,10,1],['k',3,17,2,6],['k',11,17,2,6],['N',3,17,1,5],['N',11,17,1,5]],
 // a tall wardrobe, two doors
 o:[['k',1,0,14,23],['n',2,1,12,21],['a',2,1,12,1],['N',7,2,1,18],['N',3,3,3,7],['N',9,3,3,7],['N',3,12,3,7],['N',9,12,3,7],['y',5,10,1,2],['y',9,10,1,2],['N',2,20,12,2]],
 // a stone fireplace with a wooden mantel; the fire in it is drawn live, by flames()
 m:[['k',0,1,16,22],['s',1,2,14,20],['w',1,2,14,1],['n',0,7,16,2],['N',0,9,16,1],['k',3,11,10,11],['w',2,14,1,1],['w',13,17,1,1],['w',4,4,2,1],['w',10,5,2,1],['a',3,22,10,1],['n',4,19,8,2],['N',5,20,6,1]],
 v:[['k',5,1,1,3],['k',10,1,1,3],['k',1,4,14,11],['o',2,5,12,9],['q',3,6,4,2],['q',3,8,1,1],['k',7,15,2,2],['k',1,17,14,6],['n',2,18,12,4],['N',7,18,1,4],['y',4,20,1,1],['y',11,20,1,1]],
 // an upright piano: sheet music on the stand, black and white keys
 n:[['k',1,4,14,17],['N',2,5,12,15],['n',2,5,12,2],['w',6,8,4,3],['a',7,9,2,1],['k',1,12,14,1],['w',2,13,12,3],['k',3,13,1,2],['k',5,13,1,2],['k',8,13,1,2],['k',10,13,1,2],['k',12,13,1,2],['k',1,16,14,1],['n',3,17,10,3],['k',2,20,2,3],['k',12,20,2,3]],
 // a music box on a little stand, its lid open
 j:[['k',3,3,10,6],['N',4,4,8,4],['p',5,5,6,2],['k',2,8,12,7],['n',3,9,10,5],['a',3,9,10,1],['y',7,11,2,2],['N',3,13,10,1],['k',4,15,8,2],['n',5,15,6,1],['k',5,17,2,6],['k',9,17,2,6],['N',5,17,1,5],['N',9,17,1,5]],
 // a tall clock; its hands and pendulum move, drawn by clockFace()
 a:[['k',3,0,10,23],['n',4,1,8,21],['N',4,1,8,1],['k',4,2,8,8],['w',5,3,6,6],['k',4,11,8,1],['N',5,12,6,8],['N',4,21,8,1]],
 // a mailbox on a post; its flag is up while a letter waits, drawn by mailFlag()
 q:[['k',2,4,12,9],['b',3,5,10,7],['B',3,10,10,2],['a',3,5,10,1],['k',5,8,6,1],['k',6,13,4,10],['n',7,13,2,9],['N',7,13,2,1],['k',4,22,8,1]],
 // a bathtub on little gold feet
 A:[['s',12,7,2,5],['k',11,7,4,1],['k',0,11,16,10],['w',1,12,14,7],['a',1,17,14,2],['s',1,12,14,1],['b',2,13,12,2],['k',1,21,2,2],['k',13,21,2,2],['y',1,21,1,1],['y',14,21,1,1]],
 // a striped hammock between two posts
 H:[['k',0,6,2,17],['k',14,6,2,17],['N',0,6,1,16],['N',14,6,1,16],['a',2,9,1,4],['a',13,9,1,4],['k',2,12,12,5],['p',2,13,12,2],['p',3,15,10,1],['w',2,13,12,1],['y',4,14,1,2],['y',8,14,1,2],['y',11,14,1,2]],
 // wind chimes hanging from a post; the tubes swing, drawn by chimeTubes()
 C:[['k',1,2,3,21],['n',2,3,1,19],['k',1,2,15,3],['n',2,3,13,1],['k',0,21,5,2]],
 // a wooden sign on a post
 N:[['k',7,12,2,11],['n',7,12,1,10],['k',1,4,14,9],['n',2,5,12,7],['a',2,5,12,1],['N',3,7,10,1],['N',3,9,8,1]],
 // a gift box with a ribbon and a bow
 G:[['k',2,11,12,12],['p',3,12,10,10],['k',1,8,14,4],['p',2,9,12,2],['a',2,9,12,1],['y',7,9,2,13],['y',3,15,10,2],['k',4,4,8,5],['y',5,5,2,3],['y',9,5,2,3],['N',7,6,2,2]],
 // a market stall: a striped awning on two posts over a wooden counter with goods on it
 '6':[['k',1,1,14,8],['p',2,2,12,6],['w',3,2,2,6],['w',7,2,2,6],['w',11,2,2,6],['k',2,9,1,7],['k',13,9,1,7],['k',1,15,14,9],['n',2,16,12,7],['a',2,16,12,1],['N',2,19,12,1],['y',3,13,3,2],['p',7,13,2,2],['g',10,13,3,2]],
 // a sawmill: a little roofed shed over a bench with a round saw blade
 '4':[['k',1,6,14,5],['N',2,7,12,3],['n',2,7,12,1],['k',2,11,2,12],['k',12,11,2,12],['k',6,11,5,6],['s',7,12,3,4],['w',8,13,1,1],['k',3,17,10,3],['n',4,18,8,1],['N',4,20,1,3],['N',11,20,1,3]],
 // a quarry: a heap of rock with a cut block in front and a pick leaning on it
 '5':[['k',1,11,14,12],['s',2,12,12,10],['w',3,13,4,2],['w',9,15,3,1],['k',2,17,6,6],['w',3,18,4,4],['s',3,21,4,1],['N',11,5,1,12],['k',8,4,7,2],['s',9,4,5,1]],
 // a beehive: two straw-yellow boxes under a little roof, on legs, with a dark way in
 'I':[['k',2,9,12,13],['y',3,10,10,10],['N',3,13,10,1],['N',3,17,10,1],['a',3,10,10,1],['k',1,7,14,3],['n',2,8,12,1],['k',7,18,2,2],['k',3,21,2,2],['k',11,21,2,2]],
 // a bus stop: a pole with a round blue sign, and the timetable
 '@':[['k',2,12,3,12],['N',3,12,1,11],['k',11,12,3,12],['N',12,12,1,11],['k',0,1,16,13],['n',1,2,14,11],['N',1,12,14,1],
  ['w',2,3,4,6],['k',3,5,2,1],['k',3,7,2,1],['y',7,3,3,4],['w',11,4,3,6],['k',11,6,2,1],['p',3,3,1,1],['p',8,3,1,1],['p',12,4,1,1],['b',7,8,3,3]],
 'U':[['k',7,7,2,16],['s',7,8,1,14],['k',3,0,10,8],['b',4,1,8,6],['w',5,2,6,3],['b',6,3,4,1],['k',9,12,5,6],['w',10,13,3,4],['k',10,14,3,1],['k',2,22,12,1]],
 // a tent: a blue canvas triangle with a dark opening
 'D':tentArt(),
 // a campfire: a ring of stones round two logs; the fire is drawn live, by flames()
 K:[['k',1,18,14,5],['s',2,19,3,3],['s',6,20,4,2],['s',11,19,3,3],['k',3,15,10,3],['N',4,16,8,1],['n',4,15,8,1],['a',3,22,10,1]],
 // a snowman with a hat, a carrot nose and stick arms (built, not bought)
 X:[['k',3,12,10,11],['w',4,13,8,9],['a',4,20,8,2],['k',4,4,8,9],['w',5,5,6,7],['k',4,0,8,4],['k',3,4,10,1],['p',5,3,6,1],['k',6,7,1,1],['k',9,7,1,1],['y',7,9,3,1],['k',7,15,1,1],['k',7,18,1,1],['N',0,13,3,1],['N',13,12,3,1]],
 // a sandcastle with a little flag (built, not bought)
 Y:[['k',1,13,14,10],['a',2,14,12,8],['n',2,20,12,2],['k',2,8,5,6],['a',3,9,3,5],['k',9,8,5,6],['a',10,9,3,5],['k',5,6,6,8],['a',6,7,4,7],['k',7,11,2,3],['N',8,1,1,6],['p',9,1,3,2]]};
// An inner wall: the same shape as the other walls (bits: 1 left, 2 right, 4 above, 8 below joined), a plaster top and face.
function drawInner(c,X,Y,b,m){const L=b&1?0:1,R=b&2?16:15,D=b&8,U=b&4,r=(k,x,y,w,h)=>{c.fillStyle=P[k][m];c.fillRect(X+x,Y+y,w,h)};
 r('k',0,U?5:4,16,20);r('a',L,5,R-L,D?19:6);if(!U)r('w',L,5,R-L,1);if(L)r('w',L,5,1,D?19:6);
 if(!D){r('w',L,11,R-L,12);r('k',L,11,R-L,1);r('a',L,16,R-L,1);r('n',L,20,R-L,3);r('N',L,20,R-L,1)}}
const innerBits=i=>{const x=i%W,y=i/W|0,j=k=>G.o[k]=='i'||isWall(G.o[k]);return(x&&j(i-1)?1:0)|(x<W-1&&j(i+1)?2:0)|(y&&j(i-W)?4:0)|(y<H-1&&j(i+W)?8:0)};
function drawFurn(c,o,X,Y,m,b=0){if(o=='g'){drawRug(c,X,Y,b,m);return}for(const[k,x,y,w,h]of FURN_ART[o]){c.fillStyle=P[k][m];c.fillRect(X+x,Y+y,w,h)}}
// A rug lies flat on its tile and joins the rugs beside it (bits: 1 left, 2 right, 4 above, 8 below) into one carpet:
// a gold border and white fringe only on its outer edges.
function drawRug(c,X,Y,b,m){const r=(k,x,y,w,h)=>{c.fillStyle=P[k][m];c.fillRect(X+x,Y+y,w,h)};
 const L=b&1?0:1,R=b&2?16:15,U=b&4?8:9,D=b&8?24:23;
 r('p',L,U,R-L,D-U);
 if(!(b&4))r('y',L,U+2,R-L,1);if(!(b&8))r('y',L,D-3,R-L,1);if(!(b&1))r('y',L+2,U,1,D-U);if(!(b&2))r('y',R-3,U,1,D-U);
 r('a',7,15,2,2);r('y',6,16,1,1);r('y',9,15,1,1);
 if(!(b&1))for(let y=U+1;y<D-1;y+=2)r('w',0,y,1,1);if(!(b&2))for(let y=U+1;y<D-1;y+=2)r('w',15,y,1,1)}
const rugBits=i=>{const x=i%W,y=i/W|0,g=j=>G.o[j]=='g';return(x&&g(i-1)?1:0)|(x<W-1&&g(i+1)?2:0)|(y&&g(i-W)?4:0)|(y<H-1&&g(i+W)?8:0)};
// How far each built thing spreads colour. Crops: 0 1 2 dry, x y z the same stages watered, 3 ripe.
const REACH={U:1.5,E:1.5,I:1.5,6:1.5,4:1.5,5:1.5,9:4.5,D:1.5,K:1.5,X:1.5,Y:1.5,n:1.5,j:1.5,a:1.5,q:1.5,A:1.5,H:1.5,C:1.5,N:1.5,G:1.5,w:1.5,s:1.5,i:1.5,p:1.5,g:1.5,h:1.5,o:1.5,m:1.5,F:1.1,d:2.3,l:3.3,f:2.3,e:1.5,c:1.5,t:1.5,b:1.5,k:1.5,v:1.5,0:1.5,1:1.5,2:1.5,3:1.5,x:1.5,y:1.5,z:1.5,'!':1.5,'*':1.5,'@':1.5};
const WET={0:'x',1:'y',2:'z'},GROW={x:'1',y:'2',z:'3'};
const RES=['wood','stone','seed','food','coin','egg','milk','wool','apple','honey'];
// The goods that are not building materials are drawn as a few rectangles, so they take no room on the sprite sheet.
const GOODS_ART={coin:[['k',4,2,8,12],['k',2,4,12,8],['k',3,3,10,10],['y',4,3,8,10],['y',3,4,10,8],['a',5,4,2,2],['N',7,6,2,5],['N',6,6,4,1],['N',6,10,4,1]],
 egg:[['k',5,2,6,12],['k',4,4,8,9],['k',3,6,10,6],['w',5,3,6,10],['w',4,5,8,7],['a',5,10,6,2]],
 milk:[['k',5,1,6,3],['k',4,3,8,12],['s',6,2,4,1],['w',5,4,6,10],['b',5,8,6,3]],
 wool:[['k',2,4,12,9],['k',3,3,10,11],['w',3,4,10,9],['w',4,3,8,11],['a',4,6,3,1],['a',8,8,4,1],['a',5,10,3,1]],
 apple:[['N',8,1,1,3],['g',9,1,3,2],['k',3,4,10,10],['k',4,3,8,12],['p',4,4,8,10],['p',3,5,10,8],['w',5,6,2,2]],
 honey:[['n',4,2,8,3],['k',4,5,8,10],['k',3,6,10,8],['y',4,6,8,8],['a',5,7,2,3]]};
const goodsArt=(c,k,x,y,m=0)=>{for(const[col,a,b,w,h]of GOODS_ART[k]){c.fillStyle=P[col][m];c.fillRect(x+a,y+b,w,h)}};
const FARM_GOODS=['egg','milk','wool','apple','honey'];
const costText=i=>Object.entries(i.cost).map(([k,v])=>v+' '+k).join(', ');
const PC=['#ef5d78','#f7c948','#6db1f5','#62c462'];
const MAXH=5,ROOF_AT=4;          // walls stack up to 5 high; a roof needs walls at least 4 high
const isWall=o=>o=='w'||o=='s',edgeOf=o=>o=='w'||o=='s'||o=='d';
const ht=i=>isWall(G.o[i])?Math.max(1,G.h[i]|0):0;
const LOVE_KEY=['KeyE','KeyL'],KISS_AT=10,ASK_T=10,LOVE_NEAR=30;
const LOVE_ACTS=['Hold hands','Hug','Kiss'],LOVE_PTS=[1,3,5];
// Two players can share a bed once they have more love than SLEEP_AT; a cheeky spank, with no asking, once they have more than SPANK_AT.
const SLEEP_AT=100,SPANK_AT=150;
// Pillow talk: in bed, the two of you take turns. One picks a question from three, the other picks one of three answers.
// Each of you answers three, and then you fall asleep. Six questions a night, from eighteen on offer.
// The full list (over a thousand) is in pillow.txt, one line each (question|answer|answer|answer), kept as plain lines
// and only split when shown. It is fetched the first time anyone gets into a bed, so it costs
// nothing until then; each night offers the next eighteen. These few are the fallback if it cannot be fetched.
const PILLOW_EACH=3,PILLOW_STEPS=PILLOW_EACH*2*2,PILLOW_NIGHT=PILLOW_EACH*2*3;
let PILLOW=[
 ['What did you first notice about me?',['Your smile, that very first morning.','How you never gave up on a grey patch of ground.','Honestly? That you took all the wood.']],
 ['If the whole island were ours, where would you take me?',['The beach at sunset, just the two of us.','Anywhere, as long as you hold my hand.','Up the mountain, to count the stars.']],
 ['Do you remember our first hug?',['I think about it more than I say.','You were so warm. I did not want to let go.','Of course. You stepped on my foot.']],
 ['What colour would you paint me?',['Gold, like the lamps at night.','The pink of the sky in the morning.','Every colour this island has.']],
 ['Are you happy here, with me?',['Happier than I have ever been.','More every single day.','Ask me again in the morning. Still yes.']],
 ['If I had to leave, would you come with me?',['On the very first boat.','I would fly the plane myself.','You are not going anywhere without me.']],
 ['What is your favourite thing we have built?',['This little room, right now.','The garden. It grows like we do.','Us.']],
 ['Can I tell you a secret?',['Always. I will keep it safe.','Only if I can tell you one back.','I think I already know. Me too.']],
 ['What do you dream about?',['A house by the sea, with you in it.','The whole island in colour, and you laughing.','Mostly you. Sometimes boats.']],
 ['Will you stay till morning?',['Till every morning.','I am right here.','Only if you share the blanket.']],
 ['Can you hear the sea?',['It sounds like it is singing for us.','I can only hear your heart.','It is saying goodnight.']],
 ['What made you smile today?',['You did. Lots of times.','When you said my name.','The way you are looking at me now.']],
 ['Do you think the stars can see us?',['I hope they are jealous.','Only the brave ones.','Let them look. I am not hiding you.']],
 ['What would you wish for, right now?',['This moment, a little longer.','Nothing. I have it already.','A bigger bed. Joking. Mostly.']],
 ['When did you know you liked me?',['The first time you shared your crops.','When you came back for me in the boat.','I am still finding out how much.']],
 ['Will you hold my hand while I fall asleep?',['I was hoping you would ask.','I will not let go all night.','Both hands, if you like.']],
 ['What do you love most about this island?',['That I found you on it.','Quiet nights, like this one.','How it gets brighter, the longer we stay.']],
 ['Say something sweet to me.',['Goodnight, my favourite person.','You make the grey go away.','I would cross every sea for you.']]];

// ---------- world ----------
const DAY=240,DUSK=150,NIGHT=165,DAWN=230; // seconds
// Inside the town buildings the clock runs IN_SLOW times slower, so there is time to enjoy them: outside an hour of
// the day takes 10 seconds, inside one takes a minute. Only while everyone playing is in a building (any town building;
// houses do not count), so nobody outside is slowed down. Every device works it out the same way, from where everyone is.
const IN_SLOW=6,clockRate=()=>{const on=G.p.filter(p=>p.on);return on.length&&on.every(p=>inRoom(p))?1/IN_SLOW:1};let slowWas=false;
let G,tint=new Float32Array(N),goal=new Uint8Array(N),hp={},bits=[],folk=[],foes=[],mine=[0,1],B=null,
 started=false,now=0,sayT=0,lastSay=null,shown=-1,foeId=1,
 hands=[],asks=[],askIn={},fx=[],pick=null,cool={},flash=0,wxWas='',revealed=new Set(),houseSet=new Set(),revKey='',camX=0,camY=0,camSnap=true,lamps=[],signals=[],homes=0,colourPct=0,town=[],townId=0,townT=0,tideWas=false;
const at=(x,y)=>y*W+x,inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const isNight=()=>G.t>=NIGHT&&G.t<DAWN;
const guest=()=>net.role=='guest';
// A new island for level lv: the building land on the left, empty, and across a strip of sea on the right,
// the raw materials island, where the trees and rocks grow. A boat goes between them.
// The raw materials island is a wobbly oval, tall rather than wide, as the map ends just past it: twice the land it had
// at first. 0 sea, 1 shore, 2 grass.
const isleAt=(x,y,ph,sand)=>{const dx=(x-87.3)/7.5,dy=(y-ISLE_Y)/ISLE_R,t=Math.atan2(dy,dx),e=Math.hypot(dx,dy)+.07*Math.sin(3*t+ph)+.05*Math.sin(5*t+ph*1.7);
 return x<=SEA1||x>=W-1||e>.98?0:e>sand?1:2};
// A tree or rock, or nothing, for a new grass tile of the raw materials island.
const wild=(L,x)=>{if(x<MZ)return'';const r=Math.random();return r<L.wood?'T':r<L.wood+L.rock?'R':''};
function fresh(lv=0){
 const L=LEVELS[lv],g=[],o=[],a=Math.random()*6,b=Math.random()*6,c=Math.random()*6,sand=L.sand||.83;
 // The east coast of the building land wiggles a little, so it does not look ruled with a pencil.
 const coast=y=>SEA0-1-Math.round(1+Math.sin(y*.45+a)+Math.sin(y*.17+c)*.8);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let k;
  if(x<SEA0)k=x>coast(y)?0:x>coast(y)-SHORE[lv]||x==0||y==0||y==H-1?1:2;
  else k=isleAt(x,y,b,sand);
  g.push(k);
  o.push(k==2?wild(L,x):'');
 }
 for(let n=0,tries=0;n<10&&tries<800;tries++){const i=rnd(N);if(g[i]==2&&i%W>=MZ&&o[i]!='B'){o[i]='B';n++}}
 // The cold island starts with two lamps by the landing, so nobody freezes on the first day.
 if(lv==5)for(const x of[TOWN_X-3,TOWN_X+3])o[at(x,MID-2)]='l';
 return{veh:[],bld:[],mb:{},g,o,fl:Array(N).fill(0),h:Array(N).fill(0),rf:Array(N).fill(0),inv:Object.fromEntries(RES.map(k=>[k,0])),tools:0,paint:{},prod:{},glint:[],farm:[],got:{},bus:false,fit:[0,0,0,0],wr:1,cnt:{},ach:{},won:false,step:0,p:[{on:true},{}],
  lvl:lv,isle2:1,top:0,maps:{},beat:[],tired:[],pals:[],boat:null,sleep:[],rs:Array(N).fill(0),notes:{},things:{},mail:0,req:null,kids:[]};
}
const SEA0=70,SEA1=78; // the strip of sea between the two islands, always open water, and never built on
const list=(v,ok)=>Array.isArray(v)&&v.length==N&&v.every(ok)?v:Array(N).fill(0);
// Saves from before: one screen wide (24x15), then two islands side by side (48x15). The building land of an old save
// is set down in the middle of the new, much bigger building land, houses and all; everything around it is new.
const OLD_SIZES=[24*15,48*15],OLD_W=[24,48],OX=TOWN_X-11,OY=MID-7;
const valid=s=>s&&Array.isArray(s.g)&&(s.g.length==N||s.g.length==OLD_N||OLD_SIZES.includes(s.g.length))&&s.o?.length==s.g.length&&s.fl?.length==s.g.length&&s.inv&&s.p?.length>=2;
function regrid(s,lv){
 const ow=OLD_W[OLD_SIZES.indexOf(s.g.length)];if(!ow)return s;
 const f=fresh(lv),old=(k,i)=>s[k]?.[i];
 for(let y=0;y<15;y++)for(let x=0;x<24;x++){const i=y*ow+x,j=at(x+OX,y+OY),o=old('o',i)||'';
  f.o[j]=o&&!'TRBS'.includes(o)?o:'';f.fl[j]=old('fl',i)|0;f.h[j]=old('h',i)|0;f.rf[j]=old('rf',i)|0;f.g[j]=old('g',i)==1&&!f.fl[j]?1:2}
 for(const k of['g','o','fl','h','rf','rs','mb'])s[k]=f[k];
 for(const p of s.p||[])if(typeof p?.x=='number'&&typeof p?.y=='number'){p.x+=OX*T;p.y+=OY*T}
 for(const q of s.pals||[])if(typeof q?.x=='number'&&typeof q?.y=='number'){q.x+=OX*T;q.y+=OY*T}
 s.boat=null;return s;
}
// An island from before the building land was doubled (96x45) grows south to 96x90, once. Everything already there keeps
// its place (a tile keeps its number), the new rows come from a new island, and the old south coast becomes land where
// nothing stands on it. The raw materials island grows to the new, taller outline.
function taller(s,lv){if(s.g?.length!=OLD_N)return s;const f=fresh(lv);
 for(const k of['g','o','fl','h','rf','rs'])s[k]=[...(Array.isArray(s[k])&&s[k].length==OLD_N?s[k]:Array(OLD_N).fill(k=='o'?'':0)),...f[k].slice(OLD_N)];
 for(let x=0;x<SEA0;x++){const i=at(x,OLD_H-1);if(s.g[i]==1&&f.g[i]==2&&!s.fl[i]&&!s.o[i])s.g[i]=2}
 bigIsle(s,lv);return s}
// An island from before the raw materials island was doubled grows to the new size, once. Sea becomes shore or grass
// and shore becomes grass where the new outline says so; nothing already there is taken away or moved, and a bridge
// or anything else on the water stays as it is. New grass gets trees and rocks like a new island.
function bigIsle(s,lv){const L=LEVELS[lv]||LEVELS[0],ph=Math.random()*6,sand=L.sand||.83;
 for(let y=0;y<H;y++)for(let x=SEA1+1;x<W;x++){const i=at(x,y),k=isleAt(x,y,ph,sand),was=s.g[i];
  if(k<=was||s.fl[i]||!was&&s.o[i])continue;s.g[i]=k;if(k==2&&!s.o[i])s.o[i]=wild(L,x)}}
// Raw materials belong on the island across the sea. Any left on the building island, from older saves, are cleared.
const tidy=s=>{for(let i=0;i<N;i++)if(i%W<ZONE&&'TRBS'.includes(s.o[i]||'-'))s.o[i]=''};
// Fill in whatever an older save did not have yet.
function upgrade(s){
 const lv0=Number.isInteger(s.lvl)&&s.lvl>=0&&s.lvl<=LAST?s.lvl:0;regrid(s,lv0);taller(s,lv0);
 tidy(s);if(!s.isle2){bigIsle(s,lv0);s.isle2=1}
 if(!s.day)s.won=false;
 s.day??=1;s.t??=0;s.pals??=[];s.fed??={};s.harvest??=0;for(const k of RES)s.inv[k]=Math.max(0,+s.inv[k]||0);
 s.tools=Number.isInteger(s.tools)?s.tools&7:0;s.paint=okPaint(s.paint);s.prod=okProd(s.prod);s.glint=okGlint(s.glint);s.farm=okFarm(s.farm);s.got=okGot(s.got);s.bus=!!s.bus;s.fit=okFit(s.fit);s.wr=Number.isInteger(s.wr)?(s.wr|1)&127:1;s.mb=okMb(s.mb);s.cnt=okCnt(s.cnt);s.ach=okAch(s.ach);s.jobs=okJobs(s.jobs);s.prodT=Number.isFinite(s.prodT)?s.prodT:Date.now();
 s.h=list(s.h,v=>v>=0&&v<=MAXH);s.rf=list(s.rf,v=>v>=0&&v<=MAXH);s.rs=list(s.rs,v=>v>=0&&v<=3);
 if(!WXK.includes(s.wx?.k))s.wx={k:'clear',t:60};s.wx.t=+s.wx.t||60;
 if(!s.love||typeof s.love!='object')s.love={};
 // The cosy things: meals cooked, peaceful nights, notes on tables, the memory book, and who owns which pet.
 s.meal=Number.isInteger(s.meal)&&s.meal>=0?Math.min(MEAL_MAX,s.meal):0;s.peace=!!s.peace;s.notes=okNotes(s.notes);s.book=okBook(s.book);s.things=okThings(s.things);s.mail=Number.isInteger(s.mail)?s.mail:0;s.req=okReq(s.req);s.veh=okVeh(s.veh);s.bld=okBld(s.bld);s.us=okUs(s.us);s.kids=okKids(s.kids);s.fav=s.fav&&Number.isInteger(s.fav.d)&&Number.isInteger(s.fav.m)?{d:s.fav.d,m:s.fav.m}:{d:0,m:0};s.hol=typeof s.hol=="string"?s.hol.slice(0,40):"";if(!/^\d{4}-\d\d-\d\d$/.test(s.born||""))s.born=ymd(new Date());
 if(!s.seen||typeof s.seen!='object'||Array.isArray(s.seen))s.seen={};
 if(!Array.isArray(s.pals))s.pals=[];s.pals=s.pals.filter(q=>q&&typeof q=='object'&&FOES[q.kind]);for(const q of s.pals){q.own=Number.isInteger(q.own)&&q.own>=0&&q.own<4?q.own:-1;q.nm=typeof q.nm=='string'?clean(q.nm,PET_NAME):''}
 s.lvl=Number.isInteger(s.lvl)&&s.lvl>=0&&s.lvl<=LAST?s.lvl:0;
 // An island won before there were levels counts as the first level done.
 s.top=Number.isInteger(s.top)&&s.top>=0&&s.top<=LAST?s.top:s.won?1:0;
 if(!s.maps||typeof s.maps!='object')s.maps={};for(const k in s.maps)if(!(k>=0&&k<=LAST&&k!=s.lvl&&unpack(s.maps[k],+k)))delete s.maps[k];
 s.beat=slots(s.beat);s.tired=slots(s.tired);s.boat=okBoat(s.boat);s.sleep=[];
 for(let i=0;i<4;i++){const p=s.p[i]??={};p.x??=TOWN_X*T+8+i*16;p.y??=MID*T+14;p.dir??=0;p.it=(p.it|0)%ITEMS.length;p.on=i<2&&!!p.on;p.walk=false;p.swing=0;p.no=0;p.cold=0;p.bi=-1;p.rin=false;p.work=0;p.buzz=0;p.emoT=0;p.inB=false;p.zz=false;p.pose=0;p.kite=false}
 s.sleep=[];
 return s;
}
// Which wooden-floor tiles are marble: {tile: 1}.
const okMb=v=>{const o={};if(v&&typeof v=='object'&&!Array.isArray(v))for(const k in v)if(/^\d+$/.test(k)&&+k<N)o[k]=Number.isInteger(v[k])&&v[k]>1&&v[k]<=CARPETS.length+1?v[k]:1;return o};
const slots=v=>Array.isArray(v)?[...new Set(v.filter(n=>Number.isInteger(n)&&n>=0&&n<4))]:[];
// The levels you are not on are kept as short strings, a few kilobytes each.
const okBoat=b=>b&&num_(b.x,0,W*T)&&num_(b.y,0,H*T)?{x:+b.x,y:+b.y,by:[]}:null,num_=(v,a,b)=>typeof v=='number'&&v>=a&&v<=b;
const pack=s=>({i2:1,pa:s.paint||{},pd:s.prod||{},gl:s.glint||[],pt:s.prodT,fm:s.farm||[],gt:s.got||{},bs:s.bus?1:0,boat:s.boat&&{x:s.boat.x|0,y:s.boat.y|0},g:s.g.join(''),o:s.o.map(o=>o||'.').join(''),fl:s.fl.map((v,i)=>v==1&&s.mb?.[i]?String.fromCharCode(96+s.mb[i]):v).join(''),h:s.h.join(''),rf:s.rf.join(''),rs:(s.rs||[]).some(Boolean)?s.rs.join(''):'',won:!!s.won,beat:s.beat,pals:s.pals.map(f=>f.kind),nt:s.notes||{},th:s.things||{},ve:(s.veh||[]).map(v=>[v.k,v.lx!=null&&v.by>=0?v.lx|0:v.x|0,v.ly!=null&&v.by>=0?v.ly|0:v.y|0,v.d,v.c]),bd:(s.bld||[]).map(b=>[b.k,b.x,b.y,b.d|0])});
function unpack(m,lv=0){
 const n=typeof m?.g=='string'?m.g.length:0;if(n!=N&&n!=OLD_N&&!OLD_SIZES.includes(n))return null;const keep=n==N||n==OLD_N;
 const str=(v,ok)=>typeof v=='string'&&v.length==n&&[...v].every(ok);
 if(!m||!str(m.g,c=>'012'.includes(c))||!str(m.o,c=>c=='.'||CODES.includes(c))||!str(m.fl,c=>'0123456789abcdefghijk'.includes(c))||!str(m.h,c=>c>='0'&&c<='5')||!str(m.rf,c=>c>='0'&&c<='5'))return null;
 const u={boat:okBoat(m.boat),g:[...m.g].map(Number),o:[...m.o].map(c=>c=='.'?'':c),fl:[...m.fl].map(c=>c>='a'?1:+c),mb:keep?okMb(Object.fromEntries([...m.fl].flatMap((c,i)=>c>='a'?[[i,c.charCodeAt(0)-96]]:[]))):{},h:[...m.h].map(Number),rf:[...m.rf].map(Number),rs:str(m.rs,c=>c>='0'&&c<='3')?[...m.rs].map(Number):Array(n).fill(0),won:!!m.won,beat:slots(m.beat),notes:keep?okNotes(m.nt):{},things:keep?okThings(m.th):{},veh:keep?okVeh(m.ve):[],bld:keep?okBld(m.bd):[],paint:keep?okPaint(m.pa):{},prod:keep?okProd(m.pd):{},glint:keep?okGlint(m.gl):[],farm:keep?okFarm(m.fm):[],got:keep?okGot(m.gt):{},bus:keep&&!!m.bs,prodT:Number.isFinite(m.pt)?m.pt:Date.now(),
  pals:(Array.isArray(m.pals)?m.pals:[]).filter(k=>FOES[k]&&k!='boss').slice(0,8).map(kind=>({kind,x:cx8(at(TOWN_X,MID)),y:cy8(at(TOWN_X,MID))}))};
 return n==N?u:keep?taller(u,lv):regrid(u,lv);
}
function load(s){
 s=grids(s);G=upgrade(valid(s)?s:fresh());town=[];setLevel(G.lvl);hp={};bits=[];folk=[];foes=[];B=null;closeSay();
 hands=[];asks=[];askIn={};fx=[];cool={};closePick();wxWas=G.wx.k;fishing={};star=null;steps=[];rainbowAt=-99;signShown=-1;puddleW=0;campAt=-1;roomShown=-1;peaceUI();
 rooms(true);recolour();if(boatStuck())resetBoat();for(let i=0;i<N;i++)tint[i]=goal[i];repaintAll();camSnap=true;hud();
}
const save=()=>{if(net.home)return;try{const m=pack(G);localStorage.setItem(KEY,JSON.stringify({...G,mb:undefined,g:m.g,o:m.o,fl:m.fl,h:m.h,rf:m.rf,rs:m.rs,p:G.p.map((p,i)=>({...p,on:!i||(!net.role&&i<2&&p.on)}))}))}catch{}};
// A save with its map as strings gets its arrays back.
function grids(s){if(typeof s?.g!='string')return s;const u=unpack(s,s.lvl|0);if(!u)return null;for(const k of['g','o','fl','h','rf','rs','mb'])s[k]=u[k];return s}
// Paint this level's colours, trees and boss into the sprite sheet.
function setLevel(lv){
 if(lv==LV&&setLevel.done)return;setLevel.done=1;LV=lv;setPalette(lv);for(const s of byLevel)paintSprite(s);tallWalls.clear();repaintAll();
 setText('lvl',(lv+1)+'. '+LEVELS[lv].name);
}
// Piers: one on the east shore of the building land, one on the west shore of the raw materials island, both in
// the middle row. The boat waits at a pier. The aeroplane parks on the west of the building land once a level is done.
// Only water joined to the open sea between the islands counts, so the boat is never put in a pond, an inlet or on a
// bridge it cannot get out of. Each pier is the open water next to free land, as near the middle row as there is.
let docks=[-1,-1],strip=-1,sea=new Uint8Array(N);
function findDocks(){
 docks=[-1,-1];strip=-1;sea=new Uint8Array(N);const q=[],open=i=>G.g[i]==0&&!G.fl[i];
 for(let y=0;y<H;y++)for(let x=SEA0;x<=SEA1;x++){const i=at(x,y);if(open(i)){sea[i]=1;q.push(i)}}
 while(q.length){const i=q.pop(),X=i%W,Y=i/W|0;for(const[dx,dy]of DIR){const x=X+dx,y=Y+dy;if(!inside(x,y))continue;const j=at(x,y);if(!sea[j]&&open(j)){sea[j]=1;q.push(j)}}}
 const pier=(side,from,to)=>{let best=-1,score=1e9;for(let y=0;y<H;y++)for(let x=from;x<=to;x++){const i=at(x,y),lx=x+side;
   if(!sea[i]||!inside(lx,y)||!(G.g[at(lx,y)]||G.fl[at(lx,y)])||blocked(lx,y))continue;const k=Math.abs(y-MID)*3+Math.abs(x-(side<0?SEA0:SEA1));if(k<score){score=k;best=i}}return best};
 docks=[pier(-1,1,SEA1),pier(1,SEA0,W-2)];
 for(let x=1;x<ZONE-2;x++)if(G.g[at(x,MID)]==2&&G.g[at(x+1,MID)]==2){strip=at(x,MID);break}
}
const resetBoat=()=>{findDocks();const d=docks[0]>=0?docks[0]:at(SEA0+1,MID);G.boat={x:cx8(d),y:cy8(d),by:[]}};
// A boat saved somewhere it cannot sail from goes back to the pier.
const boatStuck=()=>{if(!G.boat)return true;const[x,y]=boatAt();return !sea[at(Math.floor(x/T),Math.floor((y-3)/T))]||!sails(x,y)};
// The tiles the boat covers: nothing can be built there.
const boatOn=i=>{if(!G.boat)return false;const[x,y]=boatAt(),X=i%W*T,Y=(i/W|0)*T;return x+6>X&&x-6<X+T&&y>Y&&y-8<Y+T};
const deepSea=i=>i%W>=SEA0&&i%W<=SEA1&&!G.g[i];

// ---------- the boat ----------
// Whoever gets in first steers: the player becomes the boat. Anyone else who gets in rides along.
// Hit next to land to get off; when the one steering gets off, everyone does. Nobody can be left stranded:
// hitting the water at an empty pier calls the boat back across.
// Where the boat is: with the one steering, once they are in it, or else where it was left.
const boatAt=()=>{const b=G.boat,d=b.by.length&&G.p[b.by[0]]?.on?G.p[b.by[0]]:null;return d&&sails(d.x,d.y)?[d.x,d.y]:[b.x,b.y]};
const inBoat=w=>G.boat?.by.includes(w);
const water=(x,y)=>{if(!inside(x,y))return false;const i=at(x,y);return G.g[i]==0&&!G.fl[i]};
// The boat is a 12x8 box on the water.
const sails=(x,y)=>{for(const X of[x-6,x+5.9])for(const Y of[y-8,y-.1])if(!water(Math.floor(X/T),Math.floor(Y/T)))return false;return true};
// Where someone getting off the boat stands: the nearest free land next to it, a different spot for each.
function landing(w){
 const[bx,by]=boatAt(),X=Math.floor(bx/T),Y=Math.floor((by-3)/T),opts=[];
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const x=X+dx,y=Y+dy;if(!inside(x,y)||blocked(x,y))continue;const px=x*T+8,py=y*T+14;
  if(free(px,py))opts.push([Math.hypot(px-bx,py-by),px,py])}
 opts.sort((a,b)=>a[0]-b[0]);const o=opts[Math.min(opts.length-1,G.boat.by.indexOf(w)<0?0:G.boat.by.indexOf(w))];return o?[o[1],o[2]]:null;
}
// These run on the device that owns the island.
function boatAct(w,act,which){
 const b=G.boat,p=G.p[w];if(!b||!p?.on)return;
 if(act==1){if(b.by.includes(w)||b.by.length>=4)return;const[bx,by]=boatAt();if(Math.hypot(p.x-bx,p.y-by)>34)return;
  b.by.push(w);beep(330,.06);if(b.by.length==1)talk('The boat','You are steering. Hit next to land to get off.',w);else talk('The boat','Player '+(b.by[0]+1)+' is steering. Hit next to land to get off.',w);hud();return}
 if(act==2){if(!b.by.includes(w))return;if(!landing(w)){talk('The boat','Steer next to land to get off.',w);return}
  if(b.by[0]==w){const[bx,by]=boatAt();b.x=bx;b.y=by;b.by=[]}else b.by=b.by.filter(s=>s!=w);beep(260,.06);hud();return}
 if(act==3){const d=docks[which];if(d<0||b.by.length)return;const[bx,by]=boatAt();if(Math.hypot(bx-cx8(d),by-cy8(d))<20)return;
  b.x=cx8(d);b.y=cy8(d);tune([523,659]);talk('The boat','The boat comes back across to you.',w);hud()}
}
// Someone who leaves the game leaves the boat too. If they were steering, it stays where it is.
function dropFromBoat(w){G.sleep=G.sleep.filter(z=>z[0]!=w&&z[1]!=w);const b=G.boat;if(!b?.by.includes(w))return;if(b.by[0]==w){const[bx,by]=boatAt();b.x=bx;b.y=by;b.by=[]}else b.by=b.by.filter(s=>s!=w)}
function useBoat(p,w,act,which=0){guest()?send('k',p,act,which):boatAct(w,act,which)}
// The players here: steering moves the boat; riding keeps you in it; getting in or out puts you in the right place.
let boatCheck=0;
function boatTick(dt){
 if(!G.boat)return;
 if((boatCheck-=dt)<=0){boatCheck=1;findDocks();
  if(!guest()&&boatStuck()){const by=G.boat.by.filter(w=>G.p[w]?.on);resetBoat();G.boat.by=by;delete G.boat.dx;hud()}}
 for(const w of mine){const p=G.p[w];if(!p?.on)continue;const inb=inBoat(w);
  if(inb&&!p.inB){const[bx,by]=G.boat.by[0]==w?[G.boat.x,G.boat.y]:boatAt();p.x=p.tx=bx;p.y=p.ty=by}
  // Steering a boat that was moved back to its pier: you go with it.
  if(inb&&G.boat.by[0]==w&&!sails(p.x,p.y)){p.x=p.tx=G.boat.x;p.y=p.ty=G.boat.y}
  if(!inb&&p.inB){const l=landing(w);if(l){p.x=l[0];p.y=l[1]}else home(p);p.tx=p.x;p.ty=p.y}
  p.inB=inb}
 // Everyone else's idea of who is where, for drawing.
 for(let w=0;w<4;w++)if(!mine.includes(w))G.p[w].inB=inBoat(w);
 const b=G.boat,[tx,ty]=boatAt();b.dx??=tx;b.dy??=ty;
 if(b.by.length&&G.p[b.by[0]].on){b.dx=tx;b.dy=ty}else{const k=Math.min(1,dt*3);b.dx+=(tx-b.dx)*k;b.dy+=(ty-b.dy)*k}
 for(const w of b.by)if(w!=b.by[0]&&mine.includes(w)&&G.p[w].on){G.p[w].x=b.dx;G.p[w].y=b.dy}
}

// ---------- the aeroplane ----------
// Once a level is done, a plane lands on the west of the building land. Everyone has to be next to it to fly.
// The level you leave is packed away; the one you fly to is unpacked, or made new if nobody has been there yet.
// The chest and love points come along.
const planeHere=()=>G.top>0&&strip>=0&&!!G.plane;
const planeXY=()=>[strip%W*T+16,(strip/W|0)*T+12];
const atPlane=p=>{const[x,y]=planeXY();return Math.hypot(p.x-x,p.y-y)<60};
// The plane only comes when someone calls it (N, or the Plane button), so it is not parked over whatever is built on the west side.
// It lands, waits for everyone, and flies off again once it has dropped them on the next island, or when sent away.
const planeWho=()=>mine.find(w=>G.p[w]?.on)??mine[0];
function callPlane(w){
 if(!(G.top>0)){talk('The plane','There is no plane yet. Once this island\'s creature is calm for good, one comes when you call.',w);return}
 if(guest()){send('v',G.p[w],255);return}
 if(!G.plane&&strip<0){talk('The plane','There is nowhere on the west side for the plane to land. Keep some grass free there.',w);return}
 G.plane=!G.plane;
 if(G.plane){tune([523,659,784]);talk('The plane','The plane has landed on the west side of the island. Go to it together and press the use key to choose where to fly. N sends it away.',w)}
 else{if(pick?.plane)closePick();beep(392,.08);beep(330,.1,.1);talk('The plane','The plane has flown off. Press N to call it back.',w)}
 hud();save()}
function planeUI(){const b=$('planebtn');if(!b)return;b.hidden=!(G?.top>0);b.textContent=G?.plane?'Plane away':'Call plane'}
function fly(w,lv){
 if(!planeHere()||!(lv>=0&&lv<=G.top))return;
 const away=G.p.map((p,i)=>i).filter(i=>G.p[i].on&&!atPlane(G.p[i]));
 if(away.length){talk('The plane','Everyone has to be at the plane to fly. Still to come: player '+away.map(i=>i+1).join(' and ')+'.',w);return}
 if(B||foes.some(f=>f.by>=0)){talk('The plane','Not while someone is facing a creature.',w);return}
 if(lv==G.lvl){talk('The plane','You are already here.',w);return}
 G.maps[G.lvl]=pack(G);
 const pm=G.maps[lv],m=unpack(pm,lv)||fresh(lv);if(pm&&!pm.i2)bigIsle(m,lv);delete G.maps[lv];tidy(m);
 for(const k of['g','o','fl','h','rf','rs','mb','won','beat','pals','boat','notes','things','veh','bld','paint','prod','glint','prodT','farm','got','bus'])G[k]=m[k]||(k=='bus'?false:k=='notes'||k=='things'||k=='paint'||k=='prod'||k=='got'||k=='mb'?{}:k=='veh'||k=='bld'||k=='glint'||k=='farm'?[]:m[k]);for(const p of G.p)if(p.pose>=6)p.pose=0;parkedNow();
 G.lvl=lv;G.req=null;G.tired=[];G.sleep=[];setLevel(lv);for(const k of G.kids){k.st=null;k.x=null;k.spot=null}
 hp={};folk=[];foes=[];town=[];hands=[];fx=[];closePick();newWeather();wxWas=G.wx.k;
 rooms(true);recolour();if(boatStuck())resetBoat();G.boat.by=[];for(let i=0;i<N;i++)tint[i]=goal[i];repaintAll();
 // Everyone steps out next to the plane.
 const[px,py]=planeXY();
 G.p.forEach((p,i)=>{if(!p.on)return;p.cold=0;p.inB=false;p.bi=-1;p.rin=false;const x=px-12+i*8,y=py+16;if(free(x,y)){p.x=x;p.y=y}else home(p);p.tx=p.x;p.ty=p.y;p.jump=true});
 camSnap=true;if(typeof net!='undefined')net.tiles=null;G.plane=false; // it drops everyone off and flies away
 tune([392,523,659,784]);talk(LEVELS[lv].name,(m.won?'Back again. ':'Level '+(lv+1)+'. ')+LEVELS[lv].hi);hud();save();
}

// ---------- seasons and weather ----------
// A season lasts three days. The weather changes by itself every minute or two, picked by the season.
const SEASONS=['Spring','Summer','Autumn','Winter'],SEASON_DAYS=3;
const season=()=>Math.floor((G.day-1)/SEASON_DAYS)%4;
const WX={clear:'Clear',rain:'Rain',storm:'Storm',snow:'Snow',fog:'Fog',wind:'Windy'},WXK=Object.keys(WX);
const WXODDS=[{clear:4,rain:3,wind:2,fog:1},{clear:6,rain:1,storm:2,wind:1},{clear:3,rain:2,wind:3,fog:2},{clear:2,snow:5,fog:2,wind:1}];
const WXSAY={clear:'The sky clears.',rain:'It starts to rain. Rain waters the crops for you.',storm:'A storm rolls in off the sea.',snow:'Snow starts to fall.',fog:'Fog drifts in from the water.',wind:'The wind picks up.'};
const SEASONSAY=['Spring is here. Everything wants to grow.','Summer. Long warm days, and the odd storm.','Autumn. The wind is full of leaves.','Winter. Crops grow slowly in the cold.'];
// The first island follows the seasons. The others have weather of their own.
function newWeather(){
 const odds=LV?LEVELS[LV].wx:WXODDS[season()];let r=Math.random()*Object.values(odds).reduce((a,b)=>a+b,0),k='clear';
 for(const[n,v]of Object.entries(odds))if((r-=v)<0){k=n;break}
 G.wx={k,t:60+Math.random()*90};
}
const wet=()=>G.wx.k=='rain'||G.wx.k=='storm';
const solidObj=q=>q&&!'fdS0123xyzg'.includes(q);
// On the beach, the tide covers the sand at midday. Floors stay dry.
const TIDE_IN=70,TIDE_OUT=120,tideUp=()=>LV==1&&G.t>=TIDE_IN&&G.t<TIDE_OUT;
const ground_=i=>G.g[i]==1&&!G.fl[i]&&tideUp()?0:G.g[i];
// Parked cars and bikes stand in the way too (see vehicles).
const parked=new Set();
// ---------- parking ----------
// A car park is LOT_W tiles wide and LOT_D deep: three spaces along the top, a lane two tiles deep across the middle (open
// at both ends, where a parking road or a road joins it) and three spaces along the bottom. A car seen from the front is a
// little wider than a tile, so the three spaces share 4 tiles. It is kept in the floor map, so it is saved and goes online
// like any path: its top-left tile is floor 8 and the rest floor 9. Nothing else is stored.
// It belongs to the nearest town building or house whose door is within LOT_REACH tiles, one car park each.
// Townsfolk visiting that building or house come by car: their car stands in a free space while they are in.
const LOT_W=4,LOT_D=6,LOT_REACH=10,LOT_HITS=10,LOT_BAY=LOT_W*16/3,LOT_COST=6;
let lotSig=-1,lotBld='',lotEnc=-1,lotList=[],lotCars=[];const lotHit={};
const slowFloor=f=>f>=7;
// The car park tile i is part of: its top-left corner. Car parks never overlap, so the first corner found is the one.
function lotAt(i){if(!(i>=0&&i<N)||G.fl[i]<8)return null;const x=i%W,y=i/W|0;
 for(let dy=0;dy<LOT_D;dy++)for(let dx=0;dx<LOT_W;dx++){const X=x-dx,Y=y-dy;if(X>=0&&Y>=0&&G.fl[at(X,Y)]==8)return{x:X,y:Y,i:at(X,Y)}}return null}
// Every car park, and whose it is. Worked out again only when a car park, a building or a house changes.
function lotsNow(){bldNow();let n=0,sum=0;for(let i=0;i<N;i++)if(G.fl[i]==8){n++;sum+=i}const sig=n*N*N+sum;
 if(sig==lotSig&&bldKey==lotBld&&(!n||encVer==lotEnc))return lotList;lotSig=sig;lotBld=bldKey;lotEnc=encVer;
 const lots=[];if(n)for(let i=0;i<N;i++)if(G.fl[i]==8)lots.push({x:i%W,y:i/W|0,i,own:null});if(!lots.length)return lotList=lots;
 const cands=(G.bld||[]).map(b=>({k:b.k,door:doorOf_(b),name:'the '+BLD[b.k].name.toLowerCase()})),seen=new Set();
 // A house: a door with a closed room on one side and the open island on the other.
 for(let i=0;i<N;i++){if(G.o[i]!='d'||i%W>=ZONE)continue;let inn=null,out=false;
  for(const[dx,dy]of DIR){const x=i%W+dx,y=(i/W|0)+dy;if(!inside(x,y))continue;const j=at(x,y);if(edgeOf(G.o[j]))continue;const e=enclosure(j);if(e)inn=e;else out=true}
  if(!inn||!out)continue;const h=Math.min(...inn.cells);if(seen.has(h))continue;seen.add(h);cands.push({h,door:i})}
 const pairs=[];for(const L of lots)for(const c of cands){const d=Math.hypot(c.door%W-(L.x+LOT_W/2-.5),(c.door/W|0)-(L.y+LOT_D/2-.5));if(d<=LOT_REACH)pairs.push([d,L,c])}
 pairs.sort((a,b)=>a[0]-b[0]);const used=new Set();for(const[,L,c]of pairs)if(!L.own&&!used.has(c)){L.own=c;used.add(c)}
 return lotList=lots}
const lotHere=i=>{const L=lotAt(i);return L&&lotsNow().find(q=>q.i==L.i)||null};
const lotName=L=>L?.own?L.own.h!=null?'the car park at home':L.own.name+' car park':'the car park';
// Space b (0 to 2 along the top, 3 to 5 along the bottom): where a car stands in it, nose in.
const bayXY=(L,b)=>({x:L.x*T+(b%3+.5)*LOT_BAY,y:(L.y+(b<3?0:4))*T+24,d:b<3?1:0});
function bayTaken(L,b,skip){const q=bayXY(L,b);
 return (G.veh||[]).some(v=>v!=skip&&v.by<0&&Math.abs(v.x-q.x)<9&&Math.abs(v.y-q.y)<12)||lotCars.some(c=>c.L==L.i&&c.b==b)}
const bayFree=L=>[0,1,2,3,4,5].filter(b=>!bayTaken(L,b)).length;
// The free space nearest p, for vehicle v, or -1 if the car park is full.
function freeBay(L,p,v){let best=-1,bd=1e9;for(let b=0;b<6;b++){if(bayTaken(L,b,v))continue;const q=bayXY(L,b),d=Math.hypot(q.x-p.x,q.y-p.y);if(d<bd){bd=d;best=b}}return best}
// Parking v where p got out: in a car park it rolls into the space p is in, or the nearest free one.
function parkAt(v,p){const L=lotHere(tileOf(p)),b=L&&v.k!=1?freeBay(L,p,v):-1;if(b>=0){const q=bayXY(L,b);v.x=q.x;v.y=q.y;v.d=q.d;return L}v.x=p.x;v.y=p.y;v.d=p.dir;return null}
// The visitors' cars, worked out the same way on every device from the townsfolk (who is in which building or house).
// A car keeps its space while its owner stays; a new one takes the first free space nobody is standing or driving in.
function lotTick(){const lots=lotsNow();if(!lots.length){if(lotCars.length)lotCars=[];return}
 const byOwn=new Map();for(const L of lots)if(L.own)byOwn.set(L.own.h!=null?'h'+L.own.h:'b'+L.own.k,L);
 const want=[];for(const f of town){let key=null;if(f.bi>=0)key='b'+f.bi;else if(f.sit>=0&&SEAT[G.o[f.sit]]&&f.sit%W<ZONE){const e=enclosure(f.sit);if(e)key='h'+Math.min(...e.cells)}
  const L=key&&byOwn.get(key);if(L)want.push([f,L])}
 want.sort((a,b)=>a[0].id-b[0].id);lotCars=lotCars.filter(c=>want.some(([f,L])=>f.id==c.id&&L.i==c.L));
 for(const[f,L]of want){if(lotCars.some(c=>c.id==f.id))continue;
  for(let b=0;b<6;b++){if(bayTaken(L,b))continue;const q=bayXY(L,b);if(G.p.some(p=>p.on&&Math.abs(p.x-q.x)<14&&p.y>q.y-28&&p.y<q.y+10))continue;
   lotCars.push({id:f.id,L:L.i,b,x:q.x,y:q.y,d:q.d,col:TOWNSFOLK[f.k]?.shirt||VEH_COL[f.k%5],tile:at(Math.floor(q.x/T),Math.floor((q.y-3)/T))});break}}}
// Where a car park would go: the square you face is the middle of its near edge (facing up or down), or the near end of its lane.
function lotSpot(p){const i=facing(p);if(i<0)return null;const x=i%W,y=i/W|0;return[{x:x-1,y},{x:x-1,y:y-LOT_D+1},{x:x-LOT_W+1,y:y-2},{x,y:y-2}][p.dir]}
function lotWhy(p){const s=lotSpot(p);if(!s||s.x<1||s.y<1||s.x+LOT_W>SEA0-1||s.y+LOT_D>H-2)return'room';bldNow();const fronts=new Set((G.bld||[]).map(b=>doorOf_(b)+W));
 for(let y=s.y;y<s.y+LOT_D;y++)for(let x=s.x;x<s.x+LOT_W;x++){const i=at(x,y),o=G.o[i];
  if(!G.g[i]||G.fl[i]&&G.fl[i]!=2||o&&o!='S'&&o!='f'||G.rf[i]||bldMap[i]||parked.has(i)||docks.includes(i)||boatOn(i)||anyoneOn(i)||town.some(f=>covers(f,i))||blocksDoor(i)||fronts.has(i))return'room'}
 return null}
function buildLot(p){const s=lotSpot(p),w=G.p.indexOf(p);for(let y=s.y;y<s.y+LOT_D;y++)for(let x=s.x;x<s.x+LOT_W;x++){const i=at(x,y);G.o[i]='';G.h[i]=0;G.fl[i]=x==s.x&&y==s.y?8:9;delete hp[i]}
 tune([392,523,659]);moment('lot'+LV,'The first car park opened, on the '+LEVELS[LV].name+'.');const L=lotHere(at(s.x,s.y));
 talk('Car park',(L?.own?'This is '+lotName(L)+'.':'Built. Put it within '+LOT_REACH+' tiles of a town building or a house door, and it is theirs.')+' Drive into a space and get out to park.',w)}
// Hit a car park ten times in a row to take it up; the stone comes back. Not while a vehicle stands or drives in it.
function hitLot(i,who){const L=lotAt(i);if(!L)return false;const In=(x,y)=>x>=L.x*T&&x<(L.x+LOT_W)*T&&y>L.y*T&&y<=(L.y+LOT_D)*T+3;
 if((G.veh||[]).some(v=>In(v.x,v.y))||G.p.some(q=>q.on&&q.pose>=6&&In(q.x,q.y))){beep(90,.1);hint('Drive the vehicles out of the car park first.');if(who>=0&&!mine.includes(who))talk('Car park','Drive the vehicles out of it first.',who);return true}
 const h=lotHit[L.i]??={n:0,t:-9};if(now-h.t>4)h.n=0;h.t=now;h.n++;beep(150,.06);chips(i,'s');tell('chip',i,'s');
 if(h.n==1){const t='Hit it '+LOT_HITS+' times in a row to take the car park up. The stone comes back.';hint(t);if(who>=0&&!mine.includes(who))talk('Car park',t,who)}
 if(h.n<LOT_HITS)return true;delete lotHit[L.i];
 for(let y=L.y;y<L.y+LOT_D;y++)for(let x=L.x;x<L.x+LOT_W;x++)G.fl[at(x,y)]=0;
 lotCars=lotCars.filter(c=>c.L!=L.i);parkedNow();pop(i,'stone',LOT_COST);tune([523,392,262]);changed();return true}
// The look: lines round three spaces at the top and three at the bottom, and a big P painted in the lane. Drawn whole at (X,Y);
// each tile of it is painted with the rest clipped away.
function lotArt(c,X,Y,m){const mo=PATHC[7][m][0],li=PATHC[3][m][2];c.fillStyle=mo;c.fillRect(X,Y,LOT_W*T,LOT_D*T);c.fillStyle=li;
 for(const a of[1,21,43,62]){c.fillRect(X+a,Y+1,1,30);c.fillRect(X+a,Y+65,1,30)}c.fillRect(X+1,Y+1,62,1);c.fillRect(X+1,Y+94,62,1);
 c.fillRect(X+27,Y+40,2,16);c.fillRect(X+27,Y+40,8,2);c.fillRect(X+35,Y+42,2,6);c.fillRect(X+27,Y+48,8,2)}
function lotPiece(c,X,Y,x,y,m){const L=lotAt(at(x,y));if(!L)return;c.save();c.beginPath();c.rect(X,Y,16,16);c.clip();lotArt(c,X-(x-L.x)*T,Y-(y-L.y)*T,m);c.restore()}
function lotGhost(p,w){const s=lotSpot(p);if(!s)return;const X=s.x*T,Y=s.y*T,Wp=LOT_W*T,Hp=LOT_D*T;
 if(canPlace(p,ITEMS[p.it])){cx.globalAlpha=.5;lotArt(cx,X,Y,0);cx.globalAlpha=1;return}
 cx.fillStyle='rgba(239,93,120,.25)';cx.fillRect(X,Y,Wp,Hp);cx.fillStyle='#ef5d78';cx.fillRect(X,Y,Wp,1);cx.fillRect(X,Y+Hp-1,Wp,1);cx.fillRect(X,Y,1,Hp);cx.fillRect(X+Wp-1,Y,1,Hp)}
const blocked=(x,y)=>!inside(x,y)||(!G.g[at(x,y)]&&!G.fl[at(x,y)])||solidObj(G.o[at(x,y)])||locked(at(x,y))||parked.has(at(x,y))||(bldNow(),bldMap[at(x,y)]>0);
// Locks. Doors have no height, so a door's height is 1 while it is locked: saved and sent online like a wall's.
const locked=i=>G.o[i]=='d'&&G.h[i]>0,tileOf=p=>at(Math.floor(p.x/T),Math.floor((p.y-3)/T));
// True if p stands right beside door i, on the inside of a closed room.
const insideOf=(p,i)=>{const s=tileOf(p);return DIR.some(([dx,dy])=>{const x=i%W+dx,y=(i/W|0)+dy;return inside(x,y)&&at(x,y)==s})&&!!enclosure(s)};
// True if any player is in a room on either side of door i.
const anyoneIn=i=>{const c=new Set();for(const j of roomTries(i)){const e=enclosure(j);if(e)for(const k of e.cells)c.add(k)}return G.p.some(p=>p.on&&c.has(tileOf(p)))};
// Under the tide the sand is shallow water: you can still walk it, slowly.
const wading=p=>{const i=at(Math.floor(p.x/T),Math.floor((p.y-3)/T));return i>=0&&i<N&&G.g[i]==1&&!G.fl[i]&&tideUp()};
// A player's feet are a 10x6 box centred on x, ending at y.
// Roads and cycle tracks are for wheels. Townsfolk keep off them (players may cross).
// A zebra crossing (floor 6) is road for cars, and the one place on a road townsfolk walk.
// The parking road (7) and car parks (8, 9) are road too, for cars, motorbikes and scooters, at half speed. The bus keeps to real roads.
const wheels=i=>G.fl[i]>=3&&G.fl[i]!=4,carOnly=i=>G.fl[i]==3||G.fl[i]==5||G.fl[i]>=7,laneOf=f=>f==6||f>=7?3:f;
// Two-lane roads: two rows of road side by side (exactly two) make one wide road, a lane each way; traffic keeps left.
// wideH: on a road running left and right, the row that makes the other lane (+1 below, -1 above), or 0. wideV: the
// same for a road running up and down (+1 right, -1 left). A zebra crossing counts as road.
const roadT=(x,y)=>inside(x,y)&&(G.fl[at(x,y)]==3||G.fl[at(x,y)]==6);
function wideH(x,y){if(!roadT(x,y)||!(roadT(x-1,y)||roadT(x+1,y)))return 0;const u=roadT(x,y-1);if(u==roadT(x,y+1))return 0;const s=u?-1:1,py=y+s;
 return(roadT(x-1,py)||roadT(x+1,py))&&!roadT(x,py+s)?s:0}
function wideV(x,y){if(!roadT(x,y)||!(roadT(x,y-1)||roadT(x,y+1)))return 0;const l=roadT(x-1,y);if(l==roadT(x+1,y))return 0;const s=l?-1:1,px=x+s;
 return(roadT(px,y-1)||roadT(px,y+1))&&!roadT(px+s,y)?s:0}
// Keeping left on a two-lane road, going the way dir: [the tile the left lane is in, and the other lane's], or null.
// Going right, the left lane is the upper row; going left, the lower; going up, the left column; going down, the right.
function lanesAt(x,y,dir){const tx=Math.floor(x/T),ty=Math.floor((y-3)/T);
 if(dir>=2){const s=wideH(tx,ty);if(!s)return null;const top=s<0?ty-1:ty,a=at(tx,dir==3?top:top+1),b=at(tx,dir==3?top+1:top);return[a,b]}
 const s=wideV(tx,ty);if(!s)return null;const lf=s<0?tx-1:tx,a=at(dir==1?lf:lf+1,ty),b=at(dir==1?lf+1:lf,ty);return[a,b]}
// The other tile of a zebra crossing laid over both lanes, or -1.
function zebraMate(i){const x=i%W,y=i/W|0;let m=wideH(x,y);if(m&&G.fl[at(x,y+m)]==6)return at(x,y+m);m=wideV(x,y);if(m&&G.fl[at(x+m,y)]==6)return at(x+m,y);return -1}
// Moving vehicles do not drive through each other. A box for each, round its middle, long the way it faces:
// [half its length, half its width] for a car, bicycle, motorbike, scooter, and (last) the bus.
const VBOX=[[11,5],[7,3],[8,3],[7,3],[17,6]];
const vbox=(x,y,k,d)=>{const[l,w]=VBOX[k];return d>=2?[x-l,y-4-w,x+l,y-4+w]:[x-w,y-4-l,x+w,y-4+l]};
const vhit=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
// The boxes of every other vehicle on the move: players driving, and the bus.
function movers(w){const o=[];for(let j=0;j<4;j++){const q=G.p[j];if(j!=w&&q?.on&&q.pose>=6&&q.pose<=9)o.push(vbox(q.x,q.y,q.pose-6,q.dir))}
 if(G.bus&&busNow)o.push(vbox(busNow.x,busNow.y,4,busNow.dir));return o}
// Would player w's vehicle, moving from where it is to (x,y), run into another? Moving apart from one it touches is fine.
function bump(p,w,x,y){const k=p.pose-6,a=vbox(x,y,k,p.dir),b=vbox(p.x,p.y,k,p.dir);
 for(const o of movers(w))if(vhit(a,o)){if(!vhit(b,o))return true;const cx=(o[0]+o[2])/2,cy=(o[1]+o[3])/2;if(Math.hypot(x-cx,y-4-cy)<=Math.hypot(p.x-cx,p.y-4-cy))return true}
 return false}
const npcBlocked=(x,y)=>blocked(x,y)||carOnly(at(x,y));
const npcFree=(x,y)=>{for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1])if(npcBlocked(Math.floor(X/T),Math.floor(Y/T)))return false;return true};
const free=(x,y)=>{for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1])if(blocked(Math.floor(X/T),Math.floor(Y/T)))return false;return true};
const covers=(p,i)=>{const X=i%W*T,Y=(i/W|0)*T;return p.x+5>X&&p.x-5<X+T&&p.y>Y&&p.y-6<Y+T};
const DIR=[[0,1],[0,-1],[-1,0],[1,0]];
const facing=p=>{const[dx,dy]=DIR[p.dir],x=Math.floor((p.x+dx*13)/T),y=Math.floor((p.y-3+dy*12)/T);return inside(x,y)?at(x,y):-1};
const anyoneOn=i=>{for(const p of G.p)if(p.on&&covers(p,i))return true;for(const f of folk)if(covers(f,i))return true;return false};
const people=()=>[...G.p.filter(p=>p.on),...folk];
const cx8=i=>i%W*T+8,cy8=i=>(i/W|0)*T+14;
function spawnAt(){let best=at(TOWN_X,MID),d=1e9;for(let i=0;i<N;i++){const X=i%W,Y=i/W|0,k=Math.hypot(X-TOWN_X-.5,Y-MID)+Math.random()*.5;if(!blocked(X,Y)&&!G.o[i]&&k<d){d=k;best=i}}return best}
const home=p=>{const i=spawnAt();p.x=cx8(i);p.y=cy8(i)};

function recolour(){
 worldNo++;encVer++;settling=true;findDocks();
 lamps=[];signals=[];for(let i=0;i<N;i++){if(G.o[i]=='l'||G.o[i]=='m'||G.o[i]=='K'||G.o[i]=='9')lamps.push(i);if(G.o[i]=='J')signals.push(i)}
 goal.fill(0);
 const spread=(i,r)=>{const X=i%W,Y=i/W|0,R=Math.ceil(r);for(let y=Y-R;y<=Y+R;y++)for(let x=X-R;x<=X+R;x++)if(inside(x,y)&&Math.hypot(x-X,y-Y)<=r)goal[at(x,y)]=1};
 for(let i=0;i<N;i++){if(REACH[G.o[i]])spread(i,REACH[G.o[i]]);if(G.fl[i])spread(i,REACH.F)}
 for(const f of folk)spread(f.base,3.3);
 // Only the building land counts. The raw materials past the bridge stay wild. The building land was doubled, to the south,
 // so there is room for a bigger town, but the colour needed is still measured against the land of the old, smaller one:
 // colour anywhere counts, and an island takes no longer to finish.
 let land=0,lit=0;for(let i=0;i<N;i++)if(G.g[i]&&i%W<ZONE){if(i<OLD_N)land++;lit+=goal[i]}
 // How far the town has come: homes with someone living in them, and colour. The boss comes when both are there.
 colourPct=Math.min(100,Math.floor(lit/Math.max(1,land)*100));homes=folk.filter(f=>f.base%W<ZONE).length;
 const was=G.pct;G.pct=Math.floor(100*Math.min(1,homes/HOMES_NEED[LV],colourPct/COLOUR_NEED));
 if(!guest()&&G.pct>=100&&was<100&&!G.won){tune([523,659,784]);talk('The island','The town is thriving. Out in the water, something big noticed. It comes tonight.')}
 if(G.won)goal.fill(1);
}

// ---------- townsfolk ----------
// As the town grows, people come to live in it and walk its streets by day: one for each home, and one more for every
// five lamps, up to ten. They come out of the doors in the morning and go back in at dusk. Hit next to one to talk.
const TOWNSFOLK=[
 {name:'Mabel',hair:'#c9562b',shirt:'#ef5d78',lines:['I would bake bread if anyone grew wheat. Crops will do.','Every new house makes the air smell a little sweeter.','My grandmother said this island used to be every colour at once.','Build me a room with a lamp and I will bake you something. One day.']},
 {name:'Otto',hair:'#fbf6ea',shirt:'#6db1f5',lines:['I tried fishing off the pier. The fish are still grey. They will come round.','Take the boat slow near the rocks. Or fast. It is your boat.','The far island has the best trees. Bring me back a stick.','I have been counting the boats. There is one.']},
 {name:'Ivy',hair:'#3b3456',shirt:'#62c462',lines:['Water the crops before noon, my mum always said.','Flowers by a door make a house a home.','Lamps are my favourite. They make the night feel smaller.','Seeds come from the trees across the water. Chop one, plant one.']},
 {name:'Rook',hair:'#7a4a2a',shirt:'#f2b84b',lines:['A wall four high can take a roof. I checked.','Leave a gap for the door. Everyone forgets the door.','Stone walls are sturdier. Wood walls are cosier. You choose.','When this town is done I am building a tower. A small tower.']},
 {name:'Pip',hair:'#e07a30',shirt:'#f6a5c0',lines:['Are you the ones bringing the colour back? Can you do my shoes?','I saw a moth as big as a dog last night!','Race you to the pier! ...You won.','When I grow up I want a boat. Or a house. Or a boat house.']},
 {name:'Wren',hair:'#9a8fb8',shirt:'#8a63d2',lines:['Long ago the Eraser took the colour, one island at a time.','Every guardian wants something different. Listen, sing or tell a joke.','Saying the same thing twice never works. Not on guardians, not on me.','Stories are like lamps. You keep them lit by sharing them.']},
 {name:'Hugo',hair:'#1a1628',shirt:'#3b5ba5',lines:['I watch the shore at night. Mostly with my eyes shut.','Lamps keep the night creatures off the crops.','If something big comes out of the sea, do not fight it. Calm it.','Coffee. That is the secret of the night watch. We have no coffee.']},
 {name:'Juno',hair:'#ef5d78',shirt:'#fbf6ea',lines:['Have you two shared a bed yet? I hear the nights go faster.','Holding hands on the pier at sunset. That is all I ask.','Love is like a garden. Water it every day.','Some nights I hear two people whispering till they fall asleep. Sweet.']},
 {name:'Bram',hair:'#6b6b6b',shirt:'#7a4a2a',lines:['Too many houses. Not enough quiet.','Fine. The lamps are nice. Do not tell anyone I said so.','I liked it grey. ...No I did not.','Mind my flowers.']},
 {name:'Sol',hair:'#f7c948',shirt:'#2aa198',lines:['I came over on the last boat. Nice place you are building.','Every island I have been to has its own sky.','The plane on the west side? I am scared of flying.','When this island is done, take me with you.']}];
const LEVEL_SAY=['Spring here smells of cut grass.','Watch the tide at midday. It covers the sand.','Even at noon it is dim under these trees.','Water the crops twice. The sun drinks it.','Hold on to your hat when the wind picks up.','Stay by a lamp. The cold is no joke.'];
function townLine(f){
 const P=TOWNSFOLK[f.k],ctx=[LEVEL_SAY[LV]];
 if(G.wx.k=='rain'||G.wx.k=='storm')ctx.push('This rain is good for the crops. Not for my hair.');
 if(G.wx.k=='snow')ctx.push('Snow! Even the lamps look cold.');
 if(G.t>=DUSK-25&&G.t<DUSK)ctx.push('It will be dark soon. I am heading home.');
 if(G.won)ctx.push('The sea is blue again. I sleep so well now.');
 else if(homes<HOMES_NEED[LV])ctx.push('They say once there are '+HOMES_NEED[LV]+' homes with someone in them, something comes from the sea. We have '+homes+'.');
 else if(colourPct<COLOUR_NEED)ctx.push('Enough homes now. The town is still a bit grey, though. More lamps, more floors.');
 else ctx.push('The town is ready. Something is coming tonight. Have some crops with you.');
 if(hands.length)ctx.push('Look at you two, holding hands. Lovely.');
 {const h=holiday();if(h)ctx.unshift(...h.say)}
 const k=f.n++,line=k%2?ctx[(k>>1)%ctx.length]:P.lines[(k>>1)%P.lines.length];return line;
}
function townTalk(f,who){
 const p=G.p[who],dx=p.x-f.x,dy=p.y-f.y;f.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1);
 f.tx=f.x;f.ty=f.y;f.walk=false;f.wait=Math.max(f.wait,4);const r=reqOpen(),ask=r&&r.k==f.k&&(f.asked=!f.asked);talk(TOWNSFOLK[f.k].name,ask?askLine(r,who):townLine(f),who);
}
const townWant=()=>(G.t>=DUSK||isNight())&&!(festDay()&&G.t<NIGHT+40)?(campAt>=0?Math.min(2,homes):0):Math.min(TOWNSFOLK.length,homes+Math.floor(lamps.filter(i=>i%W<ZONE).length/5)+(bldOf(1)?BLD[1].tourists:0));
// A free spot just outside a door, not inside the room.
function outside(d){const X=d%W,Y=d/W|0;for(const[dx,dy]of DIR){const x=X+dx,y=Y+dy;if(!inside(x,y)||npcBlocked(x,y))continue;const j=at(x,y);if(!enclosure(j)&&npcFree(cx8(j),cy8(j)))return[cx8(j),cy8(j)]}return null}
// True if someone can walk in a straight line from (x0,y0) to (x1,y1): nothing in the way, every few pixels.
const inSight=(x0,y0,x1,y1)=>{const n=Math.ceil(Math.hypot(x1-x0,y1-y0)/6);for(let k=1;k<=n;k++)if(!npcFree(x0+(x1-x0)*k/n,y0+(y1-y0)*k/n))return false;return true};
// Somewhere to stroll to: a few tiles off, in plain sight, on the coloured part of town if there is any close by.
function stroll(f){const X=Math.floor(f.x/T),Y=Math.floor((f.y-3)/T);let any=null;
 // Standing on a road (laid under them): first, the nearest spot off it.
 if(carOnly(at(X,Y)))for(let r=1;r<6;r++)for(const[dx,dy]of DIR){const x=X+dx*r,y=Y+dy*r;if(inside(x,y)&&!npcBlocked(x,y)&&npcFree(cx8(at(x,y)),cy8(at(x,y))))return[cx8(at(x,y)),cy8(at(x,y))]}
 if(Math.random()<.35){const c=crossing(f,X,Y);if(c)return c}
 for(let k=0;k<10;k++){const x=X+rnd(15)-7,y=Y+rnd(11)-5;if(!inside(x,y)||x>=SEA0-2||npcBlocked(x,y))continue;const i=at(x,y);if(!npcFree(cx8(i),cy8(i))||!inSight(f.x,f.y,cx8(i),cy8(i)))continue;
  if(G.fl[i]==4||goal[i])return[cx8(i),cy8(i)];any??=[cx8(i),cy8(i)]}return any}
function townTick(dt){
 if((townT-=dt)<=0){townT=2;campAt=campNow();const want=townWant(),here=town.filter(f=>!f.out);
  const doors=[];for(let i=0;i<N;i++)if(G.o[i]=='d'&&i%W<ZONE)doors.push(i);
  if(here.length<want&&doors.length){const used=new Set(town.map(f=>f.k)),k=[...TOWNSFOLK.keys()].find(k=>!used.has(k)),d=doors[rnd(doors.length)],at_=outside(d);
   if(k!=null&&at_){townId=townId%250+1;town.push({id:townId,k,x:at_[0],y:at_[1],tx:at_[0],ty:at_[1],wait:1+Math.random()*2,n:rnd(4)*2,dir:0,walk:false})}}
  // Too many out (at dusk, all of them): they all head for the nearest door at once.
  for(const f of here.slice(0,Math.max(0,here.length-want))){if(f.sit>=0)npcUp(f);f.path=null;f.goSit=-1;f.out=true;f.leave=12;const d=doors.sort((a,b)=>Math.hypot(cx8(a)-f.x,cy8(a)-f.y)-Math.hypot(cx8(b)-f.x,cy8(b)-f.y))[0];
   if(d!=null){const o=outside(d)||[cx8(d),cy8(d)];f.tx=o[0];f.ty=o[1]}else f.leave=0}}
 for(const f of town){
  // In a building: out again after a while, at closing time, or when it is time to go home.
  if(f.bi>=0){if(!f.out&&(f.inT-=dt)>0&&bldOf(f.bi)&&bldOpen(BLD[f.bi])){f.walk=false;continue}f.bi=-1;f.vn=null;f.tx=f.x;f.ty=f.y;f.wait=1+Math.random()*2}
  if(f.out&&((f.leave-=dt)<0||Math.hypot(f.tx-f.x,f.ty-f.y)<2)){f.gone=true;continue}
  // On a visit: sitting a while, or on the way to a seat or back out, a tile at a time.
  if(f.sit>=0){if(SEAT[G.o[f.sit]]&&(f.sitT-=dt)>0){f.walk=false;continue}npcUp(f)}
  // Someone playing the piano close by: stop and listen.
  if(!f.out&&!(f.sit>=0)&&listening(f)){f.walk=false;f.tx=f.x;f.ty=f.y;f.path=null;f.goSit=-1;continue}
  if(Math.hypot(f.tx-f.x,f.ty-f.y)<=1.5){if(f.path?.length)follow(f,f.path);else if(f.goSit>=0){npcSit(f);continue}else if(f.goB>=0){intoBld(f);continue}}
  const dx=f.tx-f.x,dy=f.ty-f.y,m=Math.hypot(dx,dy);
  if(m>1.5){const s=18*dt,nx=f.x+dx/m*s,ny=f.y+dy/m*s,ox=f.x,oy=f.y;f.walk=true;f.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1);
   // Caught on a road (one laid under them): any free way off it will do.
   const ok=npcFree(f.x,f.y)?npcFree:free;
   if(atKerb(f,nx,ny)){f.walk=false;if((f.kerb=(f.kerb||0)+dt)>15){f.kerb=0;f.path=null;f.tx=f.x;f.ty=f.y}continue}f.kerb=0;
   if(ok(nx,ny)){f.x=nx;f.y=ny}else if(ok(nx,f.y))f.x=nx;else if(ok(f.x,ny))f.y=ny;else{f.tx=f.x;f.ty=f.y;f.wait=.5}
   // Up against a wall, only creeping along it: give up on that spot and pick another soon.
   if(Math.hypot(f.x-ox,f.y-oy)<s*.4){if((f.stuck=(f.stuck||0)+dt)>.5){f.stuck=0;f.tx=f.x;f.ty=f.y;f.walk=false;f.wait=.5+Math.random();f.path=null;f.goSit=-1}}else f.stuck=0}
  else{f.walk=false;if(!f.out&&campAt>=0){campTo(f,dt);continue}f.camp=false;if((f.wait-=dt)<0){f.wait=2+Math.random()*5;if(!f.out&&Math.random()<.2&&goBld(f))continue;if(!f.out&&Math.random()<.25&&visit(f))continue;const t=stroll(f);if(t){f.tx=t[0];f.ty=t[1]}}}
 }
 if(town.some(f=>f.gone))town=town.filter(f=>!f.gone);
}
// Drawn with a few rectangles, not from the sprite sheet, so ten of them cost no memory at all.
// sy: sitting, with the feet at sy: no legs, facing out.
function drawNpc(f,sy){
 const P=TOWNSFOLK[f.k],moving=sy==null&&(f.walk||(guest()&&Math.hypot((f.tx??f.x)-f.x,(f.ty??f.y)-f.y)>.4)),step=moving&&!calm?(now*7|0)&1:0;
 if(guest()&&moving){const dx=(f.tx??f.x)-f.x,dy=(f.ty??f.y)-f.y;f.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1)}
 // Listening to the piano, or at a festival: bobbing to the music (and at a festival, turning about).
 const lis=sy==null&&!moving?listening(f):null,groove=sy==null&&!moving&&!calm&&(lis||festOn()),b=groove?(now*4+f.k|0)&1:0;
 if(lis){const dx=lis.x-f.x,dy=lis.y-f.y;f.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1)}
 const x=Math.round(f.x-5),y=(sy??Math.round(f.y)-(moving&&!calm?step:0))-b,d=sy!=null?0:groove&&!lis?[0,3,0,2][(now*2+f.k|0)%4]:f.dir|0;
 if(sy==null){cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(x+1,Math.round(f.y)-1,8,2)}
 cx.fillStyle='#1a1628';cx.fillRect(x+2,y-18,6,9);cx.fillRect(x+1,y-10,8,7);
 if(sy==null){cx.fillRect(x+2,y-4,6,4);cx.fillStyle='#3b3456';cx.fillRect(x+3,y-4,2,step?3:4);cx.fillRect(x+5,y-4,2,step?4:3)}
 cx.fillStyle=P.shirt;cx.fillRect(x+2,y-9,6,5);
 cx.fillStyle='#f2c79b';cx.fillRect(x+3,y-16,4,6);
 cx.fillStyle=P.hair;cx.fillRect(x+2,y-17,6,2);if(d==1)cx.fillRect(x+3,y-15,4,4);else{cx.fillRect(x+2,y-15,1,3);cx.fillRect(x+7,y-15,1,3)}
 if(d!=1){cx.fillStyle='#1a1628';const e=d==2?-1:d==3?1:0;if(d!=3)cx.fillRect(x+4+e,y-13,1,1);if(d!=2)cx.fillRect(x+6+e,y-13,1,1)}
 // A scarf in the cold, an umbrella in the rain.
 if(coldOut()){cx.fillStyle=['#ef5d78','#6db1f5','#f7c948','#62c462','#8a63d2'][(f.k+2)%5];cx.fillRect(x+2,y-10,6,2);cx.fillRect(x+6,y-9,2,3)}
 if(sy==null&&wet()&&!sheltered(f))umbrellaOf(f,x+5,y,['#ef5d78','#6db1f5','#f7c948','#62c462','#8a63d2'][f.k%5]);
}

// ---------- villagers ----------
// A room: a small area closed in by walls and at least one door.
const FOLK={
 ghost:{name:'Ghost',gift:['wood',6],hi:'A ghost moved in. It likes the dark.',say:['Oh good. No lamps. I was worried this was a nice place.','I tried to haunt the chest. It just thanked me for the wood.','You walked through a wall yesterday? No? Just me, then.']},
 frog:{name:'Frog',gift:['stone',5],hi:'A frog moved in. It likes the lamp.',say:['Warm light, four walls. I have achieved house.','I counted the floorboards. There are some.','If you build a bridge, I will stand on it. That is a promise.']},
 snail:{name:'Snail',gift:['seed',4],hi:'A snail moved in. It likes lamps and flowers.',say:['I already own a house. This one is for guests.','I set off this morning. I hope to reach the door by spring.','The flowers are delicious. I mean beautiful.']}};
function rooms(quiet){
 encVer++;
 const seen=new Uint8Array(N),found=[];
 // A room can only be inside the box around all the walls and doors, so only that part is searched.
 let bx0=W,bx1=-1,by0=H,by1=-1;for(let i=0;i<N;i++){const o=G.o[i];if(o=='w'||o=='s'||o=='d'){const x=i%W,y=i/W|0;if(x<bx0)bx0=x;if(x>bx1)bx1=x;if(y<by0)by0=y;if(y>by1)by1=y}}
 const inBox=(x,y)=>x>=bx0&&x<=bx1&&y>=by0&&y<=by1;
 for(let y=by0;y<=by1;y++)for(let x=bx0;x<=bx1;x++){const s=at(x,y);
  if(seen[s]||'wsd'.includes(G.o[s]||'-'))continue;
  const q=[s],cells=[];seen[s]=1;let ok=true,door=false,lamp=false,flower=false;
  while(q.length){const i=q.pop();cells.push(i);const X=i%W,Y=i/W|0;
   if(!G.g[i]&&!G.fl[i])ok=false;if(G.o[i]=='l'||G.o[i]=='m'||G.o[i]=='K')lamp=true;if(G.o[i]=='f')flower=true;
   for(const[dx,dy]of DIR){if(!inBox(X+dx,Y+dy)){ok=false;continue}const j=at(X+dx,Y+dy),o=G.o[j];
    if(o=='d')door=true;else if(o!='w'&&o!='s'&&!seen[j]){seen[j]=1;q.push(j)}}}
  const open=cells.filter(i=>!solidObj(G.o[i]));
  if(ok&&door&&open.length>=2&&cells.length<=ROOF_MAX)found.push({cells,open,kind:lamp?(flower?'snail':'frog'):'ghost'});
 }
 const next=[];
 for(const r of found){
  let f=folk.find(f=>f.kind==r.kind&&r.cells.includes(f.home)&&!next.includes(f));
  if(!f){const h=r.open.find(i=>!G.p.some(p=>p.on&&covers(p,i)))??r.open[0];
   f={kind:r.kind,home:h,x:cx8(h),y:cy8(h),n:0,wait:1};
   if(!quiet){talk(FOLK[r.kind].name,FOLK[r.kind].hi);tune([392,523,659]);G.step=Math.max(G.step,4);moment('folk'+LV+r.kind,FOLK[r.kind].hi)}}
  if(!r.open.includes(f.home)){f.home=r.open[0];f.x=cx8(f.home);f.y=cy8(f.home)}
  f.open=r.open;f.base=r.open[0];next.push(f);
 }
 if(!quiet)for(const f of folk)if(!next.includes(f)&&!next.some(n=>f.open.includes(n.home)))talk(FOLK[f.kind].name,'My room is gone. I will wait for another one.');
 folk=next;
}

// ---------- roofs ----------
// The most tiles a roof can cover, and so the biggest a room can be. Big enough for a great hall.
const ROOF_MAX=1000;
// The open tiles closed in around tile s, and the walls and doors around them. Null if it is not closed.
// The answer is kept until the island changes (encVer), since the preview asks for it every frame.
const encSeen=new Uint32Array(N),encMemo=new Map();let encGen=0,encVer=0,encAt=-1;
function enclosure(s){
 if(s<0||edgeOf(G.o[s]))return null;
 if(encAt!=encVer){encMemo.clear();encAt=encVer}
 if(encMemo.has(s))return encMemo.get(s);
 const r=enclosure_(s);if(encMemo.size>256)encMemo.clear();encMemo.set(s,r);return r;
}
function enclosure_(s){
 const g=++encGen,q=[s],cells=[],edge=new Set();encSeen[s]=g;
 while(q.length){const i=q.pop();cells.push(i);if(cells.length>ROOF_MAX||(!G.g[i]&&!G.fl[i]))return null;const X=i%W,Y=i/W|0;
  for(const[dx,dy]of DIR){if(!inside(X+dx,Y+dy))return null;const j=at(X+dx,Y+dy);
   if(edgeOf(G.o[j]))edge.add(j);else if(encSeen[j]!=g){encSeen[j]=g;q.push(j)}}}
 // The corners belong to the house too.
 for(const i of cells)for(const dx of[-1,1])for(const dy of[-1,1]){const X=i%W+dx,Y=(i/W|0)+dy;if(inside(X,Y)&&edgeOf(G.o[at(X,Y)]))edge.add(at(X,Y))}
 return{cells,edge:[...edge]};
}
// A room that can take a roof: closed in, every wall at least ROOF_AT high. The roof sits on the lowest wall.
function roofable(e){
 if(!e)return null;const walls=e.edge.filter(j=>isWall(G.o[j]));
 if(!walls.length||walls.some(j=>ht(j)<ROOF_AT))return null;
 return{cells:[...e.cells,...e.edge],inner:e.cells,h:Math.min(...walls.map(ht))};
}
// The roof the player facing tile i would build: the room i is in, or the room behind the wall at i.
const roomTries=i=>edgeOf(G.o[i])?DIR.map(([dx,dy])=>{const X=i%W+dx,Y=(i/W|0)+dy;return inside(X,Y)?at(X,Y):-1}):[i];
function roofSpot(i){
 if(i<0)return null;
 for(const j of roomTries(i)){const r=roofable(enclosure(j));if(r&&!r.inner.some(c=>G.rf[c]))return r}
 return null;
}
// Why a roof will not go on here: the closed room in front of the player, and its walls that are too low.
function roofTrouble(i){
 if(i<0)return null;
 for(const j of roomTries(i)){const e=enclosure(j);if(e)return{e,short:e.edge.filter(c=>isWall(G.o[c])&&ht(c)<ROOF_AT),roofed:e.cells.some(c=>G.rf[c])}}
 return null;
}
// What stands between the room in front of the player and a roof, in plain words, and which tiles to mark in red.
// It looks much further than a roof can reach, so it can tell a room that is too big from one with a gap in its walls.
// Worked out again only when the player faces another tile or something on the island changes.
let roofMemo={key:'',res:null};
function roofWhy(i){
 const key=i+':'+worldNo;if(roofMemo.key==key)return roofMemo.res;
 const res=roofWhy_(i);roofMemo={key,res};return res;
}
function roofWhy_(i){
 const none={text:'No room here. Face a wall or the door of a room, or stand inside it.',marks:[]};
 if(i<0)return none;
 if(roofSpot(i))return{text:'This room is ready for a roof. Place it, then pick a style: shingles, flat, cone or dome.',marks:[],ready:true};
 const t=roofTrouble(i);
 if(t){if(t.roofed)return{text:'This room has a roof. Place the roof here again to change its style, for free.',marks:[]};
  if(t.short.length)return{text:t.short.length+(t.short.length>1?' walls around this room are':' wall around this room is')+' lower than '+ROOF_AT+', marked in red. Place a wall on a wall to make it taller.',marks:t.short,tall:1};
  return{text:'This room cannot take a roof.',marks:[]}}
 // Not a closed room of up to ROOF_MAX tiles. Flood out from the tile, or from beside the wall faced, to see what it is.
 const starts=edgeOf(G.o[i])?DIR.map(([dx,dy])=>{const x=i%W+dx,y=(i/W|0)+dy;return inside(x,y)&&!edgeOf(G.o[at(x,y)])?at(x,y):-1}).filter(j=>j>=0):[i];
 let firstEdge=edgeOf(G.o[i])?i:-1;
 for(const st of starts){
  const seen=new Uint8Array(N),q=[st];seen[st]=1;let head=0,open=false;
  while(head<q.length){const c=q[head++];if(q.length>ROOF_MAX*3||(!G.g[c]&&!G.fl[c])){open=true;break}const X=c%W,Y=c/W|0;
   for(const[dx,dy]of DIR){if(!inside(X+dx,Y+dy)){open=true;break}const j=at(X+dx,Y+dy);
    if(edgeOf(G.o[j])){if(firstEdge<0)firstEdge=j}else if(!seen[j]){seen[j]=1;q.push(j)}}
   if(open)break}
  if(!open)return{text:'This room has '+q.length+' tiles inside. A roof covers at most '+ROOF_MAX+', so it is '+(q.length-ROOF_MAX)+' too many. Split it with a wall across the middle, or make it smaller.',marks:[]};
 }
 // Open: the walls of this room do not meet all the way round. Its outline is the box around the walls joined to it;
 // any tile on that outline that is not a wall or a door is a gap.
 if(firstEdge<0)return none;
 const comp=new Uint8Array(N),cq=[firstEdge];comp[firstEdge]=1;let x0=W,x1=-1,y0=H,y1=-1;
 for(let h=0;h<cq.length&&cq.length<3000;h++){const c=cq[h],X=c%W,Y=c/W|0;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=X+dx,y=Y+dy;if(!inside(x,y))continue;const j=at(x,y);if(!comp[j]&&edgeOf(G.o[j])){comp[j]=1;cq.push(j)}}}
 const inBox=j=>{const x=j%W,y=j/W|0;return x>x0&&x<x1&&y>y0&&y<y1};
 if(!edgeOf(G.o[i])&&!inBox(i))return none;
 const gaps=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if((y==y0||y==y1||x==x0||x==x1)&&!edgeOf(G.o[at(x,y)]))gaps.push(at(x,y));
 if(!gaps.length||x1-x0<2||y1-y0<2)return{text:'The walls of this room do not close all the way round. Follow them and look for a gap.',marks:[]};
 const what=gaps.some(j=>G.o[j]&&!edgeOf(G.o[j]))?' Something is standing in the way in one of them: take it away first.':'';
 return{text:'This room is not closed: '+gaps.length+(gaps.length>1?' gaps':' gap')+' in the walls, marked in red. Fill '+(gaps.length>1?'each':'it')+' with a wall or a door.'+what,marks:gaps.slice(0,60)};
}
let roofShown='';
// While a player here holds the roof, the hint line says what the room in front of them still needs.
function roofLive(){
 const w=mine.find(w=>G.p[w]?.on&&ITEMS[G.p[w].it]?.id=='r'&&!G.p[w].inB&&!G.p[w].zz);
 if(w==null||B||!started){roofShown='';return}
 const r=roofWhy(facing(G.p[w]));if(r.text!=roofShown||hintT<.4){roofShown=r.text;hint(r.text)}
}
// A door joins two sides. In a wall running left to right you walk through it up and down, and the other way round.
// These are the two tiles a door opens onto, which must stay free.
function doorWay(j){
 const X=j%W,Y=j/W|0,side=(x,y)=>inside(x,y)&&(edgeOf(G.o[at(x,y)])||G.o[at(x,y)]=='i');
 const lr=side(X-1,Y)||side(X+1,Y),ud=side(X,Y-1)||side(X,Y+1);
 // A door with no wall beside it yet, or walls on both axes, has no clear way through: keep nothing free.
 if(lr==ud)return [];
 const across=lr?[[0,-1],[0,1]]:[[-1,0],[1,0]];
 return across.map(([dx,dy])=>inside(X+dx,Y+dy)?at(X+dx,Y+dy):-1).filter(k=>k>=0);
}
const blocksDoor=i=>{const X=i%W,Y=i/W|0;return DIR.some(([dx,dy])=>{const x=X+dx,y=Y+dy;return inside(x,y)&&G.o[at(x,y)]=='d'&&doorWay(at(x,y)).includes(i)})};
// After any change, a roof stays only while its room is still closed and its walls still tall enough.
function checkRoofs(){
 encVer++;
 const keep=new Array(N).fill(0),done=new Uint8Array(N);let fell=-1;
 for(let s=0;s<N;s++){if(!G.rf[s]||done[s]||edgeOf(G.o[s]))continue;
  const e=enclosure(s),r=roofable(e);
  if(e)for(const c of e.cells)done[c]=1;
  if(r)for(const c of r.cells)keep[c]=r.h;else fell=s}
 for(let i=0;i<N;i++)if(G.rf[i]&&!keep[i]&&!edgeOf(G.o[i])&&fell<0)fell=i;
 G.rf=keep;
 if(fell>=0&&!guest()){pop(fell,'wood',2);talk('The island','A roof fell in. Its walls were no longer closed, or no longer tall enough.')}
}
// Which tiles the people on this device can see under a roof: the house they are standing in.
// A room of a house: the part between its walls and its inner walls, with the walls and inner walls around it
// (corners too), and the whole house it is in. Kept until the island changes.
const roomMemo=new Map();let roomAt=-1;
function roomIn(s){
 const sep=o=>edgeOf(o)||o=='i';if(s<0||sep(G.o[s]))return null;
 if(roomAt!=encVer){roomMemo.clear();roomAt=encVer}
 if(roomMemo.has(s))return roomMemo.get(s);
 const e=enclosure(s);if(!e){roomMemo.set(s,null);return null}
 const inH=new Set(e.cells),seen=new Set([s]),q=[s],cells=[],edge=new Set();
 while(q.length){const c=q.pop();cells.push(c);const X=c%W,Y=c/W|0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const x=X+dx,y=Y+dy;if(!inside(x,y))continue;const j=at(x,y);
   if(sep(G.o[j])){edge.add(j);continue}
   if(!dx||!dy)if(inH.has(j)&&!seen.has(j)){seen.add(j);q.push(j)}}}
 const r={cells,edge:[...edge],house:e};
 if(roomMemo.size>4096)roomMemo.clear();for(const c of cells)roomMemo.set(c,r);return r;
}
// What the people on this device see under the roofs: only the room each stands in. Standing in a doorway (a door is
// part of the wall, not a room), the rooms on both sides. houseSet is the whole house around them: its other rooms keep
// their roof, set low so it covers them, and its walls drop to one level so they do not poke through.
function findRevealed(){
 let key=encVer+':'+roofVer+':';for(const w of mine){const p=G.p[w];if(p?.on)key+=at(Math.floor(p.x/T),Math.floor((p.y-3)/T))+','}
 if(key==revKey)return;revKey=key;
 revealed.clear();houseSet.clear();
 for(const w of mine){const p=G.p[w];if(!p?.on)continue;const i=at(Math.floor(p.x/T),Math.floor((p.y-3)/T));
  if(G.rf[i])for(const j of roomTries(i)){const r=G.rf[j]&&roomIn(j);if(!r)continue;
   for(const c of r.cells)revealed.add(c);for(const c of r.edge)revealed.add(c);
   for(const c of r.house.cells)houseSet.add(c);for(const c of r.house.edge)houseSet.add(c)}}
}
const roofH=i=>G.rf[i];
// A room of the house you are in, but not the one you are in: dark, with nothing in it drawn. Its walls still show.
const darkRoom=i=>houseSet.has(i)&&!revealed.has(i)&&!edgeOf(G.o[i])&&G.o[i]!='i';
const indoors=()=>revealed.size>0;
// True if someone is hidden under a roof from the people on this device.
// A doorway is the threshold, so whoever stands in it is not hidden.
// Under a roof at all, whether or not you can see in: no umbrella there.
const sheltered=f=>{const X=Math.floor(f.x/T),Y=Math.floor((f.y-3)/T);return inside(X,Y)&&G.rf[at(X,Y)]>0};
// An umbrella over someone: c is the middle of them, y their feet.
function umbrella(c,y,col){cx.fillStyle='#1a1628';cx.fillRect(c,y-21,1,3);cx.fillRect(c-3,y-27,6,1);cx.fillRect(c-5,y-26,10,1);cx.fillRect(c-7,y-25,14,1);cx.fillRect(c-8,y-24,16,3);
 cx.fillStyle=col;cx.fillRect(c-3,y-26,6,1);cx.fillRect(c-5,y-25,10,1);cx.fillRect(c-7,y-24,14,2);for(let k=0;k<4;k++)cx.fillRect(c-7+k*4,y-22,2,1);cx.fillStyle='rgba(255,255,255,.4)';cx.fillRect(c-5,y-24,3,1)}
// Right in front of a roofed house the roof, drawn after everyone, would cover the umbrella: those wait and go on after it.
const lateUmb=[];
function umbrellaOf(f,c,y,col){const X=Math.floor(f.x/T),Y=Math.floor((f.y-3)/T)-1,i=at(X,Y);if(inside(X,Y)&&G.rf[i]>0&&!revealed.has(i))lateUmb.push([c,y,col]);else umbrella(c,y,col)}
const underRoof=f=>{const X=Math.floor(f.x/T),Y=Math.floor((f.y-3)/T),i=at(X,Y);return inside(X,Y)&&G.rf[i]>0&&G.o[i]!='d'&&!revealed.has(i)};
const changed=()=>{checkRoofs();rooms();recolour();hud();save()};

// ---------- actions (these run on the device that owns the island) ----------
function pop(i,kind,n){G.inv[kind]+=n;showPop(i,kind,n);tell('pop',i,kind,n)}
function showPop(i,kind,n){for(let k=0;k<Math.min(n,8);k++)bits.push({icon:kind,x:i%W*T+(k-(Math.min(n,8)-1)/2)*7,y:(i/W|0)*T-4,vy:-16,t:1+k*.1})}
function chips(i,c){if(!calm)for(let k=0;k<5;k++)bits.push({x:i%W*T+8+rnd(9)-4,y:(i/W|0)*T+6,vx:rnd(50)-25,vy:-30-rnd(20),g:160,t:.4,c})}
const near=(list,p,r=13)=>list.find(f=>!(f.bi>=0)&&Math.hypot(f.x-(p.x+DIR[p.dir][0]*12),f.y-(p.y+DIR[p.dir][1]*12))<(typeof r=='function'?r(f):r));
// Someone on the far side of the wall or door you face (or standing in the doorway) is out of reach: F hits the wall or door instead of talking.
const walled=(p,f)=>{const i=facing(p);if(i<0||!edgeOf(G.o[i]))return false;const[dx,dy]=DIR[p.dir];return (f.x-p.x)*dx+(f.y-p.y)*dy>=(cx8(i)-p.x)*dx+(cy8(i)-p.y)*dy-4};
const reach=(list,p,r)=>near(list.filter(f=>!walled(p,f)),p,r);
function hit(p,who){
 const v=reach(folk,p);
 if(v){const L=FOLK[v.kind];
  if(G.inv.food>=2&&G.fed[v.kind]!=G.day){G.fed[v.kind]=G.day;G.inv.food-=2;pop(at(Math.floor(v.x/T),Math.floor((v.y-3)/T)),...L.gift);talk(L.name,'Two crops, for me? Take '+L.gift[1]+' '+L.gift[0]+'. We are even until tomorrow.',who);hud();save()}
  else talk(L.name,L.say[v.n++%L.say.length]+(G.fed[v.kind]!=G.day&&v.n%3==0?' Bring me two crops and I will trade.':''),who);return}
 if(G.bus&&busNow?.halt>=0&&Math.hypot(busNow.x-(p.x+DIR[p.dir][0]*12),busNow.y-(p.y+DIR[p.dir][1]*12))<20){
  if(G.p.some(q=>q.on&&q.pose==14)){hint('There are people on the bus.');return}G.bus=false;const t=tileOf(p);pop(t,'wood',6);pop(t,'stone',6);beep(180,.08);busKey='';talk('The bus','The bus is off the road for now. Put it back on any time.',who);save();return}
 {const a=animalAt(p);if(a>=0){const K=KINDS[G.farm[a][0]];talk(K.name,K.say[rnd(K.say.length)],who);K.snd();return}}
 const tf=reach(town,p,14);
 if(tf){townTalk(tf,who);return}
 const pal=reach(G.pals,p);
 if(pal){const K=FOES[pal.kind];talk(K.name,K.pal[rnd(K.pal.length)],who);return}
 p.swing=.18;
 const i=facing(p);if(i<0)return;
 if(unbuildVeh(i,who)||hitBld(i,who)||hitLot(i,who))return;
 const o=G.o[i];
 if(o=='S'||GROW[o])return;
 if(WET[o]){G.o[i]=WET[o];beep(620,.07);chips(i,'b');tell('chip',i,'b');save();return}
 if(o=='3'){G.o[i]='';G.harvest++;jobDo(who,'crop');pop(i,'food',2);pop(i,'seed',1);tune([523,784]);changed();return}
 if(!o&&G.glint.includes(i)){dig(i,who);return}
 if(!o){if(G.fl[i]&&!anyoneOn(i)&&!(G.fl[i]==6&&parked.has(i))){const k=G.fl[i];G.fl[i]=k==6?3:0;pop(i,k==2?'seed':k>=3?'stone':'wood',1);beep(180,.08);changed()}return}
 if(bedLike(o)&&G.sleep.some(z=>z[2]==i)){hint('Someone is sleeping in it.');return}
 // A locked door: from inside, it says how to unlock it; from outside it only knocks, unless nobody is in there.
 if(locked(i)){
  if(insideOf(p,i)){beep(150,.08);talk('The door','It is locked. To unlock it, place a door on it.',who);return}
  if(anyoneIn(i)){beep(110,.12);setTimeout(()=>beep(110,.12),140);talk('The door','Locked from inside.',who);return}
  G.h[i]=0;beep(392,.05);talk('The door','Nobody was inside, so it opened. It is unlocked now.',who);changed();return}
 const h=hp[i]??={n:{T:hasTool(0)?2:3,R:hasTool(1)?3:4,B:hasTool(1)?9:12}[o]||1,by:-1,t:-9};
 const team=o=='B'&&h.by>=0&&h.by!=who&&now-h.t<.9;
 h.n-=team?4:1;h.by=who;h.t=now;h.shake=.15;
 const c=o=='T'?'G':'RBsl'.includes(o)?'s':'n';
 beep(o=='T'||o=='w'||o=='d'?190:300,.05);chips(i,c);tell('chip',i,c);
 if(team){tune([440,660]);bits.push({icon:'team',x:i%W*T,y:(i/W|0)*T-10,vy:-14,t:.7})}
 if(h.n>0)return;
 delete hp[i];
 if(isWall(o)&&ht(i)>1){G.h[i]=ht(i)-1;for(const[k,v]of Object.entries(COST[o]))pop(i,k,v);changed();return}
 if(isWall(o))G.h[i]=0;
 if(o=='T'){G.o[i]=i%W>=MZ?'S':'';pop(i,'wood',3);pop(i,'seed',1);cnt('tree');jobDo(who,'tree');G.step=Math.max(G.step,1);beep(130,.15)}
 else if(o=='R'){G.o[i]='';pop(i,'stone',3);cnt('rock');jobDo(who,'rock')}
 else if(o=='B'){G.o[i]='';pop(i,'stone',8);cnt('rock');jobDo(who,'rock')}
 else{G.o[i]='';G.h[i]=0;delete G.things[i];delete G.notes[i];delete G.paint[i];for(const[k,v]of Object.entries(COST[o]))pop(i,k,v)}
 changed();
}
function canPlace(p,it){
 if(GROUPS[it.id]&&it.n==null)it=pieceOf(p,it.id);
 if(it.id=='%'||it.id=='~')return false;
 const i=facing(p);if(i<0)return false;
 // A door on a door, from inside: locks or unlocks it. It costs nothing.
 if(it.id=='d'&&G.o[i]=='d')return insideOf(p,i)&&!anyoneOn(i);
 for(const k in it.cost)if(G.inv[k]<it.cost[k])return false;
 if(it.bld!=null)return !bldWhy(p,it.bld);
 if(it.id=='#')return !lotWhy(p);
 if(deepSea(i)||boatOn(i)||!G.g[i]&&!G.fl[i])return false;
 if(it.id=='bus')return !G.bus&&roadAt(i)&&!anyoneOn(i)&&!parked.has(i)&&G.o.includes('U');
 if(ANIMAL[it.id]!=null)return G.farm.length<FARM_MAX&&!G.rf[i]&&!wheels(i)&&!blocked(i%W,i/W|0);
 if(it.id=='r')return !!roofSpot(i);
 if(isWall(it.id)&&G.o[i]==it.id)return ht(i)<MAXH;
 if(isWall(it.id)&&G.rf[i]&&!edgeOf(G.o[i]))return false;
 if(G.o[i]&&G.o[i]!='S')return false;
 // Roads and cycle tracks are kept clear for wheels: nothing is built on them.
 if(it.id=='Z')return G.fl[i]==3&&!parked.has(i)&&!anyoneOn(i)&&!G.p.some(q=>q.on&&q.pose>=6&&covers(q,i));
 if(wheels(i)&&!PATHS[it.id]&&VEH[it.id]==null)return false;
 if(it.id=='J')return !G.rf[i]&&!!(G.g[i]||G.fl[i])&&!anyoneOn(i)&&!blocksDoor(i)&&DIR.some(([dx,dy])=>inside(i%W+dx,(i/W|0)+dy)&&wheels(at(i%W+dx,(i/W|0)+dy)));
 if(VEH[it.id]!=null)return G.fl[i]==VEH_KIND[VEH[it.id]].lane&&!anyoneOn(i)&&!blocksDoor(i)&&!parked.has(i)&&G.veh.length<VEH_MAX&&!G.p.some(q=>q.on&&q.pose>=6&&tileOf(q)==i);
 if(solidObj(it.id)&&!flatItem(it.id)&&blocksDoor(i))return false;
 // A bed only goes inside a closed room.
 if(it.id=='e')return !G.o[i]&&!!enclosure(i)&&!!(G.g[i]||G.fl[i])&&!anyoneOn(i)&&!blocksDoor(i);
 if(it.id=='F'||it.id=='^'||it.id=='_')return(G.fl[i]!=1||(G.mb[i]|0)!=flKind(it))&&G.fl[i]<3&&!solidObj(G.o[i]);
 if(it.id=='L')return G.fl[i]!=2&&G.fl[i]<3&&G.g[i]>0&&!solidObj(G.o[i]);
 if(PATHS[it.id])return G.fl[i]<3&&!G.rf[i]&&!anyoneOn(i);
 if(it.id=='0')return G.g[i]==2&&G.fl[i]!=1&&G.fl[i]<3;
 if(it.id=='U')return !G.rf[i]&&!!(G.g[i]||G.fl[i])&&!anyoneOn(i)&&!blocksDoor(i)&&besideRoad(i);
 if(it.id=='E')return !G.rf[i]&&G.g[i]==2&&!G.fl[i]&&!anyoneOn(i)&&!blocksDoor(i);
 if(it.id=='I')return !G.rf[i]&&!!(G.g[i]||G.fl[i])&&!anyoneOn(i);
 if(it.id=='D')return !G.rf[i]&&!!(G.g[i]||G.fl[i])&&!anyoneOn(i);
 if(it.id=='9')return !G.rf[i]&&!!(G.g[i]||G.fl[i])&&!anyoneOn(i)&&byWater(i);
 return !!(G.g[i]||G.fl[i])&&!anyoneOn(i);
}
function place(p,style){
 let it=ITEMS[p.it];const i=facing(p);
 // Furniture: the piece chosen in the menu, or the last one if none was given.
 if(GROUPS[it.id]){const g=GROUPS[it.id];if(Number.isInteger(style))p[g.k]=style%g.list.length;it=pieceOf(p,it.id)}
 if(it.id=='W'){if(Number.isInteger(style))p.bk=style%BLD.length;it=BLD[p.bk|0]}
 // The roof again, on a house that has one: a new style, for free.
 if(it.id=='r'&&style!=null&&!roofSpot(i)){const t=roofTrouble(i);if(t?.roofed){for(const c of[...t.e.cells,...t.e.edge])if(G.rf[c])G.rs[c]=style&3;tune([523,659]);changed();return}}
 if(!canPlace(p,it))return;
 if(it.id=='d'&&G.o[i]=='d'){G.h[i]=G.h[i]?0:1;tune(G.h[i]?[523,392]:[392,523]);
  talk('The door',G.h[i]?'Locked. Nobody gets in from outside now, not even the night creatures. Place a door on it again to unlock it.':'Unlocked.',G.p.indexOf(p));changed();return}
 for(const[k,v]of Object.entries(it.cost))G.inv[k]-=v;
 if(it.id=='r'){const r=roofSpot(i);for(const c of r.cells){G.rf[c]=r.h;G.rs[c]=style&3}tune([392,523,659]);
  talk('The island','The roof is on. Only people inside can see into the room now.',G.p.indexOf(p));moment('roof'+LV,'The first roof went on, on the '+LEVELS[LV].name+'.')}
 else if(isWall(it.id)&&G.o[i]==it.id)G.h[i]=ht(i)+1;
 else if(it.id=='F'||it.id=='^'||it.id=='_'){if(G.fl[i]==1)pop(i,...(G.mb[i]>1?['coin',2]:G.mb[i]?['stone',2]:['wood',1]));G.fl[i]=1;const k=flKind(it);if(k)G.mb[i]=k;else delete G.mb[i];if(k==1)moment('marble','The first marble floor was laid.');if(k>1)moment('carpet','The first carpet was laid: '+it.name.toLowerCase()+'.');if(G.o[i]=='S')G.o[i]=''}
 else if(it.bld!=null)buildBld(p,it.bld);
 else if(VEH[it.id]!=null)buildVeh(p,it,i);
 else if(it.id=='#')buildLot(p);
 else if(it.id=='Z'){G.fl[i]=6;moment('zebra'+LV,'The first zebra crossing was painted, on the '+LEVELS[LV].name+'.')}
 else if(PATHS[it.id]){const k=PATHS[it.id];G.fl[i]=k;if(G.o[i]=='S')G.o[i]='';moment('path'+k+LV,'The first '+{3:'road',4:'footpath',5:'cycle track',7:'parking road'}[k]+' was laid, on the '+LEVELS[LV].name+'.')}
 else if(it.id=='L'){G.fl[i]=2;G.g[i]=2;delete G.mb[i];if(G.o[i]=='S')G.o[i]=''}else if(ANIMAL[it.id]!=null)addAnimal(ANIMAL[it.id],i,G.p.indexOf(p));
 else if(it.id=='bus'){G.bus=true;busKey='';moment('bus0','The island bus started its rounds.');beep(98,.25,0,.05,'sawtooth');beep(131,.2,.2,.04,'sawtooth');
  talk('The bus','The island bus is running! It goes round every bus stop the roads join up, and waits a moment at each. Stand by a stop and press the love key to get on.',G.p.indexOf(p))}
 else{G.o[i]=it.id;G.h[i]=isWall(it.id)?1:0}
 delete hp[i];{const w=G.p.indexOf(p);if(PATHS[it.id]||it.id=='Z')jobDo(w,'path');if(isWall(it.id))jobDo(w,'wall')}G.step=Math.max(G.step,it.id=='d'?3:2);if(it.id=='m')moment('fire','The first fire crackled in a fireplace.');if(it.id=='6')moment('stall','The first market stall opened.');if(it.id=='4'||it.id=='5')moment('mill'+it.id,'The first '+(it.id=='4'?'sawmill':'quarry')+' started work.');if(it.id=='9')moment('lighthouse','The first lighthouse was lit.');if(it.id=='E'){G.got[i]=G.day+1;moment('fruit','The first fruit tree was planted.')}if(it.id=='I'){G.got[i]=G.day;moment('hive','The first beehive went up.')}if(it.id=='U')moment('busstop','The first bus stop went up.');if(it.id=='@'){moment('board','The first noticeboard went up.');talk('Noticeboard','Every morning three jobs go up on it, for all of you to share. Do all three in one day for coins and love, and more for days in a row. Face it and press the love key to read them.',G.p.indexOf(p))}if(isWall(it.id))cnt('wall');if(it.id=='J')moment('light'+LV,'The first traffic light went up, on the '+LEVELS[LV].name+'.');
 if(it.id=='G'){const w=G.p.indexOf(p);if(Object.keys(G.things).length<THINGS_MAX)G.things[i]=[w];talk('Gift','Wrapped and ready. Someone else can open it: they face it and press the love key.',w)}
 changed();
}
// What a key press does: act here, or ask the host to.
function useHit(p,w,k){
 if(p.bi>=0){roomUse(p,w);return}
 const f=near(foes,p,f=>f.kind=='boss'?22:16);
 if(f){
  if(f.kind=='boss'){
   if(G.beat.includes(w)){const l=stillToFace();hint(l.length?'You already calmed it. Now it is player '+(l[0]+1)+'\'s turn.':'You already calmed it.');return}
   if(G.tired.includes(w)){hint('You are worn out. Try again tomorrow night.');return}
   if(f.by>=0){hint('Player '+(f.by+1)+' is facing it. Wait your turn.');return}}
  if(f.by<0)startBattle(f,w);return}
 // The boat: get off if you are in it, get in if you are facing it, or call it from an empty pier.
 if(inBoat(w)){useBoat(p,w,2);return}
 if(swimming(p)){beep(90,.1);hint('Swim back to land first.');return}
 {const kd=kidAt(p);if(kd){kidTalk(kd,w);return}}
 const fx_=p.x+DIR[p.dir][0]*12,fy_=p.y+DIR[p.dir][1]*12-3;
 if(G.boat){const[bx,by]=boatAt();if(Math.hypot(fx_-bx,fy_-(by-4))<15){useBoat(p,w,1);return}
  const d=docks.indexOf(facing(p));if(d>=0&&!G.boat.by.length){useBoat(p,w,3,d);return}}
 if(planeHere()){const[px,py]=planeXY();if(Math.hypot(fx_-px,fy_-(py-6))<20){openPlane(k??0,w);return}}
 if(guest()){p.swing=.18;beep(240,.03);send('h',p)}else hit(p,w);
}
function usePlace(p,w,k){
 if(swimming(p)&&!inBoat(w)){beep(90,.1);hint('Swim back to land first.');return}
 // Tools and paint open their own menus.
 if(ITEMS[p.it]?.id=='%'){if(!B&&!inBoat(w))openTools(k??0,w);return}
 if(p.bi>=0){beep(90,.1);hint('Nothing can be built indoors.');return}
 if(ITEMS[p.it]?.id=='~'){if(!B&&!inBoat(w))openPaint(k??0,w);return}
 // A town building: first choose which.
 if(k!=null&&ITEMS[p.it]?.id=='W'&&!B&&!inBoat(w)){openBld(k,w);return}
 // Furniture and Outdoors: first choose which piece, if there is room for it here. A piece with a rule of its own (a lighthouse by the water,
 // a tent out of doors, a bed in a closed room) opens the menu wherever another piece would fit, so you can switch to that one.
 if(k!=null&&GROUPS[ITEMS[p.it]?.id]&&!B&&!inBoat(w)&&(canPlace(p,{id:pieceOf(p,ITEMS[p.it].id).id,cost:{}})||(OWN_RULE.includes(pieceOf(p,ITEMS[p.it].id).id)||ITEMS[p.it].id=='_')&&GROUPS[ITEMS[p.it].id].list.some(q=>canPlace(p,{id:q.id,n:q.n,cost:{}})))){openGroup(k,w,ITEMS[p.it].id);return}
 // A roof: first choose its style. On a house that already has a roof, the same menu changes the style.
 if(k!=null&&ITEMS[p.it]?.id=='r'&&!B&&!inBoat(w)){const i=facing(p),ready=canPlace(p,ITEMS[p.it]),t=!ready&&roofTrouble(i);
  if(ready||t?.roofed){openRoof(k,w,!ready,t?.roofed?G.rs[t.e.cells.find(c=>G.rf[c])]|0:-1);return}}
 if(inBoat(G.p.indexOf(p))){beep(90,.1);hint('Get off the boat first: hit next to land.');return}
 const it=itemOf(p);
 if(!canPlace(p,it)){beep(90,.1);p.no=.3;const poor=Object.entries(it.cost).find(([k,v])=>G.inv[k]<v);
  const i=facing(p);
  if(it.id=='d'&&i>=0&&G.o[i]=='d')hint(anyoneOn(i)?'Someone is standing in the doorway.':'A door locks from inside: stand in the room, face its door, and place a door on it.');
  else if(poor)hint('Not enough '+poor[0]+'. '+it.name+' costs '+costText(it)+'.');else if(it.id=='0')hint('Crops grow on open grass.');
  else if(it.id=='L')hint('Grass goes on bare ground or over a floor.');
  else if(it.id=='e')hint('A bed goes inside a closed room: walls all the way round, and a door.');
  else if(it.id=='Z')hint(i>=0&&G.fl[i]==6?'There is a crossing here already.':i>=0&&G.fl[i]==3?'Someone or something is on the road there.':'A zebra crossing is painted on a road.');
  else if(it.id=='J'&&!poor&&i>=0&&!G.o[i]&&!wheels(i))hint(G.rf[i]?'A traffic light goes outside.':'A traffic light stands right beside a road or cycle track.');
  else if(it.id=='J'&&!poor&&i>=0&&wheels(i))hint('Not on the road: a traffic light stands beside it.');
  else if(it.bld!=null){const why=bldWhy(p,it.bld);hint(why=='built'?'This island has a '+it.name.toLowerCase()+' already. One of each.':why=='face'?'Face up, towards where it should stand: its front door goes on the square you face.':'The '+it.name.toLowerCase()+' needs clear land '+it.w+' wide and '+it.d+' deep beyond the square you face: no trees, walls, paths, water or people.')}
  else if(it.id=='#')hint('A car park needs clear land '+LOT_W+' wide and '+LOT_D+' deep where you face: no trees, walls, paths, water or people, and not in front of a door.');
  else if(VEH[it.id]!=null)hint(G.veh.length>=VEH_MAX?'That is as many vehicles as the island has room for ('+VEH_MAX+').':it.id=='O'?'A bicycle is built on an empty cycle track tile.':'A '+VEH_KIND[VEH[it.id]].name+' is built on an empty road tile.');
  else if(facing(p)>=0&&!G.g[facing(p)]&&!G.fl[facing(p)])hint('Nothing can be built on the water. Take the boat across.');
  else if(boatOn(facing(p)))hint('The boat is in the way.');
  else if(isWall(it.id)&&i>=0&&G.rf[i]&&!G.o[i])hint('A wall here would bring the roof down. Use the Inner wall to divide a house into rooms.');
  else if(it.id=='r'){roofShown=roofWhy(i).text;hint(roofShown)}
  else if(i>=0&&solidObj(it.id)&&!flatItem(it.id)&&!G.o[i]&&blocksDoor(i))hint('That would block the door. Leave the tiles in front of and behind a door free.');
  else if(isWall(it.id)&&i>=0&&G.o[i]==it.id)hint('This wall is as tall as it gets.');
  else if(it.id=='9'&&!poor&&i>=0&&!G.o[i]&&!byWater(i))hint('A lighthouse stands at the edge of the land, right beside the water.');
  else if(it.id=='D'&&!poor&&i>=0&&G.rf[i])hint('A tent goes outdoors, not under a roof.');
  else if(ANIMAL[it.id]!=null&&!poor)hint(G.farm.length>=FARM_MAX?'That is as many animals as one island can keep ('+FARM_MAX+').':'An animal needs an open spot outdoors, off the road.');
  else if(it.id=='U'&&!poor)hint('A bus stop stands right beside a road, outdoors.');
  else if(it.id=='bus'&&!poor)hint(G.bus?'This island has its bus already.':!G.o.includes('U')?'Put up a bus stop first, beside a road.':'The bus goes on an empty road tile.');
  else if(it.id=='E'&&!poor)hint('A fruit tree grows on open grass, outdoors.');
  else if(it.id=='I'&&!poor&&i>=0&&G.rf[i])hint('A beehive goes outdoors.');
  else if(FURN.includes(it)||OUTS.includes(it)||FARM.includes(it))hint(it.name+' needs an empty spot of ground or floor, with nobody standing on it.');return}
 beep(520,.06);guest()?send('p',p,p.it,GROUPS[ITEMS[p.it].id]?GROUPS[ITEMS[p.it].id].list.indexOf(it):ITEMS[p.it].id=='W'?it.bld:0):place(p);
}
const useNext=(p,n)=>{p.it=(typeof n=='number'?n:p.it+1)%ITEMS.length;beep(700,.03);hud();save()};

// ---------- tools, paint and trade ----------
// Tools are made once and shared by everyone, like the chest. An axe fells a tree in two hits instead of three;
// a pickaxe breaks a rock in three instead of four, and a boulder in nine instead of twelve.
const TOOLS=[{name:'Axe',cost:{wood:3,stone:2},say:'A sharp new axe. Trees come down in two hits now.'},
 {name:'Pickaxe',cost:{wood:2,stone:3},say:'A sturdy pickaxe. Rocks break in three hits now, and boulders in nine.'},
 {name:'Shovel',cost:{wood:2,stone:1},say:'A shovel. Look for something glinting in the sand, on either island, and hit it to dig.'}];
const hasTool=n=>!!((G.tools|0)&1<<n);
const TOOL_ICON={'&':[['k',3,6,9,7],['k',9,2,5,6],['w',4,7,7,5],['w',10,3,3,4],['p',11,1,2,1],['y',13,5,2,1],['k',11,4,1,1],['k',1,5,3,3],['w',2,6,1,1],['y',6,13,1,2],['y',9,13,1,2]],'%':[['k',2,1,7,7],['s',3,2,5,5],['w',3,2,1,5],['k',7,4,3,11],['n',8,5,1,9]],
 '~':[['k',2,5,12,10],['w',3,6,10,8],['p',3,6,10,3],['p',5,9,2,2],['p',10,9,1,3],['k',4,2,8,1],['k',3,3,1,3],['k',12,3,1,3]]};
function openTools(k,w){
 const opts=TOOLS.map((t,n)=>({st:n,label:t.name+(hasTool(n)?' (made)':' ('+costText(t)+')'),locked:hasTool(n)}));opts.push({st:-1,label:'Cancel'});
 pick={k,w,roof:1,tools:1,opts,sel:Math.max(0,TOOLS.findIndex((t,n)=>!hasTool(n))),title:'Make a tool, for everyone'};beep(560,.03);drawPick()}
// Paint for stone walls: the stones take the colour, the top of the wall a paler shade of it, and the mortar stays dark.
// [name, stones, top]
const PAINTS=[['Rose','#e7849c','#fbd3dc'],['Sunshine','#e9c34f','#fbeaa8'],['Mint','#6fcf98','#c9f1d6'],['Sky','#6fb0e8','#cfe6fa'],
 ['Lavender','#a58be0','#e2d7f8'],['Peach','#f0a56f','#fbdcc4'],['Sea','#3fb3aa','#bdebe6'],['Brick','#c8664e','#f1c2b4']];
const okPaint=v=>{const o={};if(v&&typeof v=='object'&&!Array.isArray(v))for(const k in v)if(/^\d+$/.test(k)&&+k<N&&Number.isInteger(v[k])&&v[k]>=0&&v[k]<PAINTS.length)o[k]=v[k];return o};
// Each painted wall shape, height and colour is drawn once into its own small canvas and kept, like a tall wall.
const paintedWalls=new Map();
function paintedWall(b,n,c,m){const key=b+','+n+','+c+','+m;let cv=paintedWalls.get(key);
 if(!cv){cv=document.createElement('canvas');cv.width=16;cv.height=24+(n-1)*8;const x=cv.getContext('2d'),[,st,top]=PAINTS[c],S_=m?greyOf(st):st,T_=m?greyOf(top):top;
  for(let L=0;L<n;L++){const oy=(n-1-L)*8;stoneArt(b)((k,a,y,w=1,h=1)=>{x.fillStyle=k=='s'?S_:k=='w'?T_:P[k][m];x.fillRect(a,y+oy,w,h)})}
  paintedWalls.set(key,cv)}
 return cv}
// The stone wall you face, and every stone wall joined to it, nearest first.
function wallRun(i){const seen=new Set([i]),q=[i];for(let n=0;n<q.length&&q.length<400;n++){const j=q[n],x=j%W,y=j/W|0;
  for(const[dx,dy]of DIR){const X=x+dx,Y=y+dy;if(!inside(X,Y))continue;const k=at(X,Y);if(!seen.has(k)&&G.o[k]=='s'){seen.add(k);q.push(k)}}}return q}
function openPaint(k,w,whole=false){const p=G.p[w],i=facing(p);
 if(i<0||G.o[i]!='s'){beep(90,.1);hint('Face a stone wall to paint it.');return}
 const opts=[{st:-2,label:whole?'Painting: the whole wall':'Painting: this tile'},...PAINTS.map(([n],c)=>({st:c,label:n}))];
 if(G.paint[i]!=null)opts.push({st:15,label:'Scrub it off'});opts.push({st:-1,label:'Cancel'});
 pick={k,w,roof:1,paint:1,whole,at:tileOf(G.p[w]),opts,sel:G.paint[i]!=null?G.paint[i]+1:1,title:'Paint, 1 coin a tile ('+G.inv.coin+' coins)'};beep(560,.03);drawPick()}
// The market stall buys what you grow and gather, up to five of a kind at a time.
const PRICE={food:2,egg:2,milk:3,wool:4,apple:2,honey:5},SELL=Object.keys(PRICE);
function openStall(k,w){const opts=[];
 SELL.forEach((g,st)=>{const n=Math.min(5,G.inv[g]|0);if(n)opts.push({st,label:'Sell '+n+' '+(n==1?RES_NAME[g].replace(/s$/,''):RES_NAME[g])+': '+n*PRICE[g]+' coins'})});
 if(!opts.length){talk('Market stall','Nothing to sell yet. Bring crops or fish (a fish counts as a crop) and they buy them, two coins each.',w);return}
 opts.push({st:-1,label:'Done'});pick={k,w,roof:1,stall:1,at:tileOf(G.p[w]),opts,sel:0,title:'Market stall ('+G.inv.coin+' coins)'};beep(560,.03);drawPick()}
// These run on the device that owns the island. a: 30 make tool b, 31 paint (b: colour, 15 scrub, +16 the whole wall),
// 32 sell good b.
function work(w,a,b,p){const i=facing(p);
 if(a==30){const t=TOOLS[b];if(!t||hasTool(b))return;const poor=Object.keys(t.cost).find(k=>G.inv[k]<t.cost[k]);
  if(poor){talk('Tools','Not enough '+RES_NAME[poor]+'. The '+t.name.toLowerCase()+' takes '+costText(t)+'.',w);return}
  for(const k in t.cost)G.inv[k]-=t.cost[k];G.tools=(G.tools|0)|1<<b;tune([523,659,784]);talk('Tools',t.say,w);
  moment('tool'+b,'Player '+(w+1)+' made the '+t.name.toLowerCase()+'.');hud();save();return}
 if(a==31){if(i<0||G.o[i]!='s')return;const c=b&15,tiles=b&16?wallRun(i):[i];
  if(c==15){for(const j of tiles)delete G.paint[j];beep(300,.08);hud();save();return}
  if(!PAINTS[c])return;const need=tiles.filter(j=>G.paint[j]!==c),n=Math.min(need.length,G.inv.coin|0);
  if(!n){talk('Paint',need.length?'Paint costs 1 coin a wall tile, and you have none. Sell crops at a market stall.':'It is that colour already.',w);return}
  for(const j of need.slice(0,n))G.paint[j]=c;G.inv.coin-=n;tune([659,784]);
  if(n<need.length)talk('Paint','Painted '+n+' tiles '+PAINTS[c][0].toLowerCase()+'. That was all the coins: '+(need.length-n)+' tiles still to do.',w);
  moment('paint','The first wall was painted '+PAINTS[c][0].toLowerCase()+'.');hud();save();return}
 if(a==36){const f=OUTFITS[b];if(!f)return;
  if(!(G.wr>>b&1)){const poor=Object.entries(f.cost).find(([k,v])=>G.inv[k]<v);if(poor){talk('The wardrobe','The '+f.name.toLowerCase()+' outfit costs '+costText(f)+'. Not enough '+RES_NAME[poor[0]]+'.',w);return}
   for(const[k,v]of Object.entries(f.cost))G.inv[k]-=v;G.wr|=1<<b;moment('outfit'+b,'The '+f.name.toLowerCase()+' outfit went into the wardrobe.')}
  G.fit[w]=b;tune([659,784,988]);talk('The wardrobe','Player '+(w+1)+' is wearing '+(b?'the '+f.name.toLowerCase()+' outfit':'everyday clothes')+'.',w);hud();save();return}
 if(a==34){const o=G.o[i];if(o!='E'&&o!='I')return;const g=G.got[i]??-1;
  if(o=='E'){if(G.day<g){talk('Fruit tree','Still a sapling. By tomorrow it will be a proper little tree, and the day after there will be apples.',w);return}
   if(G.day<=g){talk('Fruit tree','No apples yet. They will be ripe tomorrow.',w);return}
   G.got[i]=G.day;pop(i,'apple',3);cnt('fruit',3);jobDo(w,'farm',3);moment('apple','Player '+(w+1)+' picked the first apples.')}
  else{if(G.day<=g){talk('Beehive','The bees are busy. There will be honey tomorrow. They make more with flowers or crops close by.',w);return}
   const n=1+(bloomsNear(i)?1:0);G.got[i]=G.day;pop(i,'honey',n);cnt('fruit',n);jobDo(w,'farm',n);if(n<2)talk('Beehive','A jar of honey. Plant flowers or crops close by and the bees will make two.',w);moment('honey','Player '+(w+1)+' collected the first honey.')}
  tune([440,554,659]);hud();save();return}
 if(a==35){const A=G.farm[b];if(!A)return;const K=KINDS[A[0]];
  if(A[2]>=G.day){talk(K.name,K.done,w);K.snd();return}
  A[2]=G.day;const h=herd[b],j=h?at(Math.floor(h.x/T),Math.floor((h.y-3)/T)):A[1];pop(j>=0&&j<N?j:A[1],K.good,1);cnt('farm');jobDo(w,'farm');K.snd();tune([523,659,784]);
  moment('good'+A[0],'Player '+(w+1)+' collected the first '+K.good+'.');hud();save();return}
 if(a==33){const o=G.o[i];if(o!='4'&&o!='5')return;const n=G.prod[i]|0,what=o=='4'?'wood':'stone',name=o=='4'?'Sawmill':'Quarry';
  if(!n){const mins=Math.max(1,Math.ceil((MILL_MS-(Date.now()-G.prodT))/60000));talk(name,'Hard at work. The next '+(o=='4'?'log':'stone')+' is ready in about '+mins+' minute'+(mins>1?'s':'')+'. It keeps working while you are away, up to '+MILL_MAX+'.',w);return}
  G.prod[i]=0;pop(i,what,n);cnt('mill',n);tune([440,554,659]);hud();save();return}
 if(a==32){const g=SELL[b];if(!g||G.o[i]!='6')return;const n=Math.min(5,G.inv[g]|0);if(!n)return;
  G.inv[g]-=n;pop(tileOf(p),'coin',n*PRICE[g]);cnt('sold',n*PRICE[g]);jobDo(w,'sold',n*PRICE[g]);tune([784,988]);moment('sold','The first coins came in, at the market stall.');hud();save();return}
}

// ---------- mills, treasure, the lighthouse and tents ----------
// A sawmill and a quarry each make one wood or stone every two minutes, and keep up to ten. The clock is the real one,
// so they keep working while nobody is playing: come back later and they are full.
const MILL_MS=120000,MILL_MAX=10,GLINT_MAX=3;let glintT=0;
const okProd=v=>{const o={};if(v&&typeof v=='object'&&!Array.isArray(v))for(const k in v)if(/^\d+$/.test(k)&&+k<N&&Number.isInteger(v[k])&&v[k]>=0&&v[k]<=MILL_MAX)o[k]=v[k];return o};
const okGlint=v=>Array.isArray(v)?[...new Set(v.filter(i=>Number.isInteger(i)&&i>=0&&i<N))].slice(0,GLINT_MAX):[];
const bedLike=o=>o=='e'||o=='D';
const byWater=i=>DIR.some(([dx,dy])=>{const x=i%W+dx,y=(i/W|0)+dy;return x>=0&&y>=0&&x<W&&y<H&&!G.g[at(x,y)]&&!G.fl[at(x,y)]});
// At night or in fog, a lighthouse on the island lights the way: the boat sails quicker.
const beamOn=()=>(isNight()||G.wx.k=='fog')&&lamps.some(i=>G.o[i]=='9');
// Where the patch of light from lighthouse i is now: it sweeps round in a slow oval.
const beam=i=>{const a=calm?.6:now*.9;return[cx8(i)+Math.cos(a)*88,cy8(i)-28+Math.sin(a)*48]};
function workTick(){
 const mills=[];for(let i=0;i<N;i++)if(G.o[i]=='4'||G.o[i]=='5')mills.push(i);
 for(const k in G.prod)if(G.o[k]!='4'&&G.o[k]!='5')delete G.prod[k];
 for(const k in G.got)if(G.o[k]!='E'&&G.o[k]!='I')delete G.got[k];
 if(G.p.some(q=>q.on&&q.pose==14))moment('bus','Someone rode the bus for the first time.');
 achTick();
 for(const a of G.farm)if(blocked(a[1]%W,a[1]/W|0)){const x=a[1]%W,y=a[1]/W|0;let to=-1;for(let r=1;r<4&&to<0;r++)for(let dy=-r;dy<=r&&to<0;dy++)for(let dx=-r;dx<=r;dx++)if(!blocked(x+dx,y+dy)&&!G.rf[at(x+dx,y+dy)]){to=at(x+dx,y+dy);break}if(to>=0)a[1]=to}
 const t=Date.now();if(!mills.length||!(G.prodT<=t))G.prodT=t;
 else{const n=Math.floor((t-G.prodT)/MILL_MS);if(n>0){G.prodT+=n*MILL_MS;for(const i of mills)G.prod[i]=Math.min(MILL_MAX,(G.prod[i]|0)+n);save()}}
 // Now and then something glints in the sand, on either island: up to three at a time.
 G.glint=G.glint.filter(i=>G.g[i]==1&&!G.fl[i]&&!G.o[i]);
 if(++glintT>=45&&G.glint.length<GLINT_MAX){glintT=0;for(let k=0;k<60;k++){const i=rnd(N);if(G.g[i]==1&&!G.fl[i]&&!G.o[i]&&!deepSea(i)&&!G.glint.includes(i)&&!anyoneOn(i)){G.glint.push(i);break}}}
}
// Digging up a glint. Most are a few coins or seeds; some are driftwood and stones, some sea glass, and now and then a chest.
const TRINKETS=['A piece of sea glass, green as a bottle.','A tiny brass compass. It points at the café.','A shell with a pearl still in it.','An old key. Nobody knows what it opens.'];
function dig(i,w){
 if(!hasTool(2)){talk('The sand','Something glints in the sand. Make a shovel (Tools) to dig it up.',w);return}
 G.glint=G.glint.filter(j=>j!=i);cnt('dig');jobDo(w,'dig');chips(i,'a');tell('chip',i,'a');beep(200,.08);const r=Math.random();let say;
 if(r<.4){const n=3+rnd(6);pop(i,'coin',n);say='A little pouch of old coins: '+n+'.'}
 else if(r<.65){const n=2+rnd(3);pop(i,'seed',n);say='A buried bag of seeds: '+n+'.'}
 else if(r<.8){pop(i,'wood',4);pop(i,'stone',4);say='Driftwood and smooth stones, washed up and buried.'}
 else if(r<.93){pop(i,'coin',5);say=TRINKETS[rnd(TRINKETS.length)]+' The stall gives you 5 coins for it.'}
 else{pop(i,'coin',20);say='A little treasure chest! 20 coins inside.';moment('chest','Player '+(w+1)+' dug up a treasure chest.')}
 tune([523,659,784,1047]);talk('Treasure',say,w);moment('dig','Player '+(w+1)+' dug up buried treasure for the first time.');hud();save()}
// The glints: a little twinkle on the sand.
function glints(){for(const i of G.glint){const x=i%W*T+8,y=(i/W|0)*T+9,f=calm?1:Math.sin(now*4+i)*.5+.5;if(f<.25)continue;
 cx.fillStyle='#fff6c8';cx.fillRect(x-1,y-1,2,2);if(f>.65){cx.fillRect(x-3,y,6,1);cx.fillRect(x,y-3,1,6)}}}
// A lighthouse: white tower with red bands on a stone base, a gallery, and the lantern, lit at night. It is taller than a tile.
function drawLighthouse(c,X,Y,m,lit){const r=(k,x,y,w,h)=>{c.fillStyle=P[k][m];c.fillRect(X+x,Y+y,w,h)};
 r('k',2,14,12,10);r('s',3,15,10,8);r('w',3,15,10,1);r('k',4,-6,8,21);r('w',5,-5,6,19);r('p',5,-1,6,3);r('p',5,6,6,3);r('N',7,18,2,5);
 r('k',3,-8,10,3);r('s',4,-7,8,1);r('k',5,-15,6,8);c.fillStyle=lit?'#ffe27a':P.s[m];c.fillRect(X+6,Y-14,4,6);r('k',6,-17,4,2);r('p',7,-17,2,1)}
// Any piece, as it stands: most from the furniture recipes, the lighthouse drawn on its own.
function drawPiece(c,o,X,Y,m){if(o=='9')drawLighthouse(c,X,Y,m,false);else if(ANIMAL[o]!=null){for(const[k,x,y,w,h]of ANIMAL_ART[ANIMAL[o]]){c.fillStyle=P[k][m];c.fillRect(X+x,Y+y+8,w,h)}}
 else if(o=='E'){const r=(k,x,y,w,h)=>{c.fillStyle=P[k][m];c.fillRect(X+x,Y+y,w,h)};r('k',6,14,4,9);r('N',7,15,2,8);r('k',3,0,10,15);r('k',1,2,14,11);r('G',4,1,8,13);r('G',2,3,12,9);r('p',4,6,2,2);r('p',9,4,2,2);r('p',11,9,2,2)}
 else if(o=='bus'){const r=(k,x,y,w,h)=>{c.fillStyle=P[k][m];c.fillRect(X+x,Y+y,w,h)};r('k',0,9,16,12);r('y',1,10,14,9);r('w',2,11,3,3);r('w',6,11,3,3);r('w',10,11,3,3);r('p',1,16,14,1);r('k',2,19,4,3);r('k',10,19,4,3)}
 else if(FURN_ART[o])drawFurn(c,o,X,Y,m)}
// Two asleep in a tent: the flap is shut, and Zs drift up.
function tentSleepers(i,X,Y,m){if(!G.sleep.some(z=>z[2]==i))return;for(let y=13;y<22;y++){const h=tentDoor(y);cx.fillStyle=P.b[m];cx.fillRect(X+8-h,Y+y,h,1);cx.fillStyle=P.B[m];cx.fillRect(X+8,Y+y,h,1)}cx.fillStyle=P.k[m];cx.fillRect(X+8,Y+13,1,9);cx.fillStyle=P.y[m];cx.fillRect(X+6,Y+17,1,1);cx.fillRect(X+9,Y+17,1,1);
 if(!calm){cx.fillStyle='#fbf6ea';for(let k=0;k<2;k++){const t=(now*.7+k*.5)%1,zx=X+11+k*3+Math.round(Math.sin(t*6)*1.5),zy=Math.round(Y+4-t*12);cx.fillRect(zx,zy,3,1);cx.fillRect(zx+1,zy+1,1,1);cx.fillRect(zx,zy+2,3,1)}}}
// What a sawmill or quarry has ready: a little pile in front, up to three pieces.
function millStack(i,o,X,Y,m){const n=Math.min(3,Math.ceil((G.prod[i]|0)/3));for(let j=0;j<n;j++){const x=X+2+j*4,y=Y+21;
 cx.fillStyle=P.k[m];cx.fillRect(x,y,4,3);cx.fillStyle=P[o=='4'?'n':'s'][m];cx.fillRect(x,y,3,2);cx.fillStyle=P[o=='4'?'a':'w'][m];cx.fillRect(x,y,1,1)}}

// ---------- the farm ----------
// Each animal is [kind, home tile, the day its egg, wool or milk was last collected]. A new one has something to give straight away.
// Pieces with a placing rule of their own: with one of them chosen, the menu opens wherever another piece would fit.
const OWN_RULE=['9','D','e','E','I','hen','sheep','cow','U','bus'];
const FARM_MAX=12,ANIMAL={hen:0,sheep:1,cow:2};
const KINDS=[{name:'Hen',good:'egg',done:'She has laid today\'s egg already. There will be another tomorrow.',say:['Cluck.','Bok bok bok.','Cluck? Cluck.'],snd:()=>{beep(880,.04);beep(990,.05,.07)},speed:18},
 {name:'Sheep',good:'wool',done:'Shorn today already. The wool grows back by tomorrow.',say:['Baa.','Baaa-a-a.','Mehh.'],snd:()=>{beep(330,.18,0,.04,'sawtooth')},speed:12},
 {name:'Cow',good:'milk',done:'Milked today already. Come back tomorrow.',say:['Moo.','Mooooo.','Mrrrm.'],snd:()=>{beep(140,.35,0,.05,'sawtooth')},speed:10}];
const okFarm=v=>Array.isArray(v)?v.filter(a=>Array.isArray(a)&&[0,1,2].includes(a[0])&&Number.isInteger(a[1])&&a[1]>=0&&a[1]<N&&Number.isInteger(a[2])).slice(0,FARM_MAX).map(a=>[a[0],a[1],a[2]]):[];
const okGot=v=>{const o={};if(v&&typeof v=='object'&&!Array.isArray(v))for(const k in v)if(/^\d+$/.test(k)&&+k<N&&Number.isInteger(v[k]))o[k]=v[k];return o};
function addAnimal(k,i,w){G.farm.push([k,i,G.day-1]);KINDS[k].snd();moment('animal'+k,'A '+KINDS[k].name.toLowerCase()+' came to live on the '+LEVELS[LV].name+'.');
 talk(KINDS[k].name,['She will lay an egg a day. Face her and press the love key to collect it.','A sheep: wool once a day. Face her and press the love key.','A cow: milk once a day. Face her and press the love key.'][k],w)}
// Bees make more honey with flowers or crops within three tiles.
const bloomsNear=i=>{const x=i%W,y=i/W|0;for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const o=G.o[at(x+dx,y+dy)];if(inside(x+dx,y+dy)&&(o=='f'||o>='0'&&o<='3'))return true}return false};
// Where the animals are. Every device works it out the same way: each picks a spot near its home from the clock, a new one every
// few seconds, and ambles there; at night they go home and sleep. Nothing about where they stand goes over the network.
let herd=[];
const hsh=n=>{n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return(n^n>>>16)>>>0};
function herdTick(dt){
 if(herd.length!=G.farm.length)herd=G.farm.map((a,j)=>herd[j]&&herd[j].h==a[1]?herd[j]:{x:cx8(a[1]),y:cy8(a[1]),h:a[1],k:a[0],dir:3,walk:false});
 const t=Date.now()/7000,night=isNight();
 G.farm.forEach((a,j)=>{const h=herd[j];if(h.h!=a[1]||h.k!=a[0]){h.h=a[1];h.k=a[0];h.x=cx8(a[1]);h.y=cy8(a[1])}
  let tx=cx8(a[1]),ty=cy8(a[1]);
  if(!night){const r=hsh(j*131+a[1]*7+Math.floor(t+j*.37)),x=a[1]%W+r%7-3,y=(a[1]/W|0)+(r>>>4)%5-2;if(!blocked(x,y)&&!G.rf[at(x,y)]){tx=x*T+8;ty=y*T+14}}
  const v=KINDS[a[0]].speed*dt,dx=tx-h.x,dy=ty-h.y;h.walk=false;
  if(Math.abs(dx)>1){const nx=h.x+Math.sign(dx)*Math.min(v,Math.abs(dx));if(free(nx,h.y)){h.x=nx;h.walk=true;h.dir=dx<0?2:3}}
  if(Math.abs(dy)>1){const ny=h.y+Math.sign(dy)*Math.min(v,Math.abs(dy));if(free(h.x,ny)){h.y=ny;h.walk=true}}
  if(!free(h.x,h.y)){h.x=cx8(a[1]);h.y=cy8(a[1])}})}
// The animal just in front of player p, or -1.
function animalAt(p){const fx=p.x+DIR[p.dir][0]*12,fy=p.y-4+DIR[p.dir][1]*12;let best=-1,d=12;
 herd.forEach((h,j)=>{const k=Math.hypot(h.x-fx,h.y-5-fy);if(k<d&&j<G.farm.length){d=k;best=j}});return best}
// The animals, facing right; drawn flipped when they walk left.
const ANIMAL_ART=[
 [['k',2,6,3,3],['w',3,7,1,1],['k',3,8,9,6],['k',9,4,5,6],['w',4,9,7,4],['w',10,5,3,4],['n',5,10,3,1],['p',11,3,2,1],['y',13,7,2,1],['k',11,6,1,1],['y',6,14,1,2],['y',9,14,1,2]],
 [['k',2,5,12,8],['w',3,6,10,6],['a',5,8,1,1],['a',9,7,1,1],['a',7,10,1,1],['k',12,4,4,6],['k',11,4,1,2],['w',14,6,1,1],['k',4,13,2,3],['k',10,13,2,3]],
 [['k',0,5,1,5],['k',1,4,13,9],['w',2,5,11,7],['k',4,6,3,2],['k',8,9,3,2],['k',10,5,2,2],['k',12,2,4,7],['w',13,3,2,5],['p',13,7,3,2],['k',14,4,1,1],['a',12,1,1,1],['a',15,1,1,1],
  ['k',2,13,2,3],['k',5,13,2,3],['k',9,13,2,3],['k',11,13,2,3]]];
function drawAnimal(h){const i=at(Math.floor(h.x/T),Math.floor((h.y-3)/T)),m=i>=0&&i<N&&tint[i]>=.5?0:1,fl=h.dir==2,X=Math.round(h.x-8),Y=Math.round(h.y-16)-(h.walk&&!calm&&(now*8|0)&1?1:0);
 cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(X+3,Math.round(h.y)-1,10,2);
 for(const[k,x,y,w,hh]of ANIMAL_ART[h.k]){cx.fillStyle=P[k][m];cx.fillRect(fl?X+16-x-w:X+x,Y+y,w,hh)}
 if(isNight()&&!h.walk&&!calm){const t=(now*.6+h.h%7/7)%1;cx.fillStyle='#fbf6ea';const zx=X+(fl?2:12),zy=Math.round(Y+2-t*8);cx.fillRect(zx,zy,3,1);cx.fillRect(zx+1,zy+1,1,1);cx.fillRect(zx,zy+2,3,1)}}
// A fruit tree: a sapling on the day it is planted, then a little round tree; white blossom while the apples grow, red apples when ripe.
function fruitTree(i,X,Y,m){const g=G.got[i]??-1,r=(k,x,y,w,h)=>{cx.fillStyle=P[k][m];cx.fillRect(X+x,Y+y,w,h)};
 if(G.day<g){r('k',7,12,3,11);r('N',8,13,1,10);r('k',4,10,4,4);r('G',5,11,2,2);r('k',9,8,4,4);r('G',10,9,2,2);return}
 r('k',6,14,4,9);r('N',7,15,2,8);r('k',3,0,10,15);r('k',1,2,14,11);r('G',4,1,8,13);r('G',2,3,12,9);r('g',4,2,6,4);r('g',3,4,3,3);
 if(G.day>g){r('p',4,6,2,2);r('p',9,4,2,2);r('p',11,9,2,2);r('p',6,10,2,2);r('w',4,6,1,1);r('w',9,4,1,1)}else{r('w',5,7,1,1);r('w',10,5,1,1);r('w',11,10,1,1);r('w',7,11,1,1)}}
// Bees round a hive by day, and a honey jar in front once there is honey to collect.
function hiveBees(i,X,Y,m){if(G.day>(G.got[i]??-1)){cx.fillStyle=P.k[m];cx.fillRect(X+11,Y+18,4,5);cx.fillStyle=P.y[m];cx.fillRect(X+12,Y+19,2,3);cx.fillStyle=P.w[m];cx.fillRect(X+12,Y+19,1,1)}
 if(calm||isNight())return;for(let k=0;k<3;k++){const a=now*(2+k*.7)+k*2.1,bx=Math.round(X+8+Math.cos(a)*(6+k*2)),by=Math.round(Y+12+Math.sin(a*1.3)*5);cx.fillStyle='#1a1628';cx.fillRect(bx,by,2,1);cx.fillStyle='#f7c948';cx.fillRect(bx,by,1,1)}}

// ---------- the bus ----------
// Bus stops stand beside roads. Once the island has a bus, it goes round the stops by itself: from the first stop to the
// nearest one the roads join, then the nearest after that, and back, waiting BUS_WAIT seconds at each. Where it is comes
// from the clock, the same on every device, like the farm animals, so nothing about it goes over the network but G.bus.
// Riding it is pose 14: the flags byte already tells everyone, and each device keeps its own riders on its own bus.
const BUS_SPEED=110,BUS_WAIT=6;let busRoute=null,busKey='',busNow=null,busKeyT=0;
const roadAt=i=>i>=0&&i<N&&(G.fl[i]==3||G.fl[i]==6);
const besideRoad=i=>DIR.some(([dx,dy])=>{const x=i%W+dx,y=(i/W|0)+dy;return inside(x,y)&&roadAt(at(x,y))});
function busHalt(s){for(const[dx,dy]of DIR){const x=s%W+dx,y=(s/W|0)+dy;if(inside(x,y)&&roadAt(at(x,y)))return at(x,y)}return -1}
function roadPath(a,b){if(a==b)return[a];const prev=new Int16Array(N).fill(-1);prev[a]=a;const q=[a];
 for(let h=0;h<q.length;h++){const i=q[h];for(const[dx,dy]of DIR){const x=i%W+dx,y=(i/W|0)+dy;if(!inside(x,y))continue;const j=at(x,y);if(prev[j]>=0||!roadAt(j))continue;prev[j]=i;
  if(j==b){const p=[b];let k=b;while(k!=a){k=prev[k];p.push(k)}return p.reverse()}q.push(j)}}return null}
function busPlan(){const stops=[];for(let i=0;i<N;i++)if(G.o[i]=='U'){const h=busHalt(i);if(h>=0&&!stops.some(t=>t.h==h))stops.push({s:i,h})}
 if(!stops.length)return null;const first=stops[0],order=[first],legs=[];let here=first,left=stops.slice(1);
 while(left.length){let best=null,bp=null;for(const t of left){const p=roadPath(here.h,t.h);if(p&&(!bp||p.length<bp.length)){best=t;bp=p}}if(!best)break;legs.push(bp);order.push(best);left=left.filter(t=>t!=best);here=best}
 if(order.length<2)return{stops:order,legs:[],times:[],T:0};
 legs.push(roadPath(here.h,first.h));const times=legs.map(p=>(p.length-1)*T/BUS_SPEED);return{stops:order,legs,times,T:times.reduce((a,b)=>a+b,0)+BUS_WAIT*order.length}}
// Where the bus is (from the clock, the same everywhere), then over into the left lane on a two-lane road: worked out
// on each device, eased in, and over into the other lane while something stands in its lane just ahead.
let busOx=0,busOy=0,busLT=0,busTx=0,busTy=0;
function busTick(){busAt();const dt=Math.min(.1,Math.max(0,now-busLT));busLT=now;if(!busNow){busOx=busOy=0;return}
 let tx=0,ty=0;const b=busNow;
 if(b.halt<0){const ln=lanesAt(b.x,b.y,b.dir);if(ln){const here=at(Math.floor(b.x/T),Math.floor((b.y-3)/T));
   let pick=ln[0];const L=ln[0],X=(L%W-here%W)*T,Y=((L/W|0)-(here/W|0))*T,a2=vbox(b.x+X+DIR[b.dir][0]*22,b.y+Y+DIR[b.dir][1]*22,4,b.dir);
   const busy=box=>G.p.some(q=>q.on&&q.pose>=6&&q.pose<=9&&vhit(box,vbox(q.x,q.y,q.pose-6,q.dir)))||(G.veh||[]).some(v=>v.by<0&&vhit(box,vbox(v.x,v.y,v.k,v.d)));
   if(busy(a2))pick=ln[1];tx=(pick%W-here%W)*T;ty=((pick/W|0)-(here/W|0))*T}
   // Across a junction (no lanes for a tile or two) it holds its lane, while there is road there.
   else if(roadT(Math.floor((b.x+busTx)/T),Math.floor((b.y+busTy-3)/T))){tx=busTx;ty=busTy}}
 busTx=tx;busTy=ty;
 const e=Math.min(1,dt*5);busOx+=(tx-busOx)*e;busOy+=(ty-busOy)*e;b.x+=busOx;b.y+=busOy}
function busAt(){
 if(!G.bus){busNow=null;return}
 if(now>=busKeyT||!busKey){busKeyT=now+1;let k='',rc=0,rs=0;for(let i=0;i<N;i++){if(G.o[i]=='U')k+=i+',';if(roadAt(i)){rc++;rs+=i}}k+='/'+rc+'/'+rs;if(k!=busKey){busKey=k;busRoute=busPlan()}}
 const R=busRoute;if(!R){busNow=null;return}
 if(!R.legs.length){const h=R.stops[0].h;busNow={x:cx8(h),y:cy8(h),dir:3,halt:0};return}
 let t=(Date.now()/1000)%R.T;
 for(let k=0;k<R.stops.length;k++){
  if(t<BUS_WAIT){const h=R.stops[k].h;busNow={x:cx8(h),y:cy8(h),dir:busNow?.dir??3,halt:k};return}t-=BUS_WAIT;
  if(t<R.times[k]){const p=R.legs[k],f=t*BUS_SPEED/T,j=Math.max(0,Math.min(p.length-2,Math.floor(f))),a=p[j],b=p[j+1],u=f-j;
   busNow={x:cx8(a)+(cx8(b)-cx8(a))*u,y:cy8(a)+(cy8(b)-cy8(a))*u,dir:b-a==1?3:b-a==-1?2:b-a==W?0:1,halt:-1};return}t-=R.times[k]}
 busNow=null}
function boardBus(p,w){p.pose=14;p.walk=false;p.kite=false;p.x=p.tx=busNow.x;p.y=p.ty=busNow.y;beep(392,.06);beep(523,.08,.08);
 hint('You get on the bus. It goes round the stops along the roads. Press '+loveKeyFor(w)+' at a stop to get off.')}
function busRide(p,w){if(!busNow){hopOff(p,w,'The bus has stopped running, so you get off.');return}p.x=p.tx=busNow.x;p.y=p.ty=busNow.y;p.dir=busNow.dir;p.walk=false}
function busOff(p,w){if(busNow&&busNow.halt>=0)hopOff(p,w,'You get off at the stop.');else{beep(90,.1);hint('The bus only stops at bus stops. Press '+loveKeyFor(w)+' when it stops.')}}
function busInfo(w){const R=G.bus?busRoute:null;
 talk('Bus stop',!G.bus?'No bus yet. Build one from Outdoors, on a road: it will go round all the stops the roads join.':!R||R.stops.length<2?'The bus waits here. Put up another stop that a road joins to, and it will start going round.':
  busNow?.halt>=0&&R.stops[busNow.halt]?'The bus is at a stop now. Stand by it and press the love key to get on.':'The bus goes round '+R.stops.length+' stops, about every '+Math.max(1,Math.round(R.T/60))+' minute'+(Math.round(R.T/60)>1?'s':'')+'. Wait here: it will come.',w)}
// A yellow bus with a red stripe. The faces of whoever rides it show in the windows.
function drawBus(){const b=busNow,x=Math.round(b.x),y=Math.round(b.y),side=b.dir>=2,f=b.dir==2?-1:1,K='#1a1628',Yc='#f7c948',Gl='#9fd8f2',
 R=(a,c,w,h,col)=>{cx.fillStyle=col;cx.fillRect(side&&f<0?2*x-a-w:a,c,w,h)},riders=[0,1,2,3].filter(w=>G.p[w].on&&G.p[w].pose==14);
 cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(x-(side?16:10),y-1,side?32:20,2);
 if(side){R(x-17,y-21,34,18,K);R(x-16,y-20,32,16,Yc);R(x-16,y-20,32,1,'rgba(255,255,255,.4)');
  for(let j=0;j<4;j++){R(x-14+j*7,y-18,5,6,Gl);const w=riders[j];if(w!=null){R(x-13+j*7,y-16,3,4,'#fbf6ea');R(x-13+j*7,y-17,3,1,PC[w])}}
  R(x+13,y-18,3,9,Gl);R(x-16,y-10,32,2,'#ef5d78');R(x+4,y-9,5,5,'#d9a92f');R(x-12,y-6,6,6,K);R(x+6,y-6,6,6,K);R(x-10,y-4,2,2,'#8d8a96');R(x+8,y-4,2,2,'#8d8a96');R(x+16,y-8,1,2,'#fbf6ea');R(x-17,y-8,1,2,'#ef5d78')}
 else{R(x-11,y-22,22,19,K);R(x-10,y-21,20,17,Yc);R(x-9,y-19,18,7,Gl);riders.forEach((w,j)=>{R(x-8+j*4,y-17,3,4,'#fbf6ea');R(x-8+j*4,y-18,3,1,PC[w])});
  R(x-10,y-10,20,2,'#ef5d78');R(x-9,y-7,3,2,b.dir==0?'#fbf6ea':'#ef5d78');R(x+6,y-7,3,2,b.dir==0?'#fbf6ea':'#ef5d78');R(x-9,y-4,4,4,K);R(x+5,y-4,4,4,K);R(x-6,y-24,12,3,K);R(x-5,y-23,10,1,'#fbf6ea')}}

// ---------- the school ----------
// Miss Oak gives a lesson: a question with three answers. The first right answer each day is worth 2 coins, and any
// school-age child who came along with that player (following them in) grows a day older. Checked on the island's device.
const LESSONS=[
 ['How many legs does a spider have?',['Six','Eight','Ten'],1],['What do bees make?',['Honey','Milk','Wool'],0],['Which of these is not a fish?',['Salmon','Cod','Dolphin'],2],
 ['How many days are in a week?',['Five','Seven','Ten'],1],['What gives us wool?',['A cow','A hen','A sheep'],2],['Which way does the sun rise?',['In the east','In the west','In the north'],0],
 ['What is frozen water called?',['Steam','Ice','Fog'],1],['How many seasons are there in a year?',['Two','Four','Six'],1],['What do caterpillars turn into?',['Bees','Butterflies','Birds'],1],
 ['Which is the biggest?',['A cat','A whale','A horse'],1],['What colour do you get from blue and yellow?',['Green','Purple','Orange'],0],['Where does a lighthouse stand?',['In a forest','By the sea','On a roof'],1],
 ['What do plants need to grow?',['Light and water','Sand and stones','Nothing at all'],0],['How many sides does a triangle have?',['Three','Four','Five'],0],['What is 7 and 5?',['11','12','13'],1],
 ['What does a compass point to?',['The north','The moon','The café'],0],['Which animal lays eggs?',['A cow','A hen','A sheep'],1],['What is the tide?',['The sea going in and out','A kind of fish','A big wave once a year'],0],
 ['What is 3 times 4?',['7','12','14'],1],['Which of these is a planet?',['The sun','Mars','The moon'],1],['What makes a rainbow?',['Sunlight through rain','Paint in the sky','Wind'],0],
 ['How many hours are in a day?',['12','24','48'],1],['Which is a fruit?',['A carrot','An apple','A potato'],1],['What do you call a baby sheep?',['A kid','A calf','A lamb'],2]];
function openLesson(w,nm){const q=rnd(LESSONS.length),L=LESSONS[q];talk(nm,L[0],w);
 pick={k:mine.indexOf(w),w,roof:1,lesson:q,opts:L[1].map((label,j)=>({label,j})).concat([{label:'I do not know',j:-1}]),sel:0,title:L[0]};beep(560,.03);drawPick()}
function lesson(w,q,a){const p=G.p[w],L=LESSONS[q];if(!L||p.bi!=9)return;
 if(a!=L[2]){beep(150,.15);talk('Miss Oak','Not quite: it is '+L[1][L[2]].toLowerCase()+'. Try another one!',w);return}
 if(G.les?.d!=G.day)G.les={d:G.day,m:0};cnt('lesson');tune([523,659,784,1047]);
 if(G.les.m>>w&1){talk('Miss Oak','Right! Well done. (The coins are for the first right answer each day.)',w);save();return}
 G.les.m|=1<<w;G.inv.coin+=2;const kids=G.kids.filter(k=>kidLead(k)==w&&(kidStage(k)==2||kidStage(k)==3));for(const k of kids)k.d-=1;
 talk('Miss Oak','Right! Top marks, and 2 coins for your trouble.'+(kids.length?' '+kids.map(k=>k.nm).join(' and ')+' listened in, and grew a day older.':''),w);
 moment('lesson'+w,'Player '+(w+1)+' got a lesson right at the school.');hud();save()}

// ---------- outfits ----------
// Bought once, for the island (G.wr, a bit for each), with wool or coins; anyone can wear any that are bought (G.fit, one each).
const OUTFITS=[{name:'Everyday',cost:{}},{name:'Sailor',cost:{coin:6}},{name:'Farmer',cost:{wool:1}},{name:'Winter knit',cost:{wool:2}},{name:'Party',cost:{coin:8}},{name:'Beach',cost:{coin:4}},{name:'Night sky',cost:{coin:12}}];
const okFit=v=>[0,1,2,3].map(j=>Array.isArray(v)&&Number.isInteger(v[j])&&OUTFITS[v[j]]?v[j]:0);
function openWardrobe(k,w){const on=G.fit[w]|0,opts=OUTFITS.map((f,st)=>({st,label:f.name+(st==on?' (wearing)':G.wr>>st&1?'':' ('+costText(f)+')')}));opts.push({st:-1,label:'Cancel'});
 pick={k,w,roof:1,ward:1,at:tileOf(G.p[w]),opts,sel:on,title:'Player '+(w+1)+': what to wear?'};beep(560,.03);drawPick()}
const worn=[0,0,0,0];
function dressTick(){for(let w=0;w<4;w++){const o=G.fit?.[w]|0;if(worn[w]===o)continue;worn[w]=o;const c=['p','y','b','G'][w];
 for(let d=0;d<4;d++)for(let f=0;f<2;f++){const sp=HERO[w][d][f];sp.draw=heroDraw(c,w,d,f,o);paintSprite(sp)}}}

// ---------- achievements ----------
// Goals for the whole island, with progress. Counted on the island's device (G.cnt) and sent with the stats, so everyone's
// book shows the same. Each one, once reached, goes in the memories too.
const CNT_KEYS=['wall','tree','rock','sold','farm','fruit','mill','dig','lesson','pct','town','board'];
const cnt=(k,n=1)=>{if(!guest())G.cnt[k]=(G.cnt[k]|0)+n};
const okCnt=v=>{const o={};if(v&&typeof v=='object')for(const k of CNT_KEYS)if(Number.isInteger(v[k])&&v[k]>0)o[k]=Math.min(v[k],1e9);return o};
const c_=k=>G.cnt[k]|0;
const ACH=[
 ['builder','Builder','Put up 100 walls.',100,()=>c_('wall')],['roof','A roof over our heads','Put a roof on a house.',1,()=>Object.keys(G.seen).some(k=>/^roof\d/.test(k))?1:0],
 ['colour','Full colour','Bring an island all the way back to colour.',100,()=>c_('pct')],['trees','Lumberjack','Fell 50 trees.',50,()=>c_('tree')],
 ['rocks','Rock breaker','Break 50 rocks or boulders.',50,()=>c_('rock')],['love','Sweethearts','Reach 500 love between two players.',500,()=>Math.max(0,...Object.values(G.love))],
 ['days','Settled in','Live on the island for 30 days.',30,()=>G.day],['trade','Trader','Earn 100 coins at the market stall.',100,()=>c_('sold')],
 ['farm','Farmer','Collect 30 eggs, milk or wool.',30,()=>c_('farm')],['orchard','Orchard keeper','Pick 30 apples or jars of honey.',30,()=>c_('fruit')],
 ['mill','Industry','Collect 50 wood or stone from sawmills and quarries.',50,()=>c_('mill')],['dig','Treasure hunter','Dig up 10 buried treasures.',10,()=>c_('dig')],
 ['town','Town planner','Build 5 town buildings on one island.',5,()=>c_('town')],['family','Family','Raise a child.',1,()=>G.kids.length],
 ['pet','Best friends','Adopt a pet.',1,()=>Object.keys(G.seen).some(k=>/^pet\d/.test(k))?1:0],['swim','Making a splash','Go for a swim.',1,()=>G.seen.swim?1:0],
 ['bus','All aboard','Ride the bus.',1,()=>G.seen.bus?1:0],['school','Top of the class','Get 10 lessons right at the school.',10,()=>c_('lesson')],
 ['dress','Dressed up','Have 3 outfits in the wardrobe, besides everyday clothes.',3,()=>{let n=0;for(let j=1;j<OUTFITS.length;j++)n+=G.wr>>j&1;return n}],
 ['explore','Explorer','Open all six islands.',6,()=>Math.min(6,(G.top|0)+1)],['team','Team players','Do all the island board jobs on 10 days.',10,()=>c_('board')]];
const okAch=v=>{const o={};if(v&&typeof v=='object')for(const a of ACH)if(Number.isInteger(v[a[0]]))o[a[0]]=v[a[0]];return o};
function achTick(){if(guest())return;G.cnt.pct=Math.max(G.cnt.pct|0,G.pct|0);G.cnt.town=Math.max(G.cnt.town|0,G.bld.length);
 const got=[];for(const[id,name,,n,val]of ACH)if(G.ach[id]==null&&val()>=n){G.ach[id]=G.day;moment('ach'+id,'Achievement: '+name+'.');got.push(id)}if(got.length){cheer(got);save()}}
// Several reached at once are told together, so none is missed.
function cheer(ids){const a=ACH.filter(x=>ids.includes(x[0]));if(!a.length)return;tune([523,659,784,1047,1319]);
 hint(a.length==1?'Achievement: '+a[0][1]+'! '+a[0][2]+' (See Memories.)':'Achievements: '+a.map(x=>x[1]).join(', ')+'! (See Memories.)')}
// A guest hears about new ones when the stats bring them; the first stats after joining only fill the list.
let achKnown=null;function achNote(a){if(achKnown)cheer(Object.keys(a).filter(k=>achKnown[k]==null));achKnown={...a};G.ach=a}
function showAch(){const box=$('achlist');if(!box)return;let got=0;
 box.replaceChildren(...ACH.map(([id,name,how,n,val])=>{const li=document.createElement('li'),b=document.createElement('b'),v=Math.min(n,val()),done=G.ach[id]!=null;got+=done;
  li.className=done?'done':'';b.textContent=(done?'\u2713 ':'')+name;const sm=document.createElement('span');sm.textContent=done?'Day '+G.ach[id]:n>1?v+' / '+n:'';
  const bar=document.createElement('i');bar.style.width=Math.round(100*v/n)+'%';li.append(b,sm,document.createElement('br'),how,bar);return li}));
 $('achn').textContent=got+' of '+ACH.length}
function bookTab(ach){$('tabmem').setAttribute('aria-pressed',!ach);$('tabach').setAttribute('aria-pressed',ach);for(const id of['us','bookempty','booklist'])$(id).classList.toggle('off',ach);$('achbox').hidden=!ach;if(ach)showAch()}
$('tabmem').onclick=()=>bookTab(false);$('tabach').onclick=()=>bookTab(true);

// ---------- the island board ----------
// Once a noticeboard is up, three jobs go up every morning for everyone to share: two kinds of work, and one thing to do
// together (when two or more are playing). Each counts who did how much. All three in one day pays coins, more for days
// in a row, and love for everyone playing. Kept on the island's own device (G.jobs) and sent with the stats.
// [what it says, how many, the work it is (w) or a thing done together (u), when it can come up]
const JOBS={
 tree:['Fell trees',6,'w',()=>true],rock:['Break rocks',6,'w',()=>true],path:['Lay path tiles',10,'w',()=>true],
 wall:['Put up walls',8,'w',()=>true],fish:['Catch fish',3,'w',()=>true],crop:['Harvest crops',4,'w',()=>G.harvest>0],
 sold:['Earn coins at the market stall',12,'w',()=>!!G.seen.stall],farm:['Collect from the farm',3,'w',()=>G.farm.length>0||G.o.includes('E')||G.o.includes('I')],
 dig:['Dig up buried treasure',2,'w',()=>hasTool(2)],
 hug:['Hug each other',3,'u',()=>true],dance:['Dance together a while',3,'u',()=>true],sit:['Sit together a while',4,'u',()=>true],
 meal:['Share a meal',1,'u',()=>G.harvest>0||G.meal>0],ride:['Go for a ride together',3,'u',()=>G.veh.length>0],fire:['Sit by a fire together',3,'u',()=>G.o.includes('m')||G.o.includes('K')]};
const okJobs=v=>{const J={d:0,j:[],s:0,ld:0};if(!v||typeof v!='object')return J;
 if(num_(v.d,1,1e7)&&Array.isArray(v.j))J.j=v.j.filter(e=>Array.isArray(e)&&Object.hasOwn(JOBS,e[0])&&Array.isArray(e[1])&&e[1].length==4&&e[1].every(n=>num_(n,0,1e6))).slice(0,3).map(e=>[e[0],e[1].map(n=>n|0)]);
 if(J.j.length)J.d=v.d|0;J.s=num_(v.s,0,1e6)?v.s|0:0;J.ld=num_(v.ld,0,1e7)?v.ld|0:0;return J};
const jobSum=e=>e[1][0]+e[1][1]+e[1][2]+e[1][3],jobDone=e=>jobSum(e)>=JOBS[e[0]][1];
// Days in a row so far, and the pay for doing all three: 10 coins, and 2 more for each day of the run, up to 20.
const jobRun=J=>J.ld>=G.day-1?J.s:0,jobPay=s=>10+2*Math.min(Math.max(s,1)-1,5);
function jobsTick(){if(guest()||!G.seen.board||G.jobs.d==G.day)return;const was=jobCopy(),two=G.p.filter(p=>p.on).length>1;
 const pool=k=>Object.keys(JOBS).filter(id=>JOBS[id][2]==k&&JOBS[id][3]()).sort(()=>Math.random()-.5);
 const ids=two?[...pool('w').slice(0,2),...pool('u').slice(0,1)]:pool('w').slice(0,3);
 G.jobs.d=G.day;G.jobs.j=ids.map(id=>[id,[0,0,0,0]]);jobNote(was,G.jobs);save()}
const jobCopy=()=>({...G.jobs,j:G.jobs.j.map(e=>[e[0],[...e[1]]])});
// Player w did n of job id. On the island's own device only.
function jobDo(w,id,n=1){const J=G.jobs;if(guest()||!(w>=0&&w<4)||!J||J.d!=G.day||J.ld==J.d)return;const e=J.j.find(e=>e[0]==id);if(!e||jobDone(e))return;
 const was=jobCopy();e[1][w]+=n;
 if(J.j.every(jobDone)){J.s=J.ld==J.d-1?J.s+1:1;J.ld=J.d;const pay=jobPay(J.s),on=[0,1,2,3].filter(o=>G.p[o].on);
  pop(tileOf(G.p[w]),'coin',pay);cnt('board');
  for(let x=0;x<on.length;x++)for(let y=x+1;y<on.length;y++){const a=on[x],b=on[y];G.love[pairKey(a,b)]=loveOf(a,b)+5;showLove(a,b,3,5);tell('love',a,b,3,5)}
  moment('board1','The island board: every job done in one day, for the first time.');
  if([3,7,14,30].includes(J.s))moment('board'+J.s,'The island board: all the jobs done '+J.s+' days in a row.');hud();save()}
 jobNote(was,J)}
// What changed on the board, told to whoever is looking: new jobs, a job done, all done. Guests see it from the stats.
function jobNote(a,b){if(b.d!=a.d){if(a.d&&b.j.length)hint('New jobs are up on the island board for day '+b.d+'. Read them at a noticeboard.');return}
 if(b.ld==b.d&&a.ld!=b.d){tune([523,659,784,1047,1319]);hint('Island board: all '+b.j.length+' jobs done! '+jobPay(b.s)+' coins, and love for everyone.'+(b.s>1?' '+b.s+' days in a row.':''));return}
 b.j.forEach((e,k)=>{if(jobDone(e)&&a.j[k]&&!jobDone(a.j[k])){tune([659,784]);hint('Island board: "'+JOBS[e[0]][0]+'" is done. '+b.j.filter(jobDone).length+' of '+b.j.length+'.')}})}
let jobKnown=false;function jobsGot(v){const a=G.jobs,b=okJobs(v);G.jobs=b;if(jobKnown&&a)jobNote(a,b);jobKnown=true}
function openBoard(k,w){const J=G.jobs,run=jobRun(J);
 if(J.d!=G.day||!J.j.length){talk('Noticeboard','Nothing up yet. New jobs go up every morning.',w);return}
 const who=o=>o==w?'you':'player '+(o+1);
 const opts=J.j.map(e=>{const[say,n,kind]=JOBS[e[0]],t=jobSum(e),by=[0,1,2,3].filter(o=>e[1][o]>0);
  return{label:(t>=n?'\u2713 ':'')+say+': '+Math.min(t,n)+' of '+n+(kind=='w'&&by.length>1?' ('+by.map(o=>who(o)+' '+e[1][o]).join(', ')+')':'')}});
 opts.push({label:J.ld==J.d?'All done today! New jobs tomorrow.':'All '+J.j.length+': '+jobPay(J.ld==J.d-1?J.s+1:1)+' coins, and love'});
 pick={k,w,roof:1,board:1,opts,sel:opts.length-1,title:'Island board, day '+G.day+(run?' ('+run+' day'+(run>1?'s':'')+' in a row)':'')};beep(560,.03);drawPick()}

// ---------- swimming ----------
// Players can swim in the water round the islands, but not out into the open sea between them: that is what the boat is for.
// Swimming is slow, nothing can be built or hit from the water, and on the polar island the water is icy.
const wetTile=i=>i>=0&&i<N&&!G.g[i]&&!G.fl[i]&&!deepSea(i)&&!boatOn(i);
const swimBlocked=(x,y)=>blocked(x,y)&&!(inside(x,y)&&wetTile(at(x,y)));
const pfree=(x,y)=>{for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1])if(swimBlocked(Math.floor(X/T),Math.floor(Y/T)))return false;return true};
const swimming=p=>!!p&&!p.inB&&!(p.bi>=0)&&!(p.pose>=6)&&wetTile(at(Math.floor(p.x/T),Math.floor((p.y-3)/T)));
// A swimmer: the top of them above the water, with a ripple round them.
function drawSwimmer(h){const s=h[0],x=h[1],top=h[2]+6,cut=s.h-10;cx.drawImage(sheet,s.x,s.y,s.w,cut,x,top,s.w,cut);
 const y=top+cut,wv=calm?0:Math.round(Math.sin(now*4)*1.5);cx.fillStyle='#d8f1fb';cx.fillRect(x+2-wv,y,s.w-4+wv*2,1);cx.fillRect(x+4+wv,y+2,s.w-8,1)}

// ---------- affection ----------
// Holding hands, hugging and kissing are always asked first. The other player has to say yes.
// Love points are kept for each pair of players. Kissing opens up at KISS_AT points.
const pairKey=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b);
const loveOf=(a,b)=>G.love[pairKey(a,b)]|0;
const gap=(a,b)=>inRoom(G.p[a])||inRoom(G.p[b])?1e9:Math.hypot(G.p[a].x-G.p[b].x,G.p[a].y-G.p[b].y);
const holding=(a,b)=>hands.some(h=>h.includes(a)&&h.includes(b));
const loveKeyFor=w=>!net.role&&mine.length>1&&w==mine[1]?'L':'E';
function nearestPlayer(w){let best=-1,d=LOVE_NEAR;for(let o=0;o<4;o++)if(o!=w&&G.p[o].on&&gap(w,o)<=d){d=gap(w,o);best=o}return best}
// Love key: say yes to a question, or ask the nearest player something.
function useLove(p,w,k){
 if(p.bi>=0){roomUse(p,w);return}
 if(inBoat(w)){beep(90,.1);hint('Get off the boat first.');return}
 const q=askIn[w];
 if(q&&now-q.t<ASK_T&&G.p[q.from]?.on){delete askIn[w];beep(660,.05);guest()?send('a',p,3,q.from):loveAct(w,3,q.from);return}
 {const kd=kidAt(p);if(kd){openKid(k,w,kd);return}}
 if(useThing(p,w,k))return;
 const o=nearestPlayer(w)>=0?nearestPlayer(w):teaMate(w);
 if(o<0){const kb=G.kids.find(q=>q.carried&&q.lead==w&&kidHungry(q));if(kb){openKid(k,w,kb);return}}
 if(o<0){if(onRug(p)){lieDown(p,w);return}if(windy(p)||p.kite){toggleKite(p,w);return}beep(90,.1);hint('Stand next to another player to hold hands, hug or kiss. Or face a couch, chair, table, kitchen counter, the water or a calmed creature to use it.');return}
 openPick(k,w,o);
}
function openPick(k,w,to){
 const love=loveOf(w,to);
 const opts=[{act:holding(w,to)?4:0,label:holding(w,to)?'Let go':'Hold hands'},{act:1,label:'Hug'},
  {act:2,label:love>=KISS_AT?'Kiss':'Kiss ('+KISS_AT+' love)',locked:love<KISS_AT},{act:9,label:love>SPANK_AT?'Spank':'Spank (over '+SPANK_AT+' love)',locked:love<=SPANK_AT,spank:1}];
 // Next to a free bed, the two of you can sleep, once you have more than SLEEP_AT love.
 if(bedNear(w)>=0||bedNear(to)>=0)opts.push({act:5,label:love>SLEEP_AT?'Sleep':'Sleep (over '+SLEEP_AT+' love)',locked:love<=SLEEP_AT,sleep:1});
 {const ko=kidOpt(w,to);if(ko)opts.push(ko)}
 for(const kd of G.kids)if(kd.carried&&kd.lead==to&&(w==kd.a||w==kd.b))opts.push({act:-9,label:'Hold '+kd.nm,kidI:G.kids.indexOf(kd)});
 for(const kd of G.kids)if(kd.carried&&kd.lead==w&&kidHungry(kd))opts.push({act:-10,label:'Feed '+kd.nm+' (1 crop)',kidI:G.kids.indexOf(kd)});
 if(G.meal>0)opts.push({act:8,label:teaParty(w,to)?'Have a tea party':picnic(w,to)?'Have a picnic':'Share a meal'});
 if(G.p[w].pose!=4)opts.push({act:-4,label:'Dance'});
 if(windy(G.p[w])||G.p[w].kite)opts.push({act:-6,label:G.p[w].kite?'Reel the kite in':'Fly a kite'});
 if(buildable(facing(G.p[w])))opts.push({act:-7,label:snowy()?'Build a snowman':'Build a sandcastle'});
 if(G.p[w].pose)opts.push({act:-3,label:G.p[w].pose==4?'Stop dancing':'Get up'});else if(onRug(G.p[w]))opts.push({act:-2,label:'Lie down'});
 opts.push({act:-1,label:'Cancel'});
 pick={k,w,to,opts,sel:0};beep(560,.03);drawPick();
}
// Roof styles: shingles, flat, a cone (four sloping sides up to a point) and a dome on a flat base.
const ROOF_STYLES=['Shingles','Flat','Cone','Dome'];
function openGroup(k,w,id){
 const g=GROUPS[id],opts=g.list.map((f,st)=>({st,label:f.name+' ('+costText(f)+')'}));opts.push({st:-1,label:'Cancel'});
 pick={k,w,roof:1,furn:id,at:tileOf(G.p[w]),opts,sel:g.list.indexOf(pieceOf(G.p[w],id)),title:g.title};beep(560,.03);drawPick();
}
function openRoof(k,w,restyle,now){
 const opts=ROOF_STYLES.map((label,st)=>({st,label:label+(st==now?' (now)':'')}));opts.push({st:-1,label:'Cancel'});
 pick={k,w,roof:1,restyle,at:tileOf(G.p[w]),opts,sel:now>=0?now:0,title:restyle?'Change the roof (free)':'Which roof? ('+costText(ITEMS.find(t=>t.id=='r'))+')'};beep(560,.03);drawPick();
}
// The plane: a list of the islands opened so far. Left and right choose, hit flies, the love key or walking away closes it.
function openPlane(k,w){
 const opts=[];for(let lv=0;lv<=G.top;lv++)opts.push({lv,label:(lv+1)+'. '+LEVELS[lv].name+(lv==G.lvl?' (here)':'')});
 opts.push({lv:-1,label:'Stay'});
 pick={k,w,plane:1,opts,sel:Math.min(G.top,G.lvl+1)};beep(560,.03);drawPick();
}
// Pillow talk: the questions on offer, or the answers to the one just asked. Up and down choose; hit or the love key says it.
// pillowLoad() starts the fetch and says whether it is over (with the full list, or with the fallback if it failed).
let pillowGot=0;
// A line from the file is split only when it is shown: pillowQ(i) is [question, [three answers]] either way.
const pillowQ=i=>{const e=PILLOW[i];if(typeof e!='string')return e;const p=e.split('|');return[p[0],p.slice(1)]};
function pillowLoad(){
 if(pillowGot)return pillowGot>1;pillowGot=1;
 fetch('pillow.txt').then(r=>r.ok?r.text():'').then(t=>{const a=t.split('\n').filter(l=>l);if(a.length>=PILLOW.length&&a.length<4096&&a.every(l=>/^[^|]+(\|[^|]+){3}$/.test(l)))PILLOW=a}).catch(()=>{}).finally(()=>{pillowGot=2});
 return false;
}
// Which question the j-th of the three on offer is. Both devices work it out the same way, so a guest only sends 0, 1 or 2.
function pillowAsk(z,j){const n=PILLOW.length;return((z[2]*7+G.day*PILLOW_NIGHT)%n+(z[3]>>1)*3+j)%n}
function openPillow(k,w){
 const z=sleepOf(w);if(!z||talked(z)||turnOf(z)!=w||!pillowLoad())return;const other=z[0]==w?z[1]:z[0],ask=!(z[3]&1),e=z[3]>>1;
 const opts=ask?[0,1,2].map(j=>({i:j,label:pillowQ(pillowAsk(z,j))[0]})):PILLOW[z[4]]&&pillowQ(z[4])[1].map((t,i)=>({i,label:t}));if(!opts)return;
 opts.push({act:6,label:'Get up'});
 pick={k,w,to:other,pillow:1,step:z[3],title:ask?'Ask player '+(other+1)+' something ('+(Math.floor(e/2)+1)+' of '+PILLOW_EACH+')':'Player '+(other+1)+': "'+pillowQ(z[4])[0]+'"',opts,sel:0};
 pillowSeen=z[2]+':'+z[3];beep(560,.03);drawPick();
}
let pillowSeen='';
function drawPick(){
 const box=$('love');if(!pick){box.hidden=true;return}
 const b=document.createElement('b');
 if(pick.pillow){b.textContent=pick.title;b.style.color=PC[pick.to]}else if(pick.roof||pick.palI!=null||pick.emo||pick.quiz||pick.kid||pick.phone){b.textContent=pick.title;b.style.color='#f7c948'}else if(pick.plane){b.textContent='Fly where?';b.style.color='#f7c948'}else{b.textContent='Player '+(pick.to+1)+' ('+loveOf(pick.w,pick.to)+' love)';b.style.color=PC[pick.to]}
 const row=document.createElement('div');row.className=pick.pillow?'acts lines':'acts';
 pick.opts.forEach((o,n)=>{const btn=document.createElement('button');btn.textContent=o.label;btn.ariaPressed=n==pick.sel;if(o.locked)btn.ariaDisabled='true';
  btn.onclick=()=>{pick.sel=n;choosePick()};row.append(btn)});
 box.replaceChildren(b,row);box.hidden=false;
 // A long menu scrolls inside its box: keep the chosen one in sight.
 const sb=row.children[pick.sel];if(sb&&box.scrollHeight>box.clientHeight){const t=sb.offsetTop,h=sb.offsetHeight;if(t<box.scrollTop+8)box.scrollTop=t-30;else if(t+h>box.scrollTop+box.clientHeight-8)box.scrollTop=t+h-box.clientHeight+12}
}
function closePick(){pick=null;const box=$('love');if(box)box.hidden=true}
function choosePick(){
 if(!pick)return;const{w,to}=pick,o=pick.opts[pick.sel],p=G.p[w];
 if(pick.board){closePick();return}
 if(pick.phone){closePick();if(o.m>=0)phoneSend(w,o.m);return}
 if(pick.emo){closePick();if(o.e>=0)emote(w,o.e);return}
 if(pick.quiz){closePick();quizLast=null;guest()?send('c',p,19,o.j):quizAnswer(w,o.j);return}
 if(pick.kid){const i=pick.kidI;closePick();if(o.act>=0)guest()?send('c',p,22,i*8+o.act):kidAct(w,i,o.act);return}
 if(pick.palI!=null){const j=pick.palI;closePick();if(o.act==-5)openName(w,2,j);else if(o.act>=0)doCozy(p,w,o.act,j);return}
 if(pick.plane){closePick();if(o.lv>=0)guest()?send('v',p,o.lv):fly(w,o.lv);return}
 if(pick.pillow){closePick();const a=o.act==6?6:7,b=o.act==6?0:o.i;guest()?send('a',p,a,b):loveAct(w,a,b);return}
  if(pick.bldm){closePick();if(o.st>=0){if(o.locked){beep(90,.1);hint('This island has a '+BLD[o.st].name.toLowerCase()+' already. One of each.');return}p.it=ITEMS.findIndex(t=>t.id=='W');p.bk=o.st;hud();usePlace(p,w,null)}return}
  if(pick.bld){const n=pick.npc;closePick();if(o.act)roomAct(p,w,o.act,n);return}
  if(pick.furn){const id=pick.furn;closePick();if(o.st>=0){p.it=ITEMS.findIndex(t=>t.id==id);p[GROUPS[id].k]=o.st;hud();usePlace(p,w,null)}return}
  if(pick.tools){closePick();if(o.st<0)return;if(o.locked){beep(90,.1);hint('There is one already. Everyone shares it.');return}doCozy(p,w,30,o.st);return}
  if(pick.paint){const wh=pick.whole,pk=pick.k;closePick();if(o.st==-2){openPaint(pk,w,!wh);return}if(o.st<0)return;
   if(o.st<15&&G.inv.coin<1){beep(90,.1);hint('Paint costs 1 coin a wall tile. Sell crops at a market stall to earn some.');return}doCozy(p,w,31,o.st|(wh?16:0));return}
  if(pick.ward){closePick();if(o.st>=0)doCozy(p,w,36,o.st);return}
  if(pick.lesson!=null){const q=pick.lesson;closePick();if(o.j>=0)doCozy(p,w,17,100+q*3+o.j);return}
  if(pick.stall){const k=pick.k;closePick();if(o.st>=0){doCozy(p,w,32,o.st);setTimeout(()=>{if(!pick&&G.o[facing(p)]=='6')openStall(k,w)},350)}return}
 if(pick.roof){closePick();if(o.st>=0){const ri=ITEMS.findIndex(t=>t.id=='r');p.it=ri;guest()?send('p',p,ri,o.st):place(p,o.st)}return}
 if(o.locked){beep(90,.1);hint(o.kid?(o.kid==1?'You have '+KIDS_EACH+' children already. That is a lot of little shoes.':'The island has room for '+KIDS_MAX+' children, and they are all here.'):o.sleep?'Sharing a bed opens up at over '+SLEEP_AT+' love. You have '+loveOf(w,to)+'.':o.spank?'A cheeky spank opens up at over '+SPANK_AT+' love. You have '+loveOf(w,to)+'.':'Kissing opens up at '+KISS_AT+' love. Hold hands and hug to get there.');return}
 closePick();if(o.act==-8){openName(w,4,to);return}if(o.act==-9){guest()?send('c',p,22,o.kidI*8+1):kidAct(w,o.kidI,1);return}if(o.act==-10){guest()?send('c',p,22,o.kidI*8+5):kidAct(w,o.kidI,5);return}if(o.act==-4){startDance(p,w);return}if(o.act==-6){toggleKite(p,w);return}if(o.act==-7){doCozy(p,w,12);return}if(o.act==-2){lieDown(p,w);return}if(o.act==-3){standUp(p);return}if(o.act<0)return;
 guest()?send('a',p,o.act,to):loveAct(w,o.act,to);
 if(o.act<3||o.act==5||o.act==8)hint('You asked player '+(to+1)+'. Waiting for a yes...');
}
// These run on the device that owns the island.
function loveAct(from,act,to){
 if(act==7){const z=sleepOf(from);if(!z||talked(z)||turnOf(z)!=from||!Number.isInteger(to))return;
  const ask=!(z[3]&1);if(!(to>=0&&to<3)||!ask&&!PILLOW[z[4]])return;
  const q=ask?pillowAsk(z,to):z[4],line=ask?pillowQ(q)[0]:pillowQ(q)[1][to];if(ask)z[4]=q;else G.love[pairKey(z[0],z[1])]=loveOf(z[0],z[1])+1;
  z[3]++;if(talked(z))tune([392,330,262,196]);
  for(const w of new Set([z[0],z[1]]))talk('Player '+(from+1),talked(z)?line+' (You drift off to sleep.)':line,w);
  hud();return}
 // Getting up: both of you do.
 if(act==6){const z=G.sleep.find(z=>z[0]==from||z[1]==from);if(!z)return;G.sleep=G.sleep.filter(q=>q!=z);showLove(z[0],z[1],6,0);tell('love',z[0],z[1],6,0);hud();return}
 const a=G.p[from],b=G.p[to];if(from==to||!a?.on||!b?.on)return;
 if(act==4){hands=hands.filter(h=>!(h.includes(from)&&h.includes(to)));showLove(from,to,4,0);tell('love',from,to,4,0);return}
 if(gap(from,to)>LOVE_NEAR+12)return;
 if(act==3){const n=asks.findIndex(q=>q.from==to&&q.to==from&&now-q.t<ASK_T);if(n<0)return;const q=asks[n];asks.splice(n,1);if(q.kind==10){haveKid(to,from,q.nm);return}doLove(to,from,q.kind);return}
 // A cheeky spank is not asked for: once you have the love, it just happens.
 if(act==9){if(loveOf(from,to)>SPANK_AT)doLove(from,to,9);return}
 if((act>2&&act!=5&&act!=8)||(act==2&&loveOf(from,to)<KISS_AT))return;
 if(act==8&&!(G.meal>0))return;
 if(act==5&&!canSleep(from,to))return;
 // Both asked each other for the same thing: that is a yes from both.
 const back=asks.findIndex(q=>q.from==to&&q.to==from&&q.kind==act&&now-q.t<ASK_T);
 if(back>=0){asks.splice(back,1);doLove(to,from,act);return}
 asks=asks.filter(q=>q.from!=from);asks.push({from,to,kind:act,t:now});
 if(mine.includes(to))askIn[to]={from,kind:act,t:now};else tell('ask',from,to,act);
 const what=['Can I hold your hand?','Can I have a hug?','Can I have a kiss?',,,'Shall we go to sleep?',,,'Shall we share a meal?'][act];
 talk('Player '+(from+1),what+' Press '+loveKeyFor(to)+' to say yes, or just walk away.',to);
}
function doLove(a,b,kind){
 const key=pairKey(a,b);
 {const U=['hands','hug','kiss',,,'sleep',,,'meal','spank'][kind];if(U&&!(kind==8&&!(G.meal>0))&&!(kind==5&&!canSleep(a,b))&&!(kind==0&&holding(a,b)))usAdd(a,b,U)}
 // A meal shared: it is eaten, and you both feel it.
 if(kind==8){if(!(G.meal>0))return;G.meal--;const tea=teaParty(a,b),pic=!tea&&picnic(a,b),n=tea||pic?6:4,k=tea?16:pic?13:9;G.love[key]=loveOf(a,b)+n;showLove(a,b,k,n);tell('love',a,b,k,n);
  moment((tea?'tea':pic?'pic':'m')+key,'Player '+(a+1)+' and player '+(b+1)+(tea?' had a tea party.':pic?' had a picnic on a rug.':' shared a meal.'));hud();save();return}
 if(kind==5){if(!canSleep(a,b))return;const bed=bedNear(a)>=0?bedNear(a):bedNear(b);hands=hands.filter(h=>!h.includes(a)&&!h.includes(b));
  G.sleep.push([a,b,bed,0,-1]);sleepT=0;moment('s'+key,'Player '+(a+1)+' and player '+(b+1)+' fell asleep side by side for the first time.');showLove(a,b,5,0);tell('love',a,b,5,0);hud();return}
 // A cheeky spank, once they said yes: a smack, a jump, +1 love (once every 20 seconds).
 if(kind==9){const n=now-(cool['9'+key]??-99)>20?1:0;cool['9'+key]=now;if(n)G.love[key]=loveOf(a,b)+n;showLove(a,b,17,n);tell('love',a,b,17,n);hud();save();return}
 if(kind==0&&!holding(a,b)){hands=hands.filter(h=>!h.includes(a)&&!h.includes(b));hands.push([a,b]);cool['h'+key]=now}
 const counts=kind==0||now-(cool[kind+key]??-99)>20;if(kind)cool[kind+key]=now;
 const n=counts?LOVE_PTS[kind]*(holiday()?.love?2:1):0;if(n)G.love[key]=loveOf(a,b)+n;
 moment('hgk'[kind]+key,'Player '+(a+1)+' and player '+(b+1)+[' held hands for the first time.',' shared their first hug.',' shared their first kiss.'][kind]);
 showLove(a,b,kind,n);tell('love',a,b,kind,n);hud();save();
}
// Everyone sees this: hearts, a short hug or kiss, a sound.
function showLove(a,b,kind,n){
 const A=G.p[a],Bp=G.p[b];if(!A||!Bp)return;
 if(kind==4){if(mine.includes(a)||mine.includes(b))hint('You let go.');return}
 if(kind==5){tune([392,330,262]);if(mine.includes(a)||mine.includes(b))hint('You both lie down. Talk a while: each of you asks three questions and answers three. When everyone has, the night goes by.');return}
 if(kind==6){if(mine.includes(a)||mine.includes(b))hint('You got up.');return}
 if(kind==1||kind==2)fx.push({a,b,kind,t:kind==1?1.4:1.6});
 if(kind==17){fx.push({a,b,kind,t:.45});beep(180,.05,0,.06,'square');beep(1900,.03,0,.03,'square');tune([880,1175]);
  if(!calm){for(let k=0;k<5;k++)bits.push({x:Bp.x-1+(k-2)*3,y:Bp.y-12,vx:(k-2)*24,vy:-34-(k&1)*10,g:140,t:.45,c:'y'});for(let k=0;k<2;k++)bits.push({icon:'heart',x:Bp.x-8+k*8,y:Bp.y-30,vy:-16,t:.9+k*.15})}
  if(mine.includes(b))hint('Player '+(a+1)+' gave you a cheeky spank!'+(n?' +'+n+' love.':''));else if(mine.includes(a))hint('You gave player '+(b+1)+' a cheeky spank.'+(n?' +'+n+' love.':''));return}
 const x=(A.x+Bp.x)/2,y=Math.min(A.y,Bp.y)-24,tick=kind==3||kind==7||kind==8||kind==12||kind==15||kind==18,many=kind==2?6:kind==1?4:tick?1:kind>=9?4:2;
 if(!calm||tick)for(let k=0;k<many;k++)bits.push({icon:'heart',x:x-4+(k-(many-1)/2)*7,y:y+(k%2)*3,vy:-14-(k%3)*3,t:1+k*.12});
 if(kind<3)tune(kind==2?[659,784,988]:kind==1?[523,659]:[523,587]);else if(kind>=9&&kind!=12&&kind!=15&&kind!=18)tune([523,659,784]);
 if(n&&(kind<3||kind>=7)&&(mine.includes(a)||mine.includes(b))){const o=mine.includes(a)?b:a;hint(['Holding hands','A hug','A kiss',,,,,'By the fire','Sitting together','A shared meal','A wish together','Under the lanterns','Dancing together','A picnic','A gift','Flying kites together','A tea party',,'Riding together'][kind]+' with player '+(o+1)+'. +'+n+' love.')}
}
// ---------- sleeping ----------
// Two players share a bed. Once everybody on the island is asleep, the rest of the day and the night go by,
// and they wake up in the morning with a little more love. Not on a night the boss is due: nobody sleeps through that.
const asleep=w=>G.sleep.some(z=>z[0]==w||z[1]==w);
const sleepOf=w=>G.sleep.find(z=>z[0]==w||z[1]==w);
const turnOf=z=>{const asker=(z[3]>>1)%2?z[1]:z[0];return z[3]&1?(asker==z[0]?z[1]:z[0]):asker};
const talked=z=>z[3]>=PILLOW_STEPS;
const bedOf=w=>{const z=G.sleep.find(z=>z[0]==w||z[1]==w);return z?z[2]:-1};
function bedNear(w){const p=G.p[w];if(!p?.on)return -1;let best=-1,d=30;
 for(let i=0;i<N;i++)if(bedLike(G.o[i])&&!G.sleep.some(z=>z[2]==i)){const k=Math.hypot(cx8(i)-p.x,cy8(i)-4-p.y);if(k<d){d=k;best=i}}return best}
function canSleep(a,b){
 if(loveOf(a,b)<=SLEEP_AT||asleep(a)||asleep(b)||inBoat(a)||inBoat(b)||(bedNear(a)<0&&bedNear(b)<0))return false;
 if(G.pct>=100&&!G.won||foes.some(f=>f.kind=='boss')){talk('The island',FOES.boss.name+' is coming tonight. Nobody can sleep through that.',a);talk('The island',FOES.boss.name+' is coming tonight. Nobody can sleep through that.',b);return false}
 return true}
// The nearest free spot next to (x,y), for getting out of bed.
function freeNear(x,y){let best=null,d=1e9;const X=Math.floor(x/T),Y=Math.floor((y-3)/T);
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const i=at(X+dx,Y+dy);if(!inside(X+dx,Y+dy)||blocked(X+dx,Y+dy))continue;const px=cx8(i),py=cy8(i),k=Math.hypot(px-x,py-y);if(k<d&&free(px,py)){d=k;best=[px,py]}}return best}
let sleepT=0;
function sleepTick(dt){
 // The players here: in bed while asleep, and out next to it when they wake.
 for(const w of mine){const p=G.p[w];if(!p?.on)continue;const z=asleep(w);
  if(z){const b=bedOf(w);p.x=p.tx=cx8(b);p.y=p.ty=cy8(b);p.walk=false;p.cold=0;p.pose=0}
  else if(p.zz){const b=G.p[w].zzAt,spot=b!=null?freeNear(cx8(b),cy8(b)+16):null;if(spot){p.x=p.tx=spot[0];p.y=p.ty=spot[1]}else home(p)}
  if(z)p.zzAt=bedOf(w);p.zz=z}
 for(let w=0;w<4;w++)if(!mine.includes(w))G.p[w].zz=asleep(w);
 if(pick?.pillow){const z=sleepOf(pick.w);if(!z||z[3]!=pick.step||turnOf(z)!=pick.w)closePick()}
 if(G.sleep.length)pillowLoad();
 if(!pick&&!B)for(const w of mine){const z=sleepOf(w);if(z&&!talked(z)&&turnOf(z)==w&&pillowSeen!=z[2]+':'+z[3]){openPillow(mine.indexOf(w),w);break}}
 if(guest())return;
 // A bed that is gone wakes whoever was in it.
 if(G.sleep.some(z=>!bedLike(G.o[z[2]])||!G.p[z[0]].on||!G.p[z[1]].on))G.sleep=G.sleep.filter(z=>bedLike(G.o[z[2]])&&G.p[z[0]].on&&G.p[z[1]].on);
 const on=G.p.map((p,i)=>i).filter(i=>G.p[i].on);
 if(!G.sleep.length||B||!on.every(asleep)||!G.sleep.every(talked)){sleepT=0;return}
 if((sleepT+=dt)<2.5)return;
 // Everyone is asleep: morning comes.
 for(const[a,b]of G.sleep)G.love[pairKey(a,b)]=loveOf(a,b)+5;
 G.sleep=[];sleepT=0;G.t=DAY-.01;
 talk('Morning','Everyone talked until they fell asleep, and the night went by. +5 love for each pair who shared a bed.');hud();save();
}
// Holding hands: a point every 8 seconds, until somebody walks off.
function handsTick(){
 for(const h of [...hands]){const[a,b]=h,key=pairKey(a,b);
  if(!G.p[a].on||!G.p[b].on||gap(a,b)>48){hands=hands.filter(x=>x!=h);showLove(a,b,4,0);tell('love',a,b,4,0);continue}
  if(now-(cool['h'+key]??now)>8){cool['h'+key]=now;G.love[key]=loveOf(a,b)+1;showLove(a,b,3,1);tell('love',a,b,3,1);hud()}}
}

// ---------- cosy things ----------
// The love key (E or L) uses whatever you face first: sit on a couch or chair, cook at the kitchen counter, read or leave
// a note on a table, fish in the water, adopt or pet a calmed creature, give a meal to a townsperson. Standing on a rug,
// with nobody close by, you lie down. With nothing to use and someone next to you, it opens the love menu.
const SEAT={c:1,h:1,A:1,'!':1},MEAL_MAX=9,NOTE_MAX=80,NOTES_MAX=24,BOOK_MAX=60;
const FESTS=['Blossom Fair','Lantern Night','Harvest Supper','Winter Lights'];
// Only the first island has seasons; the festival on the others is the lantern one.
const festName=()=>LV?FESTS[1]:FESTS[season()];
const WISHES=['another night just like this one','a little house by the sea','the whole island in colour','that this never ends','warm socks, all winter','more shooting stars, just like that one','that everyone you love is happy'];
const THANKS=['Still warm! You are too kind.','Oh, I have not had a proper meal in ages.','You cooked this? It smells like home.','For me? I will eat it on the pier.','Mm. Do not tell anyone, but this beats my cooking.'];
const PETTED=['# leans into your hand.','# makes a happy little noise.','# does a small spin.','# would like that again, please.','# closes its eyes and hums.'];
const VISITS=['Mind if I sit a while? What a lovely place.','I was passing, and the door was open. Cosy in here.','Just resting my feet. Carry on.','I could get used to this chair.','Nice room. Very you.'];
let fishing={},star=null,glows=[],noteAt=-1,noteBy=0,cozyT=0;
// Who sits on seat i: a player ({w}) or a townsperson ({f}).
// A bathtub and a couch fit two; a chair, one.
const TWO={A:1,c:1,'!':1};
const bathers=i=>[0,1,2,3].filter(w=>{const p=G.p[w];return p.on&&p.pose==1&&!p.zz&&tileOf(p)==i});
function sitterAt(i){for(let w=0;w<4;w++){const p=G.p[w];if(p.on&&p.pose==1&&!p.zz&&tileOf(p)==i)return{w}}for(const f of town)if(f.sit==i)return{f};return null}
const onRug=p=>G.o[tileOf(p)]=='g';
const clearSky=p=>isNight()&&G.wx.k=='clear'&&!G.rf[tileOf(p)];
const fishable=i=>i>=0&&!G.g[i]&&!G.fl[i]&&!boatOn(i);
function fireNear(p){for(const i of lamps)if((G.o[i]=='m'||G.o[i]=='K')&&Math.hypot(cx8(i)-p.x,cy8(i)-p.y)<44)return true;return false}
// A festival on the middle day of every season: lanterns from dusk, and the town stays out late.
const festDay=()=>(G.day-1)%SEASON_DAYS==1,festOn=()=>festDay()&&G.t>=DUSK-20&&G.t<DAWN;
const okNotes=v=>{const o={};if(v&&typeof v=='object')for(const k in v){const e=v[k];if(/^\d+$/.test(k)&&+k<N&&Array.isArray(e)&&num_(e[0],0,3)&&typeof e[1]=='string'&&Object.keys(o).length<NOTES_MAX)o[k]=[e[0]|0,e[1].slice(0,NOTE_MAX)]}return o};
const okBook=v=>Array.isArray(v)?v.filter(e=>Array.isArray(e)&&num_(e[0],1,1e7)&&num_(e[1],0,3)&&typeof e[2]=='string').slice(-BOOK_MAX).map(e=>[e[0]|0,e[1]|0,e[2].slice(0,140)]):[];
const doCozy=(p,w,a,b=0)=>guest()?send('c',p,a,b):cozy(w,a,b);

function useThing(p,w,k){
 if(p.pose==2&&star&&!star.w.includes(w)){star.w.push(w);tune([784,988,1175]);hint('You wish for '+WISHES[rnd(WISHES.length)]+'.');doCozy(p,w,4);return true}
 if(p.pose==3){reel(p,w);return true}
 if(p.pose){if(nearestPlayer(w)>=0||teaMate(w)>=0)return false;standUp(p);return true}
 {const o=rideWith(w);if(o>=0){hopOn(p,w,o);return true}if(o<-1){beep(90,.1);hint('Someone is already riding with player '+(-1-o)+'.');return true}}
 if(busNow&&busNow.halt>=0&&Math.hypot(busNow.x-p.x,busNow.y-p.y)<30&&!inBoat(w)){boardBus(p,w);return true}
 {const vi=vehAt(facing(p));if(vi>=0){getIn(p,w,vi);return true}}
 {const b=bldDoor(facing(p));if(b){enterBld(p,w,b);return true}}
 if(swimming(p))return false; // in the water: only the love menu, with another player close by
 {const a=animalAt(p);if(a>=0){doCozy(p,w,35,a);return true}}
 const i=facing(p),o=i>=0?G.o[i]:'';
 if(SEAT[o]){sitDown(p,w,i);return true}
 if(o=='k'){cookHere(p,w);return true}
 if(o=='6'){openStall(k??0,w);return true}
 if(o=='o'){openWardrobe(k??0,w);return true}
 if(o=='*'){mirror(w,i);return true}
 if(o=='U'){busInfo(w);return true}
 if(o=='@'){openBoard(k??0,w);return true}
 if(o=='4'||o=='5'||o=='E'||o=='I'){doCozy(p,w,o=='E'||o=='I'?34:33);return true}
 if(o=='9'){hint('A lighthouse. At night its beam sweeps the sea, it keeps the creatures back like a big lamp, and the boat sails quicker by its light, in fog too.');return true}
 if(o=='t'){openNote(w,i);return true}
 if(o=='v'){hint('Sit on a couch or a chair close to the TV, and it comes on.');return true}
 if(o=='m'){hint('A warm fire. Two of you close to it grow fond of each other. It keeps off the cold and the night creatures.');return true}
 if(o=='n'){sitPiano(p,w,i);return true}
 if(o=='j'){openTune(w,i);return true}
 if(o=='a'){clockSay();return true}
 if(o=='q'){doCozy(p,w,9);return true}
 if(o=='H'){hammock(p,w,i);return true}
 if(o=='C'){chime(1);hint('The chimes ring softly.');return true}
 if(o=='N'){openName(w,1,i);return true}
 if(o=='G'){doCozy(p,w,7);return true}
 if(o=='K'){hint('A campfire. At night, with you beside it, townsfolk come out to sit round it and tell stories. Two of you close to it grow fond of each other.');return true}
 const tf=near(town,p,14),rq=reqOpen();if(tf&&rq&&rq.k==tf.k){doCozy(p,w,11,tf.id);return true}
 if(tf&&G.meal>0){doCozy(p,w,3,tf.id);return true}
 const pal=near(G.pals,p);if(pal){if(pal.own==w)openPal(k,w,pal);else doCozy(p,w,5,G.pals.indexOf(pal));return true}
 if(nearestPlayer(w)<0&&buildable(i)){doCozy(p,w,12);return true}
 if(fishable(i)&&!tf){startFish(p,w);return true}
 return false}
// Your own pet: pet it, or let it go back to wandering the island.
function openPal(k,w,f){const n=petName(f);
 pick={k,w,palI:G.pals.indexOf(f),opts:[{act:5,label:'Pet'},{act:-5,label:'Name'},{act:6,label:'Let it go'},{act:-1,label:'Cancel'}],sel:0,title:n+' (your pet)'};beep(560,.03);drawPick()}
// A TV close enough to a seat to come on when someone sits there (the same reach as tvNear).
const tvBy=i=>{const x=i%W,y=i/W|0;for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if(inside(x+dx,y+dy)&&G.o[at(x+dx,y+dy)]=='v'&&Math.hypot(dx,dy)*T<72)return true;return false};
function sitDown(p,w,i){
 const tub=G.o[i]=='A',s=sitterAt(i),with_=TWO[G.o[i]]&&s?.w!=null&&bathers(i).length==1?s.w:-1;
 if(s&&with_<0){beep(90,.1);hint(tub?'The bath is full.':TWO[G.o[i]]&&s.w!=null?'The '+(G.o[i]=='c'?'couch':'armchair')+' is full.':'Someone is sitting there.');return}
 p.sx=p.x;p.sy=p.y;p.x=p.tx=cx8(i);p.y=p.ty=cy8(i);p.pose=1;p.dir=0;p.walk=false;beep(392,.05);
 hint(with_>=0&&!tub?'You sit down next to player '+(with_+1)+(tvBy(i)?', and the TV comes on':'')+'. Love grows while you sit together. Move to get up.':with_>=0?'You climb in with player '+(with_+1)+'. Bubbles everywhere.'+(LV==5?' It warms you right up.':'')+' Move to get out.':G.o[i]=='A'?'A warm bath, with bubbles. There is room for two.'+(LV==5?' It warms you right up.':'')+' Move to get out.':'You sit down'+(tvBy(i)?', and the TV comes on':'')+'.'+(TWO[G.o[i]]?' There is room for two.':'')+' Sit next to someone a while and love grows. Move to get up.')}
function standUp(p){
 if(p.pose==1||p.pose==2&&G.o[tileOf(p)]=='H'){const s=p.sx!=null&&free(p.sx,p.sy)?[p.sx,p.sy]:freeNear(p.x,p.y+16);if(s){p.x=p.tx=s[0];p.y=p.ty=s[1]}else home(p)}
 if(p.pose==3)delete fishing[G.p.indexOf(p)];
 p.pose=0}
function lieDown(p,w){const i=tileOf(p);if(G.o[i]!='g')return;p.x=p.tx=cx8(i);p.y=p.ty=cy8(i);p.pose=2;p.walk=false;beep(330,.05);
 hint(clearSky(p)?'You lie back and watch the stars. If one shoots across the sky, press '+loveKeyFor(w)+' to make a wish.':'You lie on the rug. On a clear night, out of doors, you could watch the stars. Move to get up.')}
function startFish(p,w){p.pose=3;p.walk=false;fishing[w]={t:3+Math.random()*5,bite:0};beep(330,.05);
 hint('You cast your line. When the float bobs under, press '+loveKeyFor(w)+'. Move to stop fishing.')}
function fishTick(w,p,dt){const s=fishing[w];if(!s||!fishable(facing(p))){standUp(p);return}
 if(s.bite>0){if((s.bite-=dt)<=0){s.t=3+Math.random()*6;hint('It got away. Wait for the next one.')}}
 else if((s.t-=dt)<=0){s.bite=1.4;beep(880,.05);beep(1175,.07,.08);hint('A bite! Press '+loveKeyFor(w)+' now!')}}
function reel(p,w){const s=fishing[w];if(!s)return;
 if(s.bite>0){s.bite=0;s.t=4+Math.random()*6;tune([523,659,784]);hint('A fish! It counts as a crop: cook it, or trade it. Keep fishing, or move to stop.');doCozy(p,w,2);return}
 hint('Not yet. Wait for the float to bob under.')}
function cookHere(p,w){
 if(G.inv.food<2){beep(90,.1);hint('A meal takes 2 crops. Grow some, or catch fish: a fish counts as a crop.');return}
 if(G.meal>=MEAL_MAX){beep(90,.1);hint('You have '+MEAL_MAX+' meals ready. Share some first.');return}
 doCozy(p,w,1)}
// These run on the device that owns the island. a: 1 cook, 2 a fish caught, 3 a meal for townsperson b, 4 a wish, 5 pet b.
function cozy(w,a,b){const p=G.p[w];if(!p?.on)return;if(a>=30&&a<50){work(w,a,b,p);return}if(a>=15&&a<=17){bldCozy(w,a,b);return}if(a>=18&&a<=21){funCozy(w,a,b);return}if(a==22){kidAct(w,b>>3,b&7);return}const i=facing(p);
 // Into a vehicle, and out of it (the one getting out was in it, where they are now).
 if(a==13){const v=G.veh[b];if(v&&(v.by<0||v.by==w)&&Math.hypot(p.x-v.x,p.y-v.y)<40&&!G.veh.some(q=>q!=v&&q.by==w)){v.by=w;p.pose=6+v.k;v.lx=v.x;v.ly=v.y;v.ld=v.d;parkedNow()}return}
 if(a==14){const v=G.veh[b]?.by==w?G.veh[b]:G.veh.find(q=>q.by==w);if(v){if(lane(p.x,p.y,VEH_KIND[v.k].lane))parkAt(v,p);else if(v.lx!=null){v.x=v.lx;v.y=v.ly;v.d=v.ld}v.by=-1;p.pose=0;parkedNow();save()}return}
 if(a==1){if(G.o[i]!='k'||G.inv.food<2||G.meal>=MEAL_MAX)return;G.inv.food-=2;G.meal++;steam(i);tell('steam',i);
  moment('cook','The first meal was cooked, at the kitchen counter.');talk('Kitchen','A warm meal, ready to share. Press '+loveKeyFor(w)+' next to someone to eat it together, or give it to a townsperson.',w);hud();save();return}
 if(a==2){if(!fishable(i)||now-(cool['f'+w]??-9)<2)return;cool['f'+w]=now;pop(tileOf(p),'food',1);jobDo(w,'fish');moment('fish'+w,'Player '+(w+1)+' caught a fish.');hud();save();return}
 if(a==3){const f=town.find(f=>f.id==b);if(!f||G.meal<1||Math.hypot(f.x-p.x,f.y-p.y)>40)return;G.meal--;const P_=TOWNSFOLK[f.k],g=['wood','stone','seed'][f.k%3];
  pop(tileOf(p),g,3);f.wait=Math.max(f.wait,3);talk(P_.name,THANKS[f.k%THANKS.length]+' Here, take some '+g+'.',w);moment('meal'+f.k,'Player '+(w+1)+' gave '+P_.name+' a warm meal.');hud();save();return}
 if(a==4){const with_=[];for(let o=0;o<4;o++)if(o!=w&&G.p[o].on&&G.p[o].pose==2&&gap(w,o)<=24){with_.push(o);usAdd(w,o,'wish');const key=pairKey(w,o);G.love[key]=loveOf(w,o)+3;showLove(w,o,10,3);tell('love',w,o,10,3)}
  moment(null,'Player '+(w+1)+(with_.length?' and player '+(with_[0]+1):'')+' made a wish on a shooting star.');hud();save();return}
 if(a==5){const f=G.pals[b];if(!f||Math.hypot(f.x-p.x,f.y-p.y)>44)return;const K=FOES[f.kind];
  if(!(f.own>=0)){for(const q of G.pals)if(q.own==w)q.own=-1;f.own=w;talk(K.name,K.name+' wants to come with you, and follows you around now. Press '+loveKeyFor(w)+' next to it to pet it, or to let it go.',w);moment('pet'+w+f.kind,'Player '+(w+1)+' adopted '+K.name+'.');save()}
  else talk(petName(f),PETTED[rnd(PETTED.length)].replace('#',petName(f)),w);
  petHearts(f.x,f.y);tell('pet',Math.round(f.x),Math.round(f.y))}
 if(a==6){const f=G.pals[b];if(!f||f.own!=w)return;f.own=-1;f.wait=1;talk(petName(f),petName(f)+' gives you one last look, then wanders off to explore the island. It is still your friend.',w);save()}
 cozy2(w,a,b,p,i)}
function steam(i){beep(440,.05);if(!calm)for(let k=0;k<4;k++)bits.push({x:i%W*T+4+k*3,y:(i/W|0)*T-4,vy:-10-k*3,t:.9+k*.15,c:'w'})}
function petHearts(x,y){tune([659,784]);for(let k=0;k<3;k++)bits.push({icon:'heart',x:x-4+(k-1)*6,y:y-24-(k%2)*3,vy:-14,t:1+k*.1})}
// Love grows slowly while two of you sit side by side, dance, fly kites, ride together, or stay close by a fire: a point every 6 to 12 seconds.
function cozyTick(dt){if((cozyT+=dt)<1)return;cozyT=0;
 for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){const A=G.p[a],Bq=G.p[b],key='z'+pairKey(a,b);
  const sit=A.on&&Bq.on&&A.pose==1&&Bq.pose==1&&gap(a,b)<=24,bath=sit&&G.o[tileOf(A)]=='A'&&tileOf(A)==tileOf(Bq),dance=!sit&&A.on&&Bq.on&&A.pose==4&&Bq.pose==4&&gap(a,b)<=40,kite=!sit&&!dance&&A.on&&Bq.on&&A.kite&&Bq.kite&&gap(a,b)<=56,ride=A.on&&Bq.on&&(A.pose==10+b&&driving(Bq)||Bq.pose==10+a&&driving(A)),fire=!sit&&!dance&&!kite&&!ride&&A.on&&Bq.on&&!asleep(a)&&!asleep(b)&&gap(a,b)<=LOVE_NEAR+10&&fireNear(A)&&fireNear(Bq);
  if(!sit&&!fire&&!dance&&!kite&&!ride){cool[key]=0;continue}
  if((cool[key]=(cool[key]||0)+1)<(bath?6:sit||kite?10:dance||ride?8:12))continue;cool[key]=0;const kind=sit?8:dance?12:kite?15:ride?18:7;
  G.love[pairKey(a,b)]=loveOf(a,b)+1;usAdd(a,b,bath?'bath':sit?'sit':dance?'dance':kite?'kite':ride?'ride':'fire');showLove(a,b,kind,1);tell('love',a,b,kind,1);
  moment((bath?'ba':sit?'c':dance?'d':kite?'k':ride?'r':'f')+pairKey(a,b),'Player '+(a+1)+' and player '+(b+1)+(bath?' shared a bath.':sit?' sat together a while.':dance?' danced together.':kite?' flew their kites together.':ride?' went for a ride together.':' kept warm by the fire together.'));hud()}
 reqTick();jobsTick();melt();stories()}
// Lying on a rug under a clear night sky, now and then a star shoots across. Each player can wish on it once.
const gazing=()=>mine.some(w=>{const p=G.p[w];return p?.on&&p.pose==2&&clearSky(p)});
function starTick(dt){if(star&&(star.t-=dt)<=0)star=null;
 if(!star&&!B&&started&&gazing()&&Math.random()<dt/7){star={x:VW*.4+rnd(VW*.55|0),y:10+rnd(60),t:2.2,w:[]};beep(1568,.25,0,.015,'sine');beep(2093,.3,.1,.01,'sine');hint('A shooting star! Quick, make a wish: press the love key.')}}

// The memory book: the island remembers firsts and special nights. Kept by the device that owns the island.
function moment(key,text){if(!G||guest())return;if(key){if(G.seen[key])return;G.seen[key]=1}else if(G.book.some(e=>e[0]==G.day&&e[2]==text))return;
 G.book.push([G.day,season(),String(text).slice(0,140)]);if(G.book.length>BOOK_MAX)G.book.shift();if($('book').open)showBook()}
function showBook(){showAch();showUs();$('booklist').replaceChildren(...G.book.slice().reverse().map(e=>{const li=document.createElement('li'),b=document.createElement('b');b.textContent='Day '+e[0]+', '+SEASONS[e[1]]+'. ';li.append(b,e[2]);return li}));$('bookempty').hidden=G.book.length>0}
$('bookbtn').onclick=e=>{e.currentTarget.blur();showBook();down[0]=[];down[1]=[];$('book').showModal()};
$('bookclose').onclick=()=>$('book').close();
$('p2leave').onclick=e=>{e.currentTarget.blur();p2Leave()};
// Notes on tables. Text is only ever shown with textContent.
function writeNote(w,i,t){t=String(t).replace(/\s+/g,' ').trim().slice(0,NOTE_MAX);if(G.o[i]!='t')return;
 if(!t){delete G.notes[i];save();return}
 if(!G.notes[i]&&Object.keys(G.notes).length>=NOTES_MAX)return;
 G.notes[i]=[w,t];moment('note','Player '+(w+1)+' left the first note on a table: "'+t+'"');save()}
function openNote(w,i){noteAt=i;noteBy=w;const n=G.notes[i];
 $('noteread').textContent=n?'Player '+(n[0]+1)+' left a note: "'+n[1]+'"':'There is no note on this table yet.';$('notetake').hidden=!n;
 $('notein').value='';down[0]=[];down[1]=[];beep(560,.03);$('note').showModal();$('notein').focus()}
function sendNote(t){if(noteAt<0||G.o[noteAt]!='t')return;t=t.trim().slice(0,NOTE_MAX);
 if(guest()){if(net.ws?.readyState==1)say({k:'note',i:noteAt,t})}else writeNote(noteBy,noteAt,t);hint(t?'You left a note on the table.':'You took the note away.')}
$('noteform').onsubmit=e=>{e.preventDefault();const t=$('notein').value;if(t.trim())sendNote(t);$('note').close()};
$('notetake').onclick=()=>{sendNote('');$('note').close()};
$('noteclose').onclick=()=>$('note').close();
// Peaceful: no creatures come ashore at night. The guardian still comes when the town is ready, since it ends the island.
function peaceUI(){const b=$('peace');b.ariaPressed=String(!!G?.peace);b.textContent=G?.peace?'Peaceful on':'Peaceful off'}
$('peace').onclick=e=>{e.currentTarget.blur();if(guest()){hint('Only the host can change this.');return}G.peace=!G.peace;
 if(G.peace)foes=foes.filter(f=>f.kind=='boss'||f.by>=0);peaceUI();
 hint(G.peace?'Peaceful: no creatures come ashore at night. The guardian of the island still comes once the town is ready.':'Creatures come ashore at night again.');hud();save()};
// The meals icon: a bowl, drawn with a few rectangles.
{const x=$('imeal').getContext('2d'),r=(c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(a,b,w,h)};
 r('#fbf6ea',5,1,1,3);r('#fbf6ea',9,0,1,3);r('#1a1628',1,6,14,8);r('#f3dc9c',2,6,12,2);r('#ef5d78',4,6,2,1);r('#62c462',9,6,3,1);r('#a5633f',2,8,12,4);r('#74402f',3,11,10,1);r('#1a1628',4,14,8,1)}

// Townsfolk drop in: by day one may walk into a house with an unlocked door, sit on a couch or chair a while, then go.
// They find the way a tile at a time, round walls and through doors.
function pathFind(s,goal){if(s<0)return null;const prev=new Int16Array(N).fill(-2);prev[s]=-1;const q=[s];
 for(let h=0;h<q.length;h++){const c=q[h];if(c!=s&&goal(c)){const p=[];for(let k=c;k!=s;k=prev[k])p.push(k);return p.reverse()}
  const X=c%W,Y=c/W|0;for(const[dx,dy]of DIR){const x=X+dx,y=Y+dy;if(!inside(x,y)||x>=SEA0)continue;const j=at(x,y);if(prev[j]!=-2||npcBlocked(x,y))continue;prev[j]=c;q.push(j)}}
 return null}
const follow=(f,path)=>{f.path=path;const j=path.shift();if(j!=null){f.tx=cx8(j);f.ty=cy8(j)}};
function visit(f){if(town.filter(q=>q.sit>=0||q.goSit>=0).length>=2)return false;
 const seats=[];for(let i=0;i<N;i++)if(SEAT[G.o[i]]&&G.o[i]!='A'&&i%W<ZONE&&!sitterAt(i)&&!town.some(q=>q.goSit==i)&&enclosure(i))seats.push(i);if(!seats.length)return false;
 const seat=cosyPick(seats),X=seat%W,Y=seat/W|0,p=pathFind(tileOf(f),j=>Math.abs(j%W-X)+Math.abs((j/W|0)-Y)==1);
 if(!p)return false;f.goSit=seat;follow(f,p);return true}
function npcSit(f){const i=f.goSit;f.goSit=-1;if(!SEAT[G.o[i]]||sitterAt(i))return;
 f.from=[f.x,f.y];f.sit=i;f.x=f.tx=cx8(i);f.y=f.ty=cy8(i);f.walk=false;f.dir=0;f.sitT=12+Math.random()*12;
 const P_=TOWNSFOLK[f.k];let who=-1,d=110;for(let w=0;w<4;w++){const p=G.p[w],k=Math.hypot(p.x-f.x,p.y-f.y);if(p.on&&k<d){d=k;who=w}}
 const e=enclosure(i);if(who>=0)talk(P_.name,VISITS[(f.k+G.day)%VISITS.length]+(e?' '+COSY_SAY[cosiness(e)]:''),who);moment('visit'+f.k,P_.name+' came round to visit, and sat a while.')}
function npcUp(f){const s=f.from&&free(f.from[0],f.from[1])?f.from:freeNear(f.x,f.y+16);f.sit=-1;f.from=null;if(s){f.x=f.tx=s[0];f.y=f.ty=s[1]}
 f.path=null;const p=pathFind(tileOf(f),j=>!edgeOf(G.o[j])&&!enclosure(j));if(p)follow(f,p)}

// ---------- more cosy things ----------
// Dancing, gifts, a piano, a music box, a clock, a mailbox, a bath, a hammock, wind chimes, house signs, pet names,
// a rainbow after rain, footprints, constellations, townsfolk asking for things, and photos.
// None of it needs a picture or a sound file: everything is drawn from rectangles and played on the beeper.
const LIE={g:1,H:1},NAME_MAX=24,PET_NAME=16,THINGS_MAX=64;
// The music box's notes: 0 is a rest. Written as one digit a step, 16 steps.
const TUNE=[0,262,294,330,392,440,523,587],TUNE_ABC='-CDEGAcd';
// Four chords in turn, two seconds each. The piano's four keys always play a note of the chord of the moment.
const CHORDS=[[262,330,392,523],[220,262,330,440],[175,220,262,349],[196,247,294,392]];
const GIFTS=['a pressed flower','a smooth piece of sea glass','a drawing of the two of you','a tiny carved boat','a jar of honey','a seashell that hums','a knitted scarf','a lucky acorn'];
const LETTERS=['Thank you for the lamps. I walk home slower now, just to look at them.','I saw you two on the pier at sunset. Do not stop doing that.',
 'My tomatoes are finally red! Well, pink. Getting there.','The town feels like a town now. That is your doing.','If you ever need a cup of sugar, I have two.',
 'Last night I heard someone playing the piano. Was that you?','Pip says hello. Pip says it again. Pip will not stop.','Keep the kettle on. I might drop by.'];
// What townsfolk ask for: [what, how many, what for].
const WANTS=[['wood',4,'for my fence'],['stone',3,'for my garden path'],['seed',2,'for my window box'],['food',2,'my pantry is empty'],['meal',1,'I have not cooked all week']];
const REQ_THANKS=['You remembered! Thank you.','Oh, wonderful. You are a star.','Just what I needed. Here, take this.','I owe you one. Two, even.'];
// Shapes in the night sky, seen while stargazing: two a night. Points, then the lines between them.
const CONSTS=[
 {n:'Kite',p:[[0,12],[12,0],[24,12],[12,26],[15,38],[11,48]],l:[[0,1],[1,2],[2,3],[3,0],[3,4],[4,5]]},
 {n:'Teapot',p:[[0,10],[22,10],[22,26],[0,26],[-8,4],[30,14],[30,22],[11,3]],l:[[0,1],[1,2],[2,3],[3,0],[0,4],[1,5],[5,6],[6,2],[7,0],[7,1]]},
 {n:'Little Boat',p:[[0,20],[30,20],[24,28],[6,28],[15,20],[15,0],[26,16]],l:[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,4]]},
 {n:'Heron',p:[[0,0],[6,4],[8,14],[20,20],[32,16],[22,26],[22,40],[18,40]],l:[[0,1],[1,2],[2,3],[3,4],[4,5],[3,5],[5,6],[6,7]]},
 {n:'Lantern',p:[[10,0],[10,6],[2,10],[18,10],[20,24],[0,24],[10,30]],l:[[0,1],[1,2],[1,3],[2,3],[2,5],[3,4],[5,6],[6,4]]},
 {n:'Sleeping Cat',p:[[0,20],[6,8],[10,14],[14,8],[18,20],[40,24],[44,14],[36,30],[2,30]],l:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[5,7],[7,8],[8,0]]}];
const skyShapes=()=>[[CONSTS[G.day%6],40,34],[CONSTS[(G.day+3)%6],214,16]];
let steps=[],rainbowAt=-99,signShown=-1,skyT=0,skySeen=new Set(),localT=0,tuneAt=-1,tuneBy=0,tuneDraft='',nameFor=null;
const clean=(t,n)=>String(t).replace(/\s+/g,' ').trim().slice(0,n);
// Text kept on a placed thing, by tile: a sign's house name [who, name], a music box's tune [who, digits], a gift [who].
const okThings=v=>{const o={};if(v&&typeof v=='object'&&!Array.isArray(v))for(const k in v){const e=v[k];if(Object.keys(o).length>=THINGS_MAX)break;
 if(/^\d+$/.test(k)&&+k<N&&Array.isArray(e)&&num_(e[0],0,3)&&(e[1]==null||typeof e[1]=='string'))o[k]=e[1]==null?[e[0]|0]:[e[0]|0,e[1].slice(0,NOTE_MAX)]}return o};
const okReq=v=>v&&typeof v=='object'&&num_(v.day,1,1e7)&&num_(v.k,0,TOWNSFOLK.length-1)&&num_(v.w,0,WANTS.length-1)?{day:v.day|0,k:v.k|0,w:v.w|0,done:!!v.done}:null;
const petName=f=>f.nm||FOES[f.kind].name;
const reqOpen=()=>{const r=G.req;return r&&!r.done&&r.day==G.day?r:null};

// Dancing: from the love menu. Two of you dancing close together grow fond of each other.
function startDance(p,w){if(p.pose)standUp(p);p.pose=4;p.walk=false;beep(523,.05);beep(659,.05,.08);
 hint('You dance! Dance next to someone who is dancing too, and love grows. Move to stop.')}
// A picnic: a meal shared on a rug, out of doors, by day.
const picnic=(a,b)=>[a,b].every(w=>{const p=G.p[w],i=tileOf(p);return G.o[i]=='g'&&!G.rf[i]})&&G.t<DUSK;

// The piano: sit at it, and the four direction keys play.
function sitPiano(p,w,i){for(let o=0;o<4;o++)if(o!=w&&G.p[o].on&&G.p[o].pose==5&&facing(G.p[o])==i){beep(90,.1);hint('Someone is playing it.');return}
 p.pose=5;p.walk=false;beep(392,.05);hint('Play with 1 to 7 (C D E F G A B), and Shift for the sharps. - and = change the octave (now '+(pianoOct[w]??4)+'). The direction keys play notes that fit the music. Press '+loveKeyFor(w)+' to stop.')}
function pianoKey(p,w,d){const n=((now/2|0)%4)*4+[0,2,1,3][d];pianoNote(w,n);doCozy(p,w,8,n)}
// The number keys are a real keyboard, five octaves of it: notes 16 to 75 run from C2 to B6, so middle C is 40.
// - and = move the octave down and up; each player keeps their own.
const PIANO_KEYS={Digit1:0,Digit2:2,Digit3:4,Digit4:5,Digit5:7,Digit6:9,Digit7:11},PIANO_OCT={Minus:-1,Equal:1},pianoOct={};
function pianoDigit(code,shift){const w=mine.find(w=>G.p[w]?.on&&G.p[w].pose==5);if(w==null)return false;
 if(code in PIANO_OCT){const o=Math.max(2,Math.min(6,(pianoOct[w]??4)+PIANO_OCT[code]));if(o==(pianoOct[w]??4)){beep(90,.05);hint('Octave '+o+' is as '+(o==6?'high':'low')+' as it goes.');return true}
  pianoOct[w]=o;hint('Octave '+o+(o==4?' (middle C)':'')+'.');const n=16+(o-2)*12;pianoNote(w,n);doCozy(G.p[w],w,8,n);return true}
 const n=16+((pianoOct[w]??4)-2)*12+PIANO_KEYS[code]+(shift&&code!='Digit3'&&code!='Digit7'?1:0);pianoNote(w,n);doCozy(G.p[w],w,8,n);return true}
function pianoNote(w,n){const p=G.p[w],me=G.p[mine[0]],f=n>=16&&n<76?261.63*2**((n-40)/12):CHORDS[n>>2]?.[n&3];if(!f||!p?.on||!me?.on||Math.hypot(p.x-me.x,p.y-me.y)>220)return;
 beep(f,.5,0,.035,'triangle');beep(f*2,.2,0,.008,'sine');if(!calm&&!underRoof(p))bits.push({icon:'note',x:p.x-6+(n&3)*3,y:p.y-30,vy:-18,t:.8})}

// The music box: write a tune of 16 notes. It plays, softly, to anyone close by.
function openTune(w,i){tuneAt=i;tuneBy=w;const t=G.things[i]?.[1];tuneDraft=/^[0-7]{16}$/.test(t||'')?t:'0'.repeat(16);
 $('tunesteps').replaceChildren(...[...tuneDraft].map((c,k)=>{const b=document.createElement('button');b.type='button';
  b.onclick=e=>{const v=(+tuneDraft[k]+(e.shiftKey?7:1))%8;tuneDraft=tuneDraft.slice(0,k)+v+tuneDraft.slice(k+1);if(v)beep(TUNE[v],.3,0,.03,'triangle');stepUI(k)};return b}));
 for(let k=0;k<16;k++)stepUI(k);down[0]=[];down[1]=[];beep(560,.03);$('tune').showModal();$('tunesteps').firstChild.focus()}
function stepUI(k){const b=$('tunesteps').children[k],v=+tuneDraft[k];b.textContent=TUNE_ABC[v];b.style.setProperty('--h',v);b.ariaLabel='Step '+(k+1)+': '+(v?TUNE_ABC[v]:'rest')}
$('tuneplay').onclick=()=>{[...tuneDraft].forEach((c,k)=>{if(+c)beep(TUNE[c],.28,k*.25,.03,'triangle')})};
$('tuneclear').onclick=()=>{tuneDraft='0'.repeat(16);for(let k=0;k<16;k++)stepUI(k)};
$('tuneform').onsubmit=e=>{e.preventDefault();sendText(3,tuneBy,tuneAt,tuneDraft);hint(/^0+$/.test(tuneDraft)?'The music box is quiet now.':'The music box plays your tune to anyone close by.');$('tune').close()};
$('tuneclose').onclick=()=>$('tune').close();
function boxNear(){const me=G.p[mine[0]];if(!me?.on)return -1;for(const k in G.things){const i=+k;if(G.o[i]=='j'&&G.things[k][1]&&Math.hypot(cx8(i)-me.x,cy8(i)-me.y)<72)return i}return -1}

// A name for a house (on a sign) or for your pet. Anyone walking past a sign sees the name.
function openName(w,kind,i){
 if(kind==4){nameFor={w,kind,i};$('namet').textContent='Name your child';$('nameabout').textContent='What shall the two of you call them? Then player '+(i+1)+' is asked.';
  const box=$('namein');box.maxLength=KID_NAME;box.value='';$('nameclear').hidden=true;down[0]=[];down[1]=[];beep(560,.03);$('name').showModal();box.focus();return}
const sign=kind==1,cur=(sign?G.things[i]?.[1]:G.pals[i]?.nm)||'';if(!sign&&!G.pals[i])return;nameFor={w,kind,i};
 $('namet').textContent=sign?'Name this house':'Name your pet';
 $('nameabout').textContent=sign?(cur?'This house is called "'+cur+'". Anyone walking past sees its name.':'Give this house a name. Anyone walking past sees it.'):'What is your '+FOES[G.pals[i].kind].name.toLowerCase()+' called?';
 const box=$('namein');box.maxLength=sign?NAME_MAX:PET_NAME;box.value=cur;$('nameclear').hidden=!cur;down[0]=[];down[1]=[];beep(560,.03);$('name').showModal();box.focus()}
$('nameform').onsubmit=e=>{e.preventDefault();const f=nameFor,t=clean($('namein').value,f?.kind==1?NAME_MAX:f?.kind==4?KID_NAME:PET_NAME);
 if(t&&f){sendText(f.kind,f.w,f.i,t);hint(f.kind==4?'You asked player '+(f.i+1)+'. Waiting for a yes...':f.kind==1?'The sign says "'+t+'" now.':'Your pet is called '+t+' now.')}$('name').close()};
$('nameclear').onclick=()=>{const f=nameFor;if(f)sendText(f.kind,f.w,f.i,'');$('name').close()};
$('nameclose').onclick=()=>$('name').close();
// Text from a player: 0 a note, 1 a sign's name, 2 a pet's name, 3 a tune. Guests send it through the Room, which
// stamps who wrote it; the device that owns the island keeps it.
function sendText(f,w,i,t){if(guest()){if(net.ws?.readyState==1)say({k:'note',i,t,f})}else gotText(f,w,i,t)}
function gotText(f,w,i,t){
 if(f==4){kidAsk(w,i,t);return}
 if(f==0){writeNote(w,i,t);return}
 if(f==2){const q=G.pals[i];if(!q||q.own!=w)return;q.nm=clean(t,PET_NAME);save();return}
 if(G.o[i]!=(f==1?'N':'j'))return;
 t=f==1?clean(t,NAME_MAX):String(t);if(f==3&&!/^[0-7]{16}$/.test(t))return;
 if(!t||f==3&&/^0+$/.test(t)){delete G.things[i];save();return}
 if(!G.things[i]&&Object.keys(G.things).length>=THINGS_MAX)return;
 G.things[i]=[w,t];moment(f==1?'sign':'tune',f==1?'Player '+(w+1)+' named a house "'+t+'".':'Player '+(w+1)+' wrote a tune for the music box.');save()}

// The clock tells the time of day.
const dayPart=t=>t>=DAWN?'dawn':t<25?'just after sunrise':t<80?'morning':t<110?'midday':t<DUSK?'afternoon':t<NIGHT?'dusk':t<200?'night':'the middle of the night';
function clockSay(){const left=G.t<DUSK?Math.ceil((DUSK-G.t)/60):0;tune([784,659,523]);
 hint('Day '+G.day+(LV==0?', '+SEASONS[season()]:'')+'. It is '+dayPart(G.t)+'.'+(left?' Dusk in about '+left+' minute'+(left>1?'s':'')+'.':''))}
// The hammock: climb in and it rocks you. On a clear night you can watch the stars from it too.
function hammock(p,w,i){if(G.p.some((q,o)=>o!=w&&q.on&&q.pose==2&&tileOf(q)==i)){beep(90,.1);hint('Someone is in it.');return}
 p.sx=p.x;p.sy=p.y;p.x=p.tx=cx8(i);p.y=p.ty=cy8(i);p.pose=2;p.walk=false;p.lieT=now;beep(330,.05);
 hint('You climb into the hammock, and it rocks you gently.'+(clearSky(p)?' If a star shoots across, press '+loveKeyFor(w)+' to wish.':'')+' Move to get out.')}
const inHammock=()=>mine.some(w=>{const p=G.p[w];return p?.on&&p.pose==2&&G.o[tileOf(p)]=='H'});
// Wind chimes ring in the wind, and now and then on a still day.
function chime(loud_){const n=[1568,1760,2093,2349,2637];for(let k=0;k<(loud_?4:2);k++)beep(n[rnd(5)],.9,k*.13,loud_?.014:.009,'sine')}
function chimesNear(p){const X=Math.floor(p.x/T),Y=Math.floor(p.y/T);for(let y=Y-6;y<=Y+6;y++)for(let x=X-8;x<=X+8;x++)if(inside(x,y)&&G.o[at(x,y)]=='C')return true;return false}
// Each day one of the townsfolk who are out may ask for something. A "!" over their head; press E next to them.
function reqTick(){if(guest()||reqOpen()||G.req?.day==G.day||G.t>=DUSK-30)return;const out=town.filter(f=>!f.out);if(!out.length)return;
 G.req={day:G.day,k:out[rnd(out.length)].k,w:rnd(WANTS.length),done:false}}
const askLine=(r,who)=>{const[what,n,why]=WANTS[r.w];return'Could you bring me '+(what=='meal'?'a warm meal':what=='food'?n+' crops':n+' '+what)+', '+why+'? Press '+loveKeyFor(who)+' next to me when you have it.'};

// What the device that owns the island does, for anyone: a: 7 open a gift, 8 a piano note b, 9 the mailbox, 10 a shape seen
// in the stars b, 11 bring townsperson b what they asked for.
function cozy2(w,a,b,p,i){
 if(a==12){build(w,p,i);return}
 if(a==7){if(G.o[i]!='G')return;const g=G.things[i],from=g?g[0]:-1;
  if(from==w){talk('Gift','You wrapped this one. Leave it for someone else to find.',w);return}
  G.o[i]='';delete G.things[i];const thing=GIFTS[rnd(GIFTS.length)],r=['wood','stone','seed'][rnd(3)];pop(i,r,3);tune([523,659,784,1047]);
  if(from>=0){usAdd(from,w,'gift');const key=pairKey(from,w);G.love[key]=loveOf(from,w)+3;if(G.p[from].on){showLove(from,w,14,3);tell('love',from,w,14,3)}}
  talk(from>=0?'A gift from player '+(from+1):'A gift','Inside: '+thing+', and 3 '+r+'.',w);
  moment(from>=0?'gift'+pairKey(from,w):'gift','Player '+(w+1)+' opened a gift'+(from>=0?' from player '+(from+1):'')+': '+thing+'.');changed();return}
 if(a==8){if(p.pose!=5||!(b<76)||now-(cool['pn'+w]??-9)<.06)return;cool['pn'+w]=now;if(!mine.includes(w))pianoNote(w,b);tell('piano',w,b);moment('piano','Someone played the piano for the first time.');return}
 if(a==9){if(G.o[i]!='q')return;if(G.mail==G.day){talk('Mailbox','Empty. The post comes every morning.',w);return}
  G.mail=G.day;const f=TOWNSFOLK[(G.day*3+i)%TOWNSFOLK.length];pop(i,'seed',2);beep(880,.05);
  talk('A letter from '+f.name,LETTERS[(G.day+f.name.length)%LETTERS.length]+' (Two seeds fall out of the envelope.)',w);moment('mail','The first letter came, from '+f.name+'.');save();return}
 if(a==10){if(CONSTS[b]&&p.pose==2)moment('sky'+b,'Player '+(w+1)+' found the '+CONSTS[b].n+' in the night sky.');return}
 if(a==11){const f=town.find(f=>f.id==b),r=reqOpen();if(!f||!r||r.k!=f.k||Math.hypot(f.x-p.x,f.y-p.y)>40)return;const[what,n]=WANTS[r.w],P_=TOWNSFOLK[f.k],have=what=='meal'?G.meal:G.inv[what];
  f.wait=Math.max(f.wait,3);if(have<n){talk(P_.name,askLine(r,w)+' (You have '+have+'.)',w);return}
  if(what=='meal')G.meal-=n;else G.inv[what]-=n;r.done=true;const g=['seed','stone','wood'][(r.w+f.k)%3];pop(tileOf(p),g,n+2);
  talk(P_.name,REQ_THANKS[(f.k+G.day)%REQ_THANKS.length]+' Here are '+(n+2)+' '+g+'.',w);
  moment('req'+f.k,'Player '+(w+1)+' brought '+P_.name+' '+(what=='meal'?'a warm meal':n+' '+(what=='food'?'crops':what))+'.');hud();save();return}}

// Things only this device needs: footprints, a sign's name as you walk past, and shapes in the stars.
const printable=i=>i>=0&&!G.fl[i]&&!G.o[i]&&(G.g[i]==1||G.g[i]==2&&(LV==3||LV==5));
function localTick(dt){
 for(const p of G.p)if(p.on&&p.walk&&!p.inB&&!inRoom(p)&&!calm){const i=tileOf(p);if(!printable(i))continue;
  if(Math.hypot(p.x-(p.px??-99),p.y-(p.py??-99))>=7){p.px=p.x;p.py=p.y;p.foot=!p.foot;const v=DIR[p.dir][1]!=0,s=p.foot?-2:2;steps.push([p.x+(v?s:0),p.y+(v?0:s/2),now,v]);if(steps.length>40)steps.shift()}}
 while(steps.length&&now-steps[0][2]>14)steps.shift();
 if((localT-=dt)>0)return;localT=.3;const me=G.p[mine[0]];if(!me?.on)return;
 let sign=-1;for(const k in G.things){const i=+k;if(G.o[i]=='N'&&G.things[k][1]&&Math.hypot(cx8(i)-me.x,cy8(i)-me.y)<44){sign=i;break}}
 if(sign>=0&&sign!=signShown){hint('"'+G.things[sign][1]+'"');beep(660,.03)}signShown=sign;
 if(!gazing()){skyT=0;return}if((skyT+=.3)<2.95)return;
 skyShapes().forEach(([c])=>{const n=CONSTS.indexOf(c);if(skySeen.has(n))return;skySeen.add(n);hint('You spot the '+c.n+' in the stars.');const w=mine.find(w=>G.p[w].pose==2);if(w!=null)doCozy(G.p[w],w,10,n)})}

// ---------- more cosy drawing ----------
function clockFace(X,Y,m){const h=(6+G.t/DAY*24)%12,c=P.k[m],hand=(a,r)=>lineTo(X+8,Y+6,Math.round(X+8+Math.sin(a)*r),Math.round(Y+6-Math.cos(a)*r),c);
 hand(h/12*Math.PI*2,2);hand((h%1)*Math.PI*2,3);const s=calm?0:Math.round(Math.sin(now*3)*2);lineTo(X+8,Y+12,X+8+s,Y+16,P.y[m]);cx.fillStyle=P.y[m];cx.fillRect(X+7+s,Y+16,2,2)}
function mailFlag(X,Y,m){if(G.mail==G.day)return;cx.fillStyle=P.k[m];cx.fillRect(X+13,Y+5,1,6);cx.fillRect(X+13,Y+1,4,4);cx.fillStyle=P.p[m];cx.fillRect(X+14,Y+2,2,2)}
function chimeTubes(i,X,Y,m){const wind=G.wx.k=='wind'||G.wx.k=='storm'?2:.6;
 for(let k=0;k<4;k++){const s=calm?0:Math.round(Math.sin(now*(2+k*.7)+i+k)*wind),x=X+5+k*3+s,l=5+(k*3)%4;cx.fillStyle=P.k[m];cx.fillRect(X+5+k*3,Y+5,1,2);cx.fillRect(x-1,Y+7,3,l+1);cx.fillStyle=P.s[m];cx.fillRect(x,Y+7,1,l)}}
function bubbles(X,Y){if(calm)return;for(let k=0;k<3;k++){const q=(now*.7+k/3)%1;cx.fillStyle='rgba(251,246,234,'+(1-q).toFixed(2)+')';cx.fillRect(X+3+k*5+Math.round(Math.sin(now*2+k)),Y+11-Math.round(q*7),2,2)}}
function footprints(){if(!steps.length)return;cx.fillStyle='#1a1628';for(const s of steps){const a=1-(now-s[2])/14;if(a<=0)continue;cx.globalAlpha=a*.28;cx.fillRect(Math.round(s[0])-1,Math.round(s[1])-2,s[3]?2:3,s[3]?3:2)}cx.globalAlpha=1}
function hammockZs(x,y){if(calm)return;for(let k=0;k<2;k++){const q=(now*.5+k/2)%1,X=x+6+Math.round(q*5),Y=y-16-Math.round(q*10);cx.fillStyle='rgba(251,246,234,'+(1-q).toFixed(2)+')';
 cx.fillRect(X,Y,3,1);cx.fillRect(X+1,Y+1,1,1);cx.fillRect(X,Y+2,3,1)}}
function askMarks(seen){const r=reqOpen();if(!r)return;for(const f of town)if(f.k==r.k&&!(f.sit>=0)&&!(f.bi>=0)&&seen(f.x,f.y)&&!underRoof(f)){const x=Math.round(f.x)-1,y=Math.round(f.y)-(wet()&&!sheltered(f)?40:32)-(calm?0:Math.round(Math.abs(Math.sin(now*3))*2));
 cx.fillStyle='#1a1628';cx.fillRect(x-1,y-1,4,10);cx.fillStyle='#f7c948';cx.fillRect(x,y,2,5);cx.fillRect(x,y+6,2,2)}}
// A rainbow after rain: six faint arcs, for about a minute.
function rainbow(t){const a=Math.min(1,t/6,(70-t)/10)*.3;if(a<=0)return;cx.save();cx.globalAlpha=a;cx.lineWidth=3;
 ['#ef5d78','#f2b84b','#f7c948','#62c462','#6db1f5','#8a63d2'].forEach((c,k)=>{cx.strokeStyle=c;cx.beginPath();cx.arc(VW*.62,VH+30,170-k*3,Math.PI*1.08,Math.PI*1.92);cx.stroke()});cx.restore()}
// All the lines as one shape, drawn at once; then the stars on top.
function constellations(){const sh=skyShapes();cx.save();cx.strokeStyle='rgba(251,246,234,.22)';cx.lineWidth=1;cx.beginPath();
 for(const[c,ox,oy]of sh)for(const[a,b]of c.l){cx.moveTo(ox+c.p[a][0]+1,oy+c.p[a][1]+1);cx.lineTo(ox+c.p[b][0]+1,oy+c.p[b][1]+1)}cx.stroke();cx.restore();
 cx.fillStyle='#fbf6ea';for(const[c,ox,oy]of sh)for(const[x,y]of c.p)cx.fillRect(ox+x,oy+y,2,2)}
// A photo of the whole island, as it is now: the camera visits each screen-sized piece in turn (4 across, 3 down), each is copied
// into one picture, and the camera goes back. Inside a town building or facing a creature it is the screen, twice the size.
// The big copy (about 4.4 MB while it is made) is let go straight after.
$('photo').onclick=e=>{e.currentTarget.blur();if(!G)return;const whole=!B&&roomHere()<0,c=document.createElement('canvas');c.width=whole?W*T:VW*2;c.height=whole?H*T:VH*2;const x=c.getContext('2d');
 x.imageSmoothingEnabled=false;
 if(whole){const sx=camX,sy=camY;for(let ty=0;ty<H*T;ty+=VH)for(let tx=0;tx<W*T;tx+=VW){camX=Math.min(tx,W*T-VW);camY=Math.min(ty,H*T-VH);draw();x.drawImage(view,camX,camY)}camX=sx;camY=sy;draw()}
 else{draw();x.drawImage(view,0,0,c.width,c.height)}
 c.toBlob(b=>{c.width=c.height=0;if(!b){hint('Could not take the photo.');return}const a=document.createElement('a'),u=URL.createObjectURL(b);a.href=u;a.download='faded-isle-'+LEVELS[G.lvl].name.toLowerCase()+'-day-'+G.day+'.png';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);beep(1200,.04);beep(900,.06,.05);hint(whole?'A photo of the whole island, saved to your downloads.':'Photo saved to your downloads.')},'image/png')};

// ---------- the phone ----------
// P (player 1) or J (player 2), or the Phone button: a few quick messages to everyone else. Each arrives with a buzz
// and a banner in the sender's colour at the top of the picture, and online it goes in the chat log too.
// A guest only sends which message; the host works out the words (where they are, what the chest is short of) and sends them round.
const PHONE_KEY=['KeyP','KeyJ'],PHONE=['Come home!',null,'Will you fetch some materials?','Come over here!','On my way!','I love you \u2665'];
const PLACES={'6':'by the market stall','9':'by the lighthouse','4':'by the sawmill','5':'by the quarry','U':'at the bus stop','K':'by the campfire','D':'by the tent','I':'by the beehives','E':'by the fruit trees','@':'by the noticeboard','*':'by the mirror'};
let phoneT=[-9,-9,-9,-9],phoneBox=0;
function placeOf(p){const i=tileOf(p),x=i%W,y=i/W|0;
 if(p.bi>=0&&BLD[p.bi])return 'at the '+BLD[p.bi].name.toLowerCase();
 if(p.inB)return 'on the boat';if(p.pose==14)return 'on the bus';if(p.pose>=6)return 'out for a ride';
 if(p.rin||enclosure(i))return G.rf[i]||p.rin?'at home':'in a house that still needs a roof';
 if(x>SEA1)return 'on the materials island';
 if(!G.g[i]&&!G.fl[i])return 'swimming in the sea';
 {const L=lotHere(i);if(L)return 'in '+lotName(L)}
 for(let r=1;r<=3;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(!inside(x+dx,y+dy))continue;const j=at(x+dx,y+dy);
  if(PLACES[G.o[j]])return PLACES[G.o[j]];if(bldMap[j]>0)return 'outside the '+BLD[bldMap[j]-1].name.toLowerCase();if(docks.includes(j))return 'at the pier'}
 if(G.g[i]==1)return 'on the beach';if(G.fl[i]==3||G.fl[i]==7)return 'on the road';
 const col=x<ZONE/3?'west':x<ZONE*2/3?'':'east',row=y<H/3?'north':y<H*2/3?'':'south',d=row+(row&&col?'-':'')+col;
 return d?'in the '+d+' of the island':'in the middle of the island'}
function phoneText(w,j){if(j==1)return "I'm "+placeOf(G.p[w])+'.';
 if(j==2){const k=G.inv.wood<=G.inv.stone?'wood':'stone';return 'Will you fetch some materials? We are low on '+k+' ('+(G.inv[k]|0)+' left).'}return PHONE[j]}
function openPhone(k,w){const p=G.p[w];if(!p?.on)return;
 const opts=PHONE.map((t,m)=>({m,label:m==1?"I'm "+placeOf(p):t}));opts.push({m:-1,label:'Cancel'});
 pick={k,w,phone:1,opts,sel:0,title:'Send a message'};beep(880,.03);drawPick()}
function phoneSend(w,j){if(!(j>=0&&j<PHONE.length))return;
 if(guest()){if(now-phoneT[w]<2){hint('Wait a moment before sending another.');return}phoneT[w]=now;send('m',G.p[w],j);return}phoneSay(w,j)}
function phoneSay(w,j){if(!(j>=0&&j<PHONE.length)||!G.p[w]?.on)return;
 if(now-phoneT[w]<2){if(mine.includes(w))hint('Wait a moment before sending another.');return}phoneT[w]=now;
 const text=phoneText(w,j);phoneShow(w,text);tell('ph',w,text)}
function phoneShow(w,text){const b=$('phone');if(!b)return;const who=document.createElement('b');who.textContent='Player '+(w+1)+': ';who.style.color=PC[w];
 b.replaceChildren(who,text);b.style.borderColor=PC[w];b.hidden=false;clearTimeout(phoneBox);phoneBox=setTimeout(()=>b.hidden=true,6000);
 beep(1047,.05);beep(1319,.05,.08);beep(1047,.05,.2);beep(1319,.05,.28);
 if(typeof net!='undefined'&&net.role&&typeof addChat=='function')addChat(w,text)}
function phoneUI(){const b=$('phonebtn');if(b)b.hidden=!(G?.p?.filter(p=>p.on).length>1)}

// ---------- the little things ----------
// Golden hour and sunrise, morning dew, puddles, snowmen and sandcastles, kites, a campfire with stories, tea parties,
// naps on the couch, how cosy a house is, townsfolk who listen and dance, umbrellas and scarves, and pets that nap.
const STORIES=['When I was small, the sea glowed green at night. My gran said it was the fish, reading.','Once a whale followed my boat all the way home. I named it Doris.',
 'They say if you whisper to a lamp, the moths carry it to whoever you miss.','The first person on this island planted one flower. Every colour here came from that.',
 'I once got lost in fog so thick I walked into my own house. Twice.','Long ago two people built a house here with no door. They just liked the windows.',
 'There is a star that only comes out on the coldest night of winter. I have seen it once.','My grandad swore the rocks across the water sing at low tide. I have never been brave enough to check.',
 'A long time ago a cat lived in the lighthouse, and it kept the light on by itself. Nobody knows how.','The best soup I ever had was made of nothing but stones and good company.'];
const COSY='glpmcbevjanAthokK!',COSY_SAY=['A bit bare in here, but it has potential.','Nice and simple. A rug would be lovely.','This is getting homely.','Oh, it is so cosy in here.','I could stay all day. Such a cosy room.','The cosiest room on the island. I am not leaving.'];
let puddleW=0,splashT=0,campAt=-1,roomSeen=new Map(),roomShown=-1;
const snowy=()=>LV==5||LV==0&&season()==3,coldOut=snowy;
const windy=p=>G.wx.k=='wind'&&!G.rf[tileOf(p)];
// How cosy a house is, 0 to 5: one for every two different cosy things in it.
function cosiness(e){const s=new Set();for(const c of e.cells)if(G.o[c]&&COSY.includes(G.o[c]))s.add(G.o[c]);return Math.min(5,s.size>>1)}
// Two of you on chairs at a table.
const teaParty=(a,b)=>[a,b].every(w=>{const p=G.p[w],i=tileOf(p),X=i%W,Y=i/W|0;return p.pose==1&&G.o[i]=='h'&&DIR.some(([dx,dy])=>inside(X+dx,Y+dy)&&G.o[at(X+dx,Y+dy)]=='t')})&&gap(a,b)<=48;
// Across a table, two chairs apart, the love menu still reaches.
const teaMate=w=>{for(let o=0;o<4;o++)if(o!=w&&G.p[o].on&&teaParty(w,o))return o;return -1};
// Someone at the piano close by: townsfolk stop to listen.
const listening=f=>G.p.find(p=>p.on&&p.pose==5&&Math.hypot(p.x-f.x,p.y-f.y)<90)||null;
// Napping: sitting on a couch at night a while.
const napping=p=>p.pose==1&&(G.o[tileOf(p)]=='c'||G.o[tileOf(p)]=='!')&&isNight()&&now-(p.sitT??now)>20;
// A snowman on snow (in winter, or on the polar island), a sandcastle on sand. They melt or wash away in three days.
const buildable=i=>i>=0&&i%W<SEA0&&!G.o[i]&&!G.fl[i]&&!G.rf[i]&&!anyoneOn(i)&&!boatOn(i)&&!blocksDoor(i)&&(G.g[i]==1||G.g[i]==2&&(snowy()||LV==3));
function build(w,p,i){if(!buildable(i))return;const snow=snowy();G.o[i]=snow?'X':'Y';if(Object.keys(G.things).length<THINGS_MAX)G.things[i]=[w,String(G.day)];
 tune([523,659,784]);talk(snow?'Snowman':'Sandcastle',snow?'A snowman, with a carrot nose. It will melt in a few days.':'A sandcastle, with a little flag. The sea will take it in a few days.',w);
 moment(snow?'snowman':'castle','Player '+(w+1)+(snow?' built a snowman.':' built a sandcastle.'));changed()}
function melt(){let n=0;for(const k in G.things){const i=+k,o=G.o[i];if(o!='X'&&o!='Y')continue;if(G.day-(+G.things[k][1]||0)>=3||o=='X'&&LV==0&&season()!=3){G.o[i]='';delete G.things[k];n++}}if(n)changed()}
function toggleKite(p,w){if(p.kite){p.kite=false;hint('You reel your kite in.');return}if(!windy(p)){hint('A kite needs wind, out of doors.');return}
 if(p.pose)standUp(p);p.kite=true;tune([659,784]);hint('Up goes your kite! Fly it next to someone else\'s and love grows. Press '+loveKeyFor(w)+' again to reel it in.')}
// The campfire: at night, with someone beside it, up to two townsfolk come out, sit round it, and tell stories.
function campNow(){if(!(G.t>=DUSK||isNight()))return -1;for(const i of lamps)if(G.o[i]=='K'&&i%W<ZONE&&G.p.some(p=>p.on&&Math.hypot(p.x-cx8(i),p.y-cy8(i))<72))return i;return -1}
function campTo(f,dt){const X=campAt%W,Y=campAt/W|0,dx=cx8(campAt)-f.x,dy=cy8(campAt)-f.y;
 if(Math.hypot(dx,dy)<=26){f.camp=true;f.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1);return}
 f.camp=false;if((f.wait-=dt)>0)return;f.wait=2;const p=pathFind(tileOf(f),j=>Math.max(Math.abs(j%W-X),Math.abs((j/W|0)-Y))==1&&!town.some(q=>q!=f&&tileOf(q)==j));if(p)follow(f,p)}
function stories(){if(campAt<0){cool.story=12;return}const f=town.find(f=>f.camp);if(!f||(cool.story=(cool.story??12)+1)<22)return;cool.story=0;
 const t=STORIES[(cool.sn=((cool.sn??rnd(STORIES.length))+1)%STORIES.length)],P_=TOWNSFOLK[f.k];
 for(let w=0;w<4;w++){const p=G.p[w];if(p.on&&Math.hypot(p.x-cx8(campAt),p.y-cy8(campAt))<90)talk(P_.name,t,w)}moment('camp',P_.name+' told stories round the campfire.')}
// Pets curl up at night by the nearest fire or bed, if there is one close to their owner.
function napSpot(o){let best=null,d=160;for(let i=0;i<N;i++){const c=G.o[i];if(c!='m'&&c!='K'&&c!='e'&&c!='D')continue;const k=Math.hypot(cx8(i)-o.x,cy8(i)-o.y);if(k<d){d=k;best=[cx8(i)+11,cy8(i)+1]}}return best}
// Puddles: a few spots on open ground fill while it rains, then dry over two minutes. Walking through one splashes.
const puddleAt=(x,y)=>{const i=at(x,y),h=(Math.imul(x,73856093)^Math.imul(y,19349663))>>>0;return h%11==0&&G.g[i]>0&&!G.o[i]&&!G.fl[i]&&!G.rf[i]&&x<SEA0?h:-1};
function littleTick(dt){
 puddleW=wet()?Math.min(1,puddleW+dt/20):Math.max(0,puddleW-dt/120);splashT=Math.max(0,splashT-dt);
 for(const p of G.p){if(!p.on)continue;if(p.pose==1)p.sitT??=now;else{p.sitT=null;p.napped=false}}
 for(const w of mine){const p=G.p[w];if(!p?.on)continue;
  if(p.kite&&(!windy(p)||p.pose||p.inB)){p.kite=false;hint(G.wx.k!='wind'?'The wind drops, and you reel your kite in.':'You reel your kite in.')}
  if(napping(p)&&!p.napped){p.napped=true;hint('You nod off on the couch. Move to wake up.')}
  if(puddleW>.2&&p.walk&&!splashT){const X=Math.floor(p.x/T),Y=Math.floor((p.y-3)/T);if(inside(X,Y)&&puddleAt(X,Y)>=0){splashT=.35;beep(1400,.03,0,.01,'sine');
   if(!calm)for(let k=0;k<3;k++)bits.push({x:p.x-3+k*3,y:p.y-2,vx:(k-1)*14,vy:-22-k*4,g:90,t:.35,c:'b'})}}}
 // How cosy the house you just walked into is: said when it changes.
 const me=G.p[mine[0]],e=me?.on&&indoors()?enclosure(tileOf(me)):null,key=e?e.cells[0]:-1;
 if(key!=roomShown){roomShown=key;if(e){const c=cosiness(e);if(roomSeen.get(key)!==c){roomSeen.set(key,c);if(roomSeen.size>40)roomSeen.clear();
  hint(['A bare house.','A plain little house.','A homely house.','A cosy house.','A very cosy house.','The cosiest house!'][c]+' Cosy: '+c+' of 5.'+(c<5?' Different furniture, rugs, plants, lamps and a fire make it cosier.':''))}}}}

// ---------- drawing the little things ----------
function sunTone(){if(wet()||G.wx.k=='fog'||G.wx.k=='snow'||indoors())return;
 const gold=G.t>=DUSK-40&&G.t<NIGHT?Math.min(1,(G.t-DUSK+40)/25,(NIGHT-G.t)/10):0,pink=G.t>=DAWN?(G.t-DAWN)/(DAY-DAWN):G.t<25?1-G.t/25:0;
 if(gold>0){cx.fillStyle='rgba(255,150,60,'+(gold*.13).toFixed(3)+')';cx.fillRect(0,0,VW,VH)}
 if(pink>0){cx.fillStyle='rgba(255,140,170,'+(pink*.11).toFixed(3)+')';cx.fillRect(0,0,VW,VH)}}
function dew(cam,camy){if(G.t>=60||wet()||calm||indoors()||LV==3||LV==5)return;const a=1-G.t/60;cx.fillStyle='#fbf6ea';
 for(let k=0;k<22;k++){if(Math.sin(now*4+k*1.9)<.35)continue;const x=(k*97+G.day*31)%VW,y=(k*61+G.day*17)%VH,i=at((x+cam)>>4,(y+camy)>>4);
  if(i<0||i>=N||tint[i]<.9||G.g[i]!=2||G.o[i]||G.fl[i])continue;cx.globalAlpha=a;cx.fillRect(x,y,1,1);cx.globalAlpha=a*.5;cx.fillRect(x-1,y,3,1);cx.fillRect(x,y-1,1,3)}cx.globalAlpha=1}
function puddles(x0,x1,y0,y1){if(puddleW<=0)return;const w=Math.round(3+6*puddleW),h=Math.round(1+2*puddleW);
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=puddleAt(x,y);if(k<0)continue;const X=x*T+2+k%5,Y=y*T+7+(k>>3)%5;
  cx.globalAlpha=Math.min(1,puddleW*2)*.5;cx.fillStyle='#3f8fe0';cx.fillRect(X,Y,w,h);cx.fillRect(X+1,Y-1,w-2,h+2);cx.fillStyle='#fbf6ea';cx.fillRect(X+2,Y,2,1)}cx.globalAlpha=1}
function kites(){for(let w=0;w<4;w++){const p=G.p[w];if(!p.on||!p.kite||p.inB||underRoof(p))continue;
 const kx=Math.round(p.x+18+(calm?0:Math.sin(now*1.3+w)*4)),ky=Math.round(p.y-54+(calm?0:Math.cos(now*1.7+w)*3));
 lineTo(Math.round(p.x+5),Math.round(p.y-11),kx,ky+4,'rgba(251,246,234,.7)');
 cx.fillStyle='#1a1628';[1,3,5,7,5,3,1].forEach((n,r)=>cx.fillRect(kx-(n>>1)-1,ky-3+r,n+2,1));cx.fillRect(kx,ky-4,1,9);
 cx.fillStyle=PC[w];[1,3,5,5,3,1].forEach((n,r)=>cx.fillRect(kx-(n>>1),ky-2+r,n,1));cx.fillStyle='#fbf6ea';cx.fillRect(kx,ky-2,1,6);cx.fillRect(kx-2,ky,5,1);
 for(let k=1;k<4;k++){const s=calm?0:Math.round(Math.sin(now*4+k)*1.5);cx.fillStyle=PC[(w+k)%4];cx.fillRect(kx-1+s,ky+4+k*3,3,2)}}}
// Townsfolk visit cosier houses more often.
function cosyPick(seats){const w=seats.map(i=>{const e=enclosure(i);return 1+(e?cosiness(e):0)}),t=w.reduce((a,b)=>a+b,0);let r=Math.random()*t;for(let k=0;k<seats.length;k++)if((r-=w[k])<0)return seats[k];return seats[0]}

// ---------- vehicles ----------
// A car, a motorbike or a scooter is built on a road and only goes on roads; a bicycle on a cycle track, and only rides on those.
// Face one and press the love key to get in; the direction keys drive; the love key again parks it and gets you out.
// The one driving is pose 6 (car), 7 (bicycle), 8 (motorbike) or 9 (scooter), and whoever rides along with player n is pose 10+n,
// so the flags byte already tells everyone. Where a parked one stands,
// and who is in which, goes in the stats. While someone drives, the vehicle is drawn where they are.
const VEH={M:0,O:1,'7':2,'8':3},VEH_MAX=8,VEH_KIND=[{name:'car',lane:3,speed:150},{name:'bicycle',lane:5,speed:115},{name:'motorbike',lane:3,speed:170},{name:'scooter',lane:3,speed:125}];
// Pose 6 to 9: driving one (6 plus its kind). Pose 10 to 13: riding along with player 0 to 3, who drives.
const driving=p=>p.pose>=6&&p.pose<10,riding=p=>p.pose>=10;
const VEH_COL=['#ef5d78','#6db1f5','#f7c948','#62c462','#8a63d2'];
const okVeh=(v,withBy)=>(Array.isArray(v)?v:[]).slice(0,VEH_MAX).map(e=>Array.isArray(e)?{k:e[0],x:e[1],y:e[2],d:e[3],c:e[4],by:withBy?e[5]:-1}:e&&typeof e=='object'?{...e,by:withBy?e.by:-1}:null)
 .filter(v=>v&&Number.isInteger(v.k)&&VEH_KIND[v.k]&&num_(v.x,0,W*T)&&num_(v.y,0,H*T)).map(v=>({k:v.k,x:+v.x,y:+v.y,d:v.d>=0&&v.d<=3?v.d|0:0,c:v.c>=0&&v.c<5?v.c|0:0,by:Number.isInteger(v.by)&&v.by>=0&&v.by<4?v.by:-1}));
const vehTile=v=>at(Math.floor(v.x/T),Math.floor((v.y-3)/T));
// Tiles with a parked vehicle on them: nobody walks or drives through those. Worked out each frame (there are at most 8).
function parkedNow(){parked.clear();for(const v of G.veh||[])if(v.by<0)parked.add(vehTile(v));for(const c of lotCars)parked.add(c.tile)}
const vehAt=i=>(G.veh||[]).findIndex(v=>v.by<0&&vehTile(v)==i);
// Every corner of someone's footprint on the right kind of path, with nothing parked there.
function lane(x,y,k){for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1]){const tx=Math.floor(X/T),ty=Math.floor(Y/T);if(!inside(tx,ty))return false;const i=at(tx,ty);if(laneOf(G.fl[i])!=k||parked.has(i))return false}return true}
function getIn(p,w,vi){const v=G.veh[vi];if(!v||v.by>=0)return;
 v.by=w;p.veh=vi;p.pose=6+v.k;p.x=p.tx=v.x;p.y=p.ty=v.y;p.dir=v.d;p.walk=false;p.kite=false;
 doCozy(p,w,13,vi);
 vroom(v.k);
 hint(['You get in the car. Drive','You get on the bicycle. Ride along cycle tracks','You get on the motorbike. Ride','You get on the scooter. Ride'][v.k]+(v.k==1?'':' along roads')+' with the direction keys. Press '+loveKeyFor(w)+(v.k?' to get off.':' to park and get out.')+' Someone can ride with you: they stand next to you and press their love key.')}
const vroom=k=>k==0?(beep(98,.25,0,.05,'sawtooth'),beep(131,.2,.2,.04,'sawtooth')):k==1?(beep(1568,.05,0,.03,'sine'),beep(1976,.08,.07,.03,'sine')):
 k==2?(beep(110,.15,0,.05,'sawtooth'),beep(147,.15,.12,.05,'sawtooth'),beep(196,.18,.26,.04,'sawtooth')):(beep(220,.1,0,.04,'square'),beep(262,.12,.1,.04,'square'));
function getOut(p,w){const t=tileOf(p);if(G.p.some((q,o)=>o!=w&&q.on&&q.pose!=10+w&&covers(q,t))){beep(90,.1);hint('Someone is in the way. Move along a little to park.');return}
 if(G.fl[t]==6){beep(90,.1);hint('No parking on a zebra crossing. Move along a little.');return}const vi=G.veh.findIndex(v=>v.by==w),j=vi>=0?vi:p.veh??-1,v=G.veh[j];
 const lot=v&&v.k!=1?lotHere(t):null;if(lot&&freeBay(lot,p,v)<0){beep(90,.1);const n=lotName(lot);hint(n[0].toUpperCase()+n.slice(1)+' is full. Park on a road nearby.');return}
 doCozy(p,w,14,j>=0?j:0);
 if(v){parkAt(v,p);v.by=-1}p.pose=0;p.walk=false;p.veh=null;parkedNow();
 stepAside(p,false);beep(330,.05);hint(lot?(v.k?'You park the '+VEH_KIND[v.k].name:'You park')+' in '+lotName(lot)+'. '+bayFree(lot)+' of 6 spaces free.':v?.k?'You get off the '+VEH_KIND[v.k].name+'.':'You park the car and get out.')}
// Out to the side (left or right of the way it faces), off the road if there is room; failing that, anywhere close.
// The one driving tries one side first, and whoever rode with them the other.
function stepAside(p,other){const X=Math.floor(p.x/T),Y=Math.floor((p.y-3)/T),sides=p.dir<2?[[1,0],[-1,0]]:[[0,1],[0,-1]];if(other)sides.reverse();let s=null;
 for(const any of[false,true])for(const[dx,dy]of sides){const x=X+dx,y=Y+dy;if(s||!inside(x,y)||blocked(x,y))continue;const j=at(x,y);if(!any&&wheels(j))continue;if(free(cx8(j),cy8(j)))s=[cx8(j),cy8(j)]}
 s??=freeNear(p.x,p.y);if(s){p.x=p.tx=s[0];p.y=p.ty=s[1]}}
// Riding along: stand next to someone driving and press the love key. One passenger a vehicle; the driver steers.
// The passenger's own device keeps them with the driver, and gets them off once the driver stops.
function rideWith(w){let best=-1,full=-1;for(let o=0;o<4;o++){const d=G.p[o];if(o==w||!d?.on||!driving(d)||gap(w,o)>LOVE_NEAR)continue;
  if(G.p.some((q,j)=>j!=w&&q.on&&q.pose==10+o))full=o;else best=o}return best>=0?best:full>=0?-2-full:-1}
function hopOn(p,w,o){const d=G.p[o],k=d.pose-6;p.pose=10+o;p.walk=false;p.kite=false;p.x=p.tx=d.x;p.y=p.ty=d.y;p.dir=d.dir;
 if(k==0){beep(196,.06);beep(262,.06,.08)}else{beep(988,.05);beep(1319,.06,.07)}
 hint((k==0?'You get in beside player '+(o+1)+'.':'You hop on the back of player '+(o+1)+'\'s '+VEH_KIND[k].name+'.')+' They steer. Press '+loveKeyFor(w)+' to get '+(k?'off.':'out.'))}
function ride(p,w){if(p.pose==14){busRide(p,w);return}const o=p.pose-10,d=G.p[o];
 if(!d?.on||!driving(d)){hopOff(p,w,'Player '+(o+1)+' has stopped, so you get '+(d?.on&&d.pose==6?'out':'off')+'.');return}
 if(p.inB||p.zz||G.p.some((q,j)=>j<w&&q.on&&q.pose==p.pose)){hopOff(p,w);return}
 p.x=p.tx=d.x;p.y=p.ty=d.y;p.dir=d.dir;p.walk=false}
function hopOff(p,w,why){p.pose=0;p.walk=false;stepAside(p,true);beep(330,.05);hint(why||'You get off.')}
// Driving: like walking, quicker, and only along the vehicle's own kind of path. At a turning it lines itself up.
function drive(p,w,d,dt){
 if(p.zz||p.inB||!p.on){p.pose=0;return}
 const K=VEH_KIND[p.pose-6];let vx=0,vy=0;for(const k of d){vx+=DIR[k][0];vy+=DIR[k][1]}
 if(!vx&&!vy){p.walk=false;return}
 p.walk=true;p.dir=d[0];const s=K.speed*dt*(slowFloor(G.fl[tileOf(p)])?.5:1)/(vx&&vy?1.414:1);let why=null;const ok=(x,y,h)=>{if(!lane(x,y,K.lane))return false;const r=heldUp(p,x,y,h)||(bump(p,w,x,y)?'car':null);if(r)why=r;return !r};
 const line=(a,v)=>{const c=Math.floor((a=='x'?p.x:p.y-3)/T)*T+(a=='x'?8:11),dd=c-p[a];if(Math.abs(dd)<.5)return false;const n=p[a]+Math.sign(dd)*Math.min(s,Math.abs(dd));
  if(a=='x'?ok(n,p.y,1):ok(p.x,n,0)){p[a]=n;return true}return false};
 if(vx){if(leash(w,p.x+vx*s)&&ok(p.x+vx*s,p.y,1))p.x+=vx*s;else if(!vy&&!why)line('y')}
 if(vy){if(leash(w,p.x,p.y+vy*s)&&ok(p.x,p.y+vy*s,0))p.y+=vy*s;else if(!vx&&!why)line('x')}
 // On a two-lane road, going straight, it eases over to the left lane, unless something is in the way there.
 if(K.lane==3&&!vx!=!vy&&!why){const md=vx?(vx>0?3:2):(vy>0?0:1),ln=lanesAt(p.x,p.y,md);
  if(ln){const a=vx?'y':'x',c=vx?(ln[0]/W|0)*T+11:ln[0]%W*T+8,dd=c-p[a];
   if(Math.abs(dd)>.5){const n=p[a]+Math.sign(dd)*Math.min(Math.abs(dd),s*.5),nx=a=='x'?n:p.x,ny=a=='y'?n:p.y;
    if(lane(nx,ny,3)&&!heldUp(p,nx,ny,vx?0:1)&&!bump(p,w,nx,ny))p[a]=n}}}
 if(why&&!(sigHint[w+why]>now)){sigHint[w+why]=now+4;hint(why=='red'?'Red light. Wait for green.':why=='car'?'Something is in the way. On a two-lane road, steer into the other lane to pass.':'Someone is on the crossing. Let them cross.')}}
// On the island's own device: the vehicle stays with whoever drives it, and is parked where they were if they stop.
function vehTick(){lotTick();parkedNow();if(guest())return;let moved=false;
 for(const v of G.veh){if(v.by<0)continue;const p=G.p[v.by];
  if(p?.on&&!p.zz&&p.pose==6+v.k){if(lane(p.x,p.y,VEH_KIND[v.k].lane)){v.lx=p.x;v.ly=p.y;v.ld=p.dir}continue}
  if(v.lx!=null){v.x=v.lx;v.y=v.ly;v.d=v.ld}v.by=-1;moved=true}
 if(moved){parkedNow();save()}}
// A toot of the car horn, the bicycle bell, the motorbike's beep-beep, or the scooter's meep.
const honk=p=>{const k=p.pose-6;if(k==0){beep(392,.12,0,.05,'square');beep(330,.14,.14,.05,'square')}else if(k==1){beep(1568,.05,0,.03,'sine');beep(1976,.08,.07,.03,'sine')}
 else if(k==2){beep(523,.09,0,.05,'square');beep(523,.09,.13,.05,'square')}else{beep(784,.07,0,.04,'square');beep(659,.08,.09,.04,'square')}};
// Builder's side: a vehicle placed on its path.
function buildVeh(p,it,i){const k=VEH[it.id];G.veh.push({k,x:cx8(i),y:cy8(i),d:p.dir,c:rnd(5),by:-1});parkedNow();
 moment(['car','bike','motorbike','scooter'][k],'The first '+VEH_KIND[k].name+' was built.');tune([[262,330,392],[1568,1976],[196,262,392],[392,523,659]][k])}
// Hit a parked vehicle: it is taken apart, and what it cost comes back.
function unbuildVeh(i,who){const vi=vehAt(i);if(vi<0)return false;const v=G.veh[vi],it=ITEMS.find(t=>VEH[t.id]===v.k);
 G.veh.splice(vi,1);for(const[k,n]of Object.entries(it.cost))pop(i,k,n);beep(180,.08);parkedNow();changed();return true}

// The look, drawn with rectangles: an open-top car with the driver's head showing, and two-wheelers (a bicycle, a motorbike,
// a scooter) with the rider on top. w is the one driving and pw whoever rides along (-1 for nobody): in the car beside
// the driver (behind them, seen from the side), on two wheels behind the rider.
function drawVeh(c,v,w,pw=-1){const x=Math.round(v.x),y=Math.round(v.y),col=v.col||VEH_COL[v.c||0],side=v.d>=2,r=v.d==3?1:-1,R=(a,b,wd,h,f)=>{c.fillStyle=f;c.fillRect(side&&r<0?2*x-a-wd:a,b,wd,h)};
 const K='#1a1628',M='#8d8a96',shine='rgba(255,255,255,.4)',lamp=v.d==0?'#f7c948':'#ef5d78';
 c.fillStyle='rgba(26,22,40,.3)';c.fillRect(x-(v.k?7:11),y-1,v.k?14:22,2);
 if(v.k==0){
  const head=(who,dx)=>{if(who==null||who<0)return;const h=HERO[who][v.d][0];c.drawImage(sheet,h.x,h.y,16,12,x-8+dx,y-20,16,12)};
  if(pw<0)head(w,0);else if(side){head(pw,-7*r);head(w,2*r)}else{head(w,-4);head(pw,4)}
  if(side){R(x-12,y-11,24,8,'#1a1628');R(x-11,y-10,22,6,col);R(x-11,y-10,22,1,'rgba(255,255,255,.4)');R(x+3,y-15,2,5,'#1a1628');R(x+4,y-14,1,4,'#bfe3ff');
   R(x-9,y-5,6,5,'#1a1628');R(x+3,y-5,6,5,'#1a1628');R(x-7,y-3,2,1,'#8d8a96');R(x+5,y-3,2,1,'#8d8a96');R(x+11,y-9,1,2,'#f7c948');R(x-12,y-9,1,2,'#ef5d78')}
  else{R(x-9,y-11,18,8,'#1a1628');R(x-8,y-10,16,6,col);R(x-8,y-10,16,1,'rgba(255,255,255,.4)');
   if(v.d==0){c.globalAlpha=.55;R(x-7,y-14,14,3,'#bfe3ff');c.globalAlpha=1;R(x-7,y-15,14,1,'#1a1628')}
   R(x-9,y-4,3,4,'#1a1628');R(x+6,y-4,3,4,'#1a1628');const L=v.d==0?'#f7c948':'#ef5d78';R(x-7,y-8,2,2,L);R(x+5,y-8,2,2,L)}}
 else{
  const rider=(who,dx,dy)=>{if(who==null||who<0)return;blit(c,HERO[who][v.d][who===w?p_step(who):0],x-8+dx,y+dy)};
  if(v.k==1){
   if(side){const ring=cx0=>{R(cx0-2,y-5,5,1,K);R(cx0-2,y-1,5,1,K);R(cx0-3,y-4,1,3,K);R(cx0+3,y-4,1,3,K)};ring(x-5);ring(x+6);
    R(x-5,y-4,11,1,col);R(x-1,y-8,1,5,col);R(x+5,y-8,1,5,col);R(x-3,y-9,4,1,K);R(x+4,y-9,3,1,K);if(pw>=0)R(x-9,y-8,5,1,K)}
   else{R(x-1,y-6,2,6,K);R(x-5,y-9,10,1,K);R(x-1,y-9,2,4,col)}}
  else if(v.k==2){
   if(side){const wheel=cx0=>{R(cx0-2,y-6,5,1,K);R(cx0-2,y-1,5,1,K);R(cx0-3,y-5,1,4,K);R(cx0+3,y-5,1,4,K);R(cx0-2,y-5,5,4,'#3a3450');R(cx0,y-4,1,2,M)};
    R(x-10,y-6,7,1,M);wheel(x-6);wheel(x+7);R(x-3,y-8,6,3,'#5a5468');R(x-1,y-11,6,3,col);R(x-1,y-11,6,1,shine);R(x-8,y-10,7,2,K);R(x-9,y-8,4,1,col);
    R(x+5,y-11,1,6,M);R(x+4,y-13,3,1,K);R(x+7,y-11,1,2,'#f7c948');R(x-10,y-9,1,1,'#ef5d78')}
   else{R(x-1,y-6,3,6,K);R(x-3,y-10,7,4,col);R(x-3,y-10,7,1,shine);R(x-6,y-12,13,1,K);R(x-6,y-14,1,2,M);R(x+6,y-14,1,2,M);R(x-1,y-9,3,2,lamp)}}
  else{
   if(side){const wheel=cx0=>{R(cx0-1,y-4,3,1,K);R(cx0-1,y-1,3,1,K);R(cx0-2,y-3,1,2,K);R(cx0+2,y-3,1,2,K);R(cx0-1,y-3,3,2,'#3a3450')};wheel(x-5);wheel(x+6);
    R(x-9,y-9,8,4,col);R(x-8,y-10,6,1,col);R(x-8,y-10,6,1,shine);R(x-2,y-5,7,1,K);R(x+4,y-11,2,6,col);R(x+4,y-11,1,6,'rgba(255,255,255,.3)');R(x+4,y-5,4,1,col);
    R(x+5,y-14,1,3,M);R(x+3,y-14,4,1,K);R(x+6,y-13,1,1,'#f7c948');R(x-9,y-8,1,1,'#ef5d78');R(x-8,y-11,6,1,K)}
   else{R(x-1,y-4,2,4,K);R(x-3,y-11,6,7,col);R(x-3,y-11,6,1,shine);R(x-5,y-13,10,1,K);R(x-1,y-12,2,1,M);R(x-1,y-10,2,2,lamp)}}
  // Where they sit. Seen from the side the passenger is behind the rider; head on, a little above when coming
  // this way (so drawn first, behind), and a little below going away (drawn after, nearer us).
  const sy=v.k==1?-23:-24,dx=v.k==1?0:-2*r,back=side?[(v.k==1?-5:-7)*r,sy]:[0,v.d==1?sy+3:sy-3];
  if(pw>=0&&v.d!=1)rider(pw,...back);rider(w,side?dx:0,sy);if(pw>=0&&v.d==1)rider(pw,...back)}}
const p_step=w=>{const p=G.p[w];return p.walk?((p.step||0)*7&1):0};

// ---------- town buildings ----------
// Big buildings for a town: a hospital, museum, cinema, party club, restaurant, library, gym, shop and café, one of each
// per island. Each is built whole from the Town building item (a menu picks which), and drawn in code like the furniture,
// so they take no room on the sprite sheet. Face the front door and press the love key to go in. Inside is a room you
// walk round, Undertale style, with people to talk to and things to do. A room's floor is the building's own size, so the
// hospital is far roomier than the café. Walk out through the door at the bottom to leave.
// G.bld: [{k,x,y,d}]: which building, its top-left tile, and the last day its daily treat was handed out.
// A player inside has p.bi (which building) and p.rx, p.ry (where they stand in the room, feet, in pixels). Their x and y
// stay where they went in, just outside the door, so nothing outside mistakes them for being somewhere else.
// Online, a y of ROOM_Y or more is a room position: the position itself says whether someone is in a room.
const ROOM_Y=1200,BLD_HITS=10;
// Each room: its wall pictures (y below 0 is the back wall), its things [type,x,y,w,h,{seat: the way a sitter faces,
// use: what the love key does, t: words}], all in tiles, and its people. A person with sit sits on the seat nearest them.
const BLD=[
 {name:'Hospital',w:15,d:8,fh:72,cost:{wood:80,stone:60},floor:'tile',inWall:'#dbe8ee',
  look:{wall:'#eef1f4',trim:'#7fa6c4',roof:'#c3ccd4',edge:'#8f9cab',win:'#8fd0f0',door:'#bfe6f7',sign:'#ef4d5e'},
  wall:[['win',.6,-1.7,2,1.2],['win',3.2,-1.7,2,1.2],['cross',6.8,-1.9,1.4,1.4],['win',9.4,-1.7,2,1.2],['xray',12.2,-1.6,2.2,1.1,{use:'ex',t:'An X-ray of a hand holding a fish. Someone here has a sense of humour.'}]],
  props:[['cabinet',.2,0,1.8,.9],['cabinet',2.2,0,1.8,.9],['desk',5,2.4,5,1],
   ['bed',10.6,.1,1.25,2.2,{use:'rest'}],['curtain',11.9,.1,.15,2.2],['bed',12.1,.1,1.25,2.2,{use:'rest'}],['curtain',13.4,.1,.15,2.2],['bed',13.6,.1,1.25,2.2,{use:'rest'}],
   ['chair',.5,4.4,.8,.8,{seat:0}],['chair',1.4,4.4,.8,.8,{seat:0}],['chair',2.3,4.4,.8,.8,{seat:0}],['chair',3.2,4.4,.8,.8,{seat:0}],
   ['rug',5.5,5.3,4,1.4],['plant',.1,7.1,.8,.8],['plant',14.1,7.1,.8,.8],['vend',13.8,4.2,1,1.2,{use:'snack'}]],
  npcs:[{n:'Nurse Ada',x:7.5,y:2.3,hair:'#3b3456',shirt:'#7fd1c7',hat:'#fbf6ea',acts:[['Get a check-up','checkup']],
    say:['Welcome! Take a seat, the doctor will not be long.','Wash your hands after the night creatures. Trust me.','We keep three beds made up. A lie-down does wonders.']},
   {n:'Dr. Lin',x:11.2,y:3.4,dir:2,hair:'#1a1628',shirt:'#fbf6ea',say:['Cold through? A check-up at the desk sorts that out.','Worn out from facing the guardian? Rest in one of the beds.','I trained for nine years. Mostly on this island.']},
   {n:'Gus',x:12.7,y:1,lie:1,hair:'#c9c6cf',shirt:'#6db1f5',say:['I fell off a roof. Only a small one.','The pudding here is grey. Bring the colour back, please.']},
   {n:'Tilly',x:1.8,y:5,sit:1,hair:'#e07a30',shirt:'#f7c948',say:['I swallowed a seed. Will a tree grow in me?','The nurse gave me a sticker!']}]},
 {name:'Museum',w:13,d:7,fh:60,cost:{wood:70,stone:55},floor:'marble',inWall:'#efe6d2',tourists:2,
  look:{wall:'#e8d9b0',trim:'#fbf6ea',roof:'#b8a272',edge:'#8f7b4f',win:'#6e8fb3',door:'#74402f',sign:'#3b3456'},
  wall:[['paint',.6,-1.75,1.5,1.2,{c:'#3f8fe0',use:'ex',t:'"Blue Morning", by an islander nobody remembers. The sea was this blue once.'}],['paint',2.7,-1.75,1.5,1.2,{c:'#ef5d78',use:'ex',t:'"Lantern Night". Painted at the very first festival.'}],
   ['sign',4.8,-1.9,3.4,.9,{t:'MUSEUM'}],['paint',8.8,-1.75,1.5,1.2,{c:'#62c462',use:'ex',t:'"The Meadow, Before". Every blade of grass is painted by hand.'}],['paint',10.9,-1.75,1.5,1.2,{c:'#f7c948',use:'ex',t:'"Sunrise over the Pier". The frame is older than the pier.'}]],
  props:[['dino',4,.6,5,2.2,{use:'ex',t:'A sky-lizard, dug up under the pier. It had feathers once, and no manners.'}],['rope',3.6,3.25,5.8,.2],
   ['plinth',.8,3.6,.8,.8,{c:'#6db1f5',use:'ex',t:'A blue vase from the first island. Nobody knows who painted it.'}],['plinth',2.4,3.6,.8,.8,{c:'#f7c948',use:'ex',t:'A golden shell. The tide brought it in on the longest day.'}],
   ['plinth',9.8,3.6,.8,.8,{c:'#ef5d78',use:'ex',t:'A red lantern from the first festival. It still smells of candle.'}],['plinth',11.4,3.6,.8,.8,{c:'#62c462',use:'ex',t:'A green glass float, from the fishing nets of long ago.'}],
   ['globe',.2,.2,1,1,{use:'ex',t:'A globe of the islands. There are more out there than you have been to.'}],['bench',4.2,5.3,1.6,.6,{seat:0}],['bench',7.2,5.3,1.6,.6,{seat:0}],['plant',12.1,.1,.8,.8]],
  npcs:[{n:'Mira the guide',x:6.5,y:4.4,hair:'#8a63d2',shirt:'#3b5ba5',acts:[['Tell me about this island','memory'],['How full is the hall?','hall']],say:['Welcome to the museum! Do not touch the lizard.','Every island has a story. Ask me for yours.','Tourists come from all over now. The town is on the map!']},
   {n:'Ben',x:3.4,y:1,dir:1,hair:'#f2b84b',shirt:'#62c462',say:['I came all this way for the sky-lizard. Worth it.','Is this painting upside down? It looks better upside down.']},
   {n:'Ola',x:10.2,y:2.6,dir:1,hair:'#3b3456',shirt:'#f6a5c0',say:['That red lantern makes me want to dance. Is that strange?','I am taking a picture with my eyes.']},
   {n:'Remy',x:8,y:3.9,dir:1,hair:'#e07a30',shirt:'#6db1f5',say:['When I grow up I want to be a sky-lizard.','Did it eat people? I hope it ate people.']}]},
 {name:'Cinema',w:13,d:7,fh:56,cost:{wood:60,stone:45},floor:'carpet',inWall:'#2a1b2e',dim:1,
  look:{wall:'#8a2b3b',trim:'#f7c948',roof:'#5a3a44',edge:'#3e2730',win:'#f7c948',door:'#1a1628',sign:'#1a1628'},
  wall:[['screen',1,-1.95,11,1.85]],
  props:[['popcorn',10.4,5.8,2.4,.8]],seats:{x:2,n:9,rows:[1.4,2.8,4.2]},
  npcs:[{n:'Rex the usher',x:1,y:5.9,hair:'#1a1628',shirt:'#ef4d5e',hat:'#ef4d5e',acts:[['Watch a film','film'],['Play the couple\'s quiz','quiz']],say:['Phones off, please. Not that you have phones.','The film is about a boat. It is always about a boat.']},
   {n:'Dot',x:11.6,y:5.75,hair:'#f7c948',shirt:'#fbf6ea',acts:[['Popcorn, please','popcorn']],say:['Salted or sweet? Both? Both.','I have seen this film forty times. The boat makes it.']},
   {n:'Ivo',x:4.45,y:2.2,sit:1,hair:'#7a4a2a',shirt:'#3b5ba5',say:['Shh! This is the good part.']},
   {n:'Pia',x:8.45,y:3.6,sit:1,hair:'#ef5d78',shirt:'#fbf6ea',say:['I always cry at the boat.']},
   {n:'Sam',x:5.45,y:5,sit:1,hair:'#1a1628',shirt:'#62c462',say:['Can you see over my hair? Sorry.']}]},
 {name:'Party club',w:11,d:7,fh:52,cost:{wood:55,stone:40},floor:'dark',inWall:'#1d1530',night:1,dim:1,
  look:{wall:'#3a2a5a',trim:'#ff5fd2',roof:'#2a2040',edge:'#171126',win:'#5fe4ff',door:'#1a1628',sign:'#ff5fd2'},
  wall:[['spk',.2,-1.9,1.3,1.8],['spk',9.5,-1.9,1.3,1.8],['neon',3.5,-1.75,4,1.1,{t:'CLUB'}]],
  props:[['dj',3.8,.5,3.4,1.1,{use:'dj'}],['dance',2.4,2.2,6.2,3,{use:'dance'}],['bar',.2,2.2,1.6,.8],['stool',.3,3.3,.6,.5,{seat:1}],['stool',1.1,3.3,.6,.5,{seat:1}],['sofa',9,5.6,1.8,.8,{seat:0}],['band',7.7,.3,3,1.3,{use:'band',kit:'club'}]],
  npcs:[{n:'DJ Vee',x:5.5,y:.45,groove:1,hair:'#62c462',shirt:'#1a1628',acts:[['Start a dance-off','danceoff'],['Play another song','dj'],['Let me dance','dance']],say:['This next one is for the two of you.','Louder? LOUDER.']},
   {n:'Kit',x:1,y:2.15,hair:'#fbf6ea',shirt:'#8a63d2',acts:[['A fizzy drink','fizz']],say:['Fizzy pop only. House rules.','Dance with someone you like. It counts for a lot.']},
   {n:'Zed',x:3.5,y:3.1,groove:1,hair:'#f7c948',shirt:'#ef5d78',say:['Best night of my life! Again!']},
   {n:'Lu',x:7.4,y:2.8,groove:1,hair:'#3b3456',shirt:'#5fe4ff',say:['Dance with me! ...Not like that.']},
   {n:'Ana',x:5,y:4.6,groove:1,hair:'#c9562b',shirt:'#f7c948',say:['I came for one song. That was hours ago.']},
   {n:'Moe',x:3.9,y:6.4,hair:'#1a1628',shirt:'#1a1628',say:['Looking sharp. In you go.','Open from dusk till the sun comes up.']}]},
 {name:'Restaurant',tiles:1,w:11,d:6,fh:48,cost:{wood:50,stone:30},floor:'check',inWall:'#f3e3c3',
  look:{wall:'#b5563b',trim:'#f3dc9c',roof:'#7a4a3a',edge:'#55332a',win:'#f7c948',door:'#74402f',sign:'#ef4d5e'},
  wall:[['win',.4,-1.7,1.8,1.2],['win',2.6,-1.7,1.8,1.2],['menu',4.9,-1.75,1.4,1.3],['hood',7.2,-1.3,3.4,.8]],
  props:[['kitchen',7,.5,3.8,1],['band',.3,.4,3.6,1.1,{use:'band',kit:'rest'}],['table',4.6,1.8,1.5,.9],['chair',3.8,1.9,.7,.7,{seat:3}],['chair',6.2,1.9,.7,.7,{seat:2}],
   ['table',1.1,3.9,1.5,.9],['chair',.3,4,.7,.7,{seat:3}],['chair',2.7,4,.7,.7,{seat:2}],['table',7.6,3.6,1.5,.9],['chair',6.8,3.7,.7,.7,{seat:3}],['chair',9.2,3.7,.7,.7,{seat:2}],['plant',10.1,5.1,.8,.8]],
  npcs:[{n:'Leo the waiter',x:8.3,y:2.7,dir:2,hair:'#3b3456',shirt:'#fbf6ea',acts:[['Order dinner','meal']],say:['A table for two? Right this way.','The special today is fish. The special every day is fish.']},
   {n:'Chef Rosa',x:8.9,y:.45,hair:'#7a4a2a',shirt:'#fbf6ea',hat:'#fbf6ea',say:['Out of my kitchen! ...Unless you are hungry.','Crops from your fields, cooked my way.']},
   {n:'Bea',x:.65,y:4.6,sit:1,hair:'#c9c6cf',shirt:'#ef5d78',say:['The soup is grey, but the taste is all there.']},
   {n:'Tom',x:3.05,y:4.7,sit:1,hair:'#f2b84b',shirt:'#3b5ba5',say:['We come every week. It is our place.']}]},
 {name:'Library',tiles:1,w:11,d:6,fh:52,cost:{wood:45,stone:35},floor:'wood',inWall:'#d8c8a8',
  look:{wall:'#9aa7c0',trim:'#e8e2d0',roof:'#5c6a86',edge:'#3e4860',win:'#f3dc9c',door:'#74402f',sign:'#3b5ba5'},
  wall:[['clock',5.25,-1.5,.5,.5]],
  props:[['books',.2,0,2.4,.9,{use:'book'}],['books',2.8,0,2.4,.9,{use:'book'}],['books',5.8,0,2.4,.9,{use:'book'}],['books',8.4,0,2.4,.9,{use:'book'}],
   ['table',.9,2.5,2.8,.9],['chair',1.2,1.65,.7,.7,{seat:0}],['chair',2.6,1.65,.7,.7,{seat:0}],['chair',1.2,3.5,.7,.7,{seat:1}],['chair',2.6,3.5,.7,.7,{seat:1}],
   ['desk',7.4,3.4,2.6,.8],['globe',10,1.3,.7,.9,{use:'ex',t:'The islands, all of them. Some are still grey on the globe too.'}],['rug',4.3,1.6,2.4,3.4],['plant',.1,5.1,.8,.8]],
  npcs:[{n:'Pell the librarian',x:8.7,y:3.35,hair:'#c9c6cf',shirt:'#8a63d2',acts:[['Recommend a book','tip']],say:['Shh. Welcome. Shh.','Every book here was grey once. Reading brings them back.']},
   {n:'Nim',x:2.95,y:2.3,sit:1,hair:'#3b3456',shirt:'#f6a5c0',say:['Shh. ...Sorry. Hello. Shh.']},
   {n:'Kip',x:6.9,y:1.2,dir:1,hair:'#e07a30',shirt:'#62c462',say:['I am looking for a book about boats. A big book.']}]},
 {name:'Gym',w:9,d:6,fh:48,cost:{wood:45,stone:30},floor:'rubber',inWall:'#cfd5dc',
  look:{wall:'#b9bec7',trim:'#f2b84b',roof:'#8a909a',edge:'#5f646d',win:'#8fd0f0',door:'#5f646d',sign:'#f2b84b'},
  wall:[['banner',.3,-1.8,2,.8,{t:'GYM'}],['mirror',2.6,-1.8,4,1.5],['clock',7.6,-1.5,.5,.5]],
  props:[['tread',.3,.3,1.2,1.7,{use:'tread'}],['tread',1.7,.3,1.2,1.7,{use:'tread'}],['bench',3.6,1.3,2.2,.6],['rack',6.3,.1,2.5,.7],['bag',7.9,2.5,.8,.9,{use:'bag'}],['mat',3.2,3.4,2.8,1.5],['water',.2,4.8,.7,1,{use:'water'}]],
  npcs:[{n:'Coach Max',x:1.9,y:3.6,hair:'#f7c948',shirt:'#ef4d5e',acts:[['Work out','workout'],['Arm wrestle','arm']],say:['Feel the burn! Or the warmth. Warmth is fine.','A good workout, and you walk quicker all day.']},
   {n:'Bo',x:4.7,y:1.25,groove:1,hair:'#7a4a2a',shirt:'#6db1f5',say:['Ninety-eight... ninety-nine... I lost count.']},
   {n:'Kai',x:4.2,y:4.4,groove:1,hair:'#1a1628',shirt:'#62c462',say:['Stretch first. Always stretch first.']}]},
 {name:'Shop',tiles:1,w:9,d:5,fh:44,cost:{wood:35,stone:25},floor:'shop',inWall:'#e4efe9',
  look:{wall:'#5fb3a8',trim:'#fbf6ea',roof:'#4a7a74',edge:'#2f5450',win:'#e8f7f4',door:'#2f5450',sign:'#62c462'},
  wall:[['sign',3,-1.85,3,.8,{t:'SHOP'}]],
  props:[['shelf',.2,0,2.6,.8],['shelf',3.2,0,2.4,.8],['fridge',7.5,0,1.3,1.1],['shelf',.4,2.1,2.6,.7],['till',5.2,2.3,2.4,.8],['basket',.2,3.9,.7,.6]],
  npcs:[{n:'Hal the shopkeeper',x:6.4,y:2.25,hair:'#7a4a2a',shirt:'#62c462',acts:'trade',say:['Fair swaps, every day.','Wood for stone, stone for wood. Seeds for the gardeners.']},
   {n:'Meg',x:1.8,y:3.5,dir:1,hair:'#c9562b',shirt:'#f7c948',say:['They never have the thing I want. I come anyway.']}]},
 {name:'Café',tiles:1,w:7,d:5,fh:44,cost:{wood:30,stone:20},floor:'cafe',inWall:'#f0e0c8',
  look:{wall:'#f1e2c4',trim:'#a0735a',roof:'#a0735a',edge:'#6b4a38',win:'#f7c948',door:'#74402f',sign:'#74402f'},
  wall:[['win',.3,-1.7,1.6,1.2],['menu',2.8,-1.75,1.4,1.3],['win',5.1,-1.7,1.6,1.2]],
  props:[['counter',.2,.9,3.4,.8],['band',4,.2,2.2,1.1,{use:'band',kit:'cafe'}],
   ['tablet',1.1,3,.9,.8],['chair',.35,3.05,.65,.65,{seat:3}],['chair',2.05,3.05,.65,.65,{seat:2}],['tablet',5,3.2,.9,.8],['chair',4.25,3.25,.65,.65,{seat:3}],['chair',5.95,3.25,.65,.65,{seat:2}],['plant',6.3,.1,.6,.6]],
  npcs:[{n:'Fern the barista',x:1.9,y:.85,hair:'#e07a30',shirt:'#a0735a',acts:[['A hot cocoa','cocoa'],['A coffee','coffee']],say:['Cocoa warms you right through. Coffee gets you going.','Sit with someone. Coffee tastes better shared.']},
   {n:'Ray',x:6.3,y:3.9,sit:1,hair:'#3b3456',shirt:'#f2b84b',say:['This is my third coffee. I can hear colours.']}]},
 {name:'School',tiles:1,w:11,d:6,fh:52,cost:{wood:45,stone:35},floor:'wood',inWall:'#e6eed8',
  look:{wall:'#e9c46a',trim:'#fbf6ea',roof:'#b5563b',edge:'#7a3a2a',win:'#8fd0f0',door:'#74402f',sign:'#3b5ba5'},
  wall:[['win',.4,-1.7,1.8,1.2],['chalk',2.8,-1.85,5.4,1.5],['clock',8.5,-1.5,.5,.5],['win',9.2,-1.7,1.6,1.2]],
  props:[['books',.2,0,2.2,.9,{use:'book'}],['desk',4.2,1.1,2.6,.8],['globe',9.9,.1,.8,.9,{use:'ex',t:'The islands on a globe, with the six of yours marked in pencil.'}],
   ['tablet',1,2.2,.9,.7],['chair',1.1,3,.7,.7,{seat:1}],['tablet',2.8,2.2,.9,.7],['chair',2.9,3,.7,.7,{seat:1}],['tablet',7.3,2.2,.9,.7],['chair',7.4,3,.7,.7,{seat:1}],['tablet',9.1,2.2,.9,.7],['chair',9.2,3,.7,.7,{seat:1}],
   ['tablet',1,3.9,.9,.7],['chair',1.1,4.7,.7,.7,{seat:1}],['tablet',2.8,3.9,.9,.7],['chair',2.9,4.7,.7,.7,{seat:1}],['tablet',7.3,3.9,.9,.7],['chair',7.4,4.7,.7,.7,{seat:1}],['tablet',9.1,3.9,.9,.7],['chair',9.2,4.7,.7,.7,{seat:1}],['plant',10.1,5.2,.7,.7]],
  npcs:[{n:'Miss Oak',x:5.5,y:.9,hair:'#7a4a2a',shirt:'#62c462',acts:[['Take a lesson','lesson']],say:['Good morning, class! Oh, you are not in my class. Good morning anyway.','Bring the children along to a lesson. They listen better than you would think.','A right answer a day keeps the grey away. That is not a real saying. Yet.']},
   {n:'Pip',x:1.45,y:3.35,sit:1,hair:'#f2b84b',shirt:'#6db1f5',say:['Is it break time yet?','I know the answer! I forgot it.']},
   {n:'Juno',x:7.75,y:5.05,sit:1,hair:'#3b3456',shirt:'#ef5d78',say:['I drew a cow. It looks like a boat.','Miss Oak says I am a natural. At what, she did not say.']}]}];
BLD.forEach((b,k)=>{b.id='W';b.bld=k;b.tip='One of each per island';
 // Cinema rows: a seat a tile wide, facing the screen.
 if(b.seats)for(const y of b.seats.rows)for(let j=0;j<b.seats.n;j++)b.props.push(['seat',b.seats.x+j,y,.9,.8,{seat:1}]);
 b.L=[b.look,Object.fromEntries(Object.entries(b.look).map(([n,c])=>[n,greyOf(c)]))];
 // Everything in pixels, once: [x,y,w,h] boxes, and seat spots where a sitter's feet go.
 for(const q of[...b.wall,...b.props]){q.X=q[1]*T;q.Y=q[2]*T;q.Wd=q[3]*T;q.Ht=q[4]*T;q.o=q[5]||{};
  if(q.o.seat!=null){q.sx=q.X+q.Wd/2;q.sy=q.Y+q.Ht-2}}
 for(const n of b.npcs){n.X=n.x*T;n.Y=n.y*T;if(n.sit){let best=null,d=1e9;for(const q of b.props)if(q.sx!=null&&Math.hypot(q.sx-n.X,q.sy-n.Y)<d){d=Math.hypot(q.sx-n.X,q.sy-n.Y);best=q}
  if(best){n.X=best.sx;n.Y=best.sy;n.seat=best;best.npc=n}}if(n.lie){const q=b.props.find(q=>q[0]=='bed'&&n.X>=q.X&&n.X<=q.X+q.Wd);if(q){q.npc=n;n.bed=q}}}});
// Things you can walk over; everything else is in the way.
const FLATP={rug:1,dance:1,mat:1};
// The shop's swaps: what you give, what you get.
const TRADES=[[{wood:3},{stone:2}],[{stone:3},{wood:2}],[{wood:2},{seed:2}],[{seed:3},{food:1}]];
const TIPS=['A wall four high can take a roof. Close the room with a door first.','Lamps keep the night creatures off your crops.','Holding hands and hugging build love. Kissing opens up at more.',
 'The tide comes in at midday on the beach island. Wade slowly, or wait.','Footpaths make you walk a little quicker. Townsfolk love a stroll along them.','A traffic light by a zebra crossing makes townsfolk wait for the red.',
 'Two of you sitting together, dancing, or flying kites: it all counts as love.','A cosy room has a lamp, a seat and something growing. Townsfolk notice.','Fish count as crops. Cook two into a meal at a kitchen counter.',
 'Face a guardian with words, not fists. Say something new each time.'];
const BLD_NAMES=BLD.map(b=>b.name);
const bldMap=new Uint8Array(N);let bldKey='',bldArr=null,bldLen=-1;
// Which tiles the buildings stand on, worked out again whenever the list changes (there are at most nine).
function bldNow(){if(G.bld===bldArr&&G.bld.length===bldLen)return;bldArr=G.bld;bldLen=G.bld?.length;const key=(G.bld||[]).map(b=>b.k+','+b.x+','+b.y).join(';');if(key==bldKey)return;bldKey=key;bldMap.fill(0);
 for(const b of G.bld||[]){const R=BLD[b.k];for(let y=b.y;y<b.y+R.d;y++)for(let x=b.x;x<b.x+R.w;x++)if(inside(x,y))bldMap[at(x,y)]=b.k+1}}
const okBld=v=>{const seen=new Set();return(Array.isArray(v)?v:[]).map(e=>Array.isArray(e)?{k:e[0],x:e[1],y:e[2],d:e[3]}:e).filter(b=>b&&Number.isInteger(b.k)&&BLD[b.k]&&!seen.has(b.k)&&seen.add(b.k)
 &&Number.isInteger(b.x)&&Number.isInteger(b.y)&&b.x>=0&&b.y>=0&&b.x+BLD[b.k].w<=W&&b.y+BLD[b.k].d<=H).map(b=>({k:b.k,x:b.x,y:b.y,d:Number.isInteger(b.d)?b.d:0}))};
const bldOf=k=>(G.bld||[]).find(b=>b.k==k);
const doorOf_=b=>at(b.x+(BLD[b.k].w>>1),b.y+BLD[b.k].d-1);
const bldDoor=i=>i>=0?(G.bld||[]).find(b=>doorOf_(b)==i)||null:null;
const inRoom=p=>p.bi>=0||!!p.rin;
const roomHere=()=>{for(const w of mine){const p=G.p[w];if(p?.on&&p.bi>=0)return p.bi}return -1};
const clubOpen=()=>G.t>=DUSK||isNight();
// Where a building would go: its door on the square you face, the rest of it beyond.
function bldSpot(p,k){const i=facing(p);if(i<0)return null;const R=BLD[k];return{x:i%W-(R.w>>1),y:(i/W|0)-R.d+1}}
function bldWhy(p,k){bldNow();const R=BLD[k];if(bldOf(k))return'built';if(p.dir!=1)return'face';const s=bldSpot(p,k);if(!s)return'room';
 if(s.x<1||s.y<1||s.x+R.w>SEA0-1||s.y+R.d>H-2)return'room';
 for(let y=s.y;y<s.y+R.d;y++)for(let x=s.x;x<s.x+R.w;x++){const i=at(x,y),o=G.o[i];
  if(!G.g[i]||G.fl[i]&&G.fl[i]!=2||o&&o!='S'&&o!='f'||G.rf[i]||bldMap[i]||parked.has(i)||docks.includes(i)||anyoneOn(i)||town.some(f=>covers(f,i)))return'room'}
 return null}
function buildBld(p,k){const s=bldSpot(p,k),R=BLD[k];
 for(let y=s.y;y<s.y+R.d;y++)for(let x=s.x;x<s.x+R.w;x++){const i=at(x,y);G.o[i]='';G.fl[i]=0}
 G.bld.push({k,x:s.x,y:s.y,d:0});bldNow();tune([392,523,659,784]);
 moment('bld'+k+LV,'The '+R.name.toLowerCase()+' opened, on the '+LEVELS[LV].name+'.');
 talk(R.name,'Open! Face the door and press the love key to go in.',G.p.indexOf(p))}
// Hit a building: it takes a good few hits to come down, and then everything it cost comes back.
function hitBld(i,who){bldNow();const k=bldMap[i]-1;if(k<0)return false;const b=bldOf(k);if(!b)return false;
 if(now-(b.hitT||0)>4)b.hits=0;b.hitT=now;b.hits=(b.hits||0)+1;beep(150,.06);
 if(b.hits==1){hint('Hit it '+BLD_HITS+' times in a row to take the '+BLD[k].name.toLowerCase()+' down. Everything it cost comes back.');if(who>=0&&!mine.includes(who))talk(BLD[k].name,'Hit it '+BLD_HITS+' times in a row to take it down. Everything it cost comes back.',who)}
 if(b.hits<BLD_HITS)return true;
 G.bld=G.bld.filter(q=>q!=b);bldNow();const d=doorOf_(b);for(const[r,n]of Object.entries(BLD[k].cost))pop(d+W,r,n);
 // Anyone inside comes out, all the way: out of the room too, not only out of the building.
 const inK=mine.find(w=>G.p[w]?.on&&G.p[w].bi==k);if(inK!=null)leaveBld(inK,true);for(const p of G.p)if(p.bi==k){p.bi=-1;p.rin=false}
 tune([523,392,262]);changed();return true}
// The Town building item: first, which one.
function openBld(k,w){const opts=BLD.map((b,st)=>({st,label:b.name+' ('+costText(b)+')'+(bldOf(st)?', built':''),locked:!!bldOf(st)}));opts.push({st:-1,label:'Cancel'});
 pick={k,w,roof:1,bldm:1,at:tileOf(G.p[w]),opts,sel:Math.max(0,BLD.findIndex((b,st)=>!bldOf(st))),title:'Which building?'};beep(560,.03);drawPick()}

// Going in and out. Players on one keyboard share one view, so they go in and come out together.
function enterBld(p,w,b){const R=BLD[b.k];if(b.k==2)quizLoad();
 if(!bldOpen(R)){beep(90,.1);hint('Closed. The '+R.name.toLowerCase()+' is open '+openText(R)+'.');return}
 const crew=mine.filter(m=>G.p[m]?.on);for(const m of crew){const q=G.p[m];if(q.pose>=6||q.inB||q.zz){beep(90,.1);hint('Player '+(m+1)+' needs to come along too. Everyone on this keyboard goes in together.');return}}
 crew.forEach((m,j)=>joinRoom(G.p[m],m,b.k,j));tune([523,659]);
 const sl=clockRate()<1;if(sl){slowWas=true;hud()}
 hint('The '+R.name.toLowerCase()+'. '+(sl?'Time runs slower in here: an hour takes a minute. ':'')+'Walk out through the door at the bottom to leave.')}
function joinRoom(q,m,k,j=0){const R=BLD[k];if(q.pose)standUp(q);q.kite=false;q.walk=false;hands=hands.filter(h=>h[0]!=m&&h[1]!=m);
 q.bi=k;q.rin=true;q.rx=R.w*T/2+(j?7:-7);q.ry=R.d*T-4;q.dir=1;q.pose=0;q.work=0;doCozy(q,m,15,k)}
function leaveBld(w,quiet){closing=null;const R=BLD[G.p[w].bi];for(const m of mine){const q=G.p[m];if(!q?.on||q.bi<0)continue;
 q.bi=-1;q.rin=false;q.pose=0;q.work=0;q.walk=false;q.dir=0;doCozy(q,m,16,0);if(!free(q.x,q.y)){const s=freeNear(q.x,q.y);if(s){q.x=q.tx=s[0];q.y=q.ty=s[1]}}}
 camSnap=true;if(!quiet&&R)beep(330,.05)}
// On the island's own device: who is in which building.
function bldCozy(w,a,b){const p=G.p[w];
 if(a==15){const bd=bldOf(b);if(!bd||!bldOpen(BLD[b]))return;const d=doorOf_(bd);if(Math.hypot(p.x-cx8(d),p.y-cy8(d))>48)return;p.bi=b;
  moment('in'+b+LV,'Someone went into the '+BLD[b].name.toLowerCase()+' for the first time.');return}
 if(a==16){p.bi=-1;return}
 if(a==17)bldServe(w,b)}
// What the people inside do that changes the island: rest, a meal, a swap at the shop.
function bldServe(w,c){const p=G.p[w];
 if(c>=40&&c<=49){bandSet(w,c==49?-1:c-40);return}
 if(c==0){if(p.bi!=0)return;G.tired=G.tired.filter(x=>x!=w);return}
 if(c==1){const b=bldOf(4);if(p.bi!=4||!b)return;if(b.d==G.day){talk('Leo the waiter','That was today\'s dinner on the house. Come back tomorrow!',w);return}
  b.d=G.day;G.inv.food+=2;talk('Leo the waiter','On the house! Two crops\' worth to take home. Enjoy.',w);moment('dine'+w,'Player '+(w+1)+' had dinner at the restaurant.');hud();return}
 if(c>=100){lesson(w,(c-100)/3|0,(c-100)%3);return}
 if(c>=30&&c<30+FAVOURS.length){favour(w,c-30);return}
 if(c>=10&&c<10+TRADES.length){const[give,get]=TRADES[c-10];if(p.bi!=7)return;
  if(Object.entries(give).some(([k,n])=>G.inv[k]<n)){talk('Hal the shopkeeper','You need '+costText({cost:give})+' for that one.',w);return}
  for(const[k,n]of Object.entries(give))G.inv[k]-=n;for(const[k,n]of Object.entries(get))G.inv[k]+=n;talk('Hal the shopkeeper','A fair swap: '+costText({cost:get})+' for you.',w);hud()}}

// Moving about in a room.
function roomBox(R,x,y,me){if(x<5||x>R.w*T-5||y<9||y>R.d*T)return false;
 for(const q of R.props)if(!FLATP[q[0]]&&x+5>q.X&&x-5<q.X+q.Wd&&y>q.Y&&y-6<q.Y+q.Ht)return false;
 for(const n of R.npcs)if(!n.sit&&!n.lie&&Math.abs(n.X-x)<9&&y>n.Y-5&&y-6<n.Y)return false;return true}
// What the one in charge of each building says at closing time (the hospital never closes), and how many seconds
// there are to say goodbye before everyone walks out.
const CLOSING=[,
 'The museum is closing for the day. Thank you for visiting! The keepsakes will still be here tomorrow.',
 'That was the last show. The cinema is closing now. See you tomorrow!',
 'Is that the sun? Last song is done, the club is closing. Out you go, see you tonight!',
 'The kitchen is closed and we are closing up. Thank you for dining with us. See you tomorrow!',
 'Shh... the library is closing. The books will wait for you. See you tomorrow!',
 'That is it for today! The gym is closing. Rest those muscles, see you tomorrow!',
 'The shop is closing. See you tomorrow!',
 'We are closing up, the last cups are gone! See you tomorrow!',
 'Class dismissed! The school is closing for the day. See you tomorrow!'],CLOSE_WAIT=3;let closing=null;
function roomMove(p,w,d,dt,moved){const R=BLD[p.bi];if(!R||!bldOf(p.bi)){leaveBld(w,true);return}
 // Closing time: the one in charge says goodbye, and a few seconds later everyone walks out.
 if(!bldOpen(R)){if(closing?.k!=p.bi){closing={k:p.bi,t:now+CLOSE_WAIT};beep(660,.06);beep(523,.08,.1);showTalk(R.npcs[0].n,CLOSING[p.bi]||'We are closing now. See you tomorrow!')}
  if(now>=closing.t){closing=null;hint(R.night?'The sun is up, and the club is closing. Out you go!':'Closing time at the '+R.name.toLowerCase()+'. See you tomorrow!');leaveBld(w);return}}
 if(funBusy(w)){p.walk=false;return}
 if(p.work>0){p.walk=true;if((p.work-=dt)<=0){p.work=0;p.walk=false;p.fit=G.day;stepOff(p,R);tune([523,659,784]);hint('Done! You feel strong. You walk quicker for the rest of the day.')}return}
 if(p.pose){p.walk=false;if(!moved)return;p.pose=0;stepOff(p,R);return}
 p.walk=d.length>0;if(!d.length)return;p.dir=d[0];
 let vx=0,vy=0;for(const k of d){vx+=DIR[k][0];vy+=DIR[k][1]}
 const s=72*dt/(vx&&vy?1.414:1)*(quick(p)?1.2:1);
 if(vx&&roomBox(R,p.rx+vx*s,p.ry))p.rx+=vx*s;
 if(vy){const ny=p.ry+vy*s;if(vy>0&&ny>R.d*T-1&&Math.abs(p.rx-R.w*T/2)<12){leaveBld(w);return}if(roomBox(R,p.rx,ny))p.ry=ny}}
const quick=p=>p.fit==G.day||p.buzz>now;
// Off a seat, a bed or a treadmill: onto the nearest free spot beside it.
// A direction key already held when you sat down (the one you walked up with) does not get you up again: let go and press, or press another.
const poseHeld=[];
function poseMove(p,w,d){if(!p.pose||p.pose>=6){poseHeld[w]=null;return d.length>0}const h=(poseHeld[w]??=d.slice()).filter(k=>d.includes(k));poseHeld[w]=h;return d.some(k=>!h.includes(k))}
function stepOff(p,R){if(roomBox(R,p.rx,p.ry))return;for(let r=8;r<40;r+=4)for(const[dx,dy]of[[0,1],[0,-1],[-1,0],[1,0]])if(roomBox(R,p.rx+dx*r,p.ry+dy*r)){p.rx+=dx*r;p.ry+=dy*r;return}}
// Others online: glide towards where they were last seen in the room.
function roomGlide(p,dt){if(p.trx==null)return;if(p.rx==null||Math.hypot(p.trx-p.rx,p.try_-p.ry)>48){p.rx=p.trx;p.ry=p.try_;return}const k=Math.min(1,dt*12);p.rx+=(p.trx-p.rx)*k;p.ry+=(p.try_-p.ry)*k}
const toNet=p=>p.rin&&p.rx!=null?[p.rx,ROOM_Y+p.ry]:[p.x,p.y];
function fromNet(p,x,y,snap){if(y>=ROOM_Y-1){p.rin=true;p.trx=x;p.try_=y-ROOM_Y;if(snap||p.rx==null){p.rx=p.trx;p.ry=p.try_}}
 else{p.rin=false;p.tx=Math.min(W*T,x);p.ty=Math.min(H*T,y);if(snap){p.x=p.tx;p.y=p.ty}}}

// The love key (or hit) in a room: whoever or whatever is just in front of you.
function roomUse(p,w){const R=BLD[p.bi];if(!R)return;if(p.work>0)return;if(p.pose){p.pose=0;stepOff(p,R);return}
 const fx_=p.rx+DIR[p.dir][0]*11,fy_=p.ry-4+DIR[p.dir][1]*11;
 // People can be reached across a desk or counter, a little further off.
 const n=[...R.npcs,...visitors(p.bi)].find(n=>[11,22].some(r=>Math.hypot(n.X-(p.rx+DIR[p.dir][0]*r),n.Y-5-(p.ry-4+DIR[p.dir][1]*r))<10));
 if(n){n.face=p.dir^1;n.faceT=now+4;if(n.f){talk(n.n,townLine(n.f),w);return}if(n.acts){openStaff(w,R,n);return}talk(n.n,n.say[rnd(n.say.length)],w);return}
 const q=[...R.props,...R.wall].find(q=>(q.o.use||q.o.seat!=null)&&!FLATP[q[0]]&&fx_>=q.X-3&&fx_<=q.X+q.Wd+3&&fy_>=q.Y-3&&fy_<=q.Y+q.Ht+3);
 if(q){if(q.o.seat!=null){sitIn(p,w,R,q);return}roomAct(p,w,q.o.use,null,q);return}
 const on=R.props.find(q=>FLATP[q[0]]&&q.o.use&&p.rx>q.X&&p.rx<q.X+q.Wd&&p.ry>q.Y&&p.ry<q.Y+q.Ht+6);
 if(on){roomAct(p,w,on.o.use,null,on);return}
 beep(90,.1);hint('Face someone to talk to them, or a seat, a bed or a machine to use it. The door at the bottom takes you out.')}
function openStaff(w,R,n){const acts=n.acts=='trade'?TRADES.map(([g,t],j)=>[costText({cost:g})+' for '+costText({cost:t}),'trade'+j]):n.acts;
 const opts=acts.map(([label,act])=>({label,act})),f=FAVOURS[G.p[w].bi];if(f&&f[0]==n.n)opts.push({label:'Help out ('+f[2]+' '+RES_NAME[f[1]]+')',act:'favour'});opts.push({label:'Talk',act:'talk'},{label:'Bye',act:''});
 pick={k:mine.indexOf(w),w,roof:1,bld:1,npc:n,opts,sel:0,title:n.n};beep(560,.03);drawPick()}
const seatTaken=(R,q,w)=>!!q.npc||visitors(G.p[w].bi).some(n=>n.seat==q)||G.p.some((o,j)=>j!=w&&o.on&&inRoom(o)&&o.bi==G.p[w].bi&&o.pose&&Math.hypot(o.rx-q.sx,o.ry-q.sy)<6);
function sitIn(p,w,R,q){if(seatTaken(R,q,w)){beep(90,.1);hint('Someone is sitting there.');return}
 p.rx=q.sx;p.ry=q.sy;p.dir=q.o.seat;p.pose=1;p.walk=false;beep(392,.04);
 hint(p.bi==2?'You settle in for the film. With someone in the seat beside you, it is a date.':p.bi==4||p.bi==8?'You sit down. Sit with someone at the same table and love grows.':'You sit down. Move to get up.')}
function roomAct(p,w,act,n,q){const R=BLD[p.bi],nm=n?.n||R.name;
 if(act=='talk'){talk(nm,n.say[rnd(n.say.length)],w);return}
 if(act=='band'){openBand(p,w);return}
 if(act=='bandoff'||/^band\d$/.test(act||'')){doCozy(p,w,17,act=='bandoff'?49:40+(+act[4]));return}
 if(act=='checkup'){p.cold=0;const t=G.tired.includes(w);doCozy(p,w,17,0);tune([659,784]);talk(nm,t?'All patched up. You are fit to face the guardian again tonight.':'Heart strong, hands warm. You are the picture of health!',w);return}
 if(act=='rest'){if(q.npc||G.p.some((o,j)=>j!=w&&o.on&&o.bi==p.bi&&o.pose==2&&Math.abs(o.rx-(q.X+q.Wd/2))<4)){beep(90,.1);hint('Someone is in that bed.');return}
  p.rx=q.X+q.Wd/2;p.ry=q.Y+q.Ht-6;p.pose=2;p.dir=0;p.cold=0;doCozy(p,w,17,0);beep(330,.1);hint('You lie down a while. You feel rested, and fit to face the guardian again. Move to get up.');return}
 if(act=='snack'){beep(180,.05);beep(120,.08,.08);hint('Clunk. A grey biscuit. It tastes better than it looks.');return}
 if(act=='ex'){talk(R.name=='Museum'?'The plaque':'A note',q.o.t,w);return}
 if(act=='memory'){const e=G.book.filter(e=>!/^Someone went into/.test(e[2]));const m=e.length?e[rnd(e.length)]:null;
  talk(nm,m?'On day '+m[0]+': '+m[2]+' I tell that one to every visitor.':'This island\'s story is only beginning. Go and make some memories, and I will tell them here.',w);return}
 if(act=='film'){talk(nm,'Pick any free seat and sit down. The film is on all day. Bring someone: two in the seats side by side is a date.',w);return}
 if(act=='popcorn'){for(let j=0;j<4;j++)beep(900+rnd(500),.02,j*.07,.02,'square');hint('Crunch. Salty and sweet, both at once.');return}
 if(act=='dj'&&bandOn(3)>=0){talk(nm,'The band has the stage right now. Ask them to stop, and I will spin you something new.',w);return}
 if(act=='dj'){clubSong=(clubSong+1)%CLUB_SONGS.length;talk(nm,['This one is called "Colour Comes Back".','A slow one. Grab someone.','Hands up for the night watch!','Old song, new island.'][clubSong%4],w);return}
 if(act=='dance'){p.pose=4;p.walk=false;tune([523,659]);hint('You dance! Dance near someone you love and it grows. Move to stop.');return}
 if(act=='fizz'){beep(1500,.03);beep(1800,.03,.05);beep(2100,.04,.1);hint('Fizz! Straight up your nose.');return}
 if(act=='meal'){doCozy(p,w,17,1);return}
 if(act=='book'){talk('A book',STORIES[rnd(STORIES.length)],w);return}
 if(act=='lesson'){openLesson(w,nm);return}
 if(act=='tip'){talk(nm,'Try this one: "'+TIPS[rnd(TIPS.length)]+'"',w);return}
 if(act=='workout'){p.work=5;p.dir=0;p.pose=0;tune([392,523]);hint('One, two, one, two! Keep it up...');return}
 if(act=='tread'){p.rx=q.X+q.Wd/2;p.ry=q.Y+q.Ht-4;p.dir=1;p.work=5;hint('You run and run, and get nowhere. Brilliant.');return}
 if(act=='bag'){q.hitT=now;beep(110,.08);hint('Thump!');return}
 if(act=='water'){beep(700,.03);beep(500,.04,.05);hint('Cold water. Lovely.');return}
 if(act=='cocoa'){p.cold=0;tune([523,659]);talk(nm,'One hot cocoa. You are warm right through.',w);return}
 if(act=='coffee'){p.buzz=now+90;tune([659,784,988]);talk(nm,'One coffee. You will be zooming about for a while.',w);return}
 if(act&&act.startsWith('trade')){doCozy(p,w,17,10+(+act.slice(5)));return}
 if(act=='favour'){doCozy(p,w,17,30+p.bi);return}
 if(act=='case'){const e=EXHIBITS[q.o.i];if(hallHas(q.o.i))talk('The plaque',e.t,w);else talk('An empty case','The card says: "Saved for later. '+e.how+'"',w);return}
 if(act=='hall'){let c=0;for(let j=0;j<EXHIBITS.length;j++)c+=hallHas(j);talk(nm,c+' of '+EXHIBITS.length+' cases in the hall are filled. '+(c<EXHIBITS.length?'The empty ones say what goes in them.':'Every case is full! You two are part of this island\'s history now.'),w);return}
 const mate=[0,1,2,3].find(j=>j!=w&&G.p[j].on&&inRoom(G.p[j])&&G.p[j].bi==p.bi);
 if(act=='quiz'||act=='arm'){if(mate==null){talk(nm,act=='quiz'?'The couple\'s quiz is for two. Come back with someone.':'You need someone to wrestle. Bring a friend in!',w);return}doCozy(p,w,20,(act=='quiz'?0:8)+mate);return}
 if(act=='danceoff'){talk(nm,'A dance-off! Everyone on the floor. Arrows go up the screen: press each one just as it reaches the line.',w);doCozy(p,w,20,4);return}}
// Love in the rooms, on the island's own device: dancing together at the club, side by side at the cinema,
// at the same table in the restaurant or café.
const roomPair=(A,Bq)=>{if(!A.on||!Bq.on||A.bi<0||A.bi!=Bq.bi||A.rx==null||Bq.rx==null)return null;const d=Math.hypot(A.rx-Bq.rx,A.ry-Bq.ry);
 if(A.bi==3&&A.pose==4&&Bq.pose==4&&d<=48)return'danced at the club';if(A.bi==2&&A.pose==1&&Bq.pose==1&&d<=20)return'watched a film together';
 if((A.bi==4||A.bi==8)&&A.pose==1&&Bq.pose==1&&d<=44)return A.bi==4?'had dinner together':'had a coffee together';return null};
let roomT=0;
function roomTick(dt){if((roomT+=dt)<1)return;roomT=0;
 for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){const A=G.p[a],Bq=G.p[b],key='r'+pairKey(a,b),why=roomPair(A,Bq);if(!why){cool[key]=0;continue}
  if((cool[key]=(cool[key]||0)+1)<8)continue;cool[key]=0;G.love[pairKey(a,b)]=loveOf(a,b)+1;usAdd(a,b,'r'+A.bi);
  moment('rm'+A.bi+pairKey(a,b),'Player '+(a+1)+' and player '+(b+1)+' '+why+'.');hud()}}
// The club's music, on this device, while you are in there.
const CLUB_SONGS=[[0,0,7,0,5,0,3,0],[0,3,5,7,5,3,0,-2],[0,0,0,12,0,0,10,7],[0,7,12,7,0,7,10,5]];let clubSong=0,clubBeat=0,clubT=0;
function clubMusic(dt){if(roomHere()!=3||!loud||bandOn(3)>=0)return;if((clubT-=dt)>0)return;clubT=.25;const s=clubBeat++%16,n=CLUB_SONGS[clubSong][s>>1];
 if(s%4==0)beep(55,.12,0,.06,'sine');if(s%2==1)beep(5200,.015,0,.012,'square');if(s%2==0)beep(110*2**(n/12),.18,0,.03,'sawtooth')}

// ---------- town buildings: drawing ----------
// Outside: a roof seen from above, then the front wall with windows, a door and a sign, all in the island's colour or grey.
function drawBld(c,b,ghost){const R=BLD[b.k],L=R.L[ghost||tint[doorOf_(b)]>=.5?0:1],X=b.x*T,Wp=R.w*T,Yb=(b.y+R.d)*T,fh=R.fh,top=b.y*T-(fh-16),fy=Yb-fh,dx=X+Wp/2;
 const r=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))},night=isNight()||G.t>=DUSK+8;
 if(!ghost)r('rgba(26,22,40,.3)',X+2,Yb-1,Wp-4,3);
 // The roof.
 r(L.edge,X,top,Wp,fy-top);r(L.roof,X+2,top+2,Wp-4,fy-top-5);r(L.trim,X,fy-3,Wp,3);
 // Shingles on the smaller, homelier ones; a parapet and the odd vent on the big flat roofs.
 if(R.tiles)for(let y=top+6;y<fy-6;y+=6){r(L.edge,X+2,y,Wp-4,1);for(let x=X+4+((y-top)/6&1)*6;x<X+Wp-4;x+=12)r(L.edge,x,y-5,1,5)}
 else{r(L.edge,X+5,top+5,Wp-10,1);r(L.edge,X+5,fy-9,Wp-10,1);r(L.edge,X+5,top+5,1,fy-top-14);r(L.edge,X+Wp-6,top+5,1,fy-top-14)}
 if(b.k==0){const hx=X+Wp-40,hy=top+(fy-top)/2;r(L.edge,hx-14,hy-14,28,28);r('#62c462',hx-12,hy-12,24,24);r(L.wall,hx-5,hy-8,3,16);r(L.wall,hx+2,hy-8,3,16);r(L.wall,hx-2,hy-1,4,3);
  for(let j=0;j<3;j++)r(L.edge,X+12+j*20,top+10,12,8)}
 else if(b.k==1){for(let j=0;j<3;j++)r('#bfe6f7',X+16+j*(Wp-48)/2,top+8,16,fy-top-20);r(L.wall,X,fy-14,Wp,4)}
 else if(b.k==5){r(L.edge,X+2,top+(fy-top)/2-1,Wp-4,2)}
 else if(b.k==3){r('#1a1628',X+10,top+8,16,10);r('#1a1628',X+Wp-26,top+8,16,10)}
 else if(b.k==4){r(L.edge,X+Wp-28,top-8,10,16);r('#5c5966',X+Wp-27,top-12,8,4)}
 else for(let j=0;j<2;j++)r(L.edge,X+10+j*24,top+8,14,8);
 // The front wall.
 r(L.wall,X,fy,Wp,fh);r(L.trim,X,fy,Wp,3);r(L.edge,X,Yb-3,Wp,3);
 {const h=holiday();if(h?.c&&!ghost)bulbs(c,X,Wp,fy+5,h)}
 const floors=Math.max(1,Math.round((fh-26)/22)),dw=R.w>=13?22:16;
 for(let f=0;f<floors;f++){const wy=fy+8+f*22;if(f)r(L.trim,X,wy-5,Wp,1);
  for(let x=X+6;x+12<X+Wp-4;x+=20){if(f==floors-1&&Math.abs(x+6-dx)<dw/2+10)continue;r(L.edge,x-1,wy-1,14,12);r(night?'#ffd98a':L.win,x,wy,12,10);r('rgba(255,255,255,.35)',x+1,wy+1,3,8)}}
 // Extras: columns, awnings, a marquee, neon.
 if(b.k==1)for(let x=X+6;x<X+Wp-4;x+=Wp/7){r(L.trim,x,fy+4,6,fh-7);r(L.edge,x+5,fy+4,1,fh-7)}
 if(b.k==4||b.k==7||b.k==8){const a=b.k==4?['#ef4d5e','#fbf6ea']:b.k==7?['#62c462','#fbf6ea']:['#74402f','#f3dc9c'];for(let x=X+2,j=0;x<X+Wp-2;x+=8,j++)r(ghost||tint[doorOf_(b)]>=.5?a[j&1]:greyOf(a[j&1]),x,Yb-30,8,7)}
 if(b.k==2){r('#1a1628',dx-40,fy+4,80,14);for(let j=0;j<12;j++)r((now*4+j|0)%3?'#f7c948':'#7a6a2a',dx-38+j*6.8,fy+5,2,2);for(let j=0;j<12;j++)r((now*4+j+1|0)%3?'#f7c948':'#7a6a2a',dx-38+j*6.8,fy+15,2,2)}
 // The sign, and the door.
 const sw=Math.min(Wp-20,R.name.length*6+14),sy=b.k==2?fy+6:Yb-dw-14;
 r(L.edge,dx-sw/2-1,sy-1,sw+2,11);r(L.sign,dx-sw/2,sy,sw,9);
 if(b.k==0){r('#fbf6ea',dx-sw/2+2,sy+1,7,7);r('#ef4d5e',dx-sw/2+4,sy+2,3,5);r('#ef4d5e',dx-sw/2+3,sy+3,5,3)}
 c.fillStyle=b.k==3?(calm||(now*3|0)%4?'#ff9ee6':'#5fe4ff'):'#fbf6ea';c.font='600 8px "Pixelify Sans",monospace';c.textAlign='center';c.textBaseline='middle';
 c.fillText(R.name.toUpperCase(),dx+(b.k==0?4:0),sy+5);c.textAlign='left';c.textBaseline='alphabetic';
 r(L.edge,dx-dw/2-2,Yb-dw-1,dw+4,dw-2);r(L.door,dx-dw/2,Yb-dw+1,dw,dw-4);r(L.edge,dx-.5,Yb-dw+1,1,dw-4);r('rgba(255,255,255,.3)',dx-dw/2+2,Yb-dw+3,2,dw-8);
 if(!bldOpen(R)&&!ghost){r('#ef4d5e',dx-8,Yb-dw/2-6,16,7);c.fillStyle='#fbf6ea';c.font='600 8px "Pixelify Sans",monospace';c.textAlign='center';c.textBaseline='middle';c.fillText('SHUT',dx,Yb-dw/2-2.5);c.textAlign='left';c.textBaseline='alphabetic'}
}
// After dark, most of a building's windows glow, drawn over the night so they stand out. Same grid as drawBld.
function bldLights(cam,camy,a){if(a<.25)return;cx.save();cx.translate(-cam,-camy);cx.globalAlpha=Math.min(1,a*1.2);
 for(const b of G.bld){if(!bldSeen(b,cam,camy))continue;const R=BLD[b.k],X=b.x*T,Wp=R.w*T,Yb=(b.y+R.d)*T,fy=Yb-R.fh,dx=X+Wp/2,floors=Math.max(1,Math.round((R.fh-26)/22)),dw=R.w>=13?22:16;
  for(let f=0;f<floors;f++){const wy=fy+8+f*22;for(let x=X+6,j=0;x+12<X+Wp-4;x+=20,j++){if(f==floors-1&&Math.abs(x+6-dx)<dw/2+10)continue;if((j*7+f*3+b.k)%5==0)continue;
   cx.fillStyle='#ffd98a';cx.fillRect(x,wy,12,10);cx.fillStyle='rgba(255,217,138,.25)';cx.fillRect(x-2,wy-2,16,14)}}
  if(bldOpen(R)){cx.fillStyle='rgba(255,217,138,.8)';cx.fillRect(dx-dw/2,Yb-dw+1,dw,dw-4)}
  {const h=holiday();if(h?.c)bulbs(cx,X,Wp,fy+5,h)}}
 cx.restore()}
const bldSeen=(b,cam,camy)=>{const R=BLD[b.k],X=b.x*T,Yb=(b.y+R.d)*T;return X+R.w*T>cam-8&&X<cam+VW+8&&Yb>camy-8&&Yb-R.d*T-R.fh<camy+VH+8};
// Holding the item: where it would go, see-through, or red where it will not fit.
function bldGhost(p,w){const k=p.bk|0,s=bldSpot(p,k);if(!s||p.dir!=1)return;const R=BLD[k],why=bldWhy(p,k);
 if(!why){cx.globalAlpha=.5;drawBld(cx,{k,x:s.x,y:s.y},1);cx.globalAlpha=1;return}
 cx.fillStyle='rgba(239,93,120,.25)';cx.fillRect(s.x*T,s.y*T,R.w*T,R.d*T);cx.fillStyle='#ef5d78';const X=s.x*T,Y=s.y*T,Wp=R.w*T,Hp=R.d*T;
 cx.fillRect(X,Y,Wp,1);cx.fillRect(X,Y+Hp-1,Wp,1);cx.fillRect(X,Y,1,Hp);cx.fillRect(X+Wp-1,Y,1,Hp)}
function bldIcon(x){const r=(c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(a,b,w,h)};r('#c3ccd4',1,3,14,3);r('#eef1f4',1,6,14,9);r('#7fa6c4',1,6,14,1);
 for(const a of[3,6,10])r('#8fd0f0',a,8,2,2);r('#ef4d5e',6,11,4,4);r('#fbf6ea',7,1,2,4);r('#ef4d5e',7,2,2,2)}

// Inside: the back wall, the floor, the room's things and people, sorted top to bottom. Rooms are fully coloured:
// whatever the island looks like, the people inside have kept the lights on.
const floorPats={};
function floorPat(kind){if(floorPats[kind])return floorPats[kind];const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d'),r=(col,a,b,w,h)=>{x.fillStyle=col;x.fillRect(a,b,w,h)};
 const F={tile:()=>{r('#e9f0f2',0,0,16,16);r('#c6d4da',15,0,1,16);r('#c6d4da',0,15,16,1)},marble:()=>{r('#efe9dc',0,0,16,16);r('#d9cfba',15,0,1,16);r('#d9cfba',0,15,16,1);for(let k=0;k<6;k++)r('#e2d9c5',2+k*2,3+k,2,1)},
  carpet:()=>{r('#6e2233',0,0,16,16);for(const[a,b]of[[2,2],[10,6],[5,11],[13,13]])r('#86304a',a,b,2,2)},dark:()=>{r('#221838',0,0,16,16);r('#2c2046',15,0,1,16);r('#2c2046',0,15,16,1)},
  check:()=>{r('#f4ecdc',0,0,16,16);r('#2b2738',0,0,8,8);r('#2b2738',8,8,8,8)},wood:()=>{r('#b07a4c',0,0,16,16);for(let k=0;k<4;k++){r('#93623a',0,k*4+3,16,1);r('#93623a',(k*7)%16,k*4,1,3)}},
  rubber:()=>{r('#5a5f6b',0,0,16,16);for(const[a,b]of[[3,4],[11,2],[7,10],[13,12],[1,13]])r('#686d7a',a,b,1,1)},shop:()=>{r('#e3ebe6',0,0,16,16);r('#c3d0c8',15,0,1,16);r('#c3d0c8',0,15,16,1)},
  cafe:()=>{r('#c99a6a',0,0,16,16);for(let k=0;k<4;k++){r('#b0814f',0,k*4+3,16,1);r('#b0814f',(k*5+3)%16,k*4,1,3)}}};
 (F[kind]||F.tile)();return floorPats[kind]=cx.createPattern(c,'repeat')}
function roomOrigin(R){return[Math.round((VW-R.w*T)/2),Math.round((VH-R.d*T-32)/2)+32]}
function drawRoom(k){const R=BLD[k],RW=R.w*T,RH=R.d*T,[ox,oy]=roomOrigin(R);
 cx.imageSmoothingEnabled=false;cx.fillStyle='#0b0914';cx.fillRect(0,0,VW,VH);cx.save();cx.translate(ox,oy);
 const r=(col,x,y,w,h)=>{cx.fillStyle=col;cx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
 // Walls and floor.
 r('#14101f',-6,-36,RW+12,RH+42);r(R.inWall,-2,-32,RW+4,32);r('rgba(0,0,0,.12)',-2,-32,RW+4,3);r('rgba(0,0,0,.25)',-2,-4,RW+4,4);
 cx.fillStyle=floorPat(R.floor);cx.fillRect(0,0,RW,RH);r('rgba(0,0,0,.18)',0,0,RW,3);
 const dx=RW/2;r('#0b0914',dx-12,RH,24,6);r('#a0735a',dx-11,RH-3,22,3);
 for(const q of R.wall)drawProp(q,R);
 for(const q of R.props)if(FLATP[q[0]])drawProp(q,R);
 // Things, people and players, top to bottom.
 const list=[];for(const q of R.props)if(!FLATP[q[0]])list.push([q.Y+q.Ht+(q.o.seat==1?1:0),()=>drawProp(q,R)]);
 if(k==1)hallBits=guest()?G.mu|0:museumBits();
 for(const n of visitors(k))list.push([n.sit&&n.seat.o.seat!=1?n.Y+3:n.Y,()=>drawPerson(n)]);
 for(const n of R.npcs)list.push([n.lie?n.bed.Y+n.bed.Ht+1:n.sit&&n.seat.o.seat!=1?n.Y+3:n.Y,()=>drawPerson(n)]);
 for(let w=0;w<4;w++){const p=G.p[w];if(!p.on||!inRoom(p)||p.bi!=k||p.rx==null)continue;const s=p.pose==1&&p.dir!=1?p.ry+3:p.pose==2?p.ry+8:p.ry;list.push([s,()=>drawRoomHero(w,R)])}
 roomKids(k,list);
 list.sort((a,b)=>a[0]-b[0]);for(const[,f]of list)f();
 // Love, floating up over a pair who are sharing a moment.
 for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){const A=G.p[a],Bq=G.p[b];if(A.bi!=k||Bq.bi!=k||!roomPair(A,Bq))continue;const t=calm?0:(now*.8+a)%1;heart(Math.round((A.rx+Bq.rx)/2)-3,Math.round(Math.min(A.ry,Bq.ry)-26-t*8),'#ef5d78')}
 // Club lights, and the cinema dark (but the screen).
 if(k==3){r('rgba(12,4,30,.35)',0,0,RW,RH);if(!calm)for(let j=0;j<4;j++){const t=now*.7+j*1.7,x=dx+Math.sin(t)*RW*.3,y=RH*.5+Math.cos(t*1.3)*RH*.25;cx.fillStyle=['rgba(255,95,210,.22)','rgba(95,228,255,.22)','rgba(247,201,72,.2)','rgba(98,196,98,.2)'][j];cx.beginPath();cx.ellipse(x,y,18,10,0,0,7);cx.fill()}
  const bx=dx,by=-8;r('#5c5966',bx-.5,-32,1,by+28);r('#c9c6cf',bx-4,by-4,8,8);for(let j=0;j<4;j++)r((now*6+j|0)%2?'#fbf6ea':'#8d8a96',bx-3+(j&1)*4,by-3+(j>>1)*4,2,2)}
 if(k==2)r('rgba(10,6,20,.42)',0,0,RW,RH);
 for(let w=0;w<4;w++){const p=G.p[w];if(p.on&&p.bi==k&&p.rx!=null&&p.emoT>now)drawEmote(p.rx,p.ry-(p.pose==2?14:28),p.emo)}
 for(const w of mine){const p=G.p[w];if(p?.on&&p.bi==k&&p.work>0){const t=Math.ceil(p.work);cx.fillStyle='#fbf6ea';cx.font='600 8px "Pixelify Sans",monospace';cx.textAlign='center';cx.fillText(t+'',Math.round(p.rx),Math.round(p.ry-24));cx.textAlign='left'}}
 cx.restore();
 funDraw(k);
 cx.fillStyle='#fbf6ea';cx.font='600 8px "Pixelify Sans",monospace';cx.fillText(R.name.toUpperCase(),6,12)}
// A player in a room: walking, dancing, sitting (legs hidden), lying in a hospital bed, or working out.
function drawRoomHero(w,R){const p=G.p[w];
 if(p.pose==2){const h=HERO[w][0][0],X=Math.round(p.rx-8),Y=Math.round(p.ry-24);cx.drawImage(sheet,h.x,h.y,16,12,X,Y,16,12);cx.fillStyle=PC[w];cx.fillRect(X+1,Y+11,14,14);cx.fillStyle='rgba(255,255,255,.3)';cx.fillRect(X+1,Y+11,14,2);return}
 const onT=p.work>0&&R.props.some(q=>q[0]=='tread'&&Math.abs(q.X+q.Wd/2-p.rx)<3),x=p.x,y=p.y;p.x=p.rx;p.y=p.ry;const h=heroAt(w);p.x=x;p.y=y;
 const hop=p.work>0&&!onT&&!calm?Math.abs(Math.sin(now*8))*3:0;
 if(p.pose==1){cx.drawImage(sheet,h[0].x,h[0].y,16,15,h[1],h[2]+3,16,15);return}
 cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(h[1]+3,Math.round(p.ry)-1,h[0].w-6,2);blit(cx,h[0],h[1],Math.round(h[2]-hop))}
// The people inside: like townsfolk, drawn with a few rectangles. Sitting, lying in bed, dancing, or turned to talk.
function drawPerson(n){const g=n.groove&&!calm?(now*4+n.x*3|0)&1:0,talking=n.faceT>now,sit=!!n.sit;
 const d=talking?n.face:n.groove&&!calm?[0,3,0,2][(now*2+n.x|0)%4]:sit?n.seat.o.seat==1?1:0:n.dir|0,x=Math.round(n.X-5),y=Math.round(n.Y)+(sit?3:0)-g,r=(c,a,b,w,h)=>{cx.fillStyle=c;cx.fillRect(x+a,y+b,w,h)};
 if(n.lie){const bx=Math.round(n.bed.X+n.bed.Wd/2-5),by=Math.round(n.bed.Y+5);cx.fillStyle='#f2c79b';cx.fillRect(bx+3,by,4,5);cx.fillStyle=n.hair;cx.fillRect(bx+2,by-1,6,2);cx.fillStyle=n.shirt;cx.fillRect(bx,by+6,10,14);cx.fillStyle='rgba(255,255,255,.3)';cx.fillRect(bx,by+6,10,2);return}
 if(!sit)r('rgba(26,22,40,.3)',1,1-(y-Math.round(n.Y))+g,8,2);
 r('#1a1628',2,-18,6,9);r('#1a1628',1,-10,8,sit?5:7);
 if(!sit){r('#1a1628',2,-4,6,4);r('#3b3456',3,-4,2,4);r('#3b3456',5,-4,2,4)}
 r(n.shirt,2,-9,6,sit?4:5);r('#f2c79b',3,-16,4,6);r(n.hair,2,-17,6,2);if(d==1)r(n.hair,3,-15,4,4);else{r(n.hair,2,-15,1,3);r(n.hair,7,-15,1,3)}
 if(n.hat){r(n.hat,2,-19,6,2);r(n.hat,3,-20,4,1)}
 if(d!=1){const e=d==2?-1:d==3?1:0;if(d!=3)r('#1a1628',4+e,-13,1,1);if(d!=2)r('#1a1628',6+e,-13,1,1)}}
// The room's things, each a handful of rectangles in its box (and above it, for tall things).
function drawProp(q,R){const X=Math.round(q.X),Y=Math.round(q.Y),Wd=Math.round(q.Wd),Ht=Math.round(q.Ht),r=(c,a,b,w,h)=>{cx.fillStyle=c;cx.fillRect(X+a,Y+b,w,h)},t=q[0],o=q.o,K='#1a1628';
 switch(t){
 case'band':drawBand(q,R,X,Y,Wd,Ht);break;
 case'win':r('#9a8f80',-1,-1,Wd+2,Ht+2);r('#9fd8f2',0,0,Wd,Ht);r('#c9ecfb',1,1,Wd/2-1,Ht-2);r('#9a8f80',Wd/2-.5,0,1,Ht);break;
 case'cross':r('#fbf6ea',0,0,Wd,Ht);r('#ef4d5e',Wd/3,3,Wd/3,Ht-6);r('#ef4d5e',3,Ht/3,Wd-6,Ht/3);break;
 case'xray':r(K,0,0,Wd,Ht);r('#cfe6f5',2,2,Wd-4,Ht-4);r('#6e8fb3',Wd/2-3,4,2,Ht-8);r('#6e8fb3',Wd/2+1,5,2,Ht-10);break;
 case'paint':r('#a5633f',-1,-1,Wd+2,Ht+2);r('#f3dc9c',0,0,Wd,Ht);r(o.c,2,Ht/2,Wd-4,Ht/2-2);r('#fbf6ea',3,3,4,3);break;
 case'sign':case'banner':case'neon':{r(t=='neon'?'#0b0914':K,0,0,Wd,Ht);if(t!='neon')r(t=='banner'?'#f2b84b':'#3b3456',1,1,Wd-2,Ht-2);cx.fillStyle=t=='neon'?(calm||(now*3|0)%5?'#ff7fe0':'#5fe4ff'):'#fbf6ea';cx.font='600 8px "Pixelify Sans",monospace';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(o.t,X+Wd/2,Y+Ht/2+.5);cx.textAlign='left';cx.textBaseline='alphabetic';break}
 case'screen':{r(K,-2,-2,Wd+4,Ht+4);const sc=(now/6|0)%4,ph=now%6/6;r(['#6db1f5','#1d1a40','#f6a5c0','#f2b84b'][sc],0,0,Wd,Ht);
  if(sc==0){r('#3f6fb0',0,Ht*.65,Wd,Ht*.35);const bx=ph*(Wd+30)-20;r('#a5633f',bx,Ht*.55,18,5);r('#fbf6ea',bx+8,Ht*.2,1,Ht*.35);r('#fbf6ea',bx+9,Ht*.22,7,8)}
  else if(sc==1){r('#fbf6ea',Wd*.7,4,8,8);r('#1d1a40',Wd*.7+3,3,8,7);for(let j=0;j<8;j++)r('#fbf6ea',(j*37)%Wd,(j*13)%(Ht-6)+2,1,1)}
  else if(sc==2){for(let j=0;j<2;j++)heart(Math.round(Wd*(.35+j*.25)+X),Math.round(Y+Ht/2-4+Math.sin(now*3+j*2)*4),'#ef5d78')}
  else{r('#5c5966',0,Ht*.7,Wd,Ht*.3);r('#fbf6ea',0,Ht*.84,Wd,1);const cx_=ph*(Wd+30)-20;r('#ef4d5e',cx_,Ht*.62,16,6);r(K,cx_+2,Ht*.62+5,3,3);r(K,cx_+11,Ht*.62+5,3,3)}
  r('rgba(255,255,255,.08)',0,0,Wd,3);break}
 case'spk':r(K,0,0,Wd,Ht);r('#3b3456',1,1,Wd-2,Ht-2);{const b=calm?0:(now*8|0)&1;r('#5c5966',Wd/2-5-b,6-b,10+b*2,10+b*2);r(K,Wd/2-2,9,4,4);r('#5c5966',Wd/2-3,Ht-9,6,6)}break;
 case'menu':r('#74402f',-1,-1,Wd+2,Ht+2);r('#2b3a2f',0,0,Wd,Ht);for(let j=0;j<4;j++)r('#e8e2d0',3,3+j*4,Wd-6-(j%2)*5,1);break;
 case'hood':r('#9aa0aa',0,0,Wd,Ht);r('#7a808a',2,Ht-3,Wd-4,3);break;
 case'chalk':r('#a5633f',-1,-1,Wd+2,Ht+2);r('#2f5a3f',0,0,Wd,Ht);r('#e8e2d0',4,4,Wd*.35|0,1);r('#e8e2d0',4,8,Wd*.55|0,1);r('#e8e2d0',4,12,Wd*.25|0,1);
  r('#e8e2d0',Wd-16,4,9,1);r('#e8e2d0',Wd-12,1,1,7);r('#e8e2d0',Wd-16,10,9,1);r('#c9c6cf',2,Ht-2,Wd-4,1);break;
 case'mirror':r('#9aa0aa',-1,-1,Wd+2,Ht+2);r('#cfe6f5',0,0,Wd,Ht);r('rgba(255,255,255,.6)',6,3,3,Ht-6);r('rgba(255,255,255,.6)',Wd-14,3,2,Ht-6);break;
 case'clock':r(K,0,0,Wd,Ht);r('#fbf6ea',1,1,Wd-2,Ht-2);r(K,Wd/2-.5,2,1,Ht/2-1);r(K,Wd/2,Ht/2,Wd/2-2,1);break;
 case'cabinet':r(K,0,-14,Wd,Ht+14);r('#dfe6ea',1,-13,Wd-2,Ht+12);r('#b7c4cc',1,-4,Wd-2,1);r('#b7c4cc',Wd/2,-13,1,Ht+12);break;
 case'desk':case'till':case'counter':case'kitchen':case'bar':case'popcorn':case'dj':{const top={desk:'#fbf6ea',till:'#e8e2d0',counter:'#a0735a',kitchen:'#c9ced6',bar:'#74402f',popcorn:'#ef4d5e',dj:'#2b2738'}[t],face={desk:'#7fa6c4',till:'#5fb3a8',counter:'#74402f',kitchen:'#9aa0aa',bar:'#4a2a20',popcorn:'#fbf6ea',dj:'#3b3456'}[t];
  r(K,-1,-6,Wd+2,Ht+6);r(top,0,-5,Wd,7);r(face,0,2,Wd,Ht-2);r('rgba(255,255,255,.25)',0,-5,Wd,1);
  if(t=='kitchen'){r(K,4,-4,8,4);r('#ef4d5e',5,-3,2,2);r('#ef4d5e',9,-3,2,2);r('#5c5966',Wd-14,-9,7,5)}
  if(t=='till'){r('#3b3456',Wd-12,-10,9,6);r('#9fd8f2',Wd-11,-9,7,3)}
  if(t=='counter'){r('#5c5966',4,-12,9,8);r('#c9c6cf',5,-11,7,3);r('#fbf6ea',Wd-10,-8,4,4)}
  if(t=='popcorn'){for(let j=0;j<3;j++){r('#ef4d5e',4+j*10,-11,7,7);r('#fbf6ea',5+j*10,-13,5,3)}}
  if(t=='dj'){const b=calm?0:(now*4|0)&1;r('#5c5966',4,-4,9,4);r('#5c5966',Wd-13,-4,9,4);r(b?'#5fe4ff':'#ff5fd2',Wd/2-6,-3,12,2)}
  if(t=='bar'){r('#5fe4ff',3,-9,2,4);r('#ff5fd2',8,-10,2,5);r('#f7c948',13,-9,2,4)}
  if(t=='desk'){r('#c9c6cf',6,-10,7,5);r('#5c5966',7,-9,5,3)}break}
 case'bed':{r(K,0,-3,Wd,Ht+3);r('#c9ced6',1,-2,Wd-2,Ht+1);r('#fbf6ea',2,0,Wd-4,6);r(q.npc?q.npc.shirt:'#9fd8f2',1,7,Wd-2,Ht-8);r('#5c5966',1,Ht-2,2,3);r('#5c5966',Wd-3,Ht-2,2,3);break}
 case'curtain':r('#9fd8f2',0,-8,Wd,Ht+8);break;
 case'chair':case'stool':case'seat':{const col=t=='seat'?'#a3243a':t=='stool'?'#ff5fd2':R.floor=='cafe'?'#5c3a28':R.floor=='check'?'#ef4d5e':'#6e8fb3',s=o.seat;
  r(K,0,0,Wd,Ht);r(col,1,1,Wd-2,Ht-2);if(t=='stool'){r('#5c5966',Wd/2-1,Ht-1,2,3);break}
  if(s==1)r(col,0,Ht-6,Wd,6);if(s==0)r(K,0,-8,Wd,9),r(col,1,-7,Wd-2,7);if(s==2)r(K,Wd-3,-7,3,Ht+7),r(col,Wd-2,-6,2,Ht+5);if(s==3)r(K,0,-7,3,Ht+7),r(col,0,-6,2,Ht+5);
  if(t=='seat')r('rgba(255,255,255,.18)',1,Ht-6,Wd-2,1);break}
 case'bench':case'sofa':{const col=t=='sofa'?'#8a63d2':'#a5633f';r(K,0,-6,Wd,Ht+6);r(col,1,-5,Wd-2,4);r(col,1,0,Wd-2,Ht-1);r('rgba(255,255,255,.2)',1,0,Wd-2,1);break}
 case'table':case'tablet':{const cl=R.floor=='check'?'#fbf6ea':R.floor=='cafe'?'#e8d2b0':'#a5633f';r(K,0,-4,Wd,Ht+4);r(cl,1,-3,Wd-2,Ht-1);r('rgba(0,0,0,.15)',1,Ht-4,Wd-2,2);
  if(R.floor=='check'){r('#ef4d5e',Wd/2-1,-5,2,4);r('#f7c948',Wd/2-.5,-7,1,2)}else if(R.floor=='cafe'){r('#fbf6ea',Wd/2-2,-2,4,3)}else{r('#3f8fe0',4,-1,5,2);r('#ef4d5e',Wd-10,0,5,2)}break}
 case'plant':r('#a5633f',Wd/2-3,Ht-6,6,6);r('#2c8a56',Wd/2-6,-6,12,Ht);r('#62c462',Wd/2-4,-5,5,5);break;
 case'vend':r(K,0,-14,Wd,Ht+14);r('#ef4d5e',1,-13,Wd-2,Ht+12);r('#9fd8f2',2,-11,Wd-6,10);for(let j=0;j<3;j++)r('#f7c948',3,-9+j*3,Wd-8,1);r(K,2,Ht-6,Wd-6,3);break;
 case'case':{const has=hallBits>>o.i&1,e=EXHIBITS[o.i];r(K,-1,-15,Wd+2,Ht+15);r('#a5633f',0,Ht-5,Wd,5);r('#7a4a2a',0,Ht-1,Wd,1);r('#c9ecfb',0,-14,Wd,Ht+9);
  if(has){r(e.c,Wd/2-2,-7,4,6);r('rgba(255,255,255,.7)',Wd/2-1,-6,1,2);if(!calm&&(now*2+o.i|0)%5==0)r('#fbf6ea',Wd/2+2,-10,1,1)}else r('#9fb6c4',Wd/2-1,-5,2,2);
  r('rgba(255,255,255,.55)',1,-13,1,Ht+7);break}
 case'rug':r('#3f8fe0',0,0,Wd,Ht);r('#9fd8f2',2,2,Wd-4,1);r('#9fd8f2',2,Ht-3,Wd-4,1);break;
 case'dino':{const c1='#e8e2d0',c2='#a39b86';r('#5c5966',8,Ht-6,Wd-16,6);r('#8d8a96',8,Ht-6,Wd-16,1);for(let j=0;j<7;j++)r(c1,14+j*7,6,2,12);r(c1,12,4,Wd-30,4);r(c1,Wd-20,-14,4,20);r(c1,Wd-26,-20,14,7);r(K,Wd-22,-18,2,2);
  r(c1,4,8,10,3);r(c1,0,10,6,2);r(c2,18,18,3,Ht-22);r(c2,Wd-30,18,3,Ht-22);r(c1,16,Ht-8,7,2);r(c1,Wd-32,Ht-8,7,2);break}
 case'rope':r('#a5633f',0,-6,2,8);r('#a5633f',Wd-2,-6,2,8);r('#a5633f',Wd/2-1,-6,2,8);r('#ef4d5e',0,-5,Wd,2);break;
 case'plinth':r(K,0,-6,Wd,Ht+6);r('#fbf6ea',1,-5,Wd-2,Ht+4);r('#d9d6de',1,Ht-3,Wd-2,2);r(o.c,Wd/2-3,-13,6,8);r(o.c,Wd/2-2,-15,4,2);r('rgba(255,255,255,.4)',Wd/2-2,-12,1,5);break;
 case'globe':r('#a5633f',Wd/2-1,Ht-6,2,6);r('#a5633f',Wd/2-4,Ht-2,8,2);r('#3f8fe0',Wd/2-6,-4,12,12);r('#62c462',Wd/2-4,-2,4,3);r('#62c462',Wd/2+1,2,3,4);break;
 case'dance':for(let j=0;j*8<Wd;j++)for(let i=0;i*8<Ht;i++){const on=!calm&&(((now*4|0)+i*3+j*5)%7<2);r(on?['#ff5fd2','#5fe4ff','#f7c948'][(i+j)%3]:(i+j)%2?'#3a2a5a':'#2b2045',j*8,i*8,8,8)}break;
 case'books':{r(K,0,-22,Wd,Ht+22);r('#74402f',1,-21,Wd-2,Ht+20);const cols=['#ef4d5e','#3f8fe0','#62c462','#f7c948','#8a63d2','#e07a30'];for(let s=0;s<3;s++){r('#4a2a20',1,-21+s*10+8,Wd-2,2);for(let b=0;b*3<Wd-4;b++)r(cols[(b*7+s*3)%6],2+b*3,-21+s*10+1,2,7-(b%3==0?1:0))}break}
 case'mat':r('#2aa198',0,0,Wd,Ht);r('#5fc9bf',1,1,Wd-2,1);break;
 case'tread':{r(K,0,-6,Wd,Ht+6);r('#5c5966',1,-5,Wd-2,5);r('#2b2738',2,2,Wd-4,Ht-4);const m=calm?0:(now*30|0)%4;for(let j=m;j<Ht-4;j+=4)r('#3b3456',2,2+j,Wd-4,1);r('#ef4d5e',Wd/2-3,-4,6,2);break}
 case'rack':{r(K,0,-6,Wd,Ht+6);r('#9aa0aa',1,-5,Wd-2,Ht+4);for(let j=0;j*7<Wd-6;j++){r(K,3+j*7,-6,5,3);r('#5c5966',4+j*7,-5,3,1)}break}
 case'bag':{const sw=q.hitT&&now-q.hitT<.6&&!calm?Math.round(Math.sin((now-q.hitT)*20)*3*(1-(now-q.hitT)/.6)):0;r('#5c5966',Wd/2-.5,-28,1,14);r(K,Wd/2-5+sw,-15,10,Ht+13);r('#ef4d5e',Wd/2-4+sw,-14,8,Ht+11);r('rgba(255,255,255,.25)',Wd/2-4+sw,-14,2,Ht+11);break}
 case'water':r(K,0,-10,Wd,Ht+10);r('#d9d6de',1,-2,Wd-2,Ht);r('#9fd8f2',1,-9,Wd-2,7);r('#c9ecfb',2,-8,2,5);break;
 case'shelf':{r(K,0,-14,Wd,Ht+14);r('#a5633f',1,-13,Wd-2,Ht+12);const cols=['#ef4d5e','#62c462','#f7c948','#6db1f5','#f6a5c0'];for(let s=0;s<2;s++){r('#74402f',1,-13+s*9+7,Wd-2,1);for(let b=0;b*5<Wd-5;b++)r(cols[(b+s*2)%5],3+b*5,-13+s*9+2,3,5)}break}
 case'fridge':r(K,0,-14,Wd,Ht+14);r('#e8f7f4',1,-13,Wd-2,Ht+12);r('#9fd8f2',2,-11,Wd-4,Ht+4);for(let j=0;j<3;j++)r(['#62c462','#f7c948','#ef4d5e'][j],3+j*5,-9+j*4,3,3);break;
 case'basket':r(K,0,0,Wd,Ht);r('#f2b84b',1,1,Wd-2,Ht-2);r('#ef4d5e',2,-2,4,3);r('#62c462',Wd-6,-2,4,3);break;
 }}

// ---------- fun in town ----------
// Emotes, the "us" page in the memory book, holidays by the real calendar, opening hours, townsfolk popping into the
// buildings, the museum's hall of keepsakes, favours for the staff, and three games for two: a quiz at the cinema,
// a dance-off at the club and arm wrestling at the gym. All words and rectangles: no pictures, no sound files.

// Emotes: a bubble over your head for three seconds. Q (player 2: K) opens the list.
const EMOTES=['Heart','Music','!','?','Zzz','Ha ha','Hello'],EMO_KEY=['KeyQ','KeyK'];
function openEmote(k,w){pick={k,w,emo:1,opts:[...EMOTES.map((label,e)=>({e,label})),{e:-1,label:'Cancel'}],sel:G.p[w].emoL|0,title:'Show how you feel'};beep(560,.03);drawPick()}
function emote(w,e){const p=G.p[w];p.emoL=e;showEmote(w,e);guest()?send('c',p,18,e):tell('emo',w,e)}
function showEmote(w,e){const p=G.p[w];if(!p?.on||!(e>=0&&e<EMOTES.length))return;p.emo=e;p.emoT=now+3;beep([880,660,990,520,300,700,780][e],.05,0,.02)}
function drawEmote(x,y,e){x=Math.round(x);y=Math.round(y);const r=(c,a,b,w,h)=>{cx.fillStyle=c;cx.fillRect(x+a,y+b,w,h)},bw=e>=4?18:12;
 r('#1a1628',-bw/2-1,-13,bw+2,12);r('#fbf6ea',-bw/2,-12,bw,10);r('#1a1628',-1,-1,3,2);r('#fbf6ea',0,-2,1,2);
 if(e==0)heart(x-3,y-10,'#ef5d78');
 else if(e==1){r('#3b3456',0,-10,1,6);r('#3b3456',1,-10,3,1);r('#3b3456',-2,-6,3,2)}
 else{cx.fillStyle=['','','#ef4d5e','#3b5ba5','#6db1f5','#e07a30','#2c8a56'][e];cx.font='600 8px "Pixelify Sans",monospace';cx.textAlign='center';cx.textBaseline='middle';
  cx.fillText(['','','!','?','Zz','ha!','hi!'][e],x,y-7);cx.textAlign='left';cx.textBaseline='alphabetic'}}

// The "us" page: what each pair of players has done together, kept by the island's own device.
// G.us: {'0-1':{d: the day it started, c:{hug: 3, ...}, q: best quiz score}}
const US=[['hug','hug','hugs'],['kiss','kiss','kisses'],['hands','time holding hands','times holding hands'],['meal','meal shared','meals shared'],['sleep','night side by side','nights side by side'],
 ['dance','dance','dances'],['sit','cosy sit','cosy sits'],['bath','bath together','baths together'],['fire','evening by the fire','evenings by the fire'],['kite','kite flown together','kites flown together'],
 ['wish','wish on a star','wishes on a star'],['gift','gift','gifts'],['quiz','quiz','quizzes'],['danceoff','dance-off','dance-offs'],['arm','arm wrestle','arm wrestles'],['ride','ride together','rides together'],['spank','cheeky spank','cheeky spanks']];
const LOVE_TITLES=[[0,'Just met'],[5,'Friends'],[KISS_AT,'Sweethearts'],[40,'Head over heels'],[SLEEP_AT,'Soulmates'],[250,'Two halves of one heart'],[500,'Forever and always']];
const titleOf=n=>LOVE_TITLES.filter(t=>n>=t[0]).at(-1)[1];
function usAdd(a,b,what){if(guest()||a==b||!(a>=0&&b>=0)||!what)return;const u=G.us[pairKey(a,b)]??={d:G.day,c:{},q:0};u.c[what]=(u.c[what]|0)+1;jobDo(Math.min(a,b),what=='bath'?'sit':what);return u}
const okUs=v=>{const o={};if(v&&typeof v=='object'&&!Array.isArray(v))for(const k in v){const e=v[k];if(!/^[0-3]-[0-3]$/.test(k)||!e||typeof e!='object')continue;const c={};
 if(e.c&&typeof e.c=='object')for(const n in e.c)if(/^[a-z0-9]{1,10}$/.test(n)&&num_(e.c[n],0,1e7)&&Object.keys(c).length<40)c[n]=e.c[n]|0;
 o[k]={d:num_(e.d,1,1e7)?e.d|0:1,c,q:num_(e.q,0,6)?e.q|0:0}}return o};
function showUs(){const box=$('us');if(!box)return;const keys=[...new Set([...Object.keys(G.us||{}),...Object.keys(G.love).filter(k=>G.love[k]>0)])].sort();
 box.replaceChildren(...keys.map(k=>{const[a,b]=k.split('-').map(Number),u=G.us?.[k]||{d:G.day,c:{},q:0},n=G.love[k]|0,div=document.createElement('div'),h=document.createElement('b'),p=document.createElement('p');
  h.textContent='Player '+(a+1)+' and player '+(b+1)+': '+titleOf(n)+' ('+n+' love)';
  const done=US.filter(([id])=>u.c[id]).map(([id,one,many])=>u.c[id]+' '+(u.c[id]==1?one:many)),fav=BLD.map((R,j)=>[u.c['r'+j]|0,j]).sort((x,y)=>y[0]-x[0])[0],days=Math.max(1,G.day-u.d+1);
  p.textContent='Together since day '+u.d+' ('+days+(days==1?' day':' days')+').'+(done.length?' '+done.join(', ')+'.':'')+(fav[0]?' Favourite place: the '+BLD[fav[1]].name.toLowerCase()+'.':'')+(u.q?' Best quiz: '+u.q+' of 6.':'')+kidLine(a,b);
  div.append(h,p);return div}));box.hidden=!keys.length}

// Holidays, by this computer's own calendar: Christmas, New Year, Valentine's Day, Halloween, and the island's birthday
// (the date it was first played). The town strings lights on the buildings, townsfolk say so, and some days have extras.
const HOLIDAYS=[
 {n:'Christmas',at:['12-24','12-25','12-26'],c:['#ef4d5e','#62c462','#f7c948','#fbf6ea'],snow:1,hi:'Merry Christmas! The whole town has strung up lights, and there is snow in the air.',
  say:['Merry Christmas! I wrapped a stone for you. It is just a stone.','Snow at Christmas! On this island! Someone up there likes us.','I hung lights on the cinema. And the hospital. And the cat.','Christmas is better with someone to share it with. Go and find them.']},
 {n:'New Year',at:['12-31','01-01'],c:['#f7c948','#fbf6ea','#6db1f5'],fire:1,hi:'Happy New Year! Fireworks over the town tonight.',
  say:['Happy New Year! My resolution: more lamps.','Fireworks tonight! Look up when it gets dark.','A new year, and a whole island of colour to go.','Who will you be standing next to when the fireworks go off?']},
 {n:'Valentine\'s Day',at:['02-14'],c:['#ef5d78','#f6a5c0','#fbf6ea'],love:1,hi:'Happy Valentine\'s Day! Holding hands, hugs and kisses count double today.',
  say:['Happy Valentine\'s Day! Hugs count double today. I read it somewhere.','Hold hands on the pier at sunset. It is the law today.','I left a flower on every doorstep. Do not tell anyone.','Love is in the air. So is pollen. Mostly love.']},
 {n:'Halloween',at:['10-31'],c:['#e07a30','#8a63d2','#62c462'],hi:'Happy Halloween! The night creatures are wearing costumes. Probably.',
  say:['Happy Halloween! I am dressed as a ghost. This is my normal face.','The moths are extra spooky tonight. Bring crops.','I carved a turnip. It looks like Bram.','Trick or treat? I will take a crop.']}];
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
let holNow=null,holKey='',holAt=-1;
function holiday(){const m=Date.now()/6e4|0;if(m==holAt)return holNow;holAt=m;const d=new Date(),md=ymd(d).slice(5);holNow=HOLIDAYS.find(h=>h.at.includes(md))||null;
 if(!holNow&&G?.born?.slice(5)==md&&+G.born.slice(0,4)<d.getFullYear()){const y=d.getFullYear()-G.born.slice(0,4),ys=y+(y==1?' year':' years');
  holNow={n:'The island\'s birthday',c:['#f7c948','#ef5d78','#6db1f5','#62c462'],fire:1,hi:'Happy birthday to the island! '+ys+' since you first landed here. Fireworks tonight.',say:['It is the island\'s birthday! '+ys+' old today.','Happy island birthday! I baked a cake. It is grey, but it is a cake.']}}
 holKey=holNow?holNow.n+d.getFullYear():'';return holNow}
function holidayHello(){const h=holiday();if(!h||!started||G.hol==holKey)return;G.hol=holKey;talk(h.n,h.hi);moment(null,h.n+' on the island.');save()}
// A string of little bulbs along a building's front.
function bulbs(c,X,Wp,y,h){c.fillStyle='#1a1628';c.fillRect(X+2,y-1,Wp-4,1);for(let x=X+3,j=0;x<X+Wp-3;x+=6,j++){c.fillStyle=calm||((now*2|0)+j)%4?h.c[j%h.c.length]:'#3b3456';c.fillRect(x,y+(j&1),2,2)}}
function fireworks(){for(let j=0;j<3;j++){const q=now*.45+j/3,c=q%1,id=Math.floor(q),x=40+(id*97+j*131)%(VW-80),y=30+(id*53+j*37)%80,col=['#f7c948','#ef5d78','#6db1f5','#62c462','#fbf6ea'][(id+j)%5];
 if(c<.25){cx.fillStyle='#fbf6ea';cx.fillRect(x,Math.round(y+(1-c/.25)*(VH-y)),1,3);continue}
 const r=(c-.25)*40;cx.globalAlpha=1-(c-.25)/.75;cx.fillStyle=col;for(let k=0;k<12;k++){const t=k/12*6.283;cx.fillRect(Math.round(x+Math.cos(t)*r),Math.round(y+Math.sin(t)*r+(c-.25)*10),2,2)}cx.globalAlpha=1}}
function holidaySnow(){cx.fillStyle='#fbf6ea';for(let j=0;j<30;j++){const y=((j*61+now*(10+j%4*4))%250)-5,x=(j*89+Math.sin(now*1.1+j)*7+390)%390;cx.fillRect(x|0,y|0,j%3?1:2,j%3?1:2)}}

// Opening hours, by the island clock. The hospital never shuts; the club opens at dusk (as before).
const hourNow=()=>(6+G.t/DAY*24)%24;
// The island's clock, in 10-minute steps, written the way this computer writes the time (12 or 24 hours).
const ISLE_FMT=new Intl.DateTimeFormat([],{hour:'2-digit',minute:'2-digit'}),isleStep=()=>Math.floor(hourNow()*6)%144;let isleWas=-1;
const isleTime=()=>{const m=isleStep()*10;return ISLE_FMT.format(new Date(2000,0,1,m/60|0,m%60))};
const clockText=()=>(LV==0?SEASONS[season()]+', day ':'Day ')+G.day+' · '+isleTime()+(isNight()?', night':G.t>=DUSK&&G.t<NIGHT?', dusk':'')+(clockRate()<1?', time slowed':'');
const amPm=h=>h%24==0?'midnight':h==12?'noon':(h%12||12)+(h<12?'am':'pm');
const HOURS={9:[8,16],1:[9,18],2:[12,24],4:[11,23],5:[8,20],6:[6,22],7:[8,20],8:[6,18]};for(const k in HOURS)BLD[k].open=HOURS[k];
function bldOpen(R){if(R.night)return clubOpen();if(!R.open)return true;const h=hourNow(),[a,b]=R.open;return b>a?h>=a&&h<b:h>=a||h<b}
const openText=R=>R.night?'from dusk till sunrise':R.open?'from '+amPm(R.open[0])+' till '+amPm(R.open[1]):'day and night';

// Townsfolk pop into the buildings now and then: the café in the morning, the museum or the shop by day, the cinema
// in the evening. Outside they are not drawn while they are in; inside, they sit on a free seat or stand about.
const VISIT_HOURS=[[6,11,[8,6,7,5]],[11,17,[4,1,5,7,8,6]],[17,21,[2,4,8]]];
const STAND={6:[[6.6,3.9],[2.7,5.5]],7:[[3.6,3.9],[8.2,4.3]]};
function goBld(f){const h=hourNow(),slot=VISIT_HOURS.find(s=>h>=s[0]&&h<s[1]);if(!slot)return false;
 const ks=slot[2].filter(k=>{const b=bldOf(k);return b&&bldOpen(BLD[k])&&town.filter(q=>q.bi==k||q.goB==k).length<2});if(!ks.length)return false;
 const k=ks[rnd(ks.length)],d=doorOf_(bldOf(k))+W;if(d>=N||tileOf(f)==d)return false;const p=pathFind(tileOf(f),j=>j==d);if(!p||p.length>60)return false;f.goB=k;follow(f,p);return true}
function intoBld(f){const k=f.goB,b=bldOf(k);f.goB=-1;if(!b||!bldOpen(BLD[k]))return;const d=doorOf_(b)+W;if(Math.hypot(cx8(d)-f.x,cy8(d)-f.y)>20)return;
 f.bi=k;f.inT=25+Math.random()*25;f.walk=false;f.vn=null;moment('tvb'+k,TOWNSFOLK[f.k].name+' was the first townsperson to visit the '+BLD[k].name.toLowerCase()+'.')}
// The townsfolk inside building k, each with a spot: free seats first, then standing spots.
function visitors(k){if(k<0)return[];const vs=town.filter(f=>f.bi==k);if(!vs.length)return[];vs.sort((a,b)=>a.id-b.id);const R=BLD[k],seats=R.props.filter(q=>q.sx!=null&&!q.npc),st=STAND[k]||[];
 return vs.map((f,j)=>{let n=f.vn;if(!n||n.k!=k||n.j!=j){const P_=TOWNSFOLK[f.k],q=seats.length?seats[Math.floor((j+.5)*seats.length/2)%seats.length]:null,s=st[j%Math.max(1,st.length)]||[R.w/2+j,R.d/2];
  n=f.vn=q?{k,j,X:q.sx,Y:q.sy,sit:1,seat:q}:{k,j,X:s[0]*T,Y:s[1]*T,dir:1};Object.assign(n,{n:P_.name,hair:P_.hair,shirt:P_.shirt,f,x:f.k})}return n})}

// The museum's hall: eight glass cases along the front, filled as the island's story goes on. Six keepsakes from the
// guardians, one from the first kiss, one from the first night side by side. Worked out by the island's own device.
const EXHIBITS=[...BOSSES.map((b,lv)=>({c:['#62c462','#3f8fe0','#2c8a56','#f2b84b','#9fd8f2','#fbf6ea'][lv],
  t:'A keepsake from '+b.name+', calm at last, left behind on the '+LEVELS[lv].name+'. It still hums a little.',how:'Calm the guardian of the '+LEVELS[lv].name+'.'})),
 {c:'#ef5d78',t:'A pressed flower, from the day of the first kiss on the island.',how:'A first kiss.'},
 {c:'#f6a5c0',t:'A little pillow, from the first night two people fell asleep side by side.',how:'Fall asleep side by side.'}];
[[.25,0],[1.15,1],[2.05,2],[2.95,3],[9.35,4],[10.25,5],[11.15,6],[12.05,7]].forEach(([x,i])=>{const q=['case',x,6,.75,.7,{use:'case',i}];q.X=q[1]*T;q.Y=q[2]*T;q.Wd=q[3]*T;q.Ht=q[4]*T;q.o=q[5];BLD[1].props.push(q)});
// A guardian counts once its island is done, wherever you are now: the last one has no next island to raise G.top.
function museumBits(){let m=0;for(let lv=0;lv<BOSSES.length;lv++)if(G.top>lv||G.lvl==lv&&G.won||G.seen?.['lvl'+lv]||G.maps?.[lv]?.won)m|=1<<lv;for(const k in G.seen){if(/^k\d-\d$/.test(k))m|=64;if(/^s\d-\d$/.test(k))m|=128}return m}
let hallBits=0;const hallHas=j=>((guest()?G.mu|0:museumBits())>>j)&1;

// Favours: one member of staff in each building needs something, once a day.
// [who, what, how many, what for, what you get, how many, thank you]
const FAVOURS=[['Nurse Ada','wood',4,'for a new bed frame','seed',4,'Lovely! The new bed is made up already. Have some seeds from the garden out back.'],
 ['Mira the guide','stone',4,'for a new plinth','wood',5,'A new plinth! Now I need something to put on it. Here, take this wood, it was holding up the old one.'],
 ['Rex the usher','food',2,'for the popcorn machine','stone',4,'The machine is popping again! The stones are from the car park. We do not have a car park.'],
 ['Kit','seed',2,'for a little mint in the drinks','wood',4,'Minty fizz, coming up. Take this wood, the old bar stools will not miss it.'],
 ['Leo the waiter','food',3,'for tonight\'s soup','stone',3,'Chef Rosa says thank you. Loudly. From the kitchen. Here are some stones from the garden wall.'],
 ['Pell the librarian','wood',3,'for a new shelf','seed',3,'Shh. Thank you. Shh. These seeds were pressed in an old book.'],
 ['Coach Max','food',2,'for my after-workout snack','stone',4,'Fuel! Thanks. Take these, I use them as weights.'],
 ['Hal the shopkeeper','stone',3,'to fix the front step','wood',4,'Nobody will trip on the way in now. Have some wood, on the house.'],
 ['Fern the barista','seed',2,'for coffee beans. Well, seeds. Do not tell anyone','food',2,'Fresh brew! Here, two crops from the garden. They grow better with coffee grounds.'],
 ['Miss Oak','wood',3,'for new pencils','seed',3,'Pencils for everyone! The class grew these seeds on the windowsill. Take some.']];
const RES_NAME={wood:'wood',stone:'stone',seed:'seeds',food:'crops',coin:'coins',egg:'eggs',milk:'milk',wool:'wool',apple:'apples',honey:'honey'};
function favour(w,k){const p=G.p[w],f=FAVOURS[k];if(!f||p.bi!=k)return;if(G.fav?.d!=G.day)G.fav={d:G.day,m:0};
 if(G.fav.m>>k&1){talk(f[0],'You already helped me today. Thank you again! Come back tomorrow.',w);return}
 if(G.inv[f[1]]<f[2]){talk(f[0],'Could you bring me '+f[2]+' '+RES_NAME[f[1]]+' '+f[3]+'? You have '+G.inv[f[1]]+'.',w);return}
 G.inv[f[1]]-=f[2];G.inv[f[4]]+=f[5];G.fav.m|=1<<k;tune([523,659,784]);talk(f[0],f[6]+' (+'+f[5]+' '+RES_NAME[f[4]]+')',w);
 moment('fav'+k,'Player '+(w+1)+' helped '+f[0]+' at the '+BLD[k].name.toLowerCase()+'.');hud();save()}

// The three games. On the island's own device, game is the one going on (one at a time). Every device keeps its own
// dance or arm-wrestling state for the players at its keyboard, and sends their scores to the island's device.
// The couple's quiz. The full list (over a thousand) is in quiz.txt, one line each: the question for the one answering,
// the same question for the one guessing, and four answers, split by |. Its first lines are these, in this order, so a
// question number means the same on every device. It is fetched when a quiz starts, so it costs nothing until then;
// these few are the fallback if it cannot be. An answer of "Me" or "You" is shown to the one guessing as a player.
let QUIZ=[
 ['What is your favourite season?','What is their favourite season?',['Spring','Summer','Autumn','Winter']],
 ['What is your idea of a perfect date?','What is their idea of a perfect date?',['A picnic on a rug','Dancing at the club','A film, side by side','Stargazing']],
 ['What do you most like to build?','What do they most like to build?',['Houses','Gardens','Roads','Furniture']],
 ['What time of day do you like best?','What time of day do they like best?',['Early morning','Midday','Sunset','The middle of the night']],
 ['What is your comfort food?','What is their comfort food?',['Soup','Fish','Cake','Hot cocoa']],
 ['What scares you most?','What scares them most?',['The dark','Deep water','Night creatures','Nothing at all']],
 ['Where is your dream home?','Where is their dream home?',['By the sea','In the woods','In the middle of town','On a boat']],
 ['What weather do you love?','What weather do they love?',['Sunshine','Rain on the roof','Snow','A windy day']],
 ['Which superpower would you pick?','Which superpower would they pick?',['Flying','Being invisible','Talking to animals','Time travel']],
 ['How are you in the mornings?','How are they in the mornings?',['Up with the sun','Five more minutes','Nothing before coffee','A night owl']],
 ['What is your favourite colour?','What is their favourite colour?',['Red','Blue','Green','Gold']],
 ['What would you take to a desert island?','What would they take to a desert island?',['A good book','A fishing rod','A guitar','The person next to me']]];
let quizGot=0;
const quizQ=i=>{const e=QUIZ[i];if(typeof e!='string')return e;const p=e.split('|');return[p[0],p[1],p.slice(2)]};
// Starts the fetch, and says whether it is over (with the full list, or with the fallback if it failed).
function quizLoad(){if(quizGot)return quizGot>1;quizGot=1;
 fetch('quiz.txt').then(r=>r.ok?r.text():'').then(t=>{const a=t.split('\n').filter(l=>l);if(a.length>=QUIZ.length&&a.length<4096&&a.every(l=>/^[^|]+(\|[^|]+){5}$/.test(l)))QUIZ=a}).catch(()=>{}).finally(()=>{quizGot=2});
 return false}
const DANCE_N=24,ARM_T=12,ARM_WIN=15;
let game=null,dance=null,arm=null,quizLast=null,quizLastT=0,funT=0,armT=0;
function funCozy(w,a,b){if(a==18){showEmote(w,b);tell('emo',w,b);return}if(a==19){quizAnswer(w,b);return}if(a==20){funStart(w,b>>2,b&3);return}if(a==21)funScore(w,b)}
function funStart(w,kind,o){const p=G.p[w],q=G.p[o],host=['Rex the usher','DJ Vee','Coach Max'][kind];if(!p?.on||!host)return;
 if(game){talk(host,'Hang on, there is a game going on already. Wait for it to finish.',w);return}
 if(kind==0){if(p.bi!=2||!q?.on||q.bi!=2||o==w)return;if(!quizLoad()){setTimeout(()=>funStart(w,kind,o),250);return}const qs=[];while(qs.length<6){const i=rnd(QUIZ.length);if(!qs.includes(i))qs.push(i)}
  game={kind,k:2,a:w,b:o,qs,i:0,ph:0,ans:-1,n:0,wait:1.5};const t='The couple\'s quiz! Six questions. One of you answers about yourself, then the other guesses. A match is worth 2 love.';talk(host,t,w);if(!mine.includes(o)||!mine.includes(w))talk(host,t,o);return}
 if(kind==1){if(p.bi!=3)return;const ps=[0,1,2,3].filter(j=>G.p[j].on&&G.p[j].bi==3);game={kind,k:3,ps,seed:1+rnd(60000),sc:{},end:now+22};danceBegin(game.seed,ps);tell('dance',game.seed,ps.reduce((m,j)=>m|1<<j,0));return}
 if(kind==2){if(p.bi!=6||!q?.on||q.bi!=6||o==w)return;game={kind,k:6,a:w,b:o,ca:0,cb:0,t0:now+3,end:now+3+ARM_T,sync:0};armBegin(w,o);tell('arm0',w,o)}}
function funScore(w,v){const g=game;if(!g)return;if(g.kind==1&&g.ps.includes(w))g.sc[w]=Math.min(DANCE_N*2,v|0);if(g.kind==2){if(w==g.a)g.ca=v|0;if(w==g.b)g.cb=v|0}}
// Tell the players in a game something, once on each device.
function funSay(who,text,ps){let here=false;for(const w of new Set(ps)){if(mine.includes(w)){if(here)continue;here=true}talk(who,text,w)}}
function funOver(text,who,ps){if(text)funSay(who,text,ps);game=null;gameOff();tell('gameoff')}
function gameOff(){dance=null;arm=null;quizLast=null;if(pick?.quiz)closePick()}
// The quiz: question i is about player a when i is even, b when odd. They answer first; then the other guesses.
function quizAsk(){const g=game,s=g.i%2?g.b:g.a,who=g.ph==0?s:s==g.a?g.b:g.a;quizOpen(who,g.qs[g.i],s,g.ph,g.i);if(!mine.includes(who))tell('quiz',who,g.qs[g.i],s,g.ph,g.i)}
function quizOpen(w,qid,s,ph,i){if(!mine.includes(w)||!G.p[w]?.on)return;if(!QUIZ[qid]&&!quizLoad()){setTimeout(()=>quizOpen(w,qid,s,ph,i),250);return}quizLast=[w,qid,s,ph,i];quizLastT=now;
 const Q=quizQ(qid)||['This question did not load.','This question did not load.',[]],as=t=>w==s?t:t=='Me'?'Player '+(s+1):t=='You'?'Player '+(w+1)+' (you)':t;
 pick={k:Math.max(0,mine.indexOf(w)),w,to:s,quiz:1,opts:[...Q[2].map((label,j)=>({j,label:as(label)})),{j:9,label:'Stop the quiz'}],sel:0,title:'Question '+(i+1)+' of 6. '+(ph==0?Q[0]:'Player '+(s+1)+': '+Q[1])};beep(560,.03);drawPick();
 hint(ph==0?'Answer about yourself. Your answer stays hidden until the other player guesses.':'Guess what player '+(s+1)+' said.')}
function quizAnswer(w,j){const g=game;if(!g||g.kind!=0)return;if(j==9){if(w==g.a||w==g.b)funOver('The quiz is off. Player '+(w+1)+' stopped it.','Rex the usher',[g.a,g.b]);return}
 if(g.wait>0)return;const s=g.i%2?g.b:g.a,o=s==g.a?g.b:g.a,who=g.ph==0?s:o,Q=quizQ(g.qs[g.i]);if(w!=who||!Q?.[2][j])return;
 if(g.ph==0){g.ans=j;g.ph=1;quizAsk();if(!mine.includes(o)||!mine.includes(s))talk('Quiz','Player '+(o+1)+' is guessing...',s);return}
 const hit=j==g.ans;if(hit){g.n++;G.love[pairKey(g.a,g.b)]=loveOf(g.a,g.b)+2;showLove(g.a,g.b,3,2);tell('love',g.a,g.b,3,2);hud()}
 funSay('Quiz','Player '+(s+1)+' said "'+Q[2][g.ans]+'". Player '+(o+1)+' guessed "'+Q[2][j]+'". '+(hit?'A match! +2 love.':'Not quite!'),[g.a,g.b]);
 g.i++;g.ph=0;g.ans=-1;
 if(g.i<6){g.wait=3.5;return}
 const n=g.n,u=usAdd(g.a,g.b,'quiz');if(u)u.q=Math.max(u.q|0,n);
 moment('quiz'+pairKey(g.a,g.b),'Player '+(g.a+1)+' and player '+(g.b+1)+' played the couple\'s quiz at the cinema, and matched '+n+' of 6.');
 const end=n==6?'Six out of six! You two know each other inside out.':n>=4?n+' out of 6. You really know each other.':n>=2?n+' out of 6. Plenty still to find out!':n+' out of 6. Time for some long talks.';
 g.end=end;g.wait=3.5}
// The dance-off: the same 24 arrows for everyone, from one seed. Press each as it reaches the line.
function danceNotes(seed){let s=seed%2147483646+1;const r=()=>(s=s*16807%2147483647)/2147483647,out=[];let t=1;for(let j=0;j<DANCE_N;j++){t+=j%8==7?.9:.45+(r()<.3?.15:0);out.push({t,d:r()*4|0})}return out}
function danceBegin(seed,ps){const me=ps.filter(w=>mine.includes(w)&&G.p[w]?.on&&G.p[w].bi==3);dance={t0:now+3,notes:danceNotes(seed),me,hit:{},sc:{},fb:{},sent:false};
 for(const w of me){dance.hit[w]=new Uint8Array(DANCE_N);dance.sc[w]=0;G.p[w].pose=4;G.p[w].walk=false}if(me.length)hint('Dance-off! Press each arrow just as it reaches the line at the top.')}
function danceHit(w,d){const t=now-dance.t0;let best=-1,bd=.2;dance.notes.forEach((n,j)=>{if(n.d==d&&!dance.hit[w][j]&&Math.abs(n.t-t)<bd){bd=Math.abs(n.t-t);best=j}});
 if(best<0){dance.fb[w]={t:now,s:'Miss',c:'#8d8a96'};beep(150,.03);return}dance.hit[w][best]=1;const pts=bd<.08?2:1;dance.sc[w]+=pts;
 dance.fb[w]={t:now,s:pts==2?'Perfect!':'Good',c:pts==2?'#f7c948':'#62c462'};beep([523,587,659,784][d],.05)}
function danceResults(){const g=game,ps=g.ps.filter(w=>g.sc[w]!=null),max=DANCE_N*2;if(!ps.length){funOver('Nobody finished the dance-off. Next time!','DJ Vee',g.ps);return}
 ps.sort((x,y)=>g.sc[y]-g.sc[x]);let text;
 if(ps.length==1){const s=g.sc[ps[0]];text='Player '+(ps[0]+1)+' scored '+s+' out of '+max+'. '+(s>=max*.8?'You are a natural!':s>=max/2?'Nice moves!':'Not bad! Go again?')}
 else{const top=g.sc[ps[0]],tie=ps.filter(w=>g.sc[w]==top).length>1;text=(tie?'A tie at the top!':'Player '+(ps[0]+1)+' wins the dance-off!')+' '+ps.map(w=>'Player '+(w+1)+': '+g.sc[w]).join(', ')+'.';
  for(let x=0;x<ps.length;x++)for(let y=x+1;y<ps.length;y++){const a=ps[x],b=ps[y];G.love[pairKey(a,b)]=loveOf(a,b)+2;showLove(a,b,12,2);tell('love',a,b,12,2);usAdd(a,b,'danceoff');
   moment('do'+pairKey(a,b),'Player '+(a+1)+' and player '+(b+1)+' had a dance-off at the club.'+(tie?' It was a tie.':' Player '+(ps[0]+1)+' won.'))}hud()}
 funOver(text,'DJ Vee',g.ps)}
// Arm wrestling: mash hit. Each press pulls the marker your way; 15 ahead wins, or whoever is ahead after 12 seconds.
function armBegin(a,b){arm={a,b,t0:now+3,c:{[a]:0,[b]:0},last:{}};if(mine.includes(a)||mine.includes(b))hint('Arm wrestling! When it says GO, press hit as fast as you can.')}
const funBusy=w=>!!(dance&&!dance.sent&&dance.me.includes(w)||arm&&(arm.a==w||arm.b==w));
// Keys during a game: the dancers' arrows, the wrestlers' hit. Returns true if the key was used up.
function funKey(k,w,code){
 if(dance&&!dance.sent){const dw=dance.me.includes(w)?w:dance.me.length==1&&!G.p[w]?.on?dance.me[0]:-1;if(dw>=0){if(code in MOVE[k]&&now>=dance.t0-.3)danceHit(dw,MOVE[k][code]);return true}}
 if(arm&&(arm.a==w||arm.b==w)&&mine.includes(w)){if((code in ACT[k]||code==LOVE_KEY[k])&&now>=arm.t0&&now<arm.t0+ARM_T){arm.c[w]++;beep(180+arm.c[w]%6*30,.02,0,.02)}return true}
 return false}
function funTick(dt){
 if(dance&&!dance.sent&&now-dance.t0>dance.notes[DANCE_N-1].t+1.2){dance.sent=true;for(const w of dance.me){const s=Math.min(255,dance.sc[w]);guest()?send('c',G.p[w],21,s):funScore(w,s)}}
 if(arm&&(armT-=dt)<=0){armT=.15;for(const w of[arm.a,arm.b])if(mine.includes(w)&&arm.c[w]!==arm.last[w]){arm.last[w]=arm.c[w];guest()?send('c',G.p[w],21,arm.c[w]&255):funScore(w,arm.c[w])}}
 if(quizLast&&!pick&&now-quizLastT>2)quizOpen(...quizLast);
 if(guest())return;
 if((funT+=dt)>=1){funT=0;holidayHello();if(!B)bossCheck();for(const k in band)if(!G.p.some(p=>p.on&&p.bi==+k))delete band[k]}
 const g=game;if(!g)return;
 if(g.kind==0){const A=G.p[g.a],Bq=G.p[g.b];if(!A.on||!Bq.on||A.bi!=2||Bq.bi!=2){funOver('The quiz is off: someone left the cinema.','Rex the usher',[g.a,g.b]);return}if(g.wait>0&&(g.wait-=dt)<=0){if(g.i>=6)funOver('Final score: '+g.end,'Rex the usher',[g.a,g.b]);else quizAsk()}}
 if(g.kind==1&&(g.ps.every(w=>g.sc[w]!=null||!G.p[w].on||G.p[w].bi!=3)||now>g.end))danceResults();
 if(g.kind==2){const A=G.p[g.a],Bq=G.p[g.b];if(!A.on||!Bq.on||A.bi!=6||Bq.bi!=6){funOver('No winner: someone walked off.','Coach Max',[g.a,g.b]);return}
  if(arm){if(!mine.includes(g.a))arm.c[g.a]=g.ca;if(!mine.includes(g.b))arm.c[g.b]=g.cb}
  if((g.sync-=dt)<=0){g.sync=.2;tell('arm',g.ca,g.cb)}
  const d=g.ca-g.cb;if(now>=g.t0&&(Math.abs(d)>=ARM_WIN||now>=g.end)){const win=d>0?g.a:d<0?g.b:-1;G.love[pairKey(g.a,g.b)]=loveOf(g.a,g.b)+2;showLove(g.a,g.b,3,2);tell('love',g.a,g.b,3,2);usAdd(g.a,g.b,'arm');
   moment('arm'+pairKey(g.a,g.b),'Player '+(g.a+1)+' and player '+(g.b+1)+' arm wrestled at the gym.'+(win>=0?' Player '+(win+1)+' won.':' It was a draw.'));hud();
   funOver((win>=0?'Player '+(win+1)+' wins, '+Math.max(g.ca,g.cb)+' to '+Math.min(g.ca,g.cb)+'!':'A draw! Equally strong.')+' Good sports, both of you: +2 love.','Coach Max',[g.a,g.b])}}}
// What the island's device tells everyone about the games and emotes.
function funEvent(e){const k=e[0];if(k=='ph'){if(num_(e[1],0,3))phoneShow(e[1]|0,String(e[2]).slice(0,140));return}if(k=='kidhug'){if(num(e[1],0,W*T)&&num(e[2],0,H*T))kidHeart(e[1],e[2]);return}
 if(k=='emo'&&num_(e[1],0,3)&&!mine.includes(e[1]))showEmote(e[1],e[2]|0);
 if(k=='quiz'&&e[1]==net.slot&&Number.isInteger(e[2])&&e[2]>=0&&e[2]<4096&&num_(e[3],0,3)&&num_(e[5],0,5))quizOpen(e[1],e[2],e[3],e[4]?1:0,e[5]);
 if(k=='dance'&&num_(e[1],1,1e6)&&num_(e[2],0,15))danceBegin(e[1],[0,1,2,3].filter(j=>e[2]>>j&1));
 if(k=='arm0'&&num_(e[1],0,3)&&num_(e[2],0,3)&&e[1]!=e[2])armBegin(e[1],e[2]);
 if(k=='arm'&&arm&&num_(e[1],0,1e4)&&num_(e[2],0,1e4)){if(!mine.includes(arm.a))arm.c[arm.a]=e[1];if(!mine.includes(arm.b))arm.c[arm.b]=e[2]}
 if(k=='gameoff')gameOff()}
// An arrow for the dance-off: a little triangle pointing down (0), up (1), left (2) or right (3).
function arrow(x,y,d,c){cx.fillStyle=c;for(let i=0;i<4;i++){const s=1+i*2;if(d==1)cx.fillRect(x-i,y-3+i,s,1);else if(d==0)cx.fillRect(x-i,y+3-i,s,1);else if(d==2)cx.fillRect(x-3+i,y-i,1,s);else cx.fillRect(x+3-i,y-i,1,s)}
 if(d<2)cx.fillRect(x-1,d==1?y+1:y-3,3,3);else cx.fillRect(d==2?x+1:x-3,y-1,3,3)}
// The games over the room: the dance lanes for the players here, and the arm-wrestling bar for everyone in the gym.
function funDraw(k){const F='600 8px "Pixelify Sans",monospace',txt=(s,x,y,c)=>{cx.fillStyle=c;cx.font=F;cx.textAlign='center';cx.fillText(s,x,y);cx.textAlign='left'};
 if(k==3&&dance&&dance.me.length){const t=now-dance.t0,LW=13,PW=LW*4+6,n=dance.me.length,x0=Math.round(VW/2-(n*PW+(n-1)*10)/2),top=30,HH=150,ty=top+18,LANES=[2,0,1,3],COL=['#6db1f5','#62c462','#ef5d78','#f7c948'];
  dance.me.forEach((w,j)=>{const x=x0+j*(PW+10);cx.fillStyle='rgba(11,9,20,.85)';cx.fillRect(x,top,PW,HH);cx.fillStyle=PC[w];cx.fillRect(x,top,PW,2);
   LANES.forEach((d,l)=>arrow(x+3+l*LW+6,ty,d,'#5c5966'));
   dance.notes.forEach((nt,i)=>{if(dance.hit[w][i])return;const y=Math.round(ty+(nt.t-t)*55);if(y<top+4||y>top+HH-14)return;const l=LANES.indexOf(nt.d);arrow(x+3+l*LW+6,y,nt.d,nt.t<t-.2?'#3b3456':COL[nt.d])});
   const fb=dance.fb[w];if(fb&&now-fb.t<.45)txt(fb.s,x+PW/2,ty+16,fb.c);
   txt('P'+(w+1)+'  '+dance.sc[w],x+PW/2,top+HH-4,'#fbf6ea');if(t<0)txt(Math.ceil(-t)+'',x+PW/2,top+70,'#fbf6ea');else if(t<.6)txt('GO!',x+PW/2,top+70,'#f7c948')});
  txt('DANCE-OFF',VW/2,top-3,'#ff7fe0')}
 if(k==6&&arm){const ca=arm.c[arm.a]|0,cb=arm.c[arm.b]|0,f=Math.max(-1,Math.min(1,(ca-cb)/ARM_WIN)),x=VW/2,y=44,BWd=170,t=now-arm.t0;
  cx.fillStyle='rgba(11,9,20,.85)';cx.fillRect(x-BWd/2-10,y-16,BWd+20,50);cx.fillStyle=PC[arm.b];cx.fillRect(x-BWd/2,y,BWd/2,8);cx.fillStyle=PC[arm.a];cx.fillRect(x,y,BWd/2,8);// player a pulls right, b left
  cx.fillStyle='#fbf6ea';cx.fillRect(Math.round(x+f*BWd/2)-2,y-3,4,14);
  txt('ARM WRESTLING',x,y-6,'#f2b84b');txt('P'+(arm.a+1)+' '+ca,x+BWd/2-14,y+20,PC[arm.a]);txt('P'+(arm.b+1)+' '+cb,x-BWd/2+14,y+20,PC[arm.b]);
  txt(t<0?Math.ceil(-t)+'':t<.6?'GO! Press hit!':Math.max(0,Math.ceil(ARM_T-t))+'',x,y+20,'#fbf6ea')}}

// ---------- children ----------
// A couple with more than KID_AT love can have a child: up to three each, six on the island. The one who asks names
// them, and the other says yes. Children grow by the island's own calendar, a year every 12 days (four seasons of
// three): a baby, carried in a parent's arms, for the first year, a toddler to 3, a child to 13, a teenager to 20,
// then grown up. They follow one of their parents about, a little way behind, nap by a bed or a fire at night, come along
// out of sight into buildings, vehicles and the boat, and to every island. Grown up, they can move into a home of their own. Every device works out where they
// walk from the players' positions, so only who they are goes online. Grown-ups water dry crops on the way, like pets.
const KID_AT=500,KIDS_EACH=3,KIDS_MAX=6,KID_NAME=16,KID_YEAR=SEASON_DAYS*4;
// A baby takes all of a couple's time: their love starts again from KID_LOVE, so the next child is a long way off.
const KID_LOVE=200;
// Children (not grown-ups) eat once a day: a crop from the chest, given by a parent. k.fe is the day they last ate.
const kidHungry=k=>kidStage(k)<4&&k.fe!==G.day;
const KID_HUNGRY=['(The baby fusses and chews a fist. They are hungry.)','Hungry! Hungry tummy!','I am hungry. Can I have something to eat?','Is there any food? I am starving.'];
const KID_FED=['(They gum it happily, and fall into a milky doze.)','Yum! All gone!','Thank you! That was really good.','Thanks. I needed that.'];
const KID_STAGE=[[1,'baby'],[3,'toddler'],[13,'child'],[20,'teenager'],[1e9,'grown-up']];
// Head width and height, body width and height, legs, for a toddler, a child, a teenager and a grown-up.
const KID_DIM=[,[4,4,4,3,2],[4,5,6,3,3],[4,6,6,5,3],[4,6,6,6,4]];
const KID_SKIN=['#f2c79b','#e0a878','#c08a5e','#8a5a3c','#f6d7b8'],KID_HAIR=['#3b2a20','#7a4a2a','#d8a54a','#1a1628','#b0482c','#e8d8a8'];
const kidAge=k=>Math.max(0,(G.day+G.t/DAY-k.d)/KID_YEAR);
const kidStage=k=>{const a=kidAge(k);return KID_STAGE.findIndex(s=>a<s[0])};
const kidsOf=(a,b)=>G.kids.filter(k=>k.a==Math.min(a,b)&&k.b==Math.max(a,b));
const kidLook=k=>({skin:KID_SKIN[k.s%5],hair:KID_HAIR[(k.s>>3)%6],shirt:PC[(k.s>>6)&1?k.b:k.a]});
const kidAbout=k=>{const y=Math.floor(kidAge(k)),s=kidStage(k);return y?y+(y==1?' year old, ':' years old, ')+'a '+KID_STAGE[s][1]:'a baby'};
const okKids=v=>(Array.isArray(v)?v:[]).filter(k=>k&&typeof k=='object'&&typeof k.nm=='string'&&k.nm.trim()&&[k.a,k.b].every(n=>Number.isInteger(n)&&n>=0&&n<4)&&k.a<k.b&&Number.isFinite(k.d)).slice(0,KIDS_MAX)
 .map((k,i)=>({id:Number.isInteger(k.id)&&k.id>0?k.id:i+1,nm:clean(k.nm,KID_NAME),a:k.a,b:k.b,d:+k.d,s:(k.s|0)&1023,f:k.f==k.b?k.b:k.a,
  st:Array.isArray(k.st)&&k.st.length==2&&k.st.every(Number.isFinite)?[+k.st[0],+k.st[1]]:null,sn:Number.isInteger(k.sn)?k.sn:null,x:Number.isFinite(k.x)?k.x:null,y:Number.isFinite(k.y)?k.y:null,
  ho:Array.isArray(k.ho)&&Number.isInteger(k.ho[0])&&k.ho[0]>=0&&k.ho[0]<LEVELS.length&&Number.isInteger(k.ho[1])&&k.ho[1]>=0&&k.ho[1]<N?[k.ho[0],k.ho[1]]:null,aw:!!k.aw,fe:Number.isInteger(k.fe)?k.fe:null}));

// The love menu's option, or why not yet.
function kidOpt(w,to){if(!(loveOf(w,to)>KID_AT))return null;const n=kidsOf(w,to).length;
 if(n>=KIDS_EACH)return{act:-8,label:'Have a child ('+KIDS_EACH+' already)',locked:1,kid:1};
 if(G.kids.length>=KIDS_MAX)return{act:-8,label:'Have a child (the island is full)',locked:1,kid:2};
 return{act:-8,label:n?'Have another child':'Have a child'}}
// Asked once the name is typed: the other player says yes with the love key, like a kiss.
function kidAsk(from,to,t){const nm=clean(t,KID_NAME);if(!nm||!Number.isInteger(to)||from==to||!G.p[from]?.on||!G.p[to]?.on)return;
 const o=kidOpt(from,to);if(!o||o.locked)return;
 if(gap(from,to)>LOVE_NEAR+12){talk('Player '+(to+1),'Come a bit closer and ask me again.',from);return}
 asks=asks.filter(q=>q.from!=from);asks.push({from,to,kind:10,t:now,nm});
 if(mine.includes(to))askIn[to]={from,kind:10,t:now};else tell('ask',from,to,10);
 talk('Player '+(from+1),'Shall we have a child? I would love to call them '+nm+'. Press '+loveKeyFor(to)+' to say yes, or just walk away.',to);}
function haveKid(from,to,nm){const o=kidOpt(from,to);if(!o||o.locked||!nm)return;const a=Math.min(from,to),b=Math.max(from,to),P=G.p[from];
 const id=G.kids.reduce((m,k)=>Math.max(m,k.id),0)+1;G.kids.push({id,nm,a,b,d:G.day+G.t/DAY,s:rnd(1024),f:from,st:null,sn:0,x:P.x,y:P.y,fe:G.day});
 G.love[pairKey(a,b)]=KID_LOVE;
 tune([523,659,784,1047]);talk(nm,'(A tiny yawn.) Welcome to the island, '+nm+'! Player '+(a+1)+' and player '+(b+1)+' have a baby. A baby takes all your time: your love starts again from '+KID_LOVE+'. Feed them a crop every day.');
 moment('kid'+id,'Player '+(a+1)+' and player '+(b+1)+' had a baby, and called them '+nm+'.');hud();save()}

const KID_GROW=[,'took their first wobbly steps. A toddler now!','is a proper child now, full of questions.','is a teenager now. They still hold your hand, when nobody is looking.','is all grown up! When you are ready, give them a home of their own: bring them into a house with a bed and pick Move in here.'];
function kidGrow(){for(const k of G.kids){
 if(k.ho&&k.ho[0]==LV&&!homeRoom(k.ho[1])){k.ho=null;k.aw=false;tune([392,330]);talk(k.nm,'My home is gone! I will come back with you for now.');save()}
 const s=kidStage(k);if(k.sn==null||s<k.sn){k.sn=s;continue}if(s>k.sn){k.sn=s;tune([523,659,784]);talk(k.nm,k.nm+' '+KID_GROW[s]);moment('kid'+k.id+'-'+s,k.nm+' '+KID_GROW[s]);save()}}}

// A home: a closed room with a bed in it. A grown child's home is kept as [island, a tile in the room].
function homeRoom(i){const e=i>=0?enclosure(i):null;return e&&e.cells.some(c=>G.o[c]=='e')?e:null}
// The room the parent w stands in, if grown-up k could move in there: a home nobody else's child lives in.
function canMoveIn(w,k){const p=G.p[w];if(!p?.on||inRoom(p))return null;const e=homeRoom(tileOf(p));if(!e)return null;
 if(G.kids.some(q=>q.ho&&q.ho[0]==LV&&e.cells.includes(q.ho[1])))return null;return e}
// Where a grown-up at home is: by their bed at night; by day somewhere about the room, a new spot every few seconds of the
// island clock. The clock is the same on every device, so every screen agrees without being told.
function homeSpot(k){const e=enclosure(k.ho[1]);if(!e)return null;const bed=e.cells.find(c=>G.o[c]=='e')??k.ho[1];
 if(isNight())return[cx8(bed),cy8(bed)+2];
 const open=e.cells.filter(c=>!G.o[c]);if(!open.length)return[cx8(bed),cy8(bed)];
 const c=open[(Math.floor(G.t/7)+k.id*5)%open.length];return[cx8(c),cy8(c)]}
// Who a child is with: the parent they follow, or the other one if that one is not here.
const kidLead=k=>G.p[k.f]?.on?k.f:G.p[k.f==k.a?k.b:k.a]?.on?(k.f==k.a?k.b:k.a):-1;
let kidT=0;
function kidAI(dt){const order={};
 for(const k of G.kids){const s=kidStage(k);let w=kidLead(k);
  // A grown-up with a home of their own lives there, unless they are out with a parent who is here to follow.
  const atHome=!!k.ho&&!k.st&&(!k.aw||w<0);if(atHome)w=-1;
  const o=w>=0?G.p[w]:null;k.lead=w;k.hide=false;k.nap=false;k.carried=false;
  if(atHome&&k.ho[0]!=LV){k.hide=true;continue} // at home, on another island
  const hs=atHome?homeSpot(k):null;
  if(k.x==null){k.x=hs?hs[0]:o?o.x:TOWN_X*T+8;k.y=hs?hs[1]:o?o.y:MID*T+14}
  let tx=k.x,ty=k.y;
  if(k.st)[tx,ty]=k.st;
  else if(hs){[tx,ty]=hs;k.spot=isNight()?hs:null}
  else if(o){
   // In a building, a car, on a bike or in the boat: they come too, out of sight.
   if(o.bi>=0||o.pose>=6||inBoat(w)||o.inB){k.x=o.x;k.y=o.y;k.dir=o.dir;k.walk=false;k.hide=true;continue}
   if(s>0&&swimming(o)&&free(k.x,k.y)){k.walk=false;continue} // they wait on the shore
   if(isNight()){if((k.napT=(k.napT||0)-dt)<=0){k.napT=2;k.spot=napSpot(o)}}else k.spot=null;
   if(k.spot){tx=k.spot[0]+(k.id%3-1)*5;ty=k.spot[1]+2}
   else if(s==0){k.x=o.x;k.y=o.y;k.dir=o.dir;k.walk=false;k.carried=true;continue}
   else{const j=order[w]=(order[w]|0)+1,[ox,oy]=DIR[o.dir],back=10+j*11;tx=o.x-ox*back+(oy?(j&1?-7:7):0);ty=o.y-oy*back*.8+(ox?2:0);
    // Behind you is water or a wall: they come to you instead.
    if(!free(tx,ty)){tx=o.x;ty=o.y}}}
  // A baby does not walk: set down in a little basket.
  if(s==0){k.x=tx;k.y=ty;k.walk=false;k.nap=!!k.spot;continue}
  const dx=tx-k.x,dy=ty-k.y,m=Math.hypot(dx,dy);
  // Somewhere nobody can stand (the water where the boat was, a wall that went up), far behind, or stuck for two
  // seconds: they turn up next to whoever they follow, or at the spot they were walking to.
  // A child on its way to curl up by a bed or a fire just gets there.
  if(m>260||m>2&&!k.spot&&!free(k.x,k.y)||(k.stuck||0)>2){const at_=k.spot?[tx,ty]:o&&!k.st&&!hs?beside(o):free(tx,ty)?[tx,ty]:o?beside(o):null;if(at_){k.x=at_[0];k.y=at_[1]}k.walk=false;k.stuck=0}
  else if(m>2){const q=Math.min(m,(m>40?70:[0,22,30,32,32][s])*dt),sx=dx/m*q,sy=dy/m*q;
   // The last step onto a bed, or up to a fire, is allowed. Not getting any closer counts as stuck, even while sliding.
   if(k.spot&&m<24||free(k.x+sx,k.y+sy)){k.x+=sx;k.y+=sy}else if(sx&&free(k.x+sx,k.y))k.x+=sx;else if(sy&&free(k.x,k.y+sy))k.y+=sy;
   k.stuck=Math.hypot(tx-k.x,ty-k.y)<m-q*.4?0:(k.stuck||0)+dt;
   k.walk=true;k.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1)}
  else{k.walk=false;k.stuck=0;if(k.spot)k.nap=true;else if(o&&!k.st)k.dir=o.dir}
  if(s==4&&!guest()&&(k.wait=(k.wait??1)-dt)<0){k.wait=1;const i=tileOf(k);if(i>=0&&WET[G.o[i]]){G.o[i]=WET[G.o[i]];chips(i,'b')}}}
 if(!guest()&&(kidT-=dt)<=0){kidT=1;kidGrow()}}

// A free spot right beside player o, for a child to step to: behind them, to either side, in front, or where they stand.
function beside(o){const[ox,oy]=DIR[o.dir];for(const[a,b]of[[-ox*14,-oy*12],[oy*12,ox*12],[-oy*12,-ox*12],[ox*14,oy*12]]){const x=o.x+a,y=o.y+b;if(free(x,y))return[x,y]}return[o.x,o.y]}
// What they say when you talk to them (hit), and when you hug them, by age.
const KID_TALK=[,['Up! Up!','Ba! Ball! Ball!','Mine!','(They hand you a very small stone. It is a present.)','Doggy! (It is a frog.)'],
 ['Can we go fishing? Can we? Can we?','Why is the sea so big?','I named a crab. It is called Pinchy.','When I grow up I will build a house as big as the cinema.','Did you know frogs can not blink? I made that up.','Can I have a strawberry? Just one. Or two.'],
 ['I am not tired. I am just resting my eyes.','Can I stay up late tonight? Everyone else is.','The club has the best lights. Can we go? Please?','I do not need help. Okay, maybe a little.','You two are so embarrassing. Love you though.'],
 ['I watered the crops on the way. You are welcome.','Thank you for bringing the colour back. I remember the grey.','I will always come along. Someone has to keep an eye on you two.','Remember when you used to carry me? Now I could carry you.','This island is home because of you.']];
const KID_HUG=[['(A tiny giggle, and a hand round your finger.)','(Soft baby noises.)','(They fall asleep on your shoulder.)'],['Hug! Big hug!','(They squeeze your leg very hard.)'],['Hugs are the best.','Again! Again!','Can I have a piggyback after?'],['Okay. Okay. Just one. Nobody is looking.','(A quick hug, then they look around.) Thanks.'],['I love you too.','You still give the best hugs.']];
const KID_COME=['(They snuggle into your arms.)','Coming! Wait for me!','Okay! Race you!','Fine. Coming.','Right behind you.'],KID_STAY=['(They settle into a little basket.)','Stay? Okay. I will be good.','I will stay right here. Promise.','I will be here. Do not forget me.','I will wait here.'];
const KID_HOMETALK=['Welcome! Mind the plant, it is new.','I made tea. It is mostly hot water, but I made it.','It is quiet here at night. I like it.',
 'Stay for dinner? There is bread. Probably.','My own place. I still cannot believe it.','I put a picture of you two up. Do not look, it is embarrassing.'];
const KID_MOVEIN=['My own place! Thank you. Come and visit, any time.','A home of my own. I will keep it tidy. Mostly.','This is perfect. You did not have to. Thank you.'];
const kidAt=p=>G.kids.find(k=>!k.hide&&!k.carried&&Math.hypot(k.x-(p.x+DIR[p.dir][0]*12),k.y-(p.y+DIR[p.dir][1]*12))<12);
function kidTalk(k,w){const s=kidStage(k),L=k.ho&&k.lead<0?KID_HOMETALK:KID_TALK[s];talk(k.nm+' ('+kidAbout(k)+')',s==0?'(They blow a little bubble at you.)':L[rnd(L.length)],w)}
function openKid(kk,w,k){const i=G.kids.indexOf(k),mum=w==k.a||w==k.b,opts=[{act:0,label:'Hug'}];
 if(mum&&kidHungry(k))opts.push({act:5,label:'Feed (1 crop)'});
 if(mum&&(k.st||k.lead!=w))opts.push({act:1,label:kidStage(k)?'Come with me':'Pick up'});
 if(mum&&kidStage(k)==4&&canMoveIn(w,k))opts.push({act:3,label:k.ho?'Move in here instead':'Move in here'});
 if(mum&&k.ho&&k.ho[0]==LV&&k.lead>=0)opts.push({act:4,label:'Go home'});else if(mum&&!k.st&&!(k.ho&&k.lead<0))opts.push({act:2,label:'Stay here'});
 opts.push({act:-1,label:'Cancel'});
 pick={k:kk,w,to:w,kid:1,kidI:i,opts,sel:0,title:k.nm+', '+kidAbout(k)};beep(560,.03);drawPick()}
const kidCool={};
// On the island's own device: a hug, come with me, stay here, move in here, or go home.
function kidAct(w,i,act){const k=G.kids[i],p=G.p[w];if(!k||!p?.on||act<0||act>5)return;
 const L=G.p[k.lead],close=Math.hypot(k.x-p.x,k.y-p.y)<44||k.carried&&L&&Math.hypot(L.x-p.x,L.y-p.y)<44;if(!close)return;
 const mum=w==k.a||w==k.b,s=kidStage(k);
 if(act==0){talk(k.nm,KID_HUG[s][rnd(KID_HUG[s].length)],w);tell('kidhug',k.x,k.y);kidHeart(k.x,k.y);
  if(mum&&!(kidCool[k.id]>now)){kidCool[k.id]=now+30;G.love[pairKey(k.a,k.b)]=loveOf(k.a,k.b)+1;showLove(k.a,k.b,3,1);tell('love',k.a,k.b,3,1);hud()}return}
 if(!mum)return;
 if(act==1){k.f=w;k.st=null;k.aw=!!k.ho;talk(k.nm,KID_COME[s],w);save();return}
 if(act==3){const e=s==4&&canMoveIn(w,k);if(!e)return;k.ho=[LV,e.cells.find(c=>G.o[c]=='e')];k.aw=false;k.st=null;tune([523,659,784,1047]);
  talk(k.nm,KID_MOVEIN[rnd(KID_MOVEIN.length)],w);moment('kidhome'+k.id,k.nm+' moved into a home of their own, on the '+LEVELS[LV].name+'.');save();return}
 if(act==5){if(!kidHungry(k))return;
  if(!(G.inv.food>0)){beep(90,.1);talk(k.nm,'There are no crops in the chest. Grow some, or catch a fish.',w);return}
  G.inv.food--;k.fe=G.day;tune([659,784,1047]);kidHeart(k.x,k.y);tell('kidhug',k.x,k.y);talk(k.nm,KID_FED[s],w);
  moment('kidfed'+k.id,k.nm+' had their first meal, from player '+(w+1)+'.');hud();save();return}
 if(act==4){if(!k.ho||k.ho[0]!=LV)return;k.aw=false;k.st=null;talk(k.nm,'Home I go. Come round for tea some time.',w);save();return}
 k.st=[k.x,k.y];talk(k.nm,KID_STAY[s],w);save()}
const hungerSaid={};let hungerT=0;
function kidHunger(){if(now<hungerT)return;hungerT=now+1;if(B||pick||lastSay)return;
 for(const k of G.kids){const w=k.lead;if(w==null||w<0||!mine.includes(w)||!kidHungry(k)||hungerSaid[k.id]==G.day)continue;
  const p=G.p[w];if(!p?.on||asleep(w)||k.st&&Math.hypot(k.x-p.x,k.y-p.y)>60)continue;
  hungerSaid[k.id]=G.day;beep(520,.06);beep(440,.08,.09);
  showTalk(k.nm+' ('+kidAbout(k)+')',KID_HUNGRY[kidStage(k)]+(k.carried?' (Press ':' (Face them and press ')+loveKeyFor(w)+' to feed them a crop.)');return}}
function kidHeart(x,y){if(!calm)bits.push({icon:'heart',x:x-4,y:y-26,vy:-16,t:1})}

// Drawing: a baby in a parent's arms (or a basket), the others in a few rectangles, sized by age.
function drawKid(k,X=k.x,Y=k.y,lead=null){const s=kidStage(k),L=kidLook(k),x=Math.round(X),y=Math.round(Y),r=(c,a,b,w,h)=>{cx.fillStyle=c;cx.fillRect(x+a,y+b,w,h)};
 if(s==0){
  if(k.carried||lead!=null){const d=G.p[lead??k.lead]?.dir|0,bx=d==2?-7:d==3?2:-2,by=-13;
   r('#1a1628',bx-1,by-1,7,6);r('#fbf6ea',bx,by,5,4);r(L.shirt,bx,by+3,5,1);if(d!=1){r(L.skin,bx+1,by,3,2);r(L.hair,bx+1,by,3,1)}return}
  r('rgba(26,22,40,.3)',-6,0,12,2);r('#1a1628',-6,-5,12,6);r('#a0735a',-5,-4,10,4);r('#fbf6ea',-4,-6,8,3);r(L.shirt,-4,-4,8,1);r(L.skin,-3,-7,3,3);r(L.hair,-3,-7,3,1);if(k.nap)hammockZs(x-6,y+6);return}
 if(k.nap){r('rgba(26,22,40,.3)',-6,0,12,2);r('#1a1628',-6,-5,12,6);r(L.shirt,-5,-4,8,4);r(L.skin,2,-5,3,3);r(L.hair,2,-6,3,1);hammockZs(x-4,y+4);return}
 const[hw,hh,bw,bh,lh]=KID_DIM[s],st=k.walk&&!calm?(now*8+k.id|0)&1:0,top=-lh-bh-hh-st,d=k.dir|0,hx=-(hw>>1),bx=-(bw>>1);
 r('rgba(26,22,40,.3)',bx,-1,bw,2);
 r('#1a1628',hx-1,top-1,hw+2,hh+1);r('#1a1628',bx-1,-lh-bh-1-st,bw+2,bh+1);r('#1a1628',bx,-lh,bw,lh);
 const mv=k.walk&&!calm;r('#3b3456',bx+1,-lh,(bw>>1)-1,lh-(mv&&st?1:0));r('#3b3456',bx+(bw>>1),-lh,(bw>>1)-1,lh-(mv&&!st?1:0));
 r(L.shirt,bx,-lh-bh-st,bw,bh);r(L.skin,hx,top,hw,hh);r(L.hair,hx,top-1,hw,2);
 if(d==1)r(L.hair,hx,top,hw,hh-1);else{const sd=Math.min(3,hh-2);r(L.hair,hx,top+1,1,sd);r(L.hair,hx+hw-1,top+1,1,sd);
  const e=d==2?-1:d==3?1:0,ey=top+hh-3;if(d!=3)r('#1a1628',hx+1+e,ey,1,1);if(d!=2)r('#1a1628',hx+hw-2+e,ey,1,1)}}
// The name of the child nearest each player at this keyboard (not a baby in someone's arms), over their head.
function kidTags(seen){cx.font='600 8px "Pixelify Sans",monospace';cx.textAlign='center';
 const show=new Set();for(const w of mine){const p=G.p[w];if(!p?.on||inRoom(p))continue;let best=null,bd=40;for(const k of G.kids){if(k.hide||k.carried)continue;const d=Math.hypot(p.x-k.x,p.y-k.y);if(d<bd){bd=d;best=k}}if(best)show.add(best)}
 for(const k of show){if(!seen(k.x,k.y)||underRoof(k))continue;
  const s=kidStage(k),D=KID_DIM[s],y=Math.round(k.y)-(k.carried?30:k.nap||!s?12:D[1]+D[3]+D[4]+5);const tg=kidHungry(k)?k.nm+' (hungry)':k.nm;cx.fillStyle='#1a1628';cx.fillText(tg,Math.round(k.x)+1,y+1);cx.fillStyle=PC[k.a];cx.fillText(tg,Math.round(k.x),y)}
 cx.textAlign='left'}
// In a room: beside the parent they are with (a baby in their arms).
function roomKids(k,list){for(const kd of G.kids){const w=kd.lead;if(!(w>=0)||kd.st)continue;const p=G.p[w];if(!p.on||p.bi!=k||p.rx==null||!inRoom(p))continue;
 const j=G.kids.filter(q=>q.lead==w&&!q.st&&kidStage(q)).indexOf(kd),s=kidStage(kd);
 if(!s){list.push([p.ry+.5,()=>drawKid(kd,p.rx,p.ry,w)]);continue}
 const X=p.rx+(j&1?12:-12)+(j>1?(j&1?8:-8):0),Y=p.ry+2;list.push([Y,()=>drawKid(kd,X,Y)])}}
// The us page: each couple's children.
const kidLine=(a,b)=>{const ks=kidsOf(a,b);return ks.length?' Children: '+ks.map(k=>k.nm+' ('+kidAbout(k)+(k.ho?', with a home of their own on the '+LEVELS[k.ho[0]].name:'')+')').join(', ')+'.':''};

// ---------- music in the buildings ----------
// Each town building has its own little theme, played instead of the island's tune while you are inside (the club
// keeps DJ Vee's beat). The café, the restaurant and the club have a band stage: face it and press the love key to
// pick a genre (jazz, blues, rock, R&B, country or reggae). It plays for everyone in that building until someone
// stops it or picks another, or the last player leaves. Some nights, at home under a roof, the lullaby is slow jazz.
// Every tune is a few notes in a loop, played with the same tiny beeps as the rest of the game: no sound files.
// A tune: t seconds a step (an eighth note), sw swing (.5 is straight), r the root note in Hz, m the melody and b the
// bass in semitones from the root ('.' rests, '|' only marks bars), d the drums, one letter a step: k kick, s snare,
// b both, h hi-hat, c a chord stab on the last bass note. hat: a hi-hat every other step. v: volume.
const parseL=s=>Array.isArray(s)?s:(s||'').trim().split(/\s+/).filter(t=>t!='|').map(t=>t=='.'?null:+t);
const tuneOf=o=>({sw:.5,r:262,v:1,mw:'triangle',bw:'triangle',...o,m:parseL(o.m),b:parseL(o.b),d:(o.d||'').replace(/\s/g,'')});
const blues12=[0,0,0,0,5,5,0,0,7,5,0,7].flatMap(r=>[0,4,7,9,10,9,7,4].map(n=>n+r));
const GENRES=[
 {n:'Jazz',hi:'A little jazz, nice and easy. Snap your fingers on two and four.',t:.2,sw:.64,
  m:'5 . 9 . 12 . 9 . | 11 . . . 9 . 7 . | 4 . 7 . 11 . . . | 1 . 4 . 7 . . . | 5 . 4 . 2 . 5 . | 3 . 4 . 7 . 5 . | 4 . . . . . 9 . | 0 . . . . . . .',
  b:'2 . 5 . 9 . 5 . | 7 . 11 . 14 . 11 . | 0 . 4 . 7 . 4 . | -3 . 1 . 4 . 7 . | 2 . 5 . 9 . 5 . | 7 . 11 . 14 . 11 . | 0 . 4 . 7 . 9 . | 0 . 7 . 4 . -5 .',d:'h.hhh.hh'},
 {n:'Blues',hi:'Some blues, for all the grey days we left behind.',t:.19,sw:.66,mw:'square',
  m:'12 . 15 . 12 10 . . | 12 . . . . . . . | 7 . 10 . 7 6 5 . | 3 . 0 . . . . .',b:blues12,d:'k.h.s.h.'},
 {n:'Rock',hi:'Turn it up! This one is loud.',t:.14,mw:'sawtooth',bw:'sawtooth',hat:1,
  m:'12 . 12 15 . 12 10 . | 7 . . . . . . . | 10 . 10 12 . 10 7 . | 5 . 3 . 0 . . .',b:'0 0 0 0 0 0 0 0 | -2 -2 -2 -2 -2 -2 -2 -2 | 5 5 5 5 5 5 5 5 | 0 0 0 0 0 0 0 0',d:'k.s.kks.'},
 {n:'R&B',hi:'Something smooth and slow. Find someone to sway with.',t:.22,sw:.56,mw:'sine',
  m:'16 . 14 12 . . 14 . | 12 . 9 . . . 7 . | 9 . . 12 . 14 . 12 | 9 . . . . . . .',b:'0 . . 0 . 7 . 10 | 5 . . 5 . 12 . 9 | 9 . . 9 . 16 . 14 | 7 . . 5 . 4 . 2',d:'k..ks.k.'},
 {n:'Country',hi:'A country tune, straight from the farm. Yee-haw, quietly.',t:.16,
  m:'4 . 7 . 9 7 4 . | 5 . 9 . 12 . 9 . | 7 . 11 . 14 12 11 . | 12 . . . 7 . . .',b:'0 . 7 . 0 . 7 . | 5 . 12 . 5 . 12 . | 7 . 14 . 7 . 14 . | 0 . 7 . 0 . . .',d:'.c.c.c.c'},
 {n:'Reggae',hi:'Easy now. Reggae, for island people.',t:.21,
  m:'12 . . 9 . 7 . . | . . . . . . . . | 9 . . 7 . 5 . 4 | . . . . . . . .',b:'0 . . 7 . 5 . 3 | 0 . . . . . . . | 5 . . 12 . 10 . 9 | 5 . . . 7 . . .',d:'.c.cbc.c'}].map(tuneOf);
// The buildings' own themes, by building (the club has none: DJ Vee's beat is its theme). The last is the school's.
const THEMES=[
 {t:.42,mw:'sine',v:.8,m:'12 . . . 7 . . . 9 . . . 7 . . . | 5 . . . 4 . . . 2 . . . . . . .',b:'0 . . . . . . . 5 . . . . . . . | 7 . . . . . . . 0 . . . . . . .'},
 {t:.36,v:.8,m:'0 . 4 . 7 . 12 . | 11 . 7 . 4 . 2 . | 5 . 9 . 12 . 9 . | 7 . . . . . . .',b:'0 . . . . . . . | -1 . . . . . . . | 5 . . . . . . . | 7 . . . . . . .'},
 {t:.4,r:220,v:.9,m:'0 . 3 . 7 . . . | 8 . 7 . 3 . 2 . | 0 . . . -2 . . . | 0 . . . . . . .',b:'0 . . . . . . . | -4 . . . . . . . | -2 . . . . . . . | -5 . . . . . . .'},
 null,
 {t:.24,m:'7 . 9 . 7 . | 4 . . . 0 . | 5 . 7 . 5 . | 2 . . . . . | 4 . 5 . 7 . | 12 . . . 9 . | 7 . 5 . 2 . | 0 . . . . .',
  b:'0 . . . . . | 0 . . . . . | 5 . . . . . | 7 . . . . . | 0 . . . . . | 9 . . . . . | 7 . . . . . | 0 . . . . .',d:'..c.c.'},
 {t:.5,mw:'sine',v:.6,m:'12 . . . 16 . . . | 19 . . . 16 . . . | 14 . . . 17 . . . | 21 . . . . . . .'},
 {t:.14,mw:'square',v:.8,hat:1,m:'0 . 0 4 . 7 . 4 | 5 . 5 9 . 12 . 9 | 7 . 7 11 . 14 . 11 | 12 . . . 7 . . .',b:'0 . 0 . 0 . 0 . | 5 . 5 . 5 . 5 . | 7 . 7 . 7 . 7 . | 0 . 0 . 7 . 0 .',d:'k.s.k.s.'},
 {t:.2,mw:'square',v:.7,m:'7 9 7 4 . 0 . . | 2 4 5 7 . . . . | 9 7 5 4 . 2 . . | 0 . . . . . . .',b:'0 . 7 . 0 . 7 . | 7 . 2 . 7 . 2 . | 5 . 0 . 7 . 2 . | 0 . 7 . 0 . . .',d:'k...s...'},
 {t:.2,m:'4 . . 7 . . 9 . | 7 . . . . . . . | 5 . . 9 . . 12 . | 11 . . . . . . .',b:'0 . . 7 0 . . 7 | 0 . . 7 0 . . 7 | 5 . . 12 5 . . 12 | 7 . . 14 7 . . 14',d:'h.ch.hc.'},
 {t:.24,mw:'sine',v:.75,m:'4 . 7 . 12 . 7 . | 9 . 7 . 4 . . . | 5 . 9 . 7 . 4 . | 2 . 4 . 0 . . .',b:'0 . . . 7 . . . | 5 . . . 0 . . . | 5 . . . 0 . . . | 7 . . . 0 . . .'}].map(o=>o&&tuneOf(o));
const HOUSE_JAZZ=tuneOf({...GENRES[0],t:.3,v:.6,d:'h...h...'});
// About one night in three, picked by the day, so it stays the same all night.
const jazzNight=()=>((G.day*1103515245+12345)>>>16)%3==0;
let songNow=null,songStep=0,songT=0,songBass=0;
function playSong(S,dt){if(S!=songNow){songNow=S;songStep=0;songT=0}if((songT-=dt)>0)return;
 const i=songStep++;songT+=S.t*2*(i&1?1-S.sw:S.sw);if(songT<0)songT=0;const v=S.v,mv=(S.mw=='square'||S.mw=='sawtooth'?.009:.018)*v;
 const m=S.m.length?S.m[i%S.m.length]:null;if(m!=null)beep(S.r*2**(m/12),S.t*1.6,0,mv,S.mw);
 const b=S.b.length?S.b[i%S.b.length]:null;if(b!=null){songBass=b;beep(S.r/4*2**(b/12),S.t*1.8,0,(S.bw=='sawtooth'?.012:.03)*v,S.bw)}
 const d=S.d?S.d[i%S.d.length]:'';
 if(d=='k'||d=='b')beep(55,.12,0,.06*v,'sine');
 if(d=='s'||d=='b'){beep(190,.05,0,.022*v,'square');beep(3100,.03,0,.008*v,'square')}
 if(d=='h'||S.hat&&!(i&1))beep(5200,.015,0,.008*v,'square');
 if(d=='c')for(const q of[0,4,7])beep(S.r/2*2**((songBass+q)/12),.09,0,.008*v,'square')}
// Plays a building's theme or band, or jazz at home. Says whether it did, so the island's tune rests.
function roomMusic(dt){if(B)return false;const rk=roomHere();let S=null;
 if(rk>=0){const g=bandOn(rk);S=g>=0?GENRES[g]:THEMES[rk];if(!S){songNow=null;return true}}
 else if(isNight()&&indoors()&&!inHammock()&&jazzNight()&&boxNear()<0&&!mine.some(w=>G.p[w]?.on&&G.p[w].pose==5))S=HOUSE_JAZZ;
 if(!S){songNow=null;return false}
 playSong(S,dt);return true}

// The band: which genre is playing in which building, kept on the island's own device and sent with the stats.
let band={};
const bandOn=k=>band[k]??-1;
const hasBand=k=>!!BLD[k]?.props.some(q=>q[0]=='band');
function openBand(p,w){const on=bandOn(p.bi),opts=GENRES.map((s,j)=>({label:s.n+(on==j?' (playing)':''),act:'band'+j}));
 if(on>=0)opts.push({label:'Stop the band',act:'bandoff'});opts.push({label:'Bye',act:''});
 pick={k:mine.indexOf(w),w,roof:1,bld:1,npc:null,opts,sel:Math.max(0,on),title:'The band: what shall we play?'};beep(560,.03);drawPick()}
function bandSet(w,g){const p=G.p[w],k=p?.bi;if(!(k>=0)||!hasBand(k))return;const R=BLD[k],ps=[0,1,2,3].filter(j=>G.p[j].on&&G.p[j].bi==k);
 if(g<0){if(!(k in band))return;delete band[k];funSay('The band','And that is the end of our set. Thank you!',ps);return}
 if(!GENRES[g])return;band[k]=g;funSay('The band',GENRES[g].hi,ps);
 moment('band'+g,'Player '+(w+1)+' asked the band at the '+R.name.toLowerCase()+' for '+GENRES[g].n+', and they played it for the first time.')}
// The stage: a wooden platform with the instruments on it, which bob along while the band plays.
function drawBand(q,R,X,Y,Wd,Ht){const r=(c,a,b,w,h)=>{cx.fillStyle=c;cx.fillRect(X+a,Y+b,w,h)},K='#1a1628',on=bandOn(R.bld)>=0,bob=on&&!calm?(now*4|0)&1:0,H=Ht;
 r(K,-1,H-5,Wd+2,6);r('#74402f',0,H-4,Wd,4);r('rgba(255,255,255,.2)',0,H-4,Wd,1);
 const drums=x=>{r(K,x-1,H-15,12,11);r('#ef5d78',x,H-14,10,9);r('#fbf6ea',x+2,H-12,6,5);r(K,x-6,H-12,6,6);r('#c9c6cf',x-5,H-11,4,4);r('#5c5966',x+12,H-22,1,17);r('#f2b84b',x+9,H-23-bob,7,1)};
 const guitar=(x,c)=>{r('#5c3a28',x+3,H-27+bob,1,13);r(K,x+2,H-29+bob,3,2);r(K,x-1,H-16+bob,9,9);r(c,x,H-15+bob,7,7);r(K,x+3,H-13+bob,1,1);r('#5c5966',x+1,H-6,5,1)};
 const mic=x=>{r('#5c5966',x,H-22,1,17);r(K,x-1,H-25,3,3);r('#5c5966',x-2,H-6,5,1)};
 const keys=(x,w)=>{r('#5c5966',x+1,H-10,1,5);r('#5c5966',x+w-2,H-10,1,5);r(K,x-1,H-15,w+2,6);r('#fbf6ea',x,H-14,w,3);for(let i=1;i<w-1;i+=3)r(K,x+i,H-14,1,2)};
 const amp=x=>{r(K,x-1,H-14,10,10);r('#3b3456',x,H-13,8,8);r('#5c5966',x+2,H-11,4,4)};
 const bass=x=>{r('#5c3a28',x+3,H-32+bob,1,12);r(K,x-1,H-21+bob,9,16);r('#a5633f',x,H-20+bob,7,14);r(K,x+3,H-15+bob,1,4)};
 const piano=(x,w)=>{r(K,x-1,H-24,w+2,20);r('#3b2a20',x,H-23,w,18);r('#fbf6ea',x+1,H-12,w-2,2);r('rgba(255,255,255,.15)',x,H-23,w,1)};
 const sax=x=>{r('#5c5966',x+1,H-6,4,1);r('#f2b84b',x+2,H-22+bob,2,14);r('#f2b84b',x+2,H-9+bob,5,2);r('#f2b84b',x+5,H-13+bob,2,4);r(K,x+1,H-23+bob,2,1)};
 if(q.o.kit=='club'){drums(6);guitar(21,'#ef5d78');amp(31);mic(Wd-5)}
 else if(q.o.kit=='rest'){piano(2,16);bass(23);mic(36);drums(Wd-14)}
 else{guitar(3,'#a5633f');mic(Wd/2|0);sax(Wd-9)}
 // Notes, floating up, while it plays.
 if(on&&!calm)for(let j=0;j<2;j++){const t=(now*.6+j*.5)%1,x=Math.round(Wd/2-8+j*14+Math.sin(now*2+j)*3),y=Math.round(-6-t*16);r('#fbf6ea',x,y,2,2);r('#fbf6ea',x+1,y-4,1,4)}}

// ---------- traffic lights and zebra crossings ----------
// A traffic light stands beside a road or cycle track. It is green 6 seconds, amber 2, red 8, by the island's clock,
// so everyone online sees the same colour. A light above or below the road is for traffic going left and right;
// one to its side is for traffic going up and down. The two kinds take turns, so round a crossroads only one way is green.
// On red, nothing drives onto the road beside the light. A zebra crossing is road with stripes: cars stop for anyone
// on it, and it is the one place on a road townsfolk walk; where a light stands by it, they wait for its red.
const SIG_CYCLE=16,SIG_GREEN=6,SIG_AMBER=2,sigHint={};
const sigOf=a=>{const c=(G.t+a*8)%SIG_CYCLE;return c<SIG_GREEN?0:c<SIG_GREEN+SIG_AMBER?1:2};
function lightAxis(i){const X=i%W,Y=i/W|0;for(const[dx,dy]of DIR){const x=X+dx,y=Y+dy;if(inside(x,y)&&wheels(at(x,y)))return dy?0:1}return 0}
const lightAxisAt=lightAxis;
// The road tiles beside a light (and a crossing next to one), and which way the traffic it holds goes. Worked out again when the island changes.
let stopKey=-1,stops=new Map();
function stopsNow(){if(stopKey==worldNo)return stops;stopKey=worldNo;stops=new Map();
 for(const i of signals){if(G.o[i]!='J')continue;const X=i%W,Y=i/W|0,a=lightAxis(i);
  for(const[dx,dy]of DIR){const x0=X+dx,y0=Y+dy;if(!inside(x0,y0)||!wheels(at(x0,y0))||!(a==0?dy:dx))continue;
   // On a two-lane road the light holds both lanes.
   const m=a==0?wideH(x0,y0):wideV(x0,y0),held=[[x0,y0]];if(m)held.push(a==0?[x0,y0+m]:[x0+m,y0]);
   for(const[x,y]of held){stops.set(at(x,y),a);
    // A crossing just along the road from it is held too, so the light can stand at the kerb beside the crossing.
    for(const s of[-1,1]){const u=a==0?x+s:x,v=a==0?y:y+s;if(inside(u,v)&&G.fl[at(u,v)]==6)stops.set(at(u,v),a)}}}}return stops}
// Anyone on foot on tile i: players not driving, townsfolk and pets.
// True if one of the corners of f's footprint is on tile i (the same corners movement checks).
const footOn=(f,i)=>{for(const X of[f.x-5,f.x+4.9])for(const Y of[f.y-6,f.y-.1])if(at(Math.floor(X/T),Math.floor(Y/T))==i)return true;return false};
const onFoot=(i,but)=>G.p.some(q=>q!=but&&q.on&&q.pose<6&&!q.inB&&covers(q,i))||town.some(f=>covers(f,i))||G.pals.some(f=>covers(f,i));
// Why a vehicle may not move to (x,y): 'red' or 'zebra', or null. h is 1 going left or right, 0 going up or down.
// Only a tile it is not on yet counts, so one already on a crossing or past the light carries on.
function heldUp(p,x,y,h){const st=stopsNow();
 for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1]){const tx=Math.floor(X/T),ty=Math.floor(Y/T);if(!inside(tx,ty))continue;const i=at(tx,ty);if(footOn(p,i))continue;
  const a=st.get(i);if(a!=null&&a==(h?0:1)&&sigOf(a)==2)return 'red';
  if(G.fl[i]==6){const j=zebraMate(i);if(onFoot(i,p)||j>=0&&onFoot(j,p))return 'zebra'}}
 return null}
// Townsfolk about to step onto a crossing: they wait while a car is on it, or while the light by it is not red.
function atKerb(f,x,y){const st=stopsNow();
 for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1]){const tx=Math.floor(X/T),ty=Math.floor(Y/T);if(!inside(tx,ty))continue;const i=at(tx,ty);if(G.fl[i]!=6||footOn(f,i))continue;
  const j=zebraMate(i);if(G.p.some(q=>q.on&&q.pose>=6&&(covers(q,i)||j>=0&&covers(q,j))))return true;const a=st.get(i);if(a!=null&&sigOf(a)!=2)return true}
 return false}
// A crossing close by: the way over it to the far side, found a tile at a time.
function crossing(f,X,Y){const zs=[];for(let y=Y-5;y<=Y+5;y++)for(let x=X-7;x<=X+7;x++)if(inside(x,y)&&G.fl[at(x,y)]==6)zs.push(at(x,y));if(!zs.length)return null;
 const z=zs[rnd(zs.length)],zx=z%W,zy=z/W|0,road=(a,b)=>inside(a,b)&&laneOf(G.fl[at(a,b)])==3,h=road(zx-1,zy)||road(zx+1,zy)||!(road(zx,zy-1)||road(zx,zy+1));
 // Walk across the road (up and down if it runs left and right), to a free tile just off it on the side away from them.
 const[dx,dy]=h?[0,Math.sign(zy-Y)||1]:[Math.sign(zx-X)||1,0];let x=zx,y=zy;while(inside(x,y)&&wheels(at(x,y)))x+=dx,y+=dy;
 if(!inside(x,y)||x>=SEA0-2)return null;const far=h?j=>(j/W|0)==y&&Math.abs(j%W-zx)<=1:j=>j%W==x&&Math.abs((j/W|0)-zy)<=1,p=pathFind(tileOf(f),j=>far(j)&&!wheels(j));
 if(!p||!p.includes(z)||p.length>24)return null;follow(f,p);return[f.tx,f.ty]}
// The look: a dark head with three lamps on a pole. The lit one is bright; the others are dim.
const SIG_ON=['#5bf08a','#ffc23d','#ff4f5e'],SIG_OFF=['#1f3a2a','#3d3220','#3d1f24'];
function drawLight(c,X,Y,m,on){const r=(k,x,y,w,h)=>{c.fillStyle=k;c.fillRect(X+x,Y+y,w,h)};
 r(P.k[m],5,21,6,3);r(P.s[m],6,21,4,2);r(P.k[m],7,9,2,13);r(P.s[m],7,10,1,11);
 r(P.k[m],5,0,6,12);r('#2b2738',6,1,4,10);
 for(let k=0;k<3;k++){const n=2-k;r(on==n?SIG_ON[n]:SIG_OFF[n],7,2+k*3,2,2)}
 if(on!=null){r('rgba(255,255,255,.55)',7,2+(2-on)*3,1,1)}}

// ---------- cosy drawing ----------
// Someone on a couch or chair: the top half of them, then the front of the seat over their legs.
const SIT_AT={c:[2,14,17],A:[4,13,14],'!':[4,13,17]};
function seated(i,o,X,Y,m){const s=sitterAt(i);if(!s)return;const[sy,fy,ny]=SIT_AT[o]||[-1,13,14];
 if(s.w!=null){const ws=TWO[o]?bathers(i):[s.w];ws.forEach((w,k)=>{const h=HERO[w][0][0];cx.drawImage(sheet,h.x,h.y,16,13,X+(ws.length>1?k*8-4:0),Y+sy,16,13)})}else drawNpc(s.f,Y+ny);
 cx.save();cx.beginPath();cx.rect(X,Y+fy,16,24-fy);cx.clip();drawFurn(cx,o,X,Y,m);cx.restore();if(o=='A')bubbles(X,Y);if(s.w!=null&&napping(G.p[s.w]))hammockZs(X+2,Y+10)}
// A TV comes on while someone sits close by. Four little shows, in turn: the sea, a heart, a fish, the night sky.
const tvNear=i=>{const x=cx8(i),y=cy8(i);for(const p of G.p)if(p.on&&p.pose==1&&Math.hypot(p.x-x,p.y-y)<72)return true;return town.some(f=>f.sit>=0&&Math.hypot(f.x-x,f.y-y)<72)};
function tvScreen(i,X,Y){if(!tvNear(i))return;const k=calm?0:(now/2.5|0)%4,t=now,r=(c,x,y,w,h)=>{cx.fillStyle=c;cx.fillRect(X+x,Y+y,w,h)};
 if(k==0){r('#6db1f5',2,5,12,5);r('#2f6fc4',2,10,12,4);r('#fbf6ea',2,10,12,1);r('#f7c948',3+((t*2|0)%9),6,2,2)}
 else if(k==1){r('#fbf6ea',2,5,12,9);r('#ef5d78',5,7,2,1);r('#ef5d78',9,7,2,1);r('#ef5d78',4,8,8,2);r('#ef5d78',5,10,6,1);r('#ef5d78',6,11,4,1);r('#ef5d78',7,12,2,1)}
 else if(k==2){r('#3f8fe0',2,5,12,9);const x=3+((t*4|0)%9);r('#f2b84b',x,9,3,2);r('#f2b84b',x-1,8,1,1);r('#f2b84b',x-1,11,1,1);r('#fbf6ea',4,6+((t*2|0)%3),1,1)}
 else{r('#1a1628',2,5,12,9);for(let s=0;s<5;s++)if(Math.sin(t*3+s*2)>-.3)r('#fbf6ea',3+s*2,6+(s*3)%6,1,1);r('#f3dc9c',11,6,2,2)}
 if(!G.rf[i]||revealed.has(i))glows.push([X+8,Y+10,'t'])}
// The fire in a fireplace: three flickering tongues over the logs.
function flames(i,X,Y,m){
 for(let k=0;k<3;k++){const h=calm?4:3+Math.round(1.2+Math.sin(now*9+k*2.3)*.9+Math.sin(now*13.7+k)*.7),x=X+5+k*2;
  cx.fillStyle=m?'#8d8a96':'#ef7d3c';cx.fillRect(x,Y+19-h,2,h);cx.fillStyle=m?'#c9c6cf':'#f7c948';cx.fillRect(x,Y+21-h,2,Math.max(1,h-3))}
 cx.fillStyle=m?'#d9d6de':'#fbf6ea';cx.fillRect(X+7,Y+17,2,2);
 if(!G.rf[i]||revealed.has(i))glows.push([X+8,Y+15,'f'])}
// In a hammock, it sways, and after a while you doze.
function drawLying(w){const p=G.p[w],h=HERO[w][0][0],ham=G.o[tileOf(p)]=='H',x=Math.round(p.x+(ham&&!calm?Math.sin(now*1.6)*1.5:0)),y=Math.round(p.y-(ham?4:0));
 if(!ham){cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(x-10,y-3,20,3)}
 cx.save();cx.translate(x,y-8);cx.rotate(-Math.PI/2);cx.drawImage(sheet,h.x,h.y,16,20,-8,-10,16,20);cx.restore();if(ham&&now-(p.lieT??now)>5)hammockZs(x,y)}
function lineTo(x0,y0,x1,y1,c){const m=Math.max(1,Math.abs(x1-x0),Math.abs(y1-y0));cx.fillStyle=c;for(let k=0;k<=m;k++)cx.fillRect(Math.round(x0+(x1-x0)*k/m),Math.round(y0+(y1-y0)*k/m),1,1)}
// A rod, a line and a float bobbing on the water in front. On a bite the float dips, and the one fishing sees a "!".
function fishLine(w){const p=G.p[w],i=facing(p);if(i<0)return;const[dx,dy]=DIR[p.dir],bite=fishing[w]?.bite>0;
 const hx=Math.round(p.x+dx*7+(dy?6:0)),hy=Math.round(p.y-12),tx=Math.round(p.x+dx*14+(dy?8:0)),ty=Math.round(p.y-22+dy*3);
 const bx=cx8(i)-1,by=(i/W|0)*T+7+(calm?0:bite?(now*14&1)*2:Math.round(Math.sin(now*2.2+w)));
 lineTo(hx,hy,tx,ty,'#74402f');lineTo(tx,ty,bx+1,by,'rgba(251,246,234,.6)');
 cx.fillStyle='#1a1628';cx.fillRect(bx-1,by-1,5,5);cx.fillStyle='#ef5d78';cx.fillRect(bx,by,3,2);cx.fillStyle='#fbf6ea';cx.fillRect(bx,by+2,3,1);
 if(bite&&mine.includes(w)){cx.fillStyle='#f7c948';cx.fillRect(bx+1,by-10,2,5);cx.fillRect(bx+1,by-4,2,1)}}
// Windows light up from dusk in the front wall of a roofed house with a lamp or a fire in it.
// Which walls get one is worked out again only when the island changes.
let winKey='',winList=[],winShown=[];
function litWindows(cam,camy){winShown.length=0;if(G.t<DUSK)return;
 const key=worldNo+':'+roofVer;if(key!=winKey){winKey=key;winList=[];const lit=new Map();
  for(let i=W;i<N-W;i++){const x=i%W;if(!x||x==W-1||(x&1)||!isWall(G.o[i])||!G.rf[i-W]||G.rf[i+W]||edgeOf(G.o[i+W])||!isWall(G.o[i-1])||!isWall(G.o[i+1]))continue;
   const e=enclosure(i-W);if(!e)continue;if(!lit.has(e))lit.set(e,e.cells.some(c=>G.o[c]=='l'||G.o[c]=='m'||G.o[c]=='K'));if(lit.get(e))winList.push(i)}}
 for(const i of winList){const X=i%W*T,Y=(i/W|0)*T;if(X<cam-16||X>cam+VW||Y<camy-16||Y>camy+VH+16||houseSet.has(i)||revealed.has(i))continue;winShown.push(i);glows.push([X+8,Y+14,'w'])}}
// Festival garlands: a string of paper lanterns from each lamp to the next one along, if it is close.
let garKey=-1,garList=[];
function garlands(){if(garKey==worldNo)return garList;garKey=worldNo;garList=[];const L=lamps.filter(i=>G.o[i]=='l');
 for(const a of L){let best=-1,d=99;for(const b of L){const dx=b%W-a%W;if(dx>0&&dx<=7&&Math.abs((b/W|0)-(a/W|0))<=2&&dx<d){d=dx;best=b}}if(best>=0)garList.push([a,best])}return garList}
// Lights that shine through the dark, drawn over it: windows, festival lanterns, and the sky when stargazing.
function nightLights(dark,cam,camy){
 cx.save();cx.translate(-cam,-camy);
 if(dark>.1)for(const i of winShown){const X=i%W*T+5,Y=(i/W|0)*T-6;cx.fillStyle='#1a1628';cx.fillRect(X-1,Y-1,8,8);
  cx.fillStyle='rgba(247,201,72,'+Math.min(1,dark*1.6).toFixed(2)+')';cx.fillRect(X,Y,6,6);cx.fillStyle='#1a1628';cx.fillRect(X+2,Y,1,6);cx.fillRect(X,Y+2,6,1)}
 if(festOn()||holiday()&&G.t>=DUSK-20&&G.t<DAWN)for(const[a,b]of garlands()){const x0=cx8(a),y0=(a/W|0)*T-5,x1=cx8(b),y1=(b/W|0)*T-5;
  if(Math.max(x0,x1)<cam-8||Math.min(x0,x1)>cam+VW+8||Math.max(y0,y1)<camy-20||Math.min(y0,y1)>camy+VH+30)continue;
  const n=Math.max(1,Math.abs(x1-x0)),sag=t=>Math.sin(Math.PI*t)*Math.min(10,n/6);
  cx.fillStyle='#3b3456';for(let k=0;k<=n;k+=2){const t=k/n;cx.fillRect(Math.round(x0+(x1-x0)*t),Math.round(y0+(y1-y0)*t+sag(t)),1,1)}
  for(let j=1;j<4;j++){const t=j/4,sw=calm?0:Math.round(Math.sin(now*2+j+a)*.6),x=Math.round(x0+(x1-x0)*t)-1+sw,y=Math.round(y0+(y1-y0)*t+sag(t))+1;
   cx.fillStyle='#1a1628';cx.fillRect(x-1,y,5,6);cx.fillStyle=PC[(j+a)%4];cx.fillRect(x,y+1,3,4);cx.fillStyle='#fbf6ea';cx.fillRect(x+1,y+2,1,1)}}
 cx.restore();
 if(holiday()?.fire&&dark>.4&&!indoors()&&!calm)fireworks();
 // Sky lanterns, rising over the town on a festival night.
 if(festDay()&&G.t>=NIGHT-10&&G.t<NIGHT+70&&!indoors()){for(let k=0;k<14;k++){const life=calm?(k*.37)%1:(now*.035+k/14)%1,x=Math.round((k*53+(calm?0:Math.sin(now*.5+k)*8)+30)%VW),y=Math.round(VH+10-life*(VH+30));
  cx.globalAlpha=1-life*.6;cx.fillStyle='#ef7d3c';cx.fillRect(x,y,4,5);cx.fillStyle='#f7c948';cx.fillRect(x+1,y+1,2,3);cx.fillStyle='#fbf6ea';cx.fillRect(x+1,y+4,2,1)}cx.globalAlpha=1}
 // Stargazing: the sky fills the view, with a moon, and now and then a shooting star.
 if(gazing()){cx.fillStyle='rgba(12,10,40,.42)';cx.fillRect(0,0,VW,VH);
  for(let k=0;k<64;k++){if(!calm&&Math.sin(now*1.7+k*1.3)<-.3)continue;const x=(k*131+17)%VW,y=(k*71+29)%(VH-20),b=k%7==0;cx.fillStyle=k%9?'#fbf6ea':'#f7e08a';cx.fillRect(x,y,b?2:1,b?2:1)}
  constellations();
  cx.fillStyle='#f3dc9c';[4,8,10,10,10,10,8,4].forEach((w,d)=>cx.fillRect(VW-44-w/2,14+d,w,1));
  if(star&&star.t>1){const q=(2.2-star.t)/1.2,x=star.x-q*110,y=star.y+q*50;for(let k=11;k>=0;k--){cx.fillStyle='rgba(251,246,234,'+(1-k/12).toFixed(2)+')';cx.fillRect(Math.round(x+k*2),Math.round(y-k),k?1:2,k?1:2)}}}
}

// Slow growth, so nobody can run out for good.
let grow=0,tick=0,worldNo=0,settling=true;
// How many times faster rocks and boulders come back than they first did: about a rock every 3 seconds, not 14.
const STONE_RATE=5;
function regrow(){
 const busy=i=>people().some(q=>covers(q,i))||folk.some(f=>f.open.includes(i));
 for(let i=0;i<N;i++)if(G.o[i]=='S'&&Math.random()<.12&&!busy(i))G.o[i]='T';
 // Raw materials only ever come back past the bridge, on open ground, so the building land stays tidy.
 // About a rock every 3 seconds (STONE_RATE) while there are fewer than 20, a young tree while there are fewer than 28,
 // and now and then a big boulder while there are fewer than 4. Not right next to anyone, not in a doorway and not inside a room.
 const count=k=>{let n=0;for(let i=0;i<N;i++)if(i%W>=MZ&&(G.o[i]==k||(k=='T'&&G.o[i]=='S')))n++;return n};
 const grow1=k=>{
  const near=i=>G.p.some(p=>p.on&&Math.hypot(p.x-cx8(i),p.y-cy8(i))<30),spots=[];
  for(let i=0;i<N;i++)if(i%W>=MZ&&G.g[i]==2&&!G.o[i]&&!G.fl[i]&&!busy(i)&&!near(i)&&!blocksDoor(i))spots.push(i);
  for(let k2=0;k2<4&&spots.length;k2++){const n=rnd(spots.length),i=spots[n];if(!enclosure(i)){G.o[i]=k;break}spots.splice(n,1)}};
 for(let e=.35*STONE_RATE;e>0&&count('R')<20;e--)if(Math.random()<Math.min(1,e))grow1('R');
 if(count('T')<28&&Math.random()<.3)grow1('S');
 if(count('B')<4&&Math.random()<.04*STONE_RATE)grow1('B');
 save();
}
// Rain waters dry crops. In winter everything grows slower.
// In the desert, watered crops dry out again unless someone keeps watering them. On the polar island it is always winter.
const DRY={x:'0',y:'1',z:'2'};
function crops(){const slow=LV==0&&season()==3||LV==5?1/40:1/15,rain=wet()?1/8:0,heat=LV==3?1/25:0;
 for(let i=0;i<N;i++){const o=G.o[i],n=GROW[o];if(n&&Math.random()<slow)G.o[i]=n;else if(n&&!G.rf[i]&&Math.random()<heat)G.o[i]=DRY[o];else if(WET[o]&&!G.rf[i]&&Math.random()<rain)G.o[i]=WET[o]}}

// ---------- night creatures ----------
const ACTS=[['listen','Listen'],['sing','Sing'],['joke','Joke'],['give','Give a crop'],['shoo','Shoo']];
const FOES={
 smudge:{name:'Smudge',like:'sing',need:3,
  idle:['Smudge is dripping on everything.','Smudge hums one wrong note, over and over.','Smudge leaves a mark, then looks sorry.'],
  listen:'It says "blup". You nod. It feels a little heard.',sing:'You sing. It drips in time. It loves this.',joke:'It does not get it, but it wobbles politely.',
  calm:'Smudge is not a stain any more. It would like to stay.',pal:['Blup.','Blup? Blup.','Smudge has been practising. It hums the right note now.']},
 moth:{name:'Moth',like:'listen',need:3,
  idle:['Moth is looking for a lamp it once knew.','Dust falls off Moth like old snow.','Moth circles you, twice, to be sure.'],
  listen:'It tells you about the lamp. You let it finish. Nobody ever does.',sing:'It flutters a bit closer to the song.',joke:'"What is a moth\'s favourite" - it has already left for a light. It comes back.',
  calm:'Moth has decided your lamps are good lamps. It will stay.',pal:['I like it here. Eleven out of ten lamps.','I watered something. I hope it was a plant.','The moon is just a lamp nobody can place.']},
 scribble:{name:'Scribble',like:'joke',need:3,
  idle:['Scribble is all corners and no plan.','Scribble was meant to be a drawing of a dog.','Scribble crosses itself out and starts again.'],
  listen:'It makes a noise like a pencil. You say "go on".',sing:'It tries to underline your song.',joke:'It laughs so hard that a line comes loose.',
  calm:'Scribble is pleased with its shape at last. It will stay.',pal:['I am a dog now. Officially.','I drew you a map. It is mostly me.','Do not tidy me up. I like the loose ends.']},
};
// The boss of the level you are on.
Object.defineProperty(FOES,'boss',{get:()=>({need:5,pal:[''],...BOSSES[LV]})});
const lampNear=(x,y,r)=>{for(const i of lamps)if((G.o[i]=='l'||G.o[i]=='m'||G.o[i]=='K'||G.o[i]=='9')&&Math.hypot(cx8(i)-x,cy8(i)-y)<(G.o[i]=='9'?r*2:r))return i;return -1};
function nightfall(){
 const kinds=['smudge','moth','scribble'],n=Math.min(3,1+(G.day>>1))+(LV==2?1:0),shore=[],build=[];
 const close=i=>G.p.some(p=>p.on&&Math.abs(cx8(i)-p.x)<420&&Math.abs(cy8(i)-p.y)<300);
 for(let i=0;i<N;i++)if(G.g[i]==1&&close(i)&&lampNear(cx8(i),cy8(i),52)<0)shore.push(i);
 if(!shore.length)for(let i=0;i<N;i++)if(G.g[i]==1&&close(i))shore.push(i);
 if(!shore.length)for(let i=0;i<N;i++)if(G.g[i]==1)shore.push(i);
 for(const i of shore)if(i%W<ZONE)build.push(i);
 const add=(k,from)=>{const i=from[rnd(from.length)]??at(TOWN_X,MID);foes.push({id:foeId=foeId%250+1,kind:k,x:cx8(i),y:cy8(i),tx:cx8(i),ty:cy8(i),by:-1,wait:1})};
 G.tired=[];
 // A festival night: sky lanterns go up, and every pair standing together gets some love.
 const fest=festDay();
 if(fest){moment(null,'The '+festName()+': sky lanterns over the town.');
  for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)if(G.p[a].on&&G.p[b].on&&gap(a,b)<=LOVE_NEAR+10){const key=pairKey(a,b);G.love[key]=loveOf(a,b)+3;showLove(a,b,11,3);tell('love',a,b,11,3)}}
 // The boss comes to the building land, the night after it is all coloured in, and every night after until it is calm.
 if(G.pct>=100&&!G.won&&G.beat.length&&!stillToFace().length)bossCheck();
 else if(G.pct>=100&&!G.won){add('boss',build.length?build:shore);const K=FOES.boss,left=stillToFace();
  talk('Night '+G.day,K.name+' is here. Each of you has to calm it once, one at a time.'+(G.beat.length&&left.length?' Still to face it: player '+left.map(i=>i+1).join(' and ')+'.':''));tune([196,185,174])}
 else if(G.peace||fest)talk('Night '+G.day,fest?'The '+festName()+'! Lanterns drift up over the town. No creature comes near tonight.':'A quiet night. Nothing comes ashore.');
 else{for(let k=0;k<n;k++)add(kinds[(G.day+k-1)%3],shore);talk('Night '+G.day,n>1?'Shapes are coming ashore.':'Something is coming ashore.')}
}
const stillToFace=()=>G.p.map((p,i)=>i).filter(i=>G.p[i].on&&!G.beat.includes(i));
// Everyone still on the island has calmed the guardian (whoever had not has gone): the island is done.
// On the island's own device, every second and at nightfall, so nobody is left with a guardian they cannot finish.
function bossCheck(){if(guest()||G.won||!G.beat.length||stillToFace().length)return false;
 foes=foes.filter(f=>f.kind!='boss');levelDone();hud();save();return true}
// Night creatures float over everything but walls, inner walls and locked doors, so a closed house keeps them out.
const foeFree=(x,y)=>{for(const X of[x-4,x+4])for(const Y of[y-6,y-1]){const tx=Math.floor(X/T),ty=Math.floor(Y/T);if(!inside(tx,ty))return false;const j=at(tx,ty),o=G.o[j];if(isWall(o)||o=='i'||locked(j))return false}return true};
function foeStep(f,nx,ny){
 if(!foeFree(f.x,f.y)){f.x=nx;f.y=ny;return}   // caught in something just built: let it out
 if(foeFree(nx,ny)){f.x=nx;f.y=ny}else if(foeFree(nx,f.y))f.x=nx;else if(foeFree(f.x,ny))f.y=ny;
}
function foeAI(dt){
 for(const f of foes){
  if(f.by>=0)continue;const boss=f.kind=='boss';
  const dx=f.tx-f.x,dy=f.ty-f.y,m=Math.hypot(dx,dy),s=(boss?12:19)*dt;
  if(m>2){const ox=f.x,oy=f.y;foeStep(f,f.x+dx/m*s,f.y+dy/m*s);
   if(Math.hypot(f.x-ox,f.y-oy)<s*.4){if((f.stuck=(f.stuck||0)+dt)>.6){f.stuck=0;f.tx=f.x;f.ty=f.y;f.wait=.3}}else f.stuck=0}
  else if((f.wait-=dt)<0){f.wait=2+Math.random()*3;
   const i=at(Math.floor(f.x/T),Math.floor((f.y-3)/T));
   if(f.kind!='moth'&&!boss&&G.o[i]=='3'){G.o[i]='';talk(FOES[f.kind].name,'It ate a ripe crop. A lamp close by would keep it away.');changed()}
   let pick=[];
   if(boss)pick=[...Array(N).keys()].filter(i=>G.g[i]&&i%W<ZONE&&!solidObj(G.o[i]));
   else if(f.kind=='moth')pick=[...Array(N).keys()].filter(i=>G.o[i]=='l');
   else{pick=[...Array(N).keys()].filter(i=>G.o[i]=='3'&&lampNear(cx8(i),cy8(i),52)<0);
    if(!pick.length)pick=[...Array(N).keys()].filter(i=>G.g[i]&&goal[i]&&lampNear(cx8(i),cy8(i),52)<0)}
   if(!pick.length)pick=[...Array(N).keys()].filter(i=>G.g[i]);
   const by=pick.filter(i=>Math.abs(cx8(i)-f.x)<220&&Math.abs(cy8(i)-f.y)<160);if(by.length)pick=by;
   const j=pick[rnd(pick.length)];f.tx=cx8(j);f.ty=cy8(j)+(f.kind=='moth'?8:0)}
  if(f.kind!='moth'&&!boss){const L=lampNear(f.x,f.y,46);if(L>=0){const a=f.x-cx8(L),b=f.y-cy8(L),d=Math.hypot(a,b)||1;foeStep(f,f.x+a/d*30*dt,f.y+b/d*30*dt);f.wait=Math.min(f.wait,.3);f.tx=f.x;f.ty=f.y}}
  f.x=Math.max(8,Math.min(W*T-8,f.x));f.y=Math.max(16,Math.min(H*T-4,f.y));
 }
}
// Calmed creatures wander, and water dry crops they pass.
// A pet follows its player, a step behind, and still waters dry crops on the way.
// Pets are night creatures from the sea: water does not stop them, but walls, furniture, buildings and vehicles do.
const petBlocked=(x,y)=>!inside(x,y)||solidObj(G.o[at(x,y)])||locked(at(x,y))||parked.has(at(x,y))||(bldNow(),bldMap[at(x,y)]>0);
const petFree=(x,y)=>{for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1])if(petBlocked(Math.floor(X/T),Math.floor(Y/T)))return false;return true};
// A step towards where a pet is going: straight on, or sliding along whatever is in the way. False if it cannot move.
function petStep(f,sx,sy){if(petFree(f.x+sx,f.y+sy)){f.x+=sx;f.y+=sy;return true}if(sx&&petFree(f.x+sx,f.y)){f.x+=sx;return true}if(sy&&petFree(f.x,f.y+sy)){f.y+=sy;return true}return false}
function palAI(dt){for(const f of G.pals){f.tx??=f.x;f.ty??=f.y;f.wait??=1;
 const o=f.own>=0?G.p[f.own]:null;f.nap=false;
 if(o?.on&&!o.inB){if(isNight()){if((f.napT=(f.napT||0)-dt)<=0){f.napT=2;f.spot=napSpot(o)}}else f.spot=null;
  if(f.spot){const dx=f.spot[0]-f.x,dy=f.spot[1]-f.y,m=Math.hypot(dx,dy);f.nap=m<3;if(m>2){const s=Math.min(m,30*dt);petStep(f,dx/m*s,dy/m*s);if(Math.hypot(f.spot[0]-f.x,f.spot[1]-f.y)<m-s*.4)f.stuck=0;else if((f.stuck=(f.stuck||0)+dt)>2){f.x=f.spot[0];f.y=f.spot[1];f.stuck=0}}continue}
 const[ox,oy]=DIR[o.dir];f.tx=o.x-ox*16+(oy?10:0);f.ty=o.y-oy*12+(ox?3:0);if(!petFree(f.tx,f.ty)){f.tx=o.x;f.ty=o.y}const m=Math.hypot(f.tx-f.x,f.ty-f.y);
  // Far behind, stuck for two seconds, or inside something: it hops to its owner.
  if(m>260||(f.stuck||0)>2||!petFree(f.x,f.y)){f.x=f.tx;f.y=f.ty;f.stuck=0}else if(m>3){const s=Math.min(m,(m>40?70:30)*dt);petStep(f,(f.tx-f.x)/m*s,(f.ty-f.y)/m*s);f.stuck=Math.hypot(f.tx-f.x,f.ty-f.y)<m-s*.4?0:(f.stuck||0)+dt}
  if((f.wait-=dt)<0){f.wait=1;const i=tileOf(f);if(i>=0&&WET[G.o[i]]){G.o[i]=WET[G.o[i]];chips(i,'b')}}continue}
 const dx=f.tx-f.x,dy=f.ty-f.y,m=Math.hypot(dx,dy);
 // Wandering: blocked for two seconds, it picks somewhere else to go.
 if(m>2){petStep(f,dx/m*14*dt,dy/m*14*dt);if(Math.hypot(f.tx-f.x,f.ty-f.y)<m-14*dt*.4)f.stuck=0;else if((f.stuck=(f.stuck||0)+dt)>2){f.stuck=0;f.tx=f.x;f.ty=f.y;f.wait=0}}
 else if((f.wait-=dt)<0){f.wait=2+Math.random()*4;const i=at(Math.floor(f.x/T),Math.floor((f.y-3)/T));if(WET[G.o[i]]){G.o[i]=WET[G.o[i]];chips(i,'b')}
  let pick=[...Array(N).keys()].filter(i=>WET[G.o[i]]);if(!pick.length||Math.random()<.4)pick=[...Array(N).keys()].filter(i=>G.g[i]&&!solidObj(G.o[i]));
  const by=pick.filter(i=>Math.abs(cx8(i)-f.x)<160&&Math.abs(cy8(i)-f.y)<120);if(by.length)pick=by;
  const j=pick[rnd(pick.length)];if(j!=null){f.tx=cx8(j);f.ty=cy8(j)}}}}
function resolve(id,w,out){
 const k=foes.findIndex(f=>f.id==id&&f.by==w);if(k<0)return;const f=foes[k],K=FOES[f.kind],boss=f.kind=='boss';
 if(out=='faint'){f.by=-1;f.wait=3;const n=Math.min(3,G.inv.wood);G.inv.wood-=n;
  if(boss){if(!G.tired.includes(w))G.tired.push(w);talk(K.name,'Player '+(w+1)+' has to rest until tomorrow night.'+(n?' It took '+n+' of your wood, too.':''))}
  else if(n)talk(K.name,'It wandered off with '+n+' of your wood.')}
 // A boss only goes once every player on the island has calmed it.
 else if(boss){f.by=-1;f.wait=2;
  if(out=='calm'){if(!G.beat.includes(w))G.beat.push(w);const left=stillToFace();
   if(left.length)talk(K.name,'Player '+(w+1)+' got through to it. Still to face it: player '+left.map(i=>i+1).join(' and ')+'.');
   else{foes.splice(k,1);levelDone()}}}
 else{foes.splice(k,1);
  if(out=='shoo')pop(at(Math.floor(f.x/T),Math.floor((f.y-3)/T)),'stone',2);
  else{G.pals.push({kind:f.kind,x:f.x,y:f.y});if(G.pals.length>8)G.pals.shift();pop(at(Math.floor(f.x/T),Math.floor((f.y-3)/T)),'seed',2)}}
 hud();save();
}
// The level is done: the land keeps its colour, and a plane lands on the west side. The last level ends the game.
function levelDone(){
 G.won=true;recolour();tune([523,659,784,1047]);moment('lvl'+G.lvl,'The colour came back to the '+LEVELS[G.lvl].name+'.');
 if(G.lvl>=LAST){tell('end');ending();return}
 G.top=Math.max(G.top,G.lvl+1);
 talk(LEVELS[G.lvl].name,BOSSES[G.lvl].name+' is calm for good. Now a plane comes when you call it: press N, or Call plane at the top. It lands on the west side; go to it together to fly on to the '+LEVELS[G.lvl+1].name+'.');
}
function ending(){
 tune([523,659,784,1047,784,1047]);
 if(!calm)for(let n=0;n<90;n++)bits.push({x:Math.round(camX)+rnd(VW),y:Math.round(camY)-rnd(160),vy:30+rnd(40),t:7,c:'pygbw'[rnd(5)]});
 $('endtext').textContent='It took '+G.day+(G.day==1?' day':' days')+' to bring the colour back to all six islands. '+G.pals.length+(G.pals.length==1?' creature':' creatures')+' of the night decided to stay on this one.';
 $('end').hidden=false;$('keep').focus();
}

// ---------- the calming box ----------
const BX=122,BY=112,BW=140,BH=92;
function startBattle(f,w){
 if(guest())send('b',G.p[w],f.id);f.by=w;
 B={id:f.id,w,kind:f.kind,mood:0,shoo:0,hearts:f.kind=='boss'?5:4,prev:'',turn:0,sel:0,shots:[],t:0,phase:'menu'};
 lastSay=null;tune([330,262,330,392]);menu(FOES[f.kind].idle[0]);
}
function menu(text){B.phase='menu';B.text=text;B.t=0;
 const row=document.createElement('div');row.className='acts';
 ACTS.forEach(([id,label],n)=>{const b=document.createElement('button');b.textContent=id=='give'?label+' ('+G.inv.food+')':label;b.onclick=()=>{B.sel=n;choose()};b.onpointerenter=()=>{B.sel=n;mark()};row.append(b)});
 fillSay(FOES[B.kind].name,text);$('say').append(row);$('say').hidden=false;$('say').classList.remove('top');mark();setText('hint',advice())}
const mark=()=>document.querySelectorAll('.acts button').forEach((b,n)=>b.ariaPressed=n==B.sel);
function choose(){
 if(B?.phase!='menu')return;const K=FOES[B.kind],a=ACTS[B.sel][0];let text;
 if(a=='give'){if(G.inv.food<1){beep(90,.1);menu('You have no crops to give. Plant some in the daytime.');return}
  if(guest())send('e',G.p[B.w]);G.inv.food--;hud();B.mood+=2;B.hearts=Math.min(B.hearts+1,5);text='It eats the crop slowly. You feel better too.'}
 else if(a=='shoo'){if(B.kind=='boss')text=K.shoo||'You wave your arms. It does not even notice.';else{B.shoo++;text=B.shoo>1?'It leaves in a hurry and drops some stones.':'It backs away. One more should do it.'}}
 else{const again=B.kind=='boss'&&a==B.prev;B.mood+=again?0:a==K.like?2:1;text=again?'It has just heard that. Try something else.':K[a]}
 B.prev=a;beep(600,.05);
 const done=B.shoo>1?'shoo':B.mood>=K.need?'calm':'';
 B.phase=done?'over':'reply';B.out=done;B.t=0;B.dur=1.6+text.length/40;
 if(done=='calm'){text+=' '+K.calm;B.dur+=2.4;tune([392,494,587,784])}
 fillSay(K.name,text);
}
function advance(){
 if(B.phase=='over'){const{id,w,out}=B;B=null;closeSay();guest()?send('r',G.p[w],id,out):resolve(id,w,out);hud();return}
 if(B.phase=='reply'){B.phase='dodge';B.t=0;setText('hint',advice());B.next=0;B.turn++;B.shots=[];$('say').hidden=true;
  // A boss is faced alone: only that player's spark is in the box.
  B.souls=(B.kind=='boss'?[B.w]:mine.filter(w=>G.p[w].on)).map((w,k,a)=>({w,x:BX+BW*(k+1)/(a.length+1),y:BY+BH*.6}));B.inv=1}
}
function battle(dt){
 B.t+=dt;
 if(B.phase=='reply'||B.phase=='over'){if(B.t>B.dur)advance();return}
 if(B.phase!='dodge')return;
 B.inv=Math.max(0,B.inv-dt);
 for(const s of B.souls){const ds=heldBy(s.w);let vx=0,vy=0;for(const d of ds){vx+=DIR[d][0];vy+=DIR[d][1]}
  const v=78*dt/(vx&&vy?1.414:1);s.x=Math.max(BX+5,Math.min(BX+BW-5,s.x+vx*v));s.y=Math.max(BY+5,Math.min(BY+BH-5,s.y+vy*v))}
 // Bosses take turns through their own moves, and get a little harder each level.
 const boss=B.kind=='boss',mv=BOSSES[LV].moves,kind=boss?mv[(B.turn-1)%mv.length]:B.kind,hard=boss?1.12+LV*.05:1,L=boss?6.5:5;
 if(B.t<L-1&&(B.next-=dt)<=0){
  if(kind=='smudge'){B.next=.27/hard;B.shots.push({x:BX+4+rnd(BW-8),y:BY-2,vx:0,vy:(48+rnd(26))*hard,w:4,h:6})}
  if(kind=='moth'){B.next=.42/hard;const l=rnd(2);const y=BY+8+rnd(BH-16);B.shots.push({x:l?BX-3:BX+BW+3,y,y0:y,vx:(l?56:-56)*hard,vy:0,wave:1,w:6,h:4})}
  if(kind=='scribble'){B.next=.8/hard;const s=B.souls[rnd(B.souls.length)],v=rnd(2);B.shots.push(v?{x:Math.round(s.x),y:BY+BH/2,w:9,h:BH,warn:.65}:{x:BX+BW/2,y:Math.round(s.y),w:BW,h:9,warn:.65})}
  if(kind=='vines'){B.next=.9/hard;const s=B.souls[0];for(const x of[Math.round(s.x),BX+8+rnd(BW-16)])B.shots.push({x,y:BY+BH/2,w:9,h:BH,warn:.7})}
  if(kind=='bubbles'){B.next=.3/hard;const x=BX+4+rnd(BW-8);B.shots.push({x,x0:x,y:BY+BH+3,vx:0,vy:-(40+rnd(20))*hard,w:5,h:5,wob:1})}
  if(kind=='burst'){B.next=.75/hard;const s=B.souls[0];B.shots.push({x:Math.round(s.x),y:Math.round(s.y),w:18,h:18,warn:.7})}
  if(kind=='boulder'){B.next=.55/hard;B.shots.push({x:BX+8+rnd(BW-16),y:BY-6,vx:0,vy:(34+rnd(14))*hard,w:12,h:12})}
  if(kind=='roll'){B.next=.6/hard;const l=rnd(2);B.shots.push({x:l?BX-4:BX+BW+4,y:BY+BH-7-rnd(3)*14,vx:(l?70:-70)*hard,vy:0,w:8,h:8})}
  if(kind=='sweep'){B.next=1.15;const g=BY+16+rnd(BH-32),l=rnd(2),x=l?BX-4:BX+BW+4,vx=l?62:-62;for(const[a,b]of[[BY,g-13],[g+13,BY+BH]])if(b>a)B.shots.push({x,y:(a+b)/2,vx,vy:0,w:7,h:b-a})}
 }
 for(const s of B.shots){s.age=(s.age||0)+dt;if(s.warn!=null){s.live=s.age>s.warn;if(s.age>s.warn+.3)s.dead=1;continue}
  s.live=true;s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.wave)s.y=s.y0+Math.sin(s.age*5)*9;if(s.wob)s.x=s.x0+Math.sin(s.age*4)*6;if(s.x<BX-8||s.x>BX+BW+8||s.y>BY+BH+8||s.y<BY-10)s.dead=1}
 B.shots=B.shots.filter(s=>!s.dead);
 if(!B.inv)for(const u of B.souls)if(B.shots.some(s=>s.live&&Math.abs(s.x-u.x)<s.w/2+2&&Math.abs(s.y-u.y)<s.h/2+2)){B.hearts--;B.inv=1.1;beep(110,.2);break}
 if(B.hearts<=0){const{id,w,kind:k}=B;B=null;for(const m of mine)if(G.p[m].on&&(k!='boss'||m==w))home(G.p[m]);guest()?send('r',G.p[w],id,'faint'):resolve(id,w,'faint');
  beep(80,.5);hint('You fainted, and woke up in the middle of the island.');return}
 if(B.t>L){const K=FOES[B.kind];menu(K.idle[B.turn%K.idle.length])}
}
function drawBattle(){
 cx.imageSmoothingEnabled=false;
 cx.fillStyle='#0f0c1a';cx.fillRect(0,0,384,240);
 const s=S[B.kind],k=B.kind=='boss'?5:4,bob=calm?0:Math.round(Math.sin(now*3)*2),w=s.w*k;
 cx.fillStyle='#4a4168';cx.fillRect(132,6,120,84);cx.fillStyle='#8478ad';cx.fillRect(136,10,112,76);
 cx.drawImage(sheet,s.x,s.y,s.w,s.h,192-w/2,(B.kind=='boss'?8:16)+bob,w,s.h*k);
 // mood
 const need=FOES[B.kind].need;for(let n=0;n<need;n++){cx.fillStyle=n<B.mood?'#62c462':'#4a4168';cx.fillRect(192-need*7+n*14,96,12,5)}
 for(let n=0;n<B.hearts;n++)spark(14+n*12,14,'#fbf6ea');
 if(B.phase!='dodge')return;
 cx.fillStyle='#fbf6ea';cx.fillRect(BX-3,BY-3,BW+6,BH+6);cx.fillStyle='#0f0c1a';cx.fillRect(BX,BY,BW,BH);
 cx.save();cx.beginPath();cx.rect(BX,BY,BW,BH);cx.clip();
 for(const s of B.shots){cx.fillStyle=s.warn!=null&&!s.live?'#4a4168':'#fbf6ea';cx.fillRect(Math.round(s.x-s.w/2),Math.round(s.y-s.h/2),s.w,s.h)}
 cx.restore();
 if(!(B.inv>0&&now*12&1))for(const u of B.souls)spark(Math.round(u.x),Math.round(u.y),PC[u.w]);
}
// Each player is a small spark of their own colour.
function spark(x,y,c){cx.fillStyle=c;cx.fillRect(x-1,y-4,2,8);cx.fillRect(x-4,y-1,8,2);cx.fillRect(x-2,y-2,4,4)}

// ---------- sound ----------
let ac,loud=true,quiet=false;
// Only one tab plays sound: a tab you are not looking at stays silent (a host tab keeps the game running in the
// background), and when two windows of the game are open, the one you used last plays and the others go quiet.
const soundBc=typeof BroadcastChannel=='function'?new BroadcastChannel('faded-isle-sound'):null;
if(soundBc)soundBc.onmessage=()=>{quiet=true;hush()};
function claimSound(){quiet=false;soundBc?.postMessage(1)}
addEventListener('focus',claimSound);addEventListener('pointerdown',claimSound);
const mute=()=>!loud||!ac||ac.state!='running'||document.hidden||quiet;
function beep(f,d,when=0,vol=.04,type='square'){if(mute())return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+when;
 o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.linearRampToValueAtTime(0,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}
const tune=a=>a.forEach((f,k)=>beep(f,.12,k*.1));
// Short loops: day, night, creature, and a soft lullaby for nights indoors. 0 is a rest.
const LOOPS={lull:[262,0,0,330,0,0,392,0,0,330,0,0,294,0,0,0,247,0,0,294,0,0,349,0,0,294,0,0,262,0,0,0],day:[262,0,330,392,0,330,440,0,392,0,330,294,0,330,262,0],night:[165,0,0,196,0,0,220,0,196,0,0,147,0,0,0,0],foe:[147,147,0,175,147,0,196,175,147,147,0,220,196,0,175,0]};
let beat=0,beatN=0;
function music(dt){if(roomMusic(dt))return;if((beat-=dt)>0)return;
 // At the piano the music rests. Close to a music box with a tune, it plays that instead.
 if(!B&&mine.some(w=>G.p[w]?.on&&G.p[w].pose==5)){beat=.3;return}
 const box=B?-1:boxNear();if(box>=0){beat=.3;const v=+G.things[box][1][beatN++%16];if(v)beep(TUNE[v],.45,0,.02,'triangle');return}
 const lull=!B&&(isNight()&&indoors()||inHammock()),k=B?'foe':lull?'lull':isNight()?'night':'day',L=LOOPS[k];beat=B?.17:lull?.42:.3;
 const f=L[beatN++%L.length];if(lull){if(f)beep(f,.9,0,.016,'triangle');if(beatN%12==1)beep(L[(beatN-1)%L.length]/2||131,1.2,0,.012,'triangle');return}
 if(f)beep(f,B?.12:.24,0,.012);if(beatN%8==1)beep(L[0]/2,.4,0,.014)}
// The island's own sounds, quietly under the music: rain (muffled on the roof when you are indoors), waves near the sea,
// birds by day, crickets at night and a crackle by a fire. One second of noise, at a low rate, feeds them all.
let amb=null,ambT=0;
function ambience(dt){
 if(!ac||ac.state!='running')return;
 if(!amb){const n=ac.createBuffer(1,8000,8000),d=n.getChannelData(0);for(let i=0;i<8000;i++)d[i]=Math.random()*2-1;
  const src=ac.createBufferSource();src.buffer=n;src.loop=true;
  const layer=(f,q)=>{const fl=ac.createBiquadFilter(),g=ac.createGain();fl.type='lowpass';fl.frequency.value=f;fl.Q.value=q;g.gain.value=0;src.connect(fl).connect(g).connect(ac.destination);return{fl,g}};
  amb={n,rain:layer(1500,.5),sea:layer(420,.7)};src.start()}
 if((ambT-=dt)>0)return;ambT=.25;
 const on=!mute()&&started&&!B,inn=indoors(),t=ac.currentTime,p=G.p[mine[0]];
 amb.rain.fl.frequency.setTargetAtTime(inn?420:1500,t,.3);
 amb.rain.g.gain.setTargetAtTime(on&&wet()?(G.wx.k=='storm'?1.6:1)*(inn?.06:.035):0,t,.5);
 amb.sea.g.gain.setTargetAtTime(on?seaNear()*(inn?.25:1)*(.028+.022*Math.sin(now*.8)):0,t,.4);
 if(!on||!p?.on)return;
 if(fireNear(p)&&Math.random()<.7)crackle();
 if(!inn&&Math.random()<(G.wx.k=='wind'||G.wx.k=='storm'?.3:.025)&&chimesNear(p))chime();
 if(inn||wet()||G.wx.k=='snow'||LV==5)return;
 if(!isNight()&&G.t<DUSK&&Math.random()<.06)bird();
 if(isNight()&&Math.random()<.22)cricket();
}
function hush(){if(amb){amb.rain.g.gain.value=0;amb.sea.g.gain.value=0}}
function seaNear(){const p=G.p[mine[0]];if(!p?.on)return 0;const X=Math.floor(p.x/T),Y=Math.floor(p.y/T);let n=0;
 for(let y=Y-6;y<=Y+6;y+=2)for(let x=X-8;x<=X+8;x+=2)if(inside(x,y)&&!G.g[at(x,y)]&&!G.fl[at(x,y)])n++;return Math.min(1,n/18)}
function chirp(f0,f1,d,when,vol){const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+when;o.type='sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+d*.2);g.gain.linearRampToValueAtTime(0,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.02)}
const bird=()=>{const b=2200+Math.random()*1400,n=2+rnd(3);for(let k=0;k<n;k++)chirp(b,b*1.35,.07,k*.11,.012)};
const cricket=()=>{const f=4300+Math.random()*500;for(let k=0;k<4;k++)chirp(f,f,.03,k*.06,.004)};
function crackle(){const s=ac.createBufferSource(),g=ac.createGain(),h=ac.createBiquadFilter(),t=ac.currentTime,d=.02+Math.random()*.04;s.buffer=amb.n;h.type='highpass';h.frequency.value=1800;
 g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(h).connect(g).connect(ac.destination);s.start(t,Math.random()*.9,d)}

// ---------- interface ----------
function icon(c,name){const x=c.getContext('2d'),s=S[name];if(name=='marble'){marbleTile(x,0,0,1);return}if(name=='carpet'){carpetTile(x,0,0,1,9);return}if(PATHS[name]){pathArt(x,0,0,0,0,0,PATHS[name],(a,b)=>b==0);return}if(name=='M'){x.save();x.scale(.66,.66);drawVeh(x,{k:0,x:12,y:20,d:3,c:0},null);x.restore();return}if(name=='7'||name=='8'){x.save();x.scale(.8,.8);drawVeh(x,{k:VEH[name],x:10,y:17,d:3,c:name=='7'?4:1},null);x.restore();return}if(name=='O'){const r=(c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(a,b,w,h)},L='#d9d6de',ring=c=>{r(L,c-2,7,5,1);r(L,c-2,12,5,1);r(L,c-3,8,1,4);r(L,c+3,8,1,4)};ring(3);ring(13);r('#62c462',3,9,10,1);r('#62c462',6,5,1,4);r('#62c462',12,5,1,4);r(L,4,4,4,1);r(L,11,4,3,1);return}if(name=='W'){bldIcon(x);return}if(name=='u'){drawFurn(x,'c',0,-7,0);return}if(GOODS_ART[name]){goodsArt(x,name,0,0);return}if(name=='+'){x.save();x.scale(11/16,16/24);x.translate(3.6,0);drawFurn(x,'6',0,0,0);x.restore();return}if(TOOL_ICON[name]){for(const[k,a,b,w,h]of TOOL_ICON[name]){x.fillStyle=P[k][0];x.fillRect(a,b,w,h)}return}if(name=='Z'){pathArt(x,0,0,0,0,0,6,(a,b)=>b==0);return}if(name=='#'){const r=(c,a,b,w,h)=>{x.fillStyle=c;x.fillRect(a,b,w,h)},L='#f4f1ea';r('#3e3a49',0,0,16,16);for(const a of[0,5,10,15]){r(L,a,0,1,5);r(L,a,11,1,5)}r(L,0,0,16,1);r(L,0,15,16,1);r('#ef5d78',6,1,3,4);r('#3f8fe0',5,5,6,6);r(L,7,6,1,4);r(L,7,6,3,1);r(L,9,6,1,3);r(L,7,8,3,1);return}if(name=='J'){x.save();x.scale(11/16,16/24);x.translate(3.6,0);drawLight(x,0,0,0,0);x.restore();return}if(name=='i'){x.save();x.scale(11/16,16/24);x.translate(3.6,0);drawInner(x,0,0,0,0);x.restore();return}s.h>16?x.drawImage(sheet,s.x,s.y,16,24,2.5,0,11,16):x.drawImage(sheet,s.x,s.y,16,16,0,0,16,16)}
for(const k of RES)icon($('i'+k),k);
[0,1].forEach(w=>{ITEMS.forEach((it,n)=>{const b=document.createElement('button'),c=document.createElement('canvas');c.width=c.height=16;
 b.append(c);b.title=b.ariaLabel=it.name+', costs '+costText(it)+(it.tip?'. '+it.tip:'');b.onclick=()=>{useNext(G.p[mine[w]],n);b.blur()};$('b'+w).append(b);icon(c,it.id=='F'?'floor':it.id=='^'?'marble':it.id=='_'?'carpet':it.id=='L'?'grass2':it.id=='0'?'3':it.id)})});
const HINTS=['Wood grows on the island to the east. Face the boat at the east shore and hit to get in, then steer across. Hit a tree three times for wood.','You have wood. Pick an item and place it to wake up the ground.','Add a door, then close the walls around it to make a room.','Close the walls into a room with at least two empty tiles inside.'];
function advice(){
 if(B)return B.phase=='dodge'?(B.kind=='boss'?'Your turn alone. ':'')+'Move your spark and do not get hit.':'Left and right to choose, hit to confirm. Fill the green bar to calm it.'+(B.kind=='boss'?' Saying the same thing twice does nothing.':'');
 const boss=foes.find(f=>f.kind=='boss');
 if(boss)return FOES.boss.name+' is here. Face it and hit to talk. Each player calms it once, one at a time.'+(G.beat.length?' Still to go: player '+stillToFace().map(i=>i+1).join(' and ')+'.':'');
 if(foes.length)return 'Face a creature and hit to talk to it. Lamps keep most of them off your crops.';
 if(G.won)return G.lvl<LAST||G.top>0?'This island is done. Press N to call the plane, which flies you to the other islands.':'The island is awake. Keep building as long as you like.';
 if(G.step<4)return HINTS[G.step];
 if(!G.harvest)return G.o.some(o=>'0123xyz'.includes(o||'-'))?'Hit a crop to water it. It needs water three times before it is ripe.':'Plant a crop on grass. Villagers trade for them, and creatures love them.';
 if(G.pct>=100)return 'The town is big enough. Tonight '+FOES.boss.name+' comes. Get some crops ready.';
 return 'Grow the town: '+HOMES_NEED[LV]+' homes with someone living in them, and the land '+COLOUR_NEED+'% coloured. Then the boss comes.';
}
let hintT=0,phase='';
function hint(t){$('hint').textContent=t;hintT=2.5}
function setText(id,t){if($(id).textContent!=t)$(id).textContent=t}
function hud(){planeUI();phoneUI();
 for(const k of RES){setText('n'+k,G.inv[k]);if(FARM_GOODS.includes(k))$('n'+k).parentNode.hidden=!G.inv[k]}
 setText('pct',G.won?'Town done':homes+'/'+HOMES_NEED[LV]+' homes · '+colourPct+'/'+COLOUR_NEED+'%');setText('clock',clockText());
 setText('wx',WX[G.wx.k]);$('p2leave').hidden=!!net.role||mine.length<2||!G.p[mine[1]]?.on;setText('lvl',(LV+1)+'. '+LEVELS[LV].name);
 mine.forEach((w,k)=>{const l=[];for(let o=0;o<4;o++)if(o!=w&&loveOf(w,o))l.push((l.length?'':'Love: ')+'P'+(o+1)+' '+loveOf(w,o));setText('v'+(k+1),l.join(', '))});
 $('sec2').hidden=mine.length<2;
 mine.forEach((w,k)=>{const p=G.p[w],it=ITEMS[p.it];setText('l'+(k+1),net.role?'You are player '+(w+1):'Player '+(w+1));$('h'+(k+1)).style.color=PC[w];$('b'+k).style.color=PC[w];
  setText('t'+(k+1),!p.on?'Press an arrow key to join':GROUPS[it.id]?GROUPS[it.id].name+': '+pieceOf(p,it.id).name+', '+costText(pieceOf(p,it.id)):it.id=='%'?'Tools: '+(TOOLS.filter((t,n)=>hasTool(n)).map(t=>t.name.toLowerCase()).join(' and ')||'none made yet'):it.id=='~'?'Paint, 1 coin a wall tile':it.name+', '+costText(it));
  [...$('b'+k).children].forEach((b,n)=>b.ariaPressed=n==p.it)});
 setText('online',net.role?'Code '+net.code+', '+G.p.filter(p=>p.on).length+' here':'Play online');
 setText('nmeal',G.meal|0);
 if(hintT<=0)setText('hint',advice());
}
// The time on this computer, in the top right corner.
const showTime=()=>{const d=new Date();setText('now',d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));$('now').dateTime=d.toISOString()};
showTime();setInterval(showTime,1000);
function fillSay(who,text){const b=document.createElement('b');b.textContent=who+': ';$('say').replaceChildren(b,text);$('say').classList.toggle('fight',!!B)}
function closeSay(){lastSay=null;$('say').hidden=true}
// Shows a line here, and passes it on. With `to`, only that player sees it.
function talk(who,text,to=-1){tell('say',who,text,to);if(to<0||mine.includes(to))showTalk(who,text)}
function showTalk(who,text){if(B)return;lastSay={who,text};sayT=0;shown=-1;$('say').hidden=false;$('say').classList.toggle('top',roomHere()>=0?roomOrigin(BLD[roomHere()])[1]+G.p[mine[0]].ry>130:G.p[mine[0]].y-camY>130)}
function start(){if(started)return;started=true;$('intro').hidden=true;$('quit').hidden=false;try{ac??=new AudioContext();ac.resume()}catch{}claimSound();hud()}
// Leave game: online, you leave the island you are on and go back to your own; either way the island is saved and
// you are back at the start screen. "Play here" carries on where you left off.
function quit(){
 if(net.role){if(!confirm('Leave the online game? You go back to your own island.'))return;leave()}
 if(B){const f=foes.find(f=>f.id==B.id);if(f)f.by=-1;B=null}
 down[0]=[];down[1]=[];closePick();closeSay();save();hush();
 started=false;$('quit').hidden=true;$('end').hidden=true;$('intro').hidden=false;hint('');$('go').focus();
}
$('quit').onclick=e=>{e.currentTarget.blur();quit()};
$('go').onclick=start;$('keep').onclick=()=>{$('end').hidden=true};
$('snd').onclick=e=>{loud=!loud;if(!loud)hush();e.target.textContent=loud?'Sound on':'Sound off';e.target.blur()};
let sure=0;
$('reset').onclick=e=>{const b=e.target;if(guest()){hint('Only the host can start a new island.');b.blur();return}
 if(!sure){b.textContent='Erase this one?';sure=setTimeout(()=>{sure=0;b.textContent='New island'},3000);return}
 clearTimeout(sure);sure=0;b.textContent='New island';b.blur();const on=G.p.map(p=>p.on);load(null);G.p.forEach((p,i)=>p.on=on[i]);hud();save()};

// ---------- input ----------
const MOVE=[{KeyS:0,KeyW:1,KeyA:2,KeyD:3},{ArrowDown:0,ArrowUp:1,ArrowLeft:2,ArrowRight:3}];
const ACT=[{KeyF:useHit,KeyG:usePlace,KeyR:useNext},{Comma:useHit,Period:usePlace,Slash:useNext}];
const down=[[],[]];
// Player 2 on a shared keyboard can step away: the island carries on as if they never joined. One of their keys brings them back.
function p2Leave(){if(net.role||mine.length<2)return;const w=mine[1],p=G.p[w];if(!p?.on)return;
 if(B){hint("Finish with the creature first.");return}
 if(pick?.w==w)closePick();dropFromBoat(w);hands=hands.filter(h=>!h.includes(w));delete askIn[w];asks=asks.filter(q=>q.from!=w&&q.to!=w);
 delete fishing[w];for(const v of G.veh)if(v.by==w)v.by=-1;
 p.on=false;p.bi=-1;p.rin=false;p.pose=0;p.walk=false;p.kite=false;p.zz=false;p.inB=false;down[1]=[];
 hud();save();tune([494,330]);hint("Player 2 has left. Any of their keys brings them back.")}
// Alone on a device, both sets of keys move the same player.
const heldBy=w=>mine.length>1?down[mine.indexOf(w)]:[...new Set([...down[0],...down[1]])];
// Two on one keyboard share one menu box: while one of them is choosing, the other cannot open a menu over it.
// Anything else they do still happens.
function press(code){const other=mine.length>1&&pick&&mine.includes(pick.w)?pick:null;press_(code);
 if(other&&pick&&pick!==other&&pick.w!=other.w){pick=other;drawPick();beep(90,.1);hint('Player '+(other.w+1)+' is choosing. Wait for them, then try again.')}}
function press_(code){
 for(const k of[0,1])if(code in MOVE[k]||code in ACT[k]||code==LOVE_KEY[k]||code==EMO_KEY[k]){
  if(!started)start();
  if(!$('end').hidden){if(code in ACT[k])$('end').hidden=true;return}
  const w=mine[k]??mine[0],p=G.p[w];
  if(funKey(k,w,code))return;
  if(!p.on){p.on=true;home(p);hud();tune([330,494]);const mate=mine.find(m=>m!=w&&G.p[m]?.on&&G.p[m].bi>=0);if(mate!=null)joinRoom(p,w,G.p[mate].bi,1)}
  // A boss is faced alone: while one player is in the fight, the other player on this keyboard waits.
  if(B?.kind=='boss'&&w!=B.w)return;
  // In bed, with no menu open: on your turn any key opens it again; otherwise the love key gets you up.
  if(asleep(w)&&!B&&!(pick&&pick.w==w)){const z=sleepOf(w);
   if(z&&!talked(z)&&turnOf(z)==w){openPillow(k,w);return}
   if(code==LOVE_KEY[k]){guest()?send('a',p,6,0):loveAct(w,6,0);return}
   hint(z&&!talked(z)?'Player '+(turnOf(z)+1)+' is thinking what to say. '+(k?'L':'E')+' gets you up.':'Fast asleep. '+(k?'L':'E')+' gets you up.');return}
  // The love menu takes this player's keys while it is open: left and right choose, love key picks, hit cancels.
  // The plane menu is the other way round: hit flies, the love key closes it. Up and down choose too.
  if(pick&&pick.w==w){
   if(code in MOVE[k]){const d=MOVE[k][code];if(d>=2||pick.plane||pick.pillow||pick.roof||pick.emo||pick.quiz||pick.phone){pick.sel=(pick.sel+(d==3||d==0?1:pick.opts.length-1))%pick.opts.length;beep(500,.02);drawPick()}}
   else if(pick.emo||pick.quiz||pick.phone?code==LOVE_KEY[k]||code==EMO_KEY[k]||ACT[k][code]==useHit||ACT[k][code]==usePlace:pick.bld?code==LOVE_KEY[k]||ACT[k][code]==useHit||ACT[k][code]==usePlace:pick.roof?ACT[k][code]==useHit||ACT[k][code]==usePlace:pick.pillow?ACT[k][code]==useHit||code==LOVE_KEY[k]:pick.plane?ACT[k][code]==useHit:code==LOVE_KEY[k])choosePick();else if(!pick.pillow&&!pick.quiz)closePick();
   return}
  if(code==EMO_KEY[k]){if(!B&&p.on)openEmote(k,w);return}
  // In a building: the love key and hit talk or use what is in front; nothing gets built.
  if(p.bi>=0&&!B&&!(code in MOVE[k])){if(ACT[k][code]==useNext)useNext(p);else if(ACT[k][code]==usePlace){beep(90,.1);hint('Nothing can be built indoors.')}else roomUse(p,w);return}
  // Riding along: the love key gets off; nothing else does anything (the driver steers).
  if(riding(p)&&!B){if(code==LOVE_KEY[k]){if(p.pose==14)busOff(p,w);else hopOff(p,w);return}if(code in ACT[k])return}
  // Driving: the love key gets out, hit sounds the horn or the bell, nothing gets built.
  if(p.pose>=6&&!B){if(code==LOVE_KEY[k]){getOut(p,w);return}if(code in ACT[k]){if(ACT[k][code]==useHit)honk(p);return}}
  // At the piano, the direction keys play notes.
  if(p.pose==5&&!B&&code in MOVE[k]){pianoKey(p,w,MOVE[k][code]);return}
  if(code==LOVE_KEY[k]){if(!B)useLove(p,w,k);return}
  if(code in MOVE[k]){const d=MOVE[k][code];if(!down[k].includes(d))down[k].unshift(d);
   if(B?.phase=='menu'){B.sel=(B.sel+(d==0||d==3?1:4))%5;beep(500,.02);mark()}return}
  if(B){if(ACT[k][code]==useHit){if(B.phase=='menu')choose();else if(B.phase!='dodge'&&B.t>.4)advance()}return}
  // Sitting, lying down or fishing: the hit key reels a fish in; otherwise an action gets you up first.
  const f=ACT[k][code];if(p.pose&&f!=useNext){p.pose==3&&f==useHit?reel(p,w):standUp(p);return}
  f==useNext?useNext(p):f(p,w,k);return}
}
const release=code=>{for(const k of[0,1])if(code in MOVE[k])down[k]=down[k].filter(d=>d!=MOVE[k][code])};
const isKey=c=>[0,1].some(k=>c in MOVE[k]||c in ACT[k]||c==LOVE_KEY[k]||c==EMO_KEY[k]);
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target.matches?.('input'))return;
 if(e.key=='Escape'&&pick){e.preventDefault();closePick();return}
 if((e.code in PIANO_KEYS||e.code in PIANO_OCT)&&!pick&&mine.some(w=>G.p[w]?.on&&G.p[w].pose==5)){e.preventDefault();if(!e.repeat)pianoDigit(e.code,e.shiftKey);return}
 {const pk=PHONE_KEY.indexOf(e.code);if(pk>=0&&!isKey(e.code)){e.preventDefault();const w=mine[pk];
  if(!e.repeat&&started&&!B&&$('end').hidden&&w!=null&&G.p[w]?.on){if(pick?.phone&&pick.w==w)closePick();else if(!pick)openPhone(pk,w)}return}}
 if(e.code=='KeyN'&&!isKey(e.code)){e.preventDefault();if(!e.repeat&&started&&!B&&!pick&&$('end').hidden)callPlane(planeWho());return}
 if(isKey(e.code)){e.preventDefault();if(!e.repeat)press(e.code)}});
$('phonebtn').onclick=e=>{e.currentTarget.blur();const w=planeWho();if(started&&!B&&!pick&&G.p[w]?.on)openPhone(0,w)};
$('planebtn').onclick=e=>{e.currentTarget.blur();if(started&&!B&&!pick)callPlane(planeWho())};
addEventListener('keyup',e=>release(e.code));
addEventListener('blur',()=>{down[0]=[];down[1]=[]});
// Mouse, for player 1: left click hits, right click places. The player first turns towards the click,
// so the tile next to them on that side is the one used. Touch taps on the picture do nothing here:
// phones and tablets have their own buttons, and a stray tap should not knock anything down.
// Right click is for placing, so the browser's own menu never opens over the game, menus included. Text boxes keep it, for pasting.
addEventListener('contextmenu',e=>{if(!e.target.closest?.('input,textarea'))e.preventDefault()});
$('view').addEventListener('pointerdown',e=>{
 if(e.pointerType!='mouse'||(e.button!=0&&e.button!=2))return;
 e.preventDefault();
 const p=G.p[mine[0]];
 if(started&&p.on&&!B&&!pick&&$('end').hidden){
  const r=view.getBoundingClientRect(),mx=(e.clientX-r.left)*VW/r.width+Math.round(camX),my=(e.clientY-r.top)*VH/r.height+Math.round(camY);
  const dx=mx-p.x,dy=my-(p.y-6);
  if(Math.abs(dx)>4||Math.abs(dy)>4)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1);
 }
 press(e.button==0?'KeyF':'KeyG');
});
document.querySelectorAll('#pad button').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();press(b.dataset.k)};
 b.onpointerup=b.onpointercancel=b.onpointerleave=()=>release(b.dataset.k)});

// ---------- update ----------
// The view follows the players here: one player, or the middle of two.
const camTarget=ps=>[Math.max(0,Math.min(W*T-VW,ps.reduce((a,p)=>a+p.x,0)/ps.length-VW/2)),Math.max(0,Math.min(H*T-VH,ps.reduce((a,p)=>a+p.y,0)/ps.length-8-VH/2))];
function camera(dt){
 const ps=mine.map(w=>G.p[w]).filter(p=>p?.on);if(!ps.length)return;
 const[tx,ty]=camTarget(ps);
 if(camSnap){camX=tx;camY=ty;camSnap=false;return}
 const k=Math.min(1,dt*6);camX+=(tx-camX)*k;camY+=(ty-camY)*k;if(Math.abs(tx-camX)<.3)camX=tx;if(Math.abs(ty-camY)<.3)camY=ty;
}
const camMoving=()=>{const ps=mine.map(w=>G.p[w]).filter(p=>p?.on);if(!ps.length)return false;const[tx,ty]=camTarget(ps);return Math.abs(tx-camX)>.3||Math.abs(ty-camY)>.3};
// Two players on one keyboard share one view, so neither can get further than a screen from the other, either way.
function leash(w,x,y=G.p[w].y){const o=mine.find(m=>m!=w&&G.p[m]?.on);if(o==null)return true;const ox=G.p[o].x,oy=G.p[o].y,p=G.p[w];
 return(Math.abs(x-ox)<VW-40||Math.abs(x-ox)<Math.abs(p.x-ox))&&(Math.abs(y-oy)<VH-48||Math.abs(y-oy)<Math.abs(p.y-oy))}
// Each level's twist, for the players on this device.
function hazards(dt){
 const tu=tideUp();if(tu!=tideWas){tideWas=tu;repaintAll();if(started)hint(tu?'The tide is in. You can wade through it, slowly.':'The tide has gone out.')}
 if(LV==1&&started&&G.t>=TIDE_IN-8&&G.t<TIDE_IN-8+dt*1.5)hint('The tide is coming in. Wading through it is slow going.');
 if(B)return;
 for(const w of mine){const p=G.p[w];if(!p?.on||p.inB||p.zz||p.bi>=0)continue;
  // Mountains: when it is windy, gusts push you sideways.
  if(LV==4&&G.wx.k=='wind'&&!calm){const gust=Math.sin(now*.4),v=gust*16*dt*(.6+.4*Math.sin(now*1.7));if(Math.abs(gust)>.3&&free(p.x+v,p.y)&&leash(w,p.x+v))p.x+=v}
  // Polar: the cold builds up outdoors, faster at night. A lamp close by, or a roof overhead, warms you up.
  if(LV==5){const i=at(Math.floor(p.x/T),Math.floor((p.y-3)/T)),sw=swimming(p),warm=!sw&&((i>=0&&G.rf[i]>0)||lampNear(p.x,p.y-6,44)>=0);
   const was=p.cold||0;p.cold=Math.max(0,Math.min(1,was+(warm?-dt/6:dt/(sw?8:isNight()?30:48))));
   if(was<.7&&p.cold>=.7)hint('Player '+(w+1)+' is getting cold. Find a lamp or go indoors.');
   if(p.cold>=1){p.cold=.35;home(p);beep(110,.3);hint('Player '+(w+1)+' got too cold and ran back to the middle. Stay near lamps.')}}
  else p.cold=0}
}
const glideTo=(f,dt)=>{if(f.tx==null)return;const k=Math.min(1,dt*12);f.x+=(f.tx-f.x)*k;f.y+=(f.ty-f.y)*k};
function update(dt){
 now+=dt;netTick(dt);
 G.p.forEach((p,w)=>{if(!p.on)return;p.swing=Math.max(0,(p.swing||0)-dt);p.no=Math.max(0,(p.no||0)-dt);
  if(p.walk)p.step=(p.step||0)+dt;
  if(!mine.includes(w)){glideTo(p,dt);if(p.rin)roomGlide(p,dt);return}
  if(p.rin&&!(p.bi>=0))p.rin=false; // a room whose building has gone
  const d=B||asleep(w)?[]:heldBy(w),moved=poseMove(p,w,d);
  // Sitting, lying or fishing: stay put. Moving gets you up; so does the seat or rug going away.
  if(p.bi>=0){roomMove(p,w,d,dt,moved);return}
  if(riding(p)){ride(p,w);return}
  if(p.pose>=6){drive(p,w,d,dt);return}
  if(p.pose){p.walk=false;const o=G.o[tileOf(p)];if(p.pose==3)fishTick(w,p,dt);if(p.pose==1&&o=='A')p.cold=0;if(p.pose==1&&!SEAT[o]||p.pose==2&&!LIE[o]||p.pose==5&&G.o[facing(p)]!='n'||moved)standUp(p);return}
  // In the boat: the one steering moves it over the water, a bit quicker than walking. The others just ride.
  if(inBoat(w)){p.walk=false;if(G.boat.by[0]!=w||!d.length)return;p.dir=d[0];let vx=0,vy=0;for(const k of d){vx+=DIR[k][0];vy+=DIR[k][1]}
   const s=84*dt/(vx&&vy?1.414:1)*(beamOn()?1.4:1);if(vx&&leash(w,p.x+vx*s)&&sails(p.x+vx*s,p.y))p.x+=vx*s;if(vy&&leash(w,p.x,p.y+vy*s)&&sails(p.x,p.y+vy*s))p.y+=vy*s;return}
  p.walk=d.length>0;if(!d.length)return;p.dir=d[0];
  if(!pfree(p.x,p.y)){home(p);if(tideUp())hint('The tide washed you back to the middle.');return} // someone built on this spot, or the sea came in
  let vx=0,vy=0;for(const k of d){vx+=DIR[k][0];vy+=DIR[k][1]}
  const s=72*dt/(vx&&vy?1.414:1)*(swimming(p)?.55:wading(p)?.5:onFootpath(p)?1.25:1)*(quick(p)?1.2:1);
  // Two players on one keyboard share one view, so neither can walk further than a screen from the other.
  if(vx&&!leash(w,p.x+vx*s))vx=0;
  if(vy&&!leash(w,p.x,p.y+vy*s))vy=0;
  if(vx){if(pfree(p.x+vx*s,p.y))p.x+=vx*s;else if(!vy)slide(p,'y',s,vx)}
  if(vy){if(pfree(p.x,p.y+vy*s))p.y+=vy*s;else if(!vx)slide(p,'x',s,vy)}
  if(swimming(p))moment('swim','Player '+(w+1)+' went for a swim.')});
 if(settling||foes.length||hadFoes){settling=false;hadFoes=foes.length>0;
  for(let i=0;i<N;i++){let g=goal[i];if(g)for(const f of foes)if(Math.hypot(cx8(i)-f.x,cy8(i)-f.y)<(f.kind=='boss'?70:30)){g=0;break}
   const d=g-tint[i];if(d){tint[i]=Math.abs(d)<.03?g:tint[i]+Math.sign(d)*dt*1.6;dirty[i]=1;settling=true}}}
 for(const k in hp)if(hp[k].shake>0)hp[k].shake-=dt;
 for(const b of bits){b.t-=dt;b.x+=(b.vx||0)*dt;b.vy+=(b.g||0)*dt;b.y+=b.vy*dt}
 if(bits.length)bits=bits.filter(b=>b.t>0);
 kidAI(dt);kidHunger();herdTick(dt);busTick();
 {const sl=clockRate()<1;if(sl!=slowWas){slowWas=sl;hud();if(sl&&mine.some(w=>inRoom(G.p[w])))hint('Time runs slower in here: an hour takes a minute instead of ten seconds.')}}
 if(guest())for(const f of[...folk,...foes,...G.pals,...town])glideTo(f,dt);
 else{
  for(const f of folk){const tx=cx8(f.home),ty=cy8(f.home),dx=tx-f.x,dy=ty-f.y,m=Math.hypot(dx,dy);
   if(m>1){f.x+=dx/m*14*dt;f.y+=dy/m*14*dt}else if((f.wait-=dt)<0){f.wait=1.5+Math.random()*3;
    const o=f.open.filter(i=>Math.abs(i%W-f.home%W)+Math.abs((i/W|0)-(f.home/W|0))==1);if(o.length)f.home=o[rnd(o.length)]}}
  foeAI(dt);palAI(dt);townTick(dt);cozyTick(dt);
  const was=G.t;G.t+=dt*clockRate();
  if(was<NIGHT&&G.t>=NIGHT)nightfall();
  if(G.t>=DAWN&&foes.some(f=>f.by<0)){if(foes.some(f=>f.kind=='boss'&&f.by<0))talk(FOES.boss.name,'It slips back into the water before sunrise. It will be back tomorrow night.');foes=foes.filter(f=>f.by>=0);hud()}
  if(G.t>=DAY){G.t=0;G.day++;net.clock=0;const newSeason=(G.day-1)%SEASON_DAYS==0;
   talk(newSeason&&!LV?SEASONS[season()]:'Day '+G.day,newSeason&&!LV?SEASONSAY[season()]:(G.won?'The sea is blue all the way out.':G.pct>=100?FOES.boss.name+' is out there somewhere. It will come again tonight.':'Morning. The colour is still here.')+(festDay()?' Tonight is the '+festName()+'. Lanterns go up at dusk, and the whole town stays out.':''));
   if(newSeason||(!LV&&G.wx.k=='snow'&&season()!=3))newWeather();save()}
  if((G.wx.t-=dt)<=0)newWeather();
  handsTick();asks=asks.filter(q=>now-q.t<ASK_T);
  if((tick+=dt)>1){tick=0;crops();workTick()}
  if((grow+=dt)>5){grow=0;regrow()}
 }
 boatTick(dt);sleepTick(dt);hazards(dt);camera(dt);roofLive();
 const ph=G.day+(isNight()?'n':G.t>=DUSK&&G.t<NIGHT?'d':'')+foes.length;if(ph!=phase){phase=ph;hud()}
 if(hintT>0&&(hintT-=dt)<=0)hud();
 if(isleStep()!=isleWas){isleWas=isleStep();setText('clock',clockText())}
 if(B)battle(dt);
 else if(lastSay){sayT+=dt;const n=Math.min(lastSay.text.length,Math.floor(sayT*38));
  if(n!=shown){shown=n;fillSay(lastSay.who,lastSay.text.slice(0,n));if(n%3==1)beep(lastSay.who=='Ghost'?330:lastSay.who=='Frog'?160:240,.03)}
  if(sayT>lastSay.text.length/38+3.5)closeSay()}
 // Weather, as everybody sees it. Each device says it, since the island's owner only sends the kind.
 if(G.wx.k!=wxWas){const bow=(wxWas=='rain'||wxWas=='storm')&&!wet()&&G.wx.k!='snow'&&G.wx.k!='fog'&&G.t<DUSK-20&&LV!=5;if(bow){rainbowAt=now;moment('rainbow','A rainbow came out after the rain.')}
  wxWas=G.wx.k;hint(WXSAY[G.wx.k]+(bow?' Look, a rainbow!':''));hud()}
 flash=Math.max(0,flash-dt*2.5);
 if(G.wx.k=='storm'&&!calm&&Math.random()<dt/9){flash=1;beep(48,.7,.25,.05)}
 for(const f of fx)f.t-=dt;if(fx.length)fx=fx.filter(f=>f.t>0);
 for(const w in askIn)if(now-askIn[w].t>ASK_T)delete askIn[w];
 if(pick?.at!=null&&(!G.p[pick.w]?.on||tileOf(G.p[pick.w])!=pick.at))closePick();
 if(pick&&(pick.palI!=null?B||!G.p[pick.w]?.on||!G.pals[pick.palI]||G.pals[pick.palI].own!=pick.w||Math.hypot(G.pals[pick.palI].x-G.p[pick.w].x,G.pals[pick.palI].y-G.p[pick.w].y)>60:pick.roof||pick.emo||pick.quiz||pick.phone?B||!G.p[pick.w]?.on:pick.plane?B||!G.p[pick.w].on||!atPlane(G.p[pick.w]):B||!G.p[pick.to].on||gap(pick.w,pick.to)>LOVE_NEAR+16))closePick();
 music(dt);ambience(dt);starTick(dt);localTick(dt);littleTick(dt);vehTick();bldNow();clubMusic(dt);if(!guest())roomTick(dt);funTick(dt);
}
// Nudge around corners, so one-tile doorways are easy to walk through.
function slide(p,ax,s,v){
 for(const n of[1,2,3,4,5,6])for(const g of[-1,1]){const x=ax=='x'?p.x+g*n:p.x+v*s,y=ax=='y'?p.y+g*n:p.y+v*s;
  const nx=ax=='x'?p.x+g*Math.min(s,n):p.x,ny=ax=='y'?p.y+g*Math.min(s,n):p.y;
  if(pfree(x,y)&&pfree(nx,ny)){p.x=nx;p.y=ny;return}}
}

// ---------- draw ----------
const ORDER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const blit=(c,s,x,y)=>c.drawImage(sheet,s.x,s.y,s.w,s.h,x,y,s.w,s.h);
// Colour arrives in small blocks, so a waking tile looks like it is being scribbled in.
// Marble floor: pale tiles with soft grey veins (m) and fine joints. Drawn as rectangles, not kept on the sprite sheet,
// and like a sprite it comes back to colour a few squares at a time.
function carpetTile(c,X,Y,t,n){const L=CARPET_LOOK[n]||CARPET_LOOK[0],pal=CARPET_PAL[n]||CARPET_PAL[0],draw=m=>{for(const[k,x,y,w,h]of L[2]){c.fillStyle=pal[k][m];c.fillRect(X+x,Y+y,w,h)}};
 if(t>=1){draw(0);return}draw(1);if(t<=0)return;c.save();c.beginPath();for(let k=0;k<16;k++)if(ORDER[k]<t*16)c.rect(X+k%4*4,Y+(k>>2)*4,4,4);c.clip();draw(0);c.restore()}
function marbleTile(c,X,Y,t){const draw=m=>{for(const[k,x,y,w,h]of MARBLE){c.fillStyle=P[k][m];c.fillRect(X+x,Y+y,w,h)}};
 if(t>=1){draw(0);return}draw(1);if(t<=0)return;c.save();c.beginPath();for(let k=0;k<16;k++)if(ORDER[k]<t*16)c.rect(X+k%4*4,Y+(k>>2)*4,4,4);c.clip();draw(0);c.restore()}
function put(c,s,x,y,t){
 if(t>=1){blit(c,s,x,y);return}
 c.drawImage(sheet,s.gx,s.gy,s.w,s.h,x,y,s.w,s.h);if(t<=0)return;
 const h=s.h/4;for(let k=0;k<16;k++)if(ORDER[k]<t*16){const a=k%4*4,b=(k>>2)*h;c.drawImage(sheet,s.x+a,s.y+b,4,h,x+a,y+b,4,h)}
}
// The ground is painted once and kept, but only the part around the view: a canvas one tile bigger than the screen
// each way, used as a ring. Tile (x,y) always goes in the same place in it, so when the view moves, only the tiles
// coming into sight are painted; the rest stay where they are. The map can be any size for the same memory.
const GW_=VW/T+2,GH_=VH/T+2,ground=document.createElement('canvas');ground.width=GW_*T;ground.height=GH_*T;const gx=ground.getContext('2d',{alpha:false});
const held=new Int32Array(GW_*GH_).fill(-1);let gwx=0,gwy=0,vis=[0,0,0,0];
function ring(cam,camy){const RW=GW_*T,RH=GH_*T,sx=cam%RW,sy=camy%RH,w1=Math.min(VW,RW-sx),h1=Math.min(VH,RH-sy);
 cx.drawImage(ground,sx,sy,w1,h1,0,0,w1,h1);
 if(w1<VW)cx.drawImage(ground,0,sy,VW-w1,h1,w1,0,VW-w1,h1);
 if(h1<VH){cx.drawImage(ground,sx,0,w1,VH-h1,0,h1,w1,VH-h1);if(w1<VW)cx.drawImage(ground,0,0,VW-w1,VH-h1,w1,h1,VW-w1,VH-h1)}}
// Paths (road, footpath, cycle track): drawn in code, in colour or grey, with a kerb on the sides that do not join the same kind.
// Half coloured, the colour comes in square by square, the same way as the sprites.
const pathAt=(x,y)=>inside(x,y)?G.fl[at(x,y)]:0,onFootpath=p=>pathAt(Math.floor(p.x/T),Math.floor((p.y-3)/T))==4;
function pathArt(c,X,Y,x,y,m,kind,join=(a,b)=>laneOf(pathAt(a,b))==laneOf(kind)){const[mo,st,hi,ed]=PATHC[kind>=7?7:laneOf(kind)][m];c.fillStyle=mo;c.fillRect(X,Y,16,16);if(kind>=8)lotPiece(c,X,Y,x,y,m);
 // Road: dark tarmac, with a thick white dashed line down the middle the way it runs. Along a straight it is one dash a
 // tile; round a corner it bends; where two roads cross (or inside a wide patch of road) the junction is left clear.
 if(kind==3){const L=join(x-1,y),R=join(x+1,y),U=join(x,y-1),D=join(x,y+1),hz=L&&R,vt=U&&D;c.fillStyle=hi;
  // A two-lane road: the dashed line runs along the edge the two lanes share. Where a road meets it, it is left clear.
  // (Only on the map: the bar's icons draw a road with a join of their own.)
  const map=arguments.length<8,ph=map?wideH(x,y):0,pv=map?wideV(x,y):0;
  if(ph&&!pv){if(ph>0)c.fillRect(X+4,Y+14,8,2);else c.fillRect(X+4,Y,8,2)}
  else if(pv&&!ph){if(pv>0)c.fillRect(X+14,Y+4,2,8);else c.fillRect(X,Y+4,2,8)}
  else if(ph||pv||map&&(L||R)&&(U||D)&&(wideH(x-1,y)||wideH(x+1,y)||wideV(x,y-1)||wideV(x,y+1))){}
  else if(hz&&!vt||!vt&&!U&&!D)c.fillRect(X+4,Y+6,8,4);else if(vt&&!hz||!L&&!R)c.fillRect(X+6,Y+4,4,8);
  else if(!hz&&!vt){if(L)c.fillRect(X+4,Y+6,6,4);if(R)c.fillRect(X+6,Y+6,6,4);if(U)c.fillRect(X+6,Y+4,4,6);if(D)c.fillRect(X+6,Y+6,4,6)}}
 // Footpath: four square slabs.
 if(kind==4)for(const[a,b]of[[1,1],[9,1],[1,9],[9,9]]){c.fillStyle=st;c.fillRect(X+a,Y+b,6,6);c.fillStyle=hi;c.fillRect(X+a,Y+b,6,1);c.fillRect(X+a,Y+b,1,6)}
 // Cycle track: red, with a dashed white line the way it runs.
 if(kind==5){c.fillStyle=st;c.fillRect(X+1,Y+1,14,14);const h=join(x-1,y)||join(x+1,y),v=join(x,y-1)||join(x,y+1);c.fillStyle=hi;
  if(h||!v){c.fillRect(X+1,Y+7,5,2);c.fillRect(X+10,Y+7,5,2)}if(v){c.fillRect(X+7,Y+1,2,5);c.fillRect(X+7,Y+10,2,5)}}
 // Zebra crossing: white bars along the way the cars go, so you step across them.
 // Parking road: lighter tarmac, with a black and yellow speed bump right across it every third tile.
 if(kind==7){const h=join(x-1,y)&&join(x+1,y),v=join(x,y-1)&&join(x,y+1);if(h!=v&&(h?x:y)%3==0)for(let k=0;k<7;k++){c.fillStyle=k&1?'#1a1628':hi;h?c.fillRect(X+6,Y+1+k*2,4,2):c.fillRect(X+1+k*2,Y+6,2,4)}}
 if(kind==6){c.fillStyle=PATHC[5][m][2];const h=join(x-1,y)||join(x+1,y)||!(join(x,y-1)||join(x,y+1));for(let k=0;k<5;k++)h?c.fillRect(X+2,Y+1+k*3,12,2):c.fillRect(X+1+k*3,Y+2,2,12)}
 c.fillStyle=ed;if(!join(x,y-1))c.fillRect(X,Y,16,1);if(!join(x,y+1))c.fillRect(X,Y+15,16,1);if(!join(x-1,y))c.fillRect(X,Y,1,16);if(!join(x+1,y))c.fillRect(X+15,Y,1,16)}
function pathTile(c,X,Y,x,y,t,kind){if(t>=1){pathArt(c,X,Y,x,y,0,kind);return}pathArt(c,X,Y,x,y,1,kind);if(t<=0)return;
 c.save();c.beginPath();for(let k=0;k<16;k++)if(ORDER[k]<t*16)c.rect(X+k%4*4,Y+(k>>2)*4,4,4);c.clip();pathArt(c,X,Y,x,y,0,kind);c.restore()}
const dirty=new Uint8Array(N).fill(1),was=new Uint16Array(N),ripple=new Uint8Array(N);let hadFoes=false,rippleT=0;
const repaintAll=()=>{dirty.fill(1);settling=true};
const GR=[S.grass,S.grass,S.grass2,S.grass,S.grass3,S.grass,S.grass4,S.grass2];
const mix=(x,y)=>(x*73^y*151^x*y*31)&7;
const gAt=(x,y)=>inside(x,y)?ground_(at(x,y)):0;
const tall=(x,y)=>{if(!inside(x,y))return false;const o=G.o[at(x,y)];return o=='w'||o=='s'||o=='d'};
function paint(i){
 const x=i%W,y=i/W|0;if(x<gwx||x>=gwx+GW_||y<gwy||y>=gwy+GH_)return;
 const X=x%GW_*T,Y=y%GH_*T,g=ground_(i),t=tint[i],o=G.o[i];held[x%GW_+y%GH_*GW_]=i;
 if(G.fl[i]==1)G.mb[i]>1?carpetTile(gx,X,Y,t,G.mb[i]-2):G.mb[i]?marbleTile(gx,X,Y,t):put(gx,S.floor,X,Y,t);
 else if(G.fl[i]>=3)pathTile(gx,X,Y,x,y,t,G.fl[i]);
 else{
  put(gx,g==0?(ripple[i]?S.water2:S.water):g==1?S.sand:GR[mix(x,y)],X,Y,t);
  if(g<2){const k=g?'g':'f',on=v=>g?v==2:v>0;
   if(on(gAt(x,y-1)))put(gx,S[k+0],X,Y,t);if(on(gAt(x,y+1)))put(gx,S[k+1],X,Y,t);
   if(on(gAt(x-1,y)))put(gx,S[k+2],X,Y,t);if(on(gAt(x+1,y)))put(gx,S[k+3],X,Y,t)}
  if(GROW[o])put(gx,S.soilwet,X,Y,t);else if(o>='0'&&o<='3')put(gx,S.soil,X,Y,t);
 }
 // Flat shadows: light comes from the top left.
 gx.fillStyle='rgba(26,22,40,.26)';
 if(!tall(x,y)){if(tall(x-1,y))gx.fillRect(X,Y+(tall(x-1,y-1)?0:4),4,tall(x-1,y-1)?16:12);if(tall(x,y-1)&&!tall(x-1,y))gx.fillRect(X,Y,16,3)}
 if(o=='T'||o=='R'||o=='B'||o=='l'){const w=o=='l'?6:12;gx.fillRect(X+(o=='l'?6:3),Y+13,w,3);gx.fillRect(X+(o=='l'?8:5),Y+12,w-2,1)}
}
// Each tile goes online as two bytes, (ground + floor*3) * CODES.length + thing.
const CODES='.TRBSwsdlf0123xyzectbkvipghomnjaqAHCNGXYKJ6459DEIU!@*';
const code=i=>(G.g[i]+(G.fl[i]==1&&G.mb[i]?9+G.mb[i]:G.fl[i])*3)*CODES.length+(G.o[i]?CODES.indexOf(G.o[i]):0);
function refresh(dtime){
 // Compare the world with what was painted, and mark a changed tile and its neighbours.
 for(let i=0;i<N;i++){const c=code(i);if(c!=was[i]){was[i]=c;const x=i%W,y=i/W|0;for(let b=-2;b<3;b++)for(let a=-2;a<3;a++)if(inside(x+a,y+b))dirty[at(x+a,y+b)]=1}}
 if(!calm&&now-rippleT>.25){rippleT=now;for(let k=0;k<4;k++){const x=gwx+rnd(GW_),y=gwy+rnd(GH_);if(!inside(x,y))continue;const i=at(x,y);if(!G.g[i]&&!G.fl[i]){ripple[i]^=1;dirty[i]=1}}}
 for(let i=0;i<N;i++)if(dirty[i]){dirty[i]=0;paint(i)}
 // Tiles just come into view.
 for(let y=gwy;y<gwy+GH_&&y<H;y++)for(let x=gwx;x<gwx+GW_&&x<W;x++){const i=at(x,y);if(held[x%GW_+y%GH_*GW_]!=i)paint(i)}
}
// Night is drawn at a quarter of the size and stretched, since it is made of 4-pixel blocks anyway.
const shade=document.createElement('canvas');shade.width=VW/4+2;shade.height=VH/4+2;const sx=shade.getContext('2d');let shadeKey='';
function disc(x,y,r){for(let d=-Math.ceil(r);d<r;d++){const w=Math.round(Math.sqrt(Math.max(0,r*r-(d+.5)**2)));if(w)sx.fillRect(Math.round(x)-w,Math.round(y)+d,w*2,1)}}
function darkness(){
 // In the jungle the trees keep it dim even by day.
 const t=G.t,a=Math.max(LV==2?.3:0,t<DUSK?0:t<NIGHT?(t-DUSK)/(NIGHT-DUSK):t<DAWN?1:1-(t-DAWN)/(DAY-DAWN));if(a<=0){shadeKey='';return 0}
 const SW=shade.width,SH=shade.height,ox=Math.floor(camX/4),oy=Math.floor(camY/4),seen=(x,y)=>x>-20&&y>-20&&x<SW+20&&y<SH+20;
 let key=(a*30|0)+'.'+worldNo+'.'+ox+','+oy;for(const p of G.p)if(p.on)key+='.'+(p.x>>2)+','+(p.y>>2);
 for(const g of glows)key+='/'+g[0]+','+g[1]+g[2];if(glows.length&&!calm)key+='~'+(now*6|0);if(!calm&&lamps.some(i=>G.o[i]=='9'))key+='^'+(now*10|0);
 if(key!=shadeKey){shadeKey=key;
  sx.globalCompositeOperation='source-over';sx.clearRect(0,0,SW,SH);sx.fillStyle='rgba(20,16,58,'+(.64*a).toFixed(2)+')';sx.fillRect(0,0,SW,SH);
  sx.globalCompositeOperation='destination-out';
  const glow=(x,y,r)=>{sx.fillStyle='rgba(0,0,0,.35)';disc(x,y,r);sx.fillStyle='rgba(0,0,0,.45)';disc(x,y,r*.75);sx.fillStyle='rgba(0,0,0,.7)';disc(x,y,r*.5)};
  for(const i of lamps)if(G.o[i]=='9'&&seen(cx8(i)/4-ox,cy8(i)/4-oy)){const[bx,by]=beam(i);glow(cx8(i)/4-ox,cy8(i)/4-7-oy,10);glow(bx/4-ox,by/4-oy,7)}
  for(const i of lamps)if(G.o[i]=='l'&&seen(cx8(i)/4-ox,cy8(i)/4-oy))glow(cx8(i)/4-ox,cy8(i)/4-2-oy,12);
  for(const p of G.p)if(p.on)glow(p.x/4-ox,p.y/4-2-oy,5.5);
  for(const i of signals)if(seen(cx8(i)/4-ox,cy8(i)/4-oy))glow(cx8(i)/4-ox,cy8(i)/4-4-oy,2.5);
  // Fires flicker; a TV that is on, and lit windows, give a little light.
  for(const g of glows){const x=g[0]/4-ox,y=g[1]/4-oy;if(!seen(x,y))continue;glow(x,y,g[2]=='f'?13+(calm?0:Math.sin(now*9+g[0])*.7):g[2]=='t'?5:4)}
  sx.globalCompositeOperation='source-over';sx.fillStyle='rgba(247,190,72,'+(.13*a).toFixed(3)+')';
  for(const i of lamps)if(G.o[i]=='l'&&seen(cx8(i)/4-ox,cy8(i)/4-oy)){disc(cx8(i)/4-ox,cy8(i)/4-2-oy,9);disc(cx8(i)/4-ox,cy8(i)/4-2-oy,5)}
  sx.fillStyle='rgba(247,140,60,'+(.16*a).toFixed(3)+')';for(const g of glows)if(g[2]!='t'&&seen(g[0]/4-ox,g[1]/4-oy))disc(g[0]/4-ox,g[1]/4-oy,g[2]=='f'?9:3);
 }
 // Only the part in view, stretched to the screen.
 cx.drawImage(shade,camX/4-ox,camY/4-oy,VW/4,VH/4,0,0,VW,VH);return a;
}
const TREES=[S.T,S.T2,S.T3,S.T];
const actors=[];for(let i=0;i<100;i++)actors.push({y:0,s:null,x:0,top:0,sh:false,fn:null});
const byY=(a,b)=>a.y-b.y;let cast=[];
function actor(n,s,x,top,y,sh,fn=null){const a=actors[n];a.s=s;a.x=x;a.top=top;a.y=y;a.sh=sh;a.fn=fn;cast.push(a)}
function object(i,x,y){
 if(houseSet.size&&darkRoom(i))return;
 let o=G.o[i],s;const h=hp[i],X=x*T+(h&&h.shake>0?(now*40&1?1:-1):0);
 // A taller wall is the same wall stacked, 8 pixels a level, so its top sits higher and its face grows.
 if(o=='w'||o=='s'){const same=j=>G.o[j]==o;s=WALL[o][(x&&same(i-1)?1:0)|(x<W-1&&same(i+1)?2:0)|(y&&same(i-W)?4:0)|(y<H-1&&same(i+W)?8:0)];
  // The walls of the house you are in drop to one level, so the room can be seen. Only for you: others still see the house.
  const n=revealed.has(i)||houseSet.has(i)?1:ht(i),t=tint[i];
  if(o=='s'&&G.paint[i]!=null){cx.drawImage(paintedWall(WALL.s.indexOf(s),n,G.paint[i],t>=.5?0:1),X,y*T-8-(n-1)*8);return}
  if(n>1&&(t>=1||t<=0)){const c=tallWall(s,n,t>=1);cx.drawImage(c,X,y*T-8-(n-1)*8);return}
  for(let L=0;L<n;L++)put(cx,s,X,y*T-8-L*8,t);return}
 else if(o=='T')s=TREES[mix(y,x)&3];
 else if(o=='d'){if(sideDoor(i)){sideDoorArt(i,X,y*T-8);return}lintel(i,x,y,X);doorOf(i,X,y*T-8);return}
 else if(o=='e'){bed(i,X,y*T-8);return}
 else if(o=='E'){fruitTree(i,X,y*T-8,tint[i]>=.5?0:1);return}
 else if(o=='9'){drawLighthouse(cx,X,y*T-8,tint[i]>=.5?0:1,isNight());return}
 else if(FURN_ART[o]||o=='g'){const m=tint[i]>=.5?0:1,Y=y*T-8;drawFurn(cx,o,X,Y,m,o=='g'?rugBits(i):0);
  if(SEAT[o])seated(i,o,X,Y,m);else if(o=='v')tvScreen(i,X,Y);else if(o=='m'||o=='K')flames(i,X,Y,m);else if(o=='a')clockFace(X,Y,m);else if(o=='q')mailFlag(X,Y,m);else if(o=='C')chimeTubes(i,X,Y,m);else if(o=='*')mirrorGlass(i,X,Y,m);else if(o=='D')tentSleepers(i,X,Y,m);else if(o=='I')hiveBees(i,X,Y,m);else if(o=='4'||o=='5')millStack(i,o,X,Y,m);
  else if(o=='t'&&G.notes[i]){cx.fillStyle=P.w[m];cx.fillRect(X+2,Y+13,5,3);cx.fillStyle=P.s[m];cx.fillRect(X+3,Y+14,3,1)}return}
 else if(o=='i'){drawInner(cx,X,y*T-8,innerBits(i),tint[i]>=.5?0:1);return}
 else if(o=='J'){drawLight(cx,X,y*T-8,tint[i]>=.5?0:1,sigOf(lightAxis(i)));return}
 else s=S[o=='x'?'0':o=='y'?'1':o=='z'?'2':o];
 put(cx,s,X,y*T-8,tint[i]);
}
// A bed, with whoever is asleep in it: two heads on the pillows, the blanket pulled up, and a few Zs.
function bed(i,X,Y){
 put(cx,S.e,X,Y,tint[i]);const z=G.sleep.find(z=>z[2]==i);if(!z)return;
 for(const[k,w]of[[0,z[0]],[1,z[1]]]){const h=HERO[w][0][0];cx.drawImage(sheet,h.x,h.y,16,12,X-4+k*8,Y+2,16,12)}
 const s=S.e,c=tint[i]>=.5;cx.drawImage(sheet,c?s.x:s.gx,(c?s.y:s.gy)+12,16,12,X,Y+12,16,12);
 if(!talked(z)){const hy=Math.round(Y-4+Math.sin(now*3)*1.5);cx.fillStyle='#ff6b9a';cx.fillRect(X+6,hy,2,2);cx.fillRect(X+9,hy,2,2);cx.fillRect(X+6,hy+1,5,2);cx.fillRect(X+7,hy+3,3,1);cx.fillRect(X+8,hy+4,1,1);return}
 if(!calm){cx.fillStyle='#fbf6ea';for(let k=0;k<2;k++){const t=(now*.7+k*.5)%1,zx=X+12+k*3+Math.round(Math.sin(t*6)*1.5),zy=Math.round(Y-2-t*12);cx.fillRect(zx,zy,3,1);cx.fillRect(zx+1,zy+1,1,1);cx.fillRect(zx,zy+2,3,1)}}
}
// A tall wall is drawn once into its own small canvas and kept, so it costs one draw a frame however tall.
// Walls that are part grey, part coloured, are drawn layer by layer while they change.
const tallWalls=new Map();
function tallWall(s,n,colour){
 const key=s.x+','+s.y+','+n+(colour?'c':'g');let c=tallWalls.get(key);
 if(!c){c=document.createElement('canvas');c.width=16;c.height=24+(n-1)*8;const x=c.getContext('2d');
  for(let L=0;L<n;L++)x.drawImage(sheet,colour?s.x:s.gx,colour?s.y:s.gy,16,24,0,(n-1-L)*8,16,24);tallWalls.set(key,c)}
 return c;
}
// The wall carries on above a door, as tall as the walls beside it, so a door in a tall wall has no gap over it.
function lintel(i,x,y,X){
 if(revealed.has(i)||houseSet.has(i))return;
 // The wall the door sits in runs left to right if there is wall beside it, or else up and down.
 const flat=x>0&&isWall(G.o[i-1])||x<W-1&&isWall(G.o[i+1]);
 const side=flat?[x>0?i-1:-1,x<W-1?i+1:-1]:[y>0?i-W:-1,y<H-1?i+W:-1];
 const walls=side.filter(j=>j>=0&&isWall(G.o[j]));if(!walls.length)return;
 const n=Math.min(...walls.map(ht));if(n<2)return;const o=G.o[walls[0]],same=j=>side.includes(j)&&G.o[j]==o;
 const s=WALL[o][(same(i-1)?1:0)|(same(i+1)?2:0)|(same(i-W)?4:0)|(same(i+W)?8:0)];
 // Over a painted stone wall it takes the paint of the wall beside it (the first one, if they differ).
 const pc=o=='s'?walls.map(j=>G.paint[j]).find(v=>v!=null):null;
 cx.save();cx.beginPath();cx.rect(X,0,16,y*T-4);cx.clip();
 if(pc!=null)cx.drawImage(paintedWall(WALL.s.indexOf(s),n,pc,tint[i]>=.5?0:1),X,y*T-8-(n-1)*8);
 else for(let L=1;L<n;L++)put(cx,s,X,y*T-8-L*8,tint[i]);
 cx.restore();
}
function heart(x,y,c){cx.fillStyle=c;cx.fillRect(x+1,y,2,1);cx.fillRect(x+4,y,2,1);cx.fillRect(x,y+1,7,2);cx.fillRect(x+1,y+3,5,1);cx.fillRect(x+2,y+4,3,1);cx.fillRect(x+3,y+5,1,1)}
// A roof over every roofed tile, at the height of its walls, except over the house someone here is in.
// Each roof that is not shingles is drawn as one shape over the whole house: the tiles roofed in the same style that
// touch make one roof. Worked out again only when something changes.
let roofVer=0,roofKey='',roofGroups=[];
function groupsOfRoofs(){
 const key=worldNo+':'+roofVer;if(key==roofKey)return roofGroups;roofKey=key;
 const seen=new Uint8Array(N),out=[];
 for(let s=0;s<N;s++){if(!G.rf[s]||!G.rs[s]||seen[s])continue;const st=G.rs[s],q=[s];seen[s]=1;let x0=W,x1=-1,y0=H,y1=-1,e=0;
  for(let h=0;h<q.length;h++){const c=q[h],X=c%W,Y=c/W|0;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);e=Math.max(e,G.rf[c]);
   for(const[dx,dy]of DIR){const x=X+dx,y=Y+dy;if(!inside(x,y))continue;const j=at(x,y);if(!seen[j]&&G.rf[j]&&G.rs[j]==st){seen[j]=1;q.push(j)}}}
  out.push({st,cells:q,set:new Set(q),x0,x1,y0,y1,e})}
 return roofGroups=out;
}
// Colours for the styles, with their grey copies for a house the colour has not reached yet.
const RC=Object.fromEntries(Object.entries({slab:'#b9b1a4',rim:'#ebe4d6',vent:'#6f6860',c1:'#e8735c',c2:'#c9553f',c3:'#a03f2f',c4:'#7c2f24',ridge:'#5a1f18',
 dome:'#4f9bd6',domeHi:'#a6d8f5',domeLo:'#326fae',gold:'#f7c948',ink:'#1a1628'}).map(([k,v])=>[k,[v,greyOf(v,false)]]));
function drawRoof(g){
 const lift=8*g.e-4,vx=Math.round(camX),vy=Math.round(camY);
 const shown=g.cells.filter(c=>{const x=c%W*T,y=(c/W|0)*T-lift;return x>vx-T&&x<vx+VW&&y>vy-T-2&&y<vy+VH&&!revealed.has(c)&&!houseSet.has(c)});if(!shown.length)return;
 const X0=g.x0*T,Y0=g.y0*T-lift,Wp=(g.x1-g.x0+1)*T,Hp=(g.y1-g.y0+1)*T,c=tint[g.cells[0]]>=.5?0:1,C=k=>RC[k][c];
 cx.fillStyle='rgba(26,22,40,.4)';for(const i of shown)if(!g.set.has(i+W)||revealed.has(i+W))cx.fillRect(i%W*T,(i/W|0)*T-lift+16,16,2);
 cx.save();cx.beginPath();for(const i of shown)cx.rect(i%W*T,(i/W|0)*T-lift,T,T);cx.clip();
 const ya=Math.max(0,vy-Y0-1),yb=Math.min(Hp,vy+VH-Y0+1),run=(y,a,b,col)=>{a=Math.max(0,Math.round(a));b=Math.min(Wp,Math.round(b));if(b>a){cx.fillStyle=col;cx.fillRect(X0+a,Y0+y,b-a,1)}};
 if(g.st==1||g.st==3){ // a flat slab with a light rim
  cx.fillStyle=C('ink');cx.fillRect(X0,Y0,Wp,Hp);cx.fillStyle=C('slab');cx.fillRect(X0+1,Y0+1,Wp-2,Hp-2);
  cx.fillStyle=C('rim');cx.fillRect(X0+1,Y0+1,Wp-2,2);cx.fillRect(X0+1,Y0+1,2,Hp-2);
  cx.fillStyle='rgba(26,22,40,.16)';cx.fillRect(X0+4,Y0+4,Wp-8,Hp-8);
  if(g.st==1){cx.fillStyle=C('vent');for(let y=12+Math.max(0,Math.floor((ya-12)/28))*28;y<Math.min(Hp-8,yb);y+=28)for(let x=12;x<Wp-8;x+=32){cx.fillRect(X0+x,Y0+y,4,3)}}}
 if(g.st==2){ // a cone: four sides sloping up to a point, lit from the top left
  for(let y=ya;y<yb;y++){const dv=Math.min(y,Hp-1-y),L=Math.min(dv,Wp/2);
   run(y,0,L,C('c2'));run(y,Wp-L,Wp,C('c3'));run(y,L,Wp-L,y<Hp/2?C('c1'):C('c4'));
   if(L<Wp/2){run(y,L-1,L,C('ridge'));run(y,Wp-L,Wp-L+1,C('ridge'))}}
  cx.fillStyle=C('ink');cx.fillRect(X0,Y0,Wp,1);cx.fillRect(X0,Y0,1,Hp);cx.fillRect(X0+Wp-1,Y0,1,Hp);cx.fillRect(X0,Y0+Hp-1,Wp,1);
  const px=X0+Math.round(Wp/2),py=Y0+Math.round(Hp/2);cx.fillStyle=C('ink');cx.fillRect(px-2,py-6,4,7);cx.fillStyle=C('gold');cx.fillRect(px-1,py-5,2,2)}
 if(g.st==3){ // a dome on the slab
  const a=Math.max(4,Wp/2-4),b=Math.max(4,Hp/2-4),mx=Wp/2,my=Hp/2;
  for(let y=ya;y<yb;y++){const dy=(y+.5-my)/b;if(Math.abs(dy)>=1)continue;const h=a*Math.sqrt(1-dy*dy);
   run(y,mx-h-1,mx+h+1,C('ink'));run(y,mx-h,mx+h,dy>.35?C('domeLo'):C('dome'));
   const ey=(y+.5-(my-b*.32))/(b*.45);if(Math.abs(ey)<1){const eh=a*.45*Math.sqrt(1-ey*ey),ex=mx-a*.28;run(y,ex-eh,ex+eh,C('domeHi'))}}
  cx.fillStyle=C('ink');cx.fillRect(X0+Math.round(mx)-1,Y0+Math.round(my-b)-4,3,5);cx.fillStyle=C('gold');cx.fillRect(X0+Math.round(mx),Y0+Math.round(my-b)-3,1,2)}
 cx.restore();
}
// Shingles, coloured and grey, as patterns: a run of roof tiles along a row is one fill, not one picture per tile.
// Two 16 x 16 tiles, made the first time a roof is drawn.
let roofPat=null;
const roofPattern=grey=>(roofPat??=[0,1].map(m=>{const c=document.createElement('canvas');c.width=c.height=16;
 c.getContext('2d').drawImage(sheet,m?S.r.gx:S.r.x,m?S.r.gy:S.r.y,16,16,0,0,16,16);return cx.createPattern(c,'repeat')}))[grey];
function roofs(){
 if(houseSet.size){cx.fillStyle='#1a1628';for(let y=vis[2];y<vis[3];y++)for(let x=vis[0];x<vis[1];x++)if(darkRoom(at(x,y)))cx.fillRect(x*T,y*T,T,T)}
 const no=j=>!G.rf[j]||revealed.has(j)||G.rs[j],bare=j=>{const e=G.rf[j];return e&&!revealed.has(j)&&!houseSet.has(j)&&!G.rs[j]};
 for(let y=vis[2];y<vis[3];y++){
  // the shingles: a fading tile on its own, the rest in runs of the same height and colour
  for(let x=vis[0];x<vis[1];){const i=at(x,y);if(!bare(i)){x++;continue}const e=roofH(i),t=tint[i],Y=y*T-8*e+4;
   if(t>0&&t<1){put(cx,S.r,x*T,Y,t);x++;continue}
   let x2=x+1;while(x2<vis[1]){const j=at(x2,y);if(!bare(j)||roofH(j)!=e||tint[j]!=t)break;x2++}
   const p=roofPattern(t<1?1:0);p.setTransform(new DOMMatrix([1,0,0,1,0,Y]));cx.fillStyle=p;cx.fillRect(x*T,Y,(x2-x)*T,16);x=x2}
  // their dark edges
  for(let x=vis[0];x<vis[1];x++){const i=at(x,y);if(!bare(i))continue;const X=x*T,Y=y*T-8*roofH(i)+4;cx.fillStyle='#1a1628';
  if(!y||no(i-W))cx.fillRect(X,Y,16,1);if(!x||no(i-1))cx.fillRect(X,Y,1,16);if(x==W-1||no(i+1))cx.fillRect(X+15,Y,1,16);
  if(y==H-1||no(i+W)){cx.fillRect(X,Y+15,16,1);cx.fillStyle='rgba(26,22,40,.4)';cx.fillRect(X,Y+16,16,2)}}}
 for(const g of groupsOfRoofs())if(g.x1>=vis[0]&&g.x0<vis[1]&&g.y1>=vis[2]&&g.y0<vis[3])drawRoof(g);
 // Winter: snow lies on every roof, thickest along the top edge.
 if(LV==0&&season()==3||LV==5)for(let y=vis[2];y<vis[3];y++)for(let x=vis[0];x<vis[1];x++){const i=at(x,y);if(!G.rf[i]||revealed.has(i)||houseSet.has(i))continue;
  const X=x*T,Y=y*T-8*G.rf[i]+4,m=mix(x,y);cx.fillStyle='rgba(251,246,234,.25)';cx.fillRect(X,Y,16,16);
  cx.fillStyle='#fbf6ea';cx.fillRect(X+m%4,Y+4,6+m%5,2);cx.fillRect(X+5+(m*3)%6,Y+10,5+(m&3),2);cx.fillStyle='#d4e4f2';cx.fillRect(X+m%4,Y+6,6+m%5,1);
  if(!y||!G.rf[i-W]||revealed.has(i-W)){cx.fillStyle='#fbf6ea';cx.fillRect(X,Y,16,3);cx.fillRect(X+(m*2)%13+1,Y+3,2,1+(m&1))}
  if(y==H-1||!G.rf[i+W]){cx.fillStyle='#fbf6ea';cx.fillRect(X,Y+13,16,2);cx.fillStyle='#d4e4f2';cx.fillRect(X+2+m%5,Y+15,1,2+(m&1));cx.fillRect(X+10+(m>>1)%4,Y+15,1,2)}}
 // A door in the front wall of a roofed house stays in sight on top of the roof edge. Doors in the back and side walls,
 // and inner doors, are under the roof and stay hidden, like the rest of the house.
 for(let y=vis[2];y<vis[3];y++)for(let x=vis[0];x<vis[1];x++){const i=at(x,y);if(G.rf[i]&&G.o[i]=='d'&&!revealed.has(i)&&!houseSet.has(i)&&(y==H-1||!G.rf[i+W])){doorOf(i,i%W*T,(i/W|0)*T-8);
  for(let w=0;w<4;w++){const p=G.p[w];if(p.on&&covers(p,i)&&at(Math.floor(p.x/T),Math.floor((p.y-3)/T))==i){const h=heroAt(w);blit(cx,h[0],h[1],h[2])}}}}
}
// Season colour over everything, then the weather. Inside a house there is no rain.
function weatherFx(){
 const s=season(),k=G.wx.k;
 // The first island tints with the seasons; the desert is warm and the polar island cold all year.
 const tone=LV==0?[null,'rgba(255,196,80,.05)','rgba(224,120,40,.09)','rgba(214,230,255,.16)'][s]:LV==3?'rgba(255,190,90,.07)':LV==5?'rgba(214,230,255,.1)':null;
 if(tone){cx.fillStyle=tone;cx.fillRect(0,0,384,240)}
 sunTone();
 if(k=='rain'||k=='storm'){cx.fillStyle=k=='storm'?'rgba(20,24,56,.24)':'rgba(30,40,80,.12)';cx.fillRect(0,0,384,240)}
 if(k=='fog'){cx.fillStyle='rgba(225,228,240,.12)';cx.fillRect(0,0,384,240);
  for(let j=0;j<5;j++){const y=j*52-10+(calm?0:Math.sin(now*.2+j)*6),x=(calm?j*70:(now*(6+j*2)+j*90)%560)-180;cx.fillStyle='rgba(225,228,240,.16)';cx.fillRect(x|0,y|0,300,34);cx.fillRect((x+40)|0,(y+8)|0,220,18)}}
 if(now-rainbowAt<70&&!indoors()&&G.t<DUSK)rainbow(now-rainbowAt);
 if(calm||indoors())return;
 if(holiday()?.snow&&k!='snow'&&k!='rain'&&k!='storm')holidaySnow();
 // Spring petals and autumn leaves drift down on the first island, whatever the weather.
 const fall=LV==0&&k!='wind'&&k!='snow'?[8,0,16,0][s]:0;
 for(let j=0;j<fall;j++){const y=((j*47+now*(9+j%3*3))%250)-5,x=(j*83+Math.sin(now*.8+j)*14+now*6)%390;cx.fillStyle=s==2?['#e07a30','#f2b84b','#c9562b'][j%3]:['#f6a5c0','#fbf6ea'][j%2];cx.fillRect(x|0,y|0,j%2?2:3,2)}
 if(k=='rain'||k=='storm'){const n=k=='storm'?120:70,v=k=='storm'?300:220;cx.fillStyle='rgba(196,214,255,.6)';
  for(let j=0;j<n;j++){const y=((j*97+now*v*(1+j%3*.15))%260)-10,x=((j*53.7+y*.35)%390)-3;cx.fillRect(x|0,y|0,1,4)}}
 if(k=='snow'){cx.fillStyle='#fbf6ea';for(let j=0;j<70;j++){const y=((j*61+now*(12+j%4*5))%250)-5,x=(j*89+Math.sin(now*1.2+j)*7+390)%390;cx.fillRect(x|0,y|0,j%3?1:2,j%3?1:2)}}
 if(k=='wind'){const c=[['#f6a5c0','#fbf6ea'],['#9be08a','#62c462'],['#e07a30','#f2b84b','#c9562b'],['#fbf6ea']][s];
  for(let j=0;j<24;j++){const x=((j*71+now*(80+j%4*25))%430)-20,y=(j*43+Math.sin(now*2.2+j)*10+240)%240;cx.fillStyle=c[j%c.length];cx.fillRect(x|0,y|0,2+(j%2),2)}}
}
// A player's sprite and where it goes: [sprite, x, y].
// Dancing: turning from side to side, stepping and bobbing to a beat.
function heroAt(w){const p=G.p[w],l=p.swing>0?3:0,lean=leanOf(w),dance=p.pose==4&&!calm,b=now*5|0,dir=lean?lean.dir:dance?[0,3,0,2][(now*2.5|0)%4]:p.dir;
 return[HERO[w][dir][p.walk?((p.step||0)*7&1):dance?b&1:0],Math.round(p.x-8)+DIR[dir][0]*l+(lean?lean.d*3:0),Math.round(p.y-19)+DIR[dir][1]*l-(dance?b&1:0)]}
// An open door into a roofed house seen from outside: dark inside, not the floor.
// A door in an inner wall that runs up and down is seen from the side: the wall stops above and below it, and the door
// stands in the gap along the line of the wall, swung back against the wall while someone is in the doorway.
const wallish=j=>j>=0&&j<N&&(isWall(G.o[j])||G.o[j]=='i'||G.o[j]=='d');
function sideDoor(i){const x=i%W,y=i/W|0;if(!y||y>=H-1||!wallish(i-W)||!wallish(i+W))return false;
 if(x&&wallish(i-1)||x<W-1&&wallish(i+1))return false;return G.o[i-W]=='i'||G.o[i+W]=='i'}
function sideDoorArt(i,X,Y){const m=tint[i]>=.5?0:1,r=(k,x,y,w,h)=>{cx.fillStyle=P[k][m];cx.fillRect(X+x,Y+y,w,h)};
 if(anyoneOn(i)){r('k',5,1,6,6);r('R',6,2,4,4);r('r',7,2,2,3);return}
 r('k',5,1,6,22);r('R',6,2,4,20);r('r',7,2,2,19);r('k',6,11,4,1);r('y',6,13,1,2);r('y',9,13,1,2);
 if(G.h[i]>0){r('k',4,10,8,7);r('y',5,11,6,5);r('k',7,12,2,2)}}
function doorOf(i,X,Y){const open=anyoneOn(i);if(open&&G.rf[i]&&!revealed.has(i)){cx.fillStyle='#0f0c1a';cx.fillRect(X+3,Y+9,10,15)}
 put(cx,open?S.D:S.d,X,Y,tint[i]);
 if(G.h[i]>0){const c=tint[i]>=.5?0:1;cx.fillStyle=P.k[c];cx.fillRect(X+5,Y+13,6,6);cx.fillRect(X+6,Y+10,4,1);cx.fillRect(X+6,Y+10,1,3);cx.fillRect(X+9,Y+10,1,3);
  cx.fillStyle=P.y[c];cx.fillRect(X+6,Y+14,4,4);cx.fillStyle=P.k[c];cx.fillRect(X+7,Y+15,2,2)}}
// The mirror: whoever stands just in front of it, facing it, shows in the glass. The love key gets a compliment,
// or a word for the two of you if someone is beside you in it. Nothing goes over the network: each device draws it.
const MIRROR_SAY=['Looking good!','Hair: perfect. Smile: perfect.','Who is that good-looking islander?','A little smudge on your nose. There. Gone.','That outfit really suits you.','You look like someone who builds things. Because you do.'],
 MIRROR_TWO=['You two look lovely together.','What a pair. Smile!','Matching smiles. Very cute.','Squeeze in, both of you. There.'];
const inMirror=i=>[0,1,2,3].filter(w=>{const p=G.p[w];return p.on&&!(p.bi>=0)&&!p.pose&&p.dir==1&&Math.abs(p.x-cx8(i))<=14&&Math.floor((p.y-3)/T)==(i/W|0)+1});
function mirrorGlass(i,X,Y,m){const ws=inMirror(i).slice(0,2).sort((a,b)=>G.p[a].x-G.p[b].x);if(ws.length){cx.save();cx.beginPath();cx.rect(X+4,Y+2,8,15);cx.clip();
  ws.forEach((w,k)=>{const h=HERO[w][0][0],off=ws.length>1?k*6-3:Math.max(-3,Math.min(3,Math.round((G.p[w].x-cx8(i))/4)));cx.drawImage(sheet,h.x,h.y,16,20,X+3+off,Y+5,10,13)});cx.restore()}
 cx.fillStyle=P.w[m];cx.fillRect(X+5,Y+3,1,5);cx.fillRect(X+6,Y+3,1,2);cx.fillRect(X+10,Y+13,1,3)}
function mirror(w,i){const two=inMirror(i).length>1;tune(two?[659,784,988]:[784,988]);const L=two?MIRROR_TWO:MIRROR_SAY;talk('The mirror',L[rnd(L.length)],w)}
// While two players hug or kiss, they lean in and face each other.
function leanOf(w){const f=fx.find(f=>f.a==w||f.b==w);if(!f)return null;const o=f.a==w?f.b:f.a,d=Math.sign(G.p[o].x-G.p[w].x)||1;return{d,dir:d>0?3:2,f}}
const flat=o=>o=='f'||o=='g'||o=='S'||(o>='0'&&o<='3')||o=='x'||o=='y'||o=='z';
// The boat, with whoever is in it: riders at the back, the one steering in front.
function drawBoat(){
 const b=G.boat,x=Math.round(b.dx),y=Math.round(b.dy),bob=calm?0:Math.round(Math.sin(now*2.5)),crew=b.by.filter(w=>G.p[w].on);
 for(let k=crew.length-1;k>=0;k--){const w=crew[k],h=HERO[w][k?0:G.p[w].dir][0],off=k==0?0:k%2?-5:5;cx.drawImage(sheet,h.x,h.y,16,12,x-8+off,y-16+bob-(k?1:0),16,12)}
 blit(cx,S.boat,x-8,y-10+bob);
}
function draw(){
 dressTick();
 if(B){drawBattle();return}
 {const k=roomHere();if(k>=0){drawRoom(k);return}}
 cx.imageSmoothingEnabled=false;
 // Only the columns in view are drawn.
 const cam=Math.round(camX),camy=Math.round(camY),x0=Math.max(0,(cam>>4)-1),x1=Math.min(W,(cam>>4)+VW/T+2),y0=Math.max(0,(camy>>4)-1),y1=Math.min(H,(camy>>4)+VH/T+2+MAXH);
 const seen=(x,y)=>x>cam-40&&x<cam+VW+40&&y>camy-30&&y<camy+VH+MAXH*8+40;
 gwx=cam>>4;gwy=camy>>4;vis=[x0,x1,y0,y1];
 refresh();ring(cam,camy);findRevealed();
 cx.save();cx.translate(-cam,-camy);
 // Piers, sticking out from the land into the water, where the boat waits.
 for(const d of docks)if(d>=0){const X=d%W*T,Y=(d/W|0)*T,west=G.g[d-1]>0,px=west?X-2:X+6;
  cx.fillStyle='#1a1628';cx.fillRect(px,Y+4,12,7);cx.fillStyle=P.n[0];cx.fillRect(px,Y+5,12,4);cx.fillStyle=P.N[0];cx.fillRect(px,Y+7,12,1);cx.fillRect(west?X+7:X+7,Y+9,2,5)}
 footprints();puddles(x0,x1,y0,y1);
 cast.length=0;glows.length=0;lateUmb.length=0;let n=0;
 for(const list of[folk,G.pals])for(const f of list)if(n<44&&seen(f.x,f.y)&&!underRoof(f))actor(n++,S[f.kind],Math.round(f.x-8),Math.round(f.y-15-(calm||f.nap?0:Math.abs(Math.sin(now*3+f.kind.length))*2)),f.y,true);
 for(let w=0;w<4;w++){const p=G.p[w];if(!p.on||p.inB||p.zz||underRoof(p)||inRoom(p))continue;
  if(p.pose==1&&SEAT[G.o[tileOf(p)]])continue; // drawn on the seat
  if(p.pose==2){actor(n++,null,0,0,p.y,false,()=>drawLying(w));continue}
  if(riding(p))continue; // drawn with the vehicle they ride in
  if(p.pose>=6){const vv=G.veh.find(v=>v.by==w),pw=G.p.findIndex(q=>q.on&&q.pose==10+w);actor(n++,null,0,0,p.y,false,()=>drawVeh(cx,{k:p.pose-6,x:p.x,y:p.y,d:p.dir,c:vv?vv.c:w},w,pw));continue}
  const h=heroAt(w);
  if(swimming(p)){actor(n++,null,0,0,p.y,false,()=>drawSwimmer(h));continue}
  // Out in the rain, a player opens an umbrella in their own colour.
  if(wet()&&!sheltered(p))actor(n++,null,0,0,p.y,false,()=>{cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(h[1]+3,Math.round(p.y)-1,h[0].w-6,2);blit(cx,h[0],h[1],h[2]);umbrellaOf(p,h[1]+8,h[2]+19,PC[w])});
  else actor(n++,h[0],h[1],h[2],p.y,true)}
 for(const f of town)if(n<56&&!(f.bi>=0)&&seen(f.x,f.y)&&!underRoof(f)&&!(f.sit>=0&&SEAT[G.o[f.sit]]))actor(n++,null,0,0,f.y,false,()=>drawNpc(f));
 for(const k of G.kids)if(n<62&&!k.hide&&seen(k.x,k.y)&&!underRoof(k))actor(n++,null,0,0,k.carried?k.y+.5:k.y,false,()=>drawKid(k));
 if(G.boat?.dx!=null)actor(n++,null,0,0,G.boat.dy,false,drawBoat);
 for(const v of G.veh)if(v.by<0&&n<62&&seen(v.x,v.y))actor(n++,null,0,0,v.y,false,()=>drawVeh(cx,v,null));
 for(const c of lotCars)if(n<62&&seen(c.x,c.y))actor(n++,null,0,0,c.y,false,()=>drawVeh(cx,{k:0,x:c.x,y:c.y,d:c.d,col:c.col},null));
 if(busNow&&n<92&&seen(busNow.x,busNow.y))actor(n++,null,0,0,busNow.y,false,drawBus);
 for(const h of herd)if(n<92&&seen(h.x,h.y))actor(n++,null,0,0,h.y,false,()=>drawAnimal(h));
 for(const b of G.bld)if(n<99&&bldSeen(b,cam,camy))actor(n++,null,0,0,(b.y+BLD[b.k].d)*T-1,false,()=>drawBld(cx,b));
 if(planeHere()){const[px,py]=planeXY();actor(n++,S.plane,px-16,py-14,py,true)}
 cast.sort(byY);
 // Walk down the rows, slotting people in between the things they stand behind and in front of.
 let c=0;const until=y=>{while(c<cast.length&&cast[c].y<y){const a=cast[c++];if(a.fn){a.fn();continue}cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(a.x+3,Math.round(a.y)-1,a.s.w-6,2);blit(cx,a.s,a.x,a.top)}};
 for(let y=y0,i=y0*W;y<y1;y++){
  until(y*T+4);for(let x=x0;x<x1;x++){const o=G.o[i+x];if(o&&flat(o))object(i+x,x,y)}
  until(y*T+12);for(let x=x0;x<x1;x++){const o=G.o[i+x];if(o&&!flat(o))object(i+x,x,y)}
  i+=W}
 until(1e9);
 // Pets wear a tag in their player's colour. Fishing lines.
 for(const f of G.pals)if(f.own>=0&&seen(f.x,f.y)&&!underRoof(f)){const x=Math.round(f.x),y=Math.round(f.y);cx.fillStyle='#1a1628';cx.fillRect(x-2,y-23,5,5);cx.fillStyle=PC[f.own];cx.fillRect(x-1,y-22,3,3);if(f.nap)hammockZs(x-6,y+2)}
 askMarks(seen);kites();kidTags(seen);
 for(let w=0;w<4;w++){const p=G.p[w];if(p.on&&p.pose==3&&!p.inB&&!underRoof(p))fishLine(w)}
 // Held hands: a short line between the two of them.
 for(const[a,b]of hands){const A=G.p[a],Bq=G.p[b];if(!A.on||!Bq.on||underRoof(A)||underRoof(Bq))continue;
  const L=A.x<Bq.x?A:Bq,R=A.x<Bq.x?Bq:A,x0=Math.round(L.x+5),y0=Math.round(L.y-7),x1=Math.round(R.x-5),y1=Math.round(R.y-7),m=Math.max(1,Math.abs(x1-x0),Math.abs(y1-y0));
  cx.fillStyle='#fbf6ea';for(let k=0;k<=m;k++)cx.fillRect(Math.round(x0+(x1-x0)*k/m),Math.round(y0+(y1-y0)*k/m),1,2)}
 for(const f of fx)if(f.kind==2&&!underRoof(G.p[f.a])){const A=G.p[f.a],Bq=G.p[f.b];heart(Math.round((A.x+Bq.x)/2)-3,Math.round(Math.min(A.y,Bq.y)-25-(1.6-f.t)*4),'#ef5d78')}
 roofs();
 for(const[c,y,col]of lateUmb)umbrella(c,y,col);
 // Inside a house, everything outside it goes dim.
 if(indoors()){cx.fillStyle='rgba(15,12,26,.5)';for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(!revealed.has(at(x,y)))cx.fillRect(x*T,y*T,T,T)}
 cx.restore();
 litWindows(cam,camy);const dark=darkness();bldLights(cam,camy,dark);
 weatherFx();
 dew(cam,camy);
 if(dark>.5&&!calm){ // fireflies (lots in summer, none in the cold), and stars on the water
  const flies=LV==2?20:LV==5?0:LV==0?[5,22,6,0][season()]:6;
  for(let k=0;k<flies;k++){const x=(k*67+Math.sin(now*.5+k)*18+VW)%VW|0,y=(k*41+Math.cos(now*.4+k*2)*14+VH)%VH|0,i=at((x+cam)>>4,(y+camy)>>4);
   if(tint[i]>.9&&G.g[i]==2&&Math.sin(now*2+k*1.7)>0){cx.fillStyle='#f7e08a';cx.fillRect(x,y,2,2)}}
  cx.fillStyle='#fbf6ea';for(let k=0;k<26;k++){const x=k*97%VW,y=k*53%VH,i=at((x+cam)>>4,(y+camy)>>4);if(!G.g[i]&&!G.fl[i]&&Math.sin(now+k*2)>-.4)cx.fillRect(x,y,1,1)}
 }
 nightLights(dark,cam,camy);
 cx.save();cx.translate(-cam,-camy);
 for(const f of foes){if(underRoof(f))continue;const s=S[f.kind],k=f.kind=='boss'?2:1;cx.drawImage(sheet,s.x,s.y,16,16,Math.round(f.x-8*k),Math.round(f.y-15*k-(calm?0:Math.abs(Math.sin(now*3+f.id))*2)),16*k,16*k);
  if(f.by>=0){cx.fillStyle=PC[f.by]||'#fff';cx.fillRect(Math.round(f.x-1),Math.round(f.y-15*k-10),3,5);cx.fillRect(Math.round(f.x-1),Math.round(f.y-15*k-4),3,2)}}
 // A see-through preview of the item each player here is about to place
 if(started)for(const w of mine){const p=G.p[w];if(!p.on||p.inB||p.zz||p.pose)continue;const i=facing(p);if(i<0)continue;const X=i%W*T,Y=(i/W|0)*T,id=ITEMS[p.it].id;if(id=='W'){bldGhost(p,w);continue}if(id=='#'){lotGhost(p,w);continue}
  if(canPlace(p,ITEMS[p.it])){cx.globalAlpha=.45;
   if(id=='r'){const r=roofSpot(i);for(const c of r.cells)blit(cx,S.r,c%W*T,(c/W|0)*T-8*r.h+4)}
   else if(isWall(id)&&G.o[i]==id)blit(cx,S[id],X,Y-8-8*ht(i));
   else if(id=='_')carpetTile(cx,X,Y,1,pieceOf(p,id).n);
   else if(GROUPS[id])drawPiece(cx,pieceOf(p,id).id,X,Y-8,0);
   else if(id=='i')drawInner(cx,X,Y-8,0,0);
   else if(PATHS[id])pathArt(cx,X,Y,i%W,i/W|0,0,PATHS[id]);
   else if(id=='Z')pathArt(cx,X,Y,i%W,i/W|0,0,6);
   else if(id=='J')drawLight(cx,X,Y-8,0,sigOf(lightAxisAt(i)));
   else if(VEH[id]!=null)drawVeh(cx,{k:VEH[id],x:X+8,y:Y+14,d:p.dir,c:VEH[id]},null);
   else id=='^'?marbleTile(cx,X,Y,1):id=='F'||id=='L'?blit(cx,id=='L'?S.grass2:S.floor,X,Y):blit(cx,S[id=='0'?'3':id],X,Y-8);cx.globalAlpha=1}
  // Holding a roof that will not fit: the walls that are too low get red corners at their tops.
  if(id=='r'){const r=roofWhy(i);if(!r.tall)for(const c of r.marks){const x=c%W*T,y=(c/W|0)*T,b=calm?1:.75+Math.sin(now*6)*.25;cx.fillStyle='rgba(239,93,120,'+(.55*b).toFixed(2)+')';cx.fillRect(x+1,y+1,14,14);
    cx.fillStyle='#ef5d78';cx.fillRect(x,y,5,2);cx.fillRect(x,y,2,5);cx.fillRect(x+11,y,5,2);cx.fillRect(x+14,y,2,5);cx.fillRect(x,y+14,5,2);cx.fillRect(x,y+11,2,5);cx.fillRect(x+11,y+14,5,2);cx.fillRect(x+14,y+11,2,5)}
   if(r.tall)for(const c of r.marks){const x=c%W*T,y=(c/W|0)*T-8*ht(c)+4;
   cx.fillStyle='#ef5d78';cx.fillRect(x,y,4,1);cx.fillRect(x,y,1,4);cx.fillRect(x+12,y,4,1);cx.fillRect(x+15,y,1,4);cx.fillRect(x,y+15,4,1);cx.fillRect(x,y+12,1,4);cx.fillRect(x+12,y+15,4,1);cx.fillRect(x+15,y+12,1,4)}}
  cx.fillStyle=p.no>0?'#1a1628':PC[w];
  cx.fillRect(X,Y,5,1);cx.fillRect(X,Y,1,5);cx.fillRect(X+11,Y,5,1);cx.fillRect(X+15,Y,1,5);cx.fillRect(X,Y+15,5,1);cx.fillRect(X,Y+11,1,5);cx.fillRect(X+11,Y+15,5,1);cx.fillRect(X+15,Y+11,1,5)}
 // Polar: how cold each player here is, as a small blue bar over their head.
 for(const w of mine){const p=G.p[w];if(!p?.on||!(p.cold>.04))continue;const x=Math.round(p.x-7),y=Math.round(p.y-26);
  cx.fillStyle='#1a1628';cx.fillRect(x,y,14,4);cx.fillStyle=p.cold>.7?'#ef5d78':'#6db1f5';cx.fillRect(x+1,y+1,Math.round(12*p.cold),2)}
 glints();
 for(const b of bits){const x=Math.round(b.x),y=Math.round(b.y);
  if(b.icon=='team'){cx.fillStyle='#ef5d78';cx.fillRect(x+2,y+2,5,8);cx.fillStyle='#f7c948';cx.fillRect(x+9,y+2,5,8)}
  else if(b.icon=='heart')heart(x,y,'#ef5d78');
  else if(b.icon=='note'){cx.fillStyle='#f7c948';cx.fillRect(x+3,y,1,5);cx.fillRect(x+4,y,2,1);cx.fillRect(x+1,y+4,3,2)}
  else if(GOODS_ART[b.icon])goodsArt(cx,b.icon,x,y);
  else if(b.icon)blit(cx,S[b.icon],x,y);else{cx.fillStyle=P[b.c][0];cx.fillRect(x,y,2,2)}}
 for(let w=0;w<4;w++){const p=G.p[w];if(p.on&&p.emoT>now&&!inRoom(p)&&!p.zz&&!p.inB&&!underRoof(p))drawEmote(p.x,p.y-(p.pose==2?12:p.pose>=6?24:28),p.emo)}
 if(typeof voiceDraw=='function')voiceDraw();
 cx.restore();
 if(flash>0&&!indoors()){cx.fillStyle='rgba(255,255,255,'+(flash*.45).toFixed(2)+')';cx.fillRect(0,0,VW,VH)}
}

// Fit the canvas, snapping to whole device pixels when that wastes little space.
const fit=new ResizeObserver(()=>{const r=$('stage').getBoundingClientRect(),k=Math.min((r.width-8)/384,(r.height-8)/240),d=devicePixelRatio||1,n=Math.floor(k*d)/d,s=n/k>.86?n:k;
 $('wrap').style.width=384*s+'px';$('wrap').style.height=240*s+'px'});
fit.observe($('stage'));

// 60 frames a second at most, and 12 when nothing on screen is moving.
let last=0,shownAt=0;
function idle(){
 if(B||settling||bits.length||foes.length||!started)return !started;
 if(star||G.sleep.length||camMoving()||town.some(f=>f.walk||Math.abs((f.tx??f.x)-f.x)+Math.abs((f.ty??f.y)-f.y)>.3)||(G.boat&&Math.hypot(G.boat.dx-boatAt()[0],G.boat.dy-boatAt()[1])>.5)||fx.length||hands.length||flash>0||(typeof voiceBusy=='function'&&voiceBusy()))return false;
 for(const p of G.p)if(p.on&&(p.walk||p.swing>0||p.no>0))return false;
 return true}
function frame(t){requestAnimationFrame(frame);
 if(t-last<15)return;const dt=Math.min(.05,(t-last)/1000);last=t;if(started)update(dt);
 // Falling weather needs only 30 frames a second when nothing else moves.
 if(idle()&&t-shownAt<(!calm&&G.wx.k!='clear'?30:80))return;shownAt=t;draw()}
function boot(d){let s=d?.G;if(!valid(s))try{s=JSON.parse(localStorage.getItem(KEY))}catch{}load(s);if(d?.started)start();if(typeof d?.typed=='string')$('code').value=d.typed;
 requestAnimationFrame(frame);if(d?.net?.role&&/^[A-Z]{4}$/.test(d.net.code))online(d.net.role,d.net.code);
 const m=/^#([a-z]{4})$/i.exec(location.hash);if(m&&!d?.net?.role){$('code').value=m[1].toUpperCase();$('online').click()}}
addEventListener('visibilitychange',()=>{if(document.hidden&&G){save();hush()}else if(!document.hidden&&document.hasFocus())claimSound()});
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({G:net.home?JSON.parse(net.home):G,started,typed:$('code').value,net:{role:net.role,code:net.code}}));
// The network script loads after this one.
addEventListener('DOMContentLoaded',()=>hot?.ready?hot.ready(boot):boot(hot?.data));
