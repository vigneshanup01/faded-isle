// ---------- setup ----------
const $=id=>document.getElementById(id);
const W=24,H=15,T=16,N=W*H,KEY='faded-isle-1';
const view=$('view'),cx=view.getContext('2d',{alpha:false});
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd=n=>Math.floor(Math.random()*n);

// Palette: letter -> [colour, faded grey]
const P={k:['#1a1628','#1a1628'],w:['#fbf6ea','#d9d6de'],s:['#8f97b8','#8d8a96'],b:['#3f8fe0','#5c5966'],
 B:['#2f6fc4','#524f5c'],g:['#62c462','#a3a0ab'],G:['#2c8a56','#6d6a77'],n:['#a5633f','#7d7a87'],
 N:['#74402f','#5a5764'],y:['#f7c948','#c9c6cf'],p:['#ef5d78','#8d8a96'],a:['#f3dc9c','#c4c1ca']};

// Every sprite lives in one sheet: a colour copy and a grey copy, drawn once at load.
const sheet=document.createElement('canvas');sheet.width=512;sheet.height=240;
const shc=sheet.getContext('2d'),rows={};let rowsEnd=0;
function slot(w,h){let r=rows[h];if(!r||r.x+w>512){r=rows[h]={x:0,y:rowsEnd};rowsEnd+=h;if(rowsEnd>240)throw Error('sprite sheet is full')}const x=r.x;r.x+=w;return[x,r.y]}
function sprite(w,h,draw,colourOnly){
 const s={w,h,x:0,y:0,gx:0,gy:0};
 for(const m of colourOnly?[0]:[0,1]){const[X0,Y0]=slot(w,h);if(m){s.gx=X0;s.gy=Y0}else{s.x=X0;s.y=Y0}
  draw((col,X,Y,W1=1,H1=1)=>{const a=Math.max(0,X),b=Math.max(0,Y),c=Math.min(w,X+W1),d=Math.min(h,Y+H1);if(c>a&&d>b){shc.fillStyle=P[col][m];shc.fillRect(X0+a,Y0+b,c-a,d-b)}})}
 return s;
}
const tree=(r,big)=>{ // 16x24
 r('k',5,17,6,7);r('n',6,16,4,7);r('N',9,16,1,7);
 r('k',3,1,10,17);r('k',1,4,14,11);r('k',2,2,12,15);
 r('G',3,3,10,13);r('G',2,5,12,9);r('g',4,3,6,5);r('g',3,5,5,5);r('w',5,5,2,1);r('g',10,10,2,1);r('g',6,12,2,1)};
const S={
 grass:sprite(16,16,r=>r('g',0,0,16,16)),
 grass3:sprite(16,16,r=>{r('g',0,0,16,16);r('G',3,3,2,1);r('G',12,6,1,2);r('G',7,12,2,1);r('w',9,4);r('y',9,5);r('w',4,10)}),
 grass4:sprite(16,16,r=>{r('g',0,0,16,16);r('G',2,8,1,2);r('G',4,7,1,3);r('G',10,2,1,2);r('s',12,12,2,1);r('G',12,13,2,1)}),
 grass2:sprite(16,16,r=>{r('g',0,0,16,16);r('G',4,5,1,2);r('G',6,4,1,3);r('G',11,11,1,2);r('G',13,10,1,3)}),
 sand:sprite(16,16,r=>{r('a',0,0,16,16);r('y',3,4);r('y',10,9);r('y',6,13)}),
 water:sprite(16,16,r=>{r('b',0,0,16,16);r('B',2,4,5,1);r('B',10,11,4,1)}),
 water2:sprite(16,16,r=>{r('b',0,0,16,16);r('B',4,4,5,1);r('B',8,11,4,1)}),

 // Edges: grass hanging over sand (g), foam around the shore (f). Suffix: 0 top, 1 bottom, 2 left, 3 right.
 g0:sprite(16,16,r=>{for(let x=0;x<16;x++){const d=2+(x*7%5>2)+(x%6==1);r('G',x,d);r('g',x,0,1,d)}}),
 g1:sprite(16,16,r=>{for(let x=0;x<16;x++){const d=1+(x*5%7>3);r('g',x,16-d,1,d)}}),
 g2:sprite(16,16,r=>{for(let y=0;y<16;y++){const d=1+(y*7%5>2);r('G',d,y);r('g',0,y,d,1)}}),
 g3:sprite(16,16,r=>{for(let y=0;y<16;y++){const d=1+(y*5%7>3);r('g',16-d,y,d,1)}}),
 f0:sprite(16,16,r=>{r('y',0,0,16,3);r('B',0,3,16,2);for(let x=0;x<16;x++)r('w',x,2+(x*7%5>2))}),
 f1:sprite(16,16,r=>{for(let x=0;x<16;x++)r('w',x,14-(x*5%7>3),1,2)}),
 f2:sprite(16,16,r=>{for(let y=0;y<16;y++)r('w',0,y,1+(y*7%5>2),1)}),
 f3:sprite(16,16,r=>{for(let y=0;y<16;y++){const d=1+(y*5%7>3);r('w',16-d,y,d,1)}}),
 floor:sprite(16,16,r=>{r('n',0,0,16,16);for(const y of[3,7,11,15])r('N',0,y,16,1);r('N',5,0,1,3);r('N',11,4,1,3);r('N',4,8,1,3);r('N',12,12,1,3)}),
 T:sprite(16,24,tree),

 T2:sprite(16,24,r=>{r('k',6,17,5,7);r('n',7,16,3,7);r('N',9,16,1,7);r('k',2,4,12,13);r('k',4,2,8,16);r('G',3,5,10,11);r('G',5,3,6,14);r('g',4,5,4,4);r('g',6,3,4,3);r('g',9,8,3,2);r('g',5,12,3,1);r('w',6,5);r('p',4,9);r('p',10,6);r('p',9,13)}),
 T3:sprite(16,24,r=>{r('k',6,19,4,5);r('n',7,19,2,4);for(const[y,w]of[[0,2],[3,5],[8,6],[13,7]]){r('k',8-w,y,w*2,6)}r('G',7,1,2,3);r('G',4,4,8,4);r('G',3,9,10,4);r('G',2,14,12,4);r('g',7,1,1,2);r('g',5,4,4,2);r('g',4,9,5,2);r('g',3,14,6,2);r('w',6,4);r('w',5,9)}),
 S:sprite(16,24,r=>{r('G',7,17,2,6);r('g',4,16,3,2);r('g',9,14,3,3)}),
 R:sprite(16,24,r=>{r('k',2,13,12,10);r('k',4,11,8,12);r('s',3,14,10,8);r('s',5,12,6,2);r('w',5,13,4,2);r('w',4,15,2,2);r('k',9,17,1,3);r('k',8,19)}),
 B:sprite(16,24,r=>{r('k',0,9,16,15);r('k',2,6,12,18);r('s',1,10,14,13);r('s',3,7,10,3);r('w',4,8,6,2);r('w',2,10,3,4);r('y',10,12,2,2);r('y',5,17,2,2);r('y',11,18,2,1);r('k',8,13,1,4);r('k',7,16)}),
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
 eraser:sprite(16,16,r=>{r('k',1,1,14,14);r('p',2,2,12,6);r('w',2,2,12,1);r('b',2,8,12,6);r('w',2,8,12,1);r('k',4,4,2,3);r('k',10,4,2,3);r('w',4,4);r('w',10,4);r('k',6,10,4,1);r('k',5,11);r('k',10,11);r('w',0,14,3,2);r('w',12,14,4,2)}),
 wood:sprite(16,16,r=>{r('k',1,5,14,7);r('n',2,6,9,5);r('a',11,6,3,5);r('N',12,7,1,3);r('N',4,8,4,1)}),
 stone:sprite(16,16,r=>{r('k',2,5,12,9);r('s',3,6,10,7);r('w',4,7,4,2)}),
 seed:sprite(16,16,r=>{r('k',5,3,6,11);r('k',4,6,8,6);r('y',5,6,6,6);r('y',6,4,4,9);r('w',6,6,1,3)}),
 frog:sprite(16,16,r=>{r('k',2,2,5,4);r('k',9,2,5,4);r('k',1,5,14,9);r('g',2,6,12,7);r('g',3,3,3,3);r('g',10,3,3,3);r('w',3,3,2,2);r('w',11,3,2,2);r('k',4,4);r('k',11,4);r('k',4,9,8,1);r('p',3,8);r('p',12,8);r('G',3,12,3,1);r('G',10,12,3,1)}),
 ghost:sprite(16,16,r=>{r('k',3,1,10,14);r('k',2,3,12,11);r('w',4,2,8,11);r('w',3,4,10,9);r('k',5,5,2,3);r('k',9,5,2,3);r('k',7,9,2,2);r('k',5,13,1,2);r('k',10,13,1,2);r('p',4,8);r('p',11,8)}),
 snail:sprite(16,16,r=>{r('k',4,2,10,11);r('k',0,10,16,5);r('p',5,3,8,9);r('y',7,5,4,5);r('p',8,6,2,2);r('a',1,11,14,3);r('k',1,6,1,5);r('k',3,6,1,5);r('w',1,5);r('w',3,5);r('k',2,12)}),
 // Roof shingles, tiled over a whole room.
 r:sprite(16,16,r=>{r('N',0,0,16,16);for(const y of[0,4,8,12]){r('n',0,y+1,16,2);for(let x=y%8?0:4;x<16;x+=8)r('N',x,y+1,1,2)}})
};
// Walls join up with their neighbours. Bits: 1 left, 2 right, 4 above, 8 below.
const WALL={w:[],s:[]};
for(let b=0;b<16;b++){const L=b&1?0:1,R=b&2?16:15,D=b&8,U=b&4;
 WALL.w.push(sprite(16,24,r=>{r('k',0,U?5:4,16,20);r('n',L,5,R-L,D?19:6);if(!U)r('a',L,5,R-L,1);if(L)r('a',L,5,1,D?19:6);r('N',4,8,3,1);r('N',10,9,2,1);
  if(!D){r('N',L,11,R-L,12);for(const x of[1,5,9,13])r('n',x,13,2,10);r('k',L,11,R-L,1)}else{r('N',6,15,3,1);r('N',11,19,2,1)}}));
 WALL.s.push(sprite(16,24,r=>{r('k',0,U?5:4,16,20);r('w',L,5,R-L,D?19:6);r('s',4,7,3,1);r('s',10,9,3,1);
  if(!D){r('s',L,12,R-L,11);r('k',L,17,R-L,1);r('k',8,12,1,5);r('k',4,18,1,5);r('k',12,18,1,5);r('w',L,12,7,1);r('w',9,12,R-9,1)}else{r('s',5,15,3,1);r('s',10,19,3,1)}}));
}
S.w=WALL.w[0];S.s=WALL.s[0];
// Heroes: [player][direction 0 down,1 up,2 left,3 right][frame]
const HERO=['p','y','b','G'].map((c,who)=>[0,1,2,3].map(dir=>[0,1].map(fr=>sprite(16,20,r=>{
 r('k',3,3,10,14);r('w',4,5,8,6);r(c,4,11,8,4);
 r(who%2?'N':'n',4,4,8,dir==1?6:2);
 if(who%2){r('k',2,2,12,2);r(who>1?'p':'b',4,0,8,3);r('k',4,2,8,1)}else{r('G',7,0,2,3);r('g',9,0,3,2);r('g',4,1,3,1)}
 if(dir==0){r('k',5,7,1,2);r('k',10,7,1,2);r('p',4,9);r('p',11,9)}
 if(dir==2)r('k',5,7,1,2);if(dir==3)r('k',10,7,1,2);
 r('k',4,16+(fr?0:1),3,fr?2:3);r('k',9,16+(fr?1:0),3,fr?3:2);
},1))));

