const assert=require("node:assert/strict")
const {test}=require("node:test")
require("ts-node").register({compilerOptions:{module:"CommonJS",moduleResolution:"node"}})
const {datosIniciales,siguienteCodigo,validarFormula,costoLote,validarPresentacion,validarFicha,desglosarCosto,numeroValido}=require("../src/app/prueba-inventario/modelo-demo.ts")

test("demo reflects one common formula and two independent presentations",()=>{
    const d=datosIniciales()
    assert.equal(d.presentaciones.length,2)
    assert.ok(d.presentaciones.every(p=>p.formulaCodigo===d.formulas[0].codigo))
    assert.equal(costoLote(d.formulas[0],d.insumos),360)
    assert.deepEqual(desglosarCosto(d.presentaciones[0],d.formulas,d.insumos),{materiales:360,envase:550,total:910})
    assert.deepEqual(desglosarCosto(d.presentaciones[1],d.formulas,d.insumos),{materiales:720,envase:700,total:1420})
})
test("new demo insumo can be referenced by a new multi-component formula and reused by new presentations",()=>{
    const d=datosIniciales()
    const nuevo={codigo:siguienteCodigo("I",d.insumos),nombre:"Insumo ficticio C",tipo:"Materia prima",unidad:"g",stock:null,minimo:10,costo:4}
    d.insumos.push(nuevo)
    const formula={codigo:siguienteCodigo("F",d.formulas),nombre:"Ficha ficticia B",lote:100,unidad:"g",componentes:[{insumoCodigo:d.insumos[0].codigo,cantidad:40},{insumoCodigo:nuevo.codigo,cantidad:60}],revisada:true}
    assert.equal(validarFormula(formula,d.insumos),null)
    assert.equal(costoLote(formula,d.insumos),720)
    d.formulas.push(formula)
    const p={...d.presentaciones[0],codigo:siguienteCodigo("P",d.presentaciones),formulaCodigo:formula.codigo,nombre:"Ficha B · 50 g",cantidad:50}
    assert.equal(validarPresentacion(p,d.formulas,d.insumos),null)
    assert.equal(desglosarCosto(p,d.formulas,d.insumos).total,910)
    nuevo.costo=10
    assert.equal(costoLote(formula,d.insumos),1080)
    assert.equal(desglosarCosto(p,d.formulas,d.insumos).total,1090)
    assert.equal(nuevo.stock,null)
})
test("demo rejects unknown, duplicate, packaging-as-ingredient and invalid quantities",()=>{
    const d=datosIniciales(), f=d.formulas[0]
    for(const componentes of [[],[{insumoCodigo:"DESCONOCIDO",cantidad:1}],[{insumoCodigo:"DEMO-I02",cantidad:2}],[{insumoCodigo:"DEMO-I01",cantidad:0}],[...f.componentes,...f.componentes]]){
        assert.ok(validarFormula({...f,componentes},d.insumos))
        assert.equal(costoLote({...f,componentes},d.insumos),null)
    }
    assert.equal(numeroValido(1.5,"u"),false)
    assert.equal(numeroValido(0,"g",true),true)
})
test("demo cost remains unconfirmed if quantities, formula, packaging or units are not confirmed",()=>{
    const d=datosIniciales(),p=d.presentaciones[0]
    assert.equal(desglosarCosto({...p,revisada:false},d.formulas,d.insumos).total,null)
    assert.equal(desglosarCosto(p,[{...d.formulas[0],revisada:false}],d.insumos).total,null)
    assert.equal(desglosarCosto({...p,unidad:"ml"},d.formulas,d.insumos).total,null)
    assert.equal(desglosarCosto({...p,envaseCodigo:"DEMO-I01"},d.formulas,d.insumos).total,null)
    assert.equal(desglosarCosto({...p,unidadesEnvase:1.5},d.formulas,d.insumos).total,null)
    assert.equal(desglosarCosto(p,d.formulas,d.insumos.map(i=>i.codigo===p.envaseCodigo?{...i,costo:null}:i)).total,null)
})

test("one prepared-product card validates all sizes instead of saving unrelated records",()=>{
    const d=datosIniciales(), f=d.formulas[0]
    assert.equal(f.lote,d.presentaciones[0].cantidad)
    assert.equal(validarFicha(f,d.presentaciones,d.insumos),null)
    assert.ok(validarFicha(f,[],d.insumos))
    assert.ok(validarFicha(f,[...d.presentaciones,d.presentaciones[0]],d.insumos))
    assert.ok(validarFicha(f,[{...d.presentaciones[0],formulaCodigo:"other"}],d.insumos))
    assert.ok(validarFicha(f,[{...d.presentaciones[0],unidad:"ml"}],d.insumos))
    assert.equal(validarFicha({...f,revisada:false},d.presentaciones.map(p=>({...p,revisada:false})),d.insumos),null)
    assert.equal(desglosarCosto(d.presentaciones[1],[{...f,revisada:false}],d.insumos).total,null)
})
test("common composition expressed for a familiar size scales both up and down without copying the ingredients",()=>{
    const d=datosIniciales(),p=d.presentaciones[0]
    assert.equal(d.formulas[0].lote,30)
    assert.equal(desglosarCosto({...p,cantidad:15},d.formulas,d.insumos).materiales,180)
    assert.equal(desglosarCosto({...p,cantidad:90},d.formulas,d.insumos).materiales,1080)
    d.insumos[0].costo=20
    assert.equal(desglosarCosto(p,d.formulas,d.insumos).total,1150)
    assert.equal(desglosarCosto(d.presentaciones[1],d.formulas,d.insumos).total,1900)
})
