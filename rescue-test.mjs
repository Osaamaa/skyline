// Free roam replaces the former rescue mode.
import assert from 'node:assert/strict'
import {rig} from './game/rig.ts'
import {initial,hero,defaults,point,controls,tick,lakes,ground,buildings,lakeFloor} from './game/sim.ts'
const s=initial(),p=hero('one',defaults),actor=rig(),i=controls()
s.players.push(p);s.enemies=[]
assert.ok(!('woman' in s)&&!('carrier' in s)&&!('rescue' in i))
assert.ok(buildings.length>140&&lakes.length>=5)
for(const l of lakes){
 assert.ok(!ground(l.x,l.z))
 assert.equal(lakeFloor(l.x,l.z),0)
 assert.ok(lakeFloor(l.x+6,l.z)<-.5)
}
const map=new Map([[p.id,i]])
for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
 Object.assign(p,hero('one',defaults),{wall:true,grounded:false,face:angle})
 for(let n=0;n<90;n++){
  p.climbPhase=n/90;actor.pose(n/60,p)
 }
 p.wall=false;p.grounded=true
 for(let n=0;n<120;n++){
  p.step=n*.105;p.v.z=n===0?0:-9.6;actor.pose(1.5+n/60,p)
  for(const l of actor.arms){
   for(const j of [l.knee,l.ankle])assert.ok(Math.abs(j.rotation.y)+Math.abs(j.rotation.z)<.00001)
   assert.ok(l.knee.rotation.x<=0&&l.knee.rotation.x>-2.69)
  }
 }
}
Object.assign(p,hero('one',defaults),point(3,0,ground(0,0).d+.45))
i.z=1
let climbed=false
for(let n=0;n<1450;n++){
 tick(s,map,1/60);actor.pose(s.time,p)
 if(p.wall)climbed=true
 if(climbed&&p.grounded)break
}
assert.ok(climbed&&p.grounded&&p.y===32)
console.log('PASS: free roam, lake beds, bridges, wall to run leg reset and rooftop exit')
