// ---------- online ----------
// The host's browser owns the island. Guests move themselves and send the host short actions.
// Things that change often go as bytes, and only when they changed; everything else is JSON, sent once.
//   host to guests   1 tiles: [index u16, value u16]...   2 clock: u16   3 positions   4 heights: [index u16, wall | roof<<3]...
//                    text: w world, s stats, e event, b memory book
//   guest to host    1 moved: [flags, x u16, y u16]      2 action: [kind, flags, x u16, y u16, a, b]
//                    text: a note, a house's name, a pet's name or a tune (through the Room, which stamps who wrote it)
// Emotes, the games in the buildings (quiz answers, dance scores, arm-wrestling presses) are short actions too; the island's device
// tells everyone what happens as events: emo, quiz, dance, arm0, arm, gameoff.
// Flags: direction (2 bits), walking 4, swinging 8, and the pose (sitting 1, lying 2, fishing 3, dancing 4, at the piano 5, driving 6 to 9) times 16,
// and 128 while flying a kite. A kite only flies on foot (pose 0), so 128 with pose bits 1 to 7 means poses 8 to 14: a motorbike, a scooter, riding along.
const net={role:null,code:'',slot:0,home:null,ws:null,tries:0,hop:0,clock:0,tiles:null,stats:'',motion:'',order:null,timer:null,ping:0,ready:false,want:null};
const myId=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>(b%36).toString(36)).join('');
const HZ=12,Q=32; // updates a second, and position steps per pixel
const FKIND=['smudge','moth','scribble','boss'],AKIND=['h','p','b','e','r','a','v','k','c','m'],OUT=['calm','shoo','faint'];
$('netabout').textContent='Up to four people can share an island, one on each device. No account needed: host an island and send your friends the link.';

const num=(v,a,b)=>typeof v=='number'&&v>=a&&v<=b;
const say=o=>{if(net.ws?.readyState==1)net.ws.send(typeof o=='string'?o:o instanceof Uint8Array?o:JSON.stringify(o))};
const guests=()=>{for(let i=0;i<4;i++)if(i!=mine[0]&&G.p[i].on)return true;return false};
function tell(...e){if(net.role=='host'&&guests())say({k:'e',e})}
const flags=p=>{const q=p.pose|0;return p.dir|(p.walk?4:0)|(p.swing>0?8:0)|(q>=8?(q-7)<<4|128:q<<4|(p.kite&&!q?128:0))};
const unflag=(p,f)=>{const q=f>>4&7;if(f&128&&q){p.pose=q+7;p.kite=false}else{p.pose=q;p.kite=!!(f&128)}};
function send(kind,p,a=0,b=0){ // b for 'r' is an outcome name, for the rest a number
 const d=new DataView(new ArrayBuffer(9));d.setUint8(0,2);d.setUint8(1,AKIND.indexOf(kind));d.setUint8(2,p.dir);d.setUint16(3,p.x*Q);d.setUint16(5,p.y*Q);
 d.setUint8(7,a);d.setUint8(8,kind=='r'?OUT.indexOf(b):b);say(new Uint8Array(d.buffer))}
function status(t){$('netmsg').textContent=t}
const LET='ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(4)),b=>LET[b%24]).join('');
function myCode(renew){let c;try{c=localStorage.getItem(KEY+'-code')}catch{}if(renew||!/^[A-Z]{4}$/.test(c||'')){c=newCode();try{localStorage.setItem(KEY+'-code',c)}catch{}}return c}
const link=()=>location.origin+location.pathname+'#'+net.code;

