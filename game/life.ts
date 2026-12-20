import {buildings,clamp,dist,point,random,type Hero,type State,type Input,type Point} from './sim'
export const brands=[
 ['EMBER','COFFEE    &    ROASTERY','#642f28'],['NORTH','OUTDOOR    GOODS','#204442'],
 ['MIRA','STUDIO    FLORAL','#663d50'],['ARCHIVE','BOOKS    +    VINYL','#293247'],
 ['PAIN D’OR','BOULANGERIE','#704426'],['FORMA','FURNITURE    STUDIO','#38393b'],
 ['PARKSIDE','FRESH    MARKET','#375036'],['SALT','KITCHEN    &    BAR','#20384b']
]
export const shopId=(x:number,z:number,face:number,slot:number)=>!x&&!z&&!face&&slot===-1?0:Math.abs(x/52*31+z/52*17+1040+face*5+slot*3+1)%8
export type Door=Point&{face:number,slot:number,shop:number,cx:number,cz:number}
export function entrance(p:Hero):Door|null{
 if(p.room||p.car>=0||p.y>1.35||(!p.grounded&&!p.wall)||p.rope)return null
 for(const b of buildings){
  if(Math.abs(p.x-b.x)>21||Math.abs(p.z-b.z)>21)continue
  for(let face=0;face<4;face++){
   const nx=[0,1,0,-1][face],nz=[1,0,-1,0][face],span=(nx?b.d:b.w)*2/3
   for(let slot=-1;slot<=1;slot++){
    const x=b.x+nx*(b.w+1.15)+nz*span*slot,z=b.z+nz*(b.d+1.15)-nx*span*slot
    if(Math.hypot(x-p.x,z-p.z)<4.32)return {x,y:0,z,face,slot,shop:shopId(b.x,b.z,face,slot),cx:b.x,cz:b.z}
   }
  }
 }
 return null
}
export function walkIn(p:Hero,i:Input,door:Door){
 const nx=[0,1,0,-1][door.face],nz=[1,0,-1,0][door.face]
 const dx=p.x-door.x,dz=p.z-door.z
 const c=Math.cos(i.yaw),s=Math.sin(i.yaw)
 const toward=-nx*(c*i.x+s*i.z)-nz*(s*i.x-c*i.z)
 return !p.wall&&!p.regrip&&!p.dodge&&!i.swing&&i.jump===p.last.jump&&toward>.38&&
  Math.abs(dx*nz-dz*nx)<1.04&&dx*nx+dz*nz<.42
}
export function floorCount(door:Door){
 return Math.max(2,Math.floor(((buildings.find(b=>b.x===door.cx&&b.z===door.cz)?.y||16)-4)/4))
}
export function indoors(p:Hero,i:Input,dt:number){
 const c=Math.cos(i.yaw),s=Math.sin(i.yaw),k=3.7/Math.max(1,Math.hypot(i.x,i.z))
 const use=i.use!==p.last.use
 if(p.room){
  const {x,z,face,cx,cz}=p.room
  if(use||(!p.floor&&Math.abs(p.x-cx)<1.25&&p.z>cz+4.15&&s*i.x-c*i.z>.4)){
   Object.assign(p,{x,z,y:0,face:Math.PI-face*Math.PI/2,room:null,floor:0,upstairs:false,v:point(),regrip:.65})
   return true
  }
 }else{
  const door=entrance(p)
  if(!door||(!use&&!walkIn(p,i,door)))return false
  p.room=door;p.wall=false;p.grounded=true;p.ledge=0;p.facade=-1
  Object.assign(p,{x:door.cx,z:door.cz+2.6,y:1600+20*(door.face*3+door.slot+1),face:0,v:point(),guard:0,punch:0,closing:0,hit:0,dodge:0,land:0,webCD:0,opponent:-1})
  return true
 }
 if(i.lift!==p.last.lift){
  p.floor=clamp(Math.round(i.destination),0,floorCount(p.room))
  p.upstairs=p.floor>0
  p.y=p.floor?1900+p.floor*16:1600+20*(p.room.face*3+p.room.slot+1)
  p.x=p.room.cx;p.z=p.room.cz+2.6;p.face=0;p.v=point();return true
 }
 const x=p.x,z=p.z
 p.x=clamp(x+(c*i.x+s*i.z)*k*dt,p.room.cx-3.42,p.room.cx+3.42)
 p.z=clamp(z+(s*i.x-c*i.z)*k*dt,p.room.cz-1.75,p.room.cz+4.3)
 p.v.x=(p.x-x)/dt;p.v.z=(p.z-z)/dt
 const d=Math.hypot(p.v.x,p.v.z)
 if(d>.01)p.face=Math.atan2(p.v.x,-p.v.z)
 p.step+=d*dt*2.8
 return true
}
export type Reaction={extra:number,until:number,hit:number,down:number,count:number,reverse:boolean}
export type Walker=Point&{index:number,face:number,travel:number,run:boolean,down:number,hit:number}
let routes:ReturnType<typeof createRoutes>
function createRoutes(){
 const rand=random(884)
 return Array.from({length:169*5},(_,i)=>({
  x:(Math.floor(i/5)%13-6)*52,z:(Math.floor(i/65)-6)*52,dir:i%2?1:-1,
  speed:1.04+rand()*.54,offset:(i%5+rand()*.64)*30,size:.91+rand()*.14,
  coat:['#993f37','#346274','#9d825b','#343642','#d1b697','#774952','#585b40'][Math.floor(rand()*7)],
  skin:['#bb795a','#e2ac83','#86543d','#af6849'][i%4],hair:['#57352a','#211c22','#3e2b24','#976644','#241a18'][i%5],
  denim:i%3?'#263449':'#403d3b',long:i%3===1
 }))
}
export function paths(){return routes??=createRoutes()}
export function walker(s:State,index:number):Walker{
 const p=paths()[index],r=s.reactions[index],q=34+Math.PI
 const travel=s.time*p.speed+(r?.extra||0),at=((p.offset+p.dir*travel)%(4*q)+4*q)%(4*q)
 const n=Math.floor(at/q),u=at%q,turn=Math.max(0,(u-34)/2)
 const a=n*Math.PI/2,cos=Math.round(Math.cos(a)),sin=Math.round(Math.sin(a))
 const radius=2+p.dir*.46,along=Math.min(u,34)-17+radius*Math.sin(turn),out=17+radius*Math.cos(turn)
 return {index,x:p.x+along*cos+out*sin,y:0,z:p.z+along*sin-out*cos,
 face:a+turn+p.dir*Math.PI/2+(r?.reverse?Math.PI:0),travel,run:r?.until>s.time,down:Math.max(0,(r?.down||0)-s.time),hit:Math.max(0,(r?.hit||0)-s.time)}
}
export function nearby(s:State,p:Point,range:number){
 const found:Walker[]=[]
 if(p.y>range)return found
 const nodes=paths()
 for(let j=Math.max(0,Math.round((p.z-range-20)/52)+6);j<=Math.min(12,Math.round((p.z+range+20)/52)+6);j++)
 for(let i=Math.max(0,Math.round((p.x-range-20)/52)+6);i<=Math.min(12,Math.round((p.x+range+20)/52)+6);i++)
 for(let k=0;k<5;k++){
  const id=(j*13+i)*5+k
  if(nodes[id]){const w=walker(s,id);if(dist(w,p)<range)found.push(w)}
 }
 return found
}
export function scare(s:State,w:Walker,p:Point,hit=false){
 const r=s.reactions[w.index]??={extra:0,until:0,hit:0,down:0,count:0,reverse:false}
 if(w.down)return
 if(r.until<=s.time||hit){
  if(r.until<=s.time)r.count=0
  if((w.x-p.x)*Math.sin(w.face)-(w.z-p.z)*Math.cos(w.face)<0)r.reverse=!r.reverse
 }
 r.until=s.time+4
 if(hit){
  r.hit=s.time+.58
  if(++r.count>=2){r.down=s.time+6;r.until=r.down+4;r.count=0}
 }
}
export function respond(s:State,dt:number){
 for(const p of s.players){
  if(p.room||p.car>=0||p.y>10)continue
  if(p.punch||p.rope||p.guard||p.hit||(!p.grounded&&!p.wall&&Math.hypot(p.v.x,p.v.z)>10))
   for(const w of nearby(s,p,p.rope?12:10))scare(s,w,p)
 }
 for(const key in s.reactions){
  const r=s.reactions[key],speed=paths()[+key].speed
  if(r.until<=s.time){
   r.reverse=false
   const route=paths()[+key]
   if(s.time-r.until>12&&s.players.every(p=>Math.hypot(p.x-route.x,p.z-route.z)>98))delete s.reactions[key]
   continue
  }
  const v=r.down>s.time||r.hit>s.time||s.players.some(p=>p.opponent===100+Number(key)&&(p.closing||p.punch))?0:5.4
  r.extra+=((r.reverse?-v:v)-speed)*dt
 }
}
