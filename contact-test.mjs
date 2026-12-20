import assert from 'node:assert/strict'
import {Vector3,Scene} from 'three'
import {hero,defaults,initial,controls,point,tick,startStreet,ground} from './game/sim.ts'
import {streetStart,carPoint,grip} from './game/motor.ts'
import {rig,clear} from './game/rig.ts'
import {driverPose,boardingMotion,passengerPose} from './game/cars.ts'

const scene=new Scene(),figure=rig(),woman=rig(defaults,'woman'),driver=rig(defaults,'driver')
scene.add(figure.root,woman.root,driver.root)
const s=initial(),p=hero('host',defaults),i=controls(),npc=hero('npc',defaults)
s.players.push(p);const inputs=new Map([[p.id,i]])
startStreet(s);Object.assign(p,streetStart);i.rescue++
let worst=0,seen=0,passengerStep=0,last,seatCount=0
const car=s.cars[6],wp=new Vector3()
for(let n=0;n<1140;n++){
 if(n===155||n===740)i.car++
 tick(s,inputs,1/60)
 const time=s.time
 figure.root.position.copy(p);figure.root.rotation.y=-p.face
 const collar=driverPose(car,driver,npc,time)
 const blend=car.passenger
 const act=boardingMotion(car,collar)
 figure.pose(time,p,blend<1,false,undefined,undefined,undefined,act)
 passengerPose(scene,woman,figure,car,{pos:new Vector3().copy(car),angle:car.yaw},time)
 if(grip(car)>.995){
  for(const l of figure.arms){
   const knuckles=l.hand.localToWorld(new Vector3(0,-.071,0))
   const gap=knuckles.distanceTo(collar[l.s===1?0:1])
   if(gap>worst+.04)console.log('Grip',car.age,gap.toFixed(3))
   worst=Math.max(worst,gap);seen++
  }
 }
 woman.chest.getWorldPosition(wp)
 if(last&&blend>.02&&blend<.98)passengerStep=Math.max(passengerStep,wp.distanceTo(last))
 last=wp.clone()
 if(car.stage===2){
  assert.ok(wp.distanceTo(new Vector3().copy(carPoint(car,.42,.07)).setY(.6))<.12)
  seatCount++
 }
}
console.log('Grip count, max fist error, seat samples and max transfer delta',seen,worst,seatCount,passengerStep)
const wall=ground(0,0)
Object.assign(p,hero('host',defaults),point(0,0,wall.d+1))
i.z=1
let planted=0,slide=0,gap=0
const prev=new Map()
for(let n=0;n<170;n++){
 tick(s,inputs,1/60)
 if(!p.wall)continue
 figure.root.position.copy(p);figure.root.rotation.y=-p.face
 figure.pose(s.time,p)
 for(const l of figure.arms){
  for(const [joint,phase,contact] of [[l.hand,p.climbPhase+(l.s>0?.5:0),.322],[l.ankle,p.climbPhase+(l.s>0?0:.5),.289]]){
   if(phase%1>.56){prev.delete(joint);continue}
   const at=joint.getWorldPosition(new Vector3())
   if(prev.has(joint))slide=Math.max(slide,prev.get(joint).distanceTo(at))
   gap=Math.max(gap,Math.abs(at.z-(wall.d+.38-contact)))
   prev.set(joint,at);planted++
  }
 }
}
console.log('Contact samples, max slide, max offset',planted,slide,gap)
assert.ok(seen>90&&worst<.03&&seatCount>=110&&passengerStep<.10)
assert.ok(planted>300&&slide<.01&&gap<.015)
clear(scene)
console.log('PASS: planted palms and feet, grip at shirt seams, transfer continuity and passenger seat alignment')
