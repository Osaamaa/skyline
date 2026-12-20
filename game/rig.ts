import * as T from 'three'
import {defaults,type Look,type Hero,type Enemy} from './sim'
const ball=new T.SphereGeometry(1,16,12),block=new T.BoxGeometry(),taper=new T.CylinderGeometry(.85,1,1,12)
export function clear(scene:T.Object3D){
 const seen=new Set()
 scene.traverse(o=>{
  if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Sprite){
   if(!seen.has(o.geometry)){o.geometry.dispose();seen.add(o.geometry)}
   for(const m of [o.material].flat())if(!seen.has(m)){m.map?.dispose();m.dispose();seen.add(m)}
  }
 })
}
function mat(color:string,metalness=.12,roughness=.55){
 return new T.MeshStandardMaterial({color,roughness,metalness})
}
const add=(o:T.Object3D,x=0,y=0,z=0)=>{
 const g=new T.Group();o.add(g);g.position.set(x,y,z);return g
}
export function rig(look:Look=defaults,role:'hero'|'enemy'|'woman'='hero'){
 const civilian=role==='woman',hero=role==='hero'
 const root=new T.Group(),body=add(root,0,1,0)
 const suit=mat(hero?'#121d30':civilian?'#285693':'#312a36'),armor=mat(hero?'#34425a':civilian?'#ffd075':'#af2e32',.42,.4)
 const black=mat('#0b101b',.24),accent=mat(hero?look.color:civilian?'#f6ca66':'#712125'),skin=mat(civilian?'#bf744f':'#985f47'),hair=mat('#311c1b')
 const light=mat(look.color,.2,.2)
 light.emissive.set(look.color);light.emissiveIntensity=look.glow?1.8:0
 const shape=(o:T.Group,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,geo:T.BufferGeometry=ball)=>{
  const a=new T.Mesh(geo,m);a.scale.set(w,h,d);a.position.set(x,y,z);a.castShadow=true;o.add(a);return a
 }
 const width=civilian?.82:1
 const chest=add(body,0,.1)
 shape(body,suit,0,.015,0,.203,.15,.14)
 shape(chest,hero?suit:armor,0,.145,0,.19,.26,.138)
 shape(chest,hero?armor:accent,0,.32,0,.274*width,.209,.166)
 shape(chest,black,0,.51,0,.1,.12,.1)
 if(hero){
  for(let j=0;j<3;j++)shape(chest,armor,0,.05+.068*j,-.121,.146,.046,.032)
  shape(body,black,0,.09,0,.22,.082,.16,taper)
  shape(body,accent,0,.09,-.166,.099,.055,.018,block)
  shape(chest,black,0,.292,.128,.12,.175,.04)
  for(let j=0;j<3;j++)shape(chest,light,0,.225+j*.05,.169,.072-j*.014,.016,.012,block)
 }
 const head=add(chest,0,.672,-.012)
 shape(head,civilian?skin:black,0,0,0,.146,.184,.155)
 if(hero){
  shape(head,armor,0,.043,.012,.15,.152,.154)
  shape(head,black,0,-.013,-.108,.145,.063,.075)
  if(!look.mask)shape(head,light,0,-.016,-.124,.146,.019,.065)
  for(const s of [-1,1]){
   if(look.mask)shape(head,light,s*.069,-.014,-.159,.06,.024,.024).rotation.z=s*.21
   shape(head,armor,s*.135,-.025,.013,.025,.065,.065)
   shape(head,accent,s*.111,.023,.09,.015,.08,.038).rotation.x=.24
  }
 }else{
  shape(head,civilian?hair:armor,0,.087,.018,.16,.135,.166)
  if(civilian){shape(head,hair,0,-.068,.109,.154,.22,.099);shape(head,hair,0,.092,.17,.072,.096,.108)}
  else shape(head,skin,0,0,-.107,.124,.045,.061)
  for(const s of [-1,1])shape(head,black,s*.057,0,-.146,.017,.012,.014)
 }
 const limbs=[-1,1].map(s=>{
  if(hero){
   for(const f of [-1,1]){
    const stripe=shape(chest,accent,s*.132,.355,.136*f,.155,.034,.024,block)
    stripe.rotation.z=s*(look.pattern?.08:.49)
    shape(chest,light,s*.148,.294,.14*f,.11,.009,.016,block).rotation.z=stripe.rotation.z
   }
  }
  const arm=add(chest,s*.266*width,.388,0),elbow=add(arm,0,-.329,0)
  shape(arm,armor,0,-.035,0,.111,.13,.126)
  shape(arm,hero?suit:armor,0,-.195,0,.091,.185,.098)
  shape(elbow,hero?black:armor,0,-.12,0,.078,.184,.086)
  shape(elbow,hero?black:skin,0,-.346,-.02,.069,.098,.081)
  if(hero){
   shape(arm,accent,0,-.06,0,.117,.066,.134,taper)
   shape(elbow,armor,0,-.173,.002,.093,.195,.092,taper)
   shape(elbow,black,s*.075,-.167,0,.058,.203,.096,block)
   shape(elbow,light,s*.106,-.167,0,.009,.136,.029,block)
  }
  const leg=add(body,.118*s,0,0),knee=add(leg,0,-.46,0)
  shape(leg,suit,0,-.218,0,.114,.296,.135)
  shape(knee,suit,0,-.179,.018,.09,.251,.098)
  shape(knee,black,0,-.364,0,.085,.137,.091)
  shape(knee,black,0,-.467,-.065,.102,.073,.174)
  if(hero){
   shape(knee,armor,0,-.017,-.079,.088,.114,.051)
   shape(knee,accent,0,-.17,0,.094,.05,.117,taper)
   shape(leg,armor,.074*s,-.235,0,.047,.171,.102)
   shape(leg,accent,s*.118,-.223,.006,.01,.212,.042,block)
  }
  return {arm,elbow,knee,leg,s}
 })
 if(civilian)root.scale.setScalar(.9)
 function pose(t:number,p?:Hero|Enemy,carrying=false,held=false){
  const h=p&&'rope' in p?p:null,e=p&&'trap' in p?p:null
  const swing=h?.rope,air=h&&!h.grounded&&!h.wall
  const run=h?(h.wall?1:air?0:Math.min(1,Math.hypot(h.v.x,h.v.z)/8)):e?(e.trap?0:.5):0
  const phase=p?.step||0,hit=p?.hit||0
  const strike=h?.punch?Math.sin(h.punch/.36*Math.PI):e&&e.attack>.9?Math.sin((e.attack-.9)/.35*Math.PI):0
  const kick=h?.combo===0?strike:0
  body.position.y=1+Math.sin(t*3)*.009-Math.abs(Math.cos(phase))*run*.069-(h?.land||0)*.88-(h?.dodge||0)
  body.rotation.set(held?-.21:hit?.28:swing?.33:air?.16:0,0,0)
  if(h?.flip)body.rotation.x-=Math.PI*2*(1-h.flip/.62)
  if(h?.dodge)body.rotation.z=.48
  chest.rotation.set(-run*.27-(h?.land||0)*1.7,Math.cos(phase)*run*.21+strike*.31,0)
  head.rotation.set(run*.23,Math.sin(t*.84)*.14,0)
  for(const {arm,elbow,leg,knee,s} of limbs){
   const cycle=s*Math.sin(phase)
   leg.rotation.set(run*cycle*.94,0,.055*s)
   knee.rotation.x=-.08-run*Math.max(0,s*Math.cos(phase))*1.18
   arm.rotation.set(-run*cycle*.94-.18,0,s*(.14+Math.sin(t*2)*.028))
   elbow.rotation.x=.31+run*.82
   if(air){leg.rotation.x=s===1?.8:-.5;knee.rotation.x=s===1?-1.45:-.63;arm.rotation.z=s*1.12}
   if(swing){arm.rotation.set(s===1?2.69:-.77,0,s*.25);elbow.rotation.x=.15}
   if(h?.wall){arm.rotation.x=2.17+cycle*.8;leg.rotation.x=.64-cycle*.7;knee.rotation.x=-1}
   if(h?.flip||h?.dodge){leg.rotation.x=1.25;knee.rotation.x=-1.86;arm.rotation.set(.58,0,.4*s)}
   if(strike&&s===(h?.combo===1?-1:1)){arm.rotation.x=1.54*strike;elbow.rotation.x=.14}
   if(kick&&s===1){leg.rotation.x=1.73*kick;knee.rotation.x=0}
   if(e?.trap)arm.rotation.z=s*.04
   if(civilian&&!held&&s===1)arm.rotation.z=2.5+.38*Math.sin(t*4)
   if(carrying&&!swing||carrying&&s===-1){arm.rotation.set(.66,0,s*.11);elbow.rotation.x=1.48}
   if(held){leg.rotation.x=1.27;knee.rotation.x=-1.31;arm.rotation.set(1.25,0,s*.22);elbow.rotation.x=.82}
  }
 }
 return {root,pose,wrist:limbs[1].elbow}
}
export function preview(el:HTMLElement,look:Look){
 const r=new T.WebGLRenderer({alpha:true,antialias:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,15)
 r.setPixelRatio(Math.min(2,devicePixelRatio));el.appendChild(r.domElement)
 const figure=rig(look);scene.add(figure.root,new T.HemisphereLight(0xe0eeff,0xeac2ae,2))
 const key=new T.DirectionalLight(0xffe8ce,3.4);key.position.set(2,4,-4);scene.add(key)
 const edge=new T.DirectionalLight(look.color,4);edge.position.set(-1,1,1);scene.add(edge)
 const resize=new ResizeObserver(()=>{
  const w=el.clientWidth,h=el.clientHeight
  r.setSize(w,h);camera.aspect=w/h;camera.position.set(0,1.17,-3.75);camera.lookAt(0,1,0);camera.updateProjectionMatrix()
 });resize.observe(el)
 r.setAnimationLoop(t=>{figure.root.rotation.y=.45+Math.sin(t*.001)*.35;figure.pose(t*.001);r.render(scene,camera)})
 return ()=>{resize.disconnect();r.setAnimationLoop(null);clear(scene);r.dispose();r.domElement.remove()}
}

