import assert from 'node:assert/strict'
import {Session,enter} from './game/network.ts'
import {defaults,controls,tick} from './game/sim.ts'
const request=globalThis.fetch
globalThis.fetch=(path,opts)=>request(new URL(path,process.argv[2]||'http://127.0.0.1:5173/'),opts)
globalThis.window={}
const hostTicket=await enter('create','')
let errors=[]
const host=new Session(defaults,controls(),hostTicket,e=>errors.push(e))
const guests=[]
const run=setInterval(()=>tick(host.state,host.inputs,1/60),16)
async function until(check){
 const start=Date.now()
 while(!check()&&Date.now()-start<20000)await new Promise(resolve=>setTimeout(resolve,60))
 assert.ok(check(),'failed '+String(check)+' '+errors)
}
try{
 for(let i=0;i<3;i++){
  const ticket=await enter('join',hostTicket.code)
  guests.push(new Session({...defaults,name:'Friend '+i,power:i},controls(),ticket,e=>errors.push(e)))
 }
 await until(()=>guests.every(g=>g.state.players.length===4))
 guests[1].input.aim=6;guests[1].input.web++
 await until(()=>guests.every(g=>g.state.enemies[6].trap>0&&g.state.players.find(p=>p.id===guests[1].id).shot===6))
 guests[1].input.swing=true;guests[1].input.z=1
 await until(()=>guests.every(g=>g.state.players.find(p=>p.id===guests[1].id).links>=2))
 guests[1].input.x=-1;guests[1].input.z=0
 await until(()=>guests.every(g=>g.state.players.find(p=>p.id===guests[1].id).v.x< -5))
 guests[1].input.swing=false;guests[1].input.x=0
 await until(()=>guests.every(g=>!g.state.players.find(p=>p.id===guests[1].id).rope))
 guests[0].input.z=1
 await until(()=>guests.every(g=>g.state.players.find(p=>p.id===guests[0].id).z<0))
 guests[0].input.z=0;guests[2].input.power++
 await until(()=>guests.every(g=>g.state.players.find(p=>p.id===guests[2].id).cd>0))
 host.input.power++
 await until(()=>guests.every(g=>g.state.players[0].cd>0))
 const guest=guests[2]
 const driver=host.state.players.find(p=>p.id===guest.id)
 Object.assign(driver,{x:-28.6,y:0,z:-6,grounded:true})
 Object.assign(host.state.cars[6],{x:-28.6,z:-9.4,speed:0,wait:2.6})
 host.state.woman={x:-29.6,y:0,z:-6}
 guest.input.rescue++
 await until(()=>guests.every(g=>g.state.carrier===guest.id))
 guest.input.car++
 await until(()=>guests.every(g=>g.state.cars[6].passenger===1&&g.state.bay))
 await until(()=>guests.every(g=>g.state.cars[6].owner===guest.id&&g.state.cars[6].stage===2))
 guest.input.z=1
 await until(()=>guests.every(g=>g.state.cars[6].z> -8))
 guest.input.z=0;guest.input.car++
 await until(()=>guests.every(g=>g.state.cars[6].owner===''&&g.state.players.find(p=>p.id===guest.id).car===-1))
 assert.ok(guests.every(g=>g.state.carrier===guest.id&&g.state.cars[6].passenger===0))
 assert.deepEqual(errors,[])
 host.close()
 await until(()=>errors.length===3)
 console.log('PASS: four simulation clients, targeted pin, chained swings, steering, movement, host and guest specials, guest rescue, passenger boarding, guest driving, unloading, HTTP fallback, host closure')
}finally{
 clearInterval(run);host.close();guests.forEach(g=>g.close())
}
