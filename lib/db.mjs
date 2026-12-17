import { PGlite } from '@electric-sql/pglite'
import pg from 'pg'
import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'

const schema = `
CREATE TABLE IF NOT EXISTS projects(id text PRIMARY KEY, title text NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS documents(id text PRIMARY KEY, project_id text REFERENCES projects(id) NOT NULL, title text NOT NULL, participant text NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS versions(id text PRIMARY KEY, document_id text REFERENCES documents(id) NOT NULL, version integer NOT NULL, storage_key text NOT NULL UNIQUE, sha256 text NOT NULL, created_at timestamptz DEFAULT now(), UNIQUE(document_id,version));
CREATE TABLE IF NOT EXISTS invitations(id text PRIMARY KEY, version_id text REFERENCES versions(id) NOT NULL, token_hash text NOT NULL UNIQUE, method text NOT NULL CHECK(method IN ('checkbox','signature','both')), expires_at timestamptz NOT NULL, revoked_at timestamptz, created_at timestamptz DEFAULT now());
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS public_demo boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS reviews(id text PRIMARY KEY, invitation_id text UNIQUE REFERENCES invitations(id) NOT NULL, decision text NOT NULL CHECK(decision IN ('confirmed','corrections','declined')), comment text NOT NULL DEFAULT '', language text NOT NULL CHECK(language IN ('en','ms')), acknowledgement boolean NOT NULL, statement_version text NOT NULL, signature text, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS events(id text PRIMARY KEY, event_type text NOT NULL, entity_id text NOT NULL, created_at timestamptz DEFAULT now());
ALTER TABLE projects ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS project_label text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS document_label text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS recipient_label text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS template_key text DEFAULT 'research';
ALTER TABLE projects ADD COLUMN IF NOT EXISTS declaration_en text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS declaration_ms text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS declaration_version text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS template_key text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS declaration_en text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS declaration_ms text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS declaration_version text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS privacy_en text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS privacy_ms text;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS privacy_version text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS privacy_en text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS privacy_ms text;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS privacy_version text;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS privacy_acknowledged boolean NOT NULL DEFAULT false;
UPDATE invitations i SET project_label=p.title,document_label=d.title,recipient_label=d.participant FROM versions v JOIN documents d ON d.id=v.document_id JOIN projects p ON p.id=d.project_id WHERE i.version_id=v.id AND i.project_label IS NULL;
CREATE TABLE IF NOT EXISTS demo_deletion_queue(storage_key text PRIMARY KEY, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS notification_outbox(id text PRIMARY KEY, review_id text UNIQUE REFERENCES reviews(id) NOT NULL, status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','sending','sent','failed','needs_review')), attempts integer NOT NULL DEFAULT 0, next_attempt timestamptz DEFAULT now(), claimed_at timestamptz, delivered_at timestamptz, created_at timestamptz DEFAULT now());
`;
export async function openDatabase({ mode, directory, connectionString }) {
  if (mode === 'demo') {
    if(directory)await mkdir(directory,{recursive:true,mode:0o700})
    const client = new PGlite(directory)
    await client.exec(schema)
    return { query: async(s,p=[]) => (await client.query(s,p)).rows, tx: async(fn)=>client.transaction(async t=>fn({query:async(s,p=[]) => (await t.query(s,p)).rows})), close:()=>client.close() }
  }
  if (mode !== 'postgres' || !connectionString) throw new Error('Specify REDSEAL_MODE=demo or postgres with DATABASE_URL')
  const pool = new pg.Pool({connectionString})
  await pool.query(schema)
  return { query:async(s,p=[]) => (await pool.query(s,p)).rows, tx:async(fn)=>{ const c=await pool.connect(); try{await c.query('BEGIN');const result=await fn({query:async(s,p=[]) => (await c.query(s,p)).rows});await c.query('COMMIT');return result}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()} },close:()=>pool.end() }
}
export function openStorage({ mode, directory, bucket, endpoint, region='us-east-1' }) {
  if(mode==='demo') return {
    put: async(key,bytes)=>{await mkdir(directory,{recursive:true,mode:0o700});await writeFile(path.join(directory,key),bytes,{flag:'wx',mode:0o600})},
    get: async key=>readFile(path.join(directory,key)),
    // Only the synthetic-demo deletion workflow can invoke this.
    delete: async key=>{if(!/^[a-f0-9-]{36}\.pdf$/.test(key))throw Error('Invalid demo object key');try{await unlink(path.join(directory,key))}catch(e){if(e.code!=='ENOENT')throw e}}
  }
  if(!bucket) throw new Error('S3_BUCKET is required')
  const s3=new S3Client({region,endpoint,forcePathStyle:!!endpoint})
  return {put:async(key,bytes)=>{await s3.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:bytes,ContentType:'application/pdf',IfNoneMatch:'*'}))},
    get:async key=>Buffer.from(await (await s3.send(new GetObjectCommand({Bucket:bucket,Key:key}))).Body.transformToByteArray())}
}

