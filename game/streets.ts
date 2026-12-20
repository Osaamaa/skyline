import {brands,shopId,nearby,paths} from './life'
import {hero,defaults,dist,type State} from './sim'
import {rig} from './rig'
import * as T from 'three'
import {buildings,lakes,random} from './sim'

type Box=(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>unknown

function shopTexture(){
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=2048
 const c=canvas.getContext('2d')!,rand=random(44)
 brands.forEach(([name,sub,tone],i)=>{
  c.save();c.translate(i%2*1024,Math.floor(i/2)*512)
  const glass=c.createLinearGradient(0,120,0,512)
  glass.addColorStop(0,'#1c1a20');glass.addColorStop(.58,'#ad7048');glass.addColorStop(1,'#30282b')
  c.fillStyle=glass;c.fillRect(0,0,1024,512)
  for(const center of [200,824]){
   c.fillStyle='#493533';c.fillRect(center-166,187,332,238)
   if(i===0||i===7||i===5){
    c.fillStyle='#221f25';c.fillRect(center-159,192,318,174)
    for(let k=-1;k<=1;k++){
     const x=center+k*94
     c.fillStyle='#874e33';c.fillRect(x-40,337,80,66)
     c.fillStyle='#b17548';c.fillRect(x-38,335,76,56)
     c.fillStyle='#ecd7ae';c.fillRect(x-41,308,82,6)
     c.fillStyle='#ae7654';c.fillRect(x-4,313,8,78)
     c.fillStyle='#ffffdd';c.fillRect(x-18,291,16,17)
     c.fillStyle='#efc484';c.fillRect(x+8,269,3,38)
     c.beginPath();c.arc(x+10,269,8,0,7);c.fill()
    }
   }else for(let r=0;r<4;r++){
    const y=241+r*52
    for(let x=center-157;x<center+151;x+=12+rand()*11){
     c.fillStyle=['#ad5640','#dab893','#f2cb85','#567463','#613a29'][Math.floor(rand()*5)]
     c.fillRect(x,y,10+rand()*5,-12-rand()*29)
    }
    c.fillStyle='#191d22';c.fillRect(center-166,y,332,7)
    c.fillStyle='#ffc57a';c.fillRect(center-156,y+7,312,2)
   }
   c.fillStyle='#533b32';c.fillRect(center-167,383,334,73)
   c.fillStyle='#e1b481';c.fillRect(center-173,379,346,6)
   for(const x of [center-97,center+97]){
    c.fillStyle='#17181c';c.fillRect(x,116,3,65)
    const glow=c.createRadialGradient(x,188,2,x,188,90)
    glow.addColorStop(0,'#ffdb99');glow.addColorStop(1,'#ffb96500')
    c.fillStyle=glow;c.fillRect(x-90,110,180,180)
    c.fillStyle='#fff5cd';c.beginPath();c.arc(x,184,12,0,Math.PI*2);c.fill()
   }
   if(i%3!==0)for(let k=0;k<35;k++){
    const x=center+127
    c.fillStyle=k%2?'#344333':'#58673e';c.beginPath();c.ellipse(x+rand()*62-31,421-rand()*121,9,28,rand()*3,0,7);c.fill()
    c.fillStyle='#ab795c';c.fillRect(x-26,415,52,47)
   }
  }
  const tint=c.createLinearGradient(50,120,180,510)
  tint.addColorStop(0,'#4a6b9188');tint.addColorStop(.46,'#dca69233');tint.addColorStop(.47,'#20355377');tint.addColorStop(1,'#122233aa')
  c.fillStyle=tint;c.fillRect(0,120,1024,392)
  c.fillStyle='#171b22'
  for(const x of [0,196,386,508,630,820,1012])c.fillRect(x,113,10,399)
  c.fillRect(0,111,1024,23);c.fillRect(0,465,1024,47);c.fillRect(390,192,242,12)
  c.fillStyle='#cbc3a7';for(const x of [490,530])c.fillRect(x,304,5,74)
  c.fillStyle='#102325';c.fillRect(436,202,152,44)
  c.strokeStyle='#8feac4';c.lineWidth=2;c.strokeRect(441,206,142,36)
  c.fillStyle='#abffd3';c.textAlign='center';c.font='bold 26px Arial';c.fillText('O P E N',512,234)
  c.fillStyle=tone;c.fillRect(0,0,1024,115)
  c.fillStyle='#fbe7bc';c.textAlign='center';c.font='bold 66px Georgia';c.fillText(name,512,73)
  c.font='16px Arial';c.fillText(sub,512,99)
  c.fillRect(40,58,230,2);c.fillRect(754,58,230,2)
  c.restore()
 })
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 return tex
}

export function streets(scene:T.Scene,box:Box){
 const rand=random(935),panels=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:shopTexture()}),buildings.length*16)
 const uv=new T.InstancedBufferAttribute(new Float32Array(panels.count*2),2)
 panels.geometry.setAttribute('shop',uv)
 panels.material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 shop;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=(shop+.004+uv*.992)*vec2(.5,.25);')
 }
 let count=0
 const matrix=new T.Matrix4(),scale=new T.Vector3()
 for(const {x,y,z,w,d} of buildings){
  const stone=['#968575','#686a76','#a29b90','#76685e'][Math.floor(rand()*4)]
  for(let face=0;face<4;face++){
   const angle=face*Math.PI/2,nx=Math.round(Math.sin(angle)),nz=Math.round(Math.cos(angle))
   const width=2*(nx?d:w),depth=nx?w:d
   const px=x+nx*depth,pz=z+nz*depth
   const ledge=(u:number,h:number,v:number,a:number,b:number,c:number,color:string)=>
    box(px+u*nz+v*nx,h,pz-u*nx+v*nz,nx?c:a,b,nx?a:c,color)
   const size=width/3
   for(let n=-1;n<=1;n++){
    const u=size*n,index=shopId(x,z,face,n)
    matrix.makeRotationY(angle).scale(scale.set(size,4,1)).setPosition(px+nz*u+nx*.012,2,pz-nx*u+nz*.012)
    panels.setMatrixAt(count,matrix);uv.setXY(count++,index%2,3-Math.floor(index/2))
    ledge(u,3.04,.19,size-.35,.135,.49,brands[index][2])
    ledge(u,2.96,.31,size-.47,.026,.045,'#ffdd9f')
    for(const s of [-1,1]){
     ledge(u+s*size*.12,1.47,.042,.085,2.9,.09,'#202535')
     ledge(u+s*size*.492,2,.025,.19,4,.22,stone)
    }
   }
   ledge(0,4.08,.04,width,.27,.46,stone)
   ledge(0,4.28,.12,width,.09,.4,'#cec2ae')
   for(let floor=6;floor<=y-2;floor+=8){
    ledge(1.83,floor-1.37,.68,3.48,.16,1.62,'#b6a897')
    ledge(1.83,floor-.29,1.46,3.47,.066,.08,'#202833')
    for(const side of [-1,1]){
     ledge(1.83+side*1.69,floor-.29,.73,.065,.07,1.46,'#202833')
     ledge(1.83+side*1.69,floor-.8,1.46,.065,1.06,.065,'#202833')
    }
    ledge(1.83,floor-.82,1.46,.045,1.06,.045,'#202833')
    ledge(1.83,floor-.79,1.46,3.47,.032,.039,'#41454a')
   }
   const bays=Math.round(width/3.8)
   for(let j=1;j<bays;j++)ledge(width*(j/bays-.5),y/2+2,.01,.155,y-4,.16,stone)
   for(let h=8;h<y-.6;h+=4){
    ledge(0,h,0,width,h%16?.15:.34,h%16?.17:.39,stone)
    if(h%16===0)ledge(0,h-.24,.02,width,.1,.23,'#353744')
   }
  }
 }
 panels.count=count;scene.add(panels)
 const clock={value:0},wake={value:new T.Vector2(1000,1000)}
 const water=new T.InstancedMesh(new T.CircleGeometry(1,96).rotateX(-Math.PI/2),new T.ShaderMaterial({
  uniforms:{clock,wake},vertexShader:'varying vec3 wp;void main(){wp=(instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',
  fragmentShader:`
   uniform float clock;uniform vec2 wake;varying vec3 wp;
   void main(){
    vec2 p=wp.xz;float t=clock;
    float ripple=sin(p.x*1.8+p.y*6.+t*1.3)+.55*sin(p.x*3.-p.y*12.+t*2.4)+.45*sin(p.y*24.+sin(p.x*4.+t)*2.);
    vec3 ray=reflect(normalize(wp-cameraPosition),normalize(vec3(.032*sin(p.x*3.+t),1.,.052*ripple)));
    float horizon=smoothstep(.08,.34,ray.y);
    vec3 sky=mix(vec3(.03,.075,.104),vec3(.8,.42,.25),horizon);
    sky=mix(sky,vec3(.11,.28,.43),smoothstep(.32,.9,ray.y));
    float glint=pow(max(0.,dot(ray,normalize(vec3(-.183,.177,-1.)))),95.);
    float ring=length(p-wake);
    float foam=(1.-smoothstep(.3,1.82,ring))*smoothstep(.64,.98,sin(ring*24.-t*7.+ripple));
    gl_FragColor=vec4(vec3(.51,.69,.74)*foam+mix(vec3(.018,.13,.14),sky,.16+.52*pow(1.-abs(ray.y),2.))+vec3(2.,1.,.45)*glint+.014*ripple,1.);
    #include <colorspace_fragment>
   }`
 }),lakes.length)
 lakes.forEach(({x,z},index)=>{
  water.setMatrixAt(index,matrix.makeScale(17,1,15).setPosition(x,-.035,z))
  box(x,-.84,z,41,.1,41,'#254950')
  const lawn=new T.Shape()
  lawn.moveTo(-20.5,-20.5);lawn.lineTo(20.5,-20.5);lawn.lineTo(20.5,20.5);lawn.lineTo(-20.5,20.5);lawn.closePath()
  const hole=new T.Path();hole.absellipse(0,0,16.96,14.96,0,Math.PI*2,true,0);lawn.holes.push(hole)
  const grass=new T.Mesh(new T.ShapeGeometry(lawn,48).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:'#607942'}))
  grass.position.set(x,0,z);grass.receiveShadow=true;scene.add(grass)
  for(let i=0;i<112;i++){
   const a=i*Math.PI/56,dx=Math.cos(a)*17,dz=Math.sin(a)*15
   if(Math.abs(dx)>1.65)box(x+dx,-.12,z+dz,.97,.29+rand()*.21,.97,rand()<.5?'#888479':'#a29a86')
  }
  for(let k=-63;k<=63;k++)box(x,-.025,z+k*.25,3.1,.13,.235,k%2?'#a77651':'#b88158')
  for(const s of [-1,1]){
   for(let k=-7;k<=7;k++)box(x+s*1.48,.47,z+2*k,.09,1,.11,'#343844')
   for(const h of [.39,.91])box(x+s*1.48,h,z,.09,.075,28.2,'#755139')
  }
 })
 scene.add(water)
 const sea=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),water.material,4)
 for(let k=0;k<4;k++){
  const sign=k%2?1:-1
  sea.setMatrixAt(k,k<2?matrix.makeScale(600,1,1876).setPosition(sign*638,-.035,0):matrix.makeScale(676,1,600).setPosition(0,-.035,sign*638))
 }
 scene.add(sea)
 return (time:number,p:import("./sim").Hero)=>{clock.value=time;wake.value.set(p.swimming?p.x:1000,p.z)}
}
// Pedestrians share a single dynamic batch. Their route is a rounded loop
// around the pavement. The host clock keeps the walk cycles in sync.
export function pedestrians(scene:T.Scene){
 const rand=random(884),max=58
 const crowd=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshLambertMaterial(),max*24)
 crowd.instanceMatrix.setUsage(T.DynamicDrawUsage)
 crowd.castShadow=true;crowd.frustumCulled=false;scene.add(crowd)
 const base=new T.Matrix4(),shape=new T.Matrix4(),scale=new T.Vector3(),color=new T.Color()
 let count=0
 function part(x:number,y:number,z:number,w:number,h:number,d:number,tone:string,angle=0){
  shape.makeRotationX(angle).scale(scale.set(w,h,d)).setPosition(x,y,z).premultiply(base)
  crowd.setMatrixAt(count,shape);crowd.setColorAt(count++,color.set(tone))
 }
 const pool=Array.from({length:6},(_,i)=>{
  const figure=rig(defaults,i%2===0?'woman':'driver',i%3)
  scene.add(figure.root)
  return {figure,id:-1,actor:hero('walker',defaults)}
 })
 return (t:number,focus:T.Vector3,state:State)=>{
  count=0
  const close=nearby(state,focus,68).sort((a,b)=>dist(a,focus)-dist(b,focus))
  const featured=close.filter(w=>dist(w,focus)<15||w.down||w.hit).slice(0,pool.length)
  for(const member of pool){
   if(!featured.some(w=>w.index===member.id))member.id=-1
   member.figure.root.visible=false
  }
  for(const w of featured){
   const {index,x,z,face,travel,run,down,hit}=w
   const entry=pool.find(m=>m.id===index)||pool.find(m=>m.id<0)!
   const {figure:f,actor}=entry
   const size=paths()[index].size
   const fall=Math.min(1,down*2,(6-down)*4),flinch=Math.sin(Math.PI*hit/.58)
   const root=f.root
   root.visible=true
   root.position.set(x,.012+.16*fall,z)
   root.rotation.set(0,-face,0)
   root.scale.set(size*(pool.indexOf(entry)%2?.91:.84),size*.98,size*.96)
   entry.id=index
   actor.step=travel*(run?2.37:4.42)
   actor.v.x=down||hit?0:run?8:0
   f.pose(t,actor)
   if(!run&&!hit&&!down){
    for(const l of f.arms){
     const u=l.s*Math.cos(actor.step)
     l.leg.rotation.x=.13+.39*u
     l.knee.rotation.x=-.23-.65*Math.max(0,-l.s*Math.sin(actor.step))
     l.ankle.rotation.x=-l.leg.rotation.x-l.knee.rotation.x
     l.arm.rotation.x=-.14-.32*u
    }
   }
   if(run&&!down)f.head.rotation.y=.55*Math.sin(t*4)
   f.body.rotation.x+=flinch*.57+fall*1.51
   f.body.position.y-=fall*.94
   if(flinch||fall)for(const l of f.arms)l.arm.rotation.z+=l.s*(flinch*.46+fall*.75)
  }
  for(const w of close){
   if(featured.includes(w)||w.down)continue
   const {travel,x,z,face,index}=w,p=paths()[index]
   const phase=travel*4.44,hip=.948-.031*Math.cos(phase*2),shirt=p.coat,skin=p.skin
   base.makeRotationY(-face).scale(scale.setScalar(p.size)).setPosition(x,.015,z)
   part(0,.002,0,.35,.01,.5,'#53515a')
   part(0,hip,0,.189,.137,.142,p.denim)
   part(0,hip+.21,-.021,.208,.324,.152,shirt,-.06)
   part(0,hip+.364,-.032,.25,.146,.146,shirt)
   part(0,hip+.49,-.04,.082,.105,.09,skin)
   part(0,hip+.624,-.054,.117,.157,.13,skin)
   part(0,hip+.695,-.036,.127,.105,.142,p.hair)
   part(0,hip+(p.long?.524:.63),.034,.128,p.long?.219:.101,.086,p.hair)
   part(0,hip+.612,-.18,.024,.031,.026,skin)
   for(const s of [-1,1]){
    part(s*.046,hip+.644,-.172,.024,.011,.012,'#392e29')
    const arm=-s*Math.cos(phase)*.32-.12,fore=arm+.31
    const ey=hip+.36-.31*Math.cos(arm),ez=-.03-.31*Math.sin(arm)
    part(s*.229,(ey+hip+.36)/2,(ez-.03)/2,.073,.211,.079,shirt,arm)
    part(s*.24,ey-.14*Math.cos(fore),ez-.14*Math.sin(fore),.059,.175,.064,shirt,fore)
    part(s*.24,ey-.314*Math.cos(fore),ez-.314*Math.sin(fore),.046,.085,.047,skin,fore)
    const thigh=.11+s*.405*Math.cos(phase-.52)
    const calf=thigh-.18-.89*Math.max(0,-s*Math.sin(phase-.31))
    const ky=hip-.43*Math.cos(thigh),kz=-.43*Math.sin(thigh)
    part(s*.103,(hip+ky)/2,kz/2,.101,.272,.109,p.denim,thigh)
    part(s*.108,ky-.21*Math.cos(calf),kz-.21*Math.sin(calf),.077,.253,.079,p.denim,calf)
    part(s*.11,Math.max(.06,ky-.43*Math.cos(calf)),kz-.43*Math.sin(calf)-.055,.079,.072,.149,'#22212a')
   }
   if(count>=max*23)break
  }
  crowd.count=count;crowd.instanceMatrix.needsUpdate=true
  if(crowd.instanceColor)crowd.instanceColor.needsUpdate=true
 }
}