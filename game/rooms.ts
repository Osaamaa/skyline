import * as T from 'three'
import {rig} from './rig'
import {brands,entrance} from './life'
import {buildings,defaults,clamp,type Hero,type Input} from './sim'
const wood='#a46743',ink='#202833',gold='#f5c879',cream='#efe2c9'
function block(g:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,color:string,lit=false){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),lit?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color}))
 m.position.set(x,y,z);g.add(m);return m
}
function sign(g:T.Object3D,x:number,y:number,z:number,w:number,h:number){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128
 const c=canvas.getContext('2d')!,map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
 m.position.set(x,y,z);g.add(m)
 return (label:string,tone:string)=>{
  c.fillStyle=tone;c.fillRect(0,0,768,128)
  c.textAlign='center';c.fillStyle='#ffe4ac';c.font='bold 72px Georgia';c.fillText(label,384,88,730)
  map.needsUpdate=true
 }
}
const catalog=[['Ocean tee','#208cb5',40],['Ember tee','#db5027',45],['Sand shorts','#cda775',35],['Jade shorts','#257665',45]] as const
function cloth(g:T.Object3D,color:string,shorts=false){
 const item=new T.Mesh(new T.CylinderGeometry(shorts?.145:.28,shorts?.128:.217,shorts?.32:.54,20),new T.MeshLambertMaterial({color}))
 item.scale.z=shorts?1.2:.76;g.add(item)
 return item
}
export function wardrobe(f:ReturnType<typeof rig>){
 const armor=f.chest.children.filter(o=>o instanceof T.Mesh)
 const garments=catalog.map(([,color],i)=>{
  const parts:T.Mesh[]=[]
  if(i<2){
   const tee=cloth(f.chest,color);tee.position.y=.227;parts.push(tee);parts.push(block(f.chest,0,.51,0,.178,.115,.17,ink))
   const stripe=block(tee,0,.047,-.25,.18,.036,.016,cream)
   stripe.position.z=-.26
  }else parts.push(block(f.body,0,.012,0,.42,.205,.363,color))
  for(const l of f.arms){
   const sleeve=cloth(i<2?l.arm:l.leg,color,true)
   sleeve.position.y=i<2?-.061:-.115
   if(i<2)sleeve.scale.set(.79,.73,.96)
   parts.push(sleeve)
  }
  return parts
 })
 return (wear:number)=>{armor.forEach(m=>m.visible=!(wear&3));garments.forEach((parts,i)=>parts.forEach(m=>m.visible=!!(wear&(1<<i))))}
}

