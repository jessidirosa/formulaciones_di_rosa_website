/* Strictly disposable local PostgreSQL fixture, never production. */
const assert=require('node:assert/strict'),Module=require('node:module'),path=require('node:path')
const url=new URL(process.env.DATABASE_URL||'')
if(process.env.LAB_INTEGRATION!=='1'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||!url.pathname.startsWith('/lab_test'))throw Error('Disposable local database required.')
const old=Module._resolveFilename
Module._resolveFilename=function(request,...args){return old.call(this,request.startsWith('@/')?path.resolve(__dirname,'../src',request.slice(2)):request,...args)}
require('ts-node').register({compilerOptions:{module:'CommonJS',moduleResolution:'node'}})
const prisma=require('../src/lib/prisma.ts').default
const {demandaProduccion,pedidosDelInsumo}=require('../src/lib/laboratorio/demanda-produccion.ts')
;(async()=>{try{
 const p=await prisma.producto.create({data:{nombre:'Preparado ficticio plan',slug:'plan-test',precio:100,presentaciones:{create:{nombre:'30 g',precio:100}}},include:{presentaciones:true}})
 const v=p.presentaciones[0]
 const b=await prisma.producto.create({data:{nombre:'Otro ficticio sin ficha',slug:'plan-test-other',precio:100}})
 await prisma.labInsumo.createMany({data:[{codigo:'PLAN-M',nombre:'Materia ficticia plan',unidad:'g',stock:10,minimo:2},{codigo:'PLAN-E',nombre:'Frasco ficticio plan',tipo:'ENVASE',unidad:'u',stock:20},{codigo:'PLAN-T',nombre:'Tapa ficticia plan',tipo:'ENVASE',unidad:'u',stock:null}]})
 await prisma.labFormula.create({data:{codigo:'PLAN-F',nombre:'Fórmula ficticia plan',lote:30,unidad:'g',revisada:true,esperados:1,componentes:{create:{insumoCodigo:'PLAN-M',cantidad:5,unidad:'g',validado:true}}}})
 await prisma.labEnvase.create({data:{codigo:'PLAN-ENV',nombre:'Envase ficticio plan',revisado:true,piezas:{create:[{insumoCodigo:'PLAN-E',cantidad:1,validado:true},{insumoCodigo:'PLAN-T',cantidad:1,validado:true}]}}})
 await prisma.labPresentacion.create({data:{codigo:'PLAN-P',nombre:'Ficha ficticia plan',cantidad:30,unidad:'g',revisada:true,formulaCodigo:'PLAN-F',envaseCodigo:'PLAN-ENV',productoId:p.id,presentacionId:v.id,vinculoTipo:'VARIANTE'}})
 let n=0
 async function order(cantidad,opts={}){
   const o=await prisma.pedido.create({data:{numero:'PLAN-'+(++n),nombreCliente:'Cliente ficticio '+n,subtotal:100,total:100,costoEnvio:0,estado:opts.estado??'confirmado',items:{create:{nombreProducto:opts.nombre??p.nombre+' ('+v.nombre+')',cantidad,subtotal:100,productoId:opts.pid??null,notas:opts.notas}}},include:{items:true}})
   if(opts.interno)await prisma.estadoProduccion.create({data:{pedidoId:o.id,estado:opts.interno}})
   if(opts.preparado)await prisma.preparacionItem.create({data:{pedidoItemId:o.items[0].id}})
 }
 await order(3);await order(2,{estado:'en_produccion',pid:p.id});await order(4,{interno:'EN_ESPERA'});await order(11,{interno:'FINALIZADO'});await order(12,{preparado:true});await order(14,{estado:'pendiente'});await order(15,{estado:'cancelado'});await order(1,{notas:'Ficticia personalizada'});await order(2,{nombre:b.nombre,pid:b.id})
 const snapshot=async()=>JSON.stringify(await Promise.all([prisma.pedido.findMany({orderBy:{id:'asc'}}),prisma.pedidoItem.findMany({orderBy:{id:'asc'}}),prisma.estadoProduccion.findMany({orderBy:{pedidoId:'asc'}}),prisma.preparacionItem.findMany({orderBy:{pedidoItemId:'asc'}}),prisma.labInsumo.findMany({orderBy:{codigo:'asc'}}),prisma.labMovimiento.count()]))
 const before=await snapshot()
 const r=await demandaProduccion(false),w=await demandaProduccion(true)
 assert.deepEqual([r.unidades,r.unidadesCalculadas,r.unidadesEspera,r.pendientes],[8,5,4,2])
 assert.deepEqual([w.unidades,w.unidadesCalculadas,w.unidadesEspera],[12,9,4])
 assert.equal(r.materiales.find(x=>x.codigo==='PLAN-M').faltante,'15')
 assert.equal(w.materiales.find(x=>x.codigo==='PLAN-M').necesario,'45')
 assert.equal(r.materiales.find(x=>x.codigo==='PLAN-E').necesario,'5')
 assert.equal(r.materiales.find(x=>x.codigo==='PLAN-T').estado,'sin-contar')
 assert.equal(r.pedidosEspera,1)
 const materiales=await pedidosDelInsumo('PLAN-M',false,1),espera=await pedidosDelInsumo('PLAN-M',true,1),envase=await pedidosDelInsumo('PLAN-E',true,1)
 assert.deepEqual(materiales.pedidos.map(p=>[p.numero,p.necesario,p.enEspera]),[['PLAN-1','15',false],['PLAN-2','10',false]])
 assert.deepEqual(espera.pedidos.map(p=>[p.numero,p.necesario,p.enEspera]),[['PLAN-1','15',false],['PLAN-2','10',false],['PLAN-3','20',true]])
 assert.deepEqual(envase.pedidos.map(p=>[p.numero,p.necesario]),[['PLAN-1','3'],['PLAN-2','2'],['PLAN-3','4']])
 assert.equal(materiales.pedidos[0].productos[0].unidades,3)
 assert.equal((await pedidosDelInsumo('NO-EXISTE',false,1)).total,0)
 assert.equal((await pedidosDelInsumo('PLAN-M',false,999)).pagina,1)
 assert.ok(materiales.pedidos.every(p=>!('nombreCliente' in p)))
 assert.equal(await snapshot(),before)
 console.log('PASS PostgreSQL: pending groups, paid/active scope, checklist, completed/waiting/custom exclusions, packaging, inventory and orders unchanged')
}finally{await prisma.$disconnect()}})().catch(e=>{console.error(e);process.exitCode=1})
