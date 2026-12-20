import assert from 'node:assert/strict'
import {initial,hero,controls,defaults,tick,remove,point,dist,action,ground,destination,startStreet,buildings} from './game/sim.ts'
import {streetStart,nearCar,relative,carPoint,grip,LOAD,UNLOAD} from './game/motor.ts'
function setup(){
 const s=initial(),p=hero('pilot',defaults),i=controls()
 s.players.push(p)
 const input=new Map([[p.id,i]])
 const advance=(n=1)=>{while(n-->0)tick(s,input,1/60)}
 const until=(condition,n=600)=>{while(!condition()&&n-->0)advance();assert.ok(condition(),'Timed out '+condition)}
 return {s,p,i,input,advance,until}
}
function rescue(){
 const ctx=setup(),{s,p,i,advance}=ctx
 Object.assign(p,streetStart);startStreet(s)
 assert.equal(action(s,p),'Rescue')
 i.rescue++;advance(148)
 assert.equal(s.carrier,p.id)
 assert.equal(nearCar(s,p),6)
 i.car++;advance()
 assert.equal(s.cars[6].stage,LOAD)
 return ctx
}
{
 const {s,p,i,advance,until}=rescue()
 const c=s.cars[6]
 until(()=>c.passenger>.01)
 assert.ok(c.door>.98&&c.side===1&&c.npc)
 until(()=>c.stage===1)
 assert.equal(c.passenger,1);assert.equal(c.side,-1)
 until(()=>grip(c)>.94)
 assert.ok(!p.seated&&c.npc)
 until(()=>c.away>.41)
 assert.ok(grip(c)>.9&&!p.seated&&!c.npc)
 until(()=>c.stage===2)
 assert.ok(p.seated===1&&c.passenger===1&&!c.door)
 assert.equal(action(s,p),'')
 i.z=1
 until(()=>dist(destination(s),c)<15,750)
 i.z=0;i.brake=true
 until(()=>c.speed===0)
 i.brake=false
 console.log('Stopped',dist(destination(s),c).toFixed(2),'m from curb beacon')
 if(dist(destination(s),c)>4){
  i.z=Math.sign(destination(s).z-c.z)*.29;until(()=>dist(destination(s),c)<3.2)
  i.z=0
 }
 i.car++;advance()
 assert.equal(c.stage,3);assert.equal(c.passenger,1)
 until(()=>c.stage===UNLOAD)
 assert.ok(p.seated===0)
 until(()=>c.passenger<.62)
 assert.ok(c.door>.93&&c.side===1)
 until(()=>p.car<0)
 assert.equal(c.passenger,0);assert.equal(s.carrier,p.id)
 assert.equal(action(s,p),'Deliver')
 i.rescue++;advance()
 assert.equal(s.carrier,'');assert.equal(p.score,500);assert.equal(s.bay,null)
}
for(const phase of [LOAD,1,2,UNLOAD]){
 const {s,p,i,advance,until}=rescue(),c=s.cars[6]
 if(phase===UNLOAD){until(()=>c.stage===2);i.car++;advance()}
 until(()=>c.stage===phase)
 remove(s,p.id)
 assert.equal(s.carrier,'');assert.equal(c.owner,'');assert.equal(s.bay,null)
 assert.equal(c.door,0);assert.equal(c.passenger,0)
}
for(const yaw of [0,Math.PI/2,-Math.PI/2,Math.PI]){
 const {s,p,i,advance,until}=setup()
 s.enemies=[];s.cars=[]
 const b=ground(0,0)
 const dx=Math.round(Math.sin(yaw)),dz=-Math.round(Math.cos(yaw))
 Object.assign(p,point(-dx*(b.w+2),0,-dz*(b.d+2)))
 i.yaw=yaw;i.z=1
 until(()=>p.wall)
 until(()=>p.y>4)
 i.z=0;advance(24)
 const y=p.y,phase=p.climbPhase
 advance(36)
 assert.equal(p.y,y);assert.equal(p.climbPhase,phase)
 i.x=1;const old={...p};advance(30)
 assert.ok(dist(p,old)>1&&p.wall)
 i.x=0;i.z=-1;advance(40)
 assert.ok(p.y<y-1)
 i.z=1;until(()=>p.ledge,660)
 until(()=>p.grounded,55)
 assert.ok(p.y===b.y&&!p.wall)
}
{
 const {s,p,i,advance,until}=setup()
 s.cars=[];s.enemies=[]
 Object.assign(p,point(0,0,ground(0,0).d+2))
 i.z=1;until(()=>p.wall&&p.y>4)
 i.jump++;advance(6)
 assert.ok(!p.wall&&p.v.z>0&&p.v.y>0)
}
console.log('PASS: passenger transfer, occupied car, driver grip, park delivery, owner departure, four facades, idle grip, descent, mantle and wall jump')