// ---------- items ----------
const ITEMS=[{id:'w',name:'Wood wall',cost:{wood:1},tip:'Place on a wood wall to make it taller'},{id:'d',name:'Door',cost:{wood:2}},{id:'F',name:'Floor or bridge',cost:{wood:1}},
 {id:'s',name:'Stone wall',cost:{stone:1},tip:'Place on a stone wall to make it taller'},{id:'l',name:'Lamp',cost:{wood:1,stone:1}},{id:'f',name:'Flowers',cost:{seed:1}},{id:'0',name:'Crop',cost:{seed:1}},
 {id:'r',name:'Roof',cost:{wood:4},tip:'Covers a closed room whose walls are at least 4 high'}];
const COST=Object.fromEntries(ITEMS.map(i=>[i.id,i.cost]));
// How far each built thing spreads colour. Crops: 0 1 2 dry, x y z the same stages watered, 3 ripe.
const REACH={w:1.5,s:1.5,F:1.1,d:2.3,l:3.3,f:2.3,0:1.5,1:1.5,2:1.5,3:1.5,x:1.5,y:1.5,z:1.5};
const WET={0:'x',1:'y',2:'z'},GROW={x:'1',y:'2',z:'3'};
const RES=['wood','stone','seed','food'];
const costText=i=>Object.entries(i.cost).map(([k,v])=>v+' '+k).join(', ');
const PC=['#ef5d78','#f7c948','#6db1f5','#62c462'];
const MAXH=5,ROOF_AT=4;          // walls stack up to 5 high; a roof needs walls at least 4 high
const isWall=o=>o=='w'||o=='s',edgeOf=o=>o=='w'||o=='s'||o=='d';
const ht=i=>isWall(G.o[i])?Math.max(1,G.h[i]|0):0;
const LOVE_KEY=['KeyE','KeyL'],KISS_AT=10,ASK_T=10,LOVE_NEAR=30;
const LOVE_ACTS=['Hold hands','Hug','Kiss'],LOVE_PTS=[1,3,5];

// ---------- world ----------
const DAY=240,DUSK=150,NIGHT=165,DAWN=230; // seconds
let G,tint=new Float32Array(N),goal=new Uint8Array(N),hp={},bits=[],folk=[],foes=[],mine=[0,1],B=null,
 started=false,now=0,sayT=0,lastSay=null,shown=-1,foeId=1,
 hands=[],asks=[],askIn={},fx=[],pick=null,cool={},flash=0,wxWas='',revealed=new Set();
const at=(x,y)=>y*W+x,inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const isNight=()=>G.t>=NIGHT&&G.t<DAWN;
const guest=()=>net.role=='guest';
function fresh(){
 const g=[],o=[],a=Math.random()*6,b=Math.random()*6;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const dx=(x-11.5)/10.6,dy=(y-7)/6.6,t=Math.atan2(dy,dx);
  const e=Math.hypot(dx,dy)+.07*Math.sin(3*t+a)+.05*Math.sin(5*t+b);
  const k=e>.98?0:e>.83?1:2;g.push(k);
  const mid=Math.abs(x-11.5)<3.5&&Math.abs(y-7)<2;
  let q='';if(k==2&&!mid){const r=Math.random();q=r<.2?'T':r<.29?'R':''}
  o.push(q);
 }
 for(let n=0;n<3;){const i=rnd(N);if(g[i]==2&&!(Math.abs(i%W-11.5)<3.5&&Math.abs((i/W|0)-7)<2)&&o[i]!='B'){o[i]='B';n++}}
 return{g,o,fl:Array(N).fill(0),h:Array(N).fill(0),rf:Array(N).fill(0),inv:{wood:0,stone:0,seed:0,food:0},won:false,step:0,p:[{on:true},{}]};
}
const list=(v,ok)=>Array.isArray(v)&&v.length==N&&v.every(ok)?v:Array(N).fill(0);
const valid=s=>s&&Array.isArray(s.g)&&s.g.length==N&&s.o?.length==N&&s.fl?.length==N&&s.inv&&s.p?.length>=2;
// Fill in whatever an older save did not have yet.
function upgrade(s){
 if(!s.day)s.won=false;
 s.day??=1;s.t??=0;s.pals??=[];s.fed??={};s.harvest??=0;s.inv.food??=0;
 s.h=list(s.h,v=>v>=0&&v<=MAXH);s.rf=list(s.rf,v=>v>=0&&v<=MAXH);
 if(!WXK.includes(s.wx?.k))s.wx={k:'clear',t:60};s.wx.t=+s.wx.t||60;
 if(!s.love||typeof s.love!='object')s.love={};
 for(let i=0;i<4;i++){const p=s.p[i]??={};p.x??=168+i*16;p.y??=120;p.dir??=0;p.it=(p.it|0)%ITEMS.length;p.on=i<2&&!!p.on;p.walk=false;p.swing=0;p.no=0}
 return s;
}
function load(s){
 G=upgrade(valid(s)?s:fresh());hp={};bits=[];folk=[];foes=[];B=null;closeSay();
 hands=[];asks=[];askIn={};fx=[];cool={};closePick();wxWas=G.wx.k;
 rooms(true);recolour();for(let i=0;i<N;i++)tint[i]=goal[i];repaintAll();hud();
}
const save=()=>{if(net.home)return;try{localStorage.setItem(KEY,JSON.stringify({...G,p:G.p.map((p,i)=>({...p,on:!i||(!net.role&&i<2&&p.on)}))}))}catch{}};

// ---------- seasons and weather ----------
// A season lasts three days. The weather changes by itself every minute or two, picked by the season.
const SEASONS=['Spring','Summer','Autumn','Winter'],SEASON_DAYS=3;
const season=()=>Math.floor((G.day-1)/SEASON_DAYS)%4;
const WX={clear:'Clear',rain:'Rain',storm:'Storm',snow:'Snow',fog:'Fog',wind:'Windy'},WXK=Object.keys(WX);
const WXODDS=[{clear:4,rain:3,wind:2,fog:1},{clear:6,rain:1,storm:2,wind:1},{clear:3,rain:2,wind:3,fog:2},{clear:2,snow:5,fog:2,wind:1}];
const WXSAY={clear:'The sky clears.',rain:'It starts to rain. Rain waters the crops for you.',storm:'A storm rolls in off the sea.',snow:'Snow starts to fall.',fog:'Fog drifts in from the water.',wind:'The wind picks up.'};
const SEASONSAY=['Spring is here. Everything wants to grow.','Summer. Long warm days, and the odd storm.','Autumn. The wind is full of leaves.','Winter. Crops grow slowly in the cold.'];
function newWeather(){
 const odds=WXODDS[season()];let r=Math.random()*Object.values(odds).reduce((a,b)=>a+b,0),k='clear';
 for(const[n,v]of Object.entries(odds))if((r-=v)<0){k=n;break}
 G.wx={k,t:60+Math.random()*90};
}
const wet=()=>G.wx.k=='rain'||G.wx.k=='storm';
const solidObj=q=>q&&!'fdS0123xyz'.includes(q);
const blocked=(x,y)=>!inside(x,y)||(!G.g[at(x,y)]&&!G.fl[at(x,y)])||solidObj(G.o[at(x,y)]);
// A player's feet are a 10x6 box centred on x, ending at y.
const free=(x,y)=>{for(const X of[x-5,x+4.9])for(const Y of[y-6,y-.1])if(blocked(Math.floor(X/T),Math.floor(Y/T)))return false;return true};
const covers=(p,i)=>{const X=i%W*T,Y=(i/W|0)*T;return p.x+5>X&&p.x-5<X+T&&p.y>Y&&p.y-6<Y+T};
const DIR=[[0,1],[0,-1],[-1,0],[1,0]];
const facing=p=>{const[dx,dy]=DIR[p.dir],x=Math.floor((p.x+dx*13)/T),y=Math.floor((p.y-3+dy*12)/T);return inside(x,y)?at(x,y):-1};
const anyoneOn=i=>{for(const p of G.p)if(p.on&&covers(p,i))return true;for(const f of folk)if(covers(f,i))return true;return false};
const people=()=>[...G.p.filter(p=>p.on),...folk];
const cx8=i=>i%W*T+8,cy8=i=>(i/W|0)*T+14;
function spawnAt(){let best=at(12,7),d=1e9;for(let i=0;i<N;i++){const X=i%W,Y=i/W|0,k=Math.hypot(X-11.5,Y-7)+Math.random()*.5;if(!blocked(X,Y)&&!G.o[i]&&k<d){d=k;best=i}}return best}
const home=p=>{const i=spawnAt();p.x=cx8(i);p.y=cy8(i)};

function recolour(){
 worldNo++;settling=true;
 goal.fill(0);
 const spread=(i,r)=>{const X=i%W,Y=i/W|0,R=Math.ceil(r);for(let y=Y-R;y<=Y+R;y++)for(let x=X-R;x<=X+R;x++)if(inside(x,y)&&Math.hypot(x-X,y-Y)<=r)goal[at(x,y)]=1};
 for(let i=0;i<N;i++){if(REACH[G.o[i]])spread(i,REACH[G.o[i]]);if(G.fl[i])spread(i,REACH.F)}
 for(const f of folk)spread(f.base,3.3);
 let land=0,lit=0;for(let i=0;i<N;i++)if(G.g[i]){land++;lit+=goal[i]}
 const was=G.pct;G.pct=Math.floor(lit/land*100);
 if(!guest()&&G.pct>=100&&was<100&&!G.won){tune([523,659,784]);talk('The island','Every corner has its colour back. Out in the grey water, something noticed.')}
 if(G.won)goal.fill(1);
}

// ---------- villagers ----------
// A room: a small area closed in by walls and at least one door.
const FOLK={
 ghost:{name:'Ghost',gift:['wood',6],hi:'A ghost moved in. It likes the dark.',say:['Oh good. No lamps. I was worried this was a nice place.','I tried to haunt the chest. It just thanked me for the wood.','You walked through a wall yesterday? No? Just me, then.']},
 frog:{name:'Frog',gift:['stone',5],hi:'A frog moved in. It likes the lamp.',say:['Warm light, four walls. I have achieved house.','I counted the floorboards. There are some.','If you build a bridge, I will stand on it. That is a promise.']},
 snail:{name:'Snail',gift:['seed',4],hi:'A snail moved in. It likes lamps and flowers.',say:['I already own a house. This one is for guests.','I set off this morning. I hope to reach the door by spring.','The flowers are delicious. I mean beautiful.']}};
