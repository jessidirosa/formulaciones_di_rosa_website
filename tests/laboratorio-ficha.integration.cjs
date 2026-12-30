/* Run only on disposable localhost lab_test database. */
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const Module=require('node:module'),path=require('node:path')
const url=new URL(process.env.DATABASE_URL||'')
if(process.env.LAB_INTEGRATION!=='1'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||!url.pathname.startsWith('/lab_test'))throw Error('Disposable local database required.')
const old=Module._resolveFilename
Module._resolveFilename=function(request,...args){return old.call(this,request.startsWith('@/')?path.resolve(__dirname,'../src',request.slice(2)):request,...args)}
require('ts-node').register({compilerOptions:{module:'CommonJS',moduleResolution:'node'}})
const prisma=require('../src/lib/prisma.ts').default
const {ejecutarOperacion}=require('../src/lib/laboratorio/operaciones.ts')
const {costoPresentacion}=require('../src/lib/laboratorio/calculos.ts')
const actor={id:1,nombre:'Test exclusivo'}
const form=(obj,solicitudId=randomUUID())=>{const f=new FormData();for(const [k,v] of Object.entries({...obj,solicitudId}))f.set(k,String(v));return f}
const op=(obj,id)=>ejecutarOperacion(form(obj,id),actor)
;(async()=>{try{
 const common={accion:'alta-insumo',tipo:'MATERIA_PRIMA',unidad:'g',primera:'si',proveedor:'__nuevo__',nuevoProveedor:'Proveedor ficticio prueba',fechaCompra:'2025-01-01',cantidadCompra:'0,25',precio:'10.000',iva:'21',incluyeIva:'no',recibido:'si'}
 await op({...common,nombre:'MATERIA FICTICIA TEST',densidad:'2'})
 const i=await prisma.labInsumo.findFirstOrThrow({where:{nombre:'MATERIA FICTICIA TEST'}})
 assert.equal(i.stock.toString(),'250');assert.equal(i.costoUnitario.toString(),'12.1')
 const historical={...common,accion:'compra-unitaria',codigo:i.codigo,precio:'20.000',cantidadCompra:'',recibido:'no',nuevoProveedor:'Proveedor ficticio 2'}
 const token=randomUUID();await op(historical,token);await assert.rejects(()=>op(historical,token))
 const actual=await prisma.labInsumo.findUniqueOrThrow({where:{codigo:i.codigo}})
 assert.equal(actual.stock.toString(),'250');assert.equal(actual.costoUnitario.toString(),'24.2')
 assert.equal(await prisma.labCompra.count({where:{insumoCodigo:i.codigo}}),2)
 assert.equal(await prisma.labMovimiento.count({where:{insumoCodigo:i.codigo}}),1)
 await assert.rejects(()=>op({...common,nombre:'materia ficticia test'}),/Ya existe/)
 const choices=await Promise.allSettled([op({...common,nombre:'Insumo carrera ficticio'}),op({...common,nombre:'insumo carrera ficticio'})]);assert.equal(choices.filter(x=>x.status==='fulfilled').length,1)
 for(const [nombre,precio] of [['Envase ficticio test','100'],['Tapa ficticia test','25']])await op({...common,nombre,tipo:'ENVASE',unidad:'u',precio,iva:'0',cantidadCompra:'10'})
 const e=await prisma.labInsumo.findFirstOrThrow({where:{nombre:'Envase ficticio test'}}),t=await prisma.labInsumo.findFirstOrThrow({where:{nombre:'Tapa ficticia test'}})
 const ficha={codigo:'',version:'',nombre:'Preparado ficticio de prueba',lote:'30',unidad:'u',baseCantidad:'6',baseUnidad:'g',notas:'',confirmada:true,componentes:[{insumoCodigo:i.codigo,cantidad:'0,1',unidad:'ml',unidadPorcentaje:'',omitir:false}],presentaciones:[{codigo:'',nombre:'30 unidades',cantidad:'30',unidad:'u',extra:'0',piezas:[{insumoCodigo:e.codigo,cantidad:'1'},{insumoCodigo:t.codigo,cantidad:'1'}]},{codigo:'',nombre:'60 unidades',cantidad:'60',unidad:'u',extra:'0',piezas:[{insumoCodigo:e.codigo,cantidad:'1'},{insumoCodigo:t.codigo,cantidad:'1'}]}]}
 const result=await op({accion:'guardar-ficha',ficha:JSON.stringify(ficha)})
 const saved=await prisma.labFormula.findUniqueOrThrow({where:{codigo:result.codigo},include:{componentes:{include:{insumo:true}},presentaciones:{include:{componentesKit:true,envase:{include:{piezas:{include:{insumo:true}}}}}}}})
 assert.equal(saved.componentes[0].cantidad.toString(),'0.2')
 assert.equal(saved.componentes[0].cantidadIngresada.toString(),'0.1')
 assert.equal(costoPresentacion({...saved.presentaciones.find(x=>x.nombre==='30 unidades'),formula:saved}).toString(),'129.84')
 assert.equal(costoPresentacion({...saved.presentaciones.find(x=>x.nombre==='60 unidades'),formula:saved}).toString(),'134.68')
 const edit={...ficha,codigo:saved.codigo,version:saved.actualizadoEn.toISOString(),componentes:[{...ficha.componentes[0],id:saved.componentes[0].id,cantidad:'10',unidad:'%',unidadPorcentaje:'g'}],presentaciones:ficha.presentaciones.map(p=>({...p,codigo:saved.presentaciones.find(x=>x.nombre===p.nombre).codigo}))}
 await op({accion:'guardar-ficha',ficha:JSON.stringify(edit)})
 assert.equal((await prisma.labComponente.findUniqueOrThrow({where:{id:saved.componentes[0].id}})).cantidad.toString(),'0.6')
 await assert.rejects(()=>op({accion:'guardar-ficha',ficha:JSON.stringify(edit)}),/ficha cambió/)
 const before=await prisma.labFormula.count()
 await assert.rejects(()=>op({accion:'guardar-ficha',ficha:JSON.stringify({...ficha,componentes:[{...ficha.componentes[0],insumoCodigo:'NOEXISTE'}]})}))
 assert.equal(await prisma.labFormula.count(),before)
 console.log('PASS real purchase with IVA, historical stock isolation, maximum price, duplicate and race protection, decimal density, percentages, multiple packages, scaling and stale revision')
}finally{await prisma.$disconnect()}})().catch(e=>{console.error(e);process.exitCode=1})
