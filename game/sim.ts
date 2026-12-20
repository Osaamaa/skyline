export const powers=['Air Dash','Shockwave','Tether Trap']
export const defaults={name:'Rook',color:'#ff712d',mask:0,pattern:0,power:0,glow:true}
export type Look=typeof defaults
export type Point={x:number,y:number,z:number}
export const point=(x=0,y=0,z=0)=>({x,y,z})
export const clamp=(v:number,l:number,h:number)=>Math.min(h,Math.max(l,v))
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const controls=()=>({x:0,z:0,yaw:0,swing:false,web:0,jump:0,dodge:0,attack:0,power:0,rescue:0})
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
export function ground(x:number,z:number,margin=0){return buildings.find(b=>Math.abs(x-b.x)<b.w+margin&&Math.abs(z-b.z)<b.d+margin)}
export const start=point(0,32,4)
const sites=[point(-1.45,32,-6),...buildings.filter(b=>b.y<53&&Math.abs(b.x)+Math.abs(b.z)<=182&&b.y!==32)]
export const refuge=(s:State)=>parks[(s.round+2)%parks.length]
export function hero(id:string,look:Look,slot=0){
 return {...start,x:slot*1.6,id,look,v:point(),face:0,hp:100,score:0,grounded:true,wall:false,rope:null as Point|null,length:0,
  tension:0,latchDelay:0,coyote:.11,jumpBuffer:0,flipped:false,webCD:0,shot:-1,attackQueue:0,flip:0,dodge:0,hit:0,cd:0,punch:0,combo:0,land:0,step:0,last:controls(),cool:0}
}
export type Hero=ReturnType<typeof hero>
function foe(i:number){
 const x=[-6,7,26,26,-26,-26,11,12][i],z=[-42,-51,1,-5,24,19,-13,-8][i],y=i>=6?32:0
 return {...point(x,y,z),home:point(x,y,z),pin:null as Point|null,from:point(),variant:i%3,pace:0,stun:0,wind:0,target:"",hp:90,face:0,step:0,hit:0,trap:0,attack:0,dead:0}
}
export type Enemy=ReturnType<typeof foe>
export function initial(){return {players:[] as Hero[],enemies:Array.from({length:8},(_,i)=>foe(i)),woman:{...sites[0]},carrier:'',round:0,time:0}}
export type State=ReturnType<typeof initial>
export function action(s:State,p:Hero){
 if(s.carrier===p.id)return dist(p,refuge(s))<6&&p.grounded?'Deliver':''
 if(!s.carrier&&p.grounded&&dist(p,s.woman)<3)return 'Rescue'
 return ''
}
export function drop(s:State){s.carrier='';s.woman={...sites[s.round%sites.length]}}
export function remove(s:State,id:string){if(s.carrier===id)drop(s);s.players=s.players.filter(p=>p.id!==id)}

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
function latch(p:Hero,x:number,z:number){
 let best=Infinity,anchor:Point|null=null
 for(const b of buildings){
  if(b.y<p.y+9)continue
  const a=point(clamp(p.x,b.x-b.w,b.x+b.w),Math.min(b.y-.4,p.y+48),clamp(p.z,b.z-b.d,b.z+b.d))
  const dx=a.x-p.x,dz=a.z-p.z,front=dx*x+dz*z,r=Math.hypot(dx,dz)
  if(r>83||r<5||front<3)continue
  const score=Math.abs(front-29)+Math.abs(dx*z-dz*x)*.84+.28*Math.abs(a.y-p.y-35)
  if(score<best&&visible(point(p.x,p.y+1.55,p.z),a)){anchor=a;best=score}
 }
 if(anchor){
  p.rope=anchor;p.length=dist(p,anchor);p.tension=0
  // Only a launch from a surface has a takeoff impulse. Relatching in air never resets velocity.
  if(p.grounded){
   p.v.y=7.6
   const push=Math.max(0,13-p.v.x*x-p.v.z*z)
   p.v.x+=x*push;p.v.z+=z*push
   p.grounded=false;p.coyote=0
  }
 }
}
function detach(p:Hero,delay=.14){p.rope=null;p.latchDelay=delay;p.tension=0}
function move(p:Hero,i:Input,dt:number,carrying:boolean){
 const v=p.v,old=p.last,fx=Math.sin(i.yaw),fz=-Math.cos(i.yaw)
 const len=Math.max(1,Math.hypot(i.x,i.z)),x=(-fz*i.x+fx*i.z)/len,z=(fx*i.x+fz*i.z)/len
 const speed=carrying?8.7:11.5,dir=Math.hypot(x,z),dx=dir?x/dir:fx,dz=dir?z/dir:fz
 for(const k of ['flip','dodge','hit','cd','punch','land','cool','latchDelay','webCD','jumpBuffer','attackQueue'] as const)p[k]=Math.max(0,p[k]-dt)
 if(p.grounded||p.wall){p.coyote=.115;p.flipped=false}
 else p.coyote=Math.max(0,p.coyote-dt)
 if(i.jump!==old.jump){
  p.jumpBuffer=.13
  if(p.rope){detach(p,.38);v.y=Math.min(16,Math.max(v.y+4,5));p.jumpBuffer=0}
  else if(!p.coyote&&!p.flipped&&!carrying&&p.y-(ground(p.x,p.z)?.y||0)>1.7){
   p.flip=.56;p.flipped=true;p.jumpBuffer=0
  }
 }
 if(p.jumpBuffer&&p.coyote){
  p.jumpBuffer=p.coyote=0;p.grounded=false;p.land=0
  v.y=carrying?10.5:12.6
  if(p.wall){v.x=-Math.sin(p.face)*7;v.z=Math.cos(p.face)*7;p.wall=false}
  else if(dir){const launch=Math.max(speed*.8,Math.hypot(v.x,v.z));v.x=x*launch;v.z=z*launch}
 }
 if(i.dodge!==old.dodge&&!p.cool&&p.grounded){
  p.dodge=.32;p.cool=.78;v.x=dx*(carrying?13:17);v.z=dz*(carrying?13:17)
 }
 if(!i.swing&&p.rope)detach(p,.06)
 if(i.swing&&!p.rope&&!p.latchDelay&&!p.wall){
  latch(p,dx,dz)
  if(!p.rope)p.latchDelay=.1
 }
 if(i.power!==old.power&&!p.cd&&p.look.power===0){
  p.cd=4;detach(p,.3);v.x=dx*35;v.z=dz*35;v.y=Math.max(v.y,6);p.grounded=false
 }
 if(!p.dodge&&!(p.look.power===0&&p.cd>3.68)){
  if(p.grounded){
   const response=1-Math.exp(-dt*(dir?15:20))
   v.x+=(x*speed-v.x)*response;v.z+=(z*speed-v.z)*response
  }else if(p.rope){
   const pump=Math.max(0,1-Math.max(0,v.x*dx+v.z*dz)/32)
   v.x+=(dx*pump*17-v.x*.08)*dt;v.z+=(dz*pump*17-v.z*.08)*dt
  }else{
   const steer=dir?1.42:carrying?.53:.38
   v.x+=(x*speed-v.x)*steer*dt;v.z+=(z*speed-v.z)*steer*dt
  }
 }
 const cap=Math.max(1,Math.hypot(v.x,v.z)/36);v.x/=cap;v.z/=cap
 v.y=Math.max(-40,v.y-24*dt)
 const pos=point(p.x+v.x*dt,p.y+v.y*dt,p.z+v.z*dt)
 if(p.rope&&!visible(point(p.x,p.y+1.55,p.z),p.rope))detach(p)
 if(p.rope){
  const a=p.rope,r=dist(a,pos)
  // Reel in slack, then constrain motion to the sphere and remove outward radial velocity.
  const reel=clamp(3+(p.y<6?5:0),0,8)
  p.length=Math.max(6,Math.min(p.length-reel*dt,r+.05))
  p.tension=Math.min(1,p.tension+dt*5)
  if(r>p.length){
   const stretch=Math.min(r-p.length,dt*(9+Math.abs(v.y)))
   const nx=(pos.x-a.x)/r,ny=(pos.y-a.y)/r,nz=(pos.z-a.z)/r
   const radial=nx*v.x+ny*v.y+nz*v.z
   const pull=Math.max(0,radial+reel)*p.tension
   v.x-=pull*nx;v.y-=pull*ny;v.z-=pull*nz
   // Counter the lateral pull when steering straight down an avenue.
   if(dir){
    const cross=v.z*dx-v.x*dz
    const correction=cross*(1-Math.exp(-dt*2.7))
    v.x+=dz*correction;v.z-=dx*correction
   }
   pos.x-=nx*stretch;pos.y-=ny*stretch;pos.z-=nz*stretch
  }
  if((a.x-p.x)*dx+(a.z-p.z)*dz < -9||p.y>a.y-1||r<5)detach(p)
 }
 p.wall=false
 const b=ground(pos.x,pos.z,.38)
 if(b&&p.y<b.y-.08&&pos.y<b.y){
  const side=Math.abs(p.x-b.x)>=b.w+.379?'x':'z'
  const w=side==='x'?b.w:b.d,sign=Math.sign(p[side]-b[side])||1
  pos[side]=b[side]+sign*(w+.38);v[side]=0
  if((side==='x'?x:z)*sign<-.12||i.swing){
   p.wall=true;detach(p);v.y=carrying?7.5:11.4;pos.y=p.y+v.y*dt
   p.face=side==='x'?-sign*Math.PI/2:sign>0?0:Math.PI
   if(pos.y>=b.y){pos[side]-=sign*.85;v.y=3.8;pos.y=b.y+.1;p.wall=false}
  }
 }
 p.x=clamp(pos.x,-242,242);p.z=clamp(pos.z,-242,242)
 const floor=ground(p.x,p.z,.379)?.y||0
 if(pos.y<=floor){
  if(!p.grounded&&v.y<-5)p.land=.23
  pos.y=floor;p.flip=0;v.y=0;p.grounded=true
  if(p.rope)detach(p,.12)
 }else p.grounded=false
 if(!p.wall&&!p.punch&&(p.webCD<.48||p.rope)){
  if(p.grounded&&dir)p.face=Math.atan2(x,-z)
  else if(!p.grounded&&Math.hypot(v.x,v.z)>1)p.face=Math.atan2(v.x,-v.z)
 }
 p.y=pos.y
 p.step+=dt*(p.wall?13:Math.min(17,Math.hypot(v.x,v.z)*1.58))
}

