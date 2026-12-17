import {templates} from './template-labels.mjs'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

const W=595.28,H=841.89,M=42,RIGHT=W-M,WIDTH=W-2*M
const red=rgb(.64,.12,.22),ink=rgb(.13,.13,.16),muted=rgb(.34,.35,.39),line=rgb(.88,.86,.87),pale=rgb(.98,.96,.96),green=rgb(.05,.39,.23),greenPale=rgb(.92,.97,.94)
const languages={
 en:{
  record:'Review verification record',copy:'Document confirmation',continuation:'Continued',project:'Project',participant:'Participant ID',document:'Document',version:'Document version',submitted:'Date and time (MYT)',utc:'Submitted (UTC)',decision:'Decision',confirmed:'Confirmed',corrections:'Corrections requested',declined:'Confirmation declined',stamp:'Electronically confirmed using RedSeal',statement:'Participant declaration',notConfirmed:'No confirmation declaration was made.',signature:'Drawn electronic signature',noSignature:'No drawn signature was required or recorded.',comments:'Comments',none:'None',technical:'Verification details',reviewId:'Review ID',projectId:'Project ID',documentId:'Document ID',versionId:'Version ID',invitationId:'Invitation ID',audit:'Audit event ID',hash:'SHA-256 of original PDF',method:'Method',checkbox:'Acknowledgement',signatureMethod:'Drawn signature',both:'Acknowledgement + drawn signature',language:'Language',ack:'Acknowledged',yes:'Yes',no:'No',statementVersion:'Statement version',characters:'Some PDF characters could not be displayed; exact text is retained in the JSON record.',derived:'Derived copy: original document pages followed by a confirmation record. The original file is unchanged.',disclaimer:'This record documents a submitted review decision. It does not independently establish identity, legal signature status or scientific validity.',page:'Verification page'
 },
 ms:{
  record:'Rekod pengesahan semakan',copy:'Pengesahan dokumen',continuation:'Sambungan',project:'Projek',participant:'ID peserta',document:'Dokumen',version:'Versi dokumen',submitted:'Tarikh dan masa (MYT)',utc:'Dihantar (UTC)',decision:'Keputusan',confirmed:'Disahkan',corrections:'Pembetulan diminta',declined:'Pengesahan ditolak',stamp:'Disahkan secara elektronik menggunakan RedSeal',statement:'Perakuan peserta',notConfirmed:'Tiada perakuan pengesahan dibuat.',signature:'Tandatangan elektronik pada skrin',noSignature:'Tandatangan pada skrin tidak diperlukan atau tidak direkodkan.',comments:'Komen',none:'Tiada',technical:'Butiran pengesahan',reviewId:'ID semakan',projectId:'ID projek',documentId:'ID dokumen',versionId:'ID versi',invitationId:'ID jemputan',audit:'ID peristiwa audit',hash:'SHA-256 PDF asal',method:'Kaedah',checkbox:'Perakuan',signatureMethod:'Tandatangan pada skrin',both:'Perakuan + tandatangan pada skrin',language:'Bahasa',ack:'Diperakui',yes:'Ya',no:'Tidak',statementVersion:'Versi perakuan',characters:'Sesetengah aksara tidak dapat dipaparkan; teks tepat disimpan dalam rekod JSON.',derived:'Salinan terbitan: halaman dokumen asal diikuti rekod pengesahan. Fail asal tidak diubah.',disclaimer:'Rekod ini mendokumenkan keputusan semakan yang dihantar. Ia tidak mengesahkan identiti, status undang-undang tandatangan atau kesahan saintifik secara bebas.',page:'Halaman pengesahan'
 }
}
const methodLabel=(t,m)=>m==='signature'?t.signatureMethod:t[m]||m

