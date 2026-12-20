import {apartments} from './rooms'
import {streets,pedestrians} from './streets'
import * as T from 'three'
import {buildings,parks,random,lakes,type State,type Hero} from './sim'
function texture(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 paint(canvas.getContext('2d')!)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 return tex
}
const sunDir=new T.Vector3(-.183,.177,-1).normalize()
export function city(scene:T.Scene){
 const rand=random(891),cube=new T.BoxGeometry()
 scene.fog=new T.FogExp2(0xebb399,.0032)
 const sky=new T.Mesh(new T.SphereGeometry(1100,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{sun:{value:sunDir}},
  vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
  varying vec3 v; uniform vec3 sun;
  float noise(vec2 p){vec2 i=floor(p);vec2 u=fract(p);u=u*u*(3.-2.*u);vec4 n=fract(sin(dot(i,vec2(41.,279.))+vec4(0.,41.,279.,320.))*42758.3);return mix(mix(n.x,n.y,u.x),mix(n.z,n.w,u.x),u.y);}
  void main(){
   vec3 d=normalize(v);float a=max(0.,d.y),l=distance(d,sun);
   vec3 col=mix(vec3(1.,.46,.28),vec3(.084,.147,.29),smoothstep(.0,.65,a));
   vec2 uv=d.xz/(a+.035)*vec2(2.6,4.);
   float n=noise(uv)*.53+noise(uv*2.)*.25+noise(uv*4.)*.14+noise(uv*8.)*.08;
   col=mix(col,vec3(.34,.18,.23)+a*.13,smoothstep(.41,.72,n)*smoothstep(.02,.2,a)*.78);
   col+=vec3(1.,.52,.15)*(.18/(l+.065)+.5*exp(-l*11.));
   col+=vec3(1.,.98,.8)*(1.-smoothstep(.036,.04,l));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`
 }))
 scene.add(sky)
 const key=new T.DirectionalLight(0xffd09d,2.55)
 key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:270})
 key.shadow.bias=-.0003;key.shadow.normalBias=.035;key.castShadow=true
 const rim=new T.DirectionalLight(0xaccbff,1.02);rim.position.set(2,4,4)
 scene.add(new T.HemisphereLight(0xe0ebff,0x9b8594,1.45),key,key.target,rim)
 type Part=[number,number,number,number,number,number,string]
 const parts:Part[]=[],trees:Part[]=[]
 const box=(...p:Part)=>parts.push(p)
 function batch(parts:Part[],geo:T.BufferGeometry,material:T.Material,shadows=true){
  const m=new T.InstancedMesh(geo,material,parts.length),matrix=new T.Matrix4()
  parts.forEach(([x,y,z,w,h,d,c],i)=>{m.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));m.setColorAt(i,new T.Color(c))})
  m.castShadow=shadows;m.receiveShadow=true;scene.add(m);return m
 }
 const concrete=texture(512,512,c=>{
  c.fillStyle='#787883';c.fillRect(0,0,512,512)
  for(let i=0;i<48000;i++){c.fillStyle=rand()<.5?'#ffffff20':'#00000022';c.fillRect(rand()*512,rand()*512,2,2)}
  for(let i=0;i<512;i+=128){c.fillStyle='#25212e66';c.fillRect(0,i,512,2);c.fillRect(i,0,2,512)}
 })
 concrete.repeat.set(3,3)
 const walls=new T.TextureLoader().load('/towers.png')
 walls.colorSpace=T.SRGBColorSpace;walls.anisotropy=4
 const sides=Array.from({length:5},()=>[] as Part[]),roofs:Part[]=[]
 const reflection=texture(512,256,c=>{
  const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#7398cc');g.addColorStop(.47,'#ffce99');g.addColorStop(.62,'#583e49');g.addColorStop(1,'#0b1424')
  c.fillStyle=g;c.fillRect(0,0,512,256)
  for(let i=0;i<80;i++){c.fillStyle='#101b3688';c.fillRect(rand()*512,65+rand()*80,8+rand()*14,150)}
 });reflection.mapping=T.EquirectangularReflectionMapping

 // Reflect the skyline strip on glass as the camera turns.
 for(const b of buildings){
  const {x,y,z,w,d}=b
  const j=y<45?(rand()<.55?1:2):rand()<.55?0:3
  sides[j].push([x,y/2-.08,z,w*2-.05,y-.16,d*2-.05,'#ffffff'])
  roofs.push([x,y-.09,z,w*2+.5,.18,d*2+.5,'#ebded1'])
  for(const s of [-1,1]){
   box(x,y-.41,z+s*d,w*2+.5,.43,.36,'#50535e');box(x+s*w,y-.41,z,.36,.43,d*2+.5,'#50535e')
   for(const t of [-1,1])box(x+s*w,y/2,z+t*d,.44,y,.44,'#70727e')
   box(x,.04,z+s*(d+.9),w*2,.08,1.7,'#908b88')
   if(y>46||x===0&&z===0){
    box(x+s*(w-3),y+.65,z+d-3,3,1.3,2.2,'#76777e')
    for(let l=0;l<5;l++)box(x+s*(w-3),y+1.32,z+d-3+.32*(l-2),2.75,.04,.16,'#202434')
   }
  }
  for(const edge of [-1,1]){
   const c='#474855',l='#e2ad65'
   box(x+edge*(w-.12),y+.095,z,.22,.2,2*d,c)
   box(x,y+.095,z+edge*(d-.12),2*w,.2,.22,c)
   if(!x&&!z){
    box(x+edge*(w-1.7),y+.015,z,.075,.02,d*2-3.4,l)
    box(x,y+.015,z+edge*(d-1.7),w*2-3.4,.02,.075,l)
   }

  }
  if(y>87){box(x,y+2,z,8,4,8,'#54556a');box(x,y+9,z,.32,15,.32,'#47424e');box(x,y+16.6,z,.5,.4,.5,'#ff4229')}
 }
 // Opposite bank, visible before the water crossing wraps.
 for(const sx of [-780,0,780])for(const sz of [-780,0,780]){
  if(!sx&&!sz)continue
  box(sx,-.28,sz,676,.5,676,'#555666')
  for(const b of buildings){
   const x=b.x+sx,z=b.z+sz
   if(Math.max(Math.abs(x),Math.abs(z))<740)sides[4].push([x,b.y/2,z,b.w*2,b.y,b.d*2,'#d9d6da'])
  }
 }
 const opening=Array.from({length:3},()=>new T.Vector4(0,0,0,0)),residents=apartments(scene,opening)
 sides.forEach((a,i)=>{
  const m=new T.MeshPhongMaterial({map:walls,specular:0x685549,shininess:32,emissive:0x100c11})
  m.customProgramCacheKey=()=>'facade-'+i
  m.onBeforeCompile=shader=>{
   const tile=i%4
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    for(int slot=0;slot<3;slot++){vec4 opening=windowsOpen[slot];vec3 localRoom=abs(worldV-opening.xyz);
    if(localRoom.y<1.39&&((opening.w==1.&&localRoom.x<.08&&localRoom.z<3.7)||(opening.w==2.&&localRoom.z<.08&&localRoom.x<3.7)))discard;}
    vec2 cell=vec2(${(tile%2)*.5},${tile<2?.5:0});
    vec2 design=vec2(vMapUv.x,fract(worldV.y/${tile===3?'24.0':'32.0'}));
    vec4 paint=texture2D(map,cell+.003+design*.494);
    float height=fract(worldV.y*.25);
    float bays=max(1.,floor(instanceWidth/3.8+.5));
    vec2 pane=vec2(fract(vMapUv.x*bays),height);
    float glass=step(.092,pane.x)*step(pane.x,.908)*step(.16,pane.y)*step(pane.y,.91);
    float shine=fract(sin(dot(floor(vec2(vMapUv.x*bays,worldV.y*.25)),vec2(17.11,91.7)))*758.3);
    vec3 tint=mix(vec3(.06,.105,.165),vec3(.49,.31,.185),step(.85,shine));
    vec3 glazing=mix(paint.rgb,tint,.51)*(.8+.45*pane.y);
    if(abs(pane.x-.5)<.012||abs(pane.y-.72)<.011)glazing=vec3(.045,.052,.064);
    vec3 frame=mix(paint.rgb,vec3(.25,.238,.225),.48);
    if(pane.y<.11)frame*=.56;
    diffuseColor.rgb*=mix(frame,glazing,glass);
    diffuseColor.rgb*=mix(.58,1.07,smoothstep(0.,48.,worldV.y));
    `)
   shader.uniforms.windowsOpen={value:opening}
   shader.uniforms.city={value:reflection}
   shader.vertexShader='varying vec3 worldV; varying float instanceWidth;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ninstanceWidth=length(instanceMatrix*vec4(normal.z,0.,normal.x,0.)); worldV = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;')
   shader.fragmentShader='varying vec3 worldV; varying float instanceWidth; uniform vec4 windowsOpen[3]; uniform sampler2D city;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 rd=reflect(normalize(worldV-cameraPosition),inverseTransformDirection(normal,viewMatrix));
    vec2 coords=vec2(atan(rd.z,rd.x)*.15915+.5,rd.y*.5+.5);
    outgoingLight+=texture2D(city,coords).rgb*glass*(.18+.32*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.));
    #include <opaque_fragment>`)
  }
  batch(a,cube,m)
 })
 batch(roofs,cube,new T.MeshLambertMaterial({map:concrete}))
 const ripple=streets(scene,box),walk=pedestrians(scene)
 box(0,-4,0,1300,1,1300,'#40637e')
 for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){
  const x=i*52,z=j*52
  const lake=lakes.some(l=>l.x===x&&l.z===z)
  if(!lake)box(x,-.26,z,52,.48,52,'#353645')
  else for(const s of [-1,1]){
   box(x+s*23.25,-.26,z,5.5,.48,52,'#353645')
   box(x,-.26,z+s*23.25,41,.48,5.5,'#353645')
  }
  if(!lake)box(x,-.09,z,41,.18,41,'#8a8690')
  for(const s of [-1,1]){
   box(x+s*26,.015,z,.12,.015,39,'#ce9751')
   box(x,.015,z+s*26,39,.015,.12,'#ce9751')
   for(let k=0;k<7;k++){
    box(x+26+(k-3)*1.4,.025,z+s*19,.67,.02,2.8,'#c4bab0')
    box(x+s*19,.025,z+26+(k-3)*1.4,2.8,.02,.67,'#c4bab0')
   }
   box(x+20,2.7,z+s*15,.12,5.4,.12,'#292d3a')
   box(x+20.6,5.4,z+s*15,1.4,.15,.32,'#ffd68a')
  }
 }
 for(const p of lakes)for(const s of [-1,1])for(const k of [-1,1]){
  const x=p.x+15*k,z=p.z+15*s
  box(x,2,z,.3,4,.3,'#60463b')
  for(let j=0;j<14;j++)trees.push([x+rand()*3-1.5,3.5+rand()*2,z+rand()*3-1.5,2,2,2,j%2?'#526534':'#728438'])
 }
 for(const p of parks){
  box(p.x,0,p.z,38,.05,38,'#547344')
  for(const side of [-1,1])for(const j of [-1,1]){
   const x=p.x+j*6,z=p.z+side*12
   for(let n=0;n<4;n++)box(x,.47,z+(n-1.5)*.137,2.4,.085,.112,'#945432')
   for(const k of [-1,1])box(x+k*.87,.26,z,.088,.52,.45,'#161b24')
   box(x,.76,z+.26,2.4,.28,.065,'#874926')
  }
  box(p.x,.04,p.z,38,.05,4,'#c3aa8a');box(p.x,.04,p.z,4,.05,38,'#c3aa8a')
  for(let i=0;i<16;i++){
   const x=p.x+(i%2?1:-1)*(8+rand()*10),z=p.z+(i%4>1?1:-1)*(9+rand()*8)
   box(x,2.12,z,.21,4.2,.21,'#674d43')
   box(x,3.75,z,2.8,.098,.08,'#654130')
   box(x,3.97,z,.094,.137,2.5,'#654130')
   for(let k=0;k<9;k++){
    const a=k*2.4
    trees.push([x+Math.sin(a)*1.28,3.7+rand()*2,z+Math.cos(a)*1.28,1+rand(),1+rand()*.8,1.22,['#38472b','#52643a','#95692e','#676c3b'][Math.floor(rand()*4)]])
   }
  }
 }
 for(const x of [-130,26,130])for(const s of [-1,1]){
  box(x,-.3,s*402,12,.6,128,'#393e4d')
  for(const side of [-1,1]){
   box(x+5.9*side,.42,s*402,.26,.85,128,'#afb2bf')
   box(x+5.9*side,13,s*398,1.1,26,1.1,'#974536')
   for(let j=-12;j<=12;j++)box(x+5.9*side,6,s*398+4*j,.14,Math.max(1,32-Math.abs(j)*2),.14,'#ab6b5b')
  }
 }
 // World-space grain on the paving, roads and park lawns.
 const grain=texture(256,256,c=>{
  const raw=c.createImageData(256,256)
  for(let k=0;k<raw.data.length;k+=4){
   const v=138+rand()*117
   raw.data.set([v,v,v,255],k)
  }
  c.putImageData(raw,0,0)
 })
 const paving=new T.MeshLambertMaterial({map:grain})
 paving.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
   vMapUv=wp.xz*.17+wp.y*.16;
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 detail=texture2D(map,vMapUv).rgb;
   diffuseColor.rgb*= (.52+.86*detail)*(.85+.28*texture2D(map,vMapUv*.076).r);
  `)
 }
 batch(parts,cube,paving)
 const leaf=texture(256,256,c=>{
  for(let i=0;i<2600;i++){
   const a=rand()*6.28,r=rand()**.63*121
   const x=128+Math.sin(a)*r,y=128+Math.cos(a)*r
   c.fillStyle=['#f6ecbd','#c2c49e','#c3c791','#949361','#e3e5a3'][Math.floor(rand()*5)]
   c.beginPath();c.ellipse(x,y,2+rand()*4,1+rand()*3,a,0,Math.PI*2);c.fill()
  }
 })
 const leaves=new T.MeshLambertMaterial({map:leaf,alphaTest:.42,side:T.DoubleSide})
 const foliage=new T.PlaneGeometry(2.54,2.54)
 for(const angle of [0,Math.PI/2])batch(trees,foliage.clone().rotateY(angle).rotateX(.12),leaves,false)
 batch(trees,foliage.rotateX(-Math.PI/2),leaves,false)
 return {key,reflection,update(t:number,target:T.Vector3,state:State,me:Hero){
  residents(me,t)
  ripple(t,me);walk(t,target,state)
  sky.position.copy(target);key.target.position.copy(target);key.position.copy(target).addScaledVector(sunDir,140)
 }}
}
