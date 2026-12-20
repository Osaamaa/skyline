import {indoors,nearby,walker,scare,respond,type Door,type Reaction} from './life'
import {abandon,fleet,interact,vehicles,clearLane,skirt} from './motor.ts'
export const powers=['Air Dash','Shockwave','Tether Trap']
export const defaults={name:'Rook',color:'#e63c26',mask:0,pattern:0,power:0,glow:true}
export type Look=typeof defaults
export type Point={x:number,y:number,z:number}
export const point=(x=0,y=0,z=0)=>({x,y,z})
export const clamp=(v:number,l:number,h:number)=>Math.min(h,Math.max(l,v))
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const controls=()=>({x:0,z:0,yaw:0,swing:false,web:0,aim:-1,lift:0,destination:1,use:0,wear:0,car:0,brake:false,jump:0,dodge:0,attack:0,power:0})
export type Input=ReturnType<typeof controls>
export function random(seed:number){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
let rand=random(62)
export type Building=Point&{w:number,d:number}
export const buildings:Building[]=[]
export const parks:Point[]=[]
for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
 const x=i*52,z=j*52
 if((i===0&&j===-1)||(i===2&&j===1)||(i===-2&&j===-2)||(i===-1&&j===2)){parks.push(point(x,0,z));continue}
 const h=i===0&&j===0?32:Math.round(19+rand()**1.4*102)
 buildings.push({...point(x,i===0&&j===-2?26:i===1&&j===-1?76:h,z),w:14+rand()*4,d:14+rand()*4})
}
export const lakes=[point(-52,0,-52),point(104,0,-156),point(-260,0,104),point(260,0,208),point(0,0,260)]
for(const lake of lakes){
 const index=buildings.findIndex(b=>b.x===lake.x&&b.z===lake.z)
 if(index>=0)buildings.splice(index,1)
}
for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
 if(Math.max(Math.abs(i),Math.abs(j))<=4)continue
 const x=i*52,z=j*52
 if(lakes.some(l=>l.x===x&&l.z===z))continue
 if((i*3+j*7)%13===0){parks.push(point(x,0,z));continue}
 buildings.push({...point(x,Math.round(15+rand()**1.8*67),z),w:13+rand()*4,d:13+rand()*4})
}
export function district(x:number,z:number){
 const n=lakes.findIndex(l=>Math.hypot(x-l.x,z-l.z)<40)
 return n>=0?['Willow Lake','Mirror Lake','Westmere','Juniper Lake','South Basin'][n]:
 z<-204?'North Heights':x<-204?'West End':x>204?'East Market':z>204?'Southbank':'Downtown'
}
export function lakeFloor(x:number,z:number){
 if(Math.max(Math.abs(x),Math.abs(z))>338){
  if(Math.abs(z)>338&&[-130,26,130].some(cx=>Math.abs(x-cx)<6))return 0
  return -1.1
 }
 for(const l of lakes){
  const dx=x-l.x,dz=z-l.z
  if(Math.abs(dx)<1.55)continue
  const r=Math.hypot(dx/17,dz/15)
  if(r<1)return -Math.min(1.1,(1-r)*6,(Math.abs(dx)-1.55)*.85)
 }
 return 0
}
export function ground(x:number,z:number,margin=0){return buildings.find(b=>Math.abs(x-b.x)<b.w+margin&&Math.abs(z-b.z)<b.d+margin)}
export const start=point(0,32,4)
export function hero(id:string,look:Look,slot=0){
 return {...start,floor:0,upstairs:false,room:null as Door|null,wear:0,swimming:false,x:slot*1.6,id,look,car:-1,seated:0,v:point(),face:0,hp:100,score:0,grounded:true,wall:false,facade:-1,climbPhase:0,climbU:0,climbV:1,wallKey:0,ledge:0,regrip:0,rope:null as Point|null,length:0,
  tension:0,arc:0,heading:0,bank:0,lean:0,tower:-1,links:0,latchDelay:0,coyote:.11,jumpBuffer:0,flipped:false,webCD:0,shot:-1,attackQueue:0,opponent:-1,closing:0,guard:0,impact:0,hits:0,spent:false,flip:0,dodge:0,hit:0,cd:0,punch:0,combo:0,land:0,step:0,last:controls(),cool:0}
}
export type Hero=ReturnType<typeof hero>
function foe(i:number){
 const x=[-6,7,26,26,-26,-26,11,12][i],z=[-42,-51,1,-5,24,19,-13,-8][i],y=i>=6?32:0
 return {...point(x,y,z),home:point(x,y,z),pin:null as Point|null,from:point(),variant:i%3,pace:0,guard:0,wind:0,stagger:0,blow:0,target:"",hp:90,face:0,step:0,hit:0,trap:0,attack:0,dead:0}
}
export type Enemy=ReturnType<typeof foe>
export function initial(){return {reactions:{} as Record<number,Reaction>,cars:fleet(),players:[] as Hero[],enemies:Array.from({length:8},(_,i)=>foe(i)),time:0}}
export type State=ReturnType<typeof initial>
export function remove(s:State,id:string){const p=s.players.find(p=>p.id===id);if(p)abandon(s,p);s.players=s.players.filter(p=>p.id!==id)}

