// ---------- voice ----------
// Proximity voice chat. Two players hear each other only while both have their mic on,
// and louder the closer they stand. Sound goes straight between the two devices (WebRTC);
// the Room only passes along the short messages that set up each connection.
// The player with the lower number starts each connection, so two never start at once.
const voice={on:false,busy:false,stream:null,me:null,meTalk:false,mics:new Set(),peers:{},retry:{},fails:{},blocked:false};
const ICE=[{urls:'stun:stun.cloudflare.com:3478'}];
const NEAR=40,FAR=150;            // full volume up to NEAR pixels apart, silent from FAR
const TALK=.035;                  // how loud counts as talking, for the little sound marks

function micUI(){const b=$('mic');b.hidden=!net.role;b.textContent=voice.on?'Mic on':'Mic off';b.ariaPressed=String(voice.on)}
$('mic').onclick=e=>{e.currentTarget.blur();voice.on?micOff():micOn()};

async function micOn(){
 if(voice.busy||!net.role)return;
 if(!navigator.mediaDevices?.getUserMedia){hint('This browser cannot use a microphone here.');return}
 voice.busy=true;let stream;
 try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}
 catch{voice.busy=false;hint('The microphone is blocked. Allow it in the browser to talk.');return}
 voice.busy=false;
 if(!net.role){stream.getTracks().forEach(t=>t.stop());return}
 try{ac??=new AudioContext();await ac.resume()}catch{}
 voice.stream=stream;voice.on=true;voice.me=meter(ac.createMediaStreamSource(stream));
 voice.retry={};voice.fails={};
 say({k:'mic',on:true});micUI();
 hint('Mic on. You can hear the people close by who have their mic on too.');
}
function micOff(quiet){
 const was=voice.on;voice.on=false;
 voice.stream?.getTracks().forEach(t=>t.stop());voice.stream=null;voice.me=null;voice.meTalk=false;
 for(const s in voice.peers)dropPeer(+s);
 if(was&&!quiet){say({k:'mic',on:false});hint('Mic off. Nobody can hear you, and you cannot hear them.')}
 micUI();
}
// Leaving the online game ends voice too.
function voiceReset(){micOff(true);voice.mics.clear()}
// Who already has their mic on, as the Room says when we arrive.
function voiceHello(mics){
 voice.mics=new Set(Array.isArray(mics)?mics.filter(s=>num(s,0,3)&&s!=net.slot):[]);
 for(const s in voice.peers)dropPeer(+s);
 if(voice.on)say({k:'mic',on:true}); // the Room forgets us when we reconnect
}
function voiceMic(s,on){
 if(s==net.slot)return;
 if(on){if(voice.mics.has(s))dropPeer(s);voice.mics.add(s);delete voice.retry[s];delete voice.fails[s]}
 else{voice.mics.delete(s);dropPeer(s)}
}

const signal=(s,d)=>say({k:'rtc',to:s,d});
function meter(node){const an=ac.createAnalyser();an.fftSize=512;node.connect(an);return{an,buf:new Uint8Array(512)}}
function loudness(m){if(!m)return 0;m.an.getByteTimeDomainData(m.buf);let t=0;for(const v of m.buf)t+=(v-128)**2;return Math.sqrt(t/m.buf.length)/128}

// Voices play through a plain audio element, with its volume set by distance. Sending a call's sound
// through Web Audio instead comes out silent in some browsers, and it stops echo cancellation from
// working, so Web Audio here only listens, to show who is talking.
function playVoice(peer){
 if(!peer.el)return;
 peer.el.play().then(()=>{if(voice.blocked){voice.blocked=false;hint('Voices are on.')}}).catch(()=>{
  if(!voice.blocked){voice.blocked=true;hint('The browser held back the voices. Click or press a key to hear them.')}});
}
// After the browser blocks sound, the next click or key press lets it play.
const unblock=()=>{if(!voice.blocked)return;for(const s in voice.peers)playVoice(voice.peers[s])};
addEventListener('pointerdown',unblock,true);addEventListener('keydown',unblock,true);

