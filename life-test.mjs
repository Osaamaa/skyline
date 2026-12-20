import assert from 'node:assert/strict'
import {hero,initial,controls,tick,point,defaults,ground,lakes} from './game/sim.ts'
import {walker,nearby,entrance} from './game/life.ts'
const s=initial(),p=hero('test',defaults),i=controls(),inputs=new Map([[p.id,i]])
s.cars=[];s.enemies=[];s.players.push(p)
const run=n=>{while(n-->0)tick(s,inputs,1/60)}
const b=ground(0,0)
Object.assign(p,point(0,0,b.d+1))
assert.ok(entrance(p))
i.use++;run(1);assert.ok(p.room);i.z=1;run(90);assert.ok(p.z<0&&p.y>=1600)
i.lift++;run(1);assert.ok(p.upstairs);i.use++;run(1);assert.equal(p.room,null);assert.equal(p.y,0)
Object.assign(p,hero('test',defaults),point(-52,0,-41));i.z=0;p.x+=6;run(70)
assert.ok(p.swimming)
Object.assign(p,hero('test',defaults),point(337,0,0));i.x=1
run(125);assert.ok(p.swimming)
run(620);assert.ok(p.x<0&&p.swimming)
run(700);assert.ok(!p.swimming)
const w=nearby(s,point(0,0,19),36)[0]
Object.assign(p,hero('test',defaults),point(w.x+.85,0,w.z));i.x=0
i.attack++;run(20)
assert.ok(p.hits&&s.reactions[w.index].hit>s.time)
i.attack++;run(25)
assert.ok(s.reactions[w.index].down>s.time)
const q=nearby(s,p,38).find(q=>!q.down&&q.index!==w.index)
Object.assign(p,hero('test',defaults),point(q.x,2,q.z),{grounded:false});i.swing=true;i.z=1
run(2);assert.ok(s.reactions[q.index]?.until>s.time)
console.log('PASS: shop, sea crossing, swimming, pedestrian strikes, knockdown and flight reaction')