function rooms(quiet){
 const seen=new Uint8Array(N),found=[];
 for(let s=0;s<N;s++){
  if(seen[s]||'wsd'.includes(G.o[s]||'-'))continue;
  const q=[s],cells=[];seen[s]=1;let ok=true,door=false,lamp=false,flower=false;
  while(q.length){const i=q.pop();cells.push(i);const X=i%W,Y=i/W|0;
   if(!G.g[i]&&!G.fl[i])ok=false;if(G.o[i]=='l')lamp=true;if(G.o[i]=='f')flower=true;
   for(const[dx,dy]of DIR){if(!inside(X+dx,Y+dy)){ok=false;continue}const j=at(X+dx,Y+dy),o=G.o[j];
    if(o=='d')door=true;else if(o!='w'&&o!='s'&&!seen[j]){seen[j]=1;q.push(j)}}}
  const open=cells.filter(i=>!solidObj(G.o[i]));
  if(ok&&door&&open.length>=2&&cells.length<=30)found.push({cells,open,kind:lamp?(flower?'snail':'frog'):'ghost'});
 }
 const next=[];
 for(const r of found){
  let f=folk.find(f=>f.kind==r.kind&&r.cells.includes(f.home)&&!next.includes(f));
  if(!f){const h=r.open.find(i=>!G.p.some(p=>p.on&&covers(p,i)))??r.open[0];
   f={kind:r.kind,home:h,x:cx8(h),y:cy8(h),n:0,wait:1};
   if(!quiet){talk(FOLK[r.kind].name,FOLK[r.kind].hi);tune([392,523,659]);G.step=Math.max(G.step,4)}}
  if(!r.open.includes(f.home)){f.home=r.open[0];f.x=cx8(f.home);f.y=cy8(f.home)}
  f.open=r.open;f.base=r.open[0];next.push(f);
 }
 if(!quiet)for(const f of folk)if(!next.includes(f)&&!next.some(n=>f.open.includes(n.home)))talk(FOLK[f.kind].name,'My room is gone. I will wait for another one.');
 folk=next;
}

// ---------- roofs ----------
// The open tiles closed in around tile s, and the walls and doors around them. Null if it is not closed.
function enclosure(s){
 if(s<0||edgeOf(G.o[s]))return null;
 const seen=new Set([s]),q=[s],cells=[],edge=new Set();
 while(q.length){const i=q.pop();cells.push(i);if(cells.length>40||(!G.g[i]&&!G.fl[i]))return null;const X=i%W,Y=i/W|0;
  for(const[dx,dy]of DIR){if(!inside(X+dx,Y+dy))return null;const j=at(X+dx,Y+dy);
   if(edgeOf(G.o[j]))edge.add(j);else if(!seen.has(j)){seen.add(j);q.push(j)}}}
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
// A door joins two sides. In a wall running left to right you walk through it up and down, and the other way round.
// These are the two tiles a door opens onto, which must stay free.
function doorWay(j){
 const X=j%W,Y=j/W|0,side=(x,y)=>inside(x,y)&&edgeOf(G.o[at(x,y)]);
 const lr=side(X-1,Y)||side(X+1,Y),ud=side(X,Y-1)||side(X,Y+1);
 // A door with no wall beside it yet, or walls on both axes, has no clear way through: keep nothing free.
 if(lr==ud)return [];
 const across=lr?[[0,-1],[0,1]]:[[-1,0],[1,0]];
 return across.map(([dx,dy])=>inside(X+dx,Y+dy)?at(X+dx,Y+dy):-1).filter(k=>k>=0);
}
const blocksDoor=i=>{const X=i%W,Y=i/W|0;return DIR.some(([dx,dy])=>{const x=X+dx,y=Y+dy;return inside(x,y)&&G.o[at(x,y)]=='d'&&doorWay(at(x,y)).includes(i)})};
// After any change, a roof stays only while its room is still closed and its walls still tall enough.
function checkRoofs(){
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
function findRevealed(){
 revealed.clear();
 for(const w of mine){const p=G.p[w];if(!p?.on)continue;const i=at(Math.floor(p.x/T),Math.floor((p.y-3)/T));
  if(G.rf[i]){const e=enclosure(i);if(e){for(const c of e.cells)revealed.add(c);for(const c of e.edge)revealed.add(c)}}}
}
const indoors=()=>revealed.size>0;
// True if someone is hidden under a roof from the people on this device.
// A doorway is the threshold, so whoever stands in it is not hidden.
const underRoof=f=>{const X=Math.floor(f.x/T),Y=Math.floor((f.y-3)/T),i=at(X,Y);return inside(X,Y)&&G.rf[i]>0&&G.o[i]!='d'&&!revealed.has(i)};
const changed=()=>{checkRoofs();rooms();recolour();hud();save()};

// ---------- actions (these run on the device that owns the island) ----------
function pop(i,kind,n){G.inv[kind]+=n;showPop(i,kind,n);tell('pop',i,kind,n)}
function showPop(i,kind,n){for(let k=0;k<Math.min(n,8);k++)bits.push({icon:kind,x:i%W*T+(k-(Math.min(n,8)-1)/2)*7,y:(i/W|0)*T-4,vy:-16,t:1+k*.1})}
function chips(i,c){if(!calm)for(let k=0;k<5;k++)bits.push({x:i%W*T+8+rnd(9)-4,y:(i/W|0)*T+6,vx:rnd(50)-25,vy:-30-rnd(20),g:160,t:.4,c})}
const near=(list,p,r=13)=>list.find(f=>Math.hypot(f.x-(p.x+DIR[p.dir][0]*12),f.y-(p.y+DIR[p.dir][1]*12))<r);
function hit(p,who){
 const v=near(folk,p);
 if(v){const L=FOLK[v.kind];
  if(G.inv.food>=2&&G.fed[v.kind]!=G.day){G.fed[v.kind]=G.day;G.inv.food-=2;pop(at(Math.floor(v.x/T),Math.floor((v.y-3)/T)),...L.gift);talk(L.name,'Two crops, for me? Take '+L.gift[1]+' '+L.gift[0]+'. We are even until tomorrow.',who);hud();save()}
  else talk(L.name,L.say[v.n++%L.say.length]+(G.fed[v.kind]!=G.day&&v.n%3==0?' Bring me two crops and I will trade.':''),who);return}
 const pal=near(G.pals,p);
 if(pal){const K=FOES[pal.kind];talk(K.name,K.pal[rnd(K.pal.length)],who);return}
 p.swing=.18;
 const i=facing(p);if(i<0)return;
 const o=G.o[i];
 if(o=='S'||GROW[o])return;
 if(WET[o]){G.o[i]=WET[o];beep(620,.07);chips(i,'b');tell('chip',i,'b');save();return}
 if(o=='3'){G.o[i]='';G.harvest++;pop(i,'food',2);pop(i,'seed',1);tune([523,784]);changed();return}
 if(!o){if(G.fl[i]&&!anyoneOn(i)){G.fl[i]=0;pop(i,'wood',1);beep(180,.08);changed()}return}
 const h=hp[i]??={n:{T:3,R:4,B:12}[o]||1,by:-1,t:-9};
 const team=o=='B'&&h.by>=0&&h.by!=who&&now-h.t<.9;
 h.n-=team?4:1;h.by=who;h.t=now;h.shake=.15;
 const c=o=='T'?'G':'RBsl'.includes(o)?'s':'n';
 beep(o=='T'||o=='w'||o=='d'?190:300,.05);chips(i,c);tell('chip',i,c);
 if(team){tune([440,660]);bits.push({icon:'team',x:i%W*T,y:(i/W|0)*T-10,vy:-14,t:.7})}
 if(h.n>0)return;
 delete hp[i];
 if(isWall(o)&&ht(i)>1){G.h[i]=ht(i)-1;for(const[k,v]of Object.entries(COST[o]))pop(i,k,v);changed();return}
 if(isWall(o))G.h[i]=0;
 if(o=='T'){G.o[i]='S';pop(i,'wood',3);pop(i,'seed',1);G.step=Math.max(G.step,1);beep(130,.15)}
 else if(o=='R'){G.o[i]='';pop(i,'stone',3)}
 else if(o=='B'){G.o[i]='';pop(i,'stone',8)}
 else{G.o[i]='';for(const[k,v]of Object.entries(COST[o]))pop(i,k,v)}
 changed();
}
function canPlace(p,it){
 const i=facing(p);if(i<0)return false;
 for(const k in it.cost)if(G.inv[k]<it.cost[k])return false;
 if(it.id=='r')return !!roofSpot(i);
 if(isWall(it.id)&&G.o[i]==it.id)return ht(i)<MAXH;
 if(G.o[i]&&G.o[i]!='S')return false;
 if(solidObj(it.id)&&blocksDoor(i))return false;
 if(it.id=='F')return !G.fl[i];
 if(it.id=='0')return G.g[i]==2&&!G.fl[i];
 return !!(G.g[i]||G.fl[i])&&!anyoneOn(i);
}
function place(p){
 const it=ITEMS[p.it],i=facing(p);if(!canPlace(p,it))return;
 for(const[k,v]of Object.entries(it.cost))G.inv[k]-=v;
 if(it.id=='r'){const r=roofSpot(i);for(const c of r.cells)G.rf[c]=r.h;tune([392,523,659]);
  talk('The island','The roof is on. Only people inside can see into the room now.',G.p.indexOf(p))}
 else if(isWall(it.id)&&G.o[i]==it.id)G.h[i]=ht(i)+1;
 else if(it.id=='F'){G.fl[i]=1;if(G.o[i]=='S')G.o[i]=''}else{G.o[i]=it.id;G.h[i]=isWall(it.id)?1:0}
 delete hp[i];G.step=Math.max(G.step,it.id=='d'?3:2);changed();
}
// What a key press does: act here, or ask the host to.
function useHit(p,w){
 const f=near(foes,p,16);
 if(f){if(f.by<0)startBattle(f,w);return}
 if(guest()){p.swing=.18;beep(240,.03);send('h',p)}else hit(p,w);
}
function usePlace(p){
 const it=ITEMS[p.it];
 if(!canPlace(p,it)){beep(90,.1);p.no=.3;const poor=Object.entries(it.cost).find(([k,v])=>G.inv[k]<v);
  const i=facing(p);
  if(poor)hint('Not enough '+poor[0]+'. '+it.name+' costs '+costText(it)+'.');else if(it.id=='0')hint('Crops grow on open grass.');
  else if(it.id=='r'){const r=roofTrouble(i);
   hint(!r?'A roof goes on a closed room: walls all the way round, no gaps, and at most 40 tiles inside. Face the room, or stand inside it.'
    :r.roofed?'This room already has a roof.'
    :r.short.length?r.short.length+(r.short.length>1?' walls around this room are':' wall around this room is')+' lower than '+ROOF_AT+', marked in red. Place a wall on a wall to make it taller.'
    :'This room cannot take a roof.')}
  else if(i>=0&&solidObj(it.id)&&!G.o[i]&&blocksDoor(i))hint('That would block the door. Leave the tiles in front of and behind a door free.');
  else if(isWall(it.id)&&i>=0&&G.o[i]==it.id)hint('This wall is as tall as it gets.');return}
 beep(520,.06);guest()?send('p',p,p.it):place(p);
}
const useNext=(p,n)=>{p.it=(typeof n=='number'?n:p.it+1)%ITEMS.length;beep(700,.03);hud();save()};

// ---------- affection ----------
// Holding hands, hugging and kissing are always asked first. The other player has to say yes.
// Love points are kept for each pair of players. Kissing opens up at KISS_AT points.
const pairKey=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b);
const loveOf=(a,b)=>G.love[pairKey(a,b)]|0;
const gap=(a,b)=>Math.hypot(G.p[a].x-G.p[b].x,G.p[a].y-G.p[b].y);
const holding=(a,b)=>hands.some(h=>h.includes(a)&&h.includes(b));
const loveKeyFor=w=>!net.role&&mine.length>1&&w==mine[1]?'L':'E';
function nearestPlayer(w){let best=-1,d=LOVE_NEAR;for(let o=0;o<4;o++)if(o!=w&&G.p[o].on&&gap(w,o)<=d){d=gap(w,o);best=o}return best}
// Love key: say yes to a question, or ask the nearest player something.
function useLove(p,w,k){
 const q=askIn[w];
 if(q&&now-q.t<ASK_T&&G.p[q.from]?.on){delete askIn[w];beep(660,.05);guest()?send('a',p,3,q.from):loveAct(w,3,q.from);return}
 const o=nearestPlayer(w);
 if(o<0){beep(90,.1);hint('Stand right next to another player to hold hands, hug or kiss.');return}
 openPick(k,w,o);
}
function openPick(k,w,to){
 const love=loveOf(w,to);
 const opts=[{act:holding(w,to)?4:0,label:holding(w,to)?'Let go':'Hold hands'},{act:1,label:'Hug'},
  {act:2,label:love>=KISS_AT?'Kiss':'Kiss ('+KISS_AT+' love)',locked:love<KISS_AT},{act:-1,label:'Cancel'}];
 pick={k,w,to,opts,sel:0};beep(560,.03);drawPick();
}
function drawPick(){
 const box=$('love');if(!pick){box.hidden=true;return}
 const b=document.createElement('b');b.textContent='Player '+(pick.to+1)+' ('+loveOf(pick.w,pick.to)+' love)';b.style.color=PC[pick.to];
 const row=document.createElement('div');row.className='acts';
 pick.opts.forEach((o,n)=>{const btn=document.createElement('button');btn.textContent=o.label;btn.ariaPressed=n==pick.sel;if(o.locked)btn.ariaDisabled='true';
  btn.onclick=()=>{pick.sel=n;choosePick()};row.append(btn)});
 box.replaceChildren(b,row);box.hidden=false;
}
function closePick(){pick=null;const box=$('love');if(box)box.hidden=true}
function choosePick(){
 if(!pick)return;const{w,to}=pick,o=pick.opts[pick.sel],p=G.p[w];
 if(o.locked){beep(90,.1);hint('Kissing opens up at '+KISS_AT+' love. Hold hands and hug to get there.');return}
 closePick();if(o.act<0)return;
 guest()?send('a',p,o.act,to):loveAct(w,o.act,to);
 if(o.act<3)hint('You asked player '+(to+1)+'. Waiting for a yes...');
}
// These run on the device that owns the island.
function loveAct(from,act,to){
 const a=G.p[from],b=G.p[to];if(from==to||!a?.on||!b?.on)return;
 if(act==4){hands=hands.filter(h=>!(h.includes(from)&&h.includes(to)));showLove(from,to,4,0);tell('love',from,to,4,0);return}
 if(gap(from,to)>LOVE_NEAR+12)return;
 if(act==3){const n=asks.findIndex(q=>q.from==to&&q.to==from&&now-q.t<ASK_T);if(n<0)return;const kind=asks[n].kind;asks.splice(n,1);doLove(to,from,kind);return}
 if(act>2||(act==2&&loveOf(from,to)<KISS_AT))return;
 // Both asked each other for the same thing: that is a yes from both.
 const back=asks.findIndex(q=>q.from==to&&q.to==from&&q.kind==act&&now-q.t<ASK_T);
 if(back>=0){asks.splice(back,1);doLove(to,from,act);return}
 asks=asks.filter(q=>q.from!=from);asks.push({from,to,kind:act,t:now});
 if(mine.includes(to))askIn[to]={from,kind:act,t:now};else tell('ask',from,to,act);
 const what=['Can I hold your hand?','Can I have a hug?','Can I have a kiss?'][act];
 talk('Player '+(from+1),what+' Press '+loveKeyFor(to)+' to say yes, or just walk away.',to);
}
function doLove(a,b,kind){
 const key=pairKey(a,b);
 if(kind==0&&!holding(a,b)){hands=hands.filter(h=>!h.includes(a)&&!h.includes(b));hands.push([a,b]);cool['h'+key]=now}
 const counts=kind==0||now-(cool[kind+key]??-99)>20;if(kind)cool[kind+key]=now;
 const n=counts?LOVE_PTS[kind]:0;if(n)G.love[key]=loveOf(a,b)+n;
 showLove(a,b,kind,n);tell('love',a,b,kind,n);hud();save();
}
// Everyone sees this: hearts, a short hug or kiss, a sound.
function showLove(a,b,kind,n){
 const A=G.p[a],Bp=G.p[b];if(!A||!Bp)return;
 if(kind==4){if(mine.includes(a)||mine.includes(b))hint('You let go.');return}
 if(kind==1||kind==2)fx.push({a,b,kind,t:kind==1?1.4:1.6});
 const x=(A.x+Bp.x)/2,y=Math.min(A.y,Bp.y)-24,many=kind==2?6:kind==1?4:kind==3?1:2;
 if(!calm||kind==3)for(let k=0;k<many;k++)bits.push({icon:'heart',x:x-4+(k-(many-1)/2)*7,y:y+(k%2)*3,vy:-14-(k%3)*3,t:1+k*.12});
 if(kind<3)tune(kind==2?[659,784,988]:kind==1?[523,659]:[523,587]);
 if(n&&kind<3&&(mine.includes(a)||mine.includes(b))){const o=mine.includes(a)?b:a;hint(['Holding hands','A hug','A kiss','Still holding hands'][kind]+' with player '+(o+1)+'. +'+n+' love.')}
}
// Holding hands: a point every 8 seconds, until somebody walks off.
function handsTick(){
 for(const h of [...hands]){const[a,b]=h,key=pairKey(a,b);
  if(!G.p[a].on||!G.p[b].on||gap(a,b)>48){hands=hands.filter(x=>x!=h);showLove(a,b,4,0);tell('love',a,b,4,0);continue}
  if(now-(cool['h'+key]??now)>8){cool['h'+key]=now;G.love[key]=loveOf(a,b)+1;showLove(a,b,3,1);tell('love',a,b,3,1);hud()}}
}

// Slow growth, so nobody can run out for good.
let grow=0,tick=0,worldNo=0,settling=true;
function regrow(){
 const busy=i=>people().some(q=>covers(q,i))||folk.some(f=>f.open.includes(i));
 for(let i=0;i<N;i++)if(G.o[i]=='S'&&Math.random()<.12&&!busy(i))G.o[i]='T';
 if(G.o.filter(o=>o=='R').length<10&&Math.random()<.35){const i=rnd(N);
  if(G.g[i]==2&&!G.o[i]&&!G.fl[i]&&!busy(i)&&!G.p.some(p=>p.on&&Math.hypot(p.x-cx8(i),p.y-cy8(i))<30))G.o[i]='R'}
 save();
}
// Rain waters dry crops. In winter everything grows slower.
function crops(){const slow=season()==3?1/40:1/15,rain=wet()?1/8:0;
 for(let i=0;i<N;i++){const o=G.o[i],n=GROW[o];if(n&&Math.random()<slow)G.o[i]=n;else if(WET[o]&&!G.rf[i]&&Math.random()<rain)G.o[i]=WET[o]}}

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
 eraser:{name:'The Eraser',like:'',need:5,
  idle:['The Eraser fills the shore. It has come to tidy up.','"Mistakes everywhere," it says. "Crooked walls. Look at them."','"If nothing is drawn, nothing is wrong."','It is smaller than it was. It has been rubbing itself away.'],
  listen:'"Every page I cleaned was somebody\'s," it says, quietly.',sing:'You sing it badly, all the way through. It does not correct you.',joke:'You show it the most crooked wall. It almost smiles.',
  calm:'"Leave it in, then," says the Eraser. "All of it. Even the crooked parts."',pal:['']}};