function online(role,code,again){
 if(net.ws&&!again)return;
 net.want={role,code};if(!again){net.tries=0;status('Connecting...')}
 let ws;try{ws=new WebSocket((location.protocol=='https:'?'wss://':'ws://')+location.host+'/ws/'+code+'?role='+role+'&id='+myId)}catch{status('Could not connect.');return}
 ws.binaryType='arraybuffer';net.ws=ws;
 ws.onmessage=e=>{if(net.ws==ws)receive(e.data)};
 ws.onclose=e=>{if(net.ws!=ws)return;net.ws=null;net.ready=false;
  if(e.code==4409){ // code taken: someone else's island, or ours with a friend now running it
   if(net.role){online('guest',code,true);return}
   online('host',myCode(true),true);return}
  const why={4404:'Nobody is hosting island '+code+' right now.',4403:'Island '+code+' is full.'}[e.code];
  if(why&&!net.role){status(why);return}
  if(net.want&&net.tries++<7){status('Connection lost. Trying again...');hint('Connection lost. Trying again...');
   setTimeout(()=>{if(net.want&&!net.ws)online(net.role||role,code,true)},Math.min(8000,400*2**net.tries));return}
  if(net.role){leave();showTalk('Online','The connection ended. You are back on your own island.')}else status('Could not connect. Please try again.')};
}
function leave(){
 const ws=net.ws,h=net.home;net.want=null;net.ws=null;try{ws?.close(1000)}catch{}
 net.timer?.terminate();const played=net.role;
 Object.assign(net,{role:null,home:null,ready:false,timer:null});mine=[0,1];down[0]=[];down[1]=[];B=null;closeSay();
 if(played){if(h){let s=null;try{s=JSON.parse(h)}catch{}load(s);holAt=-1}else{for(const i of[1,2,3])G.p[i].on=false;for(const f of foes)if(f.by>0)f.by=-1}}
 $('chatlog').replaceChildren();$('chatin').value='';
 hands=[];asks=[];askIn={};closePick();if(typeof voiceReset=='function')voiceReset();
 hud();netUI();status('');
}
function netUI(){const on=!!net.role;$('chat').hidden=!on;if(typeof micUI=='function')micUI();$('host').hidden=$('joinform').hidden=on;$('leave').hidden=$('invite').hidden=!on;
 if(on)status(net.role=='guest'?'You are visiting island '+net.code+'.':'Your code is '+net.code+'. Send friends the link, or have them type the code.')}
$('online').onclick=$('goonline').onclick=()=>{netUI();if(!net.role)status('');$('net').showModal()};
$('host').onclick=()=>online('host',myCode());
$('joinform').onsubmit=e=>{e.preventDefault();const c=$('code').value.trim().toUpperCase();/^[A-Z]{4}$/.test(c)?online('guest',c):status('A code is four letters.')};
$('leave').onclick=()=>{leave();$('net').close()};$('netclose').onclick=()=>$('net').close();
$('invite').onclick=async()=>{try{await navigator.clipboard.writeText(link());status('Link copied. Send it to your friends.')}catch{status('Send your friends this link: '+link())}};

// ---------- chat ----------
// Lines go through the Room, which stamps who said them and sends them to everyone, us too.
// Text is only ever shown with textContent, so a message cannot add anything to the page.
let chatAt=0;
function addChat(slot,text){
 const log=$('chatlog'),li=document.createElement('li'),who=document.createElement('b');
 who.textContent=slot==net.slot?'You':'Player '+(slot+1);who.style.color=PC[slot];
 li.append(who,text);
 const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<8;
 log.append(li);while(log.children.length>50)log.firstChild.remove();
 if(atEnd||slot==net.slot)log.scrollTop=log.scrollHeight;
 if(slot!=net.slot)beep(660,.05);
}
$('chatform').onsubmit=e=>{e.preventDefault();const box=$('chatin'),t=box.value.trim();
 if(!t){box.blur();return}
 if(net.ws?.readyState!=1){hint('Not connected. Wait a moment and try again.');return}
 if(performance.now()-chatAt<650)return;chatAt=performance.now();
 say({k:'chat',t:t.slice(0,120)});box.value=''}; // stay in the chat bar: Escape or a click on the game goes back
