import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function sedan(){
 const parts:T.BufferGeometry[]=[]
 function paint(g:T.BufferGeometry,c:string){
  g.deleteAttribute('uv')
  const colors=new Float32Array(g.getAttribute('position').count*3),color=new T.Color(c)
  for(let i=0;i<colors.length;i+=3)color.toArray(colors,i)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  parts.push(g)
 }
 // Rounded sections along the wheelbase, including the windshield rake.
 function loft(color:string,sections:number[][]){
  const v:number[]=[],f:number[]=[]
  for(let i=0;i<sections.length;i++){
   const [z,w,top,bottom]=sections[i]
   for(const [x,y] of [[-.82,1],[.82,1],[.97,.84],[1,.33],[.93,0],[-.93,0],[-1,.33],[-.97,.84]]){
    v.push(x*w,bottom+(top-bottom)*y,z)
   }
   if(i===0)continue
   for(let j=0;j<8;j++){
    const a=(i-1)*8+j,b=(i-1)*8+(j+1)%8
    f.push(a,a+8,b,b,a+8,b+8)
   }
  }
  const end=(sections.length-1)*8
  for(let j=1;j<7;j++)f.push(0,j,j+1,end,end+j+1,end+j)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(f);g.computeVertexNormals();paint(g,color)
 }
 loft('#ffffff',[[-2.23,.81,.8,.35],[-2.09,.94,.94,.19],[-1.33,.974,.96,.17],[.95,.98,.87,.17],[1.97,.92,.78,.2],[2.26,.81,.64,.28]])
 loft('#263348',[[-1.71,.82,.93,.88],[-.86,.818,1.39,.87],[-.56,.81,1.44,.87],[.42,.815,1.41,.86],[1.27,.873,.9,.86]])
 loft('#ffffff',[[-.94,.72,1.397,1.35],[-.58,.75,1.46,1.39],[.42,.746,1.446,1.39],[.53,.71,1.39,1.36]])
 const strip=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>paint(new T.BoxGeometry(w,h,d).translate(x,y,z),c)
 for(const s of [-1,1]){
  for(const side of [-1,1]){
   const wheel=(radius:number,x:number,c:string)=>paint(new T.CylinderGeometry(radius,radius,.185,18).rotateZ(Math.PI/2).translate(s*x,.32,side*1.39),c)
   wheel(.335,.895,'#080910');wheel(.212,.902,'#a9b3c5');wheel(.116,.91,'#282c32')
  }
  strip(s*.62,.586,2.255,.398,.113,.081,'#ffffef')
  strip(s*.622,.695,-2.224,.39,.11,.035,'#f13522')
  strip(s*.925,.99,.66,.26,.106,.165,'#171a27')
  strip(s*.825,1.098,-.11,.049,.493,.095,'#10131d')
  strip(s*.963,.267,0,.044,.071,2.22,'#141624')
 }
 strip(0,.445,2.261,.902,.192,.04,'#0a0c13');strip(0,.532,-2.24,.431,.135,.032,'#ddd7b1')
 const body=mergeGeometries(parts)
 parts.forEach(g=>g.dispose())
 return body
}
export function traffic(scene:T.Scene){
 const cars=new T.InstancedMesh(sedan(),new T.MeshPhongMaterial({vertexColors:true,specular:0x8d7863,shininess:25}),48)
 const mat=new T.Matrix4(),c=new T.Color()
 cars.frustumCulled=false;cars.castShadow=true;cars.receiveShadow=true
 scene.add(cars)
 for(let j=0;j<48;j++)cars.setColorAt(j,c.set(['#e8a63e','#607893','#bdc4cc','#43455b','#9f473d','#d4ccc5'][j%6]))
 return (t:number)=>{
  for(let j=0;j<48;j++){
   const axis=j>=24,side=j%2?1:-1
   const lane=Math.floor(j%16/2)-4,position=(t*(8+(j%16)*.37)+Math.floor(j/16)*166+(j%16)*39)%484-242
   const x=lane*52+26+side*2.56,z=side*position
   mat.makeRotationY((axis?Math.PI/2:0)+(side<0?Math.PI:0))
   cars.setMatrixAt(j,mat.setPosition(axis?z:x,0,axis?x:z))
  }
  cars.instanceMatrix.needsUpdate=true
 }
}
