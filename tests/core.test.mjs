import test from 'node:test'
import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'
import { openDatabase } from '../lib/db.mjs'
import { service,hash,signSession,validSession,checkPassword } from '../lib/core.mjs'
test('signed researcher session expires and rejects tampering',()=>{const s='test secret only',t=signSession(s,1000);assert.equal(validSession(s,t,2000),true);assert.equal(validSession(s,t,10*3600000),false);assert.equal(validSession('other',t,2000),false);assert.equal(checkPassword('a','a'),true);assert.equal(checkPassword('a','b'),false)})
test('version-bound review, private access, correction, revocation, report and idempotency',async()=>{
 const db=await openDatabase({mode:'demo'}),files=new Map();const svc=service(db,{put:async(k,b)=>files.set(k,Buffer.from(b)),get:async k=>files.get(k)})
 try{
 const pdf=await PDFDocument.create();pdf.addPage();const bytes=Buffer.from(await pdf.save())
 const p=await svc.createProject('Synthetic study')
 const a=await svc.upload({projectId:p.id,title:'Synthetic transcript A',participant:'P001',bytes})
 const b=await svc.upload({projectId:p.id,title:'Synthetic transcript B',participant:'P002',bytes})
 assert.equal(a.sha256,hash(bytes))
 const ai=await svc.invite(a.id,'checkbox',14),bi=await svc.invite(b.id,'both',7)
 assert.equal(ai.token.length,22);await assert.rejects(svc.inspect(ai.token,true),{status:404});await assert.rejects(svc.document(ai.token,true),{status:404});
 const inspected=await svc.inspect(ai.token);assert.equal(inspected.participant,'P001');assert.equal(inspected.version_id,a.id);assert.equal('storage_key' in inspected,false)
 await assert.rejects(svc.inspect('bogus'),{status:404})
 assert.deepEqual(await svc.document(ai.token),bytes)
 await assert.rejects(svc.submit(ai.token,{versionId:b.id,sha256:b.sha256,decision:'confirmed',language:'en',acknowledgement:true}),{status:409})
 const base={versionId:a.id,sha256:a.sha256,language:'ms'}
 await assert.rejects(svc.submit(ai.token,{...base,decision:'confirmed'}),{status:400})
 await assert.rejects(svc.submit(ai.token,{...base,decision:'corrections'}),{status:400})
 const correction=await svc.submit(ai.token,{...base,decision:'corrections',comment:'Mohon betulkan ayat ini.'})
 assert.equal(correction.decision,'corrections');await assert.rejects(svc.confirmedCopy(correction.id),{status:409})
 const repeat=await svc.submit(ai.token,{...base,decision:'confirmed',acknowledgement:true});assert.equal(repeat.id,correction.id);assert.equal(repeat.alreadySubmitted,true)
 await assert.rejects(svc.document(ai.token),{status:409})
 const a2=await svc.upload({documentId:a.documentId,bytes});assert.equal(a2.version,2);assert.notEqual(a2.id,a.id)
 const revised=await svc.invite(a2.id,'checkbox',7,true);assert.equal((await svc.inspect(revised.token,true)).participant,'P001')
 const confirmed=await svc.submit(revised.token,{versionId:a2.id,sha256:a2.sha256,language:'en',decision:'confirmed',acknowledgement:true})
 const record=await svc.record(confirmed.id);assert.equal(record.version,2);assert.equal(record.sha256,a2.sha256);assert.ok(record.event_id)
 const report=await svc.report(confirmed.id);assert.equal(report.subarray(0,5).toString(),'%PDF-')
 assert.equal((await PDFDocument.load(report)).getPageCount(),1)
 const copy=await svc.confirmedCopy(confirmed.id);assert.equal((await PDFDocument.load(copy)).getPageCount(),2)
 const [version]=await db.query('SELECT storage_key FROM versions WHERE id=$1',[a2.id])
 assert.deepEqual(files.get(version.storage_key),bytes)
 files.set(version.storage_key,Buffer.from('altered original bytes'))
 await assert.rejects(svc.confirmedCopy(confirmed.id),{status:409})
 files.set(version.storage_key,bytes)
 await assert.rejects(svc.submit(bi.token,{versionId:b.id,sha256:b.sha256,language:'en',decision:'confirmed',acknowledgement:true}),{status:400})
 await svc.revoke(bi.id);await assert.rejects(svc.inspect(bi.token),{status:410})
 const expired=await svc.invite(b.id,'signature',1);await db.query("UPDATE invitations SET expires_at=now()-interval '1 day' WHERE id=$1",[expired.id]);await assert.rejects(svc.inspect(expired.token),{status:410})
 const declined=await svc.invite(b.id,'both',1);const no=await svc.submit(declined.token,{versionId:b.id,sha256:b.sha256,language:'en',decision:'declined'});assert.equal(no.decision,'declined');await assert.rejects(svc.confirmedCopy(no.id),{status:409})
 const dash=await svc.dashboard();assert.equal(dash.documents.length,3);assert.equal(dash.invitations.length,5)
 await assert.rejects(svc.upload({documentId:a.documentId,bytes:Buffer.from('not a pdf')}),{status:400})
 }finally{await db.close()}
})
