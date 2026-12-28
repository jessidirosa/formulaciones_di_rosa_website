import { createRequire } from 'node:module';
const require = createRequire(process.env.BROWSER_DEPS_PACKAGE || import.meta.url);
const { chromium } = require('playwright-core');
const importedChromium = process.env.CHROME_PATH ? null : require('@sparticuz/chromium');
const serverlessChromium = importedChromium?.default ?? importedChromium;
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || await serverlessChromium.executablePath(),headless:true,args:serverlessChromium?.args ?? ['--no-sandbox']});
const base='http://localhost:3100';
const context=await browser.newContext({viewport:{width:1280,height:900}});
await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
await context.addInitScript(()=>sessionStorage.setItem('hasSeenPromoModal','true'));
const page=await context.newPage();
const errors=[]; page.on('pageerror',e=>errors.push(e.message));
async function previewPdf(button,path){
 // The server sends inline disposition; full Chromium opens the native viewer.
 // A headless shell without a PDF viewer may itself download an inline PDF.
 const original=page.url();
 let downloads=0;
 const onDownload=()=>downloads++;
 page.on('download',onDownload);
 await page.evaluate(()=>{
   const original=URL.createObjectURL;
   window.__testPdfUrl=undefined; window.__forcedPdfDownload=false;
   document.addEventListener('click',e=>{if(e.target.closest?.('a[download]')) window.__forcedPdfDownload=true;});
   URL.createObjectURL=function(blob){
     const url=original.call(URL,blob);
     if(blob.type==='application/pdf') window.__testPdfUrl=url;
     return url;
   };
 });
 const popupEvent=page.waitForEvent('popup');
 await button.click();
 const popup=await popupEvent;
 const shellDownload=popup.waitForEvent('download',{timeout:10000}).then(()=>true,()=>false);
 popup.on('download',onDownload);
 try {
   await page.waitForFunction(()=>Boolean(window.__testPdfUrl));
   const url=await page.evaluate(()=>window.__testPdfUrl);
   assert.ok(url.startsWith('blob:'));
   // Verify delivery to the new browser tab. The slim browser used in CI
   // can lack a PDF viewer, so its automatic download is a browser-level
   // fallback (not a download attribute in the app).
   const navigated=await Promise.race([popup.waitForURL(url,{waitUntil:'commit',timeout:10000}).then(()=>true,()=>false),shellDownload.then(downloaded=>downloaded?false:new Promise(()=>{}))]);
   if(process.env.CHROME_PATH) assert.equal(navigated,true,'Full Chromium must open the PDF');
   if(!navigated) { assert.equal(popup.isClosed(),false); console.log('INFO headless Chromium did not display native PDF viewer; verified populated preview tab and PDF bytes'); }

   const bytes=await page.evaluate(async()=>Array.from(new Uint8Array(await (await fetch(window.__testPdfUrl)).arrayBuffer())));
   const pdf=Buffer.from(bytes);
   assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
   require('fs').writeFileSync(path,pdf);
   assert.equal(await page.evaluate(()=>window.__forcedPdfDownload),false,'App does not create a forced-download link');
   if(process.env.CHROME_PATH) assert.equal(downloads,0,'Full Chromium opens inline, no forced download');
   assert.equal(page.url(),original,'Original production screen stays open');
 } finally {
   page.off('download',onDownload);
   await popup.close();
 }
}

