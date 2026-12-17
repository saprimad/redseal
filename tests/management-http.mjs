import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
import {unzipSync} from 'fflate'
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:3017',password=process.env.TEST_RESEARCHER_PASSWORD
if(!password)throw Error('TEST_RESEARCHER_PASSWORD required; synthetic DEMO only')
let cookie=''
async function post(path,data={},status=200,auth=true){
 const form=data instanceof FormData
 const response=await fetch(origin+'/api/'+path,{method:'POST',headers:{Origin:origin,...(form?{}:{'Content-Type':'application/json'}),...(auth?{Cookie:cookie}:{})},body:form?data:JSON.stringify(data)})
 assert.equal(response.status,status,path+' '+(response.status!==status?await response.text():''))
 if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
 return response.headers.get('content-type')?.includes('application/json')?response.json():Buffer.from(await response.arrayBuffer())
}
for(const path of ['project/rename','project/archive','project/delete-empty','document/delete-demo','notifications/test','project/template','project/privacy-notice','project/export'])await post(path,{},401,false)
await post('login',{password})
const p=await post('project',{title:'Synthetic management API '+Date.now()})
await post('project/template',{id:p.id,key:'general',en:'I confirm this fictional document.',ms:'Saya mengesahkan dokumen rekaan ini.'})
const notice=await post('project/privacy-notice',{id:p.id,en:'Fictional notice only.',ms:'Notis rekaan sahaja.'})
const pdf=await PDFDocument.create();pdf.addPage()
const form=new FormData();form.append('projectId',p.id);form.append('participant','SYNTHETIC');form.append('title','Test only');form.append('file',new Blob([await pdf.save()],{type:'application/pdf'}),'test.pdf')
const version=await post('upload',form),invite=await post('invite',{versionId:version.id,method:'checkbox',days:14})
const info=await post('participant/inspect',{token:invite.token},200,false)
const review=await post('participant/submit',{token:invite.token,versionId:version.id,sha256:version.sha256,language:'en',decision:'confirmed',acknowledgement:true,declarationVersion:info.declaration_version,privacyAcknowledged:true,privacyVersion:notice.version},200,false)
await post('document/rename',{id:version.documentId,title:'Renamed test'})
assert.equal((await post('record/json',{id:review.id})).title,'Test only')
const zip=unzipSync(await post('project/export',{id:p.id}));assert.ok(Object.keys(zip).some(name=>name.endsWith('/Confirmed.pdf')))
await post('document/delete-demo',{id:version.documentId,confirm:'DELETE SYNTHETIC DOCUMENT'},409)
await post('document/archive',{id:version.documentId,archived:true})
await post('invite',{versionId:version.id,method:'checkbox',days:1},409)
await post('document/delete-demo',{id:version.documentId,confirm:'DELETE SYNTHETIC DOCUMENT'})
await post('record/json',{id:review.id},404)
await post('project/delete-empty',{id:p.id,confirm:'DELETE EMPTY PROJECT'})
console.log('Record management, template/notice snapshots, export and scoped deletion HTTP tests passed.')
