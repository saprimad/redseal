import http from 'node:http'
import { pathToFileURL } from 'node:url'
const participantPaths=new Set(['/api/participant/inspect','/api/participant/document','/api/participant/submit'])
const STATIC=/^\/_next\/static\/[a-zA-Z0-9._~/-]+$/
const MAX_BODY=320*1024

export function createGateway({upstream,publicOrigin}){
 const target=new URL(upstream),publicURL=new URL(publicOrigin)
 if(target.protocol!=='http:'||publicURL.protocol!=='https:'||publicURL.origin!==publicOrigin)throw Error('Invalid gateway origins')
 let minute=Date.now(),requests=0,active=0
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Cache-Control','no-store')
  function fail(status){if(!res.headersSent){res.statusCode=status;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end(http.STATUS_CODES[status]||'Error')}else res.destroy()}
  let path,search
  try{
   const raw=req.url||''
   if(!raw.startsWith('/')||raw.startsWith('//')||raw.includes('\\')||raw.includes('%'))return fail(404)
   const u=new URL(raw,'http://gateway.invalid')
   if(u.pathname!==raw.split('?')[0]||u.pathname.includes('..')||u.pathname.includes('//'))return fail(404)
   path=u.pathname;search=u.search
  }catch{return fail(404)}
  const method=req.method
  const api=method==='POST'&&participantPaths.has(path)
  const asset=(method==='GET'||method==='HEAD')&&(STATIC.test(path)||path==='/pdf.worker.min.mjs'||path==='/favicon.ico')
  const page=(method==='GET'||method==='HEAD')&&path==='/r'
  if((method==='GET'||method==='HEAD')&&path==='/'){res.statusCode=302;res.setHeader('Location','/r');return res.end()}
  if(!api&&!asset&&!page)return fail(404)
  if(api){
   if(search||req.headers.origin!==publicOrigin||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return fail(403)
   if(Number(req.headers['content-length']||0)>MAX_BODY)return fail(413)
   if(Date.now()-minute>=60000){minute=Date.now();requests=0}
   if(++requests>180||active>=20)return fail(429)
  }
  let bytes
  if(api){
   active++;res.once('close',()=>{active--})
   try{
    const chunks=[];let size=0
    for await (const chunk of req){size+=chunk.length;if(size>MAX_BODY){fail(413);return}chunks.push(chunk)}
    bytes=Buffer.concat(chunks)
   }catch{return fail(400)}
  }
  // Rebuild upstream headers; never forward researcher cookies, authorization,
  // spoofed proxy headers or any inbound request containing a URL token.
  const headers={host:publicURL.host,'x-forwarded-proto':'https','x-forwarded-host':publicURL.host}
  if(req.headers.accept)headers.accept=req.headers.accept
  if(api){headers.origin=publicOrigin;headers['content-type']='application/json';headers['content-length']=bytes.length}
  const proxy=http.request(new URL(path+(api?'':search),target),{method,headers,agent:false,timeout:30000},up=>{
   if((up.statusCode||500)>=300&&(up.statusCode||500)<400){up.resume();return fail(502)}
   res.statusCode=up.statusCode||502
   for(const name of ['content-type','content-length','content-encoding','etag','last-modified','content-disposition'])if(up.headers[name]!==undefined)res.setHeader(name,up.headers[name])
   if(asset&&up.headers['cache-control'])res.setHeader('Cache-Control',up.headers['cache-control'])
   up.on('error',()=>fail(502));up.pipe(res)
  })
  proxy.on('timeout',()=>proxy.destroy());proxy.on('error',()=>fail(502))
  res.on('close',()=>proxy.destroy())
  proxy.end(bytes)
 })
 server.requestTimeout=30000;server.headersTimeout=10000
 return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const origin=process.env.REDSEAL_PUBLIC_ORIGIN,upstream=process.env.REDSEAL_UPSTREAM||'http://redseal:3000'
 createGateway({upstream,publicOrigin:origin}).listen(Number(process.env.PORT||8080),process.env.BIND_HOST||'0.0.0.0',()=>console.log('RedSeal public DEMO gateway listening'))
}