// Appends an independently labelled verification page (or pages for long comments).
// Never draw on original content or label the output as a certificate-backed signature.
export async function verificationPdf(record,{originalBytes=null,statement}) {
 const r=record,t=languages[r.language]||languages.en,confirmed=r.decision==='confirmed'
 const pdf=originalBytes?await PDFDocument.load(originalBytes,{updateMetadata:false}):await PDFDocument.create()
 const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const added=[];let page,y,substituted=false
 function clean(value){
  return Array.from(String(value??'')).map(c=>{
   if(c==='\n')return c
   if(c==='\r'||c==='\t')return ' '
   if(c.codePointAt(0)<32||c.codePointAt(0)===127){substituted=true;return '?'}
   try{font.encodeText(c);return c}catch{substituted=true;return '?'}
  }).join('')
 }
 function wrap(value,f,size,width){
  const lines=[]
  for(const para of clean(value).split('\n')){
   let current=''
   for(const token of para.split(/ +/)){
    const candidate=(current?current+' ':'')+token
    if(f.widthOfTextAtSize(candidate,size)<=width){current=candidate;continue}
    if(current){lines.push(current);current=''}
    for(const c of token){if(current&&f.widthOfTextAtSize(current+c,size)>width){lines.push(current);current=''}current+=c}
   }
   lines.push(current)
  }
  return lines.length?lines:['']
 }
 function newPage(){
  page=pdf.addPage([W,H]);added.push(page)
  page.drawRectangle({x:0,y:H-10,width:W,height:10,color:red})
  page.drawRectangle({x:M,y:H-66,width:27,height:27,color:red})
  page.drawLine({start:{x:M+6,y:H-52},end:{x:M+11,y:H-57},thickness:2,color:rgb(1,1,1)})
  page.drawLine({start:{x:M+11,y:H-57},end:{x:M+21,y:H-46},thickness:2,color:rgb(1,1,1)})
  page.drawText('RedSeal',{x:M+36,y:H-60,size:23,font:bold,color:red})
  page.drawText(added.length===1?(originalBytes?t.copy:t.record):t.continuation,{x:RIGHT-300,y:H-84,size:13,font:bold,color:ink})
  page.drawLine({start:{x:M,y:H-94},end:{x:RIGHT,y:H-94},thickness:.7,color:line})
  y=H-115
 }
 const reserve=h=>{if(y-h<55)newPage()}
 function body(value,{size=10.5,f=font,color=ink,width=WIDTH,x=M,leading=size+3}={}){
  for(const text of wrap(value,f,size,width)){reserve(leading);page.drawText(text,{x,y:y-size,font:f,size,color});y-=leading}
 }
 function rule(){reserve(8);page.drawLine({start:{x:M,y:y-4},end:{x:RIGHT,y:y-4},thickness:.6,color:line});y-=12}
 function section(label){reserve(33);y-=4;body(label,{size:11.5,f:bold,color:red});y-=3}
 function field(label,value,{compact=false}={}){
  const size=compact?8.5:10.5,leading=compact?11:14,lw=compact?138:150
  const labels=wrap(label,bold,size,lw-10),values=wrap(value,font,size,WIDTH-lw)
  const rows=Math.max(labels.length,values.length)
  for(let i=0;i<rows;i++){
   reserve(leading)
   if(labels[i]!==undefined)page.drawText(labels[i],{x:M,y:y-size,size,font:bold,color:muted})
   if(values[i]!==undefined)page.drawText(values[i],{x:M+lw,y:y-size,size,font,color:ink})
   y-=leading
  }
  y-=compact?1:3
 }
 newPage()
 const status=t[r.decision]||r.decision
 const stamp=confirmed?t.stamp:status
 const stampLines=wrap(stamp,bold,12,WIDTH-28),statusHeight=stampLines.length*15+18
 reserve(statusHeight+10)
 page.drawRectangle({x:M,y:y-statusHeight,width:WIDTH,height:statusHeight,color:confirmed?greenPale:pale,borderColor:confirmed?green:line,borderWidth:.75})
 for(let i=0;i<stampLines.length;i++)page.drawText(stampLines[i],{x:M+14,y:y-18-i*15,font:bold,size:12,color:confirmed?green:red})
 y-=statusHeight+12
 field(t.project,r.project);field(t.participant,r.participant);field(t.document,r.title)
 field(t.version,String(r.version))
 const time=new Date(r.created_at)
 const local=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(time)
 field(t.submitted,local+' (UTC+08:00)')
 field(t.decision,status)
 rule()
 section(t.statement)
 body(confirmed?statement:t.notConfirmed);y-=6
 if(confirmed&&r.signature){
  reserve(87);body(t.signature,{size:10,f:bold,color:muted})
  const img=await pdf.embedPng(Buffer.from(r.signature.split(',')[1],'base64'))
  const scale=Math.min(235/img.width,55/img.height)
  page.drawRectangle({x:M,y:y-60,width:245,height:60,borderColor:line,borderWidth:.7})
  page.drawImage(img,{x:M+6,y:y-58+(55-img.height*scale)/2,width:img.width*scale,height:img.height*scale})
  y-=67
 }else if(confirmed){body(t.noSignature,{size:9,color:muted})}
 section(t.comments);body(r.comment||t.none);y-=6
 rule();section(t.technical)
 const technical=[
  [t.reviewId,r.id],[t.projectId,r.project_id],[t.documentId,r.document_id],[t.versionId,r.version_id],[t.invitationId,r.invitation_id],[t.audit,r.event_id||'N/A'],
  [t.hash,r.sha256],[t.utc,time.toISOString()],[t.method,methodLabel(t,r.method)],[t.language,r.language==='ms'?'Bahasa Melayu':'English'],[t.ack,r.acknowledgement?t.yes:t.no],[t.statementVersion,r.statement_version],...(r.privacy_version?[[r.language==='ms'?'Versi notis privasi':'Privacy notice version',r.privacy_version],[r.language==='ms'?'Notis diakui':'Notice acknowledged',r.privacy_acknowledged?t.yes:t.no]]:[])
 ]
 for(const [label,value] of technical)field(label,value,{compact:true})
 y-=6
 if(originalBytes)body(t.derived,{size:8.5,color:muted})
 if(substituted)body(t.characters,{size:8.5,color:muted})
 body(t.disclaimer,{size:8.5,color:muted})
 for(const [idx,p] of added.entries()){
  p.drawLine({start:{x:M,y:41},end:{x:RIGHT,y:41},thickness:.6,color:line})
  p.drawText('RedSeal | '+t.page+' '+(idx+1)+' / '+added.length,{x:M,y:27,font,size:8,color:muted})
 }
 return Buffer.from(await pdf.save())
}

