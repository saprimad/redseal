import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
const admin=process.env.TEST_ORIGIN||'http://127.0.0.1:3017',password=process.env.TEST_RESEARCHER_PASSWORD
const gateway=process.env.TEST_PUBLIC_GATEWAY||'http://127.0.0.1:3018',origin=process.env.TEST_PUBLIC_ORIGIN
if(!password||!origin)throw Error('Use synthetic test configuration')
let cookie=''
async function post(base,path,data,expected,requestOrigin,authenticate=false){
 const form=data instanceof FormData
 const response=await fetch(base+'/api/'+path,{method:'POST',headers:{Origin:requestOrigin,...(form?{}:{'Content-Type':'application/json'}),...(authenticate?{Cookie:cookie}:{})},body:form?data:JSON.stringify(data)})
 assert.equal(response.status,expected,path+' '+(response.status!==expected?await response.text():''))
 if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
 return response.headers.get('content-type')?.includes('application/json')?response.json():Buffer.from(await response.arrayBuffer())
}
const privatePost=(path,data,expected=200)=>post(admin,path,data,expected,admin,true)
const publicPost=(path,data,expected=200)=>post(gateway,path,data,expected,origin)
await privatePost('login',{password})
const p=await privatePost('project',{title:'Synthetic public test'})
const pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save()
const form=new FormData();form.append('projectId',p.id);form.append('title','Fictional public test');form.append('participant','DEMO-PUBLIC');form.append('file',new Blob([bytes],{type:'application/pdf'}),'test.pdf')
const v=await privatePost('upload',form)
const privateInvite=await privatePost('invite',{versionId:v.id,method:'checkbox',days:1})
const pub=await privatePost('invite',{versionId:v.id,method:'checkbox',days:1,publicDemo:true})
assert.equal(privateInvite?.reviewOrigin,admin)
assert.equal(pub.reviewOrigin,origin);assert.equal(pub.token.length,22)
await publicPost('participant/inspect',{token:privateInvite.token},404)
await publicPost('participant/document',{token:privateInvite.token},404)
await publicPost('participant/submit',{token:privateInvite.token,versionId:v.id,sha256:v.sha256,decision:'confirmed',acknowledgement:true,language:'ms'},404)
await publicPost('dashboard',{},404)
await post(admin,'dashboard',{},403,origin,true)
assert.equal((await publicPost('participant/inspect',{token:pub.token})).participant,'DEMO-PUBLIC')
assert.equal((await publicPost('participant/document',{token:pub.token})).subarray(0,5).toString(),'%PDF-')
const receipt=await publicPost('participant/submit',{token:pub.token,versionId:v.id,sha256:v.sha256,decision:'confirmed',acknowledgement:true,language:'ms'})
assert.equal(receipt.decision,'confirmed')
await publicPost('record/confirmed-copy',{id:receipt.id},404)
assert.equal((await privatePost('record/confirmed-copy',{id:receipt.id})).subarray(0,5).toString(),'%PDF-')
console.log('Public HTTP integration passed: short URL, private/public isolation, participant confirmation, protected researcher exports.')
