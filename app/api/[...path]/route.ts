import { NextRequest, NextResponse } from 'next/server'
import { configuration,getService } from '../../../lib/runtime.mjs'
import { checkPassword,signSession,validSession,HttpError } from '../../../lib/core.mjs'
export const runtime='nodejs'
export const dynamic='force-dynamic'
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers})
const failures:{time:number}[]=[]
const loginThrottle=()=>{
 const now=Date.now()
 while(failures.length&&failures[0].time<now-60000)failures.shift()
 return failures.length>=8
}
export async function POST(req:NextRequest,ctx:{params:Promise<{path:string[]}>}){
 try{
  const cfg=configuration(),action=(await ctx.params).path.join('/')
  const origin=cfg.origin,requestOrigin=req.headers.get('origin')
  const isParticipant=['participant/inspect','participant/document','participant/submit'].includes(action)
  const publicRequest=!!cfg.publicOrigin&&requestOrigin===cfg.publicOrigin
  if((requestOrigin!==origin&&!publicRequest)||(publicRequest&&!isParticipant))return json({error:'Invalid request origin'},403)
  if(Number(req.headers.get('content-length')||0)>12*1024*1024)return json({error:'Request too large'},413)
  if(action==='login'){
   if(loginThrottle())return json({error:'Too many attempts. Try again shortly.'},429)
   const data=await req.json()
   if(!checkPassword(data.password,cfg.password)){failures.push({time:Date.now()});return json({error:'Invalid credentials'},401)}
   const res=json({ok:true})
   res.cookies.set('redseal_session',signSession(cfg.secret),{httpOnly:true,sameSite:'strict',secure:cfg.secure,path:'/',maxAge:8*3600})
   return res
  }
  if(action==='logout'){const res=json({ok:true});res.cookies.delete('redseal_session');return res}
  if(!isParticipant&&!validSession(cfg.secret,req.cookies.get('redseal_session')?.value||''))return json({error:'Sign in required'},401)
  const svc=await getService()
  if(action==='upload'){
   const form=await req.formData(),file=form.get('file')
   if(!(file instanceof File)||file.size>10*1024*1024)return json({error:'A PDF of up to 10 MB is required'},400)
   return json(await svc.upload({projectId:form.get('projectId'),documentId:form.get('documentId')||null,title:form.get('title'),participant:form.get('participant'),bytes:Buffer.from(await file.arrayBuffer())}))
  }
  const data=await req.json()
  switch(action){
   case 'dashboard':return json({...await svc.dashboard(),publicLinkEnabled:!!cfg.publicOrigin,demoDeletionEnabled:cfg.mode==='demo',notifications:await svc.notificationStatus()})
   case 'project':return json(await svc.createProject(data.title))
   case 'project/csv':return new Response(new Uint8Array(await svc.projectCsv(data.id)),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="redseal-status.csv"'}})
   case 'project/export':return new Response(new Uint8Array(await svc.projectExport(data.id)),{headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="redseal-project.zip"'}})
   case 'project/template':return json(await svc.setTemplate(data.id,data.key,data.en,data.ms))
   case 'project/privacy-notice':return json(await svc.setPrivacyNotice(data.id,data.en,data.ms))
   case 'project/rename':return json(await svc.renameProject(data.id,data.title))
   case 'document/rename':return json(await svc.renameDocument(data.id,data.title))
   case 'project/archive':return json(await svc.archiveProject(data.id,data.archived))
   case 'document/archive':return json(await svc.archiveDocument(data.id,data.archived))
   case 'project/delete-empty':return json(await svc.deleteEmptyProject(data.id,data.confirm))
   case 'document/delete-demo':return json(await svc.deleteDemoDocument(data.id,data.confirm))
   case 'document/retry-demo-deletion':return json(await svc.retryDemoDeletions())
   case 'notifications/test':return json(await svc.testNotification())
   case 'notifications/status':return json(await svc.notificationStatus())
   case 'invite':{if(data.publicDemo===true&&!cfg.publicOrigin)return json({error:'Public demo unavailable'},400);const result=await svc.invite(data.versionId,data.method,data.days,data.publicDemo===true);return json({...result,reviewOrigin:result.publicDemo?cfg.publicOrigin:cfg.origin})}
   case 'revoke':return json(await svc.revoke(data.id))
   case 'participant/inspect':return json(await svc.inspect(data.token,publicRequest))
   case 'participant/document':return new Response(new Uint8Array(await svc.document(data.token,publicRequest)),{headers:{...headers,'Content-Type':'application/pdf'}})
   case 'participant/submit':{const result=await svc.submit(data.token,data,publicRequest);void svc.kickNotifications();return json(result)}
   case 'record/json':return json(await svc.record(data.id))
   case 'record/confirmed-copy':return new Response(new Uint8Array(await svc.confirmedCopy(data.id)),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="redseal-confirmed-document.pdf"'}})
   case 'record/pdf':return new Response(new Uint8Array(await svc.report(data.id)),{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="redseal-verification.pdf"'}})
   default:return json({error:'Not found'},404)
  }
 }catch(err:any){
  if(err instanceof HttpError)return json({error:err.message},err.status)
  if(err instanceof SyntaxError)return json({error:'Invalid request'},400)
  console.error('RedSeal request failed:',err?.name||'Error')
  return json({error:'Service unavailable. Check configuration or retry.'},500)
 }
}

