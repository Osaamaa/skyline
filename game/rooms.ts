import * as T from 'three'
import {rig,contour} from './rig'
import {brands,entrance,floorCount} from './life'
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
 const hips=f.body.children.filter(o=>o instanceof T.Mesh)
 const armor=f.chest.children.filter(o=>o instanceof T.Mesh)
 const clothes=catalog.map(([,color],i)=>{
  const parts:T.Mesh[]=[]
  const dark=new T.Color(color).multiplyScalar(.5).getStyle()
  function panel(g:T.Group,c:string,rings:Parameters<typeof contour>[0]){
   const mesh=new T.Mesh(contour(rings,32),new T.MeshStandardMaterial({color:c,roughness:.91}))
   mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);parts.push(mesh)
  }
  if(i<2){
   panel(f.chest,ink,[[.63,.077,.081],[.47,.095,.092]])
   panel(f.chest,color,[[.511,.105,.105],[.477,.191,.119],[.422,.268,.154],[.343,.264,.176,-.009],[.25,.229,.161,-.007],[.148,.202,.144],[.081,.201,.14],[.052,.208,.151],[.034,.2,.147],[-.007,.197,.147],[-.061,.179,.132]])
   panel(f.chest,dark,[[.522,.102,.102],[.504,.122,.114],[.493,.148,.119]])
   panel(f.chest,dark,[[-.008,.197,.148],[-.026,.191,.144]])
   const badge=block(f.chest,.111,.36,-.17,.066,.024,.012,cream);badge.rotation.z=.26;parts.push(badge)
   for(const l of f.arms){
    panel(l.arm,color,[[.095,.046,.056],[.072,.089,.098],[.025,.114,.126],[-.048,.115,.121],[-.141,.104,.11],[-.164,.108,.114]])
    panel(l.arm,dark,[[-.148,.11,.115],[-.168,.111,.116]])
   }
  }else{
   panel(f.body,color,[[.148,.204,.17],[.081,.218,.18],[.014,.223,.182],[-.054,.212,.171],[-.093,.162,.142]])
   panel(f.body,dark,[[.15,.21,.174],[.079,.221,.185]])
   for(const l of f.arms){
    panel(l.leg,color,[[.063,.105,.137],[.008,.121,.151,.009],[-.089,.123,.151],[-.19,.118,.143,-.009],[-.298,.111,.12,-.011],[-.326,.113,.122,-.009]])
    panel(l.leg,dark,[[-.305,.114,.124,-.01],[-.33,.115,.124,-.009]])
    const stripe=block(l.leg,l.s*.117,-.148,0,.012,.302,.028,dark);parts.push(stripe)
   }
  }
  return parts
 })
 return (wear:number)=>{hips.forEach(m=>m.visible=!(wear&12));armor.forEach(m=>m.visible=!(wear&3));clothes.forEach((parts,i)=>parts.forEach(m=>m.visible=!!(wear&(1<<i))))}
}
const goods=[
 [['Espresso',6],['Cappuccino',9],['Iced latte',10]],[],
 [['Tulips',14],['Rose bouquet',23]],
 [['City guide',12],['Jazz record',22]],
 [['Croissant',5],['Baguette',8]],
 [['Desk lamp',35],['Vase',18]],
 [['Apple',3],['Orange juice',7]],
 [['Pasta',16],['Lemonade',6]]
] as const
function round(g:T.Object3D,x:number,y:number,z:number,r:number,h:number,c:string,bottom=r){
 const o=new T.Mesh(new T.CylinderGeometry(r,bottom,h,20),new T.MeshStandardMaterial({color:c,roughness:.59}))
 o.position.set(x,y,z);g.add(o);return o
}
function flowers(g:T.Object3D,x:number,y:number,z:number,c:string){
 round(g,x,y+.22,z,.23,.44,'#bc765a',.17)
 for(let j=0;j<7;j++){
  const a=j*2.4,dx=Math.sin(a)*.16,dz=Math.cos(a)*.16
  block(g,x+dx,y+.64,z+dz,.018,.57,.019,'#38654c')
  const f=round(g,x+dx,y+.93+(j%2)*.05,z+dz,.082,.14,c,.047);f.rotation.z=dx*2
 }
}
function cup(g:T.Object3D,x:number,y:number,z:number){
 round(g,x,y,z,.124,.025,cream)
 round(g,x,y+.084,z,.092,.144,cream,.073)
 round(g,x,y+.158,z,.081,.006,'#5c321c')
 const loop=new T.Mesh(new T.TorusGeometry(.044,.011,8,16),new T.MeshLambertMaterial({color:cream}))
 loop.position.set(x+.094,y+.096,z);g.add(loop)
}
function decorate(g:T.Group,id:number){
 const tone=brands[id][2]
 const rack=(x:number,n:number)=>{
  for(const d of [-1,1])block(g,x+d*1.24,1.6,-4.45,.065,3.2,.52,ink)
  for(let j=0;j<n;j++)block(g,x,.39+.55*j,-4.44,2.55,.065,.63,wood)
 }
 for(const s of [-1,1]){
  const x=3.64*s
  if(id===0||id===7){
   const cafe=id===0
   for(const z of [-1,2]){
    round(g,4.29*s,.43,z,.068,.86,ink);round(g,4.29*s,.86,z,.61,.085,cafe?wood:cream)
    cup(g,4.21*s,.91,z)
    for(const k of [-1,1]){
     round(g,4.29*s,.47,z+k*.83,.31,.12,tone)
     round(g,4.29*s,.214,z+k*.83,.055,.427,ink)
     block(g,4.29*s,.81,z+k*1.08,.56,.64,.09,wood)
    }
   }
   if(cafe){
    rack(x,5)
    for(let j=0;j<4;j++)for(let n=-3;n<=3;n++){
     if(j%2)cup(g,x+n*.32,.429+j*.55,-4.29)
     else {block(g,x+n*.32,.61+j*.55,-4.35,.235,.36,.21,n%2?'#9a5234':'#dbb885')
      block(g,x+n*.32,.63+j*.55,-4.235,.13,.096,.01,cream)}
    }
   }else{
    block(g,x,1.5,-4.8,2.6,2.53,.13,'#143344')
    for(let n=-4;n<=4;n++)block(g,x+n*.27,1.5,-4.65,.065,2.5,.06,'#b89a68')
    flowers(g,x,0,-3,'#f2bf7a')
   }
  }else if(id===2){
   for(let j=0;j<3;j++){
    block(g,x,.22+j*.26,-4.4+j*.62,2.54,.44+j*.52,.66,'#b99973')
    for(let k=-1;k<=1;k++)flowers(g,x+k*.78,.44+j*.52,-4.4+j*.62,['#ffe2ae','#c35173','#f2a5a4'][j])
   }
   for(let j=0;j<3;j++)flowers(g,s*4.37,0,-.5+j*1.25,'#f3a0bc')
  }else if(id===3){
   rack(x,6)
   for(let j=0;j<5;j++)for(let k=-8;k<=8;k++){
    const h=.31+.11*Math.sin(j*6+k*32)
    block(g,x+k*.132,.43+.55*j+h/2,-4.33,.114,h,.34,['#ba7948','#525b66','#853c39','#ceb57d','#227667'][(j*7+k+11)%5])
   }
   for(let j=-2;j<=2;j++){
    const disc=round(g,s*5.21,1.9,j*1.41,.53,.05,ink);disc.rotation.z=Math.PI/2
    round(g,s*5.17,1.9,j*1.41,.16,.07,gold).rotation.z=Math.PI/2
   }
  }else if(id===4||id===6){
   for(let j=0;j<3;j++){
    const z=-4.3+j*.63,y=1.56-.34*j
    block(g,x,y/2,z,2.36,y,.62,wood)
    for(let k=-4;k<=4;k++)for(const a of [-.12,.12]){
     const fruit=new T.Mesh(new T.SphereGeometry(.115,12,9),new T.MeshLambertMaterial({color:id===4?j===1?'#bb7033':'#efa64f':['#993b32','#7f9e34','#f9a026'][j]}))
     fruit.position.set(x+k*.25,y+.09,z+a)
     if(id===4)fruit.scale.z=1.67
     g.add(fruit)
    }
   }
   sign(g,x,2.52,-4.88,2.3,.47)(id===4?'BAKED DAILY':'FRESH PICKS',tone)
  }else if(id===5){
   block(g,x,.33,-3.6,2.3,.65,1.53,'#98755c')
   block(g,x,.95,-4.16,2.3,.87,.42,'#a8896a')
   flowers(g,x,0,-1.64,'#ecebd6')
   round(g,x,2.6,-3.45,.37,.56,cream,.65)
  }
 }
 if(id===0){
  block(g,.39,1.45,-2.98,1.12,.69,.57,'#313337')
  block(g,.39,1.47,-2.663,1,.26,.11,'#989697')
  for(const x of [.12,.62]){round(g,x,1.35,-2.58,.045,.19,ink);cup(g,x,1.099,-2.56)}
  for(let j=0;j<3;j++)cup(g,-1.67+j*.29,1.096,-2.61)
 }
}