const lampNear=(x,y,r)=>{for(let i=0;i<N;i++)if(G.o[i]=='l'&&Math.hypot(cx8(i)-x,cy8(i)-y)<r)return i;return -1};
function nightfall(){
 const kinds=['smudge','moth','scribble'],n=Math.min(3,1+(G.day>>1)),shore=[];
 for(let i=0;i<N;i++)if(G.g[i]==1&&lampNear(cx8(i),cy8(i),52)<0)shore.push(i);
 if(!shore.length)for(let i=0;i<N;i++)if(G.g[i]==1)shore.push(i);
 const add=k=>{const i=shore[rnd(shore.length)]??at(12,7);foes.push({id:foeId=foeId%250+1,kind:k,x:cx8(i),y:cy8(i),tx:cx8(i),ty:cy8(i),by:-1,wait:1})};
 if(G.pct>=100&&!G.won){add('eraser');talk('Night '+G.day,'The water has gone flat and white. The Eraser is here.');tune([196,185,174])}
 else{for(let k=0;k<n;k++)add(kinds[(G.day+k-1)%3]);talk('Night '+G.day,n>1?'Shapes are coming ashore.':'Something is coming ashore.')}
}
function foeAI(dt){
 for(const f of foes){
  if(f.by>=0)continue;
  const dx=f.tx-f.x,dy=f.ty-f.y,m=Math.hypot(dx,dy),s=(f.kind=='eraser'?12:19)*dt;
  if(m>2){f.x+=dx/m*s;f.y+=dy/m*s}
  else if((f.wait-=dt)<0){f.wait=2+Math.random()*3;
   const i=at(Math.floor(f.x/T),Math.floor((f.y-3)/T));
   if(f.kind!='moth'&&G.o[i]=='3'){G.o[i]='';talk(FOES[f.kind].name,'It ate a ripe crop. A lamp close by would keep it away.');changed()}
   let pick=[];
   if(f.kind=='moth')pick=[...Array(N).keys()].filter(i=>G.o[i]=='l');
   else{pick=[...Array(N).keys()].filter(i=>G.o[i]=='3'&&lampNear(cx8(i),cy8(i),52)<0);
    if(!pick.length)pick=[...Array(N).keys()].filter(i=>G.g[i]&&goal[i]&&lampNear(cx8(i),cy8(i),52)<0)}
   if(!pick.length)pick=[...Array(N).keys()].filter(i=>G.g[i]);
   const j=pick[rnd(pick.length)];f.tx=cx8(j);f.ty=cy8(j)+(f.kind=='moth'?8:0)}
  if(f.kind!='moth'&&f.kind!='eraser'){const L=lampNear(f.x,f.y,46);if(L>=0){const a=f.x-cx8(L),b=f.y-cy8(L),d=Math.hypot(a,b)||1;f.x+=a/d*30*dt;f.y+=b/d*30*dt;f.wait=Math.min(f.wait,.3);f.tx=f.x;f.ty=f.y}}
  f.x=Math.max(8,Math.min(376,f.x));f.y=Math.max(16,Math.min(236,f.y));
 }
}
// Calmed creatures wander, and water dry crops they pass.
function palAI(dt){for(const f of G.pals){f.tx??=f.x;f.ty??=f.y;f.wait??=1;const dx=f.tx-f.x,dy=f.ty-f.y,m=Math.hypot(dx,dy);
 if(m>2){f.x+=dx/m*14*dt;f.y+=dy/m*14*dt}
 else if((f.wait-=dt)<0){f.wait=2+Math.random()*4;const i=at(Math.floor(f.x/T),Math.floor((f.y-3)/T));if(WET[G.o[i]]){G.o[i]=WET[G.o[i]];chips(i,'b')}
  let pick=[...Array(N).keys()].filter(i=>WET[G.o[i]]);if(!pick.length||Math.random()<.4)pick=[...Array(N).keys()].filter(i=>G.g[i]&&!solidObj(G.o[i]));
  const j=pick[rnd(pick.length)];if(j!=null){f.tx=cx8(j);f.ty=cy8(j)}}}}
