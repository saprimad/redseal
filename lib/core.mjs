import { randomBytes, randomUUID, createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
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
export function service(db,storage){
 const event=(q,type,id)=>q.query('INSERT INTO events(id,event_type,entity_id) VALUES($1,$2,$3)',[randomUUID(),type,id])
 const invitation=async(q,raw,lock=false)=>{
  if(typeof raw!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(raw))fail(404,'Invitation not found')
  const [row]=await q.query(`SELECT i.id,i.method,i.expires_at,i.revoked_at,v.id AS version_id,v.version,v.sha256,v.storage_key,d.title,d.participant,p.title AS project,
    r.id AS review_id,r.decision,r.created_at AS submitted_at FROM invitations i JOIN versions v ON v.id=i.version_id JOIN documents d ON d.id=v.document_id JOIN projects p ON p.id=d.project_id LEFT JOIN reviews r ON r.invitation_id=i.id WHERE token_hash=$1 ${lock?'FOR UPDATE OF i':''}`,[hash(raw)])
  if(!row)fail(404,'Invitation not found')
  if(row.revoked_at||new Date(row.expires_at).getTime()<=Date.now())fail(410,'Invitation expired or revoked')
  return row
 }
 return {
  async createProject(title){const id=randomUUID();await db.tx(async q=>{await q.query('INSERT INTO projects(id,title) VALUES($1,$2)',[id,safe(title)]);await event(q,'project_created',id)});return{id}},
  async upload({projectId,documentId,title,participant,bytes}){
   if(!Buffer.isBuffer(bytes)||bytes.length<8||bytes.length>10*1024*1024||bytes.subarray(0,5).toString()!=='%PDF-')fail(400,'A PDF of up to 10 MB is required')
   try{const pdf=await PDFDocument.load(bytes,{updateMetadata:false});if(!pdf.getPageCount())fail(400,'PDF is empty')}catch{fail(400,'Invalid or encrypted PDF')}
   const vid=randomUUID(), key=vid+'.pdf', digest=hash(bytes)
   return db.tx(async q=>{
    let docId=documentId?assertId(documentId):randomUUID()
    if(documentId){const [doc]=await q.query('SELECT id FROM documents WHERE id=$1 FOR UPDATE',[docId]);if(!doc)fail(404,'Document not found')}
    else{assertId(projectId);const [p]=await q.query('SELECT id FROM projects WHERE id=$1',[projectId]);if(!p)fail(404,'Project not found');await q.query('INSERT INTO documents(id,project_id,title,participant) VALUES($1,$2,$3,$4)',[docId,projectId,safe(title),safe(participant,80)])}
    const [n]=await q.query('SELECT COALESCE(MAX(version),0)+1 AS next FROM versions WHERE document_id=$1',[docId])
    await storage.put(key,bytes)
    await q.query('INSERT INTO versions(id,document_id,version,storage_key,sha256) VALUES($1,$2,$3,$4,$5)',[vid,docId,n.next,key,digest])
    await event(q,'document_version_created',vid)
    return{id:vid,documentId:docId,version:n.next,sha256:digest}
   })
  },
  async invite(versionId,method,days){
   assertId(versionId);if(!['checkbox','signature','both'].includes(method)||!Number.isInteger(days)||days<1||days>90)fail(400,'Invalid review method or expiry')
   const id=randomUUID(),raw=token(), expiresAt=new Date(Date.now()+days*86400000).toISOString()
   await db.tx(async q=>{const [v]=await q.query('SELECT id FROM versions WHERE id=$1 FOR UPDATE',[versionId]);if(!v)fail(404,'Version not found');await q.query('INSERT INTO invitations(id,version_id,token_hash,method,expires_at) VALUES($1,$2,$3,$4,$5)',[id,versionId,hash(raw),method,expiresAt]);await event(q,'invitation_created',id)})
   return{id,token:raw,expiresAt}
  },
  async revoke(id){assertId(id);await db.tx(async q=>{const [r]=await q.query('UPDATE invitations SET revoked_at=now() WHERE id=$1 AND revoked_at IS NULL RETURNING id',[id]);if(!r)fail(404,'Invitation unavailable');await event(q,'invitation_revoked',id)});return{ok:true}},
  async inspect(raw){const {storage_key, ...row}=await invitation(db,raw);return row},
  async document(raw){const row=await invitation(db,raw);if(row.review_id)fail(409,'Review already completed');const bytes=await storage.get(row.storage_key);if(hash(bytes)!==row.sha256)fail(409,'Document integrity mismatch');return bytes},
  async submit(raw,body){
   return db.tx(async q=>{
    const i=await invitation(q,raw,true)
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
    const id=randomUUID()
    const [review]=await q.query('INSERT INTO reviews(id,invitation_id,decision,comment,language,acknowledgement,statement_version,signature) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,decision,created_at AS "submittedAt"',[id,i.id,decision,comment,lang,ack,statementVersion,sig])
    await event(q,'review_submitted',id);return review
   })
  },
  async dashboard(){
   return {projects:await db.query('SELECT * FROM projects ORDER BY created_at DESC'),documents:await db.query(`SELECT d.id,d.project_id,d.title,d.participant,v.id AS version_id,v.version,v.sha256,v.created_at FROM documents d JOIN versions v ON v.document_id=d.id ORDER BY d.created_at DESC,v.version DESC`),
    invitations:await db.query(`SELECT i.id,i.version_id,i.method,i.created_at,i.expires_at,i.revoked_at,r.id AS review_id,r.decision,r.comment,r.created_at AS submitted_at FROM invitations i LEFT JOIN reviews r ON r.invitation_id=i.id ORDER BY i.created_at DESC`)}
  },
  async record(id){assertId(id);const [row]=await db.query(`SELECT r.*,i.method,i.id AS invitation_id,v.id AS version_id,v.version,v.sha256,d.id AS document_id,d.title,d.participant,p.id AS project_id,p.title AS project,e.id AS event_id FROM reviews r JOIN invitations i ON i.id=r.invitation_id JOIN versions v ON v.id=i.version_id JOIN documents d ON d.id=v.document_id JOIN projects p ON p.id=d.project_id LEFT JOIN events e ON e.entity_id=r.id AND e.event_type='review_submitted' WHERE r.id=$1`,[id]);if(!row)fail(404,'Record not found');return row},
  async report(id){
   const r=await this.record(id),pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);let page,y
   const newPage=()=>{page=pdf.addPage([595.28,841.89]);y=790}
   let substituted=false
   const printable=s=>String(s??'').replace(/[^\x20-\x7e\n]/g,c=>{substituted=true;return '?'})
   const line=(value,{strong=false,size=11}={})=>{let remaining=printable(value);const f=strong?bold:font;for(const paragraph of remaining.split('\n')){let text='';for(const word of paragraph.split(' ')){if(f.widthOfTextAtSize((text+' '+word).trim(),size)>495&&text){if(y<55)newPage();page.drawText(text,{x:50,y,font:f,size});y-=size+5;text=word}else{text=(text+' '+word).trim()}while(f.widthOfTextAtSize(text,size)>495){let n=1;while(n<text.length&&f.widthOfTextAtSize(text.slice(0,n+1),size)<=495)n++;if(y<55)newPage();page.drawText(text.slice(0,n),{x:50,y,font:f,size});y-=size+5;text=text.slice(n)}}if(y<55)newPage();page.drawText(text,{x:50,y,font:f,size});y-=size+5}y-=5}
   newPage();line('RedSeal',{strong:true,size:24});line('Research document verification record',{strong:true,size:16});y-=12
   for(const [k,v] of Object.entries({Project:r.project,'Project ID':r.project_id,Participant:r.participant,Document:r.title,'Document ID':r.document_id,'Version ID':r.version_id,Version:r.version,'SHA-256':r.sha256,Decision:r.decision,Method:r.method,'Submitted (UTC)':new Date(r.created_at).toISOString(),'Review ID':r.id,'Audit event':r.event_id,Language:r.language,Acknowledged:r.acknowledgement,'Statement version':r.statement_version,Statement:r.decision==='confirmed'?statements[r.language]:'Not confirmed',Comments:r.comment||'None'})){line(k,{strong:true});line(v)}
   if(r.signature){if(y<160)newPage();line('Drawn electronic signature',{strong:true});const img=await pdf.embedPng(Buffer.from(r.signature.split(',')[1],'base64'));const scale=Math.min(320/img.width,100/img.height);page.drawImage(img,{x:50,y:y-img.height*scale,width:img.width*scale,height:img.height*scale});y-=img.height*scale+20}
   if(substituted)line('Some characters could not be displayed in this PDF. The JSON record retains the original text.')
   line('This record documents a submitted review decision; it does not independently establish identity, legal signature status or scientific validity.')
   return Buffer.from(await pdf.save())
  }
 }
}
