import test from 'node:test'
import assert from 'node:assert/strict'
import {PDFDocument} from 'pdf-lib'
import {openDatabase} from '../lib/db.mjs'
import {service} from '../lib/core.mjs'
import {deliverNotifications,notificationConfig} from '../lib/notifications.mjs'
test('management actions preserve historical labels and scope synthetic deletion',async()=>{
 const db=await openDatabase({mode:'demo'}),files=new Map()
 const storage={put:async(k,b)=>files.set(k,b),get:async k=>files.get(k),delete:async k=>{files.delete(k)}}
 const svc=service(db,storage,{demo:true,notify:true})
 try{
 const pdf=await PDFDocument.create();pdf.addPage();const bytes=Buffer.from(await pdf.save())
 const p=await svc.createProject('Fictional project'),other=await svc.createProject('Other')
 const v=await svc.upload({projectId:p.id,title:'Old name',participant:'DEMO',bytes})
 const otherVersion=await svc.upload({projectId:other.id,title:'Keep',participant:'DEMO2',bytes})
 const i=await svc.invite(v.id,'checkbox',7),open=await svc.invite(v.id,'checkbox',7)
 const response=await svc.submit(i.token,{versionId:v.id,sha256:v.sha256,language:'en',decision:'confirmed',acknowledgement:true})
 await svc.renameProject(p.id,'New project');await svc.renameDocument(v.documentId,'New name')
 assert.equal((await svc.record(response.id)).title,'Old name')
 assert.equal((await svc.record(response.id)).project,'Fictional project')
 assert.equal((await svc.inspect(open.token)).title,'Old name')
 const next=await svc.invite(v.id,'checkbox',7)
 assert.equal((await svc.inspect(next.token)).title,'New name')
 await assert.rejects(svc.deleteEmptyProject(p.id,'DELETE EMPTY PROJECT'),{status:409})
 await assert.rejects(svc.deleteDemoDocument(v.documentId,'DELETE SYNTHETIC DOCUMENT'),{status:409})
 await svc.archiveProject(p.id,true)
 await assert.rejects(svc.inspect(open.token),{status:410})
 await assert.rejects(svc.invite(v.id,'checkbox',7),{status:409})
 await svc.archiveProject(p.id,false)
 await assert.rejects(svc.inspect(next.token),{status:410})
 await svc.archiveDocument(v.documentId,true)
 await assert.rejects(service(db,storage).deleteDemoDocument(v.documentId,'DELETE SYNTHETIC DOCUMENT'),{status:403})
 const deleted=await svc.deleteDemoDocument(v.documentId,'DELETE SYNTHETIC DOCUMENT')
 assert.equal(deleted.pendingObjectDeletions,0)
 assert.equal(files.size,1)
 assert.equal((await svc.dashboard()).documents[0].version_id,otherVersion.id)
 assert.equal((await db.query('SELECT * FROM notification_outbox')).length,0)
 await assert.rejects(svc.record(response.id),{status:404})
 await svc.deleteEmptyProject(p.id,'DELETE EMPTY PROJECT')
 assert.equal((await svc.dashboard()).projects.length,1)
 }finally{await db.close()}
})
test('one durable notification per review; transient refusals retry and ambiguous failures do not replay',async()=>{
 const db=await openDatabase({mode:'demo'}),files=new Map()
 const svc=service(db,{put:async(k,b)=>files.set(k,b),get:async k=>files.get(k)},{notify:true})
 try{
 const p=await svc.createProject('Fictional project'),pdf=await PDFDocument.create();pdf.addPage()
 const v=await svc.upload({projectId:p.id,title:'Fictional document',participant:'P000',bytes:Buffer.from(await pdf.save())})
 const i=await svc.invite(v.id,'checkbox',7)
 const body={versionId:v.id,sha256:v.sha256,language:'en',decision:'confirmed',acknowledgement:true}
 await svc.submit(i.token,body);await svc.submit(i.token,body)
 assert.equal((await db.query('SELECT * FROM notification_outbox')).length,1)
 const config={origin:'http://127.0.0.1:3017',from:'test@example.invalid'},messages=[]
 await deliverNotifications(db,async message=>{messages.push(message);throw Object.assign(Error('temporary'),{responseCode:450})},config)
 assert.equal((await db.query('SELECT status FROM notification_outbox'))[0].status,'queued')
 await db.query('UPDATE notification_outbox SET next_attempt=now()')
 await deliverNotifications(db,async message=>{messages.push(message)},config)
 assert.equal(messages.length,2)
 assert.equal(messages[0].messageId,messages[1].messageId)
 assert.equal(messages[0].text.includes(i.token),false)
 assert.equal((await db.query('SELECT status FROM notification_outbox'))[0].status,'sent')
 assert.equal(await deliverNotifications(db,async()=>{throw Error('unexpected')},config),false)
 const another=await svc.invite(v.id,'checkbox',7)
 await svc.submit(another.token,{...body,decision:'declined'})
 await deliverNotifications(db,async()=>{throw Error('unknown outcome')},config)
 assert.equal((await db.query("SELECT * FROM notification_outbox WHERE status='needs_review'")).length,1)
 }finally{await db.close()}
})
test('SMTP is opt-in, private, single recipient, demo only',()=>{
 const env={REDSEAL_MODE:'demo',REDSEAL_NOTIFICATION_TO:'one@example.invalid',REDSEAL_SMTP_FROM:'sender@example.invalid',REDSEAL_SMTP_HOST:'smtp.example.invalid',REDSEAL_SMTP_USER:'test',REDSEAL_SMTP_PASSWORD:'fictional',REDSEAL_ORIGIN:'http://localhost'}
 assert.ok(notificationConfig(env))
 assert.equal(notificationConfig({...env,REDSEAL_MODE:'postgres'}),null)
 assert.equal(notificationConfig({...env,REDSEAL_NOTIFICATION_TO:'one@example.invalid,two@example.invalid'}),null)
 assert.equal(notificationConfig({...env,REDSEAL_SMTP_PASSWORD:''}),null)
})
test('privacy notice snapshots are immutable; optional acknowledgement does not prevent decline or correction',async()=>{
 const db=await openDatabase({mode:'demo'}),files=new Map()
 const svc=service(db,{put:async(k,b)=>files.set(k,b),get:async k=>files.get(k)})
 try{
 const p=await svc.createProject('Fictional project'),pdf=await PDFDocument.create();pdf.addPage()
 const v=await svc.upload({projectId:p.id,title:'Fictional doc',participant:'P000',bytes:Buffer.from(await pdf.save())})
 const a=await svc.setPrivacyNotice(p.id,'Fictional English notice','Notis rekaan BM')
 const i=await svc.invite(v.id,'checkbox',7)
 const b=await svc.setPrivacyNotice(p.id,'New English notice','Notis baharu')
 assert.notEqual(a.version,b.version)
 assert.equal((await svc.inspect(i.token)).privacy_version,a.version)
 const body={versionId:v.id,sha256:v.sha256,language:'en',decision:'confirmed',acknowledgement:true}
 await assert.rejects(svc.submit(i.token,{...body,privacyAcknowledged:true,privacyVersion:b.version}),{status:409})
 const r=await svc.submit(i.token,{...body,privacyAcknowledged:true,privacyVersion:a.version})
 assert.equal((await svc.record(r.id)).privacy_acknowledged,true)
 assert.equal((await svc.record(r.id)).privacy_en,'Fictional English notice')
 assert.ok((await svc.report(r.id)).length>0)
 const i2=await svc.invite(v.id,'checkbox',7)
 const r2=await svc.submit(i2.token,{...body,decision:'declined'})
 assert.equal((await svc.record(r2.id)).privacy_acknowledged,false)
 }finally{await db.close()}
})
test('project ZIP and status CSV are scoped and include evidence only for selected project',async()=>{
 const {unzipSync}=await import('fflate')
 const db=await openDatabase({mode:'demo'}),files=new Map()
 const svc=service(db,{put:async(k,b)=>files.set(k,b),get:async k=>files.get(k)})
 try{
 const p=await svc.createProject('Fictional project'),other=await svc.createProject('Another project'),pdf=await PDFDocument.create();pdf.addPage();const bytes=Buffer.from(await pdf.save())
 const v=await svc.upload({projectId:p.id,title:'=Synthetic formula',participant:'P000',bytes})
 const v2=await svc.upload({projectId:other.id,title:'Excluded',participant:'P999',bytes})
 const i=await svc.invite(v.id,'checkbox',7)
 await svc.submit(i.token,{versionId:v.id,sha256:v.sha256,language:'en',decision:'confirmed',acknowledgement:true})
 const csv=(await svc.projectCsv(p.id)).toString('utf8');assert.ok(csv.includes("'=Synthetic formula"));assert.ok(!csv.includes('P999'))
 const entries=unzipSync(await svc.projectExport(p.id)),names=Object.keys(entries)
 assert.ok(names.some(x=>x.endsWith('/Original.pdf')));assert.ok(names.some(x=>x.endsWith('/Confirmed.pdf')))
 assert.ok(names.some(x=>x.endsWith('/Audit_Record.json')));assert.ok(names.includes('Participant_Status.csv'))
 assert.ok(!names.some(x=>x.includes(v2.documentId)))
 }finally{await db.close()}
})
test('template changes are frozen to invitations and exact declarations enter PDF and JSON',async()=>{
 const db=await openDatabase({mode:'demo'}),files=new Map()
 const svc=service(db,{put:async(k,b)=>files.set(k,b),get:async k=>files.get(k)})
 try{
 const p=await svc.createProject('Fictional project'),pdf=await PDFDocument.create();pdf.addPage()
 const v=await svc.upload({projectId:p.id,title:'Fictional doc',participant:'P000',bytes:Buffer.from(await pdf.save())})
 const a=await svc.setTemplate(p.id,'academic','I reviewed this fictional academic document.','Saya menyemak dokumen akademik rekaan ini.')
 const i=await svc.invite(v.id,'checkbox',7)
 const b=await svc.setTemplate(p.id,'general','New fictional statement.','Perakuan rekaan baharu.')
 assert.notEqual(a.version,b.version)
 assert.equal((await svc.inspect(i.token)).declaration_version,a.version)
 const body={versionId:v.id,sha256:v.sha256,language:'en',decision:'confirmed',acknowledgement:true}
 await assert.rejects(svc.submit(i.token,{...body,declarationVersion:b.version}),{status:409})
 const r=await svc.submit(i.token,{...body,declarationVersion:a.version})
 assert.equal((await svc.record(r.id)).statement_version,a.version)
 assert.equal((await svc.record(r.id)).declaration_en,'I reviewed this fictional academic document.')
 assert.equal((await PDFDocument.load(await svc.confirmedCopy(r.id))).getPageCount(),2)
 }finally{await db.close()}
})
