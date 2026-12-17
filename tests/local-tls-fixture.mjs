// Synthetic test only. Mimics the TLS termination in front of the gateway.
import https from 'node:https'
import http from 'node:http'
import {readFileSync} from 'node:fs'
const key=readFileSync(process.env.TEST_TLS_KEY),cert=readFileSync(process.env.TEST_TLS_CERT)
https.createServer({key,cert},(req,res)=>{
 const proxy=http.request({hostname:'127.0.0.1',port:3018,path:req.url,method:req.method,headers:req.headers},up=>{res.writeHead(up.statusCode,up.headers);up.pipe(res)})
 proxy.on('error',()=>{res.statusCode=502;res.end()});req.pipe(proxy)
}).listen(3019,'127.0.0.1')
