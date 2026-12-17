import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:3017',password=process.env.TEST_RESEARCHER_PASSWORD
if(!password)throw Error('TEST_RESEARCHER_PASSWORD required; use synthetic demo only')
let cookie=''
async function post(path,data={},expected=200,opts={}){
 const form=data instanceof FormData
 const r=await fetch(origin+'/api/'+path,{method:'POST',headers:{Origin:origin,...(form?{}:{'Content-Type':'application/json'}),...(opts.participant?{}:{Cookie:cookie}),...opts.headers},body:form?data:JSON.stringify(data)})
 assert.equal(r.status,expected,path+' '+(r.status!==expected?await r.text():''))
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return r.headers.get('content-type')?.startsWith('application/json')?r.json():Buffer.from(await r.arrayBuffer())
}
await post('dashboard',{},401)
await post('login',{password},403,{headers:{Origin:'https://other.invalid'}})
await post('login',{password})
const p=await post('project',{title:'Synthetic API smoke '+Date.now()})
const pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save()
const data=new FormData();data.append('projectId',p.id);data.append('title','Fictional document');data.append('participant','DEMO-API');data.append('file',new Blob([bytes],{type:'application/pdf'}),'fiction.pdf')
const v=await post('upload',data),i=await post('invite',{versionId:v.id,method:'both',days:14})
const publicOpts={participant:true}
const info=await post('participant/inspect',{token:i.token},200,publicOpts);assert.equal(info.participant,'DEMO-API')
assert.equal((await post('participant/document',{token:i.token},200,publicOpts)).subarray(0,5).toString(),'%PDF-')
const body={token:i.token,versionId:v.id,sha256:v.sha256,language:'ms',decision:'confirmed',acknowledgement:true}
await post('participant/submit',body,400,publicOpts)
const correction=await post('participant/submit',{...body,decision:'corrections',comment:'Synthetic correction request'},200,publicOpts)
await post('record/json',{id:correction.id},401,publicOpts)
await post('record/confirmed-copy',{id:correction.id},401,publicOpts)
await post('record/confirmed-copy',{id:correction.id},409)
const r=await post('record/json',{id:correction.id});assert.equal(r.decision,'corrections')
assert.equal((await post('record/pdf',{id:correction.id})).subarray(0,5).toString(),'%PDF-')
await post('revoke',{id:i.id});await post('participant/inspect',{token:i.token},410,publicOpts)
const confirmedInvite=await post('invite',{versionId:v.id,method:'checkbox',days:14})
const confirmed=await post('participant/submit',{...body,token:confirmedInvite.token},200,publicOpts)
await post('record/confirmed-copy',{id:confirmed.id},401,publicOpts)
const copy=await post('record/confirmed-copy',{id:confirmed.id})
assert.equal((await PDFDocument.load(copy)).getPageCount(),2)
console.log('HTTP smoke passed: authentication, origin check, upload, scoped PDF, correction, protected report and revocation')
