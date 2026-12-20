import * as T from 'three'
import type {Hero} from './sim'

export type Motion={
 passenger?:number
 duck?:number
 pull?:number
 bend?:number
 collar?:[T.Vector3,T.Vector3]
}

const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const down=vec(0,-1,0)
const ease=(t:number)=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u)}
// Solve both segments against a target and a bend direction. The pole keeps
// elbows outside the torso and knees clear of the wall.
export function solve(upper:T.Group,lower:T.Group,a:number,b:number,goal:T.Vector3,pole:T.Vector3){
 const ray=goal.clone().sub(upper.position)
 const d=Math.max(.08,Math.min(a+b-.0005,ray.length()))
 ray.normalize()
 const along=(a*a-b*b+d*d)/(2*d)
 const height=Math.sqrt(Math.max(0,a*a-along*along))
 const joint=pole.addScaledVector(ray,-pole.dot(ray)).normalize().multiplyScalar(height).addScaledVector(ray,along)
 upper.quaternion.setFromUnitVectors(down,joint.clone().normalize())
 const end=ray.multiplyScalar(d).sub(joint).normalize().applyQuaternion(upper.quaternion.clone().invert())
 lower.quaternion.setFromUnitVectors(down,end)
}

type Limb={s:number,leg:T.Group,knee:T.Group,ankle:T.Group,arm:T.Group,elbow:T.Group,hand:T.Group}
function orient(parent:T.Group,root:T.Group,joint:T.Group,rx:number,rz:number){
 const local=parent.getWorldQuaternion(new T.Quaternion()).invert()
 local.multiply(root.getWorldQuaternion(new T.Quaternion()))
 joint.quaternion.copy(local.multiply(new T.Quaternion().setFromEuler(new T.Euler(rx,0,rz))))
}
// A hand or foot stays planted for 56% of a stride. Travel is measured in world
// distance so a slower climb or a pause doesn't make the contact points slide.
function stride(phase:number){
 const t=phase%1
 const u=(t-.56)/.44
 const shift=.98*(.28-t+ease(u))
 return {shift,lift:t>.56?Math.sin(u*Math.PI)**2:0}
}
export function cling(root:T.Group,body:T.Group,chest:T.Group,l:Limb,h:Hero,carrying:boolean,freeHand:boolean){
 const {s,arm,elbow,hand,leg,knee,ankle}=l
 const phase=h.climbPhase+(s>0?.5:0),top=h.ledge
 const foot=stride(phase+.5),palm=stride(phase)
 const mount=ease((top-.18)/.52),release=ease((top-.52)/.45)
 const target=(parent:T.Group,v:T.Vector3)=>parent.worldToLocal(root.localToWorld(v))
 const old=[leg,knee,ankle,arm,elbow,hand].map(j=>j.quaternion.clone())
 // Draw a knee over the parapet before straightening the supporting leg.
 const footX=s*.254+foot.shift*h.climbU*.72
 const shoe=vec(footX,.486+foot.shift*h.climbV,-.289+.148*foot.lift)
 if(top){
  const kneeUp=ease((top-(s===1?.05:.32))/.39)
  shoe.y+=(.60-shoe.y)*kneeUp
  shoe.z-=.14*kneeUp
 }
 solve(leg,knee,.445,.443,target(body,shoe),vec(s*1.25,.64,.12))
 orient(knee,root,ankle,Math.PI*.5*(1-mount),-.12*s)
 if(!freeHand&&(!carrying||s===1)){
  const x=s*.315+palm.shift*h.climbU
  const wrist=vec(x,1.565+palm.shift*h.climbV,-.322+.16*palm.lift)
  if(top){
   wrist.y+=(1.18-.39*mount-wrist.y)*ease(top/.24)
   wrist.z-=.085*ease(top/.22)
  }
  solve(arm,elbow,.306,.283,target(chest,wrist),vec(1.12*s,-.47,.83))
  orient(elbow,root,hand,Math.PI-.12,-s*.16)
 }
 if(release)[leg,knee,ankle,arm,elbow,hand].forEach((j,n)=>j.quaternion.slerp(old[n],release))
}