export function shop(scene:T.Scene,el:HTMLElement,input:Input,signal:AbortSignal){
 const room=new T.Group();scene.add(room);room.visible=false
 block(room,0,-.1,0,12,.2,14,wood)
 for(let i=-14;i<15;i++)block(room,i*.4,.002,0,.012,.008,14,'#71482f')
 block(room,0,0.012,.8,5.8,.02,6,'#475766')
 const feature=block(room,0,2.35,-5.1,12,4.7,.2,ink)
 for(const side of [-1,1])block(room,side*5.4,2.35,.9,.2,4.7,12,cream)
 block(room,0,2.35,6.9,11,4.7,.2,ink)
 block(room,0,4.7,1,12,.1,14,ink)
 const title=sign(room,0,3.26,-4.95,5.8,.96)
 const exit=sign(room,0,2.6,6.76,2,.4);exit('EXIT',ink);room.children.at(-1)!.rotation.y=Math.PI
 block(room,0,1.14,6.75,2.2,2.28,.09,wood)
 const counter=new T.Group();room.add(counter)
 const lounge=new T.Group();room.add(lounge)
 block(lounge,0,.26,-3.92,4.65,.52,1.23,'#31434c')
 block(lounge,0,.81,-4.42,4.72,.86,.32,'#31434c')
 for(let k=-1;k<=1;k++)block(lounge,k*1.48,.59,-3.88,1.44,.2,1.04,'#67818a')
 for(const side of [-1,1]){
  block(lounge,side*2.27,.64,-3.94,.27,.62,1.17,'#47606f')
  block(lounge,side*1.68,.97,-4.08,.73,.62,.28,'#c38b55').rotation.z=side*.3
  block(lounge,side*3.61,1,-4,.065,2,.065,gold)
  block(lounge,side*3.61,2.02,-4,.71,.66,.71,'#ffda91',true)
 }
 block(lounge,0,.44,-2.66,2.81,.11,.85,wood)
 block(lounge,0,.21,-2.66,1.9,.42,.54,ink)
 for(let k=0;k<3;k++)block(lounge,-.88,.54+.067*k,-2.66,.5,.064,.34,colorsForBooks(k)).rotation.y=k*.17
 function colorsForBooks(k:number){return [ink,cream,'#832f29'][k]}
 block(counter,0,.5,-2.85,4,1,.8,'#875138')
 block(counter,0,1.04,-2.85,4.18,.1,.93,cream)
 block(counter,0,.81,-2.439,3.94,.036,.025,gold,true)
 block(counter,1.22,1.28,-2.93,.68,.43,.1,ink)
 const clerk=rig(defaults,'woman');room.add(clerk.root);clerk.root.position.set(0,0,-3.78);clerk.root.rotation.y=Math.PI
 const colors=['#d79847','#e1c199','#54737b','#873e39']
 for(const side of [-1,1]){
  for(const z of [-3,0,3]){
   block(room,side*2.68,4.15,z,.04,1.1,.04,ink)
   block(room,side*2.68,3.62,z,.64,.15,.64,'#ffe0a6',true)
  }
  for(let k=0;k<5;k++){
   block(room,side*4.91,.48+k*.52,-1,.61,.06,7,wood)
   for(let j=0;j<10;j++)block(room,side*4.88,.65+k*.52,j*.66-4,.45,.28,.53,colors[(j+k)%4])
  }
  block(counter,side*3.55,1.7,-3.96,2.7,.055,.06,gold)
  for(let j=0;j<4;j++){
   const x=side*(2.65+j*.6)
   block(counter,x,1.62,-3.96,.02,.17,.02,ink)
   const tee=cloth(counter,catalog[j][1]);tee.position.set(x,1.28,-3.96)
   for(const s of [-1,1])block(counter,x+.28*s,1.44,-3.96,.19,.21,.24,catalog[j][1]).rotation.z=s*.4
  }
 }
 const ui=document.createElement('div')
 ui.style.cssText='position:absolute;z-index:4;left:50%;transform:translateX(-50%);top:13%;display:flex;gap:5px;flex-wrap:wrap;justify-content:center;width:min(96%,880px);pointer-events:none'
 ui.className='market';el.appendChild(ui)
 let funds=150,owned=0,wear=0,shop=-1,inside=false,upper=false
 const save=()=>{try{localStorage.setItem('skyline.goods',JSON.stringify({funds,owned,wear}))}catch{}}
 try{
  const data=JSON.parse(localStorage.getItem('skyline.goods')||'null')
  if(data&&Number.isFinite(data.funds)){funds=data.funds;owned=data.owned|0;wear=data.wear|0}
 }catch{}
 input.wear=wear
 function button(label:string,click:()=>void){
  const b=document.createElement('button')
  b.style.cssText='background:#101925ee;border:1px solid #d89452;border-radius:7px;padding:9px 12px;color:white;font:600 14px system-ui;pointer-events:auto;cursor:pointer'
  b.textContent=label;b.onclick=()=>{b.blur();click()};ui.appendChild(b);return b
 }
 function draw(){
  ui.replaceChildren()
  if(shop<0)return
  if(!inside){button('E  ·  Enter '+brands[shop][0],()=>input.use++);return}
  button('E  ·  Exit',()=>input.use++)
  button(upper?'Lift to shop':'Lift to lounge',()=>input.lift++)
  if(upper)return
  catalog.forEach(([name,color,cost],i)=>{
   const flag=1<<i
   const b=button(name+'  ·  '+(wear&flag?'Remove':owned&flag?'Wear':cost+' cr'),()=>{
    if(!(owned&flag)){if(funds<cost)return;funds-=cost;owned|=flag}
    wear=wear&flag?wear^flag:(wear&(i<2?12:3))|flag
    input.wear=wear;save();draw()
   })
   b.style.borderBottom='4px solid '+color
   if(!(owned&flag)&&funds<cost){b.disabled=true;b.style.opacity='.52'}
  })
 }
 signal.addEventListener('abort',()=>ui.remove())
 return {earn(n:number){funds+=n;save();draw()},update(p:Hero,t:number){
  const door=p.room||entrance(p)
  const id=door?.shop??-1,changed=inside!==!!p.room||upper!==p.upstairs;upper=p.upstairs
  if(id!==shop||changed){inside=!!p.room;shop=id;draw()
   if(inside){title(upper?"SKY LOUNGE":brands[id][0],brands[id][2]);feature.material.color.set(brands[id][2])}
  }
  room.visible=inside
  if(p.room){
   room.position.set(p.room.cx,p.y,p.room.cz)
   counter.visible=!upper;lounge.visible=upper
   clerk.root.position.x=upper?2.95:-1.02
   clerk.root.position.z=upper?-2.8:-3.78
   clerk.pose(t);clerk.head.rotation.y=-Math.atan2(p.x-p.room.cx-clerk.root.position.x,p.z-p.room.cz-clerk.root.position.z)
  }
  return {changed,door,funds}
 }}
}

