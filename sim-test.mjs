import assert from 'node:assert/strict'
import {tick,initial,defaults,hero,controls,remove,dist,point} from './game/sim.ts'
const p=hero('host',defaults),c=controls(),s=initial(),input=new Map([['host',c]])
s.players.push(p)
function advance(n){while(n-->0)tick(s,input,1/60)}
p.look={...defaults,power:2};Object.assign(p,s.enemies[2].home)
c.power++;advance(1);assert.ok(s.enemies.some(e=>e.trap>0))
p.hp=0;advance(1);assert.equal(p.hp,100);assert.ok(p.y>0)
const alt=hero('guest',defaults);s.players.push(alt);remove(s,'guest');assert.equal(s.players.length,1)
let held=0,last=null,swaps=0
Object.assign(p,hero('host',defaults))
for(let n=0;n<1200;n++){
 c.swing=n%100<80;c.z=1;c.yaw=Math.floor(n/300)*1.57
 advance(1)
 assert.ok(Number.isFinite(p.y)&&p.y>=-1.1&&Math.abs(p.x)<=390)
 if(p.rope){held++;if(last!==p.rope)swaps++}
 last=p.rope
}
assert.ok(swaps>=3&&held>60)
console.log('PASS: trap, respawn, guest removal and '+swaps+' swing attachments')


