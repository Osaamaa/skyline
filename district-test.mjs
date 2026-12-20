import assert from 'node:assert/strict'
import {hero,initial,controls,tick,point,defaults,ground,buildings} from './game/sim.ts'
import {floorCount} from './game/life.ts'
import {apartments} from './game/rooms.ts'
import {Scene,Vector4} from 'three'
const b=ground(0,0),s=initial(),p=hero('test',defaults),i=controls(),inputs=new Map([[p.id,i]])
s.cars=[];s.enemies=[];s.players.push(p)
const run=n=>{while(n-->0)tick(s,inputs,1/60)}
for(let f=0;f<4;f++)for(let n=-1;n<=1;n++){
 const nx=[0,1,0,-1][f],nz=[1,0,-1,0][f]
 const span=(nx?b.d:b.w)*2/3
 Object.assign(p,hero('test',defaults),point(nx*(b.w+3)+nz*n*span,0,nz*(b.d+3)-nx*n*span))
 i.yaw=-f*Math.PI/2;i.z=1;run(24)
 assert.equal(p.room?.slot,n)
 if(!f)assert.equal(p.room.shop,[0,1,4][n+1])
 i.z=0
 for(const k of [1,2,3,floorCount(p.room),0]){
  i.destination=k;i.lift++;run(1);assert.equal(p.floor,k)
 }
 i.use++;run(1);assert.equal(p.room,null)
}
const openings=Array.from({length:3},()=>new Vector4()),update=apartments(new Scene(),openings)
Object.assign(p,hero('test',defaults),{wall:true,facade:buildings.indexOf(b),grounded:false,z:b.d+.38,y:5})
update(p,0)
const fixed=openings.map(o=>o.toArray())
for(let x=-8;x<8;x+=.1){p.x=x;update(p,1);assert.deepEqual(openings.map(o=>o.toArray()),fixed)}
console.log('PASS: twelve walk-in doors, floor selection, fixed apartment locations')