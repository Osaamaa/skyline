import {shop,wardrobe,overhang,takeaway} from './rooms'
import {walker,entrance,nearby,brands} from './life'
import * as T from 'three'
import {web,shadow} from './effects'
import {command,axes,isMotion} from './keys'
import {district,webTarget} from './sim'
import {traffic,boardingMotion} from './cars'
import {nearCar,streetStart,carPoint,type Car} from './motor'
import {city} from './city'
import {clear,rig} from './rig'
import {Session,type Ticket} from './network'
import {clamp,controls,dist,ground,tick,defaults,type Point,type Look,type Hero} from './sim'
type Prefs={sound:boolean,quality:string,touch?:boolean}
export type Running=ReturnType<typeof play>
export function play(el:HTMLElement,look:Look,prefs:Prefs,ticket:Ticket|null,exit:(reason:string)=>void,menu:()=>void,street=false,mode='solo'){
 let mobile=prefs.touch??(navigator.maxTouchPoints>0)
 const renderer=new T.WebGLRenderer({antialias:!mobile&&prefs.quality!=="Low",powerPreference:'high-performance'})
 const view=renderer.domElement
 el.appendChild(view)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.06,1400),town=city(scene)
 const cars=traffic(scene,town.reflection)
 const node=(id:string)=>el.querySelector<HTMLElement>('#'+id)!
 const input=controls(),session=new Session(look,input,ticket,exit),keys=new Set<string>()
 if(mode==='shops')Object.assign(session.state.players[0],{x:0,y:0,z:ground(0,0)!.d+2.4})
 if(mode==='harbor')Object.assign(session.state.players[0],{x:0,y:0,z:-334})
 if(street&&session.host){Object.assign(session.state.players[0],streetStart)}
 const signal=new AbortController(),on={signal:signal.signal}
 const audio=window.AudioContext?new AudioContext():null
 const stores=shop(scene,el,input,signal.signal)
 function sound(from:number,to:number,duration=.16,volume=.07){
  if(!prefs.sound||!audio)return
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
  osc.type='triangle';osc.frequency.setValueAtTime(from,now);osc.frequency.exponentialRampToValueAtTime(to,now+duration)
  gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration)
  osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+duration)
 }
 let engine:OscillatorNode|undefined,engineGain:GainNode|undefined
 function motor(speed:number,on:boolean){
  if(!audio)return
  if(!engine&&on&&prefs.sound){
   engine=audio.createOscillator();engine.type='triangle'
   engineGain=audio.createGain();engineGain.gain.value=0
   engine.connect(engineGain).connect(audio.destination);engine.start()
  }
  if(!engine||!engineGain)return
  engine.frequency.setTargetAtTime(46+Math.abs(speed)*2.95,audio.currentTime,.12)
  engineGain.gain.setTargetAtTime(prefs.sound&&on?.055+Math.abs(speed)*.0014:0,audio.currentTime,.09)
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
 let slow=0,adapted=false
 const start=performance.now()
 let paused=false,pitch=.18,yaw=0,drag=-1,joy=-1,tx=0,ty=0,jx=0,jy=0,ax=0,az=0
 const stick=node('stick'),knob=stick.firstElementChild as HTMLElement
 let touchBrake=false,mouseSwing=false,touchSwing=false,touchAttack=false
 let left=false,travel=0,mouseStruck=false,nextStrike=0,highlighted=-1
 const swing=()=>input.swing=mouseSwing||touchSwing||keys.has('ShiftLeft')||keys.has('ShiftRight')||keys.has('KeyR')
 function reset(){
  keys.clear();left=touchAttack=touchBrake=input.brake=false;ax=az=0;mouseSwing=touchSwing=input.swing=false;joy=drag=-1;knob.style.transform='';input.x=input.z=0
  el.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))
 }
 function pause(p:boolean){paused=p;reset();if(p)motor(0,false)}
 function turn(x:number,y:number){
  yaw+=clamp(x,-120,120)*.0038
  pitch=clamp(pitch+y*.0033,-.78,1.12)
 }
 function tap(k:string){
  if(paused)return
  if(audio?.state==='suspended')void audio.resume()
  const self=session.state.players.find(p=>p.id===session.id)
  if(k==='use'){input.use++;return}
  if(self?.room)return
  if(k==='car'){
   input.car++
   if(self&&self.car<0&&nearCar(session.state,self)<0)notice('Stand in front of a car or beside a stopped car',1800)
   return
  }
  if(self&&self.car>=0)return
  if(k==='jump'||k==='power'||k==='dodge'||k==='attack'||k==='web')input[k]++
  if(k==='jump'||k==='dodge')sound(150,410)
  if(k==='attack')nextStrike=performance.now()+260
  if(k==='web'){
   input.aim=highlighted
   const s=session.state,p=s.players.find(p=>p.id===session.id)
   if(!p)return
   if(p.webCD)notice('Web recharging',450)
   else if(webTarget(s,p,yaw)<0)notice('Face a criminal within 36 m',1200)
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
 const pinButton=node('aim-label')
 pinButton.addEventListener('pointerdown',e=>{
  e.preventDefault()
  if(e.button===0||e.button===1)tap('web')
 },on)
 pinButton.addEventListener('click',e=>{if(e.detail===0)tap('web')},on)
 view.addEventListener('pointerdown',e=>{
  if(paused)return
  e.preventDefault()
  if(e.pointerType==='mouse'){
   if(e.button===1){tap('web');return}
   if(e.button===2){mouseSwing=true;swing()}
   if(e.button===0){left=true;mouseStruck=false;travel=0;nextStrike=performance.now()+155}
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
   if(left&&!mouseStruck&&travel<7&&e.type==='pointerup')tap('attack')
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
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);button.classList.add('pressed');tap(button.dataset.play!);if(button.dataset.play==='brake')touchBrake=true;if(button.dataset.play==='attack')touchAttack=true;if(button.dataset.play==='swing'){touchSwing=true;swing()}},on)
  button.addEventListener('lostpointercapture',()=>{button.classList.remove('pressed');if(button.dataset.play==='brake')touchBrake=false;if(button.dataset.play==='attack')touchAttack=false;if(button.dataset.play==='swing'){touchSwing=false;swing()}},on)
 }
 const carButton=el.querySelector<HTMLButtonElement>('[data-play=car]')!
 let oldStage=0,oldDriver=0
 const people=new Map<string,ReturnType<typeof character>>()
 function disc(color:string,radius:number){
  const mesh=new T.Mesh(new T.RingGeometry(radius*.94,radius,64),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.86}))
  mesh.rotation.x=-Math.PI/2;scene.add(mesh);return mesh
 }
 function doorHandle(c:Car){
  const angle=c.door*1.12
  const point=carPoint(c,c.side*(.96+.98*Math.sin(angle)),.82-.98*Math.cos(angle))
  point.y=.8;return point
 }
 function character(p:Hero){
  const figure=rig(p.look),line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xffead8}))
  const pulse=disc(p.look.color,1)
  const shot=line.clone();shot.geometry=line.geometry.clone()
  scene.add(figure.root,line,shot)
  figure.root.position.copy(p)
  return {cup:takeaway(figure.wrist),dress:wardrobe(figure),figure,line,shot,pulse,shade:shadow(scene),hand:1,links:-1}
 }

 const enemies=session.state.enemies.map((e)=>{
  const r=rig(defaults,'enemy',e.variant);scene.add(r.root)
  r.root.position.copy(e);return {...r,trap:web(scene),shade:shadow(scene)}
 })
 const markers=new Map<string,HTMLElement>()
 const v=new T.Vector3(),focus=new T.Vector3(),arm=new T.Vector3(),goal=new T.Vector3()
 function label(key:string,text:string,point:Point,h:number,color:string,pin=false){
  let m=markers.get(key)
  if(!m){m=document.createElement('div');node('markers').appendChild(m);markers.set(key,m)}
  v.set(point.x,point.y+h,point.z).project(cam)
  const back=v.z>1
  if(!pin&&(back||Math.abs(v.x)>.98||Math.abs(v.y)>1)){m.hidden=true;return}
  const x=clamp(back?(v.x>0?-1:1):v.x,-.82,.82)
  let y=clamp(back?-.42:v.y,-.72,.69)
  m.hidden=false;m.textContent=back&&pin?'Behind · '+text:text;m.style.color=color
  m.style.left=50+x*50+'%';m.style.top=50-y*50+'%'
 }
 function contact(m:ReturnType<typeof shadow>,where:Point,level:number){
  const gap=Math.max(0,where.y-level)
  m.visible=gap<9
  m.position.set(where.x-.09,level+(level?.014:.073),where.z+.126)
  m.scale.set(1.24+gap*.12,2.1+gap*.12,1);m.material.opacity=.91/(1+gap*.5)
 }
 let chaseRange=4.65,orbit=0,downTilt=0,lastShot=0
 const previous=new Map<Point,T.Vector3>()
 function remember(body:Point){
  if(!previous.has(body))previous.set(body,new T.Vector3())
  previous.get(body)!.copy(body)
 }
 function follow(pos:T.Vector3,body:Point,dt:number){
  goal.copy(body)
  const old=previous.get(body)
  if(session.host){
   if(old&&old.distanceToSquared(goal)<144)pos.lerpVectors(old,goal,acc*60)
   else pos.copy(goal)
  }else pos.lerp(goal,pos.distanceToSquared(goal)>144?1:1-Math.exp(-dt*19))
 }
 let stepSound=-1
 let radius=chaseRange,prevHits=0,duelSide=1
 const lead=new T.Vector3()
 let last=start,acc=0,prevLinks=0,prevHp=100,prevScore=0,prevCD=0,prevPunch=0,until=0
 function notice(text:string,ms=1800){node('notice').textContent=text;until=performance.now()+ms}
 function frame(now:number){
  const dt=clamp((now-last)/1000,0,.15);last=now
  if(paused&&!ticket)return
  if(!adapted&&prefs.quality!=='High'){
   slow=dt>.055?slow+1:Math.max(0,slow-1)
   if(slow>9){renderer.setPixelRatio(Math.min(.69,renderer.getPixelRatio()));adapted=true}
  }
  input.brake=touchBrake||keys.has('Space')
  const arrows=axes(keys)
  yaw+=(Number(keys.has('PageDown'))-Number(keys.has('PageUp')))*dt*2.45
  input.x=clamp(ax+arrows.x,-1,1);input.z=clamp(az+arrows.z,-1,1);input.yaw=yaw
  const mouseHold=left&&travel<7
  if(!paused&&now>=nextStrike&&(mouseHold||touchAttack||keys.has('Slash')||keys.has('Numpad1')||keys.has('KeyF'))){
   if(mouseHold)mouseStruck=true
   tap('attack')
  }
  if(session.host){
   const state=session.state
   acc+=dt
   while(acc>=1/60){
    if(acc<2/60){
     for(const p of previous.keys())if(!state.players.some(a=>p===a)&&!state.enemies.some(a=>p===a))previous.delete(p)
     state.players.forEach(remember);state.enemies.forEach(remember)
    }
    tick(state,session.inputs,1/60);acc-=1/60
   }
  }
  session.send(now)
  const s=session.state,t=s.time,me=s.players.find(p=>p.id===session.id)
  if(!me){
   node('goal').textContent='Connecting to host…'
   if(now-start>58000)exit('Host did not respond. Please rejoin.')
   return
  }
  const market=stores.update(me,t)
  if(market.changed){yaw=me.room?0:me.face;pitch=.16;lead.set(0,0,0);reset()}
  el.classList.toggle('shopping',!!me.room)
  for(const m of markers.values())m.hidden=true
  for(const [id,r] of people)if(!s.players.some(p=>p.id===id)){
   scene.remove(r.figure.root,r.line,r.shot,r.pulse,r.shade);clear(r.shot);clear(r.shade);clear(r.figure.root);clear(r.line);clear(r.pulse);people.delete(id)
  }
  const fleet=cars(s.cars,new T.Vector3(me.x,me.y,me.z),dt,t,session.host)
  for(const p of s.players){
   if(!people.has(p.id))people.set(p.id,character(p))
   const actor=people.get(p.id)!,{figure,line,shot,pulse,shade}=actor
   actor.dress(p.wear)
   figure.root.visible=me.room?p.room?.cx===me.room.cx&&p.room?.cz===me.room.cz&&p.y===me.y:!p.room
   follow(figure.root.position,p,dt)
   const offset=overhang(p)
   if(offset)figure.root.position.set(p.x-offset*Math.sin(p.face),p.y,p.z+offset*Math.cos(p.face))
   const a=figure.root.rotation.y
   figure.root.rotation.y=a+Math.atan2(Math.sin(-p.face-a),Math.cos(-p.face-a))*(1-Math.exp(-dt*(p.guard?32:17)))
   if(p.wall||p.car>=0)figure.root.rotation.y=-p.face
   const hit=p.webCD>.55&&p.shot>=0?s.enemies[p.shot]:null
   const bound=hit?{x:hit.x,y:hit.y+1,z:hit.z}:undefined
   if(p.rope&&actor.links!==p.links){
    actor.links=p.links
    const side=(p.rope.x-p.x)*Math.cos(p.face)+(p.rope.z-p.z)*Math.sin(p.face)
    actor.hand=side<0?0:1
   }
   const leftLine=p.rope&&actor.hand===0
   const rival=p.opponent>=100?walker(s,p.opponent-100):s.enemies[p.opponent]
   const contactPoint=rival&&dist(p,rival)<1.45?rival:undefined
   const vehicle=s.cars[p.car]
   const atDoor=vehicle&&vehicle.age>0&&((vehicle.stage===1&&vehicle.age<.53))
   const handle=atDoor?doorHandle(vehicle):undefined
   const motion=vehicle?boardingMotion(vehicle,fleet.collars.get(p.car)):undefined
   if(vehicle&&vehicle.stage===2){
    const model=fleet.state[p.car]
    figure.root.position.set(-.42,0,-.09).applyAxisAngle(arm.set(0,1,0),-model.angle).add(model.pos)
    figure.root.rotation.y=-model.angle
   }
   figure.pose(t,p,false,false,leftLine?bound:p.rope||bound||handle,leftLine?p.rope!:p.rope?bound:undefined,contactPoint,motion)
   actor.cup.visible=p===me&&market.coffee&&p.grounded&&p.car<0&&!p.punch&&!p.swimming&&!p.webCD
   if(actor.cup.visible){
    const l=figure.arms[1]
    l.arm.rotation.set(.15,0,.18);l.elbow.rotation.set(1.34,0,0)
    actor.cup.quaternion.copy(l.hand.getWorldQuaternion(new T.Quaternion()).invert())
   }
   contact(shade,figure.root.position,p.room?p.y:ground(p.x,p.z)?.y||0);shade.visible=shade.visible&&!p.swimming&&figure.root.visible
   function beam(wire:typeof line,end:Point|undefined,side:number,u:number){
    wire.visible=!!end
    if(!end)return
    figure.arms[side].hand.localToWorld(arm.set(0,.015,0))
    const attr=wire.geometry.attributes.position
    attr.setXYZ(0,arm.x,arm.y,arm.z)
    arm.lerp(goal.set(end.x,end.y,end.z),u)
    attr.setXYZ(1,arm.x,arm.y,arm.z);attr.needsUpdate=true;wire.frustumCulled=false
   }
   beam(line,p.rope||undefined,actor.hand,clamp(p.arc/.09,0,1))
   beam(shot,bound,p.rope?1-actor.hand:1,clamp((.9-p.webCD)/.1,0,1))
   const wave=(p.look.power?7:4)-p.cd
   pulse.visible=wave<.6
   if(pulse.visible){pulse.position.copy(p);pulse.position.y+=.29;pulse.scale.setScalar(.7+wave*(p.look.power?22:5));pulse.material.opacity=1-wave/.6}
  }
  const player=people.get(me.id)!.figure.root
  const car=s.cars[me.car],stage=car?.stage||0
  const available=nearCar(s,me),offer=s.cars[available]
  el.classList.toggle('driving',!!car)
  carButton.style.display=offer||stage===2?'flex':'none'
  if(stage===2&&car.age===0&&oldStage===3)notice('Move to a clear spot to open both doors')
  carButton.setAttribute('aria-label','Take or exit car')
  if(stage!==oldStage){
   if(stage===2){sound(115,39,.19,.2);notice('Engine on',750)}
   if(stage===1||stage===3)sound(280,82,.15)
   if(!stage)sound(130,43,.19,.2)
   oldStage=stage
  }
  if(car?.away&&!oldDriver)sound(180,58,.2,.12)
  oldDriver=car?.away||0
  motor(car?.speed||0,!!car&&stage===2&&!paused)
  const speed=car?Math.abs(car.speed):Math.hypot(me.v.x,me.v.z)
  const ease=1-Math.exp(-dt*5.5)
  if((car||me.wall)&&drag===-1){
   const direction=car?car.yaw+(stage===2?0:-car.side*1.23):me.face+.29
   const delta=direction-yaw
   yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*(stage===2?7.8:4.8)))
   pitch+=((car?.245:.19)-pitch)*ease
  }
  const rival=me.opponent>=100?walker(s,me.opponent-100):s.enemies[me.opponent]
  const duel=me.guard>0&&rival&&dist(me,rival)<2.9&&me.grounded&&!me.dodge
  const flight=!me.grounded&&!me.wall
  if(duel&&Math.abs(orbit)<.06){
   const dx=rival.x-me.x,dz=rival.z-me.z
   duelSide=(dx*Math.cos(yaw)+dz*Math.sin(yaw))*(dx*Math.sin(yaw)-dz*Math.cos(yaw))>0?-1:1
  }
  const side=duel?duelSide*clamp(Math.abs(Math.cos(me.face-yaw))*1.03-.21,0,.82):
   0
  orbit+=(side-orbit)*(1-Math.exp(-dt*(duel?8:5)))
  downTilt+=((me.wall?-.25:me.swimming?.24:me.grounded?0:clamp(.12-me.v.y*.013,-.12,.42))-downTilt)*ease
  const elevation=clamp(pitch+downTilt,-.78,1.25)
  if(car){
   const center=stage===2?1:.59
   goal.set((car.x-player.position.x)*center+Math.sin(car.yaw)*car.speed*.05,-.27,(car.z-player.position.z)*center-Math.cos(car.yaw)*car.speed*.05)
  }
  else if(duel)goal.set((rival.x-me.x)*.46,-.16,(rival.z-me.z)*.46)
  else if(flight)goal.set(me.v.x*.032,me.v.y*.018,me.v.z*.032)
  else goal.set(0,0,0)
  lead.lerp(goal,1-Math.exp(-dt*7))
  focus.copy(player.position).add(lead);focus.y+=me.swimming?1.43:1.23
  if(me.impact)focus.y+=Math.sin(me.impact*50)*me.impact*.48
  const range=me.room?3.36:me.wall?4.14:car?(stage===2?6.65+speed*.047:3.86)*(cam.aspect<1?1.28:1):duel?(cam.aspect<1?3.9:3.02):(cam.aspect<1?5.55:4.46)+Math.min(2.55,speed*.081)
  chaseRange+=(range-chaseRange)*ease
  let clearance=chaseRange
  const fov=(cam.aspect<1?72:62)+clamp((speed-12)*.33,0,7)
  if(Math.abs(cam.fov-fov)>.025){cam.fov+=(fov-cam.fov)*ease;cam.updateProjectionMatrix()}
  // The combat camera frames both fighters without changing arrow-key direction.
  const viewYaw=yaw+orbit
  for(let r=.4;r<=chaseRange;r+=.21){
   if(me.room){
    const dx=focus.x-me.room.cx-Math.sin(viewYaw)*Math.cos(elevation)*r,dz=focus.z-me.room.cz+Math.cos(viewYaw)*Math.cos(elevation)*r
    if(Math.abs(dx)>4.4||dz>6.45||dz< -3.2){clearance=Math.max(.5,r-.18);break}
    continue
   }
   const b=ground(focus.x-Math.sin(viewYaw)*Math.cos(elevation)*r,focus.z+Math.cos(viewYaw)*Math.cos(elevation)*r,.12)
   if(b&&b.y>focus.y+Math.sin(elevation)*r){clearance=Math.max(.27,r-.23);break}
  }
  radius=Math.min(clearance,radius+(clearance-radius)*(1-Math.exp(-dt*9)))
  cam.position.set(-Math.sin(viewYaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(viewYaw)*Math.cos(elevation)).multiplyScalar(radius).add(focus)
  cam.position.y=Math.max(cam.position.y,(ground(cam.position.x,cam.position.z)?.y||0)+.26)
  if(me.room)cam.position.y=clamp(cam.position.y,me.y+.4,me.y+4.32)
  cam.lookAt(focus);cam.updateMatrixWorld()
  town.update(t,focus,s,me)
  for(const p of s.players)if(p!==me&&people.get(p.id)?.figure.root.visible)label(p.id,p.look.name,p,2.5,'#adebff')
  const aim=node('aim')
  const target=car||me.room||me.swimming||me.webCD?-1:webTarget(s,me,yaw)
  let nearest=Infinity,near=-1
  s.enemies.forEach((e,i)=>{
   const r=enemies[i],d=dist(me,e)
   r.root.visible=(!e.dead||e.dead>19)&&d<78;r.trap(e);r.shade.visible=r.root.visible
   if(r.root.visible){
    follow(r.root.position,e,dt)
    r.root.rotation.y=-e.face
    const rival=s.players.find(p=>p.id===e.target&&dist(p,e)<1.42)
    r.pose(t,e,false,false,undefined,undefined,rival)
    contact(r.shade,r.root.position,e.y)
   }
   if(e.dead)return
   if(d<nearest){near=i;nearest=d}
   if(!r.root.visible)return
   if(!car&&d<22&&(i!==target||e.wind))label('e'+i,e.trap?'Pinned · '+Math.ceil(e.trap)+'s':e.wind?(mobile?'Dodge!':'Dodge  [,]'):e.hp<90?e.hp+' HP':'Hostile',e,2.21,e.trap?'#9cdbff':e.wind?'#ffe261':'#ff8779')
  })
  if(!me.room&&!car&&available<0&&near>=0&&nearest>=22&&near!==target)label('crime','Crime · '+Math.round(nearest)+' m',s.enemies[near],2.6,'#ff8779',true)
  aim.style.display='none';highlighted=-1
  if(target>=0){
   const e=s.enemies[target],close=dist(me,e)<3
   v.copy(enemies[target].root.position);v.y+=close?2.15:1.1;v.project(cam)
   if(v.z<1&&Math.abs(v.x)<.99&&Math.abs(v.y)<.93){
    highlighted=target
    if(!(close&&(me.punch||me.closing||e.wind))){
     aim.style.display='block';aim.style.left=(50+v.x*50)+'%';aim.style.top=(50-v.y*50)+'%'
     aim.classList.toggle('close',close)
     aim.classList.toggle('inward',v.x>.56)
     aim.classList.toggle('outward',v.x<-.56)
     pinButton.textContent=mobile?'Tap to pin':'Press C to web'
    }
   }
  }
  node('speed').textContent=car?(car.speed<-.1?'R  ':'')+Math.round(speed*3.6)+' km/h':!me.grounded&&speed>12?Math.round(speed*3.6)+' km/h':''
  if(me.webCD>lastShot){sound(1540,110,.24,.11);notice('Web pinned · 6 seconds',950)}
  lastShot=me.webCD
  node('goal').textContent=nearest<16?'Stop the criminals':district(me.x,me.z)
  const pinned=near>=0&&s.enemies[near].trap>0
  const steer=mobile?'Steer with the stick':'Steer with ↑ ↓ ← →'
  let tip=''
  if(me.wall){
   const beat=Math.floor(me.climbPhase*2)
   if(beat!==stepSound&&!me.ledge){sound(beat?128:149,51,.096,.049);stepSound=beat}
   node('goal').textContent=me.ledge?'Pulling up':'Wall crawl'
   tip=mobile?'Stick to crawl • Release to hold • Tap jump to leap':'Arrows to crawl • Release to hold • Space to leap off'
  }else if(car){
   node('goal').textContent=stage===1?'Taking the wheel':stage===3?'Parking':'Street Patrol'
   if(stage===1)tip=car.npc?'Opening the driver’s door…':car.exchange&&car.age<1.85?'Clearing the driver’s seat…':'Getting in…'
   if(stage===2)tip=mobile?'Stick to drive • Hold Brake to stop • Tap car to exit':'↑ Drive   ↓ Reverse   ← → Steer   •   Space Brake   •   G Exit'
   if(stage===3)tip='Stopping and getting out…'
  }else if(offer&&nearest<4.2){
   tip=mobile?'Tap crosshair to web • Tap car to drive':'C Web   •   / Fight   •   G Drive'
  }else if(offer){
   node('goal').textContent=offer.speed>.3?'Car stopping':'Car stopped'
   tip=mobile?'Tap the car button to drive':'Press G to '+(offer.npc?'take the car':'get in')
  }
  else if(input.swing||me.rope)tip=steer+(mobile||mouseSwing?' • Release to coast':' • Release Shift to coast')
  else if(flight)tip=steer+(mobile?' • Hold chain to swing':' • Hold Shift to swing')
  else if(nearest<=2.82)tip=mobile?'Hold swords to fight • » Dodge':'Hold / or left click to fight • C to web • Comma (,) to dodge'
  else if(pinned)tip=mobile?'Get close and tap swords':'Get close and press / or left click'
  else if(nearest<13)tip=mobile?'Tap the pin label • Move close to fight':'Press C to web a criminal • Move close to fight'
  else if(me.y<-.035)tip=mobile?'Tap jump to leap out of the water':'Space to leap out of the water'
  else if(me.y<.3)tip=mobile?'Stand in front of a car to stop it':'Stand in front of a car • Press G to drive'
  else if(now-start<18000)tip=mobile?'Left stick to run • Hold chain to swing':'Arrow keys to move • Space to jump • Hold Shift to swing'
  if(me.room){
   node('goal').textContent=brands[me.room.shop][0]+'  ·  '+market.funds+' credits'
   if(me.upstairs)node('goal').textContent=market.suite
   tip=me.upstairs?'Elevator to change floors  •  Exit to street':me.room.shop===1?'Choose clothing to buy or wear':'Choose an item to buy  •  Bag to view purchases'
  }else if(me.swimming){
   node('goal').textContent='Swimming'
   tip=mobile?'Stick to swim  •  Jump to leap out':'Arrows to swim  •  Space to leap out'
  }else if(market.door&&!me.wall)tip=brands[market.door.shop][0]+'  •  OPEN  •  Walk through the door'
  else if(!car&&me.grounded&&Math.max(Math.abs(me.x),Math.abs(me.z))>329)tip='Walk into the harbor to swim across'
  else if(!car&&me.grounded&&nearby(s,me,2.82).some(w=>!w.down)&&nearest>3)tip=mobile?'Hold swords to fight':'Hold F to fight'
  node('prompt').textContent=tip
  node('health').style.width=clamp(me.hp,0,100)+'%'
  node('score').textContent=me.score+' pts'
  node('cool').textContent=me.cd?Math.ceil(me.cd)+'s':'Ready'
  node('hit').style.opacity=String(me.hit*2)
  if(me.score>prevScore){stores.earn((me.score-prevScore)/4);notice('Criminal defeated  +100');sound(490,1040,.36)}
  if(me.links>prevLinks)sound(925,125,.22,.056)
  if(me.punch>prevPunch)sound(260,72,.15,.036)
  if(me.hits>prevHits){sound(138,32,.19,.23);sound(370,63,.082,.083)}
  if(me.cd>prevCD)sound(89,820,.47)
  if(me.hp<prevHp)sound(95,37,.28,.21)
  if(me.hp>prevHp)notice('Recovered on a rooftop')
  if(now>until)node('notice').textContent=''
  prevLinks=me.links;prevHits=me.hits;prevHp=me.hp;prevScore=me.score;prevPunch=me.punch;prevCD=me.cd
  renderer.render(scene,cam)
 }
 renderer.setAnimationLoop(frame)
 return {isHost:session.host,pause,settings(p:Prefs){adapted=false;slow=0;prefs=p;mobile=prefs.touch??(navigator.maxTouchPoints>0);resize()},stop(){
  if(signal.signal.aborted)return
  el.classList.remove('driving','shopping');engine?.stop();signal.abort();observer.disconnect();session.close();renderer.setAnimationLoop(null)
  if(document.pointerLockElement===view)document.exitPointerLock()
  clear(scene);town.reflection.dispose();town.key.shadow.dispose();renderer.dispose();view.remove();if(audio&&audio.state!=='closed')void audio.close()
  node('markers')?.replaceChildren()
 }}
}
