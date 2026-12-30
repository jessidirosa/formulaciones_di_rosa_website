const assert=require('node:assert/strict')
const {test}=require('node:test')
const fs=require('node:fs')
require('ts-node').register({compilerOptions:{module:'CommonJS',moduleResolution:'node'}})
const {leerExcel}=require('../src/lib/laboratorio/importar.ts')
const ExcelJS=require('exceljs')
test('original workbook: consolidate names, preserve prices, article identifiers, history and unresolved formula refs',async()=>{
    const w=new ExcelJS.Workbook()
    const d=w.addWorksheet('COMPRA DROGAS'), e=w.addWorksheet('COMPRA ENVASES'), f=w.addWorksheet('FORMULAS Y COSTOS')
    d.getRow(3).values=['FECHA','DESCRIPCIÓN','','IMPORTE','DROGUERIA','IMPORTE FINAL (IVA INCLUIDO)']
    d.getRow(4).values=[new Date('2026-12-01'),'Insumo ficticio',null,100,'Proveedor',124]
    d.getRow(5).values=[new Date('2026-12-02'),' INSUMO FICTICIO ',null,200,'Proveedor',248]
    d.getRow(6).values=[new Date('2026-12-03'),null,null,50,'Proveedor',62]
    e.getRow(4).values=[null,'NOMBRE NUESTRO','ARTÍCULO','NOMBRE PRODUCTO','FECHA','PRECIO','PRECIO FINAL']
    e.getRow(5).values=[null,'Frasco','001A','Frasco transparente',new Date('2026-12-03'),25,31]
    e.getRow(6).values=[null,'Tapa','001A','Tapa blanca',new Date('2026-12-03'),5,null]
    f.getRow(3).values=[null,'Droga','Cant/total','$ x KG','FINAL']
    f.getRow(4).values=[null,'Insumo ficticio',0.1,248,0.0248]
    f.getRow(5).values=[null,'Frasco',1,31,31]
    f.getRow(6).values=[null,'Tapa',1,5,5]
    f.getRow(7).values=[null,'Insumo sin compra',0.2,0,0]
    f.getRow(8).values=[null,'Preparado ficticio 30 g',null,null,{formula:'SUM(E4:E7)',result:36.0248}]
    const data=await leerExcel(Buffer.from(await w.xlsx.writeBuffer()))
    assert.equal(data.insumos.length,4)
    assert.equal(data.compras.length,5)
    assert.equal(data.proveedores.length,1)
    assert.equal(data.compras[4].precioFinal,null)
    assert.equal(data.compras[0].precioNeto,'100.00000000')
    assert.equal(data.insumos[0].referenciaExcel,'248.00000000')
    assert.equal(data.insumos[2].articulo,'001A')
    assert.notEqual(data.insumos[2].codigo,data.insumos[3].codigo)
    assert.ok(data.compras.every(c=>c.historica&&c.cantidad===null&&c.importe===null))
    assert.ok(data.insumos.every(i=>i.stock===null))
    assert.equal(data.formulas.length,1)
    assert.equal(data.formulas[0].revisada,false)
    assert.equal(data.componentes[0].cantidad,'0.100000')
    assert.equal(data.componentes[3].insumoCodigo,null)
    assert.equal(data.piezas.length,2)
    assert.ok(data.piezas.every(p=>!p.validado))
})
if(process.env.LAB_ORIGINAL_XLSX)test('private original workbook preserves history and foreign-key references without inventory movements',async()=>{
    const d=await leerExcel(fs.readFileSync(process.env.LAB_ORIGINAL_XLSX))
    assert.ok(d.compras.length>1000)
    assert.ok(d.insumos.every(i=>i.stock===null))
    assert.ok(d.compras.every(c=>c.historica&&c.cantidad===null&&c.importe===null))
    assert.ok(d.formulas.every(f=>f.revisada===false))
    assert.ok(d.componentes.every(c=>c.validado===false))
    assert.equal(new Set(d.insumos.map(i=>i.codigo)).size,d.insumos.length)
    assert.equal(new Set(d.formulas.map(i=>i.codigo)).size,d.formulas.length)
    assert.equal(new Set(d.presentaciones.map(i=>i.codigo)).size,d.presentaciones.length)
})