function resolve(id,w,out){
 const k=foes.findIndex(f=>f.id==id&&f.by==w);if(k<0)return;const f=foes[k],K=FOES[f.kind];
 if(out=='faint'){f.by=-1;f.wait=3;const n=Math.min(3,G.inv.wood);G.inv.wood-=n;if(n)talk(K.name,'It wandered off with '+n+' of your wood.')}
 else{foes.splice(k,1);
  if(out=='shoo'){if(f.kind!='eraser')pop(at(Math.floor(f.x/T),Math.floor((f.y-3)/T)),'stone',2)}
  else if(f.kind=='eraser'){G.won=true;recolour();tell('end');ending()}
  else{G.pals.push({kind:f.kind,x:f.x,y:f.y});if(G.pals.length>8)G.pals.shift();pop(at(Math.floor(f.x/T),Math.floor((f.y-3)/T)),'seed',2)}}
 hud();save();
}
function ending(){
 tune([523,659,784,1047,784,1047]);
 if(!calm)for(let n=0;n<90;n++)bits.push({x:rnd(384),y:-rnd(160),vy:30+rnd(40),t:7,c:'pygbw'[rnd(5)]});
 $('endtext').textContent='It took '+G.day+(G.day==1?' day':' days')+'. '+folk.length+(folk.length==1?' villager has':' villagers have')+' a home here, and '+G.pals.length+(G.pals.length==1?' creature':' creatures')+' of the night decided to stay.';
 $('end').hidden=false;$('keep').focus();
}

// ---------- the calming box ----------
const BX=122,BY=112,BW=140,BH=92;
function startBattle(f,w){
 if(guest())send('b',G.p[w],f.id);f.by=w;
 B={id:f.id,w,kind:f.kind,mood:0,shoo:0,hearts:f.kind=='eraser'?5:4,prev:'',turn:0,sel:0,shots:[],t:0,phase:'menu'};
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
 else if(a=='shoo'){if(B.kind=='eraser')text='You wave your arms. It rubs out the wave.';else{B.shoo++;text=B.shoo>1?'It leaves in a hurry and drops some stones.':'It backs away. One more should do it.'}}
 else{const again=B.kind=='eraser'&&a==B.prev;B.mood+=again?0:a==K.like?2:1;text=again?'It has just heard that. Try something else.':K[a]}
 B.prev=a;beep(600,.05);
 const done=B.shoo>1?'shoo':B.mood>=K.need?'calm':'';
 B.phase=done?'over':'reply';B.out=done;B.t=0;B.dur=1.6+text.length/40;
 if(done=='calm'){text+=' '+K.calm;B.dur+=2.4;tune([392,494,587,784])}
 fillSay(K.name,text);
}
function advance(){
 if(B.phase=='over'){const{id,w,out}=B;B=null;closeSay();guest()?send('r',G.p[w],id,out):resolve(id,w,out);hud();return}
 if(B.phase=='reply'){B.phase='dodge';B.t=0;setText('hint',advice());B.next=0;B.turn++;B.shots=[];$('say').hidden=true;
  B.souls=mine.filter(w=>G.p[w].on).map((w,k,a)=>({w,x:BX+BW*(k+1)/(a.length+1),y:BY+BH*.6}));B.inv=1}
}
function battle(dt){
 B.t+=dt;
 if(B.phase=='reply'||B.phase=='over'){if(B.t>B.dur)advance();return}
 if(B.phase!='dodge')return;
 B.inv=Math.max(0,B.inv-dt);
 for(const s of B.souls){const ds=heldBy(s.w);let vx=0,vy=0;for(const d of ds){vx+=DIR[d][0];vy+=DIR[d][1]}
  const v=78*dt/(vx&&vy?1.414:1);s.x=Math.max(BX+5,Math.min(BX+BW-5,s.x+vx*v));s.y=Math.max(BY+5,Math.min(BY+BH-5,s.y+vy*v))}
 const kind=B.kind=='eraser'?['smudge','scribble','moth','sweep'][(B.turn-1)%4]:B.kind,hard=B.kind=='eraser'?1.2:1,L=B.kind=='eraser'?6.5:5;
 if(B.t<L-1&&(B.next-=dt)<=0){
  if(kind=='smudge'){B.next=.27/hard;B.shots.push({x:BX+4+rnd(BW-8),y:BY-2,vx:0,vy:(48+rnd(26))*hard,w:4,h:6})}
  if(kind=='moth'){B.next=.42/hard;const l=rnd(2);const y=BY+8+rnd(BH-16);B.shots.push({x:l?BX-3:BX+BW+3,y,y0:y,vx:(l?56:-56)*hard,vy:0,wave:1,w:6,h:4})}
  if(kind=='scribble'){B.next=.8/hard;const s=B.souls[rnd(B.souls.length)],v=rnd(2);B.shots.push(v?{x:Math.round(s.x),y:BY+BH/2,w:9,h:BH,warn:.65}:{x:BX+BW/2,y:Math.round(s.y),w:BW,h:9,warn:.65})}
  if(kind=='sweep'){B.next=1.15;const g=BY+16+rnd(BH-32),l=rnd(2),x=l?BX-4:BX+BW+4,vx=l?62:-62;for(const[a,b]of[[BY,g-13],[g+13,BY+BH]])if(b>a)B.shots.push({x,y:(a+b)/2,vx,vy:0,w:7,h:b-a})}
 }
 for(const s of B.shots){s.age=(s.age||0)+dt;if(s.warn!=null){s.live=s.age>s.warn;if(s.age>s.warn+.3)s.dead=1;continue}
  s.live=true;s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.wave)s.y=s.y0+Math.sin(s.age*5)*9;if(s.x<BX-8||s.x>BX+BW+8||s.y>BY+BH+6)s.dead=1}
 B.shots=B.shots.filter(s=>!s.dead);
 if(!B.inv)for(const u of B.souls)if(B.shots.some(s=>s.live&&Math.abs(s.x-u.x)<s.w/2+2&&Math.abs(s.y-u.y)<s.h/2+2)){B.hearts--;B.inv=1.1;beep(110,.2);break}
 if(B.hearts<=0){const{id,w}=B;B=null;for(const m of mine)if(G.p[m].on)home(G.p[m]);guest()?send('r',G.p[w],id,'faint'):resolve(id,w,'faint');
  beep(80,.5);hint('You fainted, and woke up in the middle of the island.');return}
 if(B.t>L){const K=FOES[B.kind];menu(K.idle[B.turn%K.idle.length])}
}
function drawBattle(){
 cx.imageSmoothingEnabled=false;
 cx.fillStyle='#0f0c1a';cx.fillRect(0,0,384,240);
 const s=S[B.kind],k=B.kind=='eraser'?5:4,bob=calm?0:Math.round(Math.sin(now*3)*2),w=s.w*k;
 cx.fillStyle='#4a4168';cx.fillRect(132,6,120,84);cx.fillStyle='#8478ad';cx.fillRect(136,10,112,76);
 cx.drawImage(sheet,s.x,s.y,s.w,s.h,192-w/2,(B.kind=='eraser'?8:16)+bob,w,s.h*k);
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
let ac,loud=true;
function beep(f,d,when=0,vol=.04){if(!loud||!ac||ac.state!='running')return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+when;
 o.type='square';o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.linearRampToValueAtTime(0,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}
const tune=a=>a.forEach((f,k)=>beep(f,.12,k*.1));
// Three short loops: day, night, creature. 0 is a rest.
const LOOPS={day:[262,0,330,392,0,330,440,0,392,0,330,294,0,330,262,0],night:[165,0,0,196,0,0,220,0,196,0,0,147,0,0,0,0],foe:[147,147,0,175,147,0,196,175,147,147,0,220,196,0,175,0]};
let beat=0,beatN=0;
function music(dt){if((beat-=dt)>0)return;const k=B?'foe':isNight()?'night':'day';beat=B?.17:.3;const f=LOOPS[k][beatN++%16];if(f)beep(f,B?.12:.24,0,.012);if(beatN%8==1)beep(LOOPS[k][0]/2,.4,0,.014)}

// ---------- interface ----------
function icon(c,name){const x=c.getContext('2d'),s=S[name];s.h>16?x.drawImage(sheet,s.x,s.y,16,24,2.5,0,11,16):x.drawImage(sheet,s.x,s.y,16,16,0,0,16,16)}
for(const k of RES)icon($('i'+k),k);
[0,1].forEach(w=>{ITEMS.forEach((it,n)=>{const b=document.createElement('button'),c=document.createElement('canvas');c.width=c.height=16;
 b.append(c);b.title=b.ariaLabel=it.name+', costs '+costText(it)+(it.tip?'. '+it.tip:'');b.onclick=()=>{useNext(G.p[mine[w]],n);b.blur()};$('b'+w).append(b);icon(c,it.id=='F'?'floor':it.id=='0'?'3':it.id)})});
const HINTS=['Face a tree and hit it three times to get wood.','You have wood. Pick an item and place it to wake up the ground.','Add a door, then close the walls around it to make a room.','Close the walls into a room with at least two empty tiles inside.'];
function advice(){
 if(B)return B.phase=='dodge'?'Move your spark and do not get hit.':'Left and right to choose, hit to confirm. Fill the green bar to calm it.';
 if(foes.length&&!B)return foes[0].kind=='eraser'?'Go to the Eraser together. Face it and hit to talk.':'Face a creature and hit to talk to it. Lamps keep most of them off your crops.';
 if(G.won)return 'The island is awake. Keep building as long as you like.';
 if(G.step<4)return HINTS[G.step];
 if(!G.harvest)return G.o.some(o=>'0123xyz'.includes(o||'-'))?'Hit a crop to water it. It needs water three times before it is ripe.':'Plant a crop on grass. Villagers trade for them, and creatures love them.';
 if(G.pct>=100)return 'All the colour is back. Get some rest and crops ready for tonight.';
 return 'Bring colour to every last tile. '+G.pct+'% done.';
}
let hintT=0,phase='';
function hint(t){$('hint').textContent=t;hintT=2.5}
function setText(id,t){if($(id).textContent!=t)$(id).textContent=t}
function hud(){
 for(const k of RES)setText('n'+k,G.inv[k]);
 setText('pct',G.pct+'% colour');setText('clock',SEASONS[season()]+', day '+G.day+(isNight()?', night':G.t>=DUSK&&G.t<NIGHT?', dusk':''));
 setText('wx',WX[G.wx.k]);
 mine.forEach((w,k)=>{const l=[];for(let o=0;o<4;o++)if(o!=w&&loveOf(w,o))l.push((l.length?'':'Love: ')+'P'+(o+1)+' '+loveOf(w,o));setText('v'+(k+1),l.join(', '))});
 $('sec2').hidden=mine.length<2;
 mine.forEach((w,k)=>{const p=G.p[w],it=ITEMS[p.it];setText('l'+(k+1),net.role?'You are player '+(w+1):'Player '+(w+1));$('h'+(k+1)).style.color=PC[w];$('b'+k).style.color=PC[w];
  setText('t'+(k+1),!p.on?'Press an arrow key to join':it.name+', '+costText(it));
  [...$('b'+k).children].forEach((b,n)=>b.ariaPressed=n==p.it)});
 setText('online',net.role?'Code '+net.code+', '+G.p.filter(p=>p.on).length+' here':'Play online');
 if(hintT<=0)setText('hint',advice());
}
// The time on this computer, in the top right corner.
const showTime=()=>{const d=new Date();setText('now',d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));$('now').dateTime=d.toISOString()};
showTime();setInterval(showTime,1000);
function fillSay(who,text){const b=document.createElement('b');b.textContent=who+': ';$('say').replaceChildren(b,text);$('say').classList.toggle('fight',!!B)}
function closeSay(){lastSay=null;$('say').hidden=true}
// Shows a line here, and passes it on. With `to`, only that player sees it.
function talk(who,text,to=-1){tell('say',who,text,to);if(to<0||mine.includes(to))showTalk(who,text)}
function showTalk(who,text){if(B)return;lastSay={who,text};sayT=0;shown=-1;$('say').hidden=false;$('say').classList.toggle('top',G.p[mine[0]].y>130)}
function start(){if(started)return;started=true;$('intro').hidden=true;try{ac=new AudioContext();ac.resume()}catch{}hud()}
$('go').onclick=start;$('keep').onclick=()=>{$('end').hidden=true};
$('snd').onclick=e=>{loud=!loud;e.target.textContent=loud?'Sound on':'Sound off';e.target.blur()};
let sure=0;
$('reset').onclick=e=>{const b=e.target;if(guest()){hint('Only the host can start a new island.');b.blur();return}
 if(!sure){b.textContent='Erase this one?';sure=setTimeout(()=>{sure=0;b.textContent='New island'},3000);return}
 clearTimeout(sure);sure=0;b.textContent='New island';b.blur();const on=G.p.map(p=>p.on);load(null);G.p.forEach((p,i)=>p.on=on[i]);hud();save()};

// ---------- input ----------
const MOVE=[{KeyS:0,KeyW:1,KeyA:2,KeyD:3},{ArrowDown:0,ArrowUp:1,ArrowLeft:2,ArrowRight:3}];
const ACT=[{KeyF:useHit,KeyG:usePlace,KeyR:useNext},{Comma:useHit,Period:usePlace,Slash:useNext}];
const down=[[],[]];
// Alone on a device, both sets of keys move the same player.
const heldBy=w=>mine.length>1?down[mine.indexOf(w)]:[...new Set([...down[0],...down[1]])];
function press(code){
 for(const k of[0,1])if(code in MOVE[k]||code in ACT[k]||code==LOVE_KEY[k]){
  if(!started)start();
  if(!$('end').hidden){if(code in ACT[k])$('end').hidden=true;return}
  const w=mine[k]??mine[0],p=G.p[w];
  if(!p.on){p.on=true;home(p);hud();tune([330,494])}
  // The love menu takes this player's keys while it is open: left and right choose, love key picks, hit cancels.
  if(pick&&pick.w==w){
   if(code in MOVE[k]){const d=MOVE[k][code];if(d>=2){pick.sel=(pick.sel+(d==3?1:pick.opts.length-1))%pick.opts.length;beep(500,.02);drawPick()}}
   else if(code==LOVE_KEY[k])choosePick();else closePick();
   return}
  if(code==LOVE_KEY[k]){if(!B)useLove(p,w,k);return}
  if(code in MOVE[k]){const d=MOVE[k][code];if(!down[k].includes(d))down[k].unshift(d);
   if(B?.phase=='menu'){B.sel=(B.sel+(d==0||d==3?1:4))%5;beep(500,.02);mark()}return}
  if(B){if(ACT[k][code]==useHit){if(B.phase=='menu')choose();else if(B.phase!='dodge'&&B.t>.4)advance()}return}
  const f=ACT[k][code];f==useNext?useNext(p):f(p,w);return}
}
const release=code=>{for(const k of[0,1])if(code in MOVE[k])down[k]=down[k].filter(d=>d!=MOVE[k][code])};
const isKey=c=>[0,1].some(k=>c in MOVE[k]||c in ACT[k]||c==LOVE_KEY[k]);
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||$('net').open||e.target.matches?.('input'))return;
 if(e.key=='Escape'&&pick){e.preventDefault();closePick();return}
 if(isKey(e.code)){e.preventDefault();if(!e.repeat)press(e.code)}});