$('chatin').onfocus=()=>{down[0]=[];down[1]=[]};
$('chatin').onkeydown=e=>{if(e.key=='Escape'){e.preventDefault();e.target.blur()}};
// The game picture cannot take focus, so clicking or tapping it leaves the chat bar by hand.
$('stage').addEventListener('pointerdown',()=>{if(document.activeElement==$('chatin'))$('chatin').blur()});
// Enter or T opens the chat. Enter on a button still presses the button.
addEventListener('keydown',e=>{if(!net.role||e.repeat||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]')||e.target.matches?.('input,textarea,select'))return;
 if(e.code=='KeyT'||e.key=='Enter'&&!e.target.matches?.('button,a')){e.preventDefault();$('chatin').focus()}});

function became(role,slot){
 const first=!net.role;net.role=role;net.slot=slot;net.code=net.want.code;net.tries=0;net.ready=role=='host';
 if(first&&role=='guest')net.home=JSON.stringify(G);
 mine=[slot];down[0]=[];down[1]=[];
 if(!net.timer){try{net.timer=new Worker('timer.js');net.timer.onmessage=()=>{if(document.hidden&&started&&net.role){update(.05);update(.05)}}}catch{}}
 start();if(role=='guest'&&$('net').open)$('net').close();
}
// This device takes over an island whose host left.
function promote(left,here){
 net.role='host';net.ready=true;G.p.forEach((p,i)=>{p.on=i==net.slot||here.includes(i);p.tx=p.x;p.ty=p.y});
 rooms(true);for(const f of foes){if(!here.includes(f.by))f.by=-1;f.wait=2;foeId=Math.max(foeId,f.id+1)}
 for(const f of G.pals)f.wait=1;hp={};net.tiles=null;recolour();sendWorld();talk('Online','Player '+(left+1)+' left. The island carries on.');hud();netUI();
}
const statsNow=()=>({inv:RES.map(k=>G.inv[k]),day:G.day,won:G.won,step:G.step,hv:G.harvest,fed:G.fed,on:G.p.map(p=>p.on?1:0),
 fo:foes.map(f=>[f.id,FKIND.indexOf(f.kind),f.by]),fk:folk.map(f=>[f.kind,f.base]),pl:G.pals.map(f=>f.kind),tw:town.map(f=>[f.id,f.k,f.sit>=0?f.sit:-1,f.bi>=0?f.bi:-1]),us:G.us,bn:band,kd:G.kids.map(k=>[k.id,k.nm,k.a,k.b,Math.round(k.d*1000)/1000,k.s,k.f,k.st?[k.st[0]|0,k.st[1]|0]:0,k.ho?[k.ho[0],k.ho[1]]:0,k.aw?1:0,Number.isInteger(k.fe)?k.fe:-1]),mu:museumBits(),born:G.born,
 wx:WXK.indexOf(G.wx.k),lv:G.love,hd:hands,
 lvl:G.lvl,top:G.top,bt:G.beat,td:G.tired,sl:G.sleep,bo:G.boat?[G.boat.x|0,G.boat.y|0,...G.boat.by]:null,
 ml:G.meal,pc:G.peace?1:0,po:G.pals.map(f=>f.own>=0?f.own:-1),nt:G.notes,th:G.things,ma:G.mail,rq:G.req,pn:G.pals.map(f=>f.nm||''),pz:G.pals.map(f=>f.nap?1:0),ve:(G.veh||[]).map(v=>[v.k,v.x|0,v.y|0,v.d,v.c,v.by]),bd:(G.bld||[]).map(b=>[b.k,b.x,b.y,b.d|0]),bi:G.p.map(p=>p.bi>=0?p.bi:-1),tl:G.tools|0,pt:G.paint,pd:G.prod,gl:G.glint,fm:G.farm,gt:G.got,bs:G.bus?1:0,pq:G.plane?1:0,of:G.fit,wr:G.wr,cn:G.cnt,ac:G.ach,jb:G.jobs});