function makePeer(s){
 const pc=new RTCPeerConnection({iceServers:ICE}),peer={pc,queue:[],el:null,m:null,talk:false,g:-1};
 voice.peers[s]=peer;
 for(const t of voice.stream.getTracks())pc.addTrack(t,voice.stream);
 pc.onicecandidate=e=>{if(e.candidate&&voice.peers[s]==peer)signal(s,{c:e.candidate.toJSON()})};
 pc.ontrack=e=>{
  if(peer.el)return;const st=e.streams[0]||new MediaStream([e.track]);
  const el=new Audio();el.autoplay=true;el.volume=0;el.srcObject=st;peer.el=el;playVoice(peer);
  try{peer.m=meter(ac.createMediaStreamSource(st))}catch{}
 };
 pc.onconnectionstatechange=()=>{
  if(voice.peers[s]!=peer)return;
  if(pc.connectionState=='connected'){voice.fails[s]=0;return}
  if(pc.connectionState=='failed'){dropPeer(s);const n=voice.fails[s]=(voice.fails[s]|0)+1;
   if(n==3)hint('Voice could not reach player '+(s+1)+'. One of your networks may be blocking it.');
   voice.retry[s]=now+Math.min(60,4*2**n)}
 };
 return peer;
}
async function offer(s,peer){
 try{const o=await peer.pc.createOffer();await peer.pc.setLocalDescription(o);
  if(voice.peers[s]==peer)signal(s,{sdp:{type:'offer',sdp:peer.pc.localDescription.sdp}})}catch{dropPeer(s)}
}
function dropPeer(s){
 const p=voice.peers[s];if(!p)return;delete voice.peers[s];
 try{p.pc.close()}catch{}
 if(p.el){p.el.pause();p.el.srcObject=null;p.el=null}
}
// Set-up messages from another player, passed on by the Room. Checked like everything else from the network.
async function voiceSignal(s,d){
 if(!voice.on||s==net.slot||!G.p[s]?.on)return;
 try{
  const sdp=d.sdp;
  if(sdp&&typeof sdp.sdp=='string'&&sdp.sdp.length<10000){
   if(sdp.type=='offer'&&s<net.slot){
    dropPeer(s);voice.mics.add(s);const peer=makePeer(s);
    await peer.pc.setRemoteDescription({type:'offer',sdp:sdp.sdp});await flushQueue(peer);
    const a=await peer.pc.createAnswer();await peer.pc.setLocalDescription(a);
    if(voice.peers[s]==peer)signal(s,{sdp:{type:'answer',sdp:peer.pc.localDescription.sdp}})}
   else if(sdp.type=='answer'&&s>net.slot){const peer=voice.peers[s];
    if(peer&&peer.pc.signalingState=='have-local-offer'){await peer.pc.setRemoteDescription({type:'answer',sdp:sdp.sdp});await flushQueue(peer)}}
   return}
  const c=d.c,peer=voice.peers[s];
  if(peer&&c&&typeof c.candidate=='string'&&c.candidate.length<1000){
   const cand={candidate:c.candidate,sdpMid:typeof c.sdpMid=='string'?c.sdpMid:null,sdpMLineIndex:num(c.sdpMLineIndex,0,9)?c.sdpMLineIndex:null};
   if(peer.pc.remoteDescription)await peer.pc.addIceCandidate(cand);else if(peer.queue.length<60)peer.queue.push(cand)}
 }catch{}
}
async function flushQueue(peer){for(const c of peer.queue.splice(0))try{await peer.pc.addIceCandidate(c)}catch{}}

// Each frame: connect to whoever should be connected, and set each voice's volume and side by distance.
function voiceTick(){
 if(!net.role){if(voice.on||voice.mics.size)voiceReset();return}
 for(let s=0;s<4;s++){if(s==net.slot)continue;
  const want=voice.on&&voice.mics.has(s)&&G.p[s].on,p=voice.peers[s];
  if(!want&&p)dropPeer(s);
  else if(want&&!p&&net.slot<s&&now>=(voice.retry[s]||0))offer(s,makePeer(s))}
 voice.meTalk=voice.on&&loudness(voice.me)>TALK;
 const me=G.p[net.slot];
 for(const s in voice.peers){const pr=voice.peers[s],p=G.p[s];if(!pr.el)continue;
  const d=hearGap(me,p),g=d<=NEAR?1:d>=FAR?0:1-(d-NEAR)/(FAR-NEAR);
  // Glide towards the new volume, so walking away fades out instead of stepping down.
  let v=pr.g<0?g*g:pr.g+(g*g-pr.g)*.25;if(Math.abs(v-g*g)<.01)v=g*g;if(Math.abs(v-pr.g)>.002){pr.g=v;pr.el.volume=Math.max(0,Math.min(1,v))}
  pr.talk=g>0&&loudness(pr.m)>TALK}
}
// Walls keep sound in: two in the same building hear each other by where they stand in the room,
// and nobody hears through a wall from outside or from another building.
function hearGap(a,b){const ia=inRoom(a),ib=inRoom(b);
 if(ia&&ib)return a.bi==b.bi&&a.bi>=0?Math.hypot(a.rx-b.rx,a.ry-b.ry):FAR;
 return ia||ib?FAR:Math.hypot(a.x-b.x,a.y-b.y)}
const voiceBusy=()=>voice.on&&(voice.meTalk||Object.values(voice.peers).some(p=>p.talk));

// A tiny mic over everyone with their mic on, and sound marks beside whoever is talking and can be heard.
function voiceDraw(){
 if(!net.role)return;
 for(let s=0;s<4;s++){const p=G.p[s];if(!p.on||underRoof(p)||inRoom(p))continue;
  const mine_=s==net.slot,on=mine_?voice.on:voice.mics.has(s);if(!on)continue;
  const talk=mine_?voice.meTalk:voice.peers[s]?.talk,x=Math.round(p.x),y=Math.round(p.y-24);
  cx.fillStyle=PC[s];cx.fillRect(x-1,y,3,4);cx.fillRect(x-2,y+3,1,1);cx.fillRect(x+2,y+3,1,1);cx.fillRect(x,y+5,1,1);
  if(talk){cx.fillStyle='#fbf6ea';cx.fillRect(x+5,y+1,1,3);cx.fillRect(x+7,y,1,5);cx.fillRect(x-5,y+1,1,3);cx.fillRect(x-7,y,1,5)}}
}
