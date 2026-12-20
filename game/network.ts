import {controls,hero,initial,remove,clamp,type Look,type Input,type State} from './sim'
export type Ticket={code:string,id:string,token:string}
async function call(body:object,keepalive=false){
 const r=await fetch('/api/room',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'},keepalive,signal:AbortSignal.timeout(15000)})
 const result=await r.json() as Ticket & {error?:string,guests:Array<{id:string,offer:string,input:string}>,snapshot:string,answer:string}
 if(result.error)throw new RoomError(result.error)
 return result
}
class RoomError extends Error{}
export async function enter(op:'create'|'join',code:string):Promise<Ticket>{return call({op,code})}
export function leave(ticket:Ticket){void call({...ticket,op:'leave'},true).catch(()=>{})}
const encode=(obj:unknown)=>JSON.stringify(obj,(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
export class Session{
 state=initial()
 inputs=new Map<string,Input>()
 id:string
 host:boolean
 closed=false
 private peers=new Map<string,RTCPeerConnection>()
 private channels=new Map<string,RTCDataChannel>()
 private answers:Record<string,string>={}
 private offer=''
 private last=0
 private heard=Date.now()
 private lastFrame=0
 private seq=0
 private received=new Map<string,number>()
 private live=new Map<string,number>()
 constructor(public look:Look,public input:Input,public ticket:Ticket|null,public exit:(reason:string)=>void){
  this.id=ticket?.id||'host'
  this.host=this.id==='host'
  if(this.host){this.state.players.push(hero(this.id,look));this.inputs.set(this.id,input)}
  if(ticket){
   if(!this.host)void this.link('host')
   void this.poll()
  }
 }
 close(){
  if(this.closed)return
  this.closed=true
  for(const p of this.peers.values())p.close()
  if(this.ticket)leave(this.ticket)
 }
 private accept(id:string,msg:string){
  try{
   const data=JSON.parse(msg)
   if(!this.host){
    if(data.time>this.state.time&&data.players.some((p:{id:string})=>p.id===this.id)){
     this.state=data;this.lastFrame=Date.now()
    }
    return
   }
   if(!Number.isSafeInteger(data.seq)||data.seq<=(this.received.get(id)??-1))return
   const c=controls(),l=data.look
   for(const k of Object.keys(c) as (keyof Input)[]){
    if(k==='swing'||k==='brake'){c[k]=!!data.input[k];continue}
    if((k==='car'||k==='aim')&&data.input.aim===undefined)continue
    const v=data.input[k]; if(!Number.isFinite(v))return
    c[k]=clamp(v,-1e7,1e7)
   }
   if(!this.inputs.has(id)){
    if(this.state.players.length>=4||!/^#[0-9a-f]{6}$/i.test(l.color))return
    const look={name:String(l.name).slice(0,16),power:[0,1,2].includes(l.power)?l.power:0,color:l.color,pattern:Number(l.pattern===1),mask:Number(l.mask===1),glow:!!l.glow}
    this.state.players.push(hero(id,look,this.state.players.length))
   }
   this.received.set(id,data.seq);this.inputs.set(id,c)
  }catch{/* Ignore incomplete packets. */}
 }
 private async link(id:string,remote?:string){
  if(!window.RTCPeerConnection)return
  try{
   const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
   this.peers.set(id,pc)
   const setup=(ch:RTCDataChannel)=>{
    this.channels.set(id,ch)
    ch.onmessage=e=>{this.live.set(id,Date.now());this.accept(id,e.data)}
   }
   if(remote){
    pc.ondatachannel=e=>setup(e.channel)
    await pc.setRemoteDescription(JSON.parse(remote))
   }else setup(pc.createDataChannel('sky',{ordered:false,maxRetransmits:0}))
   await pc.setLocalDescription(remote?await pc.createAnswer():await pc.createOffer())
   if(pc.iceGatheringState!=='complete')await new Promise<void>(done=>{
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
    setTimeout(done,2400)
   })
   const description=JSON.stringify(pc.localDescription)
   if(remote)this.answers[id]=description
   else this.offer=description
  }catch{/* Relay stays active on networks without WebRTC. */}
 }
 private packet(){return encode({look:this.look,input:this.input,seq:++this.seq})}
 send(now:number){
  if(!this.ticket||now-this.last<48)return
  this.last=now
  const data=this.host?encode(this.state):this.packet()
  for(const ch of this.channels.values())if(ch.readyState==='open'&&ch.bufferedAmount<64000)ch.send(data)
 }
 private direct(id:string){return this.channels.get(id)?.readyState==='open'&&Date.now()-(this.live.get(id)||0)<1400}
 private async poll(){
  if(this.closed)return
  let wait=100
  try{
   if(this.host){
    const relay=Array.from(this.inputs.keys()).some(id=>id!=='host'&&!this.direct(id))
    const answers={...this.answers}
    const {guests}=await call({...this.ticket,op:'host',answers,snapshot:relay?encode(this.state):null})
    for(const id in answers)delete this.answers[id]
    const connected=new Set<string>()
    for(const g of guests){
     connected.add(g.id)
     if(g.input)this.accept(g.id,g.input)
     if(g.offer&&!this.peers.has(g.id))void this.link(g.id,g.offer)
    }
    for(const id of this.inputs.keys())if(id!=='host'&&!connected.has(id)){
     remove(this.state,id);this.inputs.delete(id);this.peers.get(id)?.close();this.peers.delete(id);this.channels.delete(id)
    }
    wait=relay?48:1100
   }else{
    const relay=!this.direct('host')
    const result=await call({...this.ticket,op:'guest',offer:this.offer||null,input:relay?this.packet():null})
    if(result.snapshot)this.accept('host',result.snapshot)
    const pc=this.peers.get('host')
    if(result.answer&&pc?.signalingState==='have-local-offer')void pc.setRemoteDescription(JSON.parse(result.answer)).catch(()=>{})
    wait=relay?52:2200
   }
   this.heard=Date.now()
  }catch(e){
   if(this.closed)return
   if(e instanceof RoomError||Date.now()-this.heard>45000){this.exit(e instanceof RoomError?e.message:'Connection lost. Please rejoin.');return}
   wait=900
  }
  if(!this.closed)setTimeout(()=>void this.poll(),wait)
 }
}
