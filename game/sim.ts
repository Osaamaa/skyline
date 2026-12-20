export const powers=['Air Dash','Shockwave','Tether Trap']
export const defaults={name:'Rook',color:'#ff712d',mask:0,pattern:0,power:0,glow:true}
export type Look=typeof defaults
export type Point={x:number,y:number,z:number}
export const point=(x=0,y=0,z=0)=>({x,y,z})
export const clamp=(v:number,l:number,h:number)=>Math.min(h,Math.max(l,v))
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const controls=()=>({x:0,z:0,yaw:0,swing:false,jump:0,dodge:0,attack:0,power:0,rescue:0})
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
 buildings.push({...point(x,i===0&&j===-2?26:h,z),w:14+rand()*4,d:14+rand()*4})
}
export function ground(x:number,z:number,margin=0){return buildings.find(b=>Math.abs(x-b.x)<b.w+margin&&Math.abs(z-b.z)<b.d+margin)}
export const start=point(0,32,4)
const sites=[point(-2.25,32,-6),...buildings.filter(b=>b.y<53&&Math.abs(b.x)+Math.abs(b.z)<=182&&b.y!==32)]
export const refuge=(s:State)=>parks[(s.round+2)%parks.length]
export function hero(id:string,look:Look,slot=0){
 return {...start,x:slot*1.6,id,look,v:point(),face:0,hp:100,score:0,grounded:true,wall:false,rope:null as Point|null,length:0,
  flip:0,dodge:0,hit:0,cd:0,punch:0,combo:0,land:0,step:0,last:controls(),cool:0}
}
export type Hero=ReturnType<typeof hero>
function foe(i:number){
 const x=[-6,7,26,26,-26,-26,78,78][i],z=[-42,-51,1,-5,24,19,-26,-20][i]
 return {...point(x,0,z),home:point(x,0,z),hp:90,face:0,step:0,hit:0,trap:0,attack:0,dead:0}
}
export type Enemy=ReturnType<typeof foe>
export function initial(){return {players:[] as Hero[],enemies:Array.from({length:8},(_,i)=>foe(i)),woman:{...sites[0]},carrier:'',round:0,time:0}}
export type State=ReturnType<typeof initial>
export function action(s:State,p:Hero){
 if(s.carrier===p.id)return dist(p,refuge(s))<6&&p.grounded?'Deliver':''
 if(!s.carrier&&dist(p,s.woman)<3.5)return 'Rescue'
 return ''
}
export function drop(s:State){s.carrier='';s.woman={...sites[s.round%sites.length]}}
export function remove(s:State,id:string){if(s.carrier===id)drop(s);s.players=s.players.filter(p=>p.id!==id)}
function latch(p:Hero,x:number,z:number){
 let best=Infinity,anchor:Point|null=null
 for(const b of buildings){
  const a=point(clamp(p.x,b.x-b.w,b.x+b.w),Math.min(b.y,p.y+50),clamp(p.z,b.z-b.d,b.z+b.d))
  const dx=a.x-p.x,dz=a.z-p.z,front=dx*x+dz*z,r=Math.hypot(dx,dz)
  if(a.y<p.y+6||r>102||r<2||front<-12)continue
  const score=Math.abs(front-32)+Math.abs(dx*z-dz*x)*.75+.15*Math.abs(a.y-p.y-32)
  if(score<best){anchor=a;best=score}
 }
 if(anchor){
  p.rope=anchor;p.length=dist(p,anchor)
  p.v.y=Math.max(8,p.v.y+4);p.v.x+=x*9;p.v.z+=z*9;p.grounded=false
 }
}
function move(p:Hero,i:Input,dt:number,carrying:boolean){
 const v=p.v,old=p.last,fx=Math.sin(i.yaw),fz=-Math.cos(i.yaw)
 const len=Math.max(1,Math.hypot(i.x,i.z)),x=(-fz*i.x+fx*i.z)/len,z=(fx*i.x+fz*i.z)/len
 const speed=carrying?9:12
 for(const k of ['flip','dodge','hit','cd','punch','land','cool'] as const)p[k]=Math.max(0,p[k]-dt)
 if((x||z)&&!p.punch)p.face=Math.atan2(x,-z)
 if(i.jump!==old.jump){
  if(p.grounded||p.wall){v.y=14;p.grounded=false}
  else if(!p.flip&&!carrying){p.flip=.62;v.y=Math.max(4,v.y)}
 }
 if(i.dodge!==old.dodge&&!p.cool){
  p.dodge=.32;p.cool=.85;v.x=(x||z?x:fx)*22;v.z=(x||z?z:fz)*22
 }
 if(!i.swing&&p.rope){p.rope=null;v.y=Math.min(22,Math.max(7,v.y+7));v.x+=fx*5;v.z+=fz*5}
 if(i.swing&&!p.rope)latch(p,fx,fz)
 if(i.power!==old.power&&!p.cd&&p.look.power===0){p.cd=4;v.x=fx*43;v.z=fz*43;v.y=9;p.grounded=false}
 if(carrying&&!p.rope&&!x&&!z&&!p.grounded){v.x*=Math.exp(-dt*2.6);v.z*=Math.exp(-dt*2.6)}
 if(!p.dodge&&!(p.look.power===0&&p.cd>3.65)){
  if(p.grounded){v.x+=(x*speed-v.x)*Math.min(dt*16,1);v.z+=(z*speed-v.z)*Math.min(dt*16,1)}
  else {
   const thrust=p.rope?19:12
   v.x+=(x*thrust+(p.rope?fx*10:0)-v.x*.28)*dt
   v.z+=(z*thrust+(p.rope?fz*10:0)-v.z*.28)*dt
  }
 }
 let cap=Math.max(1,Math.hypot(v.x,v.z)/43);v.x/=cap;v.z/=cap
 v.y=Math.max(-44,v.y-27*dt)
 let pos=point(p.x+v.x*dt,p.y+v.y*dt,p.z+v.z*dt)
 if(p.rope){
  const a=p.rope,r=dist(a,pos)
  p.length=Math.max(8,p.length-6*dt)
  if(r>p.length){
   for(const k of ['x','y','z'] as const){pos[k]=a[k]+(pos[k]-a[k])*p.length/r;v[k]=(pos[k]-p[k])/dt}
  }
  if((a.x-p.x)*fx+(a.z-p.z)*fz < -10||p.y>a.y+1)p.rope=null
 }
 p.wall=false
 const b=ground(pos.x,pos.z,.35)
 if(b&&p.y<b.y-.15&&pos.y<b.y){
  const side=Math.abs(p.x-b.x)>=b.w+.349?'x':'z'
  const w=side==='x'?b.w:b.d
  const sign=Math.sign(p[side]-b[side])||1
  pos[side]=b[side]+sign*(w+.35);v[side]=0
  if((side==='x'?x:z)*sign<-.1||i.swing){
   p.wall=true;p.rope=null;v.y=carrying?9:14;pos.y=p.y+v.y*dt
   if(pos.y>=b.y){pos[side]-=sign*.8;v.y=5;pos.y=b.y+.1;p.wall=false}
  }
 }
 p.x=clamp(pos.x,-242,242);p.z=clamp(pos.z,-242,242)
 const floor=ground(p.x,p.z,.349)?.y||0
 if(pos.y<=floor){
  if(!p.grounded&&v.y<-6)p.land=.24
  pos.y=floor;p.flip=0;v.y=0;p.grounded=true
 }else p.grounded=false
 p.y=pos.y
 p.step+=dt*(p.wall?14:Math.min(18,Math.hypot(v.x,v.z)*1.4))
}
export function tick(s:State,inputs:Map<string,Input>,dt:number){
 s.time+=dt
 for(const p of s.players){
  const i=inputs.get(p.id)||p.last
  move(p,i,dt,s.carrier===p.id)
  const target=action(s,p)
  if(i.rescue!==p.last.rescue){
   if(target==='Rescue')s.carrier=p.id
   else if(target==='Deliver'){p.score+=500;s.round++;drop(s)}
  }
  const special=i.power!==p.last.power&&!p.cd&&p.look.power!==0
  if(special)p.cd=7
  const strike=i.attack!==p.last.attack&&!p.punch&&s.carrier!==p.id
  if(strike){p.punch=.36;p.combo=(p.combo+1)%3}
  if(strike||special){
   for(const e of [...s.enemies].sort((a,b)=>dist(p,a)-dist(p,b))){
    const d=dist(p,e)
    if(e.dead||d>(special?13:3.5))continue
    p.face=Math.atan2(e.x-p.x,p.z-e.z)
    if(special&&p.look.power===2){e.trap=5;continue}
    e.hp-=special?55:32;e.hit=.32
    if(special){
     for(let n=0;n<12;n++){
      let x=e.x+Math.sin(p.face)*.5,z=e.z-Math.cos(p.face)*.5
      if(!ground(x,z,.4)){e.x=x;e.z=z}
     }
    }
    if(e.hp<=0){e.dead=22;p.score+=100}
    if(!special)break
   }
  }
  if(p.hp<=0){
   if(s.carrier===p.id)drop(s)
   const b=buildings.reduce((a,b)=>dist(a,p)<dist(b,p)?a:b)
   Object.assign(p,hero(p.id,p.look),{x:b.x,y:b.y,z:b.z,score:p.score,cool:1})
  }
  p.last={...i}
 }
 s.enemies.forEach((e,n)=>{
  if(e.dead){e.dead-=dt;if(e.dead<=0){
   const next=foe(n),spot=parks[(Math.floor(s.time/22)+n%2)%parks.length]
   next.x=spot.x+(n-4)*2;next.z=spot.z+7-n%3;next.home=point(next.x,0,next.z);s.enemies[n]=next
  }return}
  e.hit=Math.max(0,e.hit-dt);e.trap=Math.max(0,e.trap-dt);e.attack=Math.max(0,e.attack-dt)
  if(e.hit||e.trap)return
  const p=s.players.filter(p=>p.y<4).sort((a,b)=>dist(e,a)-dist(e,b))[0]
  const chase=p&&dist(p,e)<20
  const t=chase?p:point(e.home.x+Math.sin(s.time*.63+n)*3,0,e.home.z+Math.cos(s.time*.5+n)*3)
  e.face=Math.atan2(t.x-e.x,e.z-t.z)
  if(dist(t,e)>(chase?1.55:.2)){
   const speed=dt*(chase?4:1.2),x=e.x+Math.sin(e.face)*speed,z=e.z-Math.cos(e.face)*speed
   if(!ground(x,e.z,.4))e.x=x
   if(!ground(e.x,z,.4))e.z=z
   e.step+=speed*2
  }else if(chase&&!e.attack){e.attack=1.25;
 if(!p.dodge&&!p.hit){p.hp-=10;p.hit=.45}}
 })
}