// Intersect a segment with each building's three slabs. Endpoints can touch the facade.
export function visible(a:Point,b:Point){
 for(const box of buildings){
  let t0=.001,t1=.999
  for(const axis of ['x','z','y'] as const){
   const width=axis==='x'?box.w:box.d,lo=axis==='y'?-1:box[axis]-width,hi=axis==='y'?box.y:box[axis]+width
   const d=b[axis]-a[axis]
   if(Math.abs(d)<1e-6){if(a[axis]<lo||a[axis]>hi){t1=-1;break}}
   else{
    const u=(lo-a[axis])/d,v=(hi-a[axis])/d
    t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v))
   }
   if(t0>t1)break
  }
  if(t1>=t0)return false
 }
 return true
}

// Pick a visible point on a facade ahead of the rider. Prefer another building
// at the hand-off, but a nearer face is still usable after a deliberate U-turn.
function latch(p:Hero,dx:number,dz:number){
 let best=Infinity,next:Point|null=null,building=-1
 const origin=point(p.x,p.y+1.4,p.z)
 for(let j=0;j<buildings.length;j++){
  const b=buildings[j],top=b.y-.22
  if(top<origin.y+5)continue
  const x0=b.x-b.w,x1=b.x+b.w,z0=b.z-b.d,z1=b.z+b.d
  const pick=(x:number,z:number)=>{
   const rx=x-p.x,rz=z-p.z,along=rx*dx+rz*dz,across=rx*dz-rz*dx
   const range=Math.hypot(rx,rz)
   if(range>82||range<5||along<5)return
   const a=point(x,Math.min(top,origin.y+42),z)
   const score=Math.abs(along-24)+.65*Math.abs(across)+.36*Math.max(0,origin.y+34-a.y)
     +(Math.abs(across)<3?7:0)+(j===p.tower?18:0)
   if(score<best&&visible(origin,a)){best=score;next=a;building=j}
  }
  if(p.x<x0||p.x>x1)pick(p.x<x0?x0:x1,clamp(p.z+dz*27,z0,z1))
  if(p.z<z0||p.z>z1)pick(clamp(p.x+dx*27,x0,x1),p.z<z0?z0:z1)
 }
 if(!next)return false
 p.tower=building;p.rope=next;p.length=dist(p,next);p.tension=0;p.arc=0;p.links++
 p.flipped=false
 return true
}
function detach(p:Hero,delay=.1){
 p.rope=null;p.latchDelay=delay;p.tension=0;p.arc=0
}
function approach(n:number,t:number,a:number){return n+clamp(t-n,-a,a)}