// A wall's height and the roof over a tile, in one byte.
const hbyte=i=>(G.h[i]|0)|(G.rf[i]|0)<<3|(G.rf[i]?G.rs[i]|0:0)<<6;
function setHeight(i,v){if(!num(v,0,255)||!Number.isInteger(v))return;const h=v&7,r=v>>3&7;if(h<=MAXH&&r<=MAXH){G.h[i]=h;G.rf[i]=r;G.rs[i]=v>>6;roofVer++}}
// The whole map goes out as base64 text: two bytes a tile, so a big island still fits in one message.
const b64=a=>{let s='';for(let i=0;i<a.length;i+=4096)s+=String.fromCharCode(...a.subarray(i,i+4096));return btoa(s)};
const unb64=v=>{if(typeof v!='string')return null;try{const t=atob(v);return Uint8Array.from(t,c=>c.charCodeAt(0))}catch{return null}};
const twoBytes=a=>{const b=new Uint8Array(a.length*2);a.forEach((c,i)=>{b[i*2]=c>>8;b[i*2+1]=c&255});return b};
function sendWorld(){net.tiles=Uint16Array.from({length:N},(_,i)=>code(i));net.book=G.book.length+':'+(G.book.at(-1)?.[2]||'');net.hts=Uint8Array.from({length:N},(_,i)=>hbyte(i));const s=statsNow();net.stats=JSON.stringify(s);
 say({k:'w',tiles:b64(twoBytes(net.tiles)),hts:b64(net.hts),t:G.t,...s});say({k:'b',b:G.book});net.motion='';net.clock=0}

