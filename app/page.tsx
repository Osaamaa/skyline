'use client'
import {useState,useEffect,useRef} from 'react'
import {CarFront,Play,Users,UserPlus,ChevronRight,Volume2,VolumeX,Settings,Shirt,Keyboard,X,Check,Wind,Radio,Tornado,Pencil,Pause,ArrowUp,Swords,ChevronsUp,Zap,Link2,Crosshair,Copy,LoaderCircle,ArrowRight} from 'lucide-react'
import {defaults,powers,type Look} from '../game/sim'
import {enter,leave,type Ticket} from '../game/network'
import type {Running} from '../game/play'
const moves=[Wind,Radio,Tornado]
const help=[['Visit shops','Walk through door','Walk in'],['Leave building','E / Exit','Exit'],['Swim','Arrow keys','Left stick'],['Fight nearby people','Hold F','Hold swords'],['Move • steer in air','↑ ↓ ← →','Left stick'],['Look around','Mouse drag / PgUp PgDn','Drag view'],['Jump • flip in air','Space','↑'],['Swing between buildings','Hold Shift / right click','Hold chain'],['Web a nearby criminal','C','Crosshair'],['Jab • cross • kick','Hold [ / ] or left click','Hold swords'],['Dodge','Comma [ , ]','»'],['Special power','Backspace / Q','Bolt'],['Enter or exit car','G','Car'],['Climb • release to grip','↑ ↓ ← →','Stick'],['Drive • reverse • steer','↑ ↓ ← →','Left stick'],['Brake','Space','Brake'],['Pause • free mouse','Esc','Pause']]
const colors=['#e63c26','#00d9ef','#c59aff','#ff344f','#caff43','#ffffff']
const base={sound:true,quality:'Auto',touch:undefined as boolean|undefined}
export default function Page(){
 const [panel,open]=useState(''),[look,wear]=useState(defaults),[prefs,change]=useState(base),[code,setCode]=useState(''),[busy,loading]=useState(false),[error,report]=useState(''),[active,setActive]=useState(false),[room,setRoom]=useState(''),[touch,setTouch]=useState(false),[copied,copy]=useState(false)
 const host=useRef<HTMLDivElement>(null),game=useRef<Running|null>(null),model=useRef<HTMLDivElement>(null)
 const Power=moves[look.power]||Wind
 useEffect(()=>{
  setTouch(navigator.maxTouchPoints>0)
  try{
   const saved=JSON.parse(localStorage.getItem('skyline-1')||'{}')
   if(saved.look)wear({...defaults,...saved.look})
   if(saved.prefs){change({...base,...saved.prefs});setTouch(saved.prefs.touch ?? navigator.maxTouchPoints>0)}
  }catch{}
  return ()=>game.current?.stop()
 },[])
 function save(hero:Look,p=prefs){try{localStorage.setItem('skyline-1',JSON.stringify({look:hero,prefs:p}))}catch{}}
 useEffect(()=>{
  if(panel!=='Hero'||!model.current)return
  let alive=true,end:(()=>void)|undefined
  import('../game/rig').then(m=>{if(alive&&model.current)end=m.preview(model.current,look)}).catch(()=>{})
  return ()=>{alive=false;end?.()}
 },[panel,look.color,look.pattern,look.mask,look.glow])
 function show(next:string){report('');open(next);game.current?.pause(!!next)}
 function close(){
  const hero={...look,name:look.name.trim()||'Rook'}
  wear(hero);save(hero);show('')
  
 }
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.key!=='Escape'||busy)return
   if(panel)close()
   else if(active)show('Pause')
  }
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 function exit(reason=''){
  game.current?.stop();game.current=null
  setActive(false);setRoom('');open('');report(reason);loading(false)
 }
 async function start(mode:'solo'|'create'|'join'|'street'|'shops'|'harbor'){
  if(busy)return
  report('');loading(true);open('')
  let ticket:Ticket|null=null
  try{
   const m=await import('../game/play')
   if(mode==='create'||mode==='join')ticket=await enter(mode,code)
   setActive(true);setRoom(ticket?.code||'')
   game.current=m.play(host.current!,look,prefs,ticket,exit,()=>show('Pause'),mode==='street',mode)
   loading(false)
  }catch(e){if(ticket)leave(ticket);exit(e instanceof Error?e.message:'Could not start. Try again.')}
 }
 function setting(p:typeof base){change(p);save(look,p);game.current?.settings(p)}
 const audio=<button className="square" aria-label={prefs.sound?'Mute sound':'Enable sound'} onClick={()=>setting({...prefs,sound:!prefs.sound})}>{prefs.sound?<Volume2/>:<VolumeX/>}</button>
 return <main>
 {!active&&<div className="cover">
  <header><div className="brand"><img src="/favicon.svg" alt=""/><span>PORT AURORA</span></div>
  <nav>{audio}<button className="square" aria-label="Settings" onClick={()=>show('Settings')}><Settings/></button></nav></header>
  <section className="menu">
   <h1>SKYLINE<span aria-hidden="true"><i/><i/></span></h1>
   <button className="profile" onClick={()=>show('Hero')}><b>{look.name}</b><Pencil size={15}/><em/><Power style={{color:look.color}} size={20}/>{powers[look.power]}</button>
   <div className="options">
    <button className="row hot" onClick={()=>start('solo')}><Play fill="currentColor"/>Play Solo<ChevronRight/></button>
    <div className="districts"><button className="row" onClick={()=>start('shops')}><Shirt/>Shops</button><button className="row" onClick={()=>start('harbor')}><Wind/>Harbor</button></div>
    <button className="row street" onClick={()=>start('street')}><CarFront/>Street Patrol<ChevronRight/></button>
    <button className="row" onClick={()=>start('create')}><UserPlus/>Create Room<ChevronRight/></button>
    <button className="row" onClick={()=>{setCode('');show('Join Room')}}><Users/>Join Room<ChevronRight/></button>
    <button className="tail" onClick={()=>show('Hero')}><Shirt/>Customize Hero</button>
   </div>
  </section>
  <footer><button onClick={()=>show('Controls')}><Keyboard/>Controls</button><span><Users size={17}/>1–4 Players</span></footer>
 </div>}
 <div ref={host} className={'stage '+(active?'live':'')}>
  <div id="hud"><div className="vital"><strong>{look.name}</strong><span id="score"/><div><i id="health"/></div><small><Power size={17}/> {powers[look.power]} <b id="cool"/></small></div>
   <div id="goal"/><div id="aim"><Crosshair size={32}/><button id="aim-label" type="button" aria-label="Pin with web">Press C to web</button></div><div id="speed"/><div id="notice"/><div id="markers"/><div id="hit"/><div id="prompt"/></div>
  {active&&<nav className="tools">{room&&<button className="room" title="Copy room code" onClick={()=>navigator.clipboard.writeText(room).then(()=>{copy(true);setTimeout(()=>copy(false),1400)}).catch(()=>{})}>{copied?'Copied':room}<Copy size={15}/></button>}<button aria-label="Pause" className="square" onClick={()=>show('Pause')}><Pause/></button></nav>}
  <div className={'mobile '+(touch?'touch':'')}><div id="stick"><div/></div>
    <button data-play="car" aria-label="Take or exit car"><CarFront/></button><button data-play="brake" aria-label="Brake">Brake</button>
    <button data-play="jump" aria-label="Jump"><ArrowUp/></button><button data-play="swing" aria-label="Swing"><Link2/></button>
    <button data-play="attack" aria-label="Attack"><Swords/></button><button data-play="dodge" aria-label="Dodge"><ChevronsUp/></button>
    <button data-play="web" aria-label="Web shot"><Crosshair/></button><button data-play="power" aria-label="Special"><Zap/></button></div>
 </div>
 {busy&&<div className="overlay loading"><LoaderCircle/>Entering Port Aurora</div>}
 {error&&<button className="error" onClick={()=>report('')}>{error} <X/></button>}
 {panel&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
 <section className={'dialog '+(panel==='Hero'?'wide':'')} role="dialog" aria-modal="true" aria-label={panel}>
  <div className="heading"><h2>{panel==='Hero'?'Customize Hero':panel==='Pause'?(room?'Room Menu':'Paused'):panel}</h2><button aria-label="Close" className="square" onClick={close}><X/></button></div>
  {panel==='Join Room'&&<form onSubmit={e=>{e.preventDefault();start('join')}}>
    <label>Room code<input autoFocus placeholder="ABC123" value={code} className="code" maxLength={6} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))}/></label>
    <button disabled={code.length!==6} className="row hot"><Users/>Join Room<ArrowRight/></button></form>}
  {panel==='Hero'&&<div className="custom"><div ref={model} className="model" style={{'--accent':look.color} as React.CSSProperties}/>
   <div><label>Hero name<input value={look.name} maxLength={16} onChange={e=>wear({...look,name:e.target.value})}/></label>
   <label>Suit color</label><div className="colors">{colors.map(c=><button aria-label={'Color '+c} key={c} style={{background:c}} onClick={()=>wear({...look,color:c})}>{c===look.color&&<Check/>}</button>)}</div>
   {(['mask','pattern','glow'] as const).map((k,i)=><div className="choice" key={k}>{['Mask','Pattern','Glow'][i]}<button onClick={()=>wear({...look,[k]:k==='glow'?!look.glow:1-look[k]})}>{[['Amber','Ice'],['Flight','Racing'],['Off','On']][i][Number(look[k])]} <ChevronRight size={16}/></button></div>)}
   <label>Special ability</label><div className="powers">{moves.map((Icon,i)=><button key={i} onClick={()=>wear({...look,power:i})} className={look.power===i?'selected':''}><Icon/>{powers[i]}</button>)}</div>
   <p>{['Launch forward at high speed.','Blast nearby enemies away.','Bind nearby enemies for five seconds.'][look.power]}</p>
   <button className="row hot" onClick={close}><Check/>Save Hero<ChevronRight/></button></div></div>}
  {panel==='Controls'&&<div className="guide">{help.map(row=><div key={row[0]}>{row[0]}<kbd>{row[touch?2:1]}</kbd></div>)}<p>Hold swing to catch the next building automatically. Steer in the air and release to coast. Face a criminal or get close to pin them for six seconds with C. Move in close and hold attack to finish the fight. Walk through an OPEN door to shop. Use the elevator for apartments. Climb beside the doors. Win fights against criminals to earn credits. Swim across the harbor to reach the opposite bank. In Street Patrol, stop a car and press G to drive. Move against a wall to start climbing and jump to push off.</p>{active&&<button className="row hot" onClick={close}>Resume</button>}</div>}
  {(panel==='Settings'||panel==='Pause')&&<>
   {active&&<button className="row hot" onClick={close}><Play/>Resume<ChevronRight/></button>}
   {room&&<p>Room {room} · Online play continues while this menu is open.</p>}
   <div className="choice">Sound{audio}</div><div className="choice">Touch controls<button onClick={()=>{setTouch(!touch);setting({...prefs,touch:!touch})}}>{touch?"On":"Off"}</button></div><div className="choice">Graphics<select value={prefs.quality} onChange={e=>setting({...prefs,quality:e.target.value})}>{['Auto','Low','High'].map(q=><option key={q}>{q}</option>)}</select></div>
   <button className="row" onClick={()=>show('Controls')}><Keyboard/>Controls<ChevronRight/></button>
   {active&&<button className="tail" onClick={()=>exit()}>{room&&game.current?.isHost?'End Room':'Main Menu'}</button>}
  </>}
 </section></div>}
 </main>
}