// Guide a held swing through a cross street before reaching a solid wall.
// Arrow direction remains camera-relative. Explicit lateral steering wins.
function lane(p:Hero,dx:number,dz:number){
 const horizon=clamp(Math.hypot(p.v.x,p.v.z)*1.58,22,44)
 if(Math.min(Math.abs(dx),Math.abs(dz))>.18)return 0
 for(let n=4;n<horizon;n+=3){
  const b=ground(p.x+dx*n,p.z+dz*n,1.8)
  if(!b||b.y+8<p.y)continue
  const center=(b.x-p.x)*-dz+(b.z-p.z)*dx
  const width=Math.abs(dz)>.5?b.w:b.d
  return (center>0?-1:1)*clamp((width+5-Math.abs(center))/Math.max(n*.78,5),0,.95)
 }
 return 0
}
function fly(p:Hero,i:Input,dt:number,x:number,z:number,carrying:boolean){
 const v=p.v,speed=Math.hypot(v.x,v.z),input=Math.hypot(x,z)
 const active=i.swing&&p.latchDelay<.21
 const heading=input>.05?Math.atan2(x,-z):p.heading
 const turn=Math.atan2(Math.sin(heading-p.heading),Math.cos(heading-p.heading))
 p.heading+=clamp(turn,-5.5*dt,5.5*dt)
 const ux=Math.sin(p.heading),uz=-Math.cos(p.heading)
 const steer=active?lane(p,ux,uz):0
 p.bank+=(steer-p.bank)*(1-Math.exp(-dt*6))
 const norm=Math.hypot(1,p.bank)
 const dx=(ux-uz*p.bank)/norm,dz=(uz+ux*p.bank)/norm
 const forward=v.x*dx+v.z*dz,lateral=v.z*dx-v.x*dz
 if(p.rope){
  const a=p.rope
  const past=(a.x-p.x)*dx+(a.z-p.z)*dz
  // Release on the upswing. Leave a short ballistic phase before the next catch.
  if(!i.swing||!visible(point(p.x,p.y+1.35,p.z),a)||p.y+2>=a.y||
    (p.arc>.36&&(past<-9||p.arc>2.65)))detach(p,i.swing?.105:0)
 }
 if(active&&!p.rope&&!p.latchDelay&&!p.wall){
  if(!latch(p,dx,dz))p.latchDelay=.092
 }
 // While coasting the arrows turn retained momentum instead of braking to a run.
 if(active||input>.05){
  const target=active?(carrying?24:29):Math.max(carrying?10:13,speed)
  const drive=clamp((target-forward)*(active?1.48:1.75),-24,active?20:14)
  const side=clamp(-lateral*(active?4.6:3.8),-44,44)
  v.x+=(dx*drive-dz*side)*dt;v.z+=(dz*drive+dx*side)*dt
 }else{
  const drag=Math.exp(-dt*(carrying?.45:.24))
  v.x*=drag;v.z*=drag
 }
 v.y-=24*dt
 if(p.rope){
  const a=p.rope,r=Math.max(.01,dist(p,a)),nx=(a.x-p.x)/r,ny=(a.y-p.y)/r,nz=(a.z-p.z)/r
  const closing=nx*v.x+ny*v.y+nz*v.z
  p.arc+=dt
  // A damped winch takes up slack. Tension acts only along the cable;
  // velocity never jumps to a new direction when a new line catches.
  const lift=clamp((16-p.y)*.58,0,9)
  const reel=2.5+lift+clamp(-v.y*.24,0,5)
  p.length=Math.max(4,Math.min(p.length-reel*dt,r+.075))
  const stretch=Math.max(0,r-p.length)
  const assist=clamp((12-p.y)*3.5,0,32)
  const pull=clamp(78*stretch+12*(reel-closing)+assist,0,clamp(55+assist,55,85))
  p.tension+=(pull-p.tension)*(1-Math.exp(-dt*19))
  v.x+=nx*p.tension*dt;v.z+=nz*p.tension*dt;v.y+=ny*p.tension*dt
  // A guide hand resists sideways cable drift as the rider banks.
  const cross=(v.z*dx-v.x*dz)*(1-Math.exp(-dt*3.5))
  v.x+=dz*cross;v.z-=dx*cross
 }
 p.lean+=((clamp(-lateral*.044+turn*.28,-.56,.56))-p.lean)*(1-Math.exp(-dt*8))
}
// While attached, input moves along the facade. Keep the contact key working
// until it is released, then use up/down and left/right in wall space.
function crawl(p:Hero,i:Input,dt:number,carrying:boolean){
 const b=buildings[p.facade],v=p.v
 const fx=Math.round(Math.sin(p.face)),fz=-Math.round(Math.cos(p.face))
 const normal=fx?'x':'z',across=fx?'z':'x'
 const sign=fx||fz,rad=fx?b.w:b.d,width=fx?b.d:b.w
 if(p.ledge){
  p.ledge=Math.min(1,p.ledge+dt/.61)
  const u=p.ledge,h=clamp(u/.76,0,1),k=clamp((u-.29)/.71,0,1)
  p.y=b.y-1.21+1.21*h*h*(3-2*h)+.12*Math.sin(Math.PI*u)
  p[normal]=b[normal]-sign*(rad+.38-1.47*k*k*(3-2*k))
  if(u>=1){p.y=b.y;p.ledge=0;p.wall=false;p.grounded=true;p.land=.14;p.facade=-1}
  return
 }
 if(Math.hypot(i.x,i.z)<.1)p.wallKey=0
 const turn=p.wallKey,c=Math.cos(turn),sn=Math.sin(turn)
 const mag=Math.max(1,Math.hypot(i.x,i.z))
 const rise=i.swing?1:(i.z*c+i.x*sn)/mag,slide=(i.x*c-i.z*sn)/mag
 const prev=p[across],oldY=p.y
 const direction=fx||-fz
 v.y=approach(v.y,rise*1.58,dt*7.6)
 v[across]=approach(v[across],slide*direction*1.29,dt*7.6)
 p[across]=clamp(prev+v[across]*dt,b[across]-width+.46,b[across]+width-.46)
 p.y=Math.max(0,p.y+v.y*dt)
 const dy=p.y-oldY,du=(p[across]-prev)*direction,travel=Math.hypot(du,dy)
 if(travel>1e-6){
  const blend=1-Math.exp(-dt*15)
  p.climbU+=(du/travel-p.climbU)*blend;p.climbV+=(dy/travel-p.climbV)*blend
  p.climbPhase=(p.climbPhase+travel/.98)%1
 }
 if(p.y>=b.y-1.21&&rise>0){
  p.y=b.y-1.21;p.ledge=.001;v.x=v.z=v.y=0
 }else if(p.y<=.01&&rise<0){
  p.y=0;p.grounded=true;p.wall=false;p.regrip=.24;p.facade=-1;v.x=v.z=v.y=0
 }
}
function move(p:Hero,i:Input,dt:number,carrying:boolean){
 const wasGrounded=p.grounded
 const v=p.v,old=p.last,fx=Math.sin(i.yaw),fz=-Math.cos(i.yaw)
 const len=Math.max(1,Math.hypot(i.x,i.z)),x=(-fz*i.x+fx*i.z)/len,z=(fx*i.x+fz*i.z)/len
 const speed=(p.punch&&p.opponent>=0)||p.closing?0:p.y<-.05?4.7:carrying?8.7:9.6,dir=Math.hypot(x,z),dx=dir?x/dir:fx,dz=dir?z/dir:fz
 for(const k of ['regrip','flip','dodge','hit','cd','punch','land','cool','latchDelay','webCD','jumpBuffer','attackQueue','guard','impact'] as const)p[k]=Math.max(0,p[k]-dt)
 if(p.grounded||p.wall){p.coyote=.115;p.flipped=false}
 else p.coyote=Math.max(0,p.coyote-dt)
 if(p.wall&&p.ledge){crawl(p,i,dt,carrying);return}
 if(i.jump!==old.jump){
  p.jumpBuffer=.13
  if(p.rope){detach(p,.38);v.y=clamp(v.y+6,4,18);p.jumpBuffer=0}
  else if(!p.coyote&&!p.flipped&&!carrying&&p.y-(ground(p.x,p.z)?.y||0)>1.7){
   p.flip=.56;p.flipped=true;p.jumpBuffer=0
  }
 }
 if(p.jumpBuffer&&p.coyote){
  p.jumpBuffer=p.coyote=0;p.grounded=false;p.land=0
  v.y=carrying?10.5:12.6
  if(p.wall){v.x=-Math.sin(p.face)*7;v.z=Math.cos(p.face)*7;p.wall=false;p.regrip=.31;p.facade=-1}
  else if(dir){const launch=Math.max(speed*.8,Math.hypot(v.x,v.z));v.x=x*launch;v.z=z*launch}
 }
 if(p.wall){
  if(i.dodge!==old.dodge||i.swing&&!old.swing){
   const launch=i.swing?10:2.6
   v.x=-Math.sin(p.face)*launch;v.z=Math.cos(p.face)*launch;v.y=i.swing?7:0
   p.heading=p.face+Math.PI;p.regrip=.32;p.facade=-1;p.wall=false
  }else{crawl(p,i,dt,carrying);return}
 }
 if(i.dodge!==old.dodge&&!p.cool&&p.grounded&&!p.swimming){
  p.dodge=.32;p.cool=.78;v.x=dx*(carrying?13:17);v.z=dz*(carrying?13:17)
 }
 if(wasGrounded||(!old.swing&&i.swing&&dir)){
  p.heading=Math.atan2(dx,-dz);p.bank=0
 }
 if(!i.swing&&p.rope)detach(p,0)
 const atLimit=(p.x*dx>0&&Math.abs(p.x)>334&&Math.abs(dx)>.62)||(p.z*dz>0&&Math.abs(p.z)>334&&Math.abs(dz)>.62)
 if(i.swing&&p.grounded&&!p.latchDelay&&!p.wall&&!atLimit){
  // A surface launch is the only time a swing adds takeoff speed directly.
  const impulse=Math.max(0,13-v.x*dx-v.z*dz)
  v.x+=dx*impulse;v.z+=dz*impulse;v.y=15.4
  p.grounded=false;p.coyote=0;p.dodge=0
 }
 if(i.power!==old.power&&!p.cd&&p.look.power===0){
  p.cd=4;detach(p,.3);v.x=dx*35;v.z=dz*35;v.y=Math.max(v.y,6);p.grounded=false
 }
 if(!p.grounded&&!(p.look.power===0&&p.cd>3.68)&&!p.dodge)fly(p,i,dt,x,z,carrying)
 else{
  if(p.grounded&&!p.dodge){
   const response=1-Math.exp(-dt*(dir?15:20))
   v.x+=(x*speed-v.x)*response;v.z+=(z*speed-v.z)*response
  }
  v.y-=24*dt
  p.lean*=Math.exp(-dt*10)
 }
 const cap=Math.max(1,Math.hypot(v.x,v.z)/36);v.x/=cap;v.z/=cap
 v.y=clamp(v.y,-40,21)
 const pos=point(p.x+v.x*dt,p.y+v.y*dt,p.z+v.z*dt)
 p.wall=false
 const b=ground(pos.x,pos.z,.38)
 if(b&&p.y<b.y-.08&&pos.y<b.y){
  const side=Math.abs(p.x-b.x)>=b.w+.379?'x':'z'
  const w=side==='x'?b.w:b.d,sign=Math.sign(p[side]-b[side])||1
  pos[side]=b[side]+sign*(w+.38);v[side]=0
  if(!p.regrip&&((side==='x'?x:z)*sign<-.12||i.swing)){
   detach(p);p.wall=true;p.grounded=false;p.ledge=0;p.facade=buildings.indexOf(b)
   p.face=side==='x'?-sign*Math.PI/2:sign>0?0:Math.PI
   p.wallKey=dir?Math.atan2(i.x,i.z):0
   p.climbPhase=0;p.climbU=0;p.climbV=1;p.dodge=p.flip=p.lean=p.land=0
   v.x=v.z=0;p.swimming=false;v.y=clamp(v.y,0,1.58)
   Object.assign(p,pos);p.y=clamp(pos.y,.015,b.y-1.21)
   crawl(p,i,dt,carrying);return
  }
 }
 // Cross the harbor into the next copy of the connected district.
 for(const axis of ['x','z'] as const){
  if(Math.abs(pos[axis])>390){
   if(p.rope)detach(p,.15)
   pos[axis]-=Math.sign(pos[axis])*780
  }
 }
 p.x=pos.x;p.z=pos.z
 const floor=ground(p.x,p.z,.379)?.y??lakeFloor(p.x,p.z)
 if(pos.y<=floor){
  if(!p.grounded&&v.y<-5)p.land=.23
  pos.y=floor;p.flip=0;v.y=0;p.grounded=true
  if(p.rope)detach(p,.12)
 }else p.grounded=false
 if(!p.wall&&(!p.punch||p.opponent<0)&&!p.closing&&(p.webCD<.48||p.rope)){
  if(p.grounded&&dir)p.face=Math.atan2(x,-z)
  else if(!p.grounded&&Math.hypot(v.x,v.z)>1)p.face=Math.atan2(v.x,-v.z)
 }
 p.y=pos.y;p.swimming=p.grounded&&floor<-.74
 p.step+=dt*(p.wall?13:Math.min(13.8,Math.hypot(v.x,v.z)*2.12))
}

