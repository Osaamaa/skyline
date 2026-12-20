import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:5173'
async function call(op,body={},status=200){
 const r=await fetch(base+'/api/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op,...body})})
 const txt=await r.text()
 assert.equal(r.status,status,op+' '+r.status+' '+(r.ok?'':txt.slice(0,120)))
 return JSON.parse(txt)
}
const host=await call('create')
try{
 const {code}=host
 assert.match(code,/^[A-Z2-9]{6}$/)
 await call('join',{code:'!!!'},400)
 const members=await Promise.all([0,1,2].map(()=>call('join',{code})))
 await call('join',{code},409)
 await call('guest',{...members[0],input:'walk',offer:'init'})
 const {guests}=await call('host',{...host,answers:{[members[0].id]:'reply'},snapshot:'running'})
 assert.equal(guests.length,3)
 assert.equal(guests.find(g=>g.offer==='init').input,'walk')
 const result=await call('guest',{...members[0],input:'walk'})
 assert.equal(result.answer,'reply');assert.equal(result.snapshot,'running')
 await call('leave',members[1]);await call('join',{code})
 await call('leave',host)
 await call('guest',members[0],404)
 console.log('PASS: four seats, code validation, capacity, relay, signaling, leave, reconnect and host disconnect')
} finally {await call('leave',host)}
