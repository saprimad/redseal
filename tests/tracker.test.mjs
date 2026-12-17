import test from 'node:test'
import assert from 'node:assert/strict'
import {trackerRows,filterTracker,trackerCounts,invitationStatus} from '../lib/tracker.mjs'
const now=Date.parse('2026-12-17T00:00:00Z')
const projects=[{id:'p',title:'Synthetic research'},{id:'q',title:'Fictional review'}]
const documents=[
 {id:'d',project_id:'p',participant:'P001',title:'Draft A',version:1,version_id:'a'},
 {id:'d',project_id:'p',participant:'P001',title:'Draft A',version:2,version_id:'b'},
 {id:'e',project_id:'p',participant:'P001',title:'Draft B',version:1,version_id:'c'},
 {id:'f',project_id:'q',participant:'P001',title:'Draft C',version:1,version_id:'d'}]
const invitations=[
 {id:'old',version_id:'a',decision:'confirmed',created_at:'2026-12-01'},
 {id:'recent',version_id:'b',decision:'corrections',created_at:'2026-12-15',submitted_at:'2026-12-16'},
 {id:'earlier',version_id:'b',decision:'confirmed',created_at:'2026-12-12'},
 {id:'expired',version_id:'c',expires_at:'2026-12-16',created_at:'2026-12-01'}]
test('tracks only newest assignment versions and newest invitation',()=>{
 const rows=trackerRows({projects,documents,invitations},now)
 assert.equal(rows.length,3)
 assert.equal(rows.find(r=>r.documentId==='d').status,'corrections')
 assert.equal(rows.find(r=>r.documentId==='e').status,'expired')
 assert.equal(rows.find(r=>r.documentId==='f').status,'not_invited')
 assert.equal(rows.find(r=>r.documentId==='d').version,2)
 const counts=trackerCounts(rows)
 assert.equal(counts.recipients,2)
 assert.equal(counts.completed,1)
 assert.equal(counts.confirmed,0)
 assert.equal(counts.corrections,1)
})
test('project, text, and status filters combine',()=>{
 const rows=trackerRows({projects,documents,invitations},now)
 assert.equal(filterTracker(rows,{project:'p',search:'P001',status:'corrections'}).length,1)
 assert.equal(filterTracker(rows,{search:'draft c'}).length,1)
 assert.equal(filterTracker(rows,{search:'missing'}).length,0)
})
test('recorded decision is distinct from revoked, expired and active invitation',()=>{
 assert.equal(invitationStatus({decision:'declined',revoked_at:'2026-12-16'},now),'declined')
 assert.equal(invitationStatus({revoked_at:'2026-12-16',expires_at:'2026-12-18'},now),'revoked')
 assert.equal(invitationStatus({expires_at:'2026-12-18'},now),'pending')
 assert.equal(invitationStatus({expires_at:'2026-12-17'},now),'expired')
 assert.equal(invitationStatus(null,now),'not_invited')
})