// Cut a real opening only into the facade currently being climbed.
export function apartments(scene:T.Scene,opening:T.Vector4){
 const g=new T.Group();scene.add(g);g.visible=false
 block(g,0,0,-2.45,7.65,3,.1,'#ecc79d')
 for(const s of [-1,1]){
  block(g,s*3.76,0,-1.2,.12,3,2.5,cream)
  block(g,0,s*1.43,-1.2,7.6,.13,2.5,wood)
  block(g,s*2.43,.87,-2.35,1.26,.7,.04,'#396571')
  block(g,s*2.43,.87,-2.31,1,.46,.04,'#cf8252')
  block(g,s*2.19,1.2,-1,.48,.15,.48,'#ffdc94',true)
  block(g,s*3.28,-.85,-1.6,.74,1,.94,wood)
 }
 block(g,0,-.83,-2,3.35,.85,.7,'#40525e')
 block(g,0,-1.1,-1.6,3.35,.44,.61,'#607681')
 block(g,0,0,0,.09,2.86,.1,ink)
 const balcony=new T.Group();g.add(balcony)
 block(balcony,0,-1.37,.68,3.48,.16,1.62,'#b6a897')
 block(balcony,0,-.29,1.46,3.47,.066,.08,ink)
 for(let n=-6;n<=6;n++)block(balcony,n*.28,-.82,1.46,.033,1.04,.04,ink)
 for(const side of [-1,1])block(balcony,side*1.69,-.29,.73,.065,.07,1.46,ink)
 const pair=[rig(defaults,'driver',2),rig(defaults,'woman')]
 pair.forEach(f=>g.add(f.root))
 let h=0,u=0,side=1
 return (p:Hero,t:number)=>{
  g.visible=false;opening.w=0
  if(!p.wall||p.ledge)return
  const b=buildings[p.facade]
  if(!b||p.y<2.5)return
  const nx=-Math.round(Math.sin(p.face)),nz=Math.round(Math.cos(p.face)),width=nx?b.d:b.w
  const along=(p.x-b.x)*nz-(p.z-b.z)*nx
  const floor=Math.max(1,Math.floor((p.y+1)/4))
  h=floor*4+2
  if(h>b.y-1.5)return
  const bays=Math.round(width*2/3.8),stride=2*width/bays
  u=clamp(Math.round((along+width)/stride),1,bays-1)*stride-width
  side=along>u?-1:1
  g.position.set(b.x+nx*b.w+nz*u,h,b.z+nz*b.d-nx*u)
  g.rotation.y=Math.atan2(nx,nz);g.visible=true
  opening.set(g.position.x,h,g.position.z,nx?1:2)
  balcony.position.x=side*1.83
  balcony.visible=(floor+p.facade)%2===0
  pair.forEach((f,k)=>{
   const s=k?1:-1
   f.root.position.set(side*1.83+s*.61,-1.32,balcony.visible?.68:-.62)
   const look=clamp(1-Math.abs(p.y+1-h)/1.7,0,1)
   f.root.rotation.y=Math.PI-s*.99*(1-look)+clamp((along-u-f.root.position.x)*.46,-1,1)*look
   f.pose(t+k*.71)
   f.head.rotation.y=clamp(((along-u)-f.root.position.x)*.29,-.99,.99)*look
   f.head.rotation.x=.12*Math.cos(t*3+k)+clamp(h-p.y-1,-1,1)*-.31
   f.arms[k].arm.rotation.x=.52+.25*Math.sin(t*3+k*2)
   f.arms[k].elbow.rotation.x=1.11+.36*Math.sin(t*3+k*2)
  })
 }
}