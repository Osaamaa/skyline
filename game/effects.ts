import * as T from 'three'
import type {Enemy} from './sim'
import {clamp} from './sim'
export function web(scene:T.Scene){
 // Radial anchor strands, crossed restraints, then two rings of short connecting strands.
 const pos=new T.BufferAttribute(new Float32Array(48*6),3)
 const mesh=new T.LineSegments(new T.BufferGeometry().setAttribute('position',pos),
  new T.LineBasicMaterial({color:0xe9f8ff,transparent:true,opacity:.92}))
 mesh.frustumCulled=false;scene.add(mesh)
 const anchors=Array.from({length:12},()=>new T.Vector3())
 const body=Array.from({length:12},()=>new T.Vector3())
 let k=0
 const line=(a:T.Vector3,b:T.Vector3)=>{
  pos.setXYZ(k++,a.x,a.y,a.z);pos.setXYZ(k++,b.x,b.y,b.z)
 }
 return (e:Enemy)=>{
  mesh.visible=!!e.pin&&e.trap<5.90&&!e.dead
  if(!mesh.visible||!e.pin)return
  k=0
  const wall=e.pin.y>e.y+.4,progress=clamp((5.91-e.trap)/.31,0,1)
  const f=Math.sin(e.face),g=-Math.cos(e.face)
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,x=Math.cos(a),y=Math.sin(a),w=(.94+(i%3)*.14)*x
   const center=body[i],anchor=anchors[i]
   if(wall){
    center.set(e.x-g*x*.36+f*.2,e.y+1.03+y*.52,e.z+f*x*.36+g*.2)
    anchor.set(e.pin.x-g*w+f*.04,e.pin.y+y*.98,e.pin.z+f*w+g*.04)
   }else{
    center.set(e.x+.27*x,e.y+.74+y*.26,e.z+.27*y)
    anchor.set(e.pin.x+w,e.pin.y+.02,e.pin.z+1.24*y)
   }
   anchor.lerp(center,1-progress);line(center,anchor)
  }
  for(let i=0;i<12;i++)line(body[i],body[(i+5)%12])
  for(let j=0;j<2;j++){
   for(let i=0;i<12;i++)anchors[i].lerp(body[i],.35)
   for(let i=0;i<12;i++)line(anchors[i],anchors[(i+1)%12])
  }
  pos.needsUpdate=true
  mesh.material.opacity=clamp(e.trap*.88,.25,.93)
 }
}
export function shadow(scene:T.Scene){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d')!,g=ctx.createRadialGradient(32,32,2,32,32,32)
 g.addColorStop(0,'#060916e6');g.addColorStop(.47,'#0a0a1866');g.addColorStop(1,'#0b0a1400')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
 mesh.rotation.set(-Math.PI/2,-.24,0,'YXZ');scene.add(mesh)
 return mesh
}
