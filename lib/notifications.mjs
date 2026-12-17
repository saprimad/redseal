import nodemailer from 'nodemailer'

// A single explicitly configured recipient; DEMO remains synthetic-only.
const validEmail=x=>typeof x==='string'&&/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(x)
export function notificationConfig(env=process.env){
 if(env.REDSEAL_MODE!=='demo'||!env.REDSEAL_NOTIFICATION_TO)return null
 const to=env.REDSEAL_NOTIFICATION_TO,from=env.REDSEAL_SMTP_FROM,host=env.REDSEAL_SMTP_HOST,port=Number(env.REDSEAL_SMTP_PORT||587)
 if(!validEmail(to)||!validEmail(from)||!host||!/^[a-zA-Z0-9.-]+$/.test(host)||![465,587].includes(port)||!env.REDSEAL_SMTP_USER||!env.REDSEAL_SMTP_PASSWORD)return null
 return{to,from,host,port,user:env.REDSEAL_SMTP_USER,password:env.REDSEAL_SMTP_PASSWORD,origin:env.REDSEAL_ORIGIN}
}
export function createNotificationSender(config){
 const transport=nodemailer.createTransport({host:config.host,port:config.port,secure:config.port===465,requireTLS:config.port===587,auth:{user:config.user,pass:config.password},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000})
 return async message=>{
  const result=await transport.sendMail({from:config.from,to:config.to,...message})
  if(!result.accepted?.length){const err=Error('SMTP did not accept recipient');err.code='EENVELOPE';throw err}
 }
}
export function verificationEmail(row,origin,from){
 const fromDomain=from.split('@').at(-1)
 return{messageId:'<redseal-'+row.id+'@'+fromDomain+'>',subject:'RedSeal DEMO — review response recorded',text:[
  'Synthetic DEMO only; do not include real research material.',
  'Project: '+row.project_label,
  'Recipient ID: '+row.recipient_label,
  'Document version: '+row.version,
  'Decision: '+row.decision,
  'Submitted (UTC): '+new Date(row.submitted_at).toISOString(),
  'Researcher dashboard: '+origin,
  'This notification contains no document, signature or participant review link.'
 ].join('\n')}
}
// A crash after SMTP acceptance cannot safely be automatically replayed.
export async function deliverNotifications(db,send,config){
 await db.query("UPDATE notification_outbox SET status='needs_review' WHERE status='sending' AND claimed_at<now()-interval '5 minutes'")
 const job=await db.tx(async q=>{
  const [row]=await q.query(`SELECT o.id,r.decision,r.created_at AS submitted_at,i.project_label,i.recipient_label,v.version,o.attempts FROM notification_outbox o JOIN reviews r ON r.id=o.review_id JOIN invitations i ON i.id=r.invitation_id JOIN versions v ON v.id=i.version_id WHERE o.status='queued' AND o.next_attempt<=now() ORDER BY o.created_at LIMIT 1 FOR UPDATE OF o SKIP LOCKED`)
  if(!row)return null
  await q.query("UPDATE notification_outbox SET status='sending',attempts=attempts+1,claimed_at=now() WHERE id=$1",[row.id])
  return row
 })
 if(!job)return false
 try{
  await send(verificationEmail(job,config.origin,config.from))
  await db.query("UPDATE notification_outbox SET status='sent',delivered_at=now() WHERE id=$1 AND status='sending'",[job.id])
 }catch(e){
  // Only an explicit transient server refusal is retried. Ambiguous outcomes require review.
  const response=Number(e?.responseCode)
  const rejected=response>=400&&response<500
  const permanent=response>=500&&response<600||['EAUTH','EENVELOPE'].includes(e?.code)
  if(rejected&&job.attempts+1<3)await db.query("UPDATE notification_outbox SET status='queued',next_attempt=now()+interval '2 minutes' WHERE id=$1 AND status='sending'",[job.id])
  else await db.query("UPDATE notification_outbox SET status=$2 WHERE id=$1 AND status='sending'",[job.id,permanent||rejected?'failed':'needs_review'])
 }
 return true
}
