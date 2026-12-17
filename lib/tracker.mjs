/** One row per assigned document, reflecting the newest version's newest invitation.
 * Earlier versions and invitation decisions remain available in the document history.
 */
export const trackerStatuses=['not_invited','pending','confirmed','corrections','declined','expired','revoked']
const time=x=>Date.parse(x||'')||0
const compareInvitations=(a,b)=>time(b.created_at)-time(a.created_at)||String(b.id).localeCompare(String(a.id))
export function invitationStatus(invitation,now=Date.now()){
 if(!invitation)return 'not_invited'
 if(['confirmed','corrections','declined'].includes(invitation.decision))return invitation.decision
 if(invitation.revoked_at)return 'revoked'
 if(time(invitation.expires_at)<=now)return 'expired'
 return 'pending'
}
export function trackerRows(data,now=Date.now()){
 const projects=new Map(data.projects.map(p=>[p.id,p])), latest=new Map(), invites=new Map()
 for(const d of data.documents){const current=latest.get(d.id);if(!current||Number(d.version)>Number(current.version))latest.set(d.id,d)}
 for(const i of data.invitations){const current=invites.get(i.version_id);if(!current||compareInvitations(i,current)<0)invites.set(i.version_id,i)}
 return Array.from(latest.values(),d=>{
  const i=invites.get(d.version_id)
  return {documentId:d.id,versionId:d.version_id,projectId:d.project_id,project:projects.get(d.project_id)?.title||'',archived:!!(d.archived_at||projects.get(d.project_id)?.archived_at),participant:d.participant,title:d.title,version:d.version,status:invitationStatus(i,now),invitedAt:i?.created_at||null,submittedAt:i?.submitted_at||null}
 }).sort((a,b)=>a.project.localeCompare(b.project)||String(a.participant).localeCompare(String(b.participant),undefined,{numeric:true})||a.title.localeCompare(b.title))
}
export function filterTracker(rows,{project='',search='',status='',includeArchived=false}={}){
 const term=search.trim().toLocaleLowerCase()
 return rows.filter(r=>(includeArchived||!r.archived)&&(!project||r.projectId===project)&&(!status||r.status===status)&&(!term||[r.project,r.participant,r.title,String(r.version)].some(v=>String(v).toLocaleLowerCase().includes(term))))
}
export function trackerCounts(rows){
 const counts=Object.fromEntries(trackerStatuses.map(s=>[s,0]))
 for(const row of rows)counts[row.status]++
 return {total:rows.length,recipients:new Set(rows.map(r=>JSON.stringify([r.projectId,r.participant]))).size,completed:counts.confirmed+counts.corrections+counts.declined,...counts}
}
