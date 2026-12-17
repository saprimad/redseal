import { openDatabase,openStorage } from './db.mjs'
import { service } from './core.mjs'
import path from 'node:path'
let shared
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
 if(!shared)shared=(async()=>{const {mode}=configuration(),dir=process.env.REDSEAL_DATA_DIR||path.join(process.cwd(),'.redseal-data')
 const db=await openDatabase({mode,directory:path.join(dir,'db'),connectionString:process.env.DATABASE_URL})
 const storage=openStorage({mode,directory:path.join(dir,'objects'),bucket:process.env.S3_BUCKET,endpoint:process.env.S3_ENDPOINT,region:process.env.AWS_REGION})
 return service(db,storage)})()
 return shared
}
