/*
 * Integration suite. Run only after applying the schema to a disposable local
 * PostgreSQL database and starting the app on localhost:3100.
 * No customer data, payments, dispatches, or emails.
 */
const assert = require('node:assert/strict')
const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
const base = 'http://localhost:3100'
const db = new URL(process.env.DATABASE_URL || 'invalid:')
if (!['localhost', '127.0.0.1'].includes(db.hostname) || db.pathname !== '/dirosa_test') {
  throw new Error('Only the disposable local dirosa_test database is allowed.')
}
const prisma = new PrismaClient()
const test = async (name, fn) => { await fn(); console.log('PASS', name) }
async function login(email) {
  const csrf = await fetch(base + '/api/auth/csrf')
  const { csrfToken } = await csrf.json()
  const cookie = csrf.headers.getSetCookie().map(v => v.split(';')[0]).join('; ')
  const response = await fetch(base + '/api/auth/callback/credentials', {
    method:'POST', redirect:'manual', headers:{cookie,'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({ csrfToken, email, password:'local-only-test', callbackUrl:base + '/admin/produccion', json:'true' }),
  })
  const session = response.headers.getSetCookie().map(v=>v.split(';')[0]).filter(v=>v.includes('session-token')).join('; ')
  assert.ok(session, 'Expected local session cookie')
  return session
}
async function mark(cookie,itemId,preparado) {
  return fetch(base + '/api/admin/produccion', {
    method:'PATCH',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({itemId,preparado}),
  })
}
async function run() {
  const passwordHash = await bcrypt.hash('local-only-test', 4)
  const [a,b,c] = await Promise.all([
    prisma.user.create({data:{nombre:'Prueba A',email:'produccion-a@example.test',role:'ADMIN',passwordHash}}),
    prisma.user.create({data:{nombre:'Prueba B',email:'produccion-b@example.test',role:'ADMIN',passwordHash}}),
    prisma.user.create({data:{nombre:'Prueba Cliente',email:'produccion-c@example.test',role:'USER',passwordHash}}),
  ])
  const p=await prisma.producto.create({data:{nombre:'Fórmula checklist',slug:'formula-checklist',precio:100,stock:100}})
  const item=(name,qty,notes=null, id=p.id)=>({productoId:id,nombreProducto:name,cantidad:qty,subtotal:qty*100,notas:notes})
  const order=(numero,estado,items,date='2027-01-04')=>prisma.pedido.create({data:{numero,estado,subtotal:1000,total:1000,costoEnvio:0,nombreCliente:'Cliente ficticio',fechaEstimadaEnvio:new Date(date),items:{create:items}},include:{items:true}})
  const o1=await order('P-TEST-A','confirmado',[item('Fórmula checklist (30ml)',2),item('Fórmula checklist (60ml)',1),item('Fórmula checklist (30ml)',1,'Personalizar prueba')])
  const o2=await order('P-TEST-B','en_produccion',[item('Fórmula checklist (30ml)',3),item('Fórmula checklist (30ml)',2,'Personalizar prueba')])
  const o3=await order('P-TEST-CANCEL','cancelado',[item('Fórmula checklist (30ml)',99)])
  const o4=await order('P-TEST-PAGO','pending_payment_transfer',[item('Fórmula checklist (30ml)',98)])
  const o5=await order('P-TEST-LISTO','listo_envio',[item('Fórmula checklist (30ml)',97)])
  const o6=await order('P-TEST-VARIANTE','confirmado',[item('Variante carrito (30ml)',4,null,null), item('Variante carrito (60ml)',5,null,null)])
  const ids = o1.items.map(i=>i.id)
  const [ca,cb,cc]=await Promise.all([login(a.email),login(b.email),login(c.email)])
  await test('admin auth and valid input; anonymous/customer denied',async()=>{
    assert.equal((await mark('',ids[0],true)).status,401)
    assert.equal((await mark(cc,ids[0],true)).status,401)
    assert.equal((await mark(ca,ids[0],'true')).status,400)
    assert.equal((await fetch(base+'/admin/produccion',{redirect:'manual'})).status,307)
  })
  await test('only confirmed or in-production orders eligible',async()=>{
    for (const o of [o3,o4,o5]) assert.equal((await mark(ca,o.items[0].id,true)).status,409)
    assert.equal((await mark(ca,2147483647,true)).status,404)
  })
  await test('two admins can check independently; repeat check retains author',async()=>{
    const first=await mark(ca,ids[0],true); assert.equal(first.status,200)
    const repeat=await mark(cb,ids[0],true); assert.equal(repeat.status,200)
    assert.equal((await repeat.json()).preparacion.preparadoPor.nombre,a.nombre)
    const [r1,r2]=await Promise.all([mark(ca,ids[1],true),mark(cb,ids[2],true)])
    assert.equal(r1.status,200); assert.equal(r2.status,200)
    const saved=await prisma.preparacionItem.findMany({where:{pedidoItemId:{in:ids}}})
    assert.equal(saved.length,3)
    assert.equal((await prisma.pedido.findUnique({where:{id:o1.id}})).estado,'confirmado')
  })
  await test('uncheck is reversible and shared',async()=>{
    assert.equal((await mark(cb,ids[0],false)).status,200)
    assert.equal(await prisma.preparacionItem.findUnique({where:{pedidoItemId:ids[0]}}),null)
    assert.equal((await mark(ca,ids[0],true)).status,200)
  })
  const edit=async (items)=>fetch(base+'/api/admin/pedidos/'+o1.id,{method:'PATCH',headers:{cookie:ca,'Content-Type':'application/json'},body:JSON.stringify({
    items,subtotal:1000,total:1000,descuento:0,notasCliente:'Nota ficticia',
    datosContacto:{nombreCliente:'Actualizado',emailCliente:'edit@example.test'},fechaEstimadaEnvio:'2027-01-04',
  })})
  await test('editing price/contact preserves checked lines and item notes',async()=>{
    const res=await edit(o1.items.map(i=>({...i,subtotal:i.subtotal+10})))
    assert.equal(res.status,200)
    const current=await prisma.pedidoItem.findMany({where:{pedidoId:o1.id},include:{preparacion:true},orderBy:{id:'asc'}})
    assert.deepEqual(current.map(i=>i.id),ids)
    assert.ok(current.every(i=>i.preparacion))
    assert.equal(current[2].notas,'Personalizar prueba')
  })
  await test('quantity changes reset only that line; stale item cannot be checked',async()=>{
    const res=await edit(o1.items.map(i=>i.id===ids[0]?{...i,cantidad:4}:i))
    assert.equal(res.status,200)
    const current=await prisma.pedidoItem.findMany({where:{pedidoId:o1.id},include:{preparacion:true}})
    assert.equal(current.length,3)
    assert.equal(current.find(i=>i.cantidad===4).preparacion,null)
    assert.ok(current.find(i=>i.id===ids[1]).preparacion)
    assert.equal((await mark(cb,ids[0],true)).status,404)
    assert.equal((await edit(o1.items)).status,409)
  })
  const asignar = (cookie,pedidoId,responsableId,responsableActualId=null) => fetch(base+'/api/admin/produccion/asignacion',{method:'PATCH',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({pedidoId,responsableId,responsableActualId})})
  await test('assignment authorization, eligible team only, and idempotence',async()=>{
    assert.equal((await asignar(cc,o1.id,a.id)).status,401)
    assert.equal((await asignar(ca,o1.id,c.id)).status,400)
    assert.equal((await asignar(ca,o3.id,b.id)).status,409)
    assert.equal((await asignar(ca,o1.id,b.id)).status,200)
    assert.equal((await asignar(ca,o1.id,b.id)).status,200)
    assert.equal((await prisma.actividadProduccion.count({where:{pedidoId:o1.id,accion:'Asignado'}})),1)
    assert.equal((await prisma.asignacionProduccion.findUnique({where:{pedidoId:o1.id}})).responsableId,b.id)
    assert.equal((await asignar(cb,o1.id,a.id,b.id)).status,200)
    assert.equal((await asignar(ca,o1.id,null,a.id)).status,200)
    assert.equal(await prisma.asignacionProduccion.findUnique({where:{pedidoId:o1.id}}),null)
    assert.equal((await asignar(ca,o1.id,a.id)).status,200)
  })
  await test('concurrent claims reject stale reassignment',async()=>{
    const [one,two]=await Promise.all([asignar(ca,o2.id,a.id),asignar(cb,o2.id,b.id)])
    assert.deepEqual([one.status,two.status].sort(),[200,409])
    const assigned=await prisma.asignacionProduccion.findUnique({where:{pedidoId:o2.id}})
    assert.equal((await asignar(ca,o2.id,null,assigned.responsableId)).status,200)
  })
  await test('private audit trail records actors, changes and edit resets',async()=>{
    assert.equal((await fetch(base+'/api/admin/produccion/historial?pedidoId='+o1.id,{headers:{cookie:cc}})).status,401)
    const res=await fetch(base+'/api/admin/produccion/historial?pedidoId='+o1.id,{headers:{cookie:ca}})
    assert.equal(res.status,200)
    const history=(await res.json()).actividades
    assert.ok(history.some(h=>h.accion==='Reasignado'&&h.actorNombre==='Prueba B'))
    assert.ok(history.some(h=>h.accion==='Desmarcado'))
    assert.ok(history.some(h=>h.accion==='Checklist reiniciado por edición'))
    assert.equal(history.filter(h=>h.accion==='Preparado').length,4)
    assert.ok(history.some(h=>h.accion==='Sin asignar'))
  })
  const notes=(cookie,method,body)=>fetch(base+'/api/admin/produccion/notas'+(method==='GET'?'?'+new URLSearchParams(body):''),{
    method,headers:{cookie,'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(body)}),
  })
  await test('internal notes are admin-only, validated and associated with the correct order',async()=>{
    assert.equal((await notes(cc,'GET',{pedidoId:o1.id})).status,401)
    assert.equal((await notes('', 'POST',{pedidoId:o1.id,tipo:'GENERAL',texto:'No permitido'})).status,401)
    assert.equal((await notes(cc,'PATCH',{pedidoId:o1.id,notaId:1,resuelta:true})).status,401)
    for(const bad of [{tipo:'GENERAL',texto:'   '},{tipo:'INVALID',texto:'prueba'},{tipo:'GENERAL',texto:'x'.repeat(1001)}])
      assert.equal((await notes(ca,'POST',{pedidoId:o1.id,...bad})).status,400)
    assert.equal((await notes(ca,'POST',{pedidoId:2147483647,tipo:'GENERAL',texto:'No existe'})).status,404)
  })
  await test('notes from two admins are shared, resolvable and reopenable without changing order',async()=>{
    const original=await prisma.pedido.findUnique({where:{id:o1.id}})
    const [r1,r2]=await Promise.all([
      notes(ca,'POST',{pedidoId:o1.id,tipo:'FALTANTE_INSUMO',texto:'Insumo ficticio pendiente de pedir'}),
      notes(cb,'POST',{pedidoId:o1.id,tipo:'DEMORA',texto:'Proveedor ficticio demorado'}),
    ])
    assert.equal(r1.status,201); assert.equal(r2.status,201)
    const n=(await r1.json()).nota, second=(await r2.json()).nota
    let list=await (await notes(cb,'GET',{pedidoId:o1.id,resueltas:false})).json()
    assert.equal(list.pendientes,2); assert.ok(list.notas.some(n=>n.autorNombre==='Prueba B')); assert.ok(list.notas.some(n=>n.autorNombre==='Prueba A'))
    assert.equal((await notes(cb,'PATCH',{pedidoId:o2.id,notaId:n.id,resuelta:true})).status,404)
    const changes=await Promise.all([notes(ca,'PATCH',{pedidoId:o1.id,notaId:n.id,resuelta:true}),notes(cb,'PATCH',{pedidoId:o1.id,notaId:n.id,resuelta:true})])
    assert.ok(changes.every(r=>r.status===200))
    assert.equal(await prisma.actividadProduccion.count({where:{pedidoId:o1.id,accion:'Nota interna resuelta'}}),1)
    list=await (await notes(cb,'GET',{pedidoId:o1.id,resueltas:true})).json()
    assert.equal(list.pendientes,1); assert.equal(list.notas[0].id,n.id); assert.ok(list.notas[0].resueltaPorNombre)
    assert.equal((await notes(cb,'PATCH',{pedidoId:o1.id,notaId:n.id,resuelta:false})).status,200)
    assert.equal((await notes(ca,'GET',{pedidoId:o1.id})).status,200)
    const current=await prisma.pedido.findUnique({where:{id:o1.id}})
    assert.equal(current.estado,original.estado);assert.equal(current.notasCliente,original.notasCliente);assert.equal(current.total,original.total)
    await prisma.pedido.update({where:{id:o1.id},data:{publicToken:'test-public-notas'}})
    const publicResponse=await fetch(base+'/api/pedidos/public/test-public-notas')
    assert.equal(publicResponse.status,200)
    const publicBody=await publicResponse.text()
    assert.ok(!publicBody.includes('Insumo ficticio')&&!publicBody.includes('Proveedor ficticio')&&!publicBody.includes('notasProduccion'))
    assert.equal((await notes(ca,'PATCH',{pedidoId:o1.id,notaId:second.id,resuelta:true})).status,200)
  })
  await test('internal note pagination is limited; pending count covers all',async()=>{
    await prisma.notaProduccion.createMany({data:Array.from({length:23},(_,i)=>({pedidoId:o6.id,tipo:'GENERAL',texto:'Nota de prueba '+i,autorId:a.id,autorNombre:'Prueba A'}))})
    const first=await (await notes(ca,'GET',{pedidoId:o6.id})).json()
    assert.equal(first.notas.length,20);assert.equal(first.pendientes,23);assert.equal(first.hayMas,true)
    const next=await (await notes(cb,'GET',{pedidoId:o6.id,antes:first.notas.at(-1).id})).json()
    assert.equal(next.notas.length,3);assert.equal(next.pendientes,23);assert.equal(next.hayMas,false)
  })
  await test('pagination fixture; excludes unpaid, cancelled and shipped from group totals',async()=>{
    await prisma.pedido.createMany({data:Array.from({length:45},(_,i)=>({numero:'P-PAGE-'+i,estado:'confirmado',subtotal:100,total:100,costoEnvio:0,fechaEstimadaEnvio:new Date('2027-02-01')}))})
    const pageOrders=await prisma.pedido.findMany({where:{numero:{startsWith:'P-PAGE-'}}})
    await prisma.pedidoItem.createMany({data:pageOrders.map(o=>({pedidoId:o.id,nombreProducto:'Otro producto '+o.numero,cantidad:1,subtotal:100}))})
    const page=await fetch(base+'/admin/produccion?vista=productos&q=Fórmula%20checklist',{headers:{cookie:ca}})
    assert.equal(page.status,200)
    const html=await page.text()
    assert.ok(html.includes('Fórmula checklist (30ml)'))
    assert.ok(!html.includes('P-TEST-CANCEL'))
  })
  await test('product groups are alphabetic across pages, including accents, case and presentations',async()=>{
    const fixtureNames=['Orden AZ Ácido (30ml)','Orden AZ ácido (60ml)',...Array.from({length:39},(_,i)=>'Orden AZ B'+String(i).padStart(2,'0')),'Orden AZ Zinc']
    const fixture=await order('P-TEST-ORDEN','confirmado',fixtureNames.map((name,i)=>item(name,i+1)))
    try {
      const headings=async pagina=>{
        const res=await fetch(base+'/admin/produccion?vista=productos&q=Orden%20AZ&pagina='+pagina,{headers:{cookie:ca}})
        assert.equal(res.status,200)
        return [...(await res.text()).matchAll(/<h2[^>]*>(Orden AZ [^<]+)<\/h2>/g)].map(m=>m[1])
      }
      assert.deepEqual(await headings(1),fixtureNames.slice(0,40))
      assert.deepEqual(await headings(2),fixtureNames.slice(40))
    } finally {
      await prisma.pedidoItem.deleteMany({where:{pedidoId:fixture.id}})
      await prisma.pedido.delete({where:{id:fixture.id}})
    }
  })
  const tag = (cookie,pedidoId,texto,quitar=false) => fetch(base+'/api/admin/produccion/etiquetas',{method:'PATCH',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({pedidoId,texto,quitar})})
  const pdf = (cookie,query='') => fetch(base+'/api/admin/produccion/pdf?'+query,{headers:{cookie}})
  await test('shared tags are private, validated, normalized, reversible and audited',async()=>{
    assert.equal((await tag(cc,o1.id,'Urgente')).status,401)
    assert.equal((await tag(ca,o1.id,'  ')).status,400)
    assert.equal((await tag(ca,o1.id,'x'.repeat(41))).status,400)
    assert.equal((await tag(ca,o1.id,'Urgente')).status,200)
    assert.equal((await tag(cb,o1.id,'URGÉNTE')).status,200)
    assert.equal(await prisma.etiquetaProduccion.count({where:{pedidoId:o1.id}}),1)
    assert.equal((await tag(cb,o1.id,'Retirar el viernes')).status,200)
    assert.equal((await tag(ca,o1.id,'retirar el viernes',true)).status,200)
    assert.equal(await prisma.actividadProduccion.count({where:{pedidoId:o1.id,accion:'Etiqueta agregada'}}),2)
    assert.equal((await tag(ca,o1.id,'Preparar juntas')).status,200)
    await prisma.pedido.update({where:{id:o1.id},data:{nombreCliente:'Cliente Ángela',apellidoCliente:'Gómez',telefonoCliente:'000-123-456',tipoEntrega:'SUCURSAL_CORREO'}})
    const publicResponse=await fetch(base+'/api/pedidos/public/test-public-notas')
    assert.ok(!(await publicResponse.text()).includes('Preparar juntas'))
  })
  await test('PDF is admin-only, private, complete, and excludes non-production orders',async()=>{
    assert.equal((await pdf('')).status,401)
    assert.equal((await pdf(cc)).status,401)
    assert.equal((await pdf(ca,'pedidoId='+o3.id)).status,404)
    assert.equal((await pdf(ca,'pedidoId=bad')).status,400)
    const result=await pdf(ca,'etiqueta=urgente')
    assert.equal(result.status,200); assert.equal(result.headers.get('content-type'),'application/pdf')
    assert.ok(result.headers.get('cache-control').includes('no-store'))
    assert.match(result.headers.get('content-disposition'),/^inline;/)
    const buf=Buffer.from(await result.arrayBuffer())
    assert.equal(buf.subarray(0,5).toString(),'%PDF-')
    const {PDFDocument}=require('pdf-lib')
    assert.equal((await PDFDocument.load(buf)).getPageCount(),1)
    require('fs').writeFileSync('/tmp/dirosa-production-print.pdf',buf)
    const text=require('child_process').execFileSync('pdftotext',['-layout','/tmp/dirosa-production-print.pdf','-'],{encoding:'utf8'})
    for(const expected of ['P-TEST-A','Cliente Ángela Gómez','000-123-456','Correo a sucursal','Urgente','Preparar juntas','Fórmula checklist','Insumo ficticio','4/1/27']) assert.ok(text.includes(expected),expected+' not found in PDF: '+text)
    assert.ok(!text.includes('Proveedor ficticio demorado'))
    const batch=await pdf(ca,'q=P-PAGE')
    assert.equal(batch.status,200)
    const batchBuf=Buffer.from(await batch.arrayBuffer())
    const batchPages=(await PDFDocument.load(batchBuf)).getPageCount()
    assert.ok(batchPages>1 && batchPages<=15,'Expected at least three simple orders per sheet on average: '+batchPages)
    require('fs').writeFileSync('/tmp/dirosa-production-print-batch.pdf',batchBuf)
    const batchText=require('child_process').execFileSync('pdftotext',['-layout','/tmp/dirosa-production-print-batch.pdf','-'],{encoding:'utf8'})
    const batchSheets=batchText.split('\f').filter(s=>s.trim())
    for(let i=0;i<45;i++){
      const pattern=new RegExp('P-PAGE-'+i+'(?![0-9])')
      const sheets=batchSheets.filter(s=>pattern.test(s))
      assert.equal(sheets.length,1,'Each short order is contained in one sheet: '+i)
      assert.ok(sheets[0].includes('Otro producto P-PAGE-'+i))
    }
    assert.ok(batchSheets[0].match(/P-PAGE-\d+/g).length>=6)
    await prisma.notaProduccion.create({data:{pedidoId:o6.id,tipo:'GENERAL',texto:'Texto largo de prueba '.repeat(40)+'FIN DE NOTA EXTENSA',autorId:a.id,autorNombre:'Prueba A'}})
    await prisma.notaProduccion.createMany({data:Array.from({length:35},(_,i)=>({pedidoId:o6.id,tipo:'GENERAL',texto:'Nota adicional '+i,autorId:a.id,autorNombre:'Prueba A'}))})
    const long=await pdf(ca,'pedidoId='+o6.id)
    assert.equal(long.status,200)
    const longBuf=Buffer.from(await long.arrayBuffer())
    assert.ok((await PDFDocument.load(longBuf)).getPageCount()>=2)
    require('fs').writeFileSync('/tmp/dirosa-production-print-long.pdf',longBuf)
    const longText=require('child_process').execFileSync('pdftotext',['/tmp/dirosa-production-print-long.pdf','-'],{encoding:'utf8'})
    assert.ok(longText.includes('FIN DE NOTA EXTENSA'))
    assert.ok(longText.includes('Continuación del pedido'))
    assert.ok(longText.includes('Nota adicional 34'))
    assert.equal((await prisma.pedido.findUnique({where:{id:o1.id}})).estado,'confirmado')
  })
  await test('internal workflow: wait, exclude from PDF, finalize all items, hide from active, reopen after editing; no commercial changes',async()=>{
    const o=await order('P-TEST-INTERNO','confirmado',[item('Fórmula estado interno',2),item('Fórmula estado interno 2',1)])
    await prisma.pedido.update({where:{id:o.id},data:{publicToken:'test-public-interno'}})
    const cambio=(cookie,estado,estadoActual,itemIds=o.items.map(i=>i.id))=>fetch(base+'/api/admin/produccion/estado',{method:'PATCH',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({pedidoId:o.id,estado,estadoActual,itemIds})})
    const before=await prisma.pedido.findUnique({where:{id:o.id}})
    assert.equal((await cambio(cc,'EN_ESPERA',null)).status,401)
    assert.equal((await cambio(ca,'EN_ESPERA',null)).status,200)
    assert.equal((await cambio(cb,'FINALIZADO',null)).status,409)
    assert.equal((await pdf(ca,'pedidoId='+o.id)).status,404)
    assert.equal((await pdf(ca,'q=P-TEST-INTERNO')).status,404)
    assert.ok((await (await fetch(base+'/admin/produccion?q=P-TEST-INTERNO',{headers:{cookie:ca}})).text()).includes('En espera · no imprimir'))
    assert.equal((await cambio(ca,'FINALIZADO','EN_ESPERA',[o.items[0].id])).status,409)
    assert.equal((await cambio(cb,'FINALIZADO','EN_ESPERA')).status,200)
    assert.equal((await cambio(ca,'FINALIZADO','EN_ESPERA')).status,200)
    assert.equal(await prisma.actividadProduccion.count({where:{pedidoId:o.id,accion:'Producción finalizada'}}),1)
    assert.equal(await prisma.preparacionItem.count({where:{pedidoItemId:{in:o.items.map(i=>i.id)}}}),2)
    assert.equal((await mark(ca,o.items[0].id,false)).status,409)
    assert.equal((await pdf(ca,'pedidoId='+o.id)).status,404)
    assert.ok(!(await (await fetch(base+'/admin/produccion?q=P-TEST-INTERNO',{headers:{cookie:ca}})).text()).includes('Cliente ficticio'))
    assert.ok((await (await fetch(base+'/admin/produccion?vista=finalizados&q=P-TEST-INTERNO',{headers:{cookie:ca}})).text()).includes('P-TEST-INTERNO'))
    assert.deepEqual(await prisma.pedido.findUnique({where:{id:o.id}}),before)
    assert.ok(!(await (await fetch(base+'/api/pedidos/public/test-public-interno')).text()).includes('FINALIZADO'))
    assert.equal((await cambio(ca,null,'FINALIZADO')).status,200)
    assert.equal((await pdf(ca,'pedidoId='+o.id)).status,200)
    assert.equal((await cambio(ca,'FINALIZADO',null)).status,200)
    const edited=await fetch(base+'/api/admin/pedidos/'+o.id,{method:'PATCH',headers:{cookie:ca,'Content-Type':'application/json'},body:JSON.stringify({items:o.items.map((i,n)=>({...i,cantidad:i.cantidad+n})),subtotal:1000,total:1000,descuento:0,datosContacto:{nombreCliente:'Prueba',emailCliente:'test-interno@example.test'}})})
    assert.equal(edited.status,200)
    assert.equal(await prisma.estadoProduccion.findUnique({where:{pedidoId:o.id}}),null)
    await prisma.pedidoItem.deleteMany({where:{pedidoId:o.id}});await prisma.pedido.delete({where:{id:o.id}})
  })
  await test('manual branch delivery uses sucursalCorreo; domestic uses direccion; no branch leakage',async()=>{
    const crear=(tipoEntrega,extra)=>fetch(base+'/api/admin/pedidos/crear',{method:'POST',headers:{cookie:ca,'Content-Type':'application/json'},body:JSON.stringify({nombreCliente:'Prueba entrega',emailCliente:'manual@example.test',tipoEntrega,carrier:'ANDREANI',items:[{nombreProducto:'Producto manual',cantidad:1,precioUnitario:100}],...extra})})
    const rs=await crear('SUCURSAL_CORREO',{sucursalCorreo:'Sucursal ficticia',direccion:'No guardar como domicilio'});assert.equal(rs.status,200)
    const rd=await crear('ENVIO_DOMICILIO',{sucursalCorreo:'No corresponde',direccion:'Calle de prueba 123'});assert.equal(rd.status,200)
    const {pedido:s}=await rs.json(), {pedido:d}=await rd.json()
    assert.equal(s.sucursalCorreo,'Sucursal ficticia');assert.equal(s.direccion,null)
    assert.equal(d.direccion,'Calle de prueba 123');assert.equal(d.sucursalCorreo,null)
    const publicJson=await (await fetch(base+'/api/pedidos/public/'+s.publicToken)).json();assert.equal(publicJson.pedido.sucursalCorreo,'Sucursal ficticia')
    await prisma.pedidoItem.deleteMany({where:{pedidoId:{in:[s.id,d.id]}}});await prisma.pedido.deleteMany({where:{id:{in:[s.id,d.id]}}})
  })
  // Leave the local fixture ready for the browser suite.
  console.log('Integration database checks passed')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>prisma.$disconnect())
