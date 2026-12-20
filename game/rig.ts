import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {duration,contactTime,defaults,clamp,type Look,type Hero,type Enemy,type Point} from './sim'
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const down=vec(0,-1,0)
const group=(parent:T.Object3D,x=0,y=0,z=0)=>{
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
export function clear(scene:T.Object3D){
 const seen=new Set()
 scene.traverse(o=>{
  if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Sprite){
   if(!seen.has(o.geometry)){o.geometry.dispose();seen.add(o.geometry)}
   for(const m of [o.material].flat())if(!seen.has(m)){m.map?.dispose();m.dispose();seen.add(m)}
  }
 })
}
// Build tapered cross sections with separate front and side contours.
type Ring=[number,number,number,number?,number?]
function contour(rings:Ring[],n:number){
 const points:number[]=[],indices:number[]=[]
 rings.forEach(([y,w,d,z=0,x=0],row)=>{
  for(let j=0;j<n;j++){
   const a=j*Math.PI*2/n
   points.push(x+Math.sin(a)*w,y,z+Math.cos(a)*d)
   if(!row)continue
   const u=(row-1)*n+j,v=(row-1)*n+(j+1)%n
   indices.push(u,u+n,v,v,u+n,v+n)
  }
 })
 for(let j=1,end=(rings.length-1)*n;j<n-1;j++)indices.push(0,j,j+1,end,end+j+1,end+j)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals()
 return g
}
export function rig(look:Look=defaults,role:'hero'|'enemy'|'woman'='hero',variant=0){
 const hero=role==='hero',civil=role==='woman',thug=role==='enemy',detail=hero?18:12
 const root=new T.Group(),body=group(root,0,.977),chest=group(body,0,.12),head=group(chest,0,.595)
 const black='#0d121c',belt='#232733',steel='#657184',trim='#394559',boot='#1a202e',skin=civil?'#bf7c58':variant===2?'#84482e':'#ad6745'
 const accent=hero?look.color:civil?'#c79753':['#773b32','#35434e','#605644'][variant]
 const coat=hero?'#182132':accent,pants=hero?'#151d2d':civil?'#35435e':['#242831','#25242a','#393733'][variant]
 const cloth=new T.MeshStandardMaterial({vertexColors:true,metalness:hero?.22:.04,roughness:hero?.48:.78})
 const lit=new T.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:look.glow?1.65:.05,roughness:.22})
 const parts=new Map<T.Group,T.BufferGeometry[]>()
 function part(g:T.Group,color:string,geo:T.BufferGeometry,x=0,y=0,z=0,roll=0,tilt=0){
  geo.rotateX(tilt);geo.rotateZ(roll);geo.translate(x,y,z)
  if(color==='light'){g.add(new T.Mesh(geo,lit));return}
  if(!parts.has(g))parts.set(g,[])
  const col=new T.Color(color),attr=geo.getAttribute('position'),arr=new Float32Array(attr.count*3)
  for(let i=0;i<attr.count;i++)col.toArray(arr,i*3)
  geo.setAttribute('color',new T.BufferAttribute(arr,3))
  geo.deleteAttribute('uv')
  parts.get(g)!.push(geo)
 }
 const oval=(g:T.Group,c:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0)=>part(g,c,new T.SphereGeometry(1,hero?12:9,8).scale(w,h,d),x,y,z,rz,rx)
 const box=(g:T.Group,c:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0)=>part(g,c,new T.BoxGeometry(w,h,d),x,y,z,rz,rx)
 const shell=(g:T.Group,c:string,profile:Ring[])=>part(g,c,contour(profile,detail))
 const band=(g:T.Group,c:string,y:number,h:number,w:number,d:number,z=0)=>shell(g,c,[[y+h/2,w*.96,d*.96,z],[y+h*.4,w,d,z],[y-h*.4,w,d,z],[y-h/2,w*.96,d*.96,z]])
 shell(body,pants,[[.15,.157,.109],[.076,.19,.132],[.012,.194,.147,.016],[-.058,.153,.103,.023],[-.092,.09,.066]])
 shell(chest,coat,[[.52,.078,.078],[.477,.184,.1,.014],[.419,.247,.134],[.345,.245,.155,-.006],[.25,.215,.135],[.147,.183,.125],[.063,.167,.111],[.015,.181,.122],[-.074,.173,.116]])
 shell(chest,hero?black:skin,[[.64,.074,.082],[.493,.083,.081],[.443,.1,.09]])
 band(chest,hero?trim:coat,.501,.06,.114,.108)
 band(body,black,.109,.065,.192,.143)
 box(body,steel,0,.112,-.142,.08,.043,.012)
 // Fitted ballistic panels, compressed waist plates and raised piping.
 if(hero){
  for(const s of [-1,1]){
   oval(chest,'#2b374b',s*.111,.356,-.117,.119,.092,.056,.13*s)
   oval(chest,'#253248',s*.101,.353,.109,.12,.105,.042,.19*s)
   for(const f of [-1,1]){
    const angle=look.pattern?.12:.50
    box(chest,accent,.105*s,.343,.156*f,.226,.036,.012,angle*s)
    box(chest,black,.108*s,.296,.149*f,.212,.024,.01,angle*s)
    box(chest,'light',.105*s,.298,.156*f,.182,.006,.009,angle*s)
   }
   for(let j=0;j<3;j++){
    oval(chest,trim,s*.069,.214-.059*j,-.115,.077,.04,.023,.18*s)
    oval(chest,'#2c3647',s*.127,.215-.061*j,.085,.073,.037,.024,-.44*s)
   }
   for(let i=0;i<3;i++)box(body,trim,s*(.135+.021*i),.1,.074-i*.052,.044,.084,.043)
   box(chest,trim,s*.067,.334,.151,.012,.218,.024)
  }
  box(chest,black,0,.339,.153,.082,.231,.033)
  for(let i=0;i<5;i++)box(chest,i===1||i===2?'light':steel,0,.27+i*.034,.174,.053,.008,.01)
 }else{
  box(chest,'#342d2b',0,.224,-.139,.011,.43,.017)
  if(thug){
   oval(chest,coat,0,.448,.088,.186,.137,.13)
   band(chest,black,.484,.098,.144,.124)
   box(chest,boot,.008,.294,-.156,.069,.497,.031,.76)
   for(const j of [-1,1])box(chest,black,j*.126,.28,-.146,.077,.113,.025)
   if(variant===1)band(chest,'#19212c',.32,.19,.25,.161)
  }else{
   for(const s of [-1,1])box(chest,'#774631',s*.06,.38,-.137,.051,.212,.014,-s*.45)
  }
 }
 // Chin, brow, jaw, ear pieces and a wraparound tinted visor.
 shell(head,hero?black:civil?skin:boot,[[.189,.038,.055,.015],[.17,.085,.095,.01],[.118,.112,.119,.005],[.055,.119,.124,-.003],[.006,.107,.115,-.016],[-.05,.084,.089,-.034],[-.082,.051,.053,-.053]])
 if(hero){
  shell(head,trim,[[.193,.043,.056,.012],[.177,.088,.093,.009],[.132,.112,.122],[.093,.121,.128],[.074,.119,.13]])
  oval(head,black,0,.045,-.071,.12,.062,.085)
  if(!look.mask)oval(head,'light',0,.042,-.092,.119,.013,.069)
  for(const s of [-1,1]){
   if(look.mask)oval(head,'light',.054*s,.04,-.136,.049,.015,.019,.17*s)
   oval(head,trim,s*.112,.033,.016,.019,.054,.048)
   oval(head,black,s*.119,.033,.015,.014,.037,.039)
   box(head,accent,s*.108,.075,.047,.009,.067,.011,0,.26)
   oval(head,'#283044',s*.053,-.039,-.099,.049,.042,.024,s*.43)
  }
  for(let j=0;j<3;j++)box(head,trim,0,.011-j*.019,.106-j*.006,.118-j*.015,.01,.014)
 }else{
  const hair='#281818'
  oval(head,skin,0,.041,-.101,.098,.05,.044)
  for(const s of [-1,1]){
   oval(head,'#261916',s*.042,.044,-.143,.021,.006,.003)
   oval(head,hair,s*.044,.061,-.139,.029,.005,.004,.11*s)
  }
  if(civil){
   oval(head,skin,0,.009,-.135,.016,.027,.018)
   oval(head,'#844336',0,-.029,-.126,.028,.006,.005)
   oval(head,hair,0,.136,.028,.129,.093,.131)
   oval(head,hair,0,.021,.088,.12,.181,.078)
   for(const s of [-1,1])oval(head,hair,.102*s,.023,-.016,.031,.143,.092,-s*.1)
   oval(head,hair,.042,.104,.153,.067,.085,.084)
   oval(head,hair,.053,-.022,.19,.046,.156,.049,0,-.23)
  }else{
   band(head,black,-.011,.082,.114,.131,-.021)
   band(head,variant===0?'#5b302a':black,.112,.075,.126,.134)
   if(variant===2)oval(head,boot,0,.087,-.124,.118,.017,.083)
   if(variant===1)oval(head,coat,0,.076,.064,.154,.17,.149)
  }
 }
 const limbs=[-1,1].map(s=>{
  const arm=group(chest,s*.248,.408),elbow=group(arm,0,-.306,0),hand=group(elbow,0,-.283,0)
  const leg=group(body,s*.104,0,0),knee=group(leg,0,-.445,0),ankle=group(knee,0,-.443,0)
  shell(arm,coat,[[.086,.042,.063],[.059,.083,.093],[.003,.099,.106],[-.058,.095,.097],[-.126,.078,.078],[-.18,.082,.09,-.009],[-.227,.075,.079,-.012],[-.304,.057,.06],[-.322,.05,.053]])
  shell(elbow,coat,[[.045,.046,.049],[0,.059,.065],[-.069,.073,.079],[-.132,.065,.07],[-.227,.048,.05],[-.286,.039,.046]])
  band(elbow,hero?black:coat,-.248,.057,.054,.058)
  if(hero){
   oval(arm,trim,.029*s,.005,0,.089,.088,.118)
   band(arm,accent,-.024,.041,.118,.12)
   band(arm,black,-.11,.022,.09,.093)
   band(elbow,trim,-.158,.162,.072,.082)
   box(elbow,black,.066*s,-.162,0,.04,.182,.089)
   for(let j=0;j<3;j++)box(elbow,steel,.078*s,-.1-j*.055,0,.02,.012,.099)
   box(elbow,'light',.09*s,-.167,0,.007,.119,.013)
   band(elbow,accent,-.245,.022,.062,.07)
  }
  const glove=civil?skin:black
  oval(hand,glove,0,-.04,0,.044,.073,.052)
  for(let k=0;k<4;k++)oval(hand,glove,-.009*s,-.088,k*.024-.036,.029,.038,.014)
  oval(hand,glove,-.034*s,-.054,-.039,.021,.048,.022,-s*.34)
  shell(leg,pants,[[.079,.084,.104],[.01,.1,.128,.01],[-.08,.112,.131],[-.185,.107,.12,-.009],[-.297,.091,.095,-.012],[-.394,.071,.08],[-.461,.064,.069]])
  shell(knee,pants,[[.05,.059,.067],[-.018,.069,.081],[-.11,.08,.094,.014],[-.18,.078,.086,.02],[-.29,.057,.062,.012],[-.41,.047,.055],[-.44,.047,.05]])
  band(knee,boot,-.37,.144,.065,.067)
  if(hero){
   oval(knee,trim,0,-.014,-.064,.073,.088,.031)
   band(knee,black,-.127,.034,.088,.11,.01)
   band(knee,accent,-.28,.013,.066,.068,.01)
   box(leg,boot,.096*s,-.183,.007,.03,.213,.134,.104*s)
   box(leg,trim,.108*s,-.19,.005,.012,.137,.099,.104*s)
   box(leg,accent,.116*s,-.21,-.027,.008,.137,.015,.104*s)
   oval(knee,trim,0,-.205,-.052,.045,.117,.022)
  }else if(thug){
   box(leg,pants,.088*s,-.219,0,.056,.125,.143)
   band(knee,black,-.408,.027,.069,.07)
  }
  shell(ankle,boot,[[.078,.053,.064],[.007,.066,.079,-.01],[-.018,.068,.124,-.061],[-.04,.068,.153,-.086],[-.081,.07,.157,-.087]])
  band(ankle,hero?black:'#615d59',-.074,.029,.072,.159,-.087)
  for(let j=0;j<3;j++)box(ankle,trim,0,-.002-j*.008,-.08-.025*j,.089,.012,.01)
  return {s,arm,elbow,hand,leg,knee,ankle}
 })
 // Batch painted surfaces into one draw per joint, keeping the wrist and ankle articulated.
 for(const [joint,pieces] of parts){
  const geo=mergeGeometries(pieces)
  const mesh=new T.Mesh(geo,cloth);mesh.castShadow=true;mesh.receiveShadow=true;joint.add(mesh)
  for(const g of pieces)g.dispose()
 }
 if(civil){root.scale.set(.83,.911,.91);chest.scale.x=.89}
 if(thug)root.scale.set(variant===1?1.09:.94,variant===1?1:.965,1)
 // Analytic two-bone IK. Both end targets and bend poles are in chest space.
 function reach(l:typeof limbs[number],tip:T.Vector3,pole:T.Vector3){
  const v=tip.clone().sub(l.arm.position),d=clamp(v.length(),.09,.588)
  v.normalize()
  const a=(.306**2-.283**2+d*d)/(2*d),b=Math.sqrt(Math.max(0,.306**2-a*a))
  const u=pole.addScaledVector(v,-pole.dot(v)).normalize().multiplyScalar(b).addScaledVector(v,a)
  l.arm.quaternion.setFromUnitVectors(down,u.clone().normalize())
  const lower=v.multiplyScalar(d).sub(u).normalize().applyQuaternion(l.arm.quaternion.clone().invert())
  l.elbow.quaternion.setFromUnitVectors(down,lower)
 }
 const socket=group(chest,-.108,-.884,-.267)
 socket.rotation.y=Math.PI
 const ease=(v:number)=>{const u=clamp(v,0,1);return u*u*(3-2*u)}
 const previous=limbs.map(()=>({upper:new T.Quaternion(),lower:new T.Quaternion()}))
 let lastTime=-1
 function pose(t:number,p?:Hero|Enemy,carrying=false,held=false,aim?:Point,offhand?:Point,opponent?:Point&{pin?:Point|null}){
  const h=p&&'rope' in p?p:null,e=p&&'trap' in p?p:null
  const elapsed=t-lastTime
  const blend=lastTime<0||elapsed<0||elapsed>.2?1:1-Math.exp(-Math.max(0,elapsed)*26)
  lastTime=t
  const swing=h?.rope,air=h&&!h.grounded&&!h.wall
  const run=h?(h.wall?1:h.closing?.72:air?0:Math.min(1,Math.hypot(h.v.x,h.v.z)/8)):e?(e.trap?0:e.pace*.78):0
  const phase=p?.step||0,hit=p?.hit||0,breath=Math.sin(t*2.8),sway=Math.sin(phase)
  const attacking=!!h?.punch,combo=h?.combo??(e?.blow&&e.blow%2?2:1)
  const remaining=attacking?contactTime(combo)-(duration(combo)-h!.punch):
   e?.wind?e.wind:e&&e.attack>1.08?e.attack-1.35:2
  const active=attacking||!!e&&(!!e.wind||e.attack>1.08)
  // Drive, contact, follow-through and recovery correspond to the simulation hit frame.
  const strike=active?ease((.15-remaining)/.14)*ease((.205+remaining)/.17):0
  const load=active?ease((.24-remaining)/.1)*ease(remaining/.12):0
  const kick=combo===0?strike:0
  const guarded=!carrying&&!held&&!air&&!h?.wall&&!h?.dodge&&!e?.dead&&!e?.trap
   ? Math.max(active?1:0,ease((p?.guard||0)*5)):0
  const punchSide=combo===1?-1:1
  const restraint=opponent?.pin
  const lowStrike=restraint&&opponent&&restraint.y<opponent.y+.5?strike:0
  const lean=h?.lean||0
  const suspended=swing?ease(Math.min(h!.arc/.19,(2.68-h!.arc)/.27)):0
  const flight=air?clamp(Math.hypot(h.v.x,h.v.z)/27,0,1):0
  const bend=h?Math.sin(h.land/.23*Math.PI)*.15+Math.sin(h.dodge/.32*Math.PI)*.21:0
  const fall=e?.dead?clamp((23-e.dead)*3,0,1):0
  const pinned=e?.pin?(e.dead?1-fall:clamp((5.9-e.trap)*4,0,1)):0
  const low=e?.pin&&e.pin.y<e.y+.5?pinned:0
  const injured=hit*ease((.39-hit)*14)*.8
  const bob=held?0:breath*.004-Math.abs(Math.cos(phase))*run*.048-guarded*(.045+Math.cos(t*9)*.012+load*.035)
  body.position.set(0,.977+bob-bend-.83*fall-.44*low-.145*lowStrike,0)
  body.rotation.set(held?.015:fall*1.46+injured+flight*(-.31+.43*suspended),0,h?.dodge?-.25:-lean*.72)
  if(h?.flip)body.rotation.x-=Math.PI*2*ease(1-h.flip/.56)
  const twist=carrying||held?0:Math.cos(phase)*run*.22+guarded*(.17+punchSide*(strike*.61-load*.41))+injured*.69+lean*.31
  chest.rotation.set(held?0:carrying?.085:-run*.25-bend*1.6-guarded*(.10+.21*strike-.13*load)+kick*.55-low*.54-lowStrike*.39,twist,held?.08:0)
  head.rotation.set(held?.25:run*.2-.075+injured+strike*.16,held?-.49:Math.sin(t*.84)*.13-twist*.61,held?.22:0)
  for(const l of limbs){
   const {arm,elbow,hand,leg,knee,ankle,s}=l
   const cycle=s*sway,fold=Math.max(0,s*Math.cos(phase))
   leg.rotation.set(run*cycle*.89+bend*2.9,0,.054*s)
   knee.rotation.x=-.07-run*fold*1.45-bend*5.7
   ankle.rotation.x=.055+run*fold*.46+bend*2.8
   arm.rotation.set(-run*cycle*.87-.17,0,s*(.105+breath*.015))
   elbow.rotation.set(.27+run*1.02,0,0);hand.rotation.set(0,0,0)
   if(air){
    const rising=clamp(h.v.y/14,-1,1)
    leg.rotation.x=(s>0?.70:-.24)+.42*rising-flight*.27+lean*s*.44
    knee.rotation.x=s>0?-1.14:-.52
    arm.rotation.set(-.38-rising*.34,0,s*(.86-rising*.2));ankle.rotation.x=-.28
   }
   if(swing){
    arm.rotation.set(-.53,0,s*(.78+lean*.24));elbow.rotation.x=.24
    leg.rotation.x+=Math.sin(t*4+s)*.14*suspended;leg.rotation.z+=lean*.31
    knee.rotation.x-=flight*.2
   }
   if(h?.wall){arm.rotation.x=1.99+cycle*.72;leg.rotation.x=.66-cycle*.68;knee.rotation.x=-1.12}
   if(h?.flip||h?.dodge){leg.rotation.x=1.16;knee.rotation.x=-1.73;arm.rotation.set(.66,0,.37*s)}
   if(guarded){
    // Keep the off-hand near the cheek. The leading foot plants as the hips drive the shoulder.
    const attackArm=punchSide===s&&combo!==0
    const lead=s===-1
    const phaseBend=.25+load*.20
    leg.rotation.x+=guarded*((lead?.56:-.14)+phaseBend*.32)+lowStrike*.39
    leg.rotation.z+=guarded*s*.12
    knee.rotation.x-=guarded*(lead?.82:.29)+lowStrike*.78
    ankle.rotation.x+=guarded*(lead?.21:.38)+lowStrike*.39
    if(combo===0&&s===1){
     leg.rotation.x+=load*1.19+kick*1.67;leg.rotation.z*=1-kick
     knee.rotation.x+=kick*.26-load*.95
     ankle.rotation.x*=1-strike
    }
    const fist=vec(s*(.147+.029*breath),.401+.026*Math.sin(t*6+s),lead?-.28:-.236)
    if(attackArm){
     fist.z+=load*.15;fist.x+=s*.073*load;fist.y-=load*.12
     const goal=opponent?vec(opponent.x,opponent.y+(combo===2?1.54:1.41)-lowStrike*.38,opponent.z):root.localToWorld(vec(.07*s,1.48,-.84))
     const target=root.worldToLocal(goal)
     target.z+=.186
     target.x+=s*.054
     fist.lerp(chest.worldToLocal(root.localToWorld(target)),strike)
    }
    reach(l,fist,vec(s*(.54+(combo===2?.7:0)),-1,.18))
    hand.rotation.x=-.12
   }
   if(pinned){
    arm.rotation.z=s*(low?.1:1.24);arm.rotation.x=low?.61:-.13;elbow.rotation.x=low?.79:.08
    leg.rotation.set(low?1.51:.04,0,.23*s);knee.rotation.x=low?-2.74:-.17
   }
   if(fall){arm.rotation.z=s*.82;knee.rotation.x=-.12}
   if(civil&&!held&&s===1){arm.rotation.z=2.49+.28*Math.sin(t*4);elbow.rotation.x=.29}
   if(carrying){
    reach(l,vec(s<0?-.135:.022,s<0?.14:.043,-.414),vec(s,-.36,.05))
    hand.rotation.x=.67
   }
   if(held){
    // The passenger faces inward with hands clasped behind the hero's shoulders.
    reach(l,vec(-.122+s*.105,.426,-.465),vec(s,.53,0))
    leg.rotation.set(.79,0,s*.47);knee.rotation.x=-1.75;ankle.rotation.x=-.33
   }
   const target=s===1?aim:offhand
   if(hero&&target){
    const local=chest.worldToLocal(vec(target.x,target.y,target.z))
    reach(l,local,vec(s*.34,-.5,.2))
   }
   const history=previous[s>0?1:0]
   // Ease between the two launchers without delaying contact or breaking a rescue grip.
   if(!guarded&&!held&&!carrying&&blend<1){
    arm.quaternion.slerp(history.upper,1-blend);elbow.quaternion.slerp(history.lower,1-blend)
   }
   history.upper.copy(arm.quaternion);history.lower.copy(elbow.quaternion)
  }
 }
 return {root,body,chest,socket,pose,wrist:limbs[1].hand,arms:limbs}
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
