import assert from 'node:assert/strict'
import {hero,defaults,tick,point,initial,controls,dist,visible,reach,webTarget} from './game/sim.ts'

function setup(){
 const p=hero('hero',defaults),s=initial(),c=controls(),inputs=new Map([['hero',c]])
 s.players.push(p)
 const advance=(count=1)=>{for(let i=0;i<count;i++)tick(s,inputs,1/60)}
 return {p,s,c,advance}
}
for(const [x,z] of [[0,1],[1,0],[0,-1],[-1,0]]){
 const {p,c,s,advance}=setup()
 s.enemies=[];c.swing=true;c.x=x;c.z=z
 const anchors=new Set()
 let wall=0,air=0
 for(let n=0;n<420;n++){
  const v={...p.v},old=p.links
  advance()
  if(p.wall)wall++
  if(p.rope)anchors.add(p.tower)
  if(!p.grounded)air++
  if(p.links!==old&&n>5)assert.ok(dist(p.v,v)<3,'no kick when transferring')
 }
 console.log('Heading',x,z,'buildings',anchors.size,'air',air,'wall',wall)
 assert.ok(anchors.size>=3&&wall<35&&air>380)
 c.swing=false;const velocity={...p.v};advance();assert.ok(!p.rope&&dist(p.v,velocity)<2)
}
for(const side of [-1,1]){
 const {p,c,s,advance}=setup()
 s.enemies=[];c.swing=true;c.z=1;advance(75)
 c.x=side;c.z=0;const x=p.x;advance(62)
 assert.ok((p.x-x)*side>5&&p.v.x*side>9)
 c.swing=false;c.x=0;c.z=-1;const v=p.v.z;advance(24);assert.ok(p.v.z>v+1)
}
{
 const {p,c,s,advance}=setup()
 const e=s.enemies[6];s.enemies=[e]
 Object.assign(e,point(0,32,1.48))
 let impacts=0
 for(let t=0;t<145;t++){
  if(t%27===0)c.attack++
  const last=e.hp
  advance()
  if(t<10)assert.equal(e.hp,90)
  if(last>e.hp){
   assert.ok(dist(p,e)<reach(p.combo))
   impacts++;console.log('Contact',p.combo,dist(p,e).toFixed(3),'m')
  }
 }
 assert.equal(impacts,3);assert.equal(p.score,100)
}
{
 const {p,c,s,advance}=setup()
 const e=s.enemies[6];s.enemies=[e];Object.assign(e,point(0,32,3.1))
 c.attack++;advance(5);e.z=-3;advance(22);assert.equal(e.hp,90)
 c.attack++;advance(18);assert.equal(e.hp,90)
}
{
 const {p,c,s,advance}=setup()
 const e=s.enemies[6];s.enemies=[e];Object.assign(e,point(0,32,3.1))
 advance(22);p.x=1.7;advance(15);assert.equal(p.hp,100)
}
{
 const {p,c,s,advance}=setup()
 c.aim=6;c.web++;advance()
 assert.equal(p.shot,6);assert.ok(s.enemies[6].trap)
}
console.log('PASS: transfers, steering, coasting, step-in combo, misses, avoidance, reticle lock')
