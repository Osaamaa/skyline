import * as T from 'three'
import {web,shadow} from './effects'
import {command,axes,isMotion} from './keys'
import {webTarget} from './sim'
import {city} from './city'
import {clear,rig} from './rig'
import {Session,type Ticket} from './network'
import {action,clamp,controls,dist,ground,refuge,tick,defaults,type Point,type Look,type Hero} from './sim'
type Prefs={sound:boolean,quality:string,touch?:boolean}
export type Running=ReturnType<typeof play>
export function play(el:HTMLElement,look:Look,prefs:Prefs,ticket:Ticket|null,exit:(reason:string)=>void,menu:()=>void){
 let mobile=prefs.touch??(navigator.maxTouchPoints>0)
 const renderer=new T.WebGLRenderer({antialias:!mobile&&prefs.quality!=="Low",powerPreference:'high-performance'})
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
 let paused=false,pitch=.18,yaw=0,drag=-1,joy=-1,tx=0,ty=0,jx=0,jy=0,ax=0,az=0
 const stick=node('stick'),knob=stick.firstElementChild as HTMLElement
 let mouseSwing=false,touchSwing=false
 const swing=()=>input.swing=mouseSwing||touchSwing||keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyR')
 function reset(){
  keys.clear();ax=az=0;mouseSwing=touchSwing=input.swing=false;joy=drag=-1;knob.style.transform='';input.x=input.z=0
  el.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))
 }
 function pause(p:boolean){paused=p;reset()}
 function turn(x:number,y:number){
  yaw+=clamp(x,-120,120)*.0038
  pitch=clamp(pitch+y*.0033,-.78,1.12)
 }
 function tap(k:string){
  if(paused)return
  if(audio?.state==='suspended')void audio.resume()
  if(k==='jump'||k==='power'||k==='dodge'||k==='rescue'||k==='attack'||k==='web')input[k]++
  if(k==='jump'||k==='dodge')sound(150,410)
  if(k==='web'){
   const s=session.state,p=s.players.find(p=>p.id===session.id)
   if(!p)return
   if(p.rope&&s.carrier===p.id)notice('Release the swing line to fire',1000)
   else if(!p.webCD&&webTarget(s,p,yaw)<0)notice('Face a criminal within 36 m',1200)
  }
 }
 window.addEventListener('keydown',e=>{
  if(paused||e.altKey||e.metaKey||e.ctrlKey)return
  const k=command(e.code)
  if(!k&&!isMotion(e.code))return
  e.preventDefault()
  if(e.repeat)return
  keys.add(e.code)
  if(k)tap(k)
  if(e.code==='Home'){yaw=session.state.players.find(p=>p.id===session.id)?.face||0;pitch=.18}
  swing()
 },on)
 window.addEventListener('keyup',e=>{keys.delete(e.code);swing()},on)
 window.addEventListener('blur',reset,on)
 window.addEventListener('pagehide',()=>session.close(),on)
 view.addEventListener('contextmenu',e=>e.preventDefault(),on)
 let left=false,travel=0
 view.addEventListener('pointerdown',e=>{
  if(paused)return
  e.preventDefault()
  if(e.pointerType==='mouse'){
   if(e.button===1){tap('web');return}
   if(e.button===2){mouseSwing=true;swing()}
   if(e.button===0){left=true;travel=0}
  }
  view.setPointerCapture(e.pointerId);drag=e.pointerId;tx=e.clientX;ty=e.clientY
 },on)
 window.addEventListener('pointermove',e=>{
  if(paused)return
  if(e.pointerId===drag){
   const dx=e.clientX-tx,dy=e.clientY-ty
   travel+=Math.abs(dx)+Math.abs(dy)
   turn(dx*1.45,dy*1.45);tx=e.clientX;ty=e.clientY
  }
  if(e.pointerId===joy){
   const x=e.clientX-jx,y=e.clientY-jy,n=Math.max(37,Math.hypot(x,y))
   ax=x/n;az=-y/n;knob.style.transform='translate('+ax*36+'px,'+(-az*36)+'px)'
  }
 },on)
 const release=(e:PointerEvent)=>{
  if(e.pointerId===drag){
   if(left&&travel<7&&e.type==='pointerup')tap('attack')
   left=false;drag=-1
  }
  if(e.pointerId===joy){joy=-1;ax=az=0;knob.style.transform=''}
  if(e.button===2||e.type==='pointercancel'){mouseSwing=false;swing()}
 }
 window.addEventListener('pointerup',release,on);window.addEventListener('pointercancel',release,on)
 stick.addEventListener('pointerdown',e=>{
  const r=stick.getBoundingClientRect();jx=r.x+r.width/2;jy=r.y+r.height/2
  joy=e.pointerId;stick.setPointerCapture(joy);ax=clamp((e.clientX-jx)/37,-1,1);az=clamp((jy-e.clientY)/37,-1,1)
 },on)
 for(const button of el.querySelectorAll<HTMLButtonElement>('[data-play]')){
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);button.classList.add('pressed');tap(button.dataset.play!);if(button.dataset.play==='swing'){touchSwing=true;swing()}},on)
  button.addEventListener('lostpointercapture',()=>{button.classList.remove('pressed');if(button.dataset.play==='swing'){touchSwing=false;swing()}},on)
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
  const shot=line.clone();shot.geometry=line.geometry.clone()
  scene.add(figure.root,line,shot)
  figure.root.position.copy(p)
  return {figure,line,shot,pulse,shade:shadow(scene)}
 }
 const civilian=rig(defaults,'woman'),zone=disc('#52ffba',5.7),pickup=disc('#ffb847',2.2)
 scene.add(civilian.root)
 const civShade=shadow(scene)
 const enemies=session.state.enemies.map((e)=>{
  const r=rig(defaults,'enemy',e.variant);scene.add(r.root)
  return {...r,trap:web(scene),shade:shadow(scene)}
 })
 const markers=new Map<string,HTMLElement>()
 const v=new T.Vector3(),focus=new T.Vector3(),arm=new T.Vector3(),goal=new T.Vector3()
 function label(key:string,text:string,point:Point,h:number,color:string,pin=false){
  let m=markers.get(key)
  if(!m){m=document.createElement('div');node('markers').appendChild(m);markers.set(key,m)}
  v.set(point.x,point.y+h,point.z).project(cam)
  const back=v.z>1
  if(!pin&&(back||Math.abs(v.x)>.98||Math.abs(v.y)>1)){m.hidden=true;return}
  const x=clamp(back?(v.x>0?-1:1):v.x,-.82,.82),y=clamp(back?-.42:v.y,key==='mission'?-.59:-.72,.69)
  m.hidden=false;m.textContent=back&&pin?'Behind · '+text:text;m.style.color=color
  m.style.left=50+x*50+'%';m.style.top=50-y*50+'%'
 }
 function contact(m:ReturnType<typeof shadow>,where:Point,level:number){
  const gap=Math.max(0,where.y-level)
  m.visible=gap<9
  m.position.set(where.x-.09,level+(level?.014:.073),where.z+.126)
  m.scale.set(1.24+gap*.12,2.1+gap*.12,1);m.material.opacity=.91/(1+gap*.5)
 }
 let chaseRange=4.65,orbit=0,downTilt=0,lastShot=0,engaged=false
 let last=start,acc=0,prevRope=false,prevHp=100,prevScore=0,prevCD=0,prevPunch=0,until=0
 function notice(text:string,ms=1800){node('notice').textContent=text;until=performance.now()+ms}
 function frame(now:number){
  const dt=clamp((now-last)/1000,0,.15);last=now
  if(paused&&!ticket)return
  const arrows=axes(keys)
  yaw+=(Number(keys.has('PageDown'))-Number(keys.has('PageUp')))*dt*2.45
  input.x=clamp(ax+arrows.x,-1,1);input.z=clamp(az+arrows.z,-1,1);input.yaw=yaw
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
   if(civilian.root.parent===r.figure.socket)scene.add(civilian.root)
   scene.remove(r.figure.root,r.line,r.shot,r.pulse,r.shade);clear(r.shot);clear(r.shade);clear(r.figure.root);clear(r.line);clear(r.pulse);people.delete(id)
  }
  for(const p of s.players){
   if(!people.has(p.id))people.set(p.id,character(p))
   const {figure,line,shot,pulse,shade}=people.get(p.id)!
   goal.set(p.x,p.y,p.z)
   figure.root.position.lerp(goal,session.host||figure.root.position.distanceTo(goal)>12?1:1-Math.exp(-dt*19))
   const a=figure.root.rotation.y
   figure.root.rotation.y=a+Math.atan2(Math.sin(-p.face-a),Math.cos(-p.face-a))*Math.min(1,dt*16)
   const hit=p.webCD>.55&&p.shot>=0?s.enemies[p.shot]:null
   const bound=hit?{x:hit.x,y:hit.y+1,z:hit.z}:undefined
   const dual=!!p.rope&&s.carrier!==p.id
   figure.pose(t,p,p.id===s.carrier,false,p.rope||bound,dual?bound:undefined)
   contact(shade,figure.root.position,ground(p.x,p.z)?.y||0)
   function beam(wire:typeof line,end:Point|undefined,side:number,u:number){
    wire.visible=!!end
    if(!end)return
    figure.arms[side].hand.localToWorld(arm.set(0,.015,0))
    const attr=wire.geometry.attributes.position
    attr.setXYZ(0,arm.x,arm.y,arm.z)
    arm.lerp(goal.set(end.x,end.y,end.z),u)
    attr.setXYZ(1,arm.x,arm.y,arm.z);attr.needsUpdate=true;wire.frustumCulled=false
   }
   beam(line,p.rope||undefined,1,1)
   beam(shot,bound,dual?0:1,clamp((.9-p.webCD)/.1,0,1))
   const wave=(p.look.power?7:4)-p.cd
   pulse.visible=wave<.6
   if(pulse.visible){pulse.position.copy(p);pulse.position.y+=.29;pulse.scale.setScalar(.7+wave*(p.look.power?22:5));pulse.material.opacity=1-wave/.6}
  }
  const player=people.get(me.id)!.figure.root
  const carrying=s.carrier===me.id,speed=Math.hypot(me.v.x,me.v.z)
  const ease=1-Math.exp(-dt*5)
  downTilt+=((me.wall?-.36:me.grounded?0:clamp(.15-me.v.y*.016,-.13,.49))-downTilt)*ease
  const elevation=clamp(pitch+downTilt,-.78,1.25)
  orbit+=((carrying&&me.grounded&&!input.x&&!input.z?.64:0)-orbit)*ease
  focus.copy(player.position);focus.y+=1.23
  const range=(cam.aspect<1?5.55:carrying?4.06:4.46)+Math.min(2.55,speed*.081)
  chaseRange+=(range-chaseRange)*ease
  let radius=chaseRange
  // Orbit to a three-quarter view on pickup. Arrows keep their world heading.
  const viewYaw=yaw+orbit
  
  for(let r=.4;r<=chaseRange;r+=.21){
   const b=ground(focus.x-Math.sin(viewYaw)*Math.cos(elevation)*r,focus.z+Math.cos(viewYaw)*Math.cos(elevation)*r,.12)
   if(b&&b.y>focus.y+Math.sin(elevation)*r){radius=Math.max(.27,r-.23);break}
  }
  cam.position.set(-Math.sin(viewYaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(viewYaw)*Math.cos(elevation)).multiplyScalar(radius).add(focus)
  cam.position.y=Math.max(cam.position.y,(ground(cam.position.x,cam.position.z)?.y||0)+.26)
  cam.lookAt(focus);cam.updateMatrixWorld()
  town.update(t,focus)
  for(const p of s.players)if(p!==me)label(p.id,p.look.name,p,2.5,'#adebff')
  const safe=refuge(s)
  zone.position.copy(safe);zone.position.y=.13;zone.visible=!!s.carrier
  pickup.visible=!s.carrier;pickup.position.copy(s.woman);pickup.position.y+=.06
  if(s.carrier){
   const carrier=people.get(s.carrier)!.figure
   if(civilian.root.parent!==carrier.socket)carrier.socket.add(civilian.root)
   civilian.root.position.set(0,0,0);civilian.root.rotation.set(0,0,0)
   civShade.visible=false
   label('mission','Safe zone · '+Math.round(dist(me,safe))+' m',safe,1,'#6affb4',true)
  }else{
   if(civilian.root.parent!==scene)scene.add(civilian.root)
   contact(civShade,s.woman,s.woman.y)
   civilian.root.position.copy(s.woman);civilian.root.rotation.set(0,Math.atan2(s.woman.x-me.x,s.woman.z-me.z),0)
   label('mission','Rescue · '+Math.round(dist(me,s.woman))+' m',s.woman,2.35,'#ffc05c',true)
  }
  civilian.pose(t,undefined,false,!!s.carrier)
  let nearest=Infinity,near=-1
  s.enemies.forEach((e,i)=>{
   const r=enemies[i],d=dist(me,e)
   r.root.visible=(!e.dead||e.dead>19)&&d<78;r.trap(e);r.shade.visible=r.root.visible
   if(r.root.visible){r.root.position.copy(e);r.root.rotation.y=-e.face;r.pose(t,e);contact(r.shade,e,e.y)}
   if(e.dead)return
   if(d<nearest){near=i;nearest=d}
   if(!r.root.visible)return
   if(d<22)label('e'+i,e.trap?'Pinned · '+Math.ceil(e.trap)+'s':e.wind?'Dodge!':e.hp<90?e.hp+' HP':'Hostile',e,2.21,e.trap?'#9cdbff':e.wind?'#ffe261':'#ff8779')
  })
  if(near>=0&&nearest>=19)label('crime','Crime · '+Math.round(nearest)+' m',s.enemies[near],2.6,'#ff8779',true)
  const use=action(s,me)
  const aim=node('aim'),target=carrying&&me.rope?-1:webTarget(s,me,yaw)
  aim.style.display='none'
  if(target>=0){
   const e=s.enemies[target]
   v.set(e.x,e.y+1,e.z).project(cam)
   if(v.z<1&&Math.abs(v.x)<.96&&Math.abs(v.y)<.92){
    aim.style.display='block';aim.style.left=(50+v.x*50)+'%';aim.style.top=(50-v.y*50)+'%';aim.style.opacity=me.webCD?'.35':'1'
   }
  }
  node('speed').textContent=!me.grounded&&speed>12?Math.round(speed*3.6)+' km/h':''
  if(me.webCD>lastShot){sound(1540,110,.24,.11);notice('Web restraint',950)}
  lastShot=me.webCD
  if(carrying&&!engaged)notice('Civilian secured',1300)
  engaged=carrying
  rescue.style.display=use?'flex':'none'
  node('goal').textContent=use==='Rescue'?'Pick up the civilian':carrying?'Carry the civilian to safety':s.carrier?'Protect your teammate':nearest<16?'Stop the criminals':'Reach the rooftop rescue'
  node('prompt').textContent=use?(mobile?'Tap hand':'Enter')+' · '+use:carrying?(me.grounded&&nearest<8?(mobile?'Tap crosshair to defend':'Period (.) to pin • Enter inside the green zone'):me.rope?'Release to coast toward the green zone':mobile?'Hold chain to swing':'Hold Shift to swing • Enter to deliver'):nearest<13&&!me.rope?(mobile?'Crosshair to pin • Swords to strike':'Period (.) to pin • Slash (/) to strike • Comma (,) to dodge'):now-start<18000&&!me.rope?(mobile?'Left stick to run • Hold chain to swing':'Arrow keys to move • Space to jump • Hold Shift to swing'):''
  node('health').style.width=clamp(me.hp,0,100)+'%'
  node('score').textContent=me.score+' pts'
  node('cool').textContent=me.cd?Math.ceil(me.cd)+'s':'Ready'
  node('hit').style.opacity=String(me.hit*2)
  if(me.score>prevScore){notice(me.score-prevScore>=500?'Civilian safe  +500':'Criminal defeated  +100');sound(490,1040,.36)}
  if(me.rope&&!prevRope)sound(960,160,.27)
  if(me.punch>prevPunch)sound(170,40,.16,.16)
  if(me.cd>prevCD)sound(89,820,.47)
  if(me.hp<prevHp)sound(95,37,.28,.21)
  if(me.hp>prevHp)notice(engaged?'Try the rescue again':'Recovered on a rooftop')
  if(now>until)node('notice').textContent=''
  prevRope=!!me.rope;prevHp=me.hp;prevScore=me.score;prevPunch=me.punch;prevCD=me.cd
  renderer.render(scene,cam)
 }
 renderer.setAnimationLoop(frame)
 return {isHost:session.host,pause,settings(p:Prefs){prefs=p;mobile=prefs.touch??(navigator.maxTouchPoints>0);resize()},stop(){
  signal.abort();observer.disconnect();session.close();renderer.setAnimationLoop(null)
  if(document.pointerLockElement===view)document.exitPointerLock()
  clear(scene);town.reflection.dispose();town.key.shadow.dispose();renderer.dispose();view.remove();audio?.close()
  node('markers')?.replaceChildren()
 }}
}
