import type {Hero,Input,State} from './sim'

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const ease=(t:number)=>{const v=clamp(t,0,1);return v*v*(3-2*v)}
const approach=(a:number,b:number,s:number)=>a+clamp(b-a,-s,s)
export const streetStart={x:-28.6,y:0,z:-6}
export function fleet(){
 return Array.from({length:64},(_,n)=>{
  const horizontal=n%32>=16,dir=n%2?1:-1,lane=Math.floor(n%16/2)-4
  const across=52*lane+26+dir*2.6
  const along=n===6?-20:n===38?214:((n%32*113+(n>=32?242:0)+28)%484)-242
  return {x:horizontal?along:across,z:horizontal?across:along,y:0,
   yaw:horizontal?dir*Math.PI/2:dir>0?0:Math.PI,speed:9+n%4,turn:0,passenger:0,
   owner:'',npc:true,wait:0,brake:false,door:0,stage:0,age:0,side:-1,away:0,exchange:false,walkX:0,walkZ:0,walkYaw:0}
 })
}
export type Car=ReturnType<typeof fleet>[number]
type Location={x:number,z:number}
export function carPoint(c:Car,side:number,ahead:number){
 const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw)
 return {x:c.x+side*cos+ahead*sin,y:0,z:c.z+side*sin-ahead*cos}
}
export function relative(c:Car,p:Location){
 const dx=p.x-c.x,dz=p.z-c.z,sin=Math.sin(c.yaw),cos=Math.cos(c.yaw)
 return {side:dx*cos+dz*sin,ahead:dx*sin-dz*cos}
}
function fits(c:Car,p:Location,r:number){
 const {side,ahead}=relative(c,p)
 return Math.abs(side)<1.01+r&&Math.abs(ahead)<2.29+r
}
export function nearCar(s:State,p:Hero){
 if(!p.grounded||p.wall||p.y>.15||p.rope||p.dodge||p.car>=0)return -1
 let closest=5.1,target=-1
 s.cars.forEach((c,n)=>{
  if(c.owner||Math.abs(c.x-p.x)>5.1||Math.abs(c.z-p.z)>5.1)return
  const {side,ahead}=relative(c,p)
  const d=Math.hypot(side,ahead)
  if(d<closest&&(c.speed<1||ahead>0&&Math.abs(side)<2.1)){target=n;closest=d}
 })
 return target
}
function exitSide(s:State,c:Car,solid:Solid,preferred=0){
 for(const side of preferred?[preferred]:[-1,1]){
  const p=carPoint(c,side*1.9,0)
  if(!solid(p.x,p.z,.48)&&!s.cars.some(a=>a!==c&&fits(a,p,.48)))return side
 }
 return 0
}
function align(p:Hero,c:Car,offset:number,ahead:number,face:number){
 Object.assign(p,carPoint(c,offset,ahead));p.face=face
}
export function abandon(s:State,p:Hero){
 const c=s.cars[p.car]
 if(c&&c.owner===p.id){c.owner='';c.passenger=c.speed=c.stage=c.age=c.turn=c.door=0}
 p.car=-1;p.seated=0
}
type Solid=(x:number,z:number,margin:number)=>boolean
// A single owner reserves the car throughout the rescue. The passenger blend
// runs from the hero's arms (0) to the right seat (1), including on remote peers.
export const LOAD=4,UNLOAD=5
export const gripStart=.84
export const gripEnd=1.78
export const transferDuration=1.74
export const carBlend=(t:number,start:number,end:number)=>ease((t-start)/(end-start))
export function grip(c:Car){
 return c.stage===1&&c.exchange?carBlend(c.age,.49,.81)*(1-carBlend(c.age,gripEnd,gripEnd+.21)):0
}
function begin(c:Car,stage:number,side:number){
 c.stage=stage;c.side=side;c.age=c.door=0
}
export function canOpen(s:State,c:Car,solid:Solid,rescue:boolean){
 if(!rescue&&!c.npc)return !!exitSide(s,c,solid)
 if(!exitSide(s,c,solid,-1))return false
 return !rescue||!!exitSide(s,c,solid,1)
}
export function interact(s:State,p:Hero,solid:Solid){
 if(p.car>=0){
  const c=s.cars[p.car]
  if(c.stage===2){
   c.stage=3;c.age=0
  }
  return
 }
 const index=nearCar(s,p)
 if(index<0)return
 const c=s.cars[index],rescue=s.carrier===p.id
 if(!canOpen(s,c,solid,rescue))return
 c.exchange=c.npc;c.owner=p.id
 begin(c,rescue?LOAD:1,rescue?1:exitSide(s,c,solid))
 c.speed=0;c.turn=0;c.brake=true
 p.car=index;p.seated=0;p.opponent=p.shot=-1;p.webCD=0;p.hit=p.guard=p.punch=p.closing=p.attackQueue=p.flip=p.land=0
 p.v.x=p.v.y=p.v.z=0
}
// Route around the nearest bumper. Do not cut through the cabin on a side change.
function approachDoor(c:Car,p:Hero,dt:number){
 if(c.age)return true
 const {side,ahead}=relative(c,p)
 let u=c.side*1.68,v=-.27
 if(side*c.side<1.36){
  v=ahead>0?2.95:-2.95
  if(Math.abs(ahead)<2.84&&side*c.side<-.99)u=-u
 }
 const dx=u-side,dz=v-ahead,d=Math.hypot(dx,dz)
 if(d>.035){
  const speed=c.stage===LOAD?3.9:5.6
  const step=Math.min(1,dt*speed/d)
  const goal=carPoint(c,u,v)
  p.v.x=(goal.x-p.x)/d*speed;p.v.z=(goal.z-p.z)/d*speed
  align(p,c,side+step*dx,ahead+step*dz,Math.atan2(p.v.x,-p.v.z))
  p.step+=dt*speed*2.3
  return false
 }
 p.v.x=p.v.z=0
 return true
}
function transfer(c:Car,p:Hero,dt:number){
 if(!approachDoor(c,p,dt))return
 c.age+=dt
 // Unloading follows the same curved path in reverse, with both feet planted.
 const t=c.stage===LOAD?c.age:transferDuration-c.age
 c.door=carBlend(t,.05,.44)*(1-carBlend(t,1.33,1.72))
 c.passenger=carBlend(t,.48,1.31)
 const lean=Math.sin(c.passenger*Math.PI)
 align(p,c,1.68-.28*lean,-.27+.22*lean,c.yaw-1.35)
 if(c.age>=transferDuration){
  if(c.stage===LOAD){c.passenger=1;begin(c,1,-1)}
  else {c.passenger=0;return true}
 }
 return false
}
function board(c:Car,p:Hero,dt:number){
 if(!approachDoor(c,p,dt))return
 c.age+=dt
 if(c.npc&&c.age>=gripStart){
  c.npc=false;c.away=.001;c.walkX=c.x;c.walkZ=c.z;c.walkYaw=c.yaw
 }
 const time=c.age-(c.exchange?2.12:.46)
 const close=c.exchange?carBlend(c.age,.38,.82):0
 const pull=c.exchange?carBlend(c.age,gripStart,gripEnd):0
 const reset=c.exchange?carBlend(c.age,gripEnd,2.22):0
 const reach=close-pull,retreat=pull-reset
 c.door=carBlend(c.age,.03,.41)*(1-carBlend(time,.54,.89))
 p.seated=carBlend(time,0,.59)
 const offset=c.side*(1.68-.44*reach+.73*retreat)
 const along=-.27+.28*reach-.52*retreat
 align(p,c,offset+(-.42-offset)*p.seated,along+(.09-along)*p.seated,
  c.yaw-c.side*(1.33-.26*retreat)*(1-p.seated))
 if(time>=.89)begin(c,2,-1)
}
function leave(s:State,c:Car,p:Hero,solid:Solid,dt:number){
 c.brake=true
 if(Math.abs(c.speed)>.01){drive(s,c,p,0,0,true,solid,dt);return}
 c.speed=0
 if(!c.age){
  const side=exitSide(s,c,solid,c.passenger?-1:0)
  if(!side||c.passenger&&!exitSide(s,c,solid,1)){c.stage=2;return}
  c.side=side
 }
 c.age+=dt
 c.door=ease(c.age/.28)*(1-ease((c.age-.75)/.32))
 p.seated=1-ease((c.age-.21)/.55)
 align(p,c,-.42*p.seated+c.side*1.83*(1-p.seated),.09*p.seated,c.yaw+c.side*Math.PI/2*(1-p.seated))
 if(c.age>1.08&&c.passenger){begin(c,UNLOAD,1);return}
 if(c.age>1.08){abandon(s,p);p.face=c.yaw;p.heading=c.yaw}
}
function blocked(s:State,c:Car,solid:Solid){
 for(const side of [-.91,.91])for(const f of [-2.16,0,2.16]){
  const pt=carPoint(c,side,f)
  if(solid(pt.x,pt.z,.21))return true
 }
 for(const a of s.cars){
  if(a===c||Math.abs(a.x-c.x)>5.3||Math.abs(a.z-c.z)>5.3)continue
  for(const f of [-1.34,0,1.34])if(fits(a,carPoint(c,0,f),.94))return true
 }
 return s.players.some(p=>p.car<0&&p.y<1.44&&fits(c,p,.26))||
  s.enemies.some(e=>!e.dead&&e.y<1.44&&fits(c,e,.26))
}
function drive(s:State,c:Car,p:Hero,gas:number,x:number,braking:boolean,solid:Solid,dt:number){
 // Ease down to walking speed only on a direct approach to the rescue bay.
 if(s.bay&&s.carrier===p.id&&gas>0){
  const q=relative(c,s.bay)
  if(Math.abs(q.side)<5&&q.ahead>0&&q.ahead<37){
   const limit=Math.sqrt(Math.max(4,26*(q.ahead-1)))
   if(c.speed>limit)braking=true
   else gas=Math.min(gas,limit/30)
  }
 }
 const reversing=gas*c.speed<-.02
 c.brake=braking||reversing
 const accel=c.brake?19:gas?8.8:3.6
 c.speed=approach(c.speed,c.brake?0:gas>0?gas*30:gas*10,accel*dt)
 c.turn=approach(c.turn,x,dt*5)
 const old={x:c.x,z:c.z,yaw:c.yaw}
 const steer=c.turn*(.6/(1+.11*Math.abs(c.speed)))
 c.yaw+=c.speed*Math.tan(steer)*dt/2.71
 const next=carPoint(c,0,c.speed*dt)
 c.x=next.x;c.z=next.z
 if(blocked(s,c,solid)){Object.assign(c,old);c.speed=0;c.brake=true}
 align(p,c,-.42,.09,c.yaw)
}
// Predict braking distance to a crossing player or vehicle, including a standing
// player who has stepped into a lane. Hold for a moment after they move aside.
function cruise(s:State,c:Car,n:number,dt:number){
 let clearance=100
 const scan=(pt:Location,w:number,buffer:number)=>{
  if(Math.abs(pt.x-c.x)>17||Math.abs(pt.z-c.z)>17)return
  const {side,ahead}=relative(c,pt)
  if(Math.abs(side)<w&&ahead>=0)clearance=Math.min(clearance,Math.max(0,ahead-buffer))
 }
 for(const p of s.players)if(p.y<1.65&&p.car<0)scan(p,1.56,3.32)
 for(const e of s.enemies)if(e.y<1.65&&!e.dead)scan(e,1.42,3.1)
 for(const other of s.cars){
  if(other===c||Math.abs(c.x-other.x)>17||Math.abs(c.z-other.z)>17)continue
  const longitudinal=Math.abs(Math.cos(c.yaw-other.yaw))>.7
  scan(other,longitudinal?2.07:3.38,longitudinal?5.26:3.86)
 }
 if(clearance<.11)c.wait=2.6
 else c.wait=Math.max(0,c.wait-dt)
 const speed=c.wait?0:Math.min(9+n%4,Math.sqrt(clearance*15))
 c.brake=speed<c.speed||!!c.wait
 c.speed=Math.min(clearance/dt,approach(c.speed,speed,(c.brake?10:3.3)*dt))
 const pos=carPoint(c,0,dt*c.speed)
 c.x=pos.x;c.z=pos.z
 for(const k of ['x','z'] as const)if(Math.abs(c[k])>242)c[k]-=484*Math.sign(c[k])
}
export function vehicles(s:State,inputs:Map<string,Input>,solid:Solid,dt:number){
 s.cars.forEach((c,n)=>{
  if(c.away)c.away=c.away>4.6?0:c.away+dt
  const p=c.owner?s.players.find(p=>p.id===c.owner):null
  if(!p){if(c.npc)cruise(s,c,n,dt);return}
  const i=inputs.get(p.id)||p.last
  if(c.stage===LOAD||c.stage===UNLOAD){
   if(transfer(c,p,dt))abandon(s,p)
  }
  else if(c.stage===1)board(c,p,dt)
  else if(c.stage===2)drive(s,c,p,clamp(i.z,-1,1),clamp(i.x,-1,1),i.brake,solid,dt)
  else leave(s,c,p,solid,dt)
 })
}
export function clearLane(s:State,solid:Solid){
 for(const p of [...s.players,...s.enemies])if(('car' in p?p.car<0:!p.dead)&&p.y<1.35)for(const c of s.cars){
  if(Math.abs(p.x-c.x)>3.4||Math.abs(p.z-c.z)>3.4||!fits(c,p,.32))continue
  let {side,ahead}=relative(c,p)
  if(1.34-Math.abs(side)<2.62-Math.abs(ahead))side=(Math.sign(side)||1)*1.34
  else ahead=(Math.sign(ahead)||1)*2.62
  const pos=carPoint(c,side,ahead)
  if(!solid(pos.x,pos.z,.39)){p.x=pos.x;p.z=pos.z}
 }
}

// Slide pursuers toward the nearest free corner instead of walking into the door.
export function skirt(s:State,e:Location,vx:number,vz:number){
 for(const c of s.cars){
  if(Math.abs(e.x-c.x)>4||Math.abs(e.z-c.z)>4)continue
  const ahead=relative(c,{x:e.x+vx*.48,z:e.z+vz*.48})
  if(Math.abs(ahead.side)>1.39||Math.abs(ahead.ahead)>2.7)continue
  const local=relative(c,e)
  const across=Math.abs(local.side)>1.28&&Math.abs(local.ahead)<2.72
  const dest=carPoint(c,across?local.side:(Math.sign(local.side)||1)*1.67,across?(Math.sign(local.ahead)||1)*3:local.ahead)
  const length=Math.max(.01,Math.hypot(dest.x-e.x,dest.z-e.z))
  return {vx:(dest.x-e.x)/length,vz:(dest.z-e.z)/length}
 }
 return {vx,vz}
}