export function shop(scene:T.Scene,el:HTMLElement,input:Input,signal:AbortSignal){
 const room=new T.Group();scene.add(room);room.visible=false
 block(room,0,-.1,0,12,.2,14,wood)
 for(let i=-14;i<15;i++)block(room,i*.4,.002,0,.012,.008,14,'#71482f')
 const rug=block(room,0,0.012,.8,5.8,.02,6,'#475766')
 const feature=block(room,0,2.35,-5.1,12,4.7,.2,ink)
 for(const side of [-1,1])block(room,side*5.4,2.35,.9,.2,4.7,12,cream)
 block(room,0,2.35,6.9,11,4.7,.2,ink)
 block(room,0,4.7,1,12,.1,14,ink)
 const title=sign(room,0,3.26,-4.95,5.8,.96)
 const shopSign=room.children.at(-1)!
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
 const shelves=new T.Group();room.add(shelves)
 const colors=['#d79847','#e1c199','#54737b','#873e39']
 for(const side of [-1,1]){
  for(const z of [-3,0,3]){
   block(room,side*2.68,4.15,z,.04,1.1,.04,ink)
   block(room,side*2.68,3.62,z,.64,.15,.64,'#ffe0a6',true)
  }
  for(let k=0;k<5;k++){
   block(shelves,side*4.91,.48+k*.52,-1,.61,.06,7,wood)
   for(let j=0;j<10;j++)block(shelves,side*4.88,.65+k*.52,j*.66-4,.45,.28,.53,colors[(j+k)%4])
  }
  block(shelves,side*3.55,1.7,-3.96,2.7,.055,.06,gold)
  for(let j=0;j<4;j++){
   const x=side*(2.65+j*.6)
   block(shelves,x,1.62,-3.96,.02,.17,.02,ink)
   const tee=cloth(shelves,catalog[j][1]);tee.position.set(x,1.28,-3.96)
   for(const s of [-1,1])block(shelves,x+.28*s,1.44,-3.96,.19,.21,.24,catalog[j][1]).rotation.z=s*.4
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
 let floor=0,floors=1,selector=false,bagOpen=false,receipt='',drink=0
 const bag:Record<string,number>={}
 try{Object.assign(bag,JSON.parse(localStorage.getItem('skyline.bag')||'{}'))}catch{}
 const sets=new Map<number,T.Group>()
 const tenant=rig(defaults,'driver',1);lounge.add(tenant.root)
 const library=new T.Group();lounge.add(library)
 const bedroom=new T.Group();lounge.add(bedroom)
 const sofa= lounge.children.slice(0,-3)
 for(let j=0;j<4;j++){
  block(library,-4.86,.5+.55*j,-2.22,.61,.076,4,wood)
  for(let k=0;k<13;k++)block(library,-4.87,.73+j*.55,-4+k*.3,.49,.39,.22,colors[(j+k)%4])
 }
 block(bedroom,0,.28,-3.54,3.48,.52,2.56,wood)
 block(bedroom,0,.62,-3.54,3.5,.23,2.54,cream)
 block(bedroom,0,.77,-3.12,3.54,.16,1.78,'#416475')
 for(const s of [-1,1])block(bedroom,s*.82,.81,-4.35,1.38,.22,.62,'#ffead3')
 flowers(lounge,4.12,0,-1.76,'#df9866')
 block(lounge,4.58,.32,-3.4,1.12,.63,1.52,wood)
 round(lounge,4.58,.94,-3.4,.21,.57,cream,.27)
 // Art, curtains and sconces frame the residential space.
 for(const side of [-1,1]){
  block(lounge,side*4.21,2.55,-4.89,1.54,3.83,.07,'#526875')
  for(let k=0;k<7;k++)block(lounge,side*(3.32+k*.13),2.57,-4.74,.126,3.96,.15,k%2?'#ad8b71':'#d4bb94')
  block(lounge,side*4.56,2.52,-4.71,.065,3.77,.11,cream)
  block(lounge,side*4.45,2.43,-4.71,1.22,.063,.11,cream)
  block(lounge,side*2.36,2.5,-4.82,.3,.68,.23,'#ffcf80',true)
 }
 for(let k=0;k<3;k++){
  const g=new T.Group();lounge.add(g);g.position.set(1.05*(k-1),2.68,-4.82)
  block(g,0,0,0,.98,1.65,.08,ink)
  block(g,0,0,.05,.89,1.56,.026,cream)
  block(g,0,0,.072,.77,1.42,.018,['#405f68','#b45339','#61766d'][k])
  round(g,0,.21-k*.18,.096,.285,.017,gold).rotation.x=Math.PI/2
  block(g,0,-.46,.12,.77,.45,.016,'#263b45')
 }
 const stock=document.createElement('div')
 stock.style.cssText='font:600 14px system-ui;background:#13232df5;color:#ffe6ba;padding:9px 15px;border-radius:8px;max-height:19vh;overflow:auto;pointer-events:auto'
 function draw(){
  ui.replaceChildren()
  if(!inside)return
  button('Exit',()=>input.use++)
  button(selector?'Close lift':'Elevator',()=>{selector=!selector;bagOpen=false;draw()})
  if(selector){
   const list=document.createElement('div')
   list.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(98px,1fr));gap:5px;pointer-events:auto;padding:10px;background:#0c1925ed;border-radius:10px;width:min(490px,92vw);max-height:48vh;overflow-y:auto;touch-action:pan-y'
   for(let n=0;n<=floors;n++){
    const b=button(n===0?'G · Shop':n===1?'1 · Lounge':n+' · Apt '+n+'01',()=>{selector=false;input.destination=n;input.lift++;draw()})
    b.style.touchAction='pan-y'
    if(n===floor)b.style.background='#924421'
    list.appendChild(b)
   }
   ui.appendChild(list);return
  }
  button('Bag',()=>{bagOpen=!bagOpen;receipt='';draw()})
  if(bagOpen){
   stock.textContent=Object.entries(bag).filter(([,n])=>n>0).map(([name,n])=>name+' × '+n).join('   •   ')||'No goods yet'
   ui.appendChild(stock)
  }
  if(floor&&!bagOpen)return
  if(!bagOpen&&shop!==1){
   for(const [name,cost] of goods[shop]){
    const b=button(name+' · '+cost+' cr',()=>{
     if(funds<cost)return
     funds-=cost;bag[name]=(bag[name]||0)+1;receipt=name+' added to bag'
     if(shop===0)drink=performance.now()+30000
     try{localStorage.setItem('skyline.bag',JSON.stringify(bag))}catch{}
     save();draw()
    })
    if(funds<cost){b.disabled=true;b.style.opacity='.48'}
   }
   if(receipt){stock.textContent=receipt;ui.appendChild(stock)}
   return
  }
  catalog.forEach(([name,color,cost],i)=>{
   const flag=1<<i
   if(bagOpen&&!(owned&flag))return
   const b=button(name+' · '+(wear&flag?'Remove':owned&flag?'Wear':cost+' cr'),()=>{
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
  const id=door?.shop??-1,changed=inside!==!!p.room||floor!==p.floor
  floor=p.floor;upper=floor>0
  const suite=floor>1?'Apartment '+floor+'01':'Sky Lounge'
  if(id!==shop||changed){
   inside=!!p.room;shop=id;selector=bagOpen=false;receipt=''
   if(p.room)floors=floorCount(p.room)
   draw()
   if(inside){
    const palette=['#3c534f','#583c39','#333e54','#775a37']
    const color=upper?palette[floor%4]:brands[id][2]
    shopSign.visible=!upper
    title(upper?suite.toUpperCase():brands[id][0],color)
    feature.material.color.set(color)
    rug.material.color.set(upper?palette[(floor+1)%4]:['#743f2e','#365659','#aa7880','#725939','#bb8748','#69796f','#476648','#2e475c'][id])
    if(!sets.has(id)){
     const set=new T.Group();room.add(set);sets.set(id,set)
     decorate(set,id)
    }
    sets.forEach((set,n)=>set.visible=!upper&&n===id)
    counter.visible=!upper;lounge.visible=upper;shelves.visible=!upper&&id===1
    bedroom.visible=upper&&floor%3===0
    library.visible=floor%2===0
    sofa.forEach(m=>m.visible=!bedroom.visible)
   }
  }
  room.visible=inside
  if(p.room){
   room.position.set(p.room.cx,p.y,p.room.cz)
   clerk.root.position.x=upper?2.95+Math.sin(t*.54+floor)*.18:-1.02
   clerk.root.position.z=upper?-3.1:-3.78
   clerk.pose(t)
   clerk.head.rotation.y=clamp(Math.atan2(p.x-p.room.cx-clerk.root.position.x,p.z-p.room.cz-clerk.root.position.z),-.92,.92)
   if(upper){
    const a=t*1.62+floor
    tenant.root.position.set(-2.98,0,-3.06)
    tenant.root.visible=floor%4!==0
    tenant.root.rotation.y=Math.PI+.76
    tenant.pose(t+.61);tenant.head.rotation.y=.47*Math.sin(a*.55)
    tenant.arms[0].arm.rotation.x=.53+.28*Math.cos(a)
    tenant.arms[0].elbow.rotation.x=1.08+.27*Math.sin(a)
    clerk.root.rotation.y=Math.PI-.73
    clerk.arms[1].elbow.rotation.x=.86+.57*Math.cos(a*.87)
   }else clerk.root.rotation.y=Math.PI
  }
  return {changed,door,funds,suite,coffee:performance.now()<drink}
 }}
}

export function takeaway(hand:T.Group){
 const group=new T.Group();hand.add(group)
 round(group,0,0,0,.054,.152,'#ebd8b6',.043)
 round(group,0,.078,0,.058,.017,ink)
 round(group,0,0,0,.053,.057,'#8b5435',.048)
 group.position.set(0,-.077,-.053)
 return group
}

// Balcony slabs and railings are permanent geometry in streets.ts.
// Only the furnishings behind the three closest floors need detailed meshes.
export function apartments(scene:T.Scene,opening:T.Vector4[]){
 const units=opening.map(()=>{
  const g=new T.Group();scene.add(g)
  block(g,0,0,-2.45,7.65,3,.1,'#e7cbae')
  for(const side of [-1,1]){
   block(g,side*3.76,0,-1.2,.12,3,2.5,cream)
   block(g,0,side*1.43,-1.2,7.6,.13,2.5,wood)
   block(g,side*2.43,.74,-2.35,1.26,.7,.04,'#396571')
   block(g,side*2.43,.74,-2.31,1,.46,.04,'#cf8252')
   block(g,side*2.19,1.2,-1,.48,.15,.48,'#ffdc94',true)
   block(g,side*3.28,-.85,-1.6,.74,1,.94,wood)
  }
  block(g,-1.39,-.83,-2,3.35,.85,.7,'#40525e')
  block(g,-1.39,-1.1,-1.6,3.35,.44,.61,'#607681')
  block(g,0,0,0,.09,2.86,.1,ink)
  block(g,-1.85,0,-.03,.065,2.86,.1,ink)
  block(g,-1.85,.55,-.03,3.7,.065,.1,ink)
  const sash=block(g,-.46,-.44,.32,1.13,1.87,.048,'#536471')
  sash.rotation.y=.68;sash.material.transparent=true;sash.material.opacity=.28
  return g
 })
 const pair=[rig(defaults,'driver',2),rig(defaults,'woman',1)]
 pair.forEach(f=>scene.add(f.root))
 return (p:Hero,t:number)=>{
  units.forEach((m,i)=>{m.visible=false;opening[i].w=0})
  for(const f of pair)f.root.visible=false
  if(p.room)return
  const b=p.wall?buildings[p.facade]:buildings.find(b=>Math.abs(p.x-b.x)<b.w+10&&Math.abs(p.z-b.z)<b.d+10&&p.y<b.y)
  if(!b)return
  const dx=p.x-b.x,dz=p.z-b.z
  const nx=Math.abs(dx)-b.w>Math.abs(dz)-b.d?Math.sign(dx):0,nz=nx?0:Math.sign(dz)
  const along=dx*nz-dz*nx
  const main=Math.max(0,Math.round((p.y+1-6)/8))
  for(let j=main-1;j<=main+1;j++){
   const h=6+j*8
   if(j<0||h>b.y-2)continue
   const index=j%3,g=units[index]
   g.position.set(b.x+nx*b.w,h,b.z+nz*b.d)
   g.rotation.y=Math.atan2(nx,nz);g.visible=true
   opening[index].set(g.position.x,h,g.position.z,nx?1:2)
   if(j!==main)continue
   g.updateMatrixWorld(true)
   pair.forEach((f,k)=>{
    const s=k?1:-1,u=1.85+s*.66
    f.root.visible=true
    f.root.position.set(u,-1.29,j%2?-.62:.64).applyMatrix4(g.matrixWorld)
    const look=clamp(1-Math.hypot(p.y+1-h,along-u)/4.5,0,1)
    f.root.rotation.y=g.rotation.y+Math.PI-s*.99*(1-look)+clamp((along-u)*.46,-1,1)*look
    f.pose(t+k*.71)
    f.head.rotation.y=clamp((along-u)*.29,-.99,.99)*look
    f.head.rotation.x=.12*Math.cos(t*3+k)+clamp(h-p.y-1,-1,1)*-.31
    f.arms[k].arm.rotation.x=.52+.25*Math.sin(t*3+k*2)
    f.arms[k].elbow.rotation.x=1.11+.36*Math.sin(t*3+k*2)
   })
  }
 }
}
export function overhang(p:Hero){
 if(!p.wall||p.ledge)return 0
 const b=buildings[p.facade]
 if(!b)return 0
 const h=6+8*Math.max(0,Math.round((p.y+1-6)/8))
 const u=(p.x-b.x)*Math.cos(p.face)+(p.z-b.z)*Math.sin(p.face)
 const smooth=(d:number)=>{const a=clamp(d,0,1);return a*a*(3-2*a)}
 return h>b.y-2?0:1.51*smooth((2.65-Math.abs(u-1.83))/.91)*smooth((2.57-Math.abs(p.y+1.77-h))/1.15)
}