import * as T from 'three'
import {city} from './city'
import {clear,rig} from './rig'
import {Session,type Ticket} from './network'
import {action,clamp,controls,dist,ground,refuge,tick,defaults,type Point,type Look,type Hero} from './sim'
type Prefs={sound:boolean,quality:string,touch?:boolean}
export type Running=ReturnType<typeof play>
export function play(el:HTMLElement,look:Look,prefs:Prefs,ticket:Ticket|null,exit:(reason:string)=>void,menu:()=>void){
 let mobile=navigator.maxTouchPoints>0||!!prefs.touch
 const renderer=new T.WebGLRenderer({antialias:!mobile&&prefs.quality==="High",powerPreference:'high-performance'})
 const view=renderer.domElement
 el.appendChild(view)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.06,1400),town=city(scene)
 const node=(id:string)=>el.querySelector<HTMLElement>('#'+id)!
 const input=controls(),session=new Session(look,input,ticket,exit),keys=new Set<string>()
 const signal=new AbortController(),on={signal:signal.signal}
 const audio=window.AudioContext?new AudioContext():null
 function sound(from:number,to:number,duration=.16,volume=.07){
  if(!prefs.sound||!audio)return
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
  osc.type='triangle';osc.frequency.setValueAtTime(from,now);osc.frequency.exponentialRampToValueAtTime(to,now+duration)
  gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration)
  osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+duration)
 }
 function resize(){
  const width=el.clientWidth||window.visualViewport?.width||innerWidth,height=el.clientHeight||window.visualViewport?.height||innerHeight
  const high=prefs.quality==='High'
  renderer.setPixelRatio(Math.min(high?1.6:prefs.quality==="Low"?.65:1,devicePixelRatio,Math.sqrt((high?2400000:1100000)/(width*height))))
  renderer.setSize(width,height)
  renderer.shadowMap.enabled=high
  renderer.shadowMap.type=T.PCFShadowMap
  cam.aspect=width/height;cam.fov=cam.aspect<1?72:62;cam.updateProjectionMatrix()
 }
 resize();const observer=new ResizeObserver(resize);observer.observe(el);window.addEventListener('resize',resize,on)
 const start=performance.now()
 let paused=false,pitch=.13,yaw=0,drag=-1,joy=-1,tx=0,ty=0,jx=0,jy=0,ax=0,az=0
 const stick=node('stick'),knob=stick.firstElementChild as HTMLElement
 function reset(){
  keys.clear();ax=az=0;input.swing=false;joy=drag=-1;knob.style.transform='';input.x=input.z=0
 }
 function lock(){
  if(!mobile&&!paused&&view.requestPointerLock&&!document.pointerLockElement){
   try{view.requestPointerLock()?.catch(()=>{})}catch{}
  }
 }
 function pause(p:boolean){paused=p;reset();if(p&&document.pointerLockElement)document.exitPointerLock()}
 function turn(x:number,y:number){
  yaw+=clamp(x,-120,120)*.0038
  pitch=clamp(pitch+y*.0033,-.88,1.18)
 }
 function tap(k:string){
  if(paused)return
  if(audio?.state==='suspended')void audio.resume()
  if(k==='jump'||k==='power'||k==='dodge'||k==='rescue'||k==='attack')input[k]++
  if(k==='swing')input.swing=true
  if(k==='jump'||k==='dodge')sound(150,410)
 }
 window.addEventListener('keydown',e=>{
  if(paused||e.repeat)return
  keys.add(e.code)
  const key:Record<string,string>={Space:'jump',KeyE:'rescue',ShiftLeft:'dodge',ShiftRight:'dodge',KeyQ:'power',KeyF:'attack',KeyR:'swing'}
  if(key[e.code]){e.preventDefault();tap(key[e.code])}
 },on)
 window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyR')input.swing=false},on)
 window.addEventListener('blur',reset,on)
 window.addEventListener('pagehide',()=>session.close(),on)
 view.addEventListener('contextmenu',e=>e.preventDefault(),on)
 view.addEventListener('pointerdown',e=>{
  if(paused)return
  if(e.pointerType==='mouse'){lock();tap(e.button===2?'swing':'attack')}
  else{view.setPointerCapture(e.pointerId);drag=e.pointerId;tx=e.clientX;ty=e.clientY}
 },on)
 window.addEventListener('pointermove',e=>{
  if(paused)return
  if(e.pointerType==='mouse'&&(document.pointerLockElement===view||e.buttons))turn(e.movementX,e.movementY)
  if(e.pointerId===drag){turn((e.clientX-tx)*1.52,(e.clientY-ty)*1.52);tx=e.clientX;ty=e.clientY}
  if(e.pointerId===joy){
   const x=e.clientX-jx,y=e.clientY-jy,n=Math.max(37,Math.hypot(x,y))
   ax=x/n;az=-y/n;knob.style.transform='translate('+ax*36+'px,'+(-az*36)+'px)'
  }
 },on)
 const release=(e:PointerEvent)=>{
  if(e.pointerId===drag)drag=-1
  if(e.pointerId===joy){joy=-1;ax=az=0;knob.style.transform=''}
  if(e.button===2)input.swing=false
 }
 window.addEventListener('pointerup',release,on);window.addEventListener('pointercancel',release,on)
 stick.addEventListener('pointerdown',e=>{
  const r=stick.getBoundingClientRect();jx=r.x+r.width/2;jy=r.y+r.height/2
  joy=e.pointerId;stick.setPointerCapture(joy);ax=clamp((e.clientX-jx)/37,-1,1);az=clamp((jy-e.clientY)/37,-1,1)
 },on)
 for(const button of el.querySelectorAll<HTMLButtonElement>('[data-play]')){
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);tap(button.dataset.play!)},on)
  button.addEventListener('lostpointercapture',()=>{if(button.dataset.play==='swing')input.swing=false},on)
 }
 const rescue=el.querySelector<HTMLButtonElement>('[data-play=rescue]')!
 const people=new Map<string,ReturnType<typeof character>>()
 function disc(color:string,radius:number){
  const mesh=new T.Mesh(new T.RingGeometry(radius*.94,radius,64),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.86}))
  mesh.rotation.x=-Math.PI/2;scene.add(mesh);return mesh
 }
 function character(p:Hero){
  const figure=rig(p.look),line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xffead8}))
  const pulse=disc(p.look.color,1)
  scene.add(figure.root,line)
  figure.root.position.copy(p)
  return {figure,line,pulse}
 }
 const civilian=rig(defaults,'woman'),zone=disc('#52ffba',5.7),pickup=disc('#ffb847',2.2)
 scene.add(civilian.root)
 const enemies=session.state.enemies.map(()=>{
  const r=rig(defaults,'enemy');scene.add(r.root)
  const trap=disc('#90ecff',.8);return {...r,trap}
 })
 const markers=new Map<string,HTMLElement>()
 const v=new T.Vector3(),focus=new T.Vector3(),arm=new T.Vector3(),goal=new T.Vector3()
 function label(key:string,text:string,point:Point,h:number,color:string,pin=false){
  let m=markers.get(key)
  if(!m){m=document.createElement('div');node('markers').appendChild(m);markers.set(key,m)}
  v.set(point.x,point.y+h,point.z).project(cam)
  const back=v.z>1
  if(!pin&&(back||Math.abs(v.x)>.98||Math.abs(v.y)>1)){m.hidden=true;return}
  const x=clamp(back?(v.x>0?-1:1):v.x,-.82,.82),y=clamp(back?-.4:v.y,-.8,.73)
  m.hidden=false;m.textContent=text;m.style.color=color
  m.style.left=50+x*50+'%';m.style.top=50-y*50+'%'
 }
 let last=start,acc=0,prevRope=false,prevHp=100,prevScore=0,prevCD=0,prevPunch=0,until=0
 function notice(text:string,ms=1800){node('notice').textContent=text;until=performance.now()+ms}
 function frame(now:number){
  const dt=clamp((now-last)/1000,0,.15);last=now
  if(paused&&!ticket)return
  const k=(code:string)=>+keys.has('Key'+code)
  input.x=clamp(ax+k('D')-k('A'),-1,1);input.z=clamp(az+k('W')-k('S'),-1,1);input.yaw=yaw
  if(session.host){
   acc+=dt
   while(acc>=1/60){tick(session.state,session.inputs,1/60);acc-=1/60}
  }
  session.send(now)
  const s=session.state,t=s.time,me=s.players.find(p=>p.id===session.id)
  if(!me){
   node('goal').textContent='Connecting to host…'
   if(now-start>58000)exit('Host did not respond. Please rejoin.')
   return
  }
  for(const m of markers.values())m.hidden=true
  for(const [id,r] of people)if(!s.players.some(p=>p.id===id)){
   scene.remove(r.figure.root,r.line,r.pulse);clear(r.figure.root);clear(r.line);clear(r.pulse);people.delete(id)
  }
  for(const p of s.players){
   if(!people.has(p.id))people.set(p.id,character(p))
   const {figure,line,pulse}=people.get(p.id)!
   goal.set(p.x,p.y,p.z)
   figure.root.position.lerp(goal,session.host||figure.root.position.distanceTo(goal)>12?1:1-Math.exp(-dt*19))
   const a=figure.root.rotation.y
   figure.root.rotation.y=a+Math.atan2(Math.sin(-p.face-a),Math.cos(-p.face-a))*Math.min(1,dt*16)
   figure.pose(t,p,p.id===s.carrier)
   line.visible=!!p.rope
   if(p.rope){
    figure.wrist.localToWorld(arm.set(0,-.22,0))
    const attr=line.geometry.attributes.position
    attr.setXYZ(0,arm.x,arm.y,arm.z);attr.setXYZ(1,p.rope.x,p.rope.y,p.rope.z);attr.needsUpdate=true;line.frustumCulled=false
   }
   const wave=(p.look.power?7:4)-p.cd
   pulse.visible=wave<.6
   if(pulse.visible){pulse.position.copy(p);pulse.position.y+=.29;pulse.scale.setScalar(.7+wave*(p.look.power?22:5));pulse.material.opacity=1-wave/.6}
  }
  const player=people.get(me.id)!.figure.root
  focus.copy(player.position);focus.y+=1.4
  const range=(cam.aspect<1?6.2:4.9)+(me.rope?2:0)
  let radius=range
  for(let r=.4;r<=range;r+=.24){
   const b=ground(focus.x-Math.sin(yaw)*Math.cos(pitch)*r,focus.z+Math.cos(yaw)*Math.cos(pitch)*r,.12)
   if(b&&b.y>focus.y+Math.sin(pitch)*r){radius=Math.max(.5,r-.27);break}
  }
  cam.position.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(radius).add(focus)
  cam.position.y=Math.max(cam.position.y,(ground(cam.position.x,cam.position.z)?.y||0)+.26)
  cam.lookAt(focus);cam.updateMatrixWorld()
  town.update(t,focus)
  for(const p of s.players)if(p!==me)label(p.id,p.look.name,p,2.5,'#adebff')
  const safe=refuge(s),carrying=s.carrier===me.id
  zone.position.copy(safe);zone.position.y=.13;zone.visible=!!s.carrier
  pickup.visible=!s.carrier;pickup.position.copy(s.woman);pickup.position.y+=.06
  if(s.carrier){
   const carrier=people.get(s.carrier)!.figure.root
   civilian.root.position.copy(carrier.localToWorld(arm.set(0,.15,-.37)))
   civilian.root.rotation.set(0,carrier.rotation.y+Math.PI*.5,-.76,'YXZ')
   label('mission','Safe zone · '+Math.round(dist(me,safe))+' m',safe,1,'#6affb4',true)
  }else{
   civilian.root.position.copy(s.woman);civilian.root.rotation.set(0,Math.atan2(s.woman.x-me.x,s.woman.z-me.z),0)
   label('mission','Rescue · '+Math.round(dist(me,s.woman))+' m',s.woman,2.35,'#ffc05c',true)
  }
  civilian.pose(t,undefined,false,!!s.carrier)
  let nearest=Infinity,near=-1
  s.enemies.forEach((e,i)=>{
   const r=enemies[i],d=dist(me,e)
   r.root.visible=!e.dead&&d<95;r.trap.visible=!!e.trap&&!e.dead
   if(e.dead)return
   if(d<nearest){near=i;nearest=d}
   if(!r.root.visible)return
   r.root.position.copy(e);r.root.rotation.y=-e.face;r.pose(t,e)
   if(r.trap.visible){r.trap.position.copy(e);r.trap.position.y=.7+Math.sin(t*4)*.35}
   if(d<19)label('e'+i,e.trap?'Bound':Math.max(0,e.hp)+' HP',e,2.26,'#ff8277')
  })
  if(near>=0&&nearest>=19)label('crime','Crime · '+Math.round(nearest)+' m',s.enemies[near],2.6,'#ff8779',true)
  const use=action(s,me)
  rescue.style.display=use?'flex':'none'
  node('goal').textContent=carrying?'Carry the civilian to safety':s.carrier?'Protect your teammate':nearest<16?'Stop the criminals':'Reach the rooftop rescue'
  node('prompt').textContent=use?(mobile?'Tap hand':'E')+' · '+use:nearest<10&&!carrying?(mobile?'Tap swords to strike':'Left click to strike • Shift to dodge'):now-start<12500&&!me.rope?(mobile?'Hold the chain to swing':'WASD to move   •   Hold right click to swing   •   Esc for menu'):''
  node('health').style.width=clamp(me.hp,0,100)+'%'
  node('score').textContent=me.score+' pts'
  node('cool').textContent=me.cd?Math.ceil(me.cd)+'s':'Ready'
  node('hit').style.opacity=String(me.hit*2)
  if(me.score>prevScore){notice(me.score-prevScore>=500?'Civilian safe  +500':'Criminal defeated  +100');sound(490,1040,.36)}
  if(me.rope&&!prevRope)sound(960,160,.27)
  if(me.punch>prevPunch)sound(170,40,.16,.16)
  if(me.cd>prevCD)sound(89,820,.47)
  if(me.hp<prevHp)sound(95,37,.28,.21)
  if(me.hp>prevHp)notice('Recovered on a rooftop')
  if(now>until)node('notice').textContent=''
  prevRope=!!me.rope;prevHp=me.hp;prevScore=me.score;prevPunch=me.punch;prevCD=me.cd
  renderer.render(scene,cam)
 }
 renderer.setAnimationLoop(frame)
 return {isHost:session.host,pause,lock,settings(p:Prefs){prefs=p;mobile=!!prefs.touch;resize()},stop(){
  signal.abort();observer.disconnect();session.close();renderer.setAnimationLoop(null)
  if(document.pointerLockElement===view)document.exitPointerLock()
  clear(scene);town.reflection.dispose();town.key.shadow.dispose();renderer.dispose();view.remove();audio?.close()
  node('markers')?.replaceChildren()
 }}
}




