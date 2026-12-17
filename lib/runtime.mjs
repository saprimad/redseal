import { openDatabase,openStorage } from './db.mjs'
import { service } from './core.mjs'
import { notificationConfig,createNotificationSender,deliverNotifications } from './notifications.mjs'
import path from 'node:path'
const state=globalThis[Symbol.for('redseal.runtime.v04')]??=( {shared:null,lastTestEmail:0,workerBusy:false} )
export function configuration(){
 const mode=process.env.REDSEAL_MODE
 if(!['demo','postgres'].includes(mode))throw Error('Set REDSEAL_MODE=demo (synthetic only) or postgres')
 const password=process.env.RESEARCHER_PASSWORD, secret=process.env.SESSION_SECRET
 if(!password||password.length<12||!secret||secret.length<32)throw Error('Set RESEARCHER_PASSWORD (12+ chars) and SESSION_SECRET (32+ chars)')
 const origin=process.env.REDSEAL_ORIGIN
 if(!origin||!/^https?:\/\//.test(origin)||new URL(origin).origin!==origin)throw Error('Set REDSEAL_ORIGIN to the exact application origin (no trailing slash)')
 if(mode==='postgres'&&!origin.startsWith('https://'))throw Error('Postgres mode requires HTTPS REDSEAL_ORIGIN')
 const publicOrigin=process.env.REDSEAL_PUBLIC_ORIGIN||null
 if(publicOrigin&&(mode!=='demo'||!publicOrigin.startsWith('https://')||new URL(publicOrigin).origin!==publicOrigin||publicOrigin===origin))throw Error('Public demo origin must be an independent HTTPS origin in demo mode')
 return{mode,password,secret,origin,publicOrigin,secure:origin.startsWith('https://')}
}
export function getService(){
 if(!state.shared)state.shared=(async()=>{const {mode}=configuration(),dir=process.env.REDSEAL_DATA_DIR||path.join(process.cwd(),'.redseal-data')
 const db=await openDatabase({mode,directory:path.join(dir,'db'),connectionString:process.env.DATABASE_URL})
 const storage=openStorage({mode,directory:path.join(dir,'objects'),bucket:process.env.S3_BUCKET,endpoint:process.env.S3_ENDPOINT,region:process.env.AWS_REGION})
 const config=notificationConfig(),send=config?createNotificationSender(config):null
 const svc=service(db,storage,{demo:mode==='demo',notify:!!send})
 const kick=async()=>{if(config&&!state.workerBusy){state.workerBusy=true;try{await deliverNotifications(db,send,config)}catch{/* Durable queue remains; no sensitive errors logged. */}finally{state.workerBusy=false}}}
 if(config){const timer=setInterval(()=>{void kick()},15000);timer.unref();void kick()}
 return Object.assign(svc,{
  kickNotifications:kick,
  async notificationStatus(){
   const counts=await db.query('SELECT status,count(*) AS count FROM notification_outbox GROUP BY status')
   return{enabled:!!send,counts:counts.map(r=>({status:r.status,count:Number(r.count)}))}
  },
  async testNotification(){
   if(!send)return{sent:false,reason:'SMTP is not configured for the synthetic DEMO.'}
   if(Date.now()-state.lastTestEmail<60000)return{sent:false,reason:'Wait one minute before another test.'}
   state.lastTestEmail=Date.now()
   try{await send({subject:'RedSeal DEMO — SMTP test',text:'This is a synthetic RedSeal test notification. No research data is included.'});return{sent:true}}
   catch{return{sent:false,reason:'SMTP did not confirm acceptance; check private server configuration.'}}
  }
 })})().catch(e=>{state.shared=null;throw e})
 return state.shared
}