// Choosing a target is shared by the HUD and the authoritative room simulation.
export function webTarget(s:State,p:Hero,yaw:number,preferred=-1){
 let id=-1,best=Infinity
 const fx=Math.sin(yaw),fz=-Math.cos(yaw)
 s.enemies.forEach((e,n)=>{
  const d=dist(p,e)
  if(e.dead||e.trap||d>36)return
  const forward=((e.x-p.x)*fx+(e.z-p.z)*fz)/Math.max(.01,Math.hypot(e.x-p.x,e.z-p.z))
  const facing=((e.x-p.x)*Math.sin(p.face)-(e.z-p.z)*Math.cos(p.face))/Math.max(.01,Math.hypot(e.x-p.x,e.z-p.z))
  if(d>9&&forward<.1&&facing<.56)return
  const score=d*(1.32-.51*forward-.2*facing)-(n===preferred?60:0)
  if(score<best&&visible(point(p.x,p.y+1.45,p.z),point(e.x,e.y+1,e.z))){best=score;id=n}
 })
 return id
}
function stopAttack(e:Enemy){e.target='';e.wind=0}
function bind(e:Enemy){
 e.from=point(e.x,e.y,e.z);e.trap=6;e.attack=0;stopAttack(e)
 const floor=point(e.x,e.y+.05,e.z)
 e.pin=floor
 let distance=8.5
 for(const b of buildings){
  if(b.y<=e.y+2)continue
  const wall=point(clamp(e.x,b.x-b.w,b.x+b.w),e.y+1.1,clamp(e.z,b.z-b.d,b.z+b.d))
  const delta=Math.hypot(e.x-wall.x,e.z-wall.z)
  if(delta>.18&&delta<distance&&visible(point(e.x,e.y+1,e.z),wall)){
   distance=delta;e.pin=wall
  }
 }
 if(e.pin!==floor)e.face=Math.atan2(e.x-e.pin.x,e.pin.z-e.z)
}

