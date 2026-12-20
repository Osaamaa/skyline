import assert from 'node:assert/strict'
import {command,axes} from './game/keys.ts'
import {controls,tick,initial,hero,defaults,point,dist,webTarget,visible,ground,refuge} from './game/sim.ts'
for(const [code,x,z] of [['ArrowUp',0,1],['ArrowDown',0,-1],['ArrowLeft',-1,0],['ArrowRight',1,0]]){
 assert.deepEqual(axes(new Set([code])),{x,z})
}
for(const [k,v] of Object.entries({Period:'web',Enter:'rescue',ShiftLeft:'swing',Space:'jump',Comma:'dodge',Slash:'attack'}))assert.equal(command(k),v)
function setup(){
 const s=initial(),c=controls(),p=hero('one',defaults),q=hero('two',defaults,1)
 s.players.push(p,q)
 const inputs=new Map([[p.id,c],[q.id,controls()]])
 const advance=n=>{for(let t=0;t<n;t++)tick(s,inputs,1/60)}
 return {s,p,q,c,advance}
}
{
 const {s,p,c,q,advance}=setup()
 const id=webTarget(s,p,0)
 assert.ok(id>=0)
 const e=s.enemies[id]
 c.web++;advance(20);assert.equal(p.shot,id);assert.ok(e.trap>5);assert.ok(e.pin.y-e.y<.1)
 assert.equal(q.hp,100);const pos=point(e.x,e.y,e.z);advance(90);assert.ok(dist(pos,e)<.001)
 advance(260);assert.equal(e.pin,null)
 assert.equal(visible(point(-24,1,0),point(26,1,0)),false)
}
{
 const {s,p,c,advance}=setup()
 Object.assign(p,point(23,0,4));const e=s.enemies[2];Object.assign(e,point(22,0,0))
 s.enemies=[e];c.web++;advance(38)
 assert.ok(e.trap>5);assert.ok(e.pin.y>1)
 assert.ok(dist(e,e.from)>2)
 const against=ground(e.x,e.z,.31);assert.ok(against)
 Object.assign(p,point(e.x+1.1,e.y,e.z));c.attack++;advance(1)
 assert.equal(p.score,0);advance(18)
 assert.equal(p.score,100);assert.ok(e.dead)
}
{
 const {s,p,c,advance}=setup()
 c.jump++;c.z=1;advance(20)
 assert.ok(p.y>34&&p.y<36)
 c.jump++;advance(1);assert.ok(p.flip)
 advance(30);c.jump++;advance(5);assert.ok(!p.flip)
 advance(12);assert.ok(p.grounded);assert.equal(p.y,32)
 c.swing=true;advance(20);const vel={...p.v}
 c.swing=false;advance(1);assert.ok(!p.rope);assert.ok(dist(vel,p.v)<1.3)
}
{
 const {s,p,c,advance}=setup()
 s.enemies=[s.enemies[6]]
 const e=s.enemies[0];Object.assign(e,point(0,32,3))
 advance(2);assert.ok(e.wind);assert.equal(p.hp,100)
 advance(20);c.dodge++;c.x=1;advance(30);assert.equal(p.hp,100)
}
console.log('PASS: arrows, action keys, ground and wall pins, cover, takedown, jump, release and timed dodge')
{
 const {s,p,c,advance}=setup()
 s.carrier=p.id
 c.web++;advance(1);assert.ok(s.enemies.some(e=>e.trap))
 Object.assign(p,refuge(s))
 s.enemies=[s.enemies[0]];Object.assign(s.enemies[0],refuge(s))
 advance(180);assert.equal(p.hp,100)
 p.hp=0;advance(1);assert.equal(s.carrier,'');assert.ok(dist(p,s.woman)<8)
}
console.log('PASS: free-hand shooting, protected drop-off and rescue retry')
