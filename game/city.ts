import * as T from 'three'
import {buildings,parks,random} from './sim'
function texture(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 paint(canvas.getContext('2d')!)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 return tex
}
const sunDir=new T.Vector3(.17,.16,-1).normalize()
export function city(scene:T.Scene){
 const rand=random(891),cube=new T.BoxGeometry()
 scene.fog=new T.FogExp2(0xf6b696,.0046)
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
 const key=new T.DirectionalLight(0xffd09d,3.2)
 key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:1,far:270})
 key.shadow.bias=-.0003;key.shadow.normalBias=.035;key.castShadow=true
 scene.add(new T.HemisphereLight(0xffece6,0x8b8fa4,1.65),key,key.target)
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
 const facades=Array.from({length:5},(_,j)=>texture(512,1024,c=>{
  const g=c.createLinearGradient(0,0,0,1024)
  g.addColorStop(0,['#547897','#53576b','#4d7182','#947a6b','#485269'][j]);g.addColorStop(.34,'#ba8d7c');g.addColorStop(.56,'#4b5566');g.addColorStop(1,'#1c2738')
  c.fillStyle=g;c.fillRect(0,0,512,1024)
  for(let x=0;x<512;x+=32){
   for(let y=0;y<1024;y+=32){
    c.fillStyle=rand()<.115?['#ffdb94','#e7ab72','#f9dbb4'][Math.floor(rand()*3)]:'rgba(11,23,39,'+rand()*.59+')'
    c.fillRect(x,y,32,32)
    c.fillStyle='#14192793';c.fillRect(x,y,32,j===1?10:4)
    c.fillStyle=j===3?'#876556':'#203045';c.fillRect(x,y,j===1||j===3?7:2,32)
    c.fillStyle='#ffffff4b';c.fillRect(x,y,1,32)
    if(rand()<.36){c.fillStyle='#2b28324a';c.fillRect(x,y+19,32,13)}
   }
  }
 }))
 const sides=Array.from({length:5},()=>[] as Part[]),roofs:Part[]=[]
 const reflection=texture(512,256,c=>{
  const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#7398cc');g.addColorStop(.47,'#ffce99');g.addColorStop(.62,'#583e49');g.addColorStop(1,'#0b1424')
  c.fillStyle=g;c.fillRect(0,0,512,256)
  for(let i=0;i<80;i++){c.fillStyle='#101b3688';c.fillRect(rand()*512,65+rand()*80,8+rand()*14,150)}
 });reflection.mapping=T.EquirectangularReflectionMapping

 // Reflect the skyline strip on glass as the camera turns.
 for(const b of buildings){
  const {x,y,z,w,d}=b
  const j=Math.floor(rand()*5)
  sides[j].push([x,y/2-.08,z,w*2,y-.16,d*2,'#ffffff'])
  roofs.push([x,y-.09,z,w*2+.5,.18,d*2+.5,'#ebded1'])
  for(const s of [-1,1]){
   box(x,y-.41,z+s*d,w*2+.5,.43,.36,'#50535e');box(x+s*w,y-.41,z,.36,.43,d*2+.5,'#50535e')
   for(const t of [-1,1])box(x+s*w,y/2,z+t*d,.44,y,.44,'#70727e')
   box(x,.04,z+s*(d+.9),w*2,.08,1.7,'#908b88')
   if(y>52){
    box(x+s*(w-3),y+.65,z+d-3,3,1.3,2.2,'#76777e')
    for(let l=0;l<5;l++)box(x+s*(w-3),y+1.32,z+d-3+.32*(l-2),2.75,.04,.16,'#202434')
   }
  }
  if(y>87){box(x,y+2,z,8,4,8,'#54556a');box(x,y+9,z,.32,15,.32,'#47424e');box(x,y+16.6,z,.5,.4,.5,'#ff4229')}
 }
 for(let i=0;i<230;i++){
  const x=rand()*900-450,z=rand()*900-450
  if(Math.abs(x)<275&&Math.abs(z)<275)continue
  const h=20+rand()*135
  sides[i%5].push([x,h/2,z,15+rand()*26,h,18+rand()*21,'#b7b5bf'])
 }
 sides.forEach((a,i)=>{
  const m=new T.MeshPhongMaterial({map:facades[i],specular:0x998174,shininess:18,emissive:0x151422})
  m.onBeforeCompile=shader=>{
   shader.uniforms.city={value:reflection}
   shader.vertexShader='varying vec3 worldV;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nworldV = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;')
   shader.fragmentShader='varying vec3 worldV; uniform sampler2D city;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 rd=reflect(normalize(worldV-cameraPosition),inverseTransformDirection(normal,viewMatrix));
    vec2 coords=vec2(atan(rd.z,rd.x)*.15915+.5,rd.y*.5+.5);
    outgoingLight+=texture2D(city,coords).rgb*(.12+.22*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.));
    #include <opaque_fragment>`)
  }
  batch(a,cube,m)
 })
 batch(roofs,cube,new T.MeshLambertMaterial({map:concrete}))
 box(0,-.26,0,490,.48,490,'#353645')
 box(0,-1.1,0,1300,1,1300,'#40637e')
 for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
  const x=i*52,z=j*52
  box(x,-.09,z,41,.18,41,'#8a8690')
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
 for(const p of parks){
  box(p.x,0,p.z,38,.05,38,'#547344')
  box(p.x,.04,p.z,38,.05,4,'#c3aa8a');box(p.x,.04,p.z,4,.05,38,'#c3aa8a')
  for(let i=0;i<16;i++){
   const x=p.x+(i%2?1:-1)*(8+rand()*10),z=p.z+(i%4>1?1:-1)*(9+rand()*8)
   box(x,1.8,z,.47,3.6,.47,'#674d43')
   trees.push([x,4,z,2.6,2.7+rand(),2.5,rand()<.5?'#497042':'#789149'])
  }
 }
 for(const x of [-130,26,130])for(const s of [-1,1]){
  box(x,-.3,s*308,12,.6,128,'#393e4d')
  for(const side of [-1,1]){
   box(x+5.9*side,.42,s*308,.26,.85,128,'#afb2bf')
   box(x+5.9*side,13,s*294,1.1,26,1.1,'#974536')
   for(let j=-12;j<=12;j++)box(x+5.9*side,6,s*294+4*j,.14,Math.max(1,32-Math.abs(j)*2),.14,'#ab6b5b')
  }
 }
 batch(parts,cube,new T.MeshLambertMaterial())
 batch(trees,new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial())
 const carParts:Part[]=[]
 for(let i=0;i<54;i++){
  carParts.push([0,0,0,2,.86,4.5,['#f2a229','#4c6894','#eed5c2','#161b27','#9b3128'][i%5]],[0,0,0,1.8,.72,2.45,'#293044'],[0,0,0,1.78,.19,.1,'#fff6ca'])
 }
 const cars=batch(carParts,cube,new T.MeshLambertMaterial()),matrix=new T.Matrix4()
 return {key,reflection,update(t:number,target:T.Vector3){
  sky.position.copy(target);key.target.position.copy(target);key.position.copy(target).addScaledVector(sunDir,140)
  carParts.forEach(([,,,w,h,d],i)=>{
   const j=Math.floor(i/3),side=j%2?1:-1,x=(j%9-4)*52+26+side*2.6,z=side*((j*95+t*(7+j%5))%530-265+(i%3===2?2.25:0))
   const horizontal=j>=27
   cars.setMatrixAt(i,matrix.makeScale(horizontal?d:w,h,horizontal?w:d).setPosition(horizontal?z:x,i%3===1?1.16:.56,horizontal?x:z))
  });cars.instanceMatrix.needsUpdate=true;cars.frustumCulled=false
 }}
}


