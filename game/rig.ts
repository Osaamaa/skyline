import * as T from 'three'
import {cling,solve,type Motion} from './contact'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {duration,contactTime,defaults,clamp,type Look,type Hero,type Enemy,type Point} from './sim'
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const group=(parent:T.Object3D,x=0,y=0,z=0)=>{
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
// A cycle starts with the foot landing ahead, followed by toe-off,
// heel recovery under the pelvis, knee drive and forward extension.
const gait=[
 [.385,.103,.08],[.03,.089,0],[-.322,.122,-.15],[-.566,.31,-.79],
 [-.58,.558,-1.07],[-.36,.694,-1.14],[-.092,.642,-.86],[.16,.52,-.53],
 [.388,.397,-.22],[.553,.306,-.06],[.593,.245,.12],[.528,.178,.15]
]
function gaitAt(phase:number){
 const u=(phase/(2*Math.PI)%1+1)%1*gait.length,k=Math.floor(u),a=u-k
 const sample=(n:number)=>gait[(k+n+gait.length)%gait.length]
 return sample(0).map((v,j)=>{
  const next=sample(1)[j],m=(next-sample(-1)[j])*.5,n=(sample(2)[j]-v)*.5
  return v+a*(m+a*(3*(next-v)-2*m-n+a*(2*(v-next)+m+n)))
 })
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
export function contour(rings:Ring[],n:number){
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
export function rig(look:Look=defaults,role:'hero'|'enemy'|'woman'|'driver'='hero',variant=0){
 const hero=role==='hero',civil=role==='woman',thug=role==='enemy',driver=role==='driver',detail=hero?28:civil||driver?24:12
 const root=new T.Group(),body=group(root,0,.977),chest=group(body,0,.12),head=group(chest,0,.595)
 const black='#0d121c',belt='#232733',steel='#657184',trim='#394559',boot='#1a202e',skin=civil?['#c48b69','#955c43','#d3a17f'][variant]:variant===2?'#84482e':'#ad6745'
 const accent=hero?look.color:civil?['#a26645','#476568','#5b4a66'][variant]:driver?['#405874','#647372','#7d5750'][variant]:['#773b32','#35434e','#605644'][variant]
 const coat=hero?'#191e2a':accent,pants=hero?'#141824':civil?'#263751':['#242831','#25242a','#393733'][variant]
 const cloth=new T.MeshStandardMaterial({vertexColors:true,metalness:hero?.16:.015,roughness:hero?.56:.79})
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
 const oval=(g:T.Group,c:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0)=>part(g,c,new T.SphereGeometry(1,hero?18:civil||driver?14:10,hero?11:8).scale(w,h,d),x,y,z,rz,rx)
 const box=(g:T.Group,c:string,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0)=>part(g,c,new T.BoxGeometry(w,h,d),x,y,z,rz,rx)
 const shell=(g:T.Group,c:string,profile:Ring[])=>part(g,c,contour(profile,detail))
 const band=(g:T.Group,c:string,y:number,h:number,w:number,d:number,z=0)=>shell(g,c,[[y+h/2,w*.96,d*.96,z],[y+h*.4,w,d,z],[y-h*.4,w,d,z],[y-h/2,w*.96,d*.96,z]])
 const pipe=(g:T.Group,c:string,r:number,...xyz:number[][])=>{
  const curve=new T.CatmullRomCurve3(xyz.map(([x,y,z])=>vec(x,y,z)))
  part(g,c,new T.TubeGeometry(curve,xyz.length*3,r,6,false))
 }
 const fabric=hero?look.color:coat
 const seam=hero?new T.Color(fabric).multiplyScalar(.41).getStyle():'#724026'
 const hair=driver?['#322622','#412c23','#201a18'][variant]:'#2b1b19'
 shell(body,pants,[[.15,.157,.109],[.076,.19,.132],[.012,.194,.147,.016],[-.058,.153,.103,.023],[-.092,.09,.066]])
 if(civil)shell(chest,coat,[[.505,.095,.086],[.46,.193,.101],[.401,.238,.129],[.309,.232,.157,-.014],[.246,.211,.146,-.007],[.13,.183,.121],[.052,.196,.13],[.005,.219,.141],[-.071,.212,.147]])
 else shell(chest,coat,[[.52,.078,.078],[.477,.184,.1,.014],[.419,.247,.134],[.345,.245,.155,-.006],[.25,.215,.135],[.147,.183,.125],[.063,.167,.111],[.015,.181,.122],[-.074,.173,.116]])
 shell(chest,hero?black:skin,[[.64,.074,.082],[.493,.083,.081],[.443,.1,.09]])
 band(chest,hero?fabric:coat,.496,.058,.106,.101)
 band(body,hero?coat:black,.109,hero?.028:.052,.192,.143)
 if(!hero)box(body,steel,0,.112,-.142,.08,.043,.012)
 // A two-tone race suit with articulated ribs and a swept wing insignia.
 if(hero){
  shell(chest,fabric,[[.502,.114,.096],[.461,.209,.123],[.423,.254,.148],[.363,.253,.157],[.312,.242,.159],[.285,.229,.144]])
  for(const s of [-1,1]){
   oval(chest,fabric,s*.109,.36,-.11,.12,.101,.064,.12*s)
   oval(chest,fabric,s*.107,.363,.105,.128,.107,.053,.14*s)
   for(const f of [-1,1]){
    const offset=f>0?0:.013
    const h=look.pattern?.065:0
    // Broad diagonal stripes wrap around the shoulders.
    pipe(chest,coat,.022,[.222*s,.407,.089*f],[.164*s,.379+h*.25,(.154+offset)*f],[.087*s,.338+h,(.17+offset)*f],[.012*s,.275+h,(.158+offset)*f])
    pipe(chest,'#ece4ca',.009,[.2*s,.402,.111*f],[.161*s,.387+h*.25,(.174+offset)*f],[.091*s,.346+h,(.186+offset)*f],[0,.266+h,(.167+offset)*f])
    pipe(chest,black,.009,[.2*s,.465,.064*f],[.134*s,.425,.148*f],[.058*s,.375,(.16+offset)*f])
    pipe(chest,fabric,.021,[.228*s,.363,.084*f],[.201*s,.27,.069*f],[.149*s,.185,.087*f],[.172*s,.058,.036*f])
    for(let j=0;j<4;j++){
     const y=.247-j*.043
     pipe(chest,'#333846',.005,[.135*s,y,.099*f],[.095*s,y-.031,.109*f],[.049*s,y-.037,.125*f])
    }
   }
   for(let j=0;j<3;j++)oval(chest,'#232939',s*.055,.214-.061*j,-.113,.062,.037,.024,.12*s)
  }
  for(const f of [-1,1]){
   oval(chest,black,0,.32,.167*f,.034,.064,.014)
   box(chest,'light',0,.321,.182*f,.016,.055,.006,.38)
  }
  pipe(chest,'#3a4051',.006,[0,.235,.141],[0,.145,.127],[0,.045,.119])
 }else if(civil){
  // Open suede jacket, turned lapels, knit top, stitching and pendant.
  shell(chest,'#e1d4bf',[[.475,.099,.078,-.054],[.372,.101,.077,-.091],[.295,.092,.077,-.109],[.206,.092,.067,-.091],[.048,.085,.072,-.065]])
  for(const s of [-1,1]){
   pipe(chest,'#834727',.023,[.089*s,.48,-.089],[.115*s,.395,-.135],[.079*s,.316,-.183],[.068*s,.194,-.143],[.069*s,.045,-.132])
   pipe(chest,'#dda76b',.006,[.075*s,.466,-.102],[.098*s,.399,-.147],[.068*s,.315,-.199],[.049*s,.187,-.148],[.049*s,.046,-.141])
   pipe(chest,'#683e2c',.008,[s*.184,.107,-.055],[s*.145,.131,-.09],[s*.11,.153,-.104])
   for(let j=0;j<3;j++)oval(chest,'#d6b88b',s*.078,.116+j*.052,-.146,.006,.006,.005)
  }
  pipe(chest,'#a48953',.0025,[-.061,.492,-.092],[0,.371,-.178],[.061,.492,-.092])
  oval(chest,'#ddbb80',0,.361,-.178,.012,.016,.005)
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
 if(hero){
  shell(head,fabric,[[.191,.02,.032,.011],[.182,.066,.077,.012],[.157,.097,.109,.008],[.115,.114,.128,.004],[.061,.12,.134,-.002],[.019,.112,.132,-.009],[-.025,.098,.11,-.023],[-.068,.068,.082,-.043],[-.084,.044,.05,-.054]])
  shell(head,coat,[[.024,.118,.133,-.011],[-.002,.11,.126,-.016],[-.043,.098,.106,-.025],[-.071,.079,.081,-.041],[-.089,.039,.044,-.058]])
  const visor=look.mask?'#78a7bd':'#dda14d'
  for(const s of [-1,1]){
   pipe(head,seam,.005,[.016*s,.18,-.055],[.058*s,.171,-.052],[.087*s,.14,-.071],[.109*s,.079,-.06],[.111*s,.007,.014],[.046*s,-.024,.089])
   pipe(head,black,.008,[.066*s,.161,.061],[.095*s,.093,.074],[.091*s,.047,.082],[.044*s,.003,.102])
   oval(head,black,s*.112,.034,.011,.015,.041,.039)
   oval(head,trim,s*.114,.035,.011,.014,.029,.026)
   pipe(head,seam,.005,[s*.086,.001,-.105],[s*.058,-.023,-.12],[s*.05,-.065,-.098])
   for(let j=0;j<3;j++)pipe(head,black,.003,[s*(.014+j*.012),-.018,-.145+j*.004],[s*(.02+j*.011),-.054,-.125+j*.004])
  }
  // A single continuous reflective face shield that tapers into both temples.
  const lens=(c:string,r:number,h:number,y:number)=>{
   const vertices:number[]=[],indices:number[]=[]
   for(let i=0;i<=30;i++){
    const a=(i/15-1)*1.44,w=Math.cos(a),z=-.007-r*w
    const base=y+.039*(1-w)
    vertices.push(.123*Math.sin(a),base-h*(.17+.83*w),z,.123*Math.sin(a),base+h*(.26+.74*w),z)
    if(i){const k=i*2;indices.push(k-2,k-1,k,k,k-1,k+1)}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();part(head,c,g)
  }
  lens(black,.143,.05,.049);lens(visor,.147,.035,.049);lens('#fff3cb',.148,.004,.061)
  pipe(head,'#202737',.007,[0,.18,.066],[0,.122,.129],[0,.066,.136],[0,.015,.124])
 }else if(civil||driver){
  shell(head,skin,[[.174,.038,.062,.018],[.151,.086,.103,.006],[.106,.105,.117,.003],[.072,.109,.12,-.002],[.04,.104,.115,-.012],[.013,.102,.115,-.014],[-.018,.092,.102,-.023],[-.054,.075,.082,-.036],[-.079,.043,.054,-.056],[-.084,.025,.033,-.067]])
  for(const s of [-1,1]){
   oval(head,skin,s*.103,.021,-.007,.014,.031,.022)
   const shadow=new T.Color(skin).multiplyScalar(.65).getStyle()
   oval(head,shadow,.039*s,.043,-.116,.028,.012,.007)
   pipe(head,skin,.003,[.016*s,.037,-.125],[.04*s,.033,-.126],[.06*s,.039,-.119])
   pipe(head,skin,.004,[.025*s,.055,-.124],[.039*s,.058,-.124],[.064*s,.051,-.111])
   oval(head,shadow,.106*s,.019,-.023,.008,.018,.007)
   oval(head,'#e0cec0',.039*s,.042,-.121,.019,.006,.006,.1*s)
   oval(head,'#432e27',.037*s,.042,-.127,.008,.008,.003)
   oval(head,'#171418',.037*s,.042,-.13,.004,.006,.002)
   oval(head,'#ffffff',.037*s-.002,.045,-.132,.002,.002,.001)
   pipe(head,hair,.002,[.016*s,.043,-.127],[.04*s,.051,-.128],[.063*s,.045,-.119])
   pipe(head,'#49332a',.0042,[.014*s,.064,-.124],[.048*s,.071,-.117],[.073*s,.064,-.099])
   if(civil)oval(head,'#e9c481',s*.105,-.009,-.015,.007,.009,.007)
  }
  shell(head,skin,[[.071,.008,.006,-.118],[.022,.011,.014,-.128],[.002,.017,.019,-.131],[-.006,.014,.011,-.129]])
  for(const s of [-1,1])oval(head,'#894f3c',.009*s,-.004,-.142,.004,.002,.003)
  pipe(head,civil?'#94483d':'#854739',.004,[-.028,-.029,-.119],[-.011,-.027,-.125],[0,-.029,-.129],[.011,-.027,-.125],[.028,-.029,-.119])
  oval(head,civil?'#b96858':'#965646',0,-.035,-.123,.022,.005,.005)
  oval(head,hair,0,.135,.024,.116,.069,.121)
  if(civil){
   oval(head,hair,0,.073,.078,.118,.134,.083)
   for(const s of [-1,1])for(let j=0;j<9;j++){
    const x=.022*s+j*.012*s
    pipe(head,['#301d18','#3b221b','#42261d','#513328'][j%4],.014,
     [-.027,.159+j*.003,-.093],[x,.18+Math.cos(j)*.008,-.021],[x*.99,.12,.103],[.017*s,.033,.15])
    pipe(head,j%3?'#31201b':'#4b2f24',.011,
     [-.026,.156+j*.004,-.098],[s*(.064+.004*j),.128+j*.005,-.082+j*.006],[s*.109,.063,-.051+j*.012],[s*.108,.01,-.047+j*.009],[s*.067,-.069,.1])
   }
   for(let j=0;j<13;j++){
    const a=j*2.4,x=.037*Math.sin(a),z=.025*Math.cos(a)
    pipe(head,j%3?'#37211a':'#492e24',.015,[0,.067,.135],[x,.018,.175+z],[x+.017,-.104,.19+z],[x*.58+.042,-.216,.206+z*.48],[.027+x*.53,-.281,.19+z*.45])
   }
   oval(head,'#161622',0,.049,.158,.061,.026,.041)
  }else {
   oval(head,hair,0,.084,.069,.106,.121,.079)
   for(const s of [-1,1]){
    oval(head,hair,s*.096,.097,.001,.017,.055,.069)
    if(variant!==1)pipe(head,'#48332b',.008,[s*.09,.038,-.036],[s*.088,-.013,-.057],[s*.059,-.055,-.092],[s*.016,-.07,-.106])
   }
   for(let k=-6;k<=6;k++){
    const x=k*.013
    pipe(head,hair,.016,[x,.139,-.084],[x+.015,.184,-.051],[x+.019,.17,.054])
   }
  }
 }else{
  shell(head,boot,[[.189,.038,.055,.015],[.17,.085,.095,.01],[.118,.112,.119,.005],[.055,.119,.124,-.003],[.006,.107,.115,-.016],[-.05,.084,.089,-.034],[-.082,.051,.053,-.053]])
  oval(head,skin,0,.041,-.101,.098,.05,.044)
  for(const s of [-1,1])oval(head,hair,s*.042,.044,-.143,.021,.006,.003)
   band(head,black,-.011,.082,.114,.131,-.021)
   band(head,variant===0?'#5b302a':black,.112,.075,.126,.134)
   if(variant===2)oval(head,boot,0,.087,-.124,.118,.017,.083)
   if(variant===1)oval(head,coat,0,.076,.064,.154,.17,.149)
 }
 if(driver){
  for(const s of [-1,1]){
   pipe(chest,'#c5c8bf',.012,[s*.08,.481,-.07],[s*.091,.397,-.145],[s*.03,.33,-.158])
   for(let j=0;j<3;j++)pipe(chest,'#596577',.005,[s*.083,.4,-.145],[s*(.055+j*.033),.33,-.154],[s*(.06+j*.036),.269,-.118])
  }
 }
 const limbs=[-1,1].map(s=>{
  const arm=group(chest,s*.248,.408),elbow=group(arm,0,-.306,0),hand=group(elbow,0,-.283,0)
  const leg=group(body,s*.104,0,0),knee=group(leg,0,-.445,0),ankle=group(knee,0,-.443,0)
  shell(arm,coat,[[.086,.042,.063],[.059,.083,.093],[.003,.099,.106],[-.058,.095,.097],[-.126,.078,.078],[-.18,.082,.09,-.009],[-.227,.075,.079,-.012],[-.304,.057,.06],[-.322,.05,.053]])
  shell(elbow,coat,[[.045,.046,.049],[0,.059,.065],[-.069,.073,.079],[-.132,.065,.07],[-.227,.048,.05],[-.286,.039,.046]])
  band(elbow,hero?black:coat,-.248,.057,.054,.058)
  if(hero){
   oval(arm,fabric,.01*s,0,0,.098,.087,.11)
   band(arm,fabric,-.061,.062,.096,.101)
   band(arm,seam,-.098,.01,.088,.089)
   pipe(arm,fabric,.013,[.078*s,-.078,.035],[.079*s,-.167,.004],[.054*s,-.266,-.022])
   shell(elbow,fabric,[[.014,.061,.063],[-.068,.076,.082],[-.148,.066,.071],[-.246,.049,.055]])
   band(elbow,black,-.212,.069,.067,.066)
   box(elbow,trim,.058*s,-.214,0,.038,.104,.071)
   box(elbow,'light',.078*s,-.214,0,.007,.073,.014)
  }
  if(civil){
   arm.scale.x=.84;arm.scale.z=.89;elbow.scale.x=.91;elbow.scale.z=.93
   band(elbow,'#88502d',-.244,.061,.057,.062)
   band(elbow,'#e2b388',-.267,.007,.056,.062)
   for(let j=0;j<3;j++)band(arm,'#a46234',-.252-.018*j,.01,.072-.004*j,.069-.003*j)
  }
  const glove=civil||driver?skin:hero?fabric:black
  oval(hand,glove,0,-.04,0,.044,.073,.052)
  for(let k=0;k<4;k++)oval(hand,glove,-.009*s,-.088,k*.024-.036,.029,.038,.014)
  oval(hand,glove,-.034*s,-.054,-.039,.021,.048,.022,-s*.34)
  shell(leg,pants,[[.079,.084,.104],[.01,.1,.128,.01],[-.08,.112,.131],[-.185,.107,.12,-.009],[-.297,.091,.095,-.012],[-.394,.071,.08],[-.461,.064,.069]])
  shell(knee,pants,[[.05,.059,.067],[-.018,.069,.081],[-.11,.08,.094,.014],[-.18,.078,.086,.02],[-.29,.057,.062,.012],[-.41,.047,.055],[-.44,.047,.05]])
  band(knee,boot,-.37,.144,.065,.067)
  if(hero){
   pipe(leg,fabric,.012,[.082*s,.008,.065],[.109*s,-.084,.037],[.079*s,-.211,-.056],[.062*s,-.322,-.064])
   pipe(leg,trim,.008,[.095*s,-.109,.077],[.083*s,-.192,.066],[.063*s,-.352,.029])
   shell(knee,fabric,[[-.136,.084,.097,.017],[-.189,.081,.088,.018],[-.29,.062,.068,.012],[-.409,.054,.062]])
   band(knee,seam,-.148,.016,.087,.099,.019)
   pipe(knee,black,.009,[.062*s,-.134,.073],[.049*s,-.204,.086],[.014*s,-.369,.067])
  }else if(civil){
   band(knee,'#202b3d',-.3,.052,.068,.077,.01)
   pipe(leg,'#4c5870',.004,[.108*s,-.044,.046],[.105*s,-.19,.026],[.064*s,-.385,.03])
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
 if(civil){root.scale.set(.845,.911,.91);chest.scale.x=.89;head.scale.set(1.04,.98,.98)}
 if(hero){chest.scale.x=.944;head.scale.x=1.029}
 if(driver){root.scale.set(.92,.96,.96);chest.scale.x=.91;head.scale.set(1.035,1.01,1)}
 if(thug)root.scale.set(variant===1?1.09:.94,variant===1?1:.965,1)
 // Analytic two-bone IK. Both end targets and bend poles are in chest space.
 function reach(l:typeof limbs[number],tip:T.Vector3,pole:T.Vector3){
  solve(l.arm,l.elbow,.306,.283,tip,pole)
 }
 const socket=group(chest,-.108,-.884,-.267)
 socket.rotation.y=Math.PI
 const ease=(v:number)=>{const u=clamp(v,0,1);return u*u*(3-2*u)}
 const previous=limbs.map(()=>({upper:new T.Quaternion(),lower:new T.Quaternion()}))
 let lastTime=-1
 function pose(t:number,p?:Hero|Enemy,carrying=false,held=false,aim?:Point,offhand?:Point,opponent?:Point&{pin?:Point|null},motion:Motion={}){
  const h=p&&'rope' in p?p:null,e=p&&'trap' in p?p:null
  const elapsed=t-lastTime
  const blend=lastTime<0||elapsed<0||elapsed>.2?1:1-Math.exp(-Math.max(0,elapsed)*26)
  lastTime=t
  const swing=h?.rope,air=h&&!h.grounded&&!h.wall
  const run=h?(h.wall?0:h.closing?.72:air?0:Math.min(1,Math.hypot(h.v.x,h.v.z)/8)):e?(e.trap?0:e.pace*.78):0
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
  const seated=motion.passenger??h?.seated??0
  const bob=held?0:breath*.004-run*(.062+.063*Math.cos(2*phase-1.04))-guarded*(.045+Math.cos(t*9)*.012+load*.035)
  body.position.set(0,.977+bob-bend-.83*fall-.44*low-.145*lowStrike-.466*seated,0)
  body.rotation.set(held?.015:fall*1.46+injured+flight*(-.31+.43*suspended),0,h?.dodge?-.25:-lean*.72)
  if(h?.flip)body.rotation.x-=Math.PI*2*ease(1-h.flip/.56)
  const twist=carrying||held?0:Math.cos(phase+.36)*run*.135+guarded*(.17+punchSide*(strike*.61-load*.41))+injured*.69+lean*.31
  chest.rotation.set(held?0:carrying?.085:-run*.17-bend*1.6-guarded*(.10+.21*strike-.13*load)+kick*.55-low*.54-lowStrike*.39,twist,held?.08:0)
  head.rotation.set(held?.25:run*.14-.075+injured+strike*.16,held?-.49:Math.sin(t*.84)*.13-twist*.61,held?.22:0)
  chest.rotation.x+=seated*.12
  const climb=h?.wall?1-ease((h.ledge-.51)/.46):0
  const crouch=motion.bend||0,duck=motion.duck||0,grip=motion.pull||0
  if(h?.wall){
   const cycle=h.climbPhase*Math.PI*2
   const over=Math.sin(h.ledge*Math.PI)
   body.position.x=.036*Math.sin(cycle)*climb
   body.position.y-=(.079+.016*Math.cos(cycle*2)+.17*over)*climb
   body.position.z=carrying?.31*climb:.048*climb
   body.rotation.x=-.16*climb
   chest.rotation.set(-(.095+.36*over)*climb,.082*Math.cos(cycle)*climb,.052*Math.sin(cycle)*climb)
   head.rotation.x=(.33-.16*over)*climb
  }
  if(h?.swimming){
   body.position.y=.955+Math.sin(t*4)*.035
   body.rotation.set(-1.22,.025*Math.sin(t*5),.13*Math.cos(t*5))
   chest.rotation.set(0,0,0);head.rotation.set(1.04,.24*Math.sin(t*5),0)
  }
  if(duck){
   chest.rotation.x-=.55*duck
   body.position.y-=.102*duck
   head.rotation.x-=.23*duck
  }
  if(crouch){
   chest.rotation.x-=crouch*.73
   body.position.y-=.219*crouch
   head.rotation.x+=crouch*.35
  }
  if(civil&&!held){body.position.x=.017*Math.sin(t*1.6);head.rotation.x=.06+.085*Math.sin(t*1.7);head.rotation.y=.24*Math.sin(t*1.09)}
  for(const l of limbs){
   const {arm,elbow,hand,leg,knee,ankle,s}=l
   // Wall IK rotates all axes. Reset the entire chain for each new pose.
   const stride=phase+(s===1?0:Math.PI),swingArm=Math.cos(stride+.61)
   leg.rotation.set(bend*2.9,0,.054*s)
   knee.rotation.set(-.07-bend*5.7,0,0)
   ankle.rotation.set(.055+bend*2.8,0,0)
   if(run>0&&!seated){
    const [forward,height,pitch]=gaitAt(stride)
    const y=body.position.y-height
    const angle=Math.atan2(forward,y)
    const flex=Math.acos(clamp(Math.hypot(y,forward)/.888,.05,.999))
    leg.rotation.x+=run*(angle+flex)
    knee.rotation.x+=run*(.07-2*flex)
    ankle.rotation.x+=run*(pitch-angle+flex-.055)
   }
   arm.rotation.set(-.16-run*(.18+.71*swingArm),0,s*(.105+breath*.015+.05*run))
   elbow.rotation.set(.27+run*(.98-.21*swingArm),0,0);hand.rotation.set(0,0,0)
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

   if(seated&&!civil){
    leg.rotation.x+=seated*(1.69-leg.rotation.x)
    knee.rotation.x+=seated*(-1.46-knee.rotation.x)
    ankle.rotation.x=-.18*seated
    arm.rotation.set(.72*seated,0,s*.13);elbow.rotation.x=1.23*seated
    if(seated>.8)reach(l,vec(s*.162,.281,-.422),vec(s*.64,-1,.29))
   }
   if(crouch){
    leg.rotation.x+=crouch*(s>0?.51:.98)
    knee.rotation.x-=crouch*1.41
    ankle.rotation.x+=crouch*(s>0?.89:.43)
   }
   if(carrying){
    reach(l,vec(s<0?-.135:.022,s<0?.14:.043,-.414),vec(s,-.36,.05))
    hand.rotation.x=.67
   }
   if(held){
    // The passenger faces inward with hands clasped behind the hero's shoulders.
    reach(l,vec(-.122+s*.105,.426,-.465),vec(s,.53,0))
    leg.rotation.set(.79,0,s*.47);knee.rotation.x=-1.75;ankle.rotation.x=-.33
   }
   if(civil&&seated){
    const a=ease(seated)
    leg.rotation.x+=(1.53-leg.rotation.x)*a
    leg.rotation.z+=(s*.06-leg.rotation.z)*a
    knee.rotation.x+=(-1.32-knee.rotation.x)*a
    ankle.rotation.x=-.22*a
    const up=arm.quaternion.clone(),low=elbow.quaternion.clone()
    reach(l,vec(s*.074,-.007,-.239),vec(s*.87,-.53,1))
    arm.quaternion.slerp(up,1-a);elbow.quaternion.slerp(low,1-a)
    hand.rotation.x=.17
   }
   if(driver&&grip){
    arm.rotation.x=.16+.42*grip
    arm.rotation.z=s*.52*grip
    elbow.rotation.x=1.16*grip
   }
   const target=s===1?aim:offhand
   if(hero&&target){
    const local=chest.worldToLocal(vec(target.x,target.y,target.z))
    reach(l,local,vec(s*.34,-.5,.2))
   }
   if(hero&&motion.collar&&grip){
    const before=arm.quaternion.clone(),low=elbow.quaternion.clone()
    const tip=chest.worldToLocal(motion.collar[s>0?0:1].clone())
    // Account for the distance from wrist joint to the closed fingers.
    tip.addScaledVector(arm.position.clone().sub(tip).normalize(),.063)
    reach(l,tip,vec(s*.89,-.48,.22))
    arm.quaternion.slerp(before,1-grip);elbow.quaternion.slerp(low,1-grip)
    const localGrip=elbow.worldToLocal(motion.collar[s>0?0:1].clone()).sub(hand.position).normalize()
    hand.quaternion.slerp(new T.Quaternion().setFromUnitVectors(vec(0,-1,0),localGrip),grip)
   }
   if(h?.swimming){
    const moving=Math.hypot(h.v.x,h.v.z)>.3,stroke=t*(moving?5.4:2.5)+(s>0?0:Math.PI)
    leg.rotation.set(.22*Math.sin(2*stroke+s),0,.1*s)
    knee.rotation.set(-.28-.23*Math.sin(2*stroke+s-.6),0,0)
    ankle.rotation.set(-.73,0,0)
    arm.rotation.set(moving?stroke:.6+.52*Math.sin(stroke),0,s*(moving?.36:1.21))
    elbow.rotation.set(.43+.31*Math.sin(stroke),0,0)
   }
   if(h?.wall)cling(root,body,chest,l,h,carrying,!!target)
   const history=previous[s>0?1:0]
   // Ease between the two launchers without delaying contact or breaking a rescue grip.
   if(!guarded&&!held&&!carrying&&!climb&&!grip&&blend<1){
    arm.quaternion.slerp(history.upper,1-blend);elbow.quaternion.slerp(history.lower,1-blend)
   }
   history.upper.copy(arm.quaternion);history.lower.copy(elbow.quaternion)
  }
 }
 return {root,body,chest,head,socket,pose,wrist:limbs[1].hand,arms:limbs}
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
