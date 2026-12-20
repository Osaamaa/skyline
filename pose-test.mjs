import {rig,clear} from './game/rig.ts'
import {hero,defaults,point} from './game/sim.ts'
import {Vector3} from 'three'
import assert from 'node:assert/strict'
const adult=rig(),passenger=rig(defaults,'woman')
adult.socket.add(passenger.root)
const p=hero('host',defaults)
const where=node=>node.getWorldPosition(new Vector3())
const contact=(joint,target)=>target.worldToLocal(where(joint))
for(let i=0;i<150;i++){
 p.rope=i>40&&i<100?point(21,55,-10):null;p.grounded=i<40||i>120
 p.v=point(6,Math.sin(i)*14,-12);p.step=i*.1;p.land=i>120?.11:0
 adult.root.rotation.y=i*.13;adult.root.position.set(i*.14,Math.sin(i*.08)*10,8-i*.19)
 adult.pose(i/60,p,true,false,p.rope||undefined);passenger.pose(i/60,undefined,false,true)
 adult.root.updateMatrixWorld(true)
 const upper=contact(passenger.chest,adult.chest),hand=contact(adult.arms[0].hand,passenger.chest)
 const hands=passenger.arms.map(l=>contact(l.hand,adult.chest))
 if(!i)console.log({upper,hand,hands})
 assert.ok(upper.length()<.33)
 assert.ok(hand.length()<.24)
 for(const h of hands){assert.ok(h.z>0&&h.z<.23&&h.y>.36&&h.y<.62)}
}
clear(adult.root)
console.log('PASS: 150 carry pose samples with running, direction changes, swings, falling and landing')