// Choosing a target is shared by the HUD and the authoritative room simulation.
export function webTarget(s:State,p:Hero,yaw:number){
 let id=-1,best=Infinity
 const fx=Math.sin(yaw),fz=-Math.cos(yaw)
 s.enemies.forEach((e,n)=>{
  const d=dist(p,e)
  if(e.dead||e.trap||d>36)return
  const forward=((e.x-p.x)*fx+(e.z-p.z)*fz)/Math.max(.01,Math.hypot(e.x-p.x,e.z-p.z))
  if(d>6&&forward<.12)return
  const score=d*(1.45-.45*forward)
  if(score<best&&visible(point(p.x,p.y+1.45,p.z),point(e.x,e.y+1,e.z))){best=score;id=n}
 })
 return id
}
function stopAttack(e:Enemy){e.target='';e.wind=0}
function bind(e:Enemy){
 e.from=point(e.x,e.y,e.z);e.trap=6;stopAttack(e)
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
export function tick(s:State,inputs:Map<string,Input>,dt:number){
 s.time+=dt
 for(const p of s.players){
  const i=inputs.get(p.id)||p.last
  const target=action(s,p)
  move(p,i,dt,s.carrier===p.id)
  if(i.rescue!==p.last.rescue){
   if(target==='Rescue'){s.carrier=p.id;p.dodge=p.flip=p.punch=0}
   else if(target==='Deliver'){p.score+=500;s.round++;drop(s)}
  }
  if(i.web!==p.last.web&&!p.webCD&&!(s.carrier===p.id&&p.rope)){
   p.shot=webTarget(s,p,i.yaw)
   if(p.shot>=0){
    const e=s.enemies[p.shot]
    p.face=Math.atan2(e.x-p.x,p.z-e.z);p.webCD=.9
    bind(e);e.hp=Math.max(1,e.hp-30)
   }
  }
  const special=i.power!==p.last.power&&!p.cd&&p.look.power!==0
  if(special)p.cd=7
  if(i.attack!==p.last.attack&&s.carrier!==p.id)p.attackQueue=.19
  const strike=p.attackQueue>0&&!p.punch&&p.webCD<.62&&s.carrier!==p.id
  if(strike){p.attackQueue=0;p.punch=.37;p.combo=(p.combo+1)%3}
  if(strike||special){
   for(const e of [...s.enemies].sort((a,b)=>dist(p,a)-dist(p,b))){
    const d=dist(p,e)
    if(e.dead||d>(special?13:2.95)||!visible(point(p.x,p.y+1,p.z),point(e.x,e.y+1,e.z)))continue
    p.face=Math.atan2(e.x-p.x,p.z-e.z)
    if(special&&p.look.power===2){if(!e.trap)bind(e);continue}
    e.hp-=e.trap?90:special?55:p.combo===0?42:32
    e.hit=.35;stopAttack(e)
    if(special){
     for(let n=0;n<11;n++){
      const x=e.x+Math.sin(p.face)*.45,z=e.z-Math.cos(p.face)*.45
      if((ground(x,z)?.y||0)===e.y&&!blocked(x,z,e.y)){e.x=x;e.z=z}else break
     }
    }
    if(e.hp<=0){e.dead=23;e.trap=0;e.pin=null;p.score+=100}
    if(!special)break
   }
  }
  p.last={...i}
 }
 s.enemies.forEach((e,n)=>{
  if(e.dead){
   e.dead-=dt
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
  if(e.hit) return
  if(e.wind){
   e.wind=Math.max(0,e.wind-dt)
   if(e.wind===0){
    const p=s.players.find(p=>p.id===e.target)
    if(p&&dist(p,e)<2.15&&!p.dodge&&!p.hit&&!(p.id===s.carrier&&dist(p,refuge(s))<6)){p.hp-=12;p.hit=.48}
    e.attack=1.35;e.target=''
   }
   return
  }
  const p=s.players.filter(p=>Math.abs(p.y-e.y)<2.5&&!(p.id===s.carrier&&dist(p,refuge(s))<6)).sort((a,b)=>dist(e,a)-dist(e,b))[0]
  const d=p?dist(e,p):Infinity,chase=p&&d<(e.y?9:21)
  const t=chase?p:point(e.home.x+Math.sin(s.time*.65+n)*2,0,e.home.z+Math.cos(s.time*.54+n)*1.6)
  const angle=Math.atan2(t.x-e.x,e.z-t.z)
  e.face+=Math.atan2(Math.sin(angle-e.face),Math.cos(angle-e.face))*Math.min(1,dt*12)
  const range=Math.hypot(t.x-e.x,t.z-e.z)
  const walking=range>(chase?1.36:.28)
  e.pace=walking?(chase?1:.34):0
  if(walking){
   const flank=chase&&d<9&&d>2.5?(n%2?1:-1)*.47:0
   let vx=Math.sin(angle+flank),vz=-Math.cos(angle+flank)
   for(const other of s.enemies)if(e!==other&&!other.dead&&dist(e,other)<1.18){vx+=e.x-other.x;vz+=e.z-other.z}
   const speed=dt*e.pace*(e.variant===1?3.3:4.15)
   if(!blocked(e.x+vx*speed,e.z,e.y))e.x+=vx*speed
   if(!blocked(e.x,e.z+vz*speed,e.y))e.z+=vz*speed
   e.step+=speed*2.6
  }else if(chase&&!e.attack&&d<1.9){e.wind=.48+.07*e.variant;e.target=p.id}
 })
 for(const p of s.players)if(p.hp<=0){
  const rescueFailed=s.carrier===p.id
  if(rescueFailed)drop(s)
  const b=rescueFailed?ground(s.woman.x,s.woman.z)!:buildings.reduce((a,b)=>dist(a,p)<dist(b,p)?a:b)
  Object.assign(p,hero(p.id,p.look),{x:b.x,y:b.y,z:rescueFailed?s.woman.z+4:b.z,score:p.score,cool:1,last:{...p.last}})
 }
}
function blocked(x:number,z:number,y:number){return (ground(x,z,y?-.7:.34)?.y||0)!==y}

