import { randomBytes, randomUUID, createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { PDFDocument } from 'pdf-lib'
import { verificationPdf } from './verification-pdf.mjs'
import {exportProject,projectCsv} from './project-export.mjs'
import {templates,declarationVersion} from './templates.mjs'
export class HttpError extends Error { constructor(status,message){super(message);this.status=status} }
const fail=(status,message)=>{throw new HttpError(status,message)}
export const hash=x=>createHash('sha256').update(x).digest('hex')
export const token=()=>randomBytes(32).toString('base64url')
export const statementVersion='confirmation-v1'
export const statements={en:'I have reviewed this version of the document and confirm that it accurately reflects my contribution.',ms:'Saya telah menyemak versi dokumen ini dan mengesahkan bahawa ia menggambarkan sumbangan saya dengan tepat.'}
const safe=(x,max=160)=>{if(typeof x!=='string'||!x.trim()||x.length>max)fail(400,'Invalid or missing text');return x.trim()}
const assertId=x=>{if(typeof x!=='string'||!/^[-a-f0-9]{36}$/.test(x))fail(400,'Invalid ID');return x}
export function checkPassword(provided,expected){return typeof provided==='string'&&timingSafeEqual(Buffer.from(hash(provided),'hex'),Buffer.from(hash(expected),'hex'))}
export function signSession(secret,now=Date.now()){const body=Buffer.from(JSON.stringify({exp:now+8*3600000,nonce:token()})).toString('base64url');return body+'.'+createHmac('sha256',secret).update(body).digest('base64url')}
export function validSession(secret,value,now=Date.now()){try{const [body,mac,...rest]=value.split('.');if(rest.length||!body||!mac)return false;const expected=createHmac('sha256',secret).update(body).digest();const received=Buffer.from(mac,'base64url');return received.length===expected.length&&timingSafeEqual(expected,received)&&JSON.parse(Buffer.from(body,'base64url').toString()).exp>now}catch{return false}}
export function service(db,storage,{demo=false,notify=false}={}){
 const event=(q,type,id)=>q.query('INSERT INTO events(id,event_type,entity_id) VALUES($1,$2,$3)',[randomUUID(),type,id])
 const invitation=async(q,raw,lock=false,publicRequest=false)=>{
  if(typeof raw!=='string'||!/^(?:[-_A-Za-z0-9]{22}|[-_A-Za-z0-9]{43})$/.test(raw))fail(404,'Invitation not found')
  const [row]=await q.query(`SELECT i.id,i.method,i.expires_at,i.revoked_at,i.public_demo,v.id AS version_id,v.version,v.sha256,v.storage_key,i.document_label AS title,i.recipient_label AS participant,i.project_label AS project,i.privacy_en,i.privacy_ms,i.privacy_version,i.template_key,i.declaration_en,i.declaration_ms,i.declaration_version,d.archived_at AS document_archived_at,p.archived_at AS project_archived_at,
    r.id AS review_id,r.decision,r.created_at AS submitted_at FROM invitations i JOIN versions v ON v.id=i.version_id JOIN documents d ON d.id=v.document_id JOIN projects p ON p.id=d.project_id LEFT JOIN reviews r ON r.invitation_id=i.id WHERE token_hash=$1 ${lock?'FOR UPDATE OF i':''}`,[hash(raw)])
  if(!row||(publicRequest&&!row.public_demo))fail(404,'Invitation not found')
  if(row.revoked_at||row.document_archived_at||row.project_archived_at||new Date(row.expires_at).getTime()<=Date.now())fail(410,'Invitation expired or revoked')
  return row
 }
 const lockProject=async(q,id,allowArchived=false)=>{
  assertId(id);const [p]=await q.query('SELECT * FROM projects WHERE id=$1 FOR UPDATE',[id]);if(!p)fail(404,'Project not found');if(p.archived_at&&!allowArchived)fail(409,'Project is archived');return p
 }
 const lockDocument=async(q,id,allowArchived=false)=>{
  assertId(id);const [lookup]=await q.query('SELECT project_id FROM documents WHERE id=$1',[id]);if(!lookup)fail(404,'Document not found')
  const p=await lockProject(q,lookup.project_id,allowArchived)
  const [d]=await q.query('SELECT * FROM documents WHERE id=$1 FOR UPDATE',[id]);if(!d)fail(404,'Document not found');if(d.archived_at&&!allowArchived)fail(409,'Document is archived');return{p,d}
 }
 const revokeOpen=async(q,where,id)=>{
  const rows=await q.query(`UPDATE invitations i SET revoked_at=now() FROM versions v JOIN documents d ON d.id=v.document_id WHERE i.version_id=v.id AND ${where}=$1 AND i.revoked_at IS NULL AND NOT EXISTS(SELECT 1 FROM reviews r WHERE r.invitation_id=i.id) RETURNING i.id`,[id])
  for(const row of rows)await event(q,'invitation_revoked',row.id)
 }
 const drainDeletions=async()=>{
  if(!demo)return 0
  const rows=await db.query('SELECT storage_key FROM demo_deletion_queue ORDER BY created_at LIMIT 100')
  for(const r of rows){try{await storage.delete(r.storage_key);await db.query('DELETE FROM demo_deletion_queue WHERE storage_key=$1',[r.storage_key])}catch{/* Keep failed objects queued for retry. Never log storage identifiers. */}}
  const [count]=await db.query('SELECT count(*) AS count FROM demo_deletion_queue');return Number(count.count)
 }
 return {
  async setTemplate(id,key,en,ms){
   if(!Object.hasOwn(templates,key))fail(400,'Invalid verification template')
   const a=safe(en,2000),b=safe(ms,2000),version=declarationVersion(key,a,b)
   await db.tx(async q=>{await lockProject(q,id,true);await q.query('UPDATE projects SET template_key=$2,declaration_en=$3,declaration_ms=$4,declaration_version=$5 WHERE id=$1',[id,key,a,b,version]);await event(q,'verification_template_updated',id)});return{version}
  },
  async setPrivacyNotice(id,en,ms){
   const a=safe(en,12000),b=safe(ms,12000),version=hash(JSON.stringify([a,b]))
   await db.tx(async q=>{await lockProject(q,id,true);await q.query('UPDATE projects SET privacy_en=$2,privacy_ms=$3,privacy_version=$4 WHERE id=$1',[id,a,b,version]);await event(q,'privacy_notice_updated',id)});return{version}
  },
  async renameProject(id,title){await db.tx(async q=>{await lockProject(q,id,true);await q.query('UPDATE projects SET title=$2 WHERE id=$1',[id,safe(title)]);await event(q,'project_renamed',id)});return{ok:true}},
  async renameDocument(id,title){await db.tx(async q=>{await lockDocument(q,id,true);await q.query('UPDATE documents SET title=$2 WHERE id=$1',[id,safe(title)]);await event(q,'document_renamed',id)});return{ok:true}},
  async archiveProject(id,archived){if(typeof archived!=='boolean')fail(400,'Invalid archive action');await db.tx(async q=>{await lockProject(q,id,true);await q.query('UPDATE projects SET archived_at=CASE WHEN $2::boolean THEN COALESCE(archived_at,now()) ELSE NULL END WHERE id=$1',[id,archived]);if(archived)await revokeOpen(q,'d.project_id',id);await event(q,archived?'project_archived':'project_restored',id)});return{ok:true}},
  async archiveDocument(id,archived){if(typeof archived!=='boolean')fail(400,'Invalid archive action');await db.tx(async q=>{await lockDocument(q,id,true);await q.query('UPDATE documents SET archived_at=CASE WHEN $2::boolean THEN COALESCE(archived_at,now()) ELSE NULL END WHERE id=$1',[id,archived]);if(archived)await revokeOpen(q,'d.id',id);await event(q,archived?'document_archived':'document_restored',id)});return{ok:true}},
  async deleteEmptyProject(id,confirm){if(confirm!=='DELETE EMPTY PROJECT')fail(400,'Explicit confirmation required');await db.tx(async q=>{await lockProject(q,id,true);const [d]=await q.query('SELECT id FROM documents WHERE project_id=$1 LIMIT 1',[id]);if(d)fail(409,'Only an empty project may be deleted');await q.query('DELETE FROM projects WHERE id=$1',[id]);await event(q,'empty_project_deleted',id)});return{ok:true}},
  async deleteDemoDocument(id,confirm){
   if(!demo||typeof storage.delete!=='function')fail(403,'Synthetic DEMO deletion only')
   if(confirm!=='DELETE SYNTHETIC DOCUMENT')fail(400,'Explicit confirmation required')
   await db.tx(async q=>{
    const {d}=await lockDocument(q,id,true);if(!d.archived_at)fail(409,'Archive the synthetic document first')
    const versions=await q.query('SELECT id,storage_key FROM versions WHERE document_id=$1',[id])
    const invitations=await q.query('SELECT i.id FROM invitations i JOIN versions v ON v.id=i.version_id WHERE v.document_id=$1',[id])
    const reviews=await q.query('SELECT r.id FROM reviews r JOIN invitations i ON i.id=r.invitation_id JOIN versions v ON v.id=i.version_id WHERE v.document_id=$1',[id])
    for(const r of reviews){await q.query('DELETE FROM notification_outbox WHERE review_id=$1',[r.id]);await q.query('DELETE FROM reviews WHERE id=$1',[r.id]);await q.query('DELETE FROM events WHERE entity_id=$1',[r.id])}
    for(const i of invitations){await q.query('DELETE FROM invitations WHERE id=$1',[i.id]);await q.query('DELETE FROM events WHERE entity_id=$1',[i.id])}
    for(const v of versions){await q.query('INSERT INTO demo_deletion_queue(storage_key) VALUES($1) ON CONFLICT DO NOTHING',[v.storage_key]);await q.query('DELETE FROM versions WHERE id=$1',[v.id]);await q.query('DELETE FROM events WHERE entity_id=$1',[v.id])}
    await q.query('DELETE FROM documents WHERE id=$1',[id]);await q.query('DELETE FROM events WHERE entity_id=$1',[id]);await event(q,'synthetic_document_deleted',id)
   })
   return{ok:true,pendingObjectDeletions:await drainDeletions()}
  },
  async retryDemoDeletions(){if(!demo)fail(403,'Synthetic DEMO deletion only');return{pendingObjectDeletions:await drainDeletions()}},
  async createProject(title){const id=randomUUID();await db.tx(async q=>{await q.query('INSERT INTO projects(id,title) VALUES($1,$2)',[id,safe(title)]);await event(q,'project_created',id)});return{id}},
  async upload({projectId,documentId,title,participant,bytes}){
   if(!Buffer.isBuffer(bytes)||bytes.length<8||bytes.length>10*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')fail(400,'A PDF of up to 10 MB is required')
   try{const pdf=await PDFDocument.load(bytes,{updateMetadata:false});if(!pdf.getPageCount())fail(400,'PDF is empty')}catch{fail(400,'Invalid or encrypted PDF')}
   const vid=randomUUID(), key=vid+'.pdf', digest=hash(bytes)
   return db.tx(async q=>{
    let docId=documentId?assertId(documentId):randomUUID()
    if(documentId){await lockDocument(q,docId)}
    else{await lockProject(q,projectId);await q.query('INSERT INTO documents(id,project_id,title,participant) VALUES($1,$2,$3,$4)',[docId,projectId,safe(title),safe(participant,80)])}
    const [n]=await q.query('SELECT COALESCE(MAX(version),0)+1 AS next FROM versions WHERE document_id=$1',[docId])
    await storage.put(key,bytes)
    await q.query('INSERT INTO versions(id,document_id,version,storage_key,sha256) VALUES($1,$2,$3,$4,$5)',[vid,docId,n.next,key,digest])
    await event(q,'document_version_created',vid)
    return{id:vid,documentId:docId,version:n.next,sha256:digest}
   })
  },
  async invite(versionId,method,days,publicDemo=false){
   assertId(versionId);if(!['checkbox','signature','both'].includes(method)||!Number.isInteger(days)||days<1||days>90)fail(400,'Invalid review method or expiry')
   const id=randomUUID(),raw=randomBytes(16).toString('base64url'), expiresAt=new Date(Date.now()+days*86400000).toISOString()
   await db.tx(async q=>{const [v]=await q.query('SELECT id,document_id FROM versions WHERE id=$1',[versionId]);if(!v)fail(404,'Version not found');const {p,d}=await lockDocument(q,v.document_id);await q.query('INSERT INTO invitations(id,version_id,token_hash,method,expires_at,public_demo,project_label,document_label,recipient_label,privacy_en,privacy_ms,privacy_version,template_key,declaration_en,declaration_ms,declaration_version) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)',[id,versionId,hash(raw),method,expiresAt,publicDemo===true,p.title,d.title,d.participant,p.privacy_en,p.privacy_ms,p.privacy_version,p.template_key,p.declaration_en,p.declaration_ms,p.declaration_version]);await event(q,'invitation_created',id)})
   return{id,token:raw,expiresAt,publicDemo:publicDemo===true}
  },
  async revoke(id){assertId(id);await db.tx(async q=>{const [r]=await q.query('UPDATE invitations SET revoked_at=now() WHERE id=$1 AND revoked_at IS NULL RETURNING id',[id]);if(!r)fail(404,'Invitation unavailable');await event(q,'invitation_revoked',id)});return{ok:true}},
  async inspect(raw,publicRequest=false){const {storage_key,public_demo,document_archived_at,project_archived_at, ...row}=await invitation(db,raw,false,publicRequest);return row},
  async document(raw,publicRequest=false){const row=await invitation(db,raw,false,publicRequest);if(row.review_id)fail(409,'Review already completed');const bytes=await storage.get(row.storage_key);if(hash(bytes)!==row.sha256)fail(409,'Document integrity mismatch');return bytes},
  async submit(raw,body,publicRequest=false){
   return db.tx(async q=>{
    const i=await invitation(q,raw,true,publicRequest)
    const [existing]=await q.query('SELECT id,decision,created_at FROM reviews WHERE invitation_id=$1',[i.id]);if(existing)return{id:existing.id,decision:existing.decision,submittedAt:existing.created_at,alreadySubmitted:true}
    if(body.versionId!==i.version_id||body.sha256!==i.sha256)fail(409,'Document version mismatch')
    const decision=body.decision,lang=body.language
    if(!['confirmed','corrections','declined'].includes(decision)||!['en','ms'].includes(lang))fail(400,'Invalid decision')
    const comment=typeof body.comment==='string'?body.comment.trim():''
    if(comment.length>3000||decision==='corrections'&&!comment)fail(400,'Please provide correction details (max 3000 characters)')
    let ack=false,sig=null
    if(decision==='confirmed'){
     ack=body.acknowledgement===true
     if(['checkbox','both'].includes(i.method)&&!ack)fail(400,'Acknowledgement required')
     if(['signature','both'].includes(i.method)){
      if(typeof body.signature!=='string'||body.signature.length>250000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(body.signature))fail(400,'Signature required')
      try{const bytes=Buffer.from(body.signature.split(',')[1],'base64');const test=await PDFDocument.create();const img=await test.embedPng(bytes);if(img.width>1800||img.height>800||img.width<10||img.height<10)throw Error()}catch{fail(400,'Invalid signature image')}
      sig=body.signature
     }
    }
    if(i.declaration_version&&body.declarationVersion!==i.declaration_version&&decision==='confirmed')fail(409,'Confirmation declaration version mismatch')
    const privacyAck=body.privacyAcknowledged===true
    if(privacyAck&&(!i.privacy_version||body.privacyVersion!==i.privacy_version))fail(409,'Privacy notice version mismatch')
    const id=randomUUID()
    const [review]=await q.query('INSERT INTO reviews(id,invitation_id,decision,comment,language,acknowledgement,statement_version,signature,privacy_acknowledged) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,decision,created_at AS "submittedAt"',[id,i.id,decision,comment,lang,ack,i.declaration_version||statementVersion,sig,privacyAck])
    await event(q,'review_submitted',id);if(notify)await q.query('INSERT INTO notification_outbox(id,review_id) VALUES($1,$2) ON CONFLICT(review_id) DO NOTHING',[randomUUID(),id]);return review
   })
  },
  async dashboard(){
   return {projects:await db.query('SELECT * FROM projects ORDER BY created_at DESC'),documents:await db.query(`SELECT d.id,d.project_id,d.title,d.participant,v.id AS version_id,v.version,v.sha256,v.created_at,d.archived_at FROM documents d JOIN versions v ON v.document_id=d.id ORDER BY d.created_at DESC,v.version DESC`),
    invitations:await db.query(`SELECT i.id,i.version_id,i.method,i.public_demo,i.created_at,i.expires_at,i.revoked_at,r.id AS review_id,r.decision,r.comment,r.created_at AS submitted_at FROM invitations i LEFT JOIN reviews r ON r.invitation_id=i.id ORDER BY i.created_at DESC`)}
  },
  async projectCsv(id){assertId(id);const [p]=await db.query('SELECT id FROM projects WHERE id=$1',[id]);if(!p)fail(404,'Project not found');return projectCsv(await this.dashboard(),id)},
  async projectExport(id){assertId(id);return exportProject({db,storage,svc:this,projectId:id,hash,fail})},
  async record(id){assertId(id);const [row]=await db.query(`SELECT r.*,i.method,i.id AS invitation_id,v.id AS version_id,v.version,v.sha256,d.id AS document_id,i.document_label AS title,i.recipient_label AS participant,p.id AS project_id,i.project_label AS project,i.privacy_en,i.privacy_ms,i.privacy_version,i.template_key,i.declaration_en,i.declaration_ms,i.declaration_version,e.id AS event_id FROM reviews r JOIN invitations i ON i.id=r.invitation_id JOIN versions v ON v.id=i.version_id JOIN documents d ON d.id=v.document_id JOIN projects p ON p.id=d.project_id LEFT JOIN events e ON e.entity_id=r.id AND e.event_type='review_submitted' WHERE r.id=$1`,[id]);if(!row)fail(404,'Record not found');return row},
  async report(id){
   const r=await this.record(id)
   if(r.declaration_version&&declarationVersion(r.template_key,r.declaration_en,r.declaration_ms)!==r.declaration_version)fail(409,'Declaration integrity mismatch')
   if(r.statement_version!==(r.declaration_version||statementVersion))fail(409,'Unknown confirmation statement version')
   return verificationPdf(r,{statement:r.declaration_version?r['declaration_'+r.language]:statements[r.language]})
  },
  async confirmedCopy(id){
   const r=await this.record(id)
   if(r.decision!=='confirmed')fail(409,'A confirmed review is required')
   if(r.declaration_version&&declarationVersion(r.template_key,r.declaration_en,r.declaration_ms)!==r.declaration_version)fail(409,'Declaration integrity mismatch')
   if(r.statement_version!==(r.declaration_version||statementVersion))fail(409,'Unknown confirmation statement version')
   const [version]=await db.query('SELECT storage_key,sha256 FROM versions WHERE id=$1',[r.version_id])
   if(!version)fail(404,'Document version not found')
   const originalBytes=await storage.get(version.storage_key)
   if(hash(originalBytes)!==r.sha256||version.sha256!==r.sha256)fail(409,'Document integrity mismatch')
   return verificationPdf(r,{originalBytes,statement:r.declaration_version?r['declaration_'+r.language]:statements[r.language]})
  }
 }
}

