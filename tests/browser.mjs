import {chromium} from 'playwright-core'
import {PDFDocument,StandardFonts} from 'pdf-lib'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:3017',password=process.env.TEST_RESEARCHER_PASSWORD
if(!password)throw new Error('TEST_RESEARCHER_PASSWORD is required. Test exclusively against synthetic demo data.')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']})
const errors=[]
try{
 const admin=await browser.newPage({viewport:{width:1280,height:900}})
 admin.on('pageerror',e=>errors.push(e.message))
 const unauth=await fetch(origin+'/api/dashboard',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'});assert.equal(unauth.status,401)
 const csrf=await fetch(origin+'/api/login',{method:'POST',headers:{Origin:'https://other.invalid','Content-Type':'application/json'},body:JSON.stringify({password})});assert.equal(csrf.status,403)
 await admin.goto(origin)
 await admin.getByLabel('Password').fill(password)
 await admin.getByRole('button',{name:'Sign in',exact:true}).click()
 await admin.getByRole('heading',{name:'Researcher workspace'}).waitFor()
 const project='Synthetic review '+Date.now()
 await admin.getByLabel('Project name').fill(project)
 await admin.getByRole('button',{name:'Create project'}).click()
 await admin.getByLabel('Choose project').locator('option',{hasText:project}).waitFor({state:'attached'})
 await admin.getByLabel('Choose project').selectOption({label:project})
 await admin.getByLabel('Document title').fill('Fictional interview summary')
 await admin.getByLabel('Participant ID').fill('DEMO-P01')
 const pdf=await PDFDocument.create(),p=pdf.addPage(),f=await pdf.embedFont(StandardFonts.Helvetica);p.drawText('SYNTHETIC TEST - no participant data',{x:60,y:700,font:f,size:20})
 const bytes=Buffer.from(await pdf.save())
 await admin.getByLabel('PDF document').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:bytes})
 await admin.getByRole('button',{name:'Upload document',exact:true}).click()
 const card=admin.locator('.doc-card').filter({hasText:'Fictional interview summary'}).first();await card.waitFor()
 await card.getByRole('button',{name:'Create invitation',exact:true}).click()
 await card.getByLabel('Confirmation method').selectOption('both')
 if(process.env.TEST_PUBLIC_GATEWAY)await card.getByLabel('Public demo link (synthetic documents only)').check()
 await card.locator('form').getByRole('button',{name:'Create invitation'}).click()
 const link=card.locator('input[readonly]');await link.waitFor();const url=await link.inputValue();assert.match(url,/\/r#[-_A-Za-z0-9]{22}$/)
 const participant=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,ignoreHTTPSErrors:!!process.env.TEST_PUBLIC_GATEWAY})
 participant.on('pageerror',e=>errors.push(e.message))
 if(process.env.TEST_PUBLIC_GATEWAY){participant.on('response',r=>{if(r.status()>=400)console.log('Public response',r.status(),new URL(r.url()).pathname)});participant.on('requestfailed',r=>console.log('Public request failed',new URL(r.url()).pathname,r.failure()?.errorText))}
 if(process.env.TEST_PUBLIC_GATEWAY){
  assert.equal(new URL(url).origin,process.env.TEST_PUBLIC_ORIGIN)
  assert.equal(new URL(url).origin,process.env.TEST_PUBLIC_GATEWAY)
  await participant.goto(url)
 }else await participant.goto(url)
 await participant.getByRole('heading',{name:'Review your document'}).waitFor()
 await participant.getByRole('button',{name:'BM',exact:true}).click()
 await participant.getByRole('heading',{name:'Semak dokumen anda'}).waitFor()
 try{await participant.locator('.pdf-frame canvas').waitFor({timeout:10000})}catch(e){console.log('Public review DOM:',(await participant.locator('body').innerText()).slice(0,800));throw e}
 await participant.waitForFunction(()=>{const c=document.querySelector('.pdf-frame canvas');return c&&c.width>400&&c.height>400})
 await participant.getByLabel('Sahkan dokumen',{exact:true}).check()
 await participant.getByText('Saya telah menyemak versi dokumen ini').click()
 const sig=participant.locator('canvas.signature');await sig.scrollIntoViewIfNeeded();const b=await sig.boundingBox();assert.ok(b)
 await participant.mouse.move(b.x+20,b.y+30);await participant.mouse.down();await participant.mouse.move(b.x+90,b.y+80,{steps:7});await participant.mouse.move(b.x+160,b.y+25,{steps:7});await participant.mouse.up()
 const submit=participant.getByRole('button',{name:'Hantar respons'});await submit.click();await participant.getByRole('heading',{name:'Respons direkodkan'}).waitFor()
 await admin.reload();await admin.getByRole('heading',{name:'Researcher workspace'}).waitFor()
 const reviewed=admin.locator('.doc-card').filter({hasText:'Fictional interview summary'}).first();await reviewed.getByText('Confirmed',{exact:true}).waitFor()
 const downloadPromise=admin.waitForEvent('download');await reviewed.getByRole('button',{name:'PDF record'}).click();const dl=await downloadPromise;assert.match(dl.suggestedFilename(),/\.pdf$/)
 const copyPromise=admin.waitForEvent('download');await reviewed.getByRole('button',{name:'Confirmed document'}).click();const confirmedCopy=await copyPromise
 assert.match(confirmedCopy.suggestedFilename(),/^RedSeal-Confirmed-.*\.pdf$/)
 const recordBytes=await readFile(await dl.path()),copyBytes=await readFile(await confirmedCopy.path())
 assert.equal((await PDFDocument.load(recordBytes)).getPageCount(),1)
 assert.equal((await PDFDocument.load(copyBytes)).getPageCount(),2)
 if(process.env.TEST_OUTPUT_DIR){
  await mkdir(process.env.TEST_OUTPUT_DIR,{recursive:true});await dl.saveAs(path.join(process.env.TEST_OUTPUT_DIR,'synthetic-record.pdf'));await confirmedCopy.saveAs(path.join(process.env.TEST_OUTPUT_DIR,'synthetic-confirmed-copy.pdf'))
 }
 assert.deepEqual(errors,[])
 console.log('Browser flow passed: protected API, project, upload, invitation, mobile BM PDF, checkbox + signature, record and confirmed-copy exports.')
}finally{await browser.close()}