addEventListener('keyup',e=>release(e.code));
addEventListener('blur',()=>{down[0]=[];down[1]=[]});
// Mouse, for player 1: left click hits, right click places. The player first turns towards the click,
// so the tile next to them on that side is the one used. Touch taps on the picture do nothing here:
// phones and tablets have their own buttons, and a stray tap should not knock anything down.
$('view').addEventListener('contextmenu',e=>e.preventDefault());
$('view').addEventListener('pointerdown',e=>{
 if(e.pointerType!='mouse'||(e.button!=0&&e.button!=2))return;
 e.preventDefault();
 const p=G.p[mine[0]];
 if(started&&p.on&&!B&&!pick&&$('end').hidden){
  const r=view.getBoundingClientRect(),mx=(e.clientX-r.left)*384/r.width,my=(e.clientY-r.top)*240/r.height;
  const dx=mx-p.x,dy=my-(p.y-6);
  if(Math.abs(dx)>4||Math.abs(dy)>4)p.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?3:2):(dy>0?0:1);
 }
 press(e.button==0?'KeyF':'KeyG');
});
document.querySelectorAll('#pad button').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();press(b.dataset.k)};
 b.onpointerup=b.onpointercancel=b.onpointerleave=()=>release(b.dataset.k)});

// ---------- update ----------
const glideTo=(f,dt)=>{if(f.tx==null)return;const k=Math.min(1,dt*12);f.x+=(f.tx-f.x)*k;f.y+=(f.ty-f.y)*k};
function update(dt){
 now+=dt;netTick(dt);
 G.p.forEach((p,w)=>{if(!p.on)return;p.swing=Math.max(0,(p.swing||0)-dt);p.no=Math.max(0,(p.no||0)-dt);
  if(p.walk)p.step=(p.step||0)+dt;
  if(!mine.includes(w)){glideTo(p,dt);return}
  const d=B?[]:heldBy(w);p.walk=d.length>0;if(!d.length)return;p.dir=d[0];
  if(!free(p.x,p.y)){home(p);return} // someone built on this spot
  let vx=0,vy=0;for(const k of d){vx+=DIR[k][0];vy+=DIR[k][1]}
  const s=72*dt/(vx&&vy?1.414:1);
  if(vx){if(free(p.x+vx*s,p.y))p.x+=vx*s;else if(!vy)slide(p,'y',s,vx)}
  if(vy){if(free(p.x,p.y+vy*s))p.y+=vy*s;else if(!vx)slide(p,'x',s,vy)}});
 if(settling||foes.length||hadFoes){settling=false;hadFoes=foes.length>0;
  for(let i=0;i<N;i++){let g=goal[i];if(g)for(const f of foes)if(Math.hypot(cx8(i)-f.x,cy8(i)-f.y)<(f.kind=='eraser'?70:30)){g=0;break}
   const d=g-tint[i];if(d){tint[i]=Math.abs(d)<.03?g:tint[i]+Math.sign(d)*dt*1.6;dirty[i]=1;settling=true}}}
 for(const k in hp)if(hp[k].shake>0)hp[k].shake-=dt;
 for(const b of bits){b.t-=dt;b.x+=(b.vx||0)*dt;b.vy+=(b.g||0)*dt;b.y+=b.vy*dt}
 if(bits.length)bits=bits.filter(b=>b.t>0);
 if(guest())for(const f of[...folk,...foes,...G.pals])glideTo(f,dt);
 else{
  for(const f of folk){const tx=cx8(f.home),ty=cy8(f.home),dx=tx-f.x,dy=ty-f.y,m=Math.hypot(dx,dy);
   if(m>1){f.x+=dx/m*14*dt;f.y+=dy/m*14*dt}else if((f.wait-=dt)<0){f.wait=1.5+Math.random()*3;
    const o=f.open.filter(i=>Math.abs(i%W-f.home%W)+Math.abs((i/W|0)-(f.home/W|0))==1);if(o.length)f.home=o[rnd(o.length)]}}
  foeAI(dt);palAI(dt);
  const was=G.t;G.t+=dt;
  if(was<NIGHT&&G.t>=NIGHT)nightfall();
  if(G.t>=DAWN&&foes.some(f=>f.by<0)){foes=foes.filter(f=>f.by>=0);hud()}
  if(G.t>=DAY){G.t=0;G.day++;const newSeason=(G.day-1)%SEASON_DAYS==0;
   talk(newSeason?SEASONS[season()]:'Day '+G.day,newSeason?SEASONSAY[season()]:G.won?'The sea is blue all the way out.':G.pct>=100?'The Eraser went back to the water. It will return tonight.':'Morning. The colour is still here.');
   if(newSeason||(G.wx.k=='snow'&&season()!=3))newWeather();save()}
  if((G.wx.t-=dt)<=0)newWeather();
  handsTick();asks=asks.filter(q=>now-q.t<ASK_T);
  if((tick+=dt)>1){tick=0;crops()}
  if((grow+=dt)>5){grow=0;regrow()}
 }
 const ph=G.day+(isNight()?'n':G.t>=DUSK&&G.t<NIGHT?'d':'')+foes.length;if(ph!=phase){phase=ph;hud()}
 if(hintT>0&&(hintT-=dt)<=0)hud();
 if(B)battle(dt);
 else if(lastSay){sayT+=dt;const n=Math.min(lastSay.text.length,Math.floor(sayT*38));
  if(n!=shown){shown=n;fillSay(lastSay.who,lastSay.text.slice(0,n));if(n%3==1)beep(lastSay.who=='Ghost'?330:lastSay.who=='Frog'?160:240,.03)}
  if(sayT>lastSay.text.length/38+3.5)closeSay()}
 // Weather, as everybody sees it. Each device says it, since the island's owner only sends the kind.
 if(G.wx.k!=wxWas){wxWas=G.wx.k;hint(WXSAY[G.wx.k]);hud()}
 flash=Math.max(0,flash-dt*2.5);
 if(G.wx.k=='storm'&&!calm&&Math.random()<dt/9){flash=1;beep(48,.7,.25,.05)}
 for(const f of fx)f.t-=dt;if(fx.length)fx=fx.filter(f=>f.t>0);
 for(const w in askIn)if(now-askIn[w].t>ASK_T)delete askIn[w];
 if(pick&&(B||!G.p[pick.to].on||gap(pick.w,pick.to)>LOVE_NEAR+16))closePick();
 music(dt);
}
// Nudge around corners, so one-tile doorways are easy to walk through.
function slide(p,ax,s,v){
 for(const n of[1,2,3,4,5,6])for(const g of[-1,1]){const x=ax=='x'?p.x+g*n:p.x+v*s,y=ax=='y'?p.y+g*n:p.y+v*s;
  const nx=ax=='x'?p.x+g*Math.min(s,n):p.x,ny=ax=='y'?p.y+g*Math.min(s,n):p.y;
  if(free(x,y)&&free(nx,ny)){p.x=nx;p.y=ny;return}}
}

