import assert from 'node:assert/strict'
import {initial,hero,controls,defaults,tick,remove,point,webTarget} from './game/sim.ts'
import {streetStart,nearCar,relative,carPoint} from './game/motor.ts'
import {command} from './game/keys.ts'

assert.equal(command('KeyC'),'web')
assert.equal(command('KeyG'),'car')
function setup(){
 const s=initial(),p=hero('pilot',defaults),i=controls()
 s.players.push(p)
 const input=new Map([[p.id,i]])
 const advance=(n)=>{while(n-->0)tick(s,input,1/60)}
 return {s,p,i,input,advance}
}
{
 const {p,s,i,input,advance}=setup()
 Object.assign(p,streetStart)
 const car=s.cars[6]
 advance(180)
 console.log('Street start',car.speed,nearCar(s,p),relative(car,p))
 assert.equal(nearCar(s,p),6)
 assert.equal(car.speed,0)
 assert.ok(relative(car,p).ahead>=3)
 const q=hero('guest',defaults)
 Object.assign(q,streetStart);q.x+=.25
 s.players.push(q);input.set(q.id,{...controls(),car:1})
 i.car++;advance(1)
 assert.equal(p.car,6);assert.equal(q.car,-1)
 remove(s,q.id)
 let open=false,evacuated=false
 for(let n=0;n<240;n++){
  advance(1)
  if(car.door>.9)open=true
  if(car.away>0&&p.seated<.5)evacuated=true
 }
 console.log('Boarded with seat status',p.seated)
 assert.ok(open&&evacuated&&!car.npc)
 assert.equal(car.stage,2);assert.equal(p.seated,1)
 const before=car.z
 i.z=1;advance(90)
 assert.ok(car.z>before+3)
 const angle=car.yaw;i.x=.4;advance(12)
 assert.ok(car.yaw>angle)
 i.brake=true;advance(70);assert.equal(car.speed,0)
 i.x=0;i.brake=false;i.z=-1;advance(30);assert.ok(car.speed<0)
 i.z=0;i.car++;advance(110)
 assert.equal(p.car,-1);assert.equal(car.owner,'')
 assert.ok(Math.abs(relative(car,p).side)>1.4)
 i.car++;advance(200);assert.equal(car.stage,2)
 remove(s,p.id);assert.equal(car.owner,'');assert.equal(car.speed,0)
}
{
 const {p,s,i,advance}=setup()
 const c=s.cars[6];s.cars=[c];s.enemies=[]
 Object.assign(c,{x:-27,z:0,yaw:Math.PI/2,owner:p.id,stage:2,npc:false})
 p.car=0;p.seated=1;i.z=1;advance(150)
 assert.ok(c.x< -16&&c.speed===0)
 const front=carPoint(c,0,2.3)
 assert.ok(front.x< -14)
}
{
 const {p,s,i,advance}=setup()
 const e=s.enemies[6];s.enemies=[e]
 Object.assign(e,point(p.x,32,p.z+7))
 assert.equal(webTarget(s,p,0),0)
 i.web++;advance(1);assert.ok(e.trap)
}
{
 const {s,p,advance}=setup()
 const car=s.cars[6];s.cars=[car]
 car.npc=false;car.z=0;car.speed=0;car.yaw=0
 const e=s.enemies[2]
 s.enemies=[e];Object.assign(e,point(car.x+2,0,0))
 Object.assign(p,point(car.x-2,0,0))
 for(let i=0;i<150;i++){
  advance(1)
  const at=relative(car,e)
  assert.ok(Math.abs(at.side)>=1.31||Math.abs(at.ahead)>=2.6,'Enemy outside car')
 }
}
console.log('PASS: traffic, stop distance, door, driver, seat lock, steering, brakes, reverse, wall, park, reentry, disconnect and C auto-target')
