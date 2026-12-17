import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {createGateway} from '../scripts/public-gateway.mjs'
const listen=s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+s.address().port)))
const close=s=>new Promise(resolve=>s.close(resolve))
test('public gateway limits paths, methods, origin, headers and body sizes',async()=>{
 let seen=[]
 const upstream=http.createServer((req,res)=>{seen.push({path:req.url,headers:req.headers});req.resume();res.setHeader('Set-Cookie','private=test');res.end('ok')})
 const address=await listen(upstream),origin='https://demo.example.invalid:8443'
 const gateway=createGateway({upstream:address,publicOrigin:origin}),base=await listen(gateway)
 try{
  assert.equal((await fetch(base+'/api/login',{method:'POST'})).status,404)
  assert.equal((await fetch(base+'/api/dashboard',{method:'POST'})).status,404)
  assert.equal((await fetch(base+'/api/record/pdf',{method:'POST'})).status,404)
  assert.equal((await fetch(base+'/api/participant/inspect',{method:'POST',headers:{Origin:'https://other.invalid','Content-Type':'application/json'},body:'{}'})).status,403)
  const page=await fetch(base+'/r');assert.equal(page.status,200);assert.equal(page.headers.get('set-cookie'),null)
  assert.equal((await fetch(base+'/_next/static/chunks/foo.js')).status,200)
  const response=await fetch(base+'/api/participant/inspect',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:'redseal_session=synthetic',Authorization:'Bearer synthetic','X-Forwarded-For':'spoof'},body:'{}'})
  assert.equal(response.status,200);assert.equal(response.headers.get('set-cookie'),null)
  const last=seen.at(-1);assert.equal(last.headers.origin,origin);assert.equal(last.headers.cookie,undefined);assert.equal(last.headers.authorization,undefined);assert.equal(last.headers['x-forwarded-for'],undefined)
  assert.equal((await fetch(base+'/api/participant/inspect',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'x'.repeat(321*1024)})).status,413)
 }finally{await close(gateway);await close(upstream)}
})
