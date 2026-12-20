import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {rig} from './rig'
import {clamp,defaults,hero} from './sim'
import {type Car,carBlend,grip,gripStart,gripEnd,LOAD,UNLOAD} from './motor'

// All vehicles use the same local frame. Forward is -Z and the axles are 2.72 m apart.
function coachwork(){
 const pieces=new Map<string,T.BufferGeometry[]>()
 const white='#ffffff',dark='#10151e',rubber='#090c12',alloy='#bac1cc',lining='#212732'
 function paint(layer:string,c:string,geo:T.BufferGeometry){
  const g=geo.index?geo.toNonIndexed():geo
  g.deleteAttribute('uv')
  const a=new Float32Array(g.attributes.position.count*3),tint=new T.Color(c)
  for(let j=0;j<a.length;j+=3)tint.toArray(a,j)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  if(!pieces.has(layer))pieces.set(layer,[])
  pieces.get(layer)!.push(g)
 }
 function trim(layer:string,c:string,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0,roll=0,sweep=0){
  paint(layer,c,new T.BoxGeometry(w,h,d).rotateX(tilt).rotateZ(roll).rotateY(sweep).translate(x,y,z))
 }
 function panel(layer:string,c:string,...points:number[][]){
  const verts:number[]=[]
  for(let i=2;i<points.length;i++)verts.push(...points[0],...points[i-1],...points[i])
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals();paint(layer,c,geo)
 }
 function loft(layer:string,c:string,sections:number[][]){
  const points:number[]=[],faces:number[]=[]
  sections.forEach(([z,w,h,l],i)=>{
   const cross=[[-.54,1],[.54,1],[.86,.95],[.975,.82],[1,.63],[.976,.26],[.988,.12],[.899,0],[-.899,0],[-.988,.12],[-.976,.26],[-1,.63],[-.975,.82],[-.86,.95]]
   for(const [x,y] of cross)points.push(w*x,l+(h-l)*y,z)
   const n=cross.length
   if(!i)return
   for(let j=0;j<n;j++){
    const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n
    faces.push(a,a+n,b,b,a+n,b+n)
   }
   if(i===sections.length-1)for(let j=1;j<n-1;j++)faces.push(0,j,j+1,n*i,n*i+j+1,n*i+j)
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(faces);geo.computeVertexNormals()
  paint(layer,c,geo)
 }
 loft('body',white,[[-2.31,.74,.66,.27],[-2.22,.915,.79,.19],[-2,.978,.83,.17],[-1.47,1.003,.904,.164],[-1,.992,.922,.16],[-.82,.974,.936,.16]])
 loft('body',white,[[.34,.962,.919,.16],[1.35,1.006,.988,.167],[2.06,.98,.965,.174],[2.29,.882,.899,.236],[2.337,.753,.818,.27]])
 loft('body',white,[[-.42,.717,1.442,1.399],[-.24,.764,1.487,1.41],[.37,.783,1.51,1.425],[.837,.742,1.47,1.402],[.947,.71,1.408,1.382]])
 trim('fittings',dark,0,.211,0,1.81,.159,3.58)
 trim('fittings',lining,0,.789,-.735,1.77,.157,.386)
 trim('fittings',dark,0,.935,1.24,1.68,.083,.849)
 // Windscreens, A-pillars, B-pillars and fixed quarter glass.
 panel('glass',white,[-.89,.904,-1.077],[.89,.904,-1.077],[.734,1.426,-.384],[-.734,1.426,-.384])
 panel('glass',white,[-.718,1.42,.9],[.718,1.42,.9],[.857,.973,1.727],[-.857,.973,1.727])
 for(const sign of [-1,1]){
  const side=sign===-1?'L':'R'
  trim('fittings',dark,.895*sign,.174,0,.127,.095,2.29)
  trim('body',white,sign*.817,1.18,-.719,.076,.072,.92,-.648,.17*sign,-.155*sign)
  trim('fittings',dark,sign*.862,1.17,.364,.066,.596,.106,0,.26*sign)
  panel('glass',white,[.936*sign,.918,.4],[.775*sign,1.407,.4],[.738*sign,1.398,.854],[.922*sign,.964,1.43])
  panel('body',white,[sign*.736,1.424,.836],[sign*.763,1.445,.848],[sign*.904,.97,1.794],[sign*.948,.947,1.388])
  trim('fittings',alloy,.94*sign,.934,.908,.024,.025,1.095,-.045)
  // Doors have their own hinge transform, including the frame, glass and mirrors.
  loftDoor(sign,side)
  trim(side+'trim',dark,.91*sign,.637,-.25,.093,.521,1.038)
  trim(side+'trim',alloy,.96*sign,.911,-.237,.024,.025,1.17)
  trim(side+'trim',dark,.848*sign,1.16,.298,.047,.555,.04,0,.29*sign)
  trim(side+'trim',dark,.812*sign,1.17,-.678,.066,.043,.824,-.679,.15*sign,-.15*sign)
  panel(side+'glass',white,[.944*sign,.914,-.975],[.742*sign,1.423,-.364],[.767*sign,1.423,.3],[.935*sign,.914,.3])
  trim(side+'trim',dark,sign*.987,.982,-.698,.182,.045,.055)
  trim(side,white,sign*1.07,1.031,-.691,.197,.106,.175,.2,0,-sign*.14)
  trim(side+'trim',alloy,sign*1.071,1.022,-.601,.16,.07,.014)
  trim(side+'trim',alloy,.979*sign,.797,.162,.034,.034,.19)
  trim(side+'trim',dark,.962*sign,.534,.326,.02,.71,.015)
  // Upholstery, headrests and side bolsters.
  for(const z of [.27,1.15]){
   trim('fittings',lining,sign*.418,.662,z,.637,.694,.171,.15)
   trim('fittings',dark,sign*.418,.411,z-.22,.646,.141,.622)
   trim('fittings',lining,sign*.418,1.083,z+.067,.31,.243,.146,.1)
  }
  for(const z of [-1.36,1.36]){
   const disc=(r:number,w:number,x:number,c:string)=>paint('fittings',c,new T.CylinderGeometry(r,r,w,32).rotateZ(Math.PI/2).translate(sign*x,.349,z))
   disc(.377,.082,.975,dark);disc(.344,.209,.936,rubber);disc(.236,.016,1.043,alloy);disc(.211,.016,1.053,lining)
   disc(.137,.018,1.064,'#434857')
  }
  for(let i=0;i<6;i++)trim('fittings',dark,sign*(.413+.101*i),.453,-2.27,.033,.133,.029,0,.14*sign)
  trim('fittings',dark,sign*.633,.645,-2.256,.474,.128,.137,-.08,-sign*.035,sign*-.25)
  trim('lights','#f4faff',sign*.628,.688,-2.331,.441,.028,.048,0,sign*.128,-sign*.254)
  trim('lights','#b8dcff',sign*.733,.634,-2.315,.176,.027,.036,0,.083*sign,-sign*.254)
  trim('lights','#ff7732',sign*.858,.625,-2.243,.028,.047,.153)
  trim('fittings',dark,sign*.652,.726,2.305,.526,.146,.085,0,0,sign*.244)
  trim('rear','#ff3225',sign*.641,.764,2.356,.54,.051,.037,0,-.065*sign,sign*.204)
  trim('rear','#ff2316',sign*.787,.713,2.328,.243,.027,.03,0,-.065*sign,sign*.204)
  trim('fittings',dark,sign*.617,.286,2.305,.372,.134,.072)
  trim('fittings',alloy,sign*.626,.276,2.349,.241,.067,.061)
  trim('fittings',rubber,sign*.626,.276,2.388,.208,.048,.016)
 }
 paint('fittings',dark,new T.TorusGeometry(.177,.017,8,24).rotateX(.38).translate(-.42,.867,-.519))
 trim('fittings',dark,-.42,.85,-.536,.298,.046,.056)
 trim('fittings',dark,0,.419,-2.304,.98,.245,.073)
 for(let j=0;j<4;j++)trim('fittings',lining,0,.342+j*.049,-2.346,.966,.021,.015)
 trim('fittings',rubber,0,.192,-2.205,1.742,.062,.19)
 trim('fittings',dark,0,.691,2.338,1.23,.104,.031)
 trim('rear','#ff2819',0,.709,2.357,1.142,.021,.019)
 trim('fittings',dark,0,.5,2.346,.634,.184,.027)
 trim('fittings','#ebdec0',0,.503,2.369,.485,.122,.022)
 for(let n=0;n<7;n++)trim('fittings',dark,(n-3)*.047,.51,2.385,.021,.066,.008)
 for(let j=0;j<10;j++){
  const a=2*Math.PI*j/10
  trim('rim',j%2?alloy:'#687488',0,.124*Math.cos(a),.124*Math.sin(a),.023,.205,.026,a+.14)
 }
 paint('rim',alloy,new T.CylinderGeometry(.048,.048,.055,16).rotateZ(Math.PI/2))
 trim('shadow',white,0,.052,0,2.04,.009,4.51)
 function loftDoor(s:number,side:string){
  const profile=[[.939,.171],[.958,.301],[.977,.649],[.964,.827],[.921,.927],[.86,.917]]
  for(let j=1;j<profile.length;j++){
   const [a,b]=profile[j-1],[x,y]=profile[j]
   panel(side,white,[s*a,b,-.826],[s*a,b,.336],[s*x,y,.336],[s*x,y,-.826])
  }
 }
 return pieces
}


// Both characters use the same door clock. The hero reaches the two shirt
// seams before the seated driver's hips slide across the sill.
export function driverPose(c:Car,driver:ReturnType<typeof rig>,pose:ReturnType<typeof hero>,t:number){
 const elapsed=c.away,turn=c.stage===1&&c.exchange?carBlend(c.age,.38,.81):elapsed?1:0
 const extraction=carBlend(elapsed,0,gripEnd-gripStart)
 const stand=carBlend(elapsed,.25,.94),walk=Math.max(0,elapsed-1.07)
 const release=carBlend(elapsed,.9,1.4)
 const facing=elapsed?c.walkYaw:c.yaw
 const x=elapsed?c.walkX:c.x,z=elapsed?c.walkZ:c.z
 const lateral=-.42-.14*turn-1.185*extraction-Math.min(2.58,walk*2.06)
 const back=-.09+.118*turn+.335*extraction+walk*1.98
 driver.root.position.set(x+Math.cos(facing)*lateral-Math.sin(facing)*back,0,z+Math.sin(facing)*lateral+Math.cos(facing)*back)
 driver.root.rotation.y=-facing+1.28*turn+.32*extraction+.84*release
 driver.root.visible=true
 pose.seated=1-stand;pose.v.z=walk?5.3:0;pose.step=walk*10.6
 driver.pose(t,pose,false,false,undefined,undefined,undefined,{duck:.47*turn*(1-stand),pull:grip(c)})
 return [-1,1].map(s=>driver.chest.localToWorld(new T.Vector3(s*.084,.398,-.149))) as [T.Vector3,T.Vector3]
}
const colors=['#e7e7e0','#35708c','#e9a132','#38394a','#a42e25','#94a1b3','#c72d23','#286c68']
export function traffic(scene:T.Scene,env:T.Texture){
 const paint=new T.MeshStandardMaterial({vertexColors:true,envMap:env,metalness:.62,roughness:.24,envMapIntensity:1.15,side:T.DoubleSide})
 const interior=new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.46,side:T.DoubleSide})
 const glass=new T.MeshStandardMaterial({color:'#476288',envMap:env,envMapIntensity:1.1,metalness:.58,roughness:.16,opacity:.44,transparent:true,depthWrite:false,side:T.DoubleSide})
 const lights=new T.MeshBasicMaterial({vertexColors:true})
 const shade=new T.MeshBasicMaterial({color:'#080b14',transparent:true,opacity:.5,depthWrite:false})
 const batches=new Map<string,T.InstancedMesh>()
 const material=(k:string)=>k.endsWith('glass')?glass:k==='lights'||k==='rear'?lights:k==='fittings'||k==='rim'||k.endsWith('trim')?interior:k==='shadow'?shade:paint
 for(const [layer,parts] of coachwork()){
  const m=new T.InstancedMesh(mergeGeometries(parts),material(layer),layer==='rim'?256:64)
  m.frustumCulled=false;m.castShadow=layer==='body'||layer==='fittings';m.receiveShadow=true
  scene.add(m);batches.set(layer,m)
  parts.forEach(g=>g.dispose())
 }
 const drivers=Array.from({length:4},(_,j)=>{
  const driver=rig(defaults,'driver',j%3),pose=hero('driver',defaults)
  driver.root.visible=false;scene.add(driver.root);return {driver,pose}
 })
 const collars=new Map<number,[T.Vector3,T.Vector3]>()
 const state=Array.from({length:64},()=>({pos:new T.Vector3(0,-500,0),angle:0,spin:0}))
 const base=new T.Matrix4(),hinge=new T.Matrix4(),turn=new T.Matrix4(),pivot=new T.Matrix4(),offset=new T.Matrix4(),color=new T.Color()
 const left=new T.Matrix4(),right=new T.Matrix4()
 function door(matrix:T.Matrix4,side:number,car:Car){
  if(!car.door||car.side!==side)return matrix.copy(base)
  const x=.948*side
  return matrix.copy(base).multiply(hinge.makeTranslation(x,0,-.82)).multiply(turn.makeRotationY(side*car.door*1.12)).multiply(pivot.makeTranslation(-x,0,.82))
 }
 return (cars:Car[],target:T.Vector3,dt:number,t:number,host:boolean)=>{
  let count=0,wheels=0,occupied=0
  collars.clear()
  // Nearby takeovers have priority over background traffic in the actor pool.
  const priority=cars.reduce((n,c)=>n+Number(c.stage===1&&c.exchange),0)
  let reserved=priority
  for(let n=0;n<cars.length;n++){
   const c=cars[n],s=state[n]
   const blend=s.pos.distanceToSquared(c)>64?1:1-Math.exp(-dt*(host?48:14))
   s.pos.lerp(c,blend);s.angle+=Math.atan2(Math.sin(c.yaw-s.angle),Math.cos(c.yaw-s.angle))*blend
   s.spin-=dt*c.speed/.346
   const distance=target.distanceToSquared(s.pos)
   if(distance>185*185)continue
   base.makeRotationY(-s.angle).setPosition(s.pos)
   door(left,-1,c);door(right,1,c)
   for(const [key,m] of batches){
    if(key==='rim')continue
    m.setMatrixAt(count,key.startsWith('L')?left:key.startsWith('R')?right:base)
    if(m.material===paint)m.setColorAt(count,color.set(colors[n%colors.length]))
    if(key==='rear')m.setColorAt(count,color.setScalar(c.brake?2.6:.46))
   }
   if(distance<54*54)for(const side of [-1,1])for(const axle of [-1,1]){
    offset.copy(base).multiply(pivot.makeTranslation(side*1.079,.349,axle*1.36)).multiply(turn.makeRotationX(s.spin))
    batches.get('rim')!.setMatrixAt(wheels++,offset)
   }
   count++
   const first=c.stage===1&&c.exchange
   if(first)reserved--
   if((c.npc||c.away)&&distance<26*26&&occupied<drivers.length-(first?0:reserved)){
    const {driver,pose}=drivers[occupied++]
    const data=driverPose(c,driver,pose,t)
    if(first)collars.set(n,data)
   }
  }
  for(let j=occupied;j<drivers.length;j++)drivers[j].driver.root.visible=false
  for(const [key,m] of batches){
   m.count=key==='rim'?wheels:count;m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
  return {collars,state}
 }
}
export function boardingMotion(c:Car,collar?:[T.Vector3,T.Vector3]){
 const load=c.stage===LOAD||c.stage===UNLOAD
 const pulling=grip(c)
 const reaching=c.stage===1&&c.exchange?carBlend(c.age,.32,.71)*(1-carBlend(c.age,.91,1.74)):0
 const bend=load?.71*Math.sin(Math.PI*c.passenger):reaching*.88+pulling*.11
 return {bend,pull:pulling,collar,duck:c.stage===1||c.stage===3?.75*Math.sin(Math.PI*carBlend(c.age,c.stage===3?.22:c.exchange?2.12:.46,c.stage===3?.76:c.exchange?2.71:1.05)):0}
}
const up=new T.Vector3(0,1,0)
const seatPos=new T.Vector3(),seatRot=new T.Quaternion()
// The seat and the hero's carry socket are in different frames. Interpolate
// their full world transforms, matching both endpoints even on a turning car.
export function passengerPose(scene:T.Scene,civilian:ReturnType<typeof rig>,carrier:ReturnType<typeof rig>,car:Car|undefined,rendered:{pos:T.Vector3,angle:number}|undefined,t:number){
 const seat=car?.passenger||0
 if(!seat||!rendered){
  if(civilian.root.parent!==carrier.socket)carrier.socket.add(civilian.root)
  civilian.root.position.set(0,0,0);civilian.root.quaternion.identity()
  civilian.pose(t,undefined,false,true)
  return
 }
 if(civilian.root.parent!==scene)scene.add(civilian.root)
 const {pos,angle}=rendered
 seatRot.setFromAxisAngle(up,-angle)
 seatPos.set(.42,.042,-.07).applyQuaternion(seatRot).add(pos)
 const moving=Math.sin(seat*Math.PI)
 const {root}=civilian
 carrier.socket.getWorldPosition(root.position)
 carrier.socket.getWorldQuaternion(root.quaternion)
 root.position.lerp(seatPos,seat)
 root.position.y-=moving*.055
 root.position.z+=moving*.13*Math.cos(angle)
 root.position.x-=moving*.13*Math.sin(angle)
 root.quaternion.slerp(seatRot,seat)
 civilian.pose(t,undefined,false,seat<1,undefined,undefined,undefined,{passenger:seat,duck:moving*.81})
}