// ---------- draw ----------
const ORDER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const blit=(c,s,x,y)=>c.drawImage(sheet,s.x,s.y,s.w,s.h,x,y,s.w,s.h);
// Colour arrives in small blocks, so a waking tile looks like it is being scribbled in.
function put(c,s,x,y,t){
 if(t>=1){blit(c,s,x,y);return}
 c.drawImage(sheet,s.gx,s.gy,s.w,s.h,x,y,s.w,s.h);if(t<=0)return;
 const h=s.h/4;for(let k=0;k<16;k++)if(ORDER[k]<t*16){const a=k%4*4,b=(k>>2)*h;c.drawImage(sheet,s.x+a,s.y+b,4,h,x+a,y+b,4,h)}
}
// The ground is painted once and kept. Only tiles that change are painted again.
const ground=document.createElement('canvas');ground.width=384;ground.height=240;const gx=ground.getContext('2d',{alpha:false});
const dirty=new Uint8Array(N).fill(1),was=new Uint8Array(N),ripple=new Uint8Array(N);let hadFoes=false,rippleT=0;
const repaintAll=()=>{dirty.fill(1);settling=true};
const GR=[S.grass,S.grass,S.grass2,S.grass,S.grass3,S.grass,S.grass4,S.grass2];
const mix=(x,y)=>(x*73^y*151^x*y*31)&7;
const gAt=(x,y)=>inside(x,y)?G.g[at(x,y)]:0;
const tall=(x,y)=>{if(!inside(x,y))return false;const o=G.o[at(x,y)];return o=='w'||o=='s'||o=='d'};
function paint(i){
 const x=i%W,y=i/W|0,X=x*T,Y=y*T,g=G.g[i],t=tint[i],o=G.o[i];
 if(G.fl[i])put(gx,S.floor,X,Y,t);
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
const CODES='.TRBSwsdlf0123xyz';
const code=i=>(G.g[i]+(G.fl[i]?3:0))*CODES.length+(G.o[i]?CODES.indexOf(G.o[i]):0);
function refresh(dtime){
 // Compare the world with what was painted, and mark a changed tile and its neighbours.
 for(let i=0;i<N;i++){const c=code(i);if(c!=was[i]){was[i]=c;const x=i%W,y=i/W|0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)if(inside(x+a,y+b))dirty[at(x+a,y+b)]=1}}
 if(!calm&&now-rippleT>.25){rippleT=now;for(let k=0;k<9;k++){const i=rnd(N);if(!G.g[i]&&!G.fl[i]){ripple[i]^=1;dirty[i]=1}}}
 for(let i=0;i<N;i++)if(dirty[i]){dirty[i]=0;paint(i)}
}
// Night is drawn at a quarter of the size and stretched, since it is made of 4-pixel blocks anyway.
const shade=document.createElement('canvas');shade.width=96;shade.height=60;const sx=shade.getContext('2d');let shadeKey='';
function disc(x,y,r){for(let d=-Math.ceil(r);d<r;d++){const w=Math.round(Math.sqrt(Math.max(0,r*r-(d+.5)**2)));if(w)sx.fillRect(Math.round(x)-w,Math.round(y)+d,w*2,1)}}
function darkness(){
 const t=G.t,a=t<DUSK?0:t<NIGHT?(t-DUSK)/(NIGHT-DUSK):t<DAWN?1:1-(t-DAWN)/(DAY-DAWN);if(a<=0){shadeKey='';return 0}
 let key=(a*30|0)+'.'+worldNo;for(const p of G.p)if(p.on)key+='.'+(p.x>>2)+','+(p.y>>2);
 if(key!=shadeKey){shadeKey=key;
  sx.globalCompositeOperation='source-over';sx.clearRect(0,0,96,60);sx.fillStyle='rgba(20,16,58,'+(.64*a).toFixed(2)+')';sx.fillRect(0,0,96,60);
  sx.globalCompositeOperation='destination-out';
  const glow=(x,y,r)=>{sx.fillStyle='rgba(0,0,0,.35)';disc(x,y,r);sx.fillStyle='rgba(0,0,0,.45)';disc(x,y,r*.75);sx.fillStyle='rgba(0,0,0,.7)';disc(x,y,r*.5)};
  for(let i=0;i<N;i++)if(G.o[i]=='l')glow(cx8(i)/4,cy8(i)/4-2,12);
  for(const p of G.p)if(p.on)glow(p.x/4,p.y/4-2,5.5);
  sx.globalCompositeOperation='source-over';sx.fillStyle='rgba(247,190,72,'+(.13*a).toFixed(3)+')';
  for(let i=0;i<N;i++)if(G.o[i]=='l'){disc(cx8(i)/4,cy8(i)/4-2,9);disc(cx8(i)/4,cy8(i)/4-2,5)}
 }
 cx.drawImage(shade,0,0,96,60,0,0,384,240);return a;
}
const TREES=[S.T,S.T2,S.T3,S.T];
const actors=[];for(let i=0;i<40;i++)actors.push({y:0,s:null,x:0,top:0,sh:false});
const byY=(a,b)=>a.y-b.y;let cast=[];
function actor(n,s,x,top,y,sh){const a=actors[n];a.s=s;a.x=x;a.top=top;a.y=y;a.sh=sh;cast.push(a)}
function object(i,x,y){
 let o=G.o[i],s;const h=hp[i],X=x*T+(h&&h.shake>0?(now*40&1?1:-1):0);
 // A taller wall is the same wall stacked, 8 pixels a level, so its top sits higher and its face grows.
 if(o=='w'||o=='s'){const same=j=>G.o[j]==o;s=WALL[o][(x&&same(i-1)?1:0)|(x<W-1&&same(i+1)?2:0)|(y&&same(i-W)?4:0)|(y<H-1&&same(i+W)?8:0)];
  // The walls of the house you are in drop to one level, so the room can be seen. Only for you: others still see the house.
  const n=revealed.has(i)?1:ht(i),t=tint[i];
  if(n>1&&(t>=1||t<=0)){const c=tallWall(s,n,t>=1);cx.drawImage(c,X,y*T-8-(n-1)*8);return}
  for(let L=0;L<n;L++)put(cx,s,X,y*T-8-L*8,t);return}
 else if(o=='T')s=TREES[mix(y,x)&3];
 else if(o=='d'){lintel(i,x,y,X);doorOf(i,X,y*T-8);return}
 else s=S[o=='x'?'0':o=='y'?'1':o=='z'?'2':o];
 put(cx,s,X,y*T-8,tint[i]);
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
 if(revealed.has(i))return;
 // The wall the door sits in runs left to right if there is wall beside it, or else up and down.
 const flat=x>0&&isWall(G.o[i-1])||x<W-1&&isWall(G.o[i+1]);
 const side=flat?[x>0?i-1:-1,x<W-1?i+1:-1]:[y>0?i-W:-1,y<H-1?i+W:-1];
 const walls=side.filter(j=>j>=0&&isWall(G.o[j]));if(!walls.length)return;
 const n=Math.min(...walls.map(ht));if(n<2)return;const o=G.o[walls[0]],same=j=>side.includes(j)&&G.o[j]==o;
 const s=WALL[o][(same(i-1)?1:0)|(same(i+1)?2:0)|(same(i-W)?4:0)|(same(i+W)?8:0)];
 cx.save();cx.beginPath();cx.rect(X,0,16,y*T-4);cx.clip();
 for(let L=1;L<n;L++)put(cx,s,X,y*T-8-L*8,tint[i]);
 cx.restore();
}
function heart(x,y,c){cx.fillStyle=c;cx.fillRect(x+1,y,2,1);cx.fillRect(x+4,y,2,1);cx.fillRect(x,y+1,7,2);cx.fillRect(x+1,y+3,5,1);cx.fillRect(x+2,y+4,3,1);cx.fillRect(x+3,y+5,1,1)}
// A roof over every roofed tile, at the height of its walls, except over the house someone here is in.
function roofs(){
 const no=j=>!G.rf[j]||revealed.has(j);
 for(let i=0;i<N;i++){const e=G.rf[i];if(!e||revealed.has(i))continue;const x=i%W,y=i/W|0,X=x*T,Y=y*T-8*e+4;
  put(cx,S.r,X,Y,tint[i]);cx.fillStyle='#1a1628';
  if(!y||no(i-W))cx.fillRect(X,Y,16,1);if(!x||no(i-1))cx.fillRect(X,Y,1,16);if(x==W-1||no(i+1))cx.fillRect(X+15,Y,1,16);
  if(y==H-1||no(i+W)){cx.fillRect(X,Y+15,16,1);cx.fillStyle='rgba(26,22,40,.4)';cx.fillRect(X,Y+16,16,2)}}
 // Doors stay in sight on top of the roof, so the way in can always be found, whichever wall it is in.
 for(let i=0;i<N;i++)if(G.rf[i]&&G.o[i]=='d'&&!revealed.has(i)){doorOf(i,i%W*T,(i/W|0)*T-8);
  for(let w=0;w<4;w++){const p=G.p[w];if(p.on&&covers(p,i)&&at(Math.floor(p.x/T),Math.floor((p.y-3)/T))==i){const h=heroAt(w);blit(cx,h[0],h[1],h[2])}}}
}
// Season colour over everything, then the weather. Inside a house there is no rain.
function weatherFx(){
 const s=season(),k=G.wx.k;
 const tone=[null,'rgba(255,196,80,.05)','rgba(224,120,40,.09)','rgba(214,230,255,.16)'][s];
 if(tone){cx.fillStyle=tone;cx.fillRect(0,0,384,240)}
 if(k=='rain'||k=='storm'){cx.fillStyle=k=='storm'?'rgba(20,24,56,.24)':'rgba(30,40,80,.12)';cx.fillRect(0,0,384,240)}
 if(k=='fog'){cx.fillStyle='rgba(225,228,240,.12)';cx.fillRect(0,0,384,240);
  for(let j=0;j<5;j++){const y=j*52-10+(calm?0:Math.sin(now*.2+j)*6),x=(calm?j*70:(now*(6+j*2)+j*90)%560)-180;cx.fillStyle='rgba(225,228,240,.16)';cx.fillRect(x|0,y|0,300,34);cx.fillRect((x+40)|0,(y+8)|0,220,18)}}
 if(calm||indoors())return;
 if(k=='rain'||k=='storm'){const n=k=='storm'?120:70,v=k=='storm'?300:220;cx.fillStyle='rgba(196,214,255,.6)';
  for(let j=0;j<n;j++){const y=((j*97+now*v*(1+j%3*.15))%260)-10,x=((j*53.7+y*.35)%390)-3;cx.fillRect(x|0,y|0,1,4)}}
 if(k=='snow'){cx.fillStyle='#fbf6ea';for(let j=0;j<70;j++){const y=((j*61+now*(12+j%4*5))%250)-5,x=(j*89+Math.sin(now*1.2+j)*7+390)%390;cx.fillRect(x|0,y|0,j%3?1:2,j%3?1:2)}}
 if(k=='wind'){const c=[['#f6a5c0','#fbf6ea'],['#9be08a','#62c462'],['#e07a30','#f2b84b','#c9562b'],['#fbf6ea']][s];
  for(let j=0;j<24;j++){const x=((j*71+now*(80+j%4*25))%430)-20,y=(j*43+Math.sin(now*2.2+j)*10+240)%240;cx.fillStyle=c[j%c.length];cx.fillRect(x|0,y|0,2+(j%2),2)}}
}
// A player's sprite and where it goes: [sprite, x, y].
function heroAt(w){const p=G.p[w],l=p.swing>0?3:0,lean=leanOf(w),dir=lean?lean.dir:p.dir;
 return[HERO[w][dir][p.walk?((p.step||0)*7&1):0],Math.round(p.x-8)+DIR[dir][0]*l+(lean?lean.d*3:0),Math.round(p.y-19)+DIR[dir][1]*l]}
