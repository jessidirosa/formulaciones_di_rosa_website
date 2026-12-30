/* Run ONLY against an isolated, already migrated localhost database named lab_test*. */
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const Module=require('node:module')
const path=require('node:path')
if(process.env.LAB_INTEGRATION!=='1')throw Error('Set LAB_INTEGRATION=1 only for an isolated test database.')
const url=new URL(process.env.DATABASE_URL||'')
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||!url.pathname.startsWith('/lab_test'))throw Error('A local lab_test* database is required; never use production.')
const old=Module._resolveFilename
Module._resolveFilename=function(request,...args){return old.call(this,request.startsWith('@/')?path.resolve(__dirname,'../src',request.slice(2)):request,...args)}
require('ts-node').register({compilerOptions:{module:'CommonJS',moduleResolution:'node'}})
const prisma=require('../src/lib/prisma.ts').default
const {ejecutarOperacion}=require('../src/lib/laboratorio/operaciones.ts')
const actor={id:1,nombre:'Test exclusivo'}
const codigo='TEST-'+randomUUID().slice(0,12)
const formulario=(data,solicitudId=randomUUID())=>{
    const f=new FormData()
    for(const [k,v] of Object.entries({codigo,solicitudId,...data}))f.set(k,String(v))
    return f
}
;(async()=>{
    try{
        await prisma.labInsumo.create({data:{codigo,nombre:'Insumo ficticio de prueba',unidad:'g'}})
        const inicial=await prisma.labInsumo.findUniqueOrThrow({where:{codigo}})
        await ejecutarOperacion(formulario({accion:'movimiento',tipoMovimiento:'CONTEO',cantidad:10,motivo:'Conteo inicial',stockVersion:inicial.actualizadoEn.toISOString()}),actor)
        const salida=()=>ejecutarOperacion(formulario({accion:'movimiento',tipoMovimiento:'SALIDA',cantidad:6,motivo:'Test simultáneo'}),actor)
        const resultados=await Promise.allSettled([salida(),salida()])
        assert.equal(resultados.filter(r=>r.status==='fulfilled').length,1)
        assert.equal((await prisma.labInsumo.findUniqueOrThrow({where:{codigo}})).stock.toString(),'4')
        await assert.rejects(()=>ejecutarOperacion(formulario({accion:'movimiento',tipoMovimiento:'CONTEO',cantidad:10,motivo:'Conteo viejo',stockVersion:inicial.actualizadoEn.toISOString()}),actor),/stock cambió/)
        const token=randomUUID(), compra={accion:'compra',fecha:'2026-12-29',cantidad:5,importe:20,ingresarStock:'si'}
        const intentos=await Promise.allSettled([ejecutarOperacion(formulario(compra,token),actor),ejecutarOperacion(formulario(compra,token),actor)])
        assert.equal(intentos.filter(r=>r.status==='fulfilled').length,1)
        assert.equal((await prisma.labInsumo.findUniqueOrThrow({where:{codigo}})).stock.toString(),'9')
        assert.equal(await prisma.labCompra.count({where:{insumoCodigo:codigo}}),1)
        assert.equal(await prisma.labMovimiento.count({where:{insumoCodigo:codigo}}),3)
        console.log('PASS concurrent withdrawals, stale counts, duplicate purchase protection and movement history')
    }finally{
        // Only this run's synthetic records, on the explicit local test database.
        await prisma.labMovimiento.deleteMany({where:{insumoCodigo:codigo}})
        await prisma.labCompra.deleteMany({where:{insumoCodigo:codigo}})
        await prisma.labInsumo.deleteMany({where:{codigo}})
        await prisma.$disconnect()
    }
})().catch(e=>{console.error(e);process.exitCode=1})