function receive(d){
 if(typeof d!='string'){const v=new DataView(d);net.role=='host'?fromGuest(v):net.role=='guest'&&fromHost(v);return}
 if(d=='P')return;let m;try{m=JSON.parse(d)}catch{return}
 if(m.k=='hi'&&num(m.slot,0,3)){const back=net.role;became(m.host?'host':'guest',m.slot);
  if(m.host){G.p.forEach((p,i)=>{const on=i==m.slot||(back&&m.here.includes(i));if(on&&!p.on)home(p);p.on=on});
   if(!back&&m.slot==0){for(const i of[1,2,3])G.p[i].on=false}
   net.tiles=null;if(guests())sendWorld();save()}
  if(typeof voiceHello=='function')voiceHello(m.mics);
  hud();netUI();return}
 if(m.k=='mic'){if(num(m.s,0,3)&&typeof voiceMic=='function')voiceMic(m.s,!!m.on);return}
 if(m.k=='rtc'){if(num(m.s,0,3)&&m.d&&typeof m.d=='object'&&typeof voiceSignal=='function')voiceSignal(m.s,m.d);return}
 if(m.k=='promote'){if(net.ready)promote(m.left|0,Array.isArray(m.here)?m.here:[]);else leave();return}
 if(m.k=='chat'){if(num(m.s,0,3)&&typeof m.t=='string')addChat(m.s,m.t.slice(0,240));return}
 if(net.role=='host'){
  if(m.k=='join'&&num(m.slot,0,3)&&m.slot!=net.slot){const p=G.p[m.slot],was=p.on;p.on=true;if(!was){home(p);p.tx=p.x;p.ty=p.y;tune([330,494])}
   sendWorld();if(!was)talk('Online','Player '+(m.slot+1)+' is here.');hud()}
  if(m.k=='note'&&num(m.s,0,3)&&G.p[m.s].on&&num(m.i,0,N-1)&&Number.isInteger(m.i)&&typeof m.t=='string')gotText(num(m.f,0,4)?m.f|0:0,m.s,m.i,m.t);
  if(m.k=='left'&&num(m.slot,0,3)&&m.slot!=net.slot){dropFromBoat(m.slot);G.p[m.slot].on=false;for(const f of foes)if(f.by==m.slot)f.by=-1;talk('Online','Player '+(m.slot+1)+' left.');hud()}
  return}
 if(net.role!='guest')return;
 const wt=m.k=='w'?unb64(m.tiles):null,wh=m.k=='w'?unb64(m.hts):null;
 if(wt&&wt.length==N*2){const first=!net.ready||m.lvl!==G.lvl;for(let i=0;i<N;i++)setTile(i,wt[i*2]<<8|wt[i*2+1]);if(wh&&wh.length==N)wh.forEach((v,i)=>setHeight(i,v));G.t=num(m.t,0,DAY)?m.t:0;if(first){foes=[];folk=[];G.pals=[];town=[];hp={};B=null}
  readStats(m);recolour();if(first){for(let i=0;i<N;i++)tint[i]=goal[i];repaintAll();net.fresh=true}net.ready=true;hud()}
 if(!net.ready)return;
 if(m.k=='s'){const n=folk.map(f=>f.base).join()+G.won;readStats(m);if(folk.map(f=>f.base).join()+G.won!=n)recolour();hud()}
 if(m.k=='e'&&Array.isArray(m.e)){const e=m.e;
  if(e[0]=='say'&&(e[3]<0||e[3]==net.slot))showTalk(String(e[1]).slice(0,40),String(e[2]).slice(0,240));
  if(e[0]=='pop'&&num(e[1],0,N-1)&&RES.includes(e[2])){showPop(e[1],e[2],Math.min(8,e[3]|0));beep(330,.06)}
  if(e[0]=='chip'&&num(e[1],0,N-1)&&Object.hasOwn(P,e[2]))chips(e[1],e[2]);
  if(e[0]=='end')ending();
  if(e[0]=='ask'&&num(e[1],0,3)&&e[2]==net.slot&&(num(e[3],0,2)||e[3]==5||e[3]==8||e[3]==10))askIn[net.slot]={from:e[1],kind:e[3],t:now};
  if(e[0]=='love'&&num(e[1],0,3)&&num(e[2],0,3)&&e[1]!=e[2]&&num(e[3],0,18))showLove(e[1],e[2],e[3],Math.min(9,e[4]|0));
  if(e[0]=='pet'&&num(e[1],0,W*T)&&num(e[2],0,H*T))petHearts(e[1],e[2]);
  if(e[0]=='steam'&&num(e[1],0,N-1))steam(e[1]);
  if(e[0]=='piano'&&num(e[1],0,3)&&e[1]!=net.slot&&num(e[2],0,75))pianoNote(e[1],e[2]|0);
  funEvent(e)}
 if(m.k=='b'&&Array.isArray(m.b)){G.book=okBook(m.b);if($('book').open)showBook()}
}
// Everything from the network is checked before use: it is another person's data.
function setTile(i,c){const L=CODES.length;if(!num(c,0,L*63-1)||!Number.isInteger(c))return;const o=c%L,g=(c-o)/L,f=g/3|0;G.o[i]=o?CODES[o]:'';G.g[i]=g%3;G.fl[i]=f>=10?1:f;if(f>=10)G.mb[i]=f-9;else delete G.mb[i]}
function readStats(m){
 // Twelve of most things is plenty; villagers are one per room, so the island itself is their limit.
 const arr=(v,n=12)=>Array.isArray(v)?v.slice(0,n):[],keep=(list,test,make)=>list.find(test)||make();
 RES.forEach((k,n)=>G.inv[k]=Math.max(0,m.inv?.[n]|0));G.day=m.day|0;G.won=!!m.won;G.step=Math.max(0,Math.min(4,m.step|0));G.harvest=m.hv|0;
 G.fed={};for(const k in FOLK)if(num(m.fed?.[k],0,1e6))G.fed[k]=m.fed[k];
 G.p.forEach((p,i)=>{const on=!!m.on?.[i];if(on&&!p.on)p.jump=true;p.on=on});
 foes=arr(m.fo).filter(e=>Array.isArray(e)&&FKIND[e[1]]).map(e=>{const f=keep(foes,f=>f.id==e[0],()=>({id:e[0]|0,x:-20,y:-20,jump:true}));f.kind=FKIND[e[1]];f.by=B&&B.id==f.id?net.slot:e[2]|0;return f});
 const oldF=folk,oldP=G.pals;
 folk=arr(m.fk,N).filter(e=>Array.isArray(e)&&Object.hasOwn(FOLK,e[0])&&num(e[1],0,N-1)).map(e=>keep(oldF,f=>f.base==e[1]&&f.kind==e[0],()=>({kind:e[0],base:e[1],home:e[1],open:[e[1]],n:0,wait:1,x:cx8(e[1]),y:cy8(e[1]),jump:true})));
 town=arr(m.tw).filter(e=>Array.isArray(e)&&TOWNSFOLK[e[1]]).map(e=>{const f=keep(town,f=>f.id==e[0],()=>({id:e[0]|0,x:-20,y:-20,jump:true,n:0,dir:0}));f.k=e[1]|0;f.sit=num(e[2],0,N-1)?e[2]|0:-1;const bi=num(e[3],0,BLD.length-1)?e[3]|0:-1;if(bi!=f.bi)f.vn=null;f.bi=bi;return f});G.us=okUs(m.us);band={};if(m.bn&&typeof m.bn=='object'&&!Array.isArray(m.bn))for(const k in m.bn)if(hasBand(+k)&&num(m.bn[k],0,GENRES.length-1))band[k]=m.bn[k]|0;{const old=G.kids||[];G.kids=okKids(arr(m.kd).filter(Array.isArray).map(e=>({id:e[0],nm:e[1],a:e[2],b:e[3],d:e[4],s:e[5],f:e[6],st:Array.isArray(e[7])?e[7]:null,ho:Array.isArray(e[8])?e[8]:null,aw:e[9]==1,fe:e[10]}))).map(k=>{const o=old.find(q=>q.id==k.id);if(o){k.x=o.x;k.y=o.y;k.dir=o.dir;k.spot=o.spot;k.napT=o.napT;k.sn=o.sn}return k})}G.mu=num(m.mu,0,255)?m.mu|0:0;if(typeof m.born=='string'&&/^\d{4}-\d\d-\d\d$/.test(m.born)&&m.born!=G.born){G.born=m.born;holAt=-1} // the island's birthday is the host's island's
 G.pals=arr(m.pl).filter(k=>FKIND.includes(k)).map((k,n)=>oldP[n]?.kind==k?oldP[n]:{kind:k,x:-20,y:-20,wait:1,jump:true});
 G.pals.forEach((f,n)=>f.own=num(m.po?.[n],0,3)?m.po[n]|0:-1);
 G.meal=Math.max(0,Math.min(MEAL_MAX,m.ml|0));G.peace=!!m.pc;peaceUI();G.notes=okNotes(m.nt);G.things=okThings(m.th);G.mail=m.ma|0;G.req=okReq(m.rq);
 G.pals.forEach((f,n)=>{f.nm=typeof m.pn?.[n]=='string'?clean(m.pn[n],PET_NAME):'';f.nap=!!m.pz?.[n]});
 G.bld=okBld(m.bd);if(Array.isArray(m.bi))m.bi.slice(0,4).forEach((v,i)=>{if(!mine.includes(i)&&G.p[i])G.p[i].bi=Number.isInteger(v)&&BLD[v]?v:-1});G.veh=okVeh(m.ve,true);for(const w of mine){const p=G.p[w];if(p&&driving(p)&&G.veh[p.veh])G.veh[p.veh].by=w}parkedNow();
 G.tools=num(m.tl,0,7)?m.tl|0:0;G.paint=okPaint(m.pt);G.prod=okProd(m.pd);G.glint=okGlint(m.gl);G.farm=okFarm(m.fm);G.got=okGot(m.gt);G.bus=!!m.bs;G.plane=!!m.pq;G.fit=okFit(m.of);G.wr=num(m.wr,0,127)?m.wr|1:1;G.cnt=okCnt(m.cn);achNote(okAch(m.ac));jobsGot(m.jb);
 G.wx={k:WXK[m.wx]||'clear',t:0};
 G.love={};if(m.lv&&typeof m.lv=='object')for(const k in m.lv)if(/^[0-3]-[0-3]$/.test(k)&&num(m.lv[k],0,1e6))G.love[k]=m.lv[k]|0;
 // The level: a new one paints its own colours, and everyone lands next to the plane.
 if(num(m.lvl,0,LAST)&&Number.isInteger(m.lvl)&&m.lvl!=G.lvl){G.lvl=m.lvl;setLevel(m.lvl);camSnap=true;for(const p of G.p)p.jump=true;net.fresh=true}
 G.top=num(m.top,0,LAST)?m.top|0:0;
 G.sleep=arr(m.sl).filter(z=>Array.isArray(z)&&num(z[0],0,3)&&num(z[1],0,3)&&z[0]!=z[1]&&num(z[2],0,N-1)&&bedLike(G.o[z[2]])).slice(0,2).map(z=>[z[0]|0,z[1]|0,z[2]|0,num(z[3],0,PILLOW_STEPS)?z[3]|0:0,num(z[4],0,4095)?z[4]|0:-1]);G.beat=slots(m.bt);G.tired=slots(m.td);
 if(Array.isArray(m.bo)&&num(m.bo[0],0,W*T)&&num(m.bo[1],0,H*T)){const by=slots(m.bo.slice(2,6));G.boat=G.boat||{};G.boat.x=m.bo[0];G.boat.y=m.bo[1];G.boat.by=by}
 hands=arr(m.hd).filter(h=>Array.isArray(h)&&num(h[0],0,3)&&num(h[1],0,3)&&h[0]!=h[1]).map(h=>[h[0]|0,h[1]|0]);
}
const moveTo=(f,x,y)=>{f.tx=x;f.ty=y;if(f.jump){f.x=x;f.y=y;f.jump=false}};
function fromHost(v){
 if(!net.ready||!v.byteLength)return;const op=v.getUint8(0);
 if(op==1){for(let k=1;k+3<v.byteLength;k+=4){const i=v.getUint16(k);if(i<N)setTile(i,v.getUint16(k+2))}recolour();hud()}
 if(op==4){for(let k=1;k+2<v.byteLength;k+=3){const i=v.getUint16(k);if(i<N)setHeight(i,v.getUint8(k+2))}}
 if(op==2&&v.byteLength==3)G.t=Math.min(DAY-.01,v.getUint16(1)/100);
 if(op==3){let k=1;const left=n=>k+n<=v.byteLength,xy=f=>{moveTo(f,Math.min(W*T,v.getUint16(k)/Q),Math.min(H*T,v.getUint16(k+2)/Q));k+=4};
  for(let i=0;i<4;i++){const p=G.p[i];if(!p.on)continue;if(!left(5))return;const f=v.getUint8(k++);
   if(i==net.slot&&!net.fresh){k+=4;continue}if(net.fresh)p.jump=true;fromNet(p,v.getUint16(k)/Q,v.getUint16(k+2)/Q,p.jump);p.jump=false;k+=4;p.dir=f&3;p.walk=!!(f&4)&&i!=net.slot;if(f&8)p.swing=.1;unflag(p,f)}
  net.fresh=false;
  for(const list of[foes,folk,G.pals,town])for(const f of list){if(!left(4))return;xy(f)}}
}
function fromGuest(v){
 if(v.byteLength<7)return;const s=v.getUint8(0),p=G.p[s];if(!p?.on||s==net.slot)return;
 const op=v.getUint8(1);
 if(op==1&&v.byteLength==7){const f=v.getUint8(2);fromNet(p,v.getUint16(3)/Q,v.getUint16(5)/Q);p.dir=f&3;p.walk=!!(f&4);if(f&8)p.swing=.1;unflag(p,f)}
 if(op==2&&v.byteLength==10){const kind=AKIND[v.getUint8(2)],a=v.getUint8(8),b=v.getUint8(9);
  p.dir=v.getUint8(3)&3;p.x=p.tx=Math.min(W*T,v.getUint16(4)/Q);p.y=p.ty=Math.min(H*T,v.getUint16(6)/Q);
  if(kind=='h')hit(p,s);
  if(kind=='p'&&ITEMS[a]){p.it=a;place(p,ITEMS[a].id=='r'?b&3:GROUPS[ITEMS[a].id]?b%GROUPS[ITEMS[a].id].list.length:ITEMS[a].id=='W'?b%BLD.length:undefined)}
  if(kind=='b'){const f=foes.find(f=>f.id==a);if(f&&f.by<0)f.by=s}
  if(kind=='e'&&G.inv.food>0){G.inv.food--;hud()}
  if(kind=='r'&&OUT[b])resolve(a,s,OUT[b]);
  if(kind=='a'&&(a==7?b<3:(a<=6||a==8||a==9)&&b<=3))loveAct(s,a,b);
  if(kind=='c')cozy(s,a,b);
  if(kind=='v')a==255?callPlane(s):fly(s,a);
  if(kind=='m')phoneSay(s,a);
  if(kind=='k'&&a>=1&&a<=3&&b<=1)boatAct(s,a,b)}
}
// Room for everyone's position: 4 bytes each (villagers included, however many rooms there are), and 5 a player.
const buf=new DataView(new ArrayBuffer(4*N+64));
function netTick(dt){
 if(typeof voiceTick=='function')voiceTick(dt);
 if(!net.role)return;
 if((net.ping-=dt)<=0){net.ping=10;say('p')}
 if(net.role=='guest')G.t=Math.min(DAY-.01,G.t+dt*clockRate());
 if((net.hop-=dt)>0||net.ws?.readyState!=1||!net.ready)return;net.hop=1/HZ;
 let k=0;const u8=v=>buf.setUint8(k++,v),xy=f=>{const[x,y]=toNet(f);buf.setUint16(k,Math.max(0,x*Q));buf.setUint16(k+2,Math.max(0,y*Q));k+=4};
 // Send bytes only if they differ from the last ones.
 const flush=()=>{let s='';for(let i=0;i<k;i++)s+=String.fromCharCode(buf.getUint8(i));if(s!=net.motion){net.motion=s;say(new Uint8Array(buf.buffer,0,k).slice())}};
 if(net.role=='guest'){const p=G.p[net.slot];u8(1);u8(flags(p));xy(p);flush();return}
 if(!guests())return;
 if(!net.tiles){sendWorld();return}
 const s=statsNow(),j=JSON.stringify(s);
 const ch=[];for(let i=0;i<N;i++){const c=code(i);if(c!=net.tiles[i]){net.tiles[i]=c;ch.push(i>>8,i&255,c>>8,c&255)}}
 if(ch.length)say(Uint8Array.from([1,...ch]));
 const hc=[];for(let i=0;i<N;i++){const v=hbyte(i);if(v!=net.hts[i]){net.hts[i]=v;hc.push(i>>8,i&255,v)}}
 if(hc.length)say(Uint8Array.from([4,...hc]));
 if(j!=net.stats){net.stats=j;net.motion='';say({k:'s',...s})}
 const bk=G.book.length+':'+(G.book.at(-1)?.[2]||'');if(bk!=net.book){net.book=bk;say({k:'b',b:G.book})}
 if((net.clock-=1/HZ)<=0){net.clock=5;u8(2);buf.setUint16(1,G.t*100);say(new Uint8Array(buf.buffer,0,3).slice());k=0}
 u8(3);for(const p of G.p)if(p.on){u8(flags(p));xy(p)}
 for(const list of[foes,folk,G.pals,town])for(const f of list)xy(f);flush();
}