async function login(email){
 const csrf=await context.request.get(base+'/api/auth/csrf');
 const {csrfToken}=await csrf.json();
 await context.request.post(base+'/api/auth/callback/credentials',{form:{csrfToken,email,password:'local-only-test',callbackUrl:base+'/admin/produccion',json:'true'}});
}
try{
 await login('produccion-a@example.test');
 await page.goto(base+'/admin/produccion?vista=productos&q=Fórmula%20checklist');
 await page.getByRole('heading',{name:'Producción',exact:true}).waitFor();
 const group=page.getByRole('heading',{name:'Fórmula checklist (30ml)',exact:true});
 assert.equal(await group.count(),2,'ordinary and customized should be separate');
 assert.ok(await page.getByLabel('7 unidades pendientes').isVisible());
 assert.ok(await page.getByLabel('2 unidades pendientes').isVisible());
 assert.equal(await page.getByRole('heading',{name:'Fórmula checklist (60ml)',exact:true}).count(),0);
 console.log('PASS grouping only unprepared quantities, excludes unpaid and cancelled, separates customizations');
 await page.getByLabel('7 unidades pendientes').locator('..').getByRole('link',{name:'Ver pedidos'}).click();
 await page.getByRole('heading',{name:'P-TEST-A'}).waitFor();
 assert.equal(await page.getByTestId('pedido-checklist').count(),2);
 const card=page.getByTestId('pedido-checklist').filter({has:page.getByRole('heading',{name:'P-TEST-A',exact:true})});
 const checkbox=card.getByRole('checkbox',{name:'Preparado: Fórmula checklist (30ml), 4 unidades'});
 const before=performance.now(); const saved=page.waitForResponse(r=>r.url().endsWith("/api/admin/produccion")&&r.request().method()==="PATCH"&&r.ok()); await checkbox.check();
 await card.getByText('3/3 preparados',{exact:true}).waitFor();
 console.log('LOCAL optimistic checklist update '+Math.round(performance.now()-before)+' ms');
 await saved;
 await page.reload();
 await checkbox.waitFor(); assert.equal(await checkbox.isChecked(),true);
 console.log('PASS checkbox persists after reload, existing completed lines retained');
 const undone=page.waitForResponse(r=>r.url().endsWith('/api/admin/produccion')&&r.request().method()==='PATCH'&&r.ok()); await checkbox.uncheck(); await undone;
 await card.getByText('2/3 preparados',{exact:true}).waitFor();
 await page.getByRole('link',{name:'Por producto'}).click();
 await page.getByRole('heading',{name:'Producción',exact:true}).waitFor();
 await page.goto(base+'/admin/produccion?vista=productos&q=Variante');
 assert.ok(await page.getByLabel('4 unidades pendientes').isVisible());
 assert.ok(await page.getByLabel('5 unidades pendientes').isVisible());
 console.log('PASS distinct legacy presentation names');
 await page.goto(base+'/admin/produccion');
 assert.equal(await page.getByTestId('pedido-checklist').count(),20);
 await page.getByRole('link',{name:'Siguiente'}).first().click();
 await page.waitForURL(u=>u.searchParams.get('pagina')==='2');
 await page.getByText('Página 2 de 3').first().waitFor();
 console.log('PASS order pagination');
 await page.goto(base+'/admin/produccion?vista=productos');
 await page.getByText('Página 1 de 2').first().waitFor();
 console.log('PASS group pagination');
 await page.setViewportSize({width:390,height:844});
 await page.goto(base+'/admin/produccion?q=P-TEST-A');
 await page.getByRole('heading',{name:'P-TEST-A',exact:true}).waitFor();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 console.log('PASS mobile layout');
 await page.setViewportSize({width:1280,height:900});
 await page.goto(base+'/admin/pedidos?search=P-TEST-A');
 await page.getByText('Listado de Órdenes',{exact:true}).waitFor();
 assert.equal(await page.getByRole('heading',{name:'Panel de Pedidos',exact:true}).count(),1);
 await page.getByRole('button',{name:'Crear Pedido Manual',exact:true}).click();
 const create=page.getByRole('dialog');
 await create.locator('select:has(option[value="SUCURSAL_CORREO"])').selectOption('SUCURSAL_CORREO');
 assert.ok(await create.getByLabel('Sucursal de correo (opcional)').isVisible());
 assert.equal(await create.getByLabel('Dirección (opcional)').count(),0);
 await create.locator('select:has(option[value="ENVIO_DOMICILIO"])').selectOption('ENVIO_DOMICILIO');
 assert.ok(await create.getByLabel('Dirección (opcional)').isVisible());
 await page.keyboard.press('Escape');
 await page.getByRole('link',{name:'Producción',exact:true}).waitFor();
 await page.getByRole('button',{name:'Editar',exact:true}).click();
 await page.getByRole('dialog').getByText('Gestionar Pedido #P-TEST-A',{exact:true}).waitFor();
 await page.keyboard.press('Escape');
 console.log('PASS existing admin list and edit dialog');
 // Shared DB, same note component on order administration and production.
 const adminNotes=page.getByTestId('notas-internas').first();
 await adminNotes.getByRole('button',{name:/Notas internas/}).click();
 await adminNotes.getByText('Insumo ficticio pendiente de pedir',{exact:true}).waitFor();
 await adminNotes.getByLabel('Tipo de nota').selectOption('DEMORA');
 await adminNotes.getByLabel('Escribir nota interna').fill('Nota creada desde el panel de pedidos');
 await adminNotes.getByRole('button',{name:'Agregar nota'}).click();
 await adminNotes.getByText('Nota creada desde el panel de pedidos',{exact:true}).waitFor();
 await page.goto(base+'/admin/produccion?q=P-TEST-A');
 const prodNotes=page.getByTestId('notas-internas').first();
 await prodNotes.getByRole('button',{name:/Notas internas/}).click();
 await prodNotes.getByText('Nota creada desde el panel de pedidos',{exact:true}).waitFor();
 await prodNotes.getByRole('button',{name:'Marcar resuelta',exact:true}).first().click();
 await prodNotes.getByText('Nota creada desde el panel de pedidos',{exact:true}).waitFor({state:'hidden'});
 await prodNotes.getByText('Insumo ficticio pendiente de pedir',{exact:true}).waitFor();
 await page.goto(base+'/admin/pedidos?search=P-TEST-A');
 const sharedNotes=page.getByTestId('notas-internas').first();
 await sharedNotes.getByRole('button',{name:/Notas internas/}).click();
 await sharedNotes.getByRole('button',{name:'Resueltas',exact:true}).click();
 await sharedNotes.getByText('Nota creada desde el panel de pedidos',{exact:true}).waitFor();
 console.log('PASS shared notes: added in orders, resolved in production, retained in resolved notes');
 await page.getByRole('button',{name:'Etiqueta',exact:true}).first().click();
 await page.getByLabel('Nueva etiqueta').fill('Etiqueta desde pedidos');
 await page.getByRole('button',{name:'Agregar',exact:true}).first().click();
 await page.getByText('Etiqueta desde pedidos',{exact:true}).waitFor();
 await page.goto(base+'/admin/produccion?etiqueta=urgente');
 await page.getByText('Etiqueta desde pedidos',{exact:true}).waitFor();
 assert.equal(await page.getByTestId('pedido-checklist').count(),1);
 await previewPdf(page.getByRole('button',{name:'Imprimir pedidos',exact:true}),'/tmp/dirosa-real-browser.pdf');
 console.log('PASS shared tags, urgent filter, PDF browser preview');

 await page.goto(base+'/admin/produccion?responsable=yo');
 await page.getByRole('heading',{name:'P-TEST-A',exact:true}).waitFor();
 assert.equal(await page.getByTestId('pedido-checklist').count(),1);
 const assigned=page.getByTestId('pedido-checklist').first();
 await assigned.getByRole('button',{name:'Ver historial'}).click();
 await assigned.getByText(/Reasignado/).first().waitFor();
 await page.goto(base+'/admin/produccion?vista=productos&responsable=yo&q=Fórmula');
 await page.getByLabel('4 unidades pendientes').waitFor();
 console.log('PASS my orders, grouped quantities by responsible and lazy history');
 await page.goto(base+'/prueba-laboratorio');
 await page.getByText('Entorno de prueba · 100% datos ficticios.',{exact:true}).waitFor();
 const calls=[]; page.on('request',r=>{if(r.url().includes('/api/admin/produccion'))calls.push(r.url())});
 const demo=page.getByTestId('pedido-checklist').filter({has:page.getByRole('heading',{name:'P-DEMO-002',exact:true})});
 await demo.getByLabel('Responsable de P-DEMO-002').selectOption('2');
 await page.getByLabel('Simular usuario').selectOption('2');
 await page.getByRole('button',{name:'Mis pedidos',exact:true}).click();
 assert.equal(await page.getByTestId('pedido-checklist').count(),2);
 await demo.getByRole('checkbox',{name:'Preparado: Loción anticaída (100 ml), 3 unidades'}).check();
 await demo.getByRole('button',{name:'Ver historial'}).click();
 await demo.getByText('Preparado — Loción anticaída (100 ml) ×3',{exact:true}).waitFor();
 await demo.getByText(/Socio A ·/).first().waitFor();
 // Browser-local demo uses the same note UI and never calls the real notes API.
 const demoNotes=demo.getByTestId('notas-internas');
 await demoNotes.getByRole('button',{name:/Notas internas/}).click();
 await demoNotes.getByLabel('Tipo de nota').selectOption('FALTANTE_INSUMO');
 await demoNotes.getByLabel('Escribir nota interna').fill('Pedir insumo de prueba');
 await demoNotes.getByRole('button',{name:'Agregar nota'}).click();
 await demoNotes.getByText('Pedir insumo de prueba',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Panel de pedidos',exact:true}).click();
 const demoPanel=page.getByTestId('demo-panel-pedido').filter({has:page.getByRole('heading',{name:'P-DEMO-002',exact:true})}).getByTestId('notas-internas');
 await demoPanel.getByRole('button',{name:/Notas internas/}).click();
 await demoPanel.getByText('Pedir insumo de prueba',{exact:true}).waitFor();
 await demoPanel.getByRole('button',{name:'Marcar resuelta',exact:true}).click();
 await demoPanel.getByText('No hay notas pendientes.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Por pedido',exact:true}).click();
 const resolved=demo.getByTestId('notas-internas');
 await resolved.getByRole('button',{name:/Notas internas/}).click();
 await resolved.getByRole('button',{name:'Resueltas',exact:true}).click();
 await resolved.getByText('Pedir insumo de prueba',{exact:true}).waitFor();
 console.log('PASS demo notes shared between production and simulated orders panel');
 await demo.getByRole('button',{name:'+ Urgente',exact:true}).click();
 await demo.getByRole('button',{name:'Quitar etiqueta Urgente'}).waitFor();
 await previewPdf(demo.getByRole('button',{name:'PDF',exact:true}),'/tmp/dirosa-demo-browser.pdf');
 console.log('PASS real PDF generated in isolated demo');
 await page.getByRole('button',{name:'Por producto',exact:true}).click();
 await page.getByRole('button',{name:'Todos',exact:true}).click();
 await page.getByLabel('3 unidades pendientes').first().waitFor();
 await page.reload();
 await page.getByRole('heading',{name:'P-DEMO-002',exact:true}).waitFor();
 assert.equal(await page.getByLabel('Responsable de P-DEMO-002').inputValue(),'2');
 await page.getByRole('button',{name:'Reiniciar prueba'}).click();
 assert.equal(await page.getByLabel('Responsable de P-DEMO-002').inputValue(),'');
 await previewPdf(page.getByRole('button',{name:'Imprimir pedidos',exact:true}),'/tmp/dirosa-compact-demo.pdf');
 const {PDFDocument}=createRequire(import.meta.url)('pdf-lib');
 assert.equal((await PDFDocument.load(require('fs').readFileSync('/tmp/dirosa-compact-demo.pdf'))).getPageCount(),1,'The four sample orders fit on one sheet');
 console.log('PASS demo batch PDF fits four orders on one A4 page');
 const hold=page.getByTestId('pedido-checklist').filter({has:page.getByRole('heading',{name:'P-DEMO-001',exact:true})});
 await hold.getByRole('button',{name:'Poner en espera'}).click();
 await hold.getByText('En espera · no imprimir').waitFor();
 assert.ok(await hold.getByRole('button',{name:'PDF',exact:true}).isDisabled());
 await previewPdf(page.getByRole('button',{name:'Imprimir pedidos',exact:true}),'/tmp/dirosa-hold-demo.pdf');
 const text=require('child_process').execFileSync('pdftotext',['/tmp/dirosa-hold-demo.pdf','-'],{encoding:'utf8'});
 assert.ok(!text.includes('P-DEMO-001')&&text.includes('P-DEMO-002'));
 page.once('dialog',dialog=>dialog.accept());
 await hold.getByRole('button',{name:'Finalizar preparación'}).click();
 await hold.waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Finalizados',exact:true}).click();
 await hold.getByText('Finalizado · falta embalaje/entrega').waitFor();
 assert.ok(await hold.getByRole('checkbox').first().isChecked());
 assert.ok(await hold.getByRole('checkbox').first().isDisabled());
 await hold.getByRole('button',{name:'Reabrir pedido'}).click();
 await hold.waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Por pedido',exact:true}).click();
 await hold.getByText('3/3 preparados',{exact:true}).waitFor();
 assert.deepEqual(calls,[]);
 console.log('PASS demo wait and PDF exclusion; finalize/reopen without changing commercial state');
 console.log('PASS interactive demo: simulated users, assignment, checklist, audit, local persistence and reset; no production API calls');

 assert.deepEqual(errors,[]);
} finally {await browser.close()}
