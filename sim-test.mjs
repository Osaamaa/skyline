import assert from 'node:assert/strict'
import {tick,initial,defaults,hero,controls,action,remove,dist,point,refuge} from './game/sim.ts'
const p=hero('host',defaults),c=controls(),s=initial(),input=new Map([['host',c]])
s.players.push(p)
function advance(n){while(n-->0)tick(s,input,1/60)}
c.z=1;advance(52)
assert.equal(action(s,p),'Rescue')
c.rescue++;c.swing=true;advance(58)
assert.equal(s.carrier,p.id);assert.ok(p.rope)
c.swing=false;c.z=0;advance(145)
console.log('Landing distance:',dist(p,refuge(s)))
for(let n=0;n<180&&action(s,p)!=='Deliver';n++){
 const safe=refuge(s);c.x=safe.x-p.x;c.z=p.z-safe.z;advance(1)
}
c.x=c.z=0
assert.equal(action(s,p),'Deliver')
c.rescue++;advance(1)
assert.equal(p.score,500);assert.equal(s.round,1)
advance(105)
const enemy=s.enemies.find(e=>dist(e,p)<9)
assert.ok(enemy)
for(let i=0;i<9;i++){c.attack++;advance(24)}
assert.ok(p.score>=600)
p.look={...defaults,power:2};Object.assign(p,s.enemies[2].home)
c.power++;advance(1);assert.ok(s.enemies.some(e=>e.trap>0))
p.hp=0;advance(1);assert.equal(p.hp,100);assert.ok(p.y>0)
const alt=hero('guest',defaults);s.players.push(alt);s.carrier='guest';remove(s,'guest');assert.equal(s.carrier,'')
let held=0,last=null,swaps=0
Object.assign(p,hero('host',defaults))
for(let n=0;n<1200;n++){
 c.swing=n%100<80;c.z=1;c.yaw=Math.floor(n/300)*1.57
 advance(1)
 assert.ok(Number.isFinite(p.y)&&p.y>=0&&Math.abs(p.x)<=242)
 if(p.rope){held++;if(last!==p.rope)swaps++}
 last=p.rope
}
assert.ok(swaps>=3&&held>60)
console.log('PASS: rescue, landing, delivery, melee, trap, respawn, dropped civilian and '+swaps+' swing attachments')


