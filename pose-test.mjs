import {rig,clear} from './game/rig.ts'
import {hero,defaults,point,duration,contactTime} from './game/sim.ts'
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
const fighter=rig()
for(const move of [1,2,0,'low']){
 const combo=move==='low'?1:move
 const distance=combo===0?1.01:.825
 const opponent=point(0,0,-distance)
 if(move==='low')opponent.pin=point(0,.05,-distance)
 Object.assign(p,point(),{combo,guard:.84,step:0,land:0,punch:duration(combo)-contactTime(combo),v:point()})
 fighter.pose(3+combo,p,false,false,undefined,undefined,opponent)
 const limb=fighter.arms[combo===1?0:1]
 const tip=combo===0?limb.ankle.localToWorld(new Vector3(0,-.079,-.09)):limb.hand.localToWorld(new Vector3(0,-.088,0))
 const target=new Vector3(0,move==='low'?1.03:combo===0?1:combo===1?1.41:1.54,-distance)
 console.log('Strike',move,tip.toArray().map(v=>v.toFixed(3)))
 assert.ok(tip.distanceTo(target)<.20,'Attack reaches the opponent')
}
clear(fighter.root)
