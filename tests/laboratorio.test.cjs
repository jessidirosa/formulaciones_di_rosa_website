const assert=require('node:assert/strict')
const {test}=require('node:test')
const fs=require('node:fs')
const path=require('node:path')
require('ts-node').register({compilerOptions:{module:'CommonJS',moduleResolution:'node'}})
const {dec,numero,calcularMovimiento,estadoStock,precioUnitario,costoFormula,costoPresentacion,cantidadValida}=require('../src/lib/laboratorio/calculos.ts')
const {leerExcel,resumenImportacion,validarZip}=require('../src/lib/laboratorio/importar.ts')
const ExcelJS=require('exceljs')
test('unknown stock never means zero; explicit count required',()=>{
    assert.equal(estadoStock({stock:null,minimo:dec(10)}),'Sin contar')
    assert.throws(()=>calcularMovimiento(null,'ENTRADA',dec(2)),/conteo físico/)
    assert.equal(calcularMovimiento(null,'CONTEO',dec(0)).toString(),'0')
    assert.equal(estadoStock({stock:dec(0),minimo:null}),'Agotado')
})
test('stock adjustments are decimal-safe and reject negative or excessive withdrawals',()=>{
    assert.equal(calcularMovimiento(dec('0.1'),'ENTRADA',dec('0.2')).toString(),'0.3')
    assert.equal(calcularMovimiento(dec(3),'SALIDA',dec(3)).toString(),'0')
    assert.throws(()=>calcularMovimiento(dec(3),'SALIDA',dec(4)),/supera/)
    assert.throws(()=>calcularMovimiento(dec(3),'CONTEO',dec(-1)),/inválida/)
    assert.throws(()=>calcularMovimiento(dec(3),'ENTRADA',dec(0)),/mayor/)
    assert.throws(()=>cantidadValida('u',dec('1.5')),/enteras/)
    assert.equal(estadoStock({stock:dec(5),minimo:dec(5)}),'Bajo mínimo')
})
test('decimal validation distinguishes unknown and zero, refuses invalid or overflowing input',()=>{
    assert.equal(numero('', 'importe',{optional:true}),null)
    assert.equal(numero('0','importe').toString(),'0')
    assert.equal(numero('1,25','cantidad').toString(),'1.25')
    for(const n of ['-2','NaN','1e9','1.000,25','0.0000001','1000000000000']) assert.throws(()=>numero(n,'cantidad'))
    assert.throws(()=>precioUnitario(dec('999999999999'),dec('0.000001')),/límite/)
    assert.equal(precioUnitario(dec(2500),dec(1000)).toString(),'2.5')
})
const i={unidad:'g',activo:true,costoUnitario:dec('2.5')}
const c={tipo:'Insumo',validado:true,cantidad:dec(10),unidad:'g',insumo:i}
const f={revisada:true,lote:dec(100),unidad:'g',esperados:1,componentes:[c]}
test('formula cost refuses missing confirmations, changed units, archived inputs and absent components',()=>{
    assert.equal(costoFormula(f).conocido.toString(),'25')
    assert.equal(costoFormula(f).completo,true)
    for(const value of [{...f,revisada:false},{...f,esperados:2},{...f,componentes:[{...c,validado:false}]},{...f,componentes:[{...c,unidad:'ml'}]},{...f,componentes:[{...c,insumo:{...i,activo:false}}]},{...f,componentes:[{...c,insumo:{...i,costoUnitario:null}}]}])assert.equal(costoFormula(value).completo,false)
    assert.equal(costoFormula({...f,componentes:[c,{...c,tipo:'Envase'}]}).conocido.toString(),'25')
})
const envase={revisado:true,extraConfirmado:dec(3),piezas:[{validado:true,cantidad:dec(1),insumo:{unidad:'u',costoUnitario:dec(20),activo:true}}]}
const p={revisada:true,cantidad:dec(50),unidad:'g',formula:f,envase,componentesKit:[]}
test('presentation cost only after explicit linear scaling and complete packaging; kits and g/ml not guessed',()=>{
    assert.equal(costoPresentacion(p).toString(),'35.5')
    for(const value of [{...p,revisada:false},{...p,unidad:'ml'},{...p,componentesKit:[{}]},{...p,envase:null},{...p,envase:{...envase,revisado:false}},{...p,envase:{...envase,extraConfirmado:null}},{...p,formula:{...f,revisada:false}}])assert.equal(costoPresentacion(value),null)
})
async function fixture(options={}){
    const w=new ExcelJS.Workbook()
    function sheet(name,headers,rows){const s=w.addWorksheet(name);s.addRow(['Prueba']);s.addRow(['Datos ficticios']);s.addRow(headers);for(const r of rows)s.addRow(r)}
    sheet('Insumos',['ID','Insumo','Cantidad','Unitario','Origen','Notas'],[['I1','Insumo ficticio',1000,0,'Drogas','Verificar unidad'],['I2','Frasco ficticio',1,20,'Envases','']])
    sheet('Fórmulas',['ID','Formula','Lote','Unidad','Esperados'],[['F1','Ficha ficticia',100,'g',1]])
    sheet('Detalle',['Formula','Insumo','Modo','Cantidad','Tipo','Dato'],[['F1',options.missing?'I99':'I1','Ficha',10,'Insumo',10]])
    sheet('Compras',['Insumo','Fecha','Importe','Proveedor'],[['I1',new Date('2026-12-01T00:00:00Z'),50,'Proveedor ficticio'],['I2',new Date('2026-12-02T00:00:00Z'),20,'12345']])
    sheet('Envases',['ID','Costo','PiezaA','PiezaB','PiezaC','NombreA','Extra'],[['E1',20,'I2',null,null,'Frasco ficticio',0]])
    sheet('Catálogo',['ID','Producto','Variante','Final','Formula','Envase','Conocido','Estado','Unidad'],[['P1','Producto ficticio','50 g',50,'F1','E1',25,'Estimado','g']])
    sheet('Kits',['Kit','Producto','Unidades'],[])
    return Buffer.from(await w.xlsx.writeBuffer())
}
test('Excel import preserves IDs, cached zero, source rows and purchase history without inventing stock, suppliers or confirmed units',async()=>{
    const d=await leerExcel(await fixture())
    assert.deepEqual(resumenImportacion(d),{insumos:2,proveedores:1,compras:2,formulas:1,componentes:1,envases:1,piezas:1,presentaciones:1,kits:0})
    assert.equal(d.insumos[0].referenciaExcel,'0.00000000')
    assert.ok(d.insumos.every(i=>i.stock===null&&i.unidad===null&&i.costoUnitario===undefined))
    assert.ok(d.compras.every(c=>c.historica===true&&c.unidad===undefined))
    assert.equal(d.compras[1].claveProveedor,null)
    assert.equal(d.componentes[0].validado,false)
    assert.equal(d.formulas[0].revisada,false)
    assert.equal(d.presentaciones[0].productoId,undefined)
    assert.equal(d.presentaciones[0].origen.datos.Estado,'Estimado')
})
test('invalid references and malformed or oversized XLSX are rejected before any database write',async()=>{
    await assert.rejects(()=>fixture({missing:true}).then(leerExcel),/inexistente/)
    assert.throws(()=>validarZip(Buffer.alloc(4000001)),/4 MB/)
    assert.throws(()=>validarZip(Buffer.from('not a zip')),/4 MB|válido/)
})
test('migration touches exclusively new lab tables, with row security and stock checks',()=>{
    const sql=fs.readFileSync(path.join(__dirname,'../prisma/migrations/20261229170000_laboratorio/migration.sql'),'utf8')
    assert.ok(!/\b(?:DROP|TRUNCATE|DELETE FROM)\b/i.test(sql))
    assert.ok([...sql.matchAll(/(?:CREATE TABLE|ALTER TABLE)\s+"([^"]+)"/g)].every(x=>x[1].startsWith('Lab')))
    assert.match(sql,/ENABLE ROW LEVEL SECURITY/)
    assert.match(sql,/REVOKE ALL ON TABLE/)
    assert.match(sql,/LabMovimiento_saldo_check/)
    assert.match(sql,/LabCompra_solicitudId_key/)
})
if(process.env.LAB_TEST_XLSX)test('user workbook parses privately without persisting records',async()=>{
    const data=await leerExcel(fs.readFileSync(process.env.LAB_TEST_XLSX))
    assert.deepEqual(resumenImportacion(data),{insumos:294,proveedores:8,compras:657,formulas:227,componentes:990,envases:30,piezas:46,presentaciones:356,kits:8})
    assert.ok(data.insumos.every(i=>i.stock===null&&i.unidad===null))
})
