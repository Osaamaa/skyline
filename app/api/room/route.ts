import {env} from 'cloudflare:workers'
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function response(body:unknown,status=200){return Response.json(body,{status,headers:{'cache-control':'no-store'}})}
const error=(message:string,status=400)=>response({error:message},status)
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site')return error('Invalid request')
 const raw=await req.text()
 if(raw.length>90000)return error('Message too large')
 const data=JSON.parse(raw||'{}')
 const {op,code,token}=data
 const db=env.DB!
 const now=Date.now(),limit=now-60000
 const sql=(query:string,...args:unknown[])=>db.prepare(query).bind(...args)
 if(op==='create'){
  const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>alphabet[v%32]).join('')
  const token=crypto.randomUUID()
  await db.batch([sql('DELETE FROM rooms WHERE seen<?',limit),sql('INSERT INTO rooms(code,host,seen) VALUES(?,?,?)',code,token,now)])
  return response({code,token,id:'host'})
 }
 if(typeof code!=='string'||!/^[A-Z2-9]{6}$/.test(code))return error('Enter a six-character room code.')
 const gone=()=>error('Room unavailable. Check the code or ask the host to create a new room.',404)
 if(op==='join'){
  const token=crypto.randomUUID(),id=crypto.randomUUID().slice(0,12)
  const result=await db.batch([
   sql('DELETE FROM guests WHERE code=? AND seen<?',code,limit),
   sql('INSERT INTO guests(id,token,code,seen) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND seen>=?) AND (SELECT count(*) FROM guests WHERE code=?)<3',id,token,code,now,code,limit,code)
  ])
  if(!result[1].meta.changes)return await sql('SELECT 1 FROM rooms WHERE code=? AND seen>=?',code,limit).first()?error('This room is full. Try another code.',409):gone()
  return response({code,token,id})
 }
 if(typeof token!=='string')return gone()
 if(op==='leave'){
  await db.batch([sql('DELETE FROM rooms WHERE code=? AND host=?',code,token),sql('DELETE FROM guests WHERE code=? AND token=?',code,token)])
  return response({})
 }
 if(op==='host'){
  const commands=[sql('UPDATE rooms SET seen=?,snapshot=coalesce(?,snapshot) WHERE code=? AND host=? AND seen>=?',now,data.snapshot||null,code,token,limit)]
  for(const [id,answer] of Object.entries(data.answers||{}).slice(0,3)){
   commands.push(sql('UPDATE guests SET answer=? WHERE code=? AND id=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND host=?)',answer,code,id,code,token))
  }
  commands.push(sql('SELECT id,offer,input FROM guests WHERE code=? AND seen>=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND host=?)',code,limit,code,token))
  const rows=await db.batch(commands)
  if(!rows[0].meta.changes)return gone()
  return response({guests:rows.at(-1)!.results})
 }
 if(op!=='guest')return gone()
 const [write,read]=await db.batch([
  sql('UPDATE guests SET seen=?,offer=coalesce(?,offer),input=? WHERE code=? AND token=? AND seen>=?',now,data.offer||null,data.input||null,code,token,limit),
  sql('SELECT answer,CASE WHEN ? THEN snapshot ELSE NULL END AS snapshot FROM guests JOIN rooms USING(code) WHERE code=? AND token=? AND rooms.seen>=?',data.input?1:0,code,token,limit)
 ])
 if(!write.meta.changes||!read.results.length)return error('The host disconnected. Your room has closed.',404)
 return response(read.results[0])
}