// Distances are in meters between the two body centers. A step can start outside
// striking distance, but damage requires an unobstructed hit at full extension.
export const punchTime=.41,kickTime=.53
export const duration=(combo:number)=>combo===0?kickTime:punchTime
export const contactTime=(combo:number)=>combo===0?.24:.17
export const reach=(combo:number)=>combo===0?1.13:.92
const stance=(combo:number)=>combo===0?1.01:.825
function clearStrike(a:Point,b:Point){
 return Math.abs(a.y-b.y)<.42&&visible(point(a.x,a.y+1.26,a.z),point(b.x,b.y+1.26,b.z))
}
function stepTo(a:Point,b:Point,space:number,max:number){
 const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
 if(d<.001)return
 const step=clamp(d-space,-max,max)/d
 const x=a.x+step*dx,z=a.z+step*dz
 if(!blocked(x,z,a.y)&&Math.abs(x)<346&&Math.abs(z)<346){a.x=x;a.z=z}
}
function damage(p:Hero,e:Enemy,power:boolean){
 e.hp-=e.trap?90:power?55:p.combo===0?42:32
 e.hit=power?.45:.31;e.pace=0;e.stagger=power?5.2:p.combo===0?.38:.115
 if(!power){p.hits++;p.impact=.125}
 if(!e.trap)e.face=Math.atan2(p.x-e.x,e.z-p.z)
 stopAttack(e)
 if(e.hp<=0){e.dead=23;e.trap=0;p.score+=100}
}
function melee(s:State,p:Hero,i:Input,dt:number){
 if(p.swimming||!p.grounded||p.wall||p.dodge||p.rope||p.webCD>.61){
  p.attackQueue=p.closing=p.punch=p.guard=0;p.opponent=-1;return
 }
 if(i.attack!==p.last.attack)p.attackQueue=.33
 if(p.attackQueue>0&&!p.punch&&!p.closing){
  p.attackQueue=0
  // The last opponent retains priority while they remain within reach.
  let best=2.85,id=-1
  s.enemies.forEach((e,n)=>{
   const distance=dist(p,e)
   if(e.dead||distance>2.82||!clearStrike(p,e))return
   const score=distance-(n===p.opponent&&p.guard>0?.32:0)
   if(score<best){best=score;id=n}
  })
  for(const w of nearby(s,p,2.82)){
   if(w.down||!clearStrike(p,w))continue
   const score=dist(p,w)+.14
   if(score<best){best=score;id=100+w.index}
  }
  p.opponent=id;p.spent=false
  if(id<0&&(i.x||i.z))return
  p.combo=p.guard>0&&!s.enemies[id]?.trap?(p.combo+1)%3:1
  p.guard=1.06
  if(id>=0){
   p.closing=.37;p.v.x=p.v.z=0
  }else{
   // A miss remains a miss even if another target subsequently enters range.
   p.punch=duration(p.combo)
  }
 }
 const person=p.opponent>=100?walker(s,p.opponent-100):null
 const e=person?{...person,dead:person.down}:s.enemies[p.opponent]
 if(!e||e.dead||!clearStrike(p,e)){p.closing=0;return}
 const space=stance(p.combo)
 if(p.closing||p.punch||p.guard&&dist(p,e)<1.45&&!i.x&&!i.z){
  p.face=Math.atan2(e.x-p.x,p.z-e.z)
 }
 if(p.closing){
  p.closing=Math.max(0,p.closing-dt)
  stepTo(p,e,space+.055,dt*6.9)
  p.step+=dt*13
  if(!p.closing||dist(p,e)<=space+.11){p.closing=0;p.punch=duration(p.combo)}
 }
 if(!p.punch||p.spent)return
 const elapsed=duration(p.combo)-p.punch
 stepTo(p,e,space,dt*1.85)
 if(elapsed>=contactTime(p.combo)){
  p.spent=true
  if(dist(p,e)<=reach(p.combo)&&!e.dead&&clearStrike(p,e)){
   if(person){scare(s,person,p,true);p.hits++;p.impact=.125}
   else damage(p,s.enemies[p.opponent],false)
  }
 }
}
export function tick(s:State,inputs:Map<string,Input>,dt:number){
 s.time+=dt
 for(const p of s.players){
  const i=inputs.get(p.id)||p.last
  p.wear=Math.min(15,Math.max(0,i.wear|0))
  if(indoors(p,i,dt)){p.last={...i};continue}
  if(i.car!==p.last.car){
   interact(s,p,solid)
  }
  if(p.car>=0){p.last={...i};continue}
  move(p,i,dt,false)
  if(i.web!==p.last.web&&!p.webCD&&!p.swimming){
   p.shot=webTarget(s,p,i.yaw,i.aim)
   if(p.shot>=0){
    const e=s.enemies[p.shot]
    if(!p.wall)p.face=Math.atan2(e.x-p.x,p.z-e.z)
    p.webCD=.9
    bind(e);e.hp=Math.max(1,e.hp-30)
   }
  }
  const special=i.power!==p.last.power&&!p.cd&&p.look.power!==0
  if(special)p.cd=7
  melee(s,p,i,dt)
  if(special)for(const e of s.enemies){
   if(e.dead||dist(p,e)>13||!visible(point(p.x,p.y+1,p.z),point(e.x,e.y+1,e.z)))continue
   if(p.look.power===2){if(!e.trap)bind(e)}
   else damage(p,e,true)
  }
  p.last={...i}
 }
 respond(s,dt)
 vehicles(s,inputs,solid,dt)
 s.enemies.forEach((e,n)=>{
  if(e.dead){
   e.dead-=dt
   if(e.dead<22.64)e.pin=null
   if(e.dead<=0){
    const next=foe(n)
    if(n<6){
     const spot=parks[(Math.floor(s.time/23)+n%2)%parks.length]
     next.x=spot.x+(n-4)*2;next.z=spot.z+7-n%3;next.home=point(next.x,0,next.z)
    }
    s.enemies[n]=next
   }
   return
  }
  e.guard=Math.max(0,e.guard-dt)
  e.hit=Math.max(0,e.hit-dt);e.attack=Math.max(0,e.attack-dt)
  if(e.trap&&e.pin){
   e.trap=Math.max(0,e.trap-dt);e.pace=0
   const u=clamp((5.89-e.trap)/.26,0,1),ease=u*u*(3-2*u)
   if(e.pin.y>e.y+.4){
    e.x=e.from.x+(e.pin.x+Math.sin(e.face)*.28-e.from.x)*ease
    e.z=e.from.z+(e.pin.z-Math.cos(e.face)*.28-e.from.z)*ease
   }
   if(!e.trap)e.pin=null
   return
  }
  if(e.hit){
   const step=Math.min(e.stagger,dt*e.stagger*11)
   const x=e.x-Math.sin(e.face)*step,z=e.z+Math.cos(e.face)*step
   if(!blocked(x,z,e.y)){e.x=x;e.z=z}
   e.stagger-=step
   return
  }
  if(e.wind){
   e.wind=Math.max(0,e.wind-dt)
   const defender=s.players.find(p=>p.car<0&&p.id===e.target)
   if(defender&&!defender.dodge&&dist(defender,e)<1.42&&clearStrike(defender,e)){
    e.face=Math.atan2(defender.x-e.x,e.z-defender.z)
    stepTo(e,defender,.835,dt*1.8)
   }
   if(e.wind===0){
    const p=s.players.find(p=>p.car<0&&p.id===e.target)
    if(p&&dist(p,e)<=.94&&clearStrike(p,e)&&!p.dodge&&!p.hit){p.hp-=12;p.hit=.48}
    e.attack=1.35
   }
   return
  }
  const p=s.players.filter(p=>p.car<0&&Math.abs(p.y-e.y)<2.5).sort((a,b)=>dist(e,a)-dist(e,b))[0]
  const d=p?dist(e,p):Infinity,chase=p&&d<(e.y?9:21)
  const t=chase?p:point(e.home.x+Math.sin(s.time*.65+n)*2,0,e.home.z+Math.cos(s.time*.54+n)*1.6)
  const angle=Math.atan2(t.x-e.x,e.z-t.z)
  e.face+=Math.atan2(Math.sin(angle-e.face),Math.cos(angle-e.face))*Math.min(1,dt*12)
  const range=Math.hypot(t.x-e.x,t.z-e.z)
  if(chase&&d<3)e.guard=.65
  if(chase&&d<.72&&clearStrike(e,p))stepTo(e,p,.8,dt*3.5)
  const walking=range>(chase?.97:.28)
  e.pace=walking?(chase?1:.34):0
  if(walking){
   const flank=chase&&d<9&&d>2.5?(n%2?1:-1)*.47:0
   let vx=Math.sin(angle+flank),vz=-Math.cos(angle+flank)
   for(const other of s.enemies)if(e!==other&&!other.dead&&dist(e,other)<1.18){vx+=e.x-other.x;vz+=e.z-other.z}
   if(e.y<1)({vx,vz}=skirt(s,e,vx,vz))
   const speed=dt*e.pace*(e.variant===1?3.3:4.15)
   if(!blocked(e.x+vx*speed,e.z,e.y))e.x+=vx*speed
   if(!blocked(e.x,e.z+vz*speed,e.y))e.z+=vz*speed
   e.step+=speed*2.6
  }else if(chase&&!e.attack&&d<1.15&&clearStrike(e,p)){e.wind=.48+.07*e.variant;e.blow++;e.target=p.id}
 })
 clearLane(s,solid)
 for(const p of s.players)if(p.hp<=0){
  abandon(s,p)
  const b=buildings.reduce((a,b)=>dist(a,p)<dist(b,p)?a:b)
  Object.assign(p,hero(p.id,p.look),{x:b.x,y:b.y,z:b.z,score:p.score,cool:1,last:{...p.last}})
 }
}
function blocked(x:number,z:number,y:number){return (ground(x,z,y?-.7:.34)?.y||0)!==y}
function solid(x:number,z:number,margin:number){
 if(Math.abs(x)+margin>338||Math.abs(z)+margin>338)return true
 if(ground(x,z,margin+.42))return true
 // Keep tires off the lawns and tree beds.
 return lakes.some(l=>Math.abs(l.x-x)<19+margin&&Math.abs(l.z-z)<19+margin)||parks.some(p=>Math.abs(p.x-x)<19+margin&&Math.abs(p.z-z)<19+margin)
}