// An open door into a roofed house seen from outside: dark inside, not the floor.
function doorOf(i,X,Y){const open=anyoneOn(i);if(open&&G.rf[i]&&!revealed.has(i)){cx.fillStyle='#0f0c1a';cx.fillRect(X+3,Y+9,10,15)}
 put(cx,open?S.D:S.d,X,Y,tint[i])}
// While two players hug or kiss, they lean in and face each other.
function leanOf(w){const f=fx.find(f=>f.a==w||f.b==w);if(!f)return null;const o=f.a==w?f.b:f.a,d=Math.sign(G.p[o].x-G.p[w].x)||1;return{d,dir:d>0?3:2,f}}
const flat=o=>o=='f'||o=='S'||(o>='0'&&o<='3')||o=='x'||o=='y'||o=='z';
function draw(){
 if(B){drawBattle();return}
 cx.imageSmoothingEnabled=false;
 refresh();cx.drawImage(ground,0,0);findRevealed();
 cast.length=0;let n=0;
 for(const list of[folk,G.pals])for(const f of list)if(n<36&&!underRoof(f))actor(n++,S[f.kind],Math.round(f.x-8),Math.round(f.y-15-(calm?0:Math.abs(Math.sin(now*3+f.kind.length))*2)),f.y,true);
 for(let w=0;w<4;w++){const p=G.p[w];if(!p.on||underRoof(p))continue;const h=heroAt(w);actor(n++,h[0],h[1],h[2],p.y,true)}
 cast.sort(byY);
 // Walk down the rows, slotting people in between the things they stand behind and in front of.
 let c=0;const until=y=>{while(c<cast.length&&cast[c].y<y){const a=cast[c++];cx.fillStyle='rgba(26,22,40,.3)';cx.fillRect(a.x+3,Math.round(a.y)-1,10,2);blit(cx,a.s,a.x,a.top)}};
 for(let y=0,i=0;y<H;y++){
  until(y*T+4);for(let x=0;x<W;x++){const o=G.o[i+x];if(o&&flat(o))object(i+x,x,y)}
  until(y*T+12);for(let x=0;x<W;x++){const o=G.o[i+x];if(o&&!flat(o))object(i+x,x,y)}
  i+=W}
 until(1e9);
 // Held hands: a short line between the two of them.
 for(const[a,b]of hands){const A=G.p[a],Bq=G.p[b];if(!A.on||!Bq.on||underRoof(A)||underRoof(Bq))continue;
  const L=A.x<Bq.x?A:Bq,R=A.x<Bq.x?Bq:A,x0=Math.round(L.x+5),y0=Math.round(L.y-7),x1=Math.round(R.x-5),y1=Math.round(R.y-7),m=Math.max(1,Math.abs(x1-x0),Math.abs(y1-y0));
  cx.fillStyle='#fbf6ea';for(let k=0;k<=m;k++)cx.fillRect(Math.round(x0+(x1-x0)*k/m),Math.round(y0+(y1-y0)*k/m),1,2)}
 for(const f of fx)if(f.kind==2&&!underRoof(G.p[f.a])){const A=G.p[f.a],Bq=G.p[f.b];heart(Math.round((A.x+Bq.x)/2)-3,Math.round(Math.min(A.y,Bq.y)-25-(1.6-f.t)*4),'#ef5d78')}
 roofs();
 // Inside a house, everything outside it goes dim.
 if(indoors()){cx.fillStyle='rgba(15,12,26,.5)';for(let i=0;i<N;i++)if(!revealed.has(i))cx.fillRect(i%W*T,(i/W|0)*T,T,T)}
 const dark=darkness();
 weatherFx();
 if(dark>.5&&!calm){ // fireflies, and stars on the water
  for(let k=0;k<14;k++){const x=(k*67+Math.sin(now*.5+k)*18+384)%384|0,y=(k*41+Math.cos(now*.4+k*2)*14+240)%240|0,i=at(x>>4,y>>4);
   if(tint[i]>.9&&G.g[i]==2&&Math.sin(now*2+k*1.7)>0){cx.fillStyle='#f7e08a';cx.fillRect(x,y,2,2)}}
  cx.fillStyle='#fbf6ea';for(let k=0;k<26;k++){const x=k*97%384,y=k*53%240,i=at(x>>4,y>>4);if(!G.g[i]&&!G.fl[i]&&Math.sin(now+k*2)>-.4)cx.fillRect(x,y,1,1)}
 }
 for(const f of foes){if(underRoof(f))continue;const s=S[f.kind],k=f.kind=='eraser'?2:1;cx.drawImage(sheet,s.x,s.y,16,16,Math.round(f.x-8*k),Math.round(f.y-15*k-(calm?0:Math.abs(Math.sin(now*3+f.id))*2)),16*k,16*k);
  if(f.by>=0){cx.fillStyle=PC[f.by]||'#fff';cx.fillRect(Math.round(f.x-1),Math.round(f.y-15*k-10),3,5);cx.fillRect(Math.round(f.x-1),Math.round(f.y-15*k-4),3,2)}}
 // A see-through preview of the item each player here is about to place
 if(started)for(const w of mine){const p=G.p[w];if(!p.on)continue;const i=facing(p);if(i<0)continue;const X=i%W*T,Y=(i/W|0)*T,id=ITEMS[p.it].id;
  if(canPlace(p,ITEMS[p.it])){cx.globalAlpha=.45;
   if(id=='r'){const r=roofSpot(i);for(const c of r.cells)blit(cx,S.r,c%W*T,(c/W|0)*T-8*r.h+4)}
   else if(isWall(id)&&G.o[i]==id)blit(cx,S[id],X,Y-8-8*ht(i));
   else id=='F'?blit(cx,S.floor,X,Y):blit(cx,S[id=='0'?'3':id],X,Y-8);cx.globalAlpha=1}
  // Holding a roof that will not fit: the walls that are too low get red corners at their tops.
  if(id=='r'){const r=roofSpot(i)?null:roofTrouble(i);if(r)for(const c of r.short){const x=c%W*T,y=(c/W|0)*T-8*ht(c)+4;
   cx.fillStyle='#ef5d78';cx.fillRect(x,y,4,1);cx.fillRect(x,y,1,4);cx.fillRect(x+12,y,4,1);cx.fillRect(x+15,y,1,4);cx.fillRect(x,y+15,4,1);cx.fillRect(x,y+12,1,4);cx.fillRect(x+12,y+15,4,1);cx.fillRect(x+15,y+12,1,4)}}
  cx.fillStyle=p.no>0?'#1a1628':PC[w];
  cx.fillRect(X,Y,5,1);cx.fillRect(X,Y,1,5);cx.fillRect(X+11,Y,5,1);cx.fillRect(X+15,Y,1,5);cx.fillRect(X,Y+15,5,1);cx.fillRect(X,Y+11,1,5);cx.fillRect(X+11,Y+15,5,1);cx.fillRect(X+15,Y+11,1,5)}
 for(const b of bits){const x=Math.round(b.x),y=Math.round(b.y);
  if(b.icon=='team'){cx.fillStyle='#ef5d78';cx.fillRect(x+2,y+2,5,8);cx.fillStyle='#f7c948';cx.fillRect(x+9,y+2,5,8)}
  else if(b.icon=='heart')heart(x,y,'#ef5d78');
  else if(b.icon)blit(cx,S[b.icon],x,y);else{cx.fillStyle=P[b.c][0];cx.fillRect(x,y,2,2)}}
 if(typeof voiceDraw=='function')voiceDraw();
 if(flash>0&&!indoors()){cx.fillStyle='rgba(255,255,255,'+(flash*.45).toFixed(2)+')';cx.fillRect(0,0,384,240)}
}

// Fit the canvas, snapping to whole device pixels when that wastes little space.
const fit=new ResizeObserver(()=>{const r=$('stage').getBoundingClientRect(),k=Math.min((r.width-8)/384,(r.height-8)/240),d=devicePixelRatio||1,n=Math.floor(k*d)/d,s=n/k>.86?n:k;
 $('wrap').style.width=384*s+'px';$('wrap').style.height=240*s+'px'});
fit.observe($('stage'));

// 60 frames a second at most, and 12 when nothing on screen is moving.
let last=0,shownAt=0;
function idle(){
 if(B||settling||bits.length||foes.length||!started)return !started;
 if(fx.length||hands.length||flash>0||(typeof voiceBusy=='function'&&voiceBusy()))return false;
 for(const p of G.p)if(p.on&&(p.walk||p.swing>0||p.no>0))return false;
 return true}
function frame(t){requestAnimationFrame(frame);
 if(t-last<15)return;const dt=Math.min(.05,(t-last)/1000);last=t;if(started)update(dt);
 // Falling weather needs only 30 frames a second when nothing else moves.
 if(idle()&&t-shownAt<(!calm&&G.wx.k!='clear'?30:80))return;shownAt=t;draw()}
function boot(d){let s=d?.G;if(!valid(s))try{s=JSON.parse(localStorage.getItem(KEY))}catch{}load(s);if(d?.started)start();if(typeof d?.typed=='string')$('code').value=d.typed;
 requestAnimationFrame(frame);if(d?.net?.role&&/^[A-Z]{4}$/.test(d.net.code))online(d.net.role,d.net.code);
 const m=/^#([a-z]{4})$/i.exec(location.hash);if(m&&!d?.net?.role){$('code').value=m[1].toUpperCase();$('online').click()}}
addEventListener('visibilitychange',()=>{if(document.hidden&&G)save()});
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({G:net.home?JSON.parse(net.home):G,started,typed:$('code').value,net:{role:net.role,code:net.code}}));
// The network script loads after this one.
addEventListener('DOMContentLoaded',()=>hot?.ready?hot.ready(boot):boot(hot?.data));
