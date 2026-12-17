import {zipSync,strToU8} from 'fflate'
import {trackerRows} from './tracker.mjs'

const csvCell=value=>{
 let s=String(value??'')
 if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'
}
export function projectCsv(dashboard,projectId){
 const rows=trackerRows(dashboard).filter(r=>r.projectId===projectId)
 const header=['Participant ID','Document ID','Document title','Latest version','Project','Archived','Status','Invitation sent','Response recorded']
 const lines=rows.map(r=>[r.participant,r.documentId,r.title,r.version,r.project,r.archived?'Yes':'No',r.status,r.invitedAt?new Date(r.invitedAt).toISOString():'',r.submittedAt?new Date(r.submittedAt).toISOString():''])
 return Buffer.from('\uFEFF'+[header,...lines].map(row=>row.map(csvCell).join(',')).join('\r\n'),'utf8')
}
export async function exportProject({db,storage,svc,projectId,hash,fail}){
 const [project]=await db.query('SELECT id,title FROM projects WHERE id=$1',[projectId]);if(!project)fail(404,'Project not found')
 const docs=await db.query('SELECT d.id,v.id AS version_id,v.version,v.storage_key,v.sha256 FROM documents d JOIN versions v ON v.document_id=d.id WHERE d.project_id=$1 ORDER BY d.id,v.version',[projectId])
 const reviews=await db.query('SELECT r.id,r.decision,v.id AS version_id,v.document_id FROM reviews r JOIN invitations i ON i.id=r.invitation_id JOIN versions v ON v.id=i.version_id JOIN documents d ON d.id=v.document_id WHERE d.project_id=$1',[projectId])
 if(docs.length>250||reviews.length>500)fail(413,'Project exceeds export item limit; export individual records')
 const entries=Object.create(null);let size=0
 const add=(name,bytes)=>{const data=typeof bytes==='string'?strToU8(bytes):new Uint8Array(bytes);size+=data.length;if(size>64*1024*1024)fail(413,'Project exceeds 64 MiB export limit; export individual records');entries[name]=data}
 add('Participant_Status.csv',projectCsv(await svc.dashboard(),projectId))
 for(const d of docs){const bytes=await storage.get(d.storage_key);if(!bytes||hash(bytes)!==d.sha256)fail(409,'Document integrity mismatch; project export cancelled');add('documents/'+d.id+'/'+d.version_id+'/Original.pdf',bytes)}
 for(const review of reviews){
  const record=await svc.record(review.id)
  if(record.project_id!==projectId||record.version_id!==review.version_id)fail(409,'Project changed during export')
  const folder='documents/'+review.document_id+'/'+review.version_id+'/reviews/'+review.id+'/'
  add(folder+'Verification_Record.pdf',await svc.report(review.id))
  add(folder+'Audit_Record.json',JSON.stringify(record,null,2))
  if(review.decision==='confirmed')add(folder+'Confirmed.pdf',await svc.confirmedCopy(review.id))
 }
 const events=await db.query(`SELECT e.id,e.event_type,e.entity_id,e.created_at FROM events e WHERE e.entity_id=$1 OR e.entity_id IN (SELECT id FROM documents WHERE project_id=$1) OR e.entity_id IN (SELECT v.id FROM versions v JOIN documents d ON d.id=v.document_id WHERE d.project_id=$1) OR e.entity_id IN (SELECT i.id FROM invitations i JOIN versions v ON v.id=i.version_id JOIN documents d ON d.id=v.document_id WHERE d.project_id=$1) OR e.entity_id IN (SELECT r.id FROM reviews r JOIN invitations i ON i.id=r.invitation_id JOIN versions v ON v.id=i.version_id JOIN documents d ON d.id=v.document_id WHERE d.project_id=$1) ORDER BY e.created_at`,[projectId])
 add('Project_Audit_History.json',JSON.stringify(events,null,2))
 add('MANIFEST.json',JSON.stringify({project,exportedAt:new Date().toISOString(),documents:docs.length,reviews:reviews.length,notes:'UUID filenames avoid unsafe identifiers. See Participant_Status.csv for current assignments. Verification data is confidential and must be handled according to the project policy.'},null,2))
 return Buffer.from(zipSync(entries,{level:0}))
}
