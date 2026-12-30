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
    const formula={codigo:siguienteCodigo("F",d.formulas),nombre:"Ficha ficticia B",lote:100,unidad:"g",componentes:[{insumoCodigo:d.insumos[0].codigo,cantidad:40,unidad:"g"},{insumoCodigo:nuevo.codigo,cantidad:60,unidad:"g"}],revisada:true}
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
    for(const componentes of [[],[{insumoCodigo:"DESCONOCIDO",cantidad:1,unidad:"g"}],[{insumoCodigo:"DEMO-I02",cantidad:2,unidad:"u"}],[{insumoCodigo:"DEMO-I01",cantidad:0,unidad:"g"}],[...f.componentes,...f.componentes]]){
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
    assert.equal(desglosarCosto({...p,envases:[{insumoCodigo:"DEMO-I01",cantidad:1}]},d.formulas,d.insumos).total,null)
    assert.equal(desglosarCosto({...p,envases:[{insumoCodigo:"DEMO-I02",cantidad:1.5}]},d.formulas,d.insumos).total,null)
    assert.equal(desglosarCosto(p,d.formulas,d.insumos.map(i=>i.codigo===p.envases[0].insumoCodigo?{...i,costo:null}:i)).total,null)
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

const {decimal,decimalPrecio,precioFinal,precioNeto,precioValido,compraValida,resumenPrecios,factorPrecio,unidadPrecio,fechaValida}=require("../src/app/prueba-inventario/precios-demo.ts")
const {insumosConCosto}=require("../src/app/prueba-inventario/modelo-demo.ts")

test("Argentina decimal notation accepts subgram quantities without treating comma as thousands",()=>{
    for(const [s,n] of [["0,1",0.1],["0.1",0.1],["0,000001",0.000001],[",025",0.025],["12000",12000]])assert.equal(decimal(s),n)
    for(const s of ["","0,","1.000,25","1,000.25","1e3","-1","0,0000001","a"])assert.ok(Number.isNaN(decimal(s)))
    const d=datosIniciales(),f={...d.formulas[0],componentes:[{insumoCodigo:"DEMO-I01",cantidad:decimal("0,1"),unidad:"g"}]}
    assert.equal(validarFormula(f,d.insumos),null)
    assert.ok(Math.abs(costoLote(f,d.insumos)-1.2)<1e-9)
    assert.equal(numeroValido(decimal("0,1"),"u"),false)
})

test("commercial unit billed per kg/litre/unit, editable IVA included or excluded exactly once",()=>{
    assert.equal(unidadPrecio("g"),"kg")
    assert.equal(unidadPrecio("ml"),"litro")
    assert.equal(factorPrecio("g"),1000)
    assert.equal(factorPrecio("ml"),1000)
    assert.equal(factorPrecio("u"),1)
    const net={precio:10000,iva:21,incluyeIva:false},gross={precio:12100,iva:21,incluyeIva:true}
    assert.equal(precioFinal(net),12100)
    assert.equal(precioFinal(gross),12100)
    assert.equal(precioNeto(gross),10000)
    assert.equal(precioFinal({precio:10000,iva:10.5,incluyeIva:false}),11050)
    assert.equal(precioFinal({precio:10000,iva:0,incluyeIva:false}),10000)
    assert.equal(precioValido({...net,iva:101}),false)
    assert.equal(precioValido({...net,iva:NaN}),false)
})

test("compare gross prices, preserve history, detect latest purchase and lowest latest supplier separately from historical minimum",()=>{
    const compra=(proveedor,fecha,precio,iva=21,incluyeIva=false)=>({insumo:"I1",proveedor,fecha,precio,iva,incluyeIva,cantidad:0.25})
    const c=[compra("B","2026-12-23",12500,21,true),compra("A","2026-12-20",12000,21,false),compra("A","2026-12-01",10000,21,true),compra("B","2026-12-02",13000,21,true)]
    const r=resumenPrecios(c,null)
    assert.equal(r.maximo,14520)
    assert.equal(r.ultimo.proveedor,"B")
    assert.equal(r.minimo.proveedor,"A")
    assert.equal(precioFinal(r.minimo),10000)
    assert.equal(r.mejorUltimo.proveedor,"B")
    assert.equal(r.cambios.get(c[1]).importe,4520)
    assert.equal(r.cambios.get(c[0]).importe,-500)
    assert.deepEqual(c.map(x=>x.fecha),["2026-12-23","2026-12-20","2026-12-01","2026-12-02"])
    assert.equal(resumenPrecios(c,{precio:16000,iva:0,incluyeIva:true}).maximo,16000)
    assert.equal(resumenPrecios([],null).maximo,null)
})

test("cost calculated from one master insumo and its own purchases; other insumos are not affected",()=>{
    const d=datosIniciales()
    const compra={insumo:"DEMO-I01",proveedor:"Prueba",fecha:"2026-12-29",precio:20000,iva:21,incluyeIva:false,cantidad:0.25}
    const updated=insumosConCosto(d.bases,[compra,...d.compras])
    assert.equal(updated[0].costo,24.2)
    assert.equal(updated[1].costo,550)
    assert.equal(updated[2].costo,null)
    assert.equal(desglosarCosto(d.presentaciones[0],d.formulas,updated).total,1276)
    assert.equal(desglosarCosto(d.presentaciones[1],d.formulas,updated).total,2152)
    const litros={...d.bases[2],referencia:{precio:40000,iva:21,incluyeIva:false}}
    assert.equal(insumosConCosto([litros],[])[0].costo,48.4)
})

test("purchases must have provider and valid date, allow unknown historical quantity, reject fractional packaging units",()=>{
    const c={proveedor:"Prueba",fecha:"2026-12-29",precio:10000,iva:21,incluyeIva:false,cantidad:0.1}
    const hoy="2026-12-29"
    assert.equal(compraValida(c,"g",hoy),true)
    assert.equal(compraValida({...c,cantidad:null},"g",hoy),true)
    assert.equal(compraValida(c,"u",hoy),false)
    assert.equal(compraValida({...c,proveedor:""},"g",hoy),false)
    assert.equal(compraValida({...c,fecha:"2026-12-30"},"g",hoy),false)
    assert.equal(fechaValida("2026-02-30",hoy),false)
    assert.equal(compraValida({...c,precio:NaN},"g",hoy),false)
})


test("price field understands Argentine thousands without changing quantity parsing",()=>{
    assert.equal(decimalPrecio("12.000"),12000)
    assert.equal(decimalPrecio("12.000,50"),12000.5)
    assert.equal(decimalPrecio("12000,50"),12000.5)
    assert.equal(decimalPrecio("1.234.567,89"),1234567.89)
    assert.equal(decimalPrecio("0,1"),0.1)
    assert.equal(decimal("0.001"),0.001)
    assert.ok(Number.isNaN(decimalPrecio("1.00.000")))
    assert.ok(Number.isNaN(decimalPrecio("12.34")))
})

const {buscarInventario,nombreDuplicado,prepararCompra,leerAvisoReposicion,estadoStock,esFaltante}=require("../src/app/prueba-inventario/inventario-demo.ts")

test("inventory search tolerates accents, case and spaces, and preserves distinct records",()=>{
    const d=datosIniciales()
    const bases=[...d.bases,{...d.bases[0],codigo:"DEMO-NEW",nombre:"Insumo fictício Café"}]
    assert.deepEqual(buscarInventario(bases,"  CAFE   FICTICIO ","").lista.map(i=>i.codigo),["DEMO-NEW"])
    assert.deepEqual(buscarInventario(bases,"demo-i01","").lista.map(i=>i.codigo),["DEMO-I01"])
    assert.equal(buscarInventario(bases,"","").lista.length,bases.length)
    assert.equal(nombreDuplicado(bases,"  INSUMO FICTICIO   CAFE "),true)
    assert.equal(nombreDuplicado(bases,"Insumo ficticio Café distinto"),false)
})

test("only an unmatched nonempty query offers creation; stock filters cannot hide duplicate inputs",()=>{
    const d=datosIniciales(),b=d.bases
    const oculto=buscarInventario(b,"Insumo de muestra A","faltantes")
    assert.equal(oculto.encontrados.length,1)
    assert.equal(oculto.lista.length,0)
    assert.equal(oculto.nombreNuevo,null)
    assert.equal(buscarInventario(b,"  Insumo nuevo   prueba ","").nombreNuevo,"Insumo nuevo prueba")
    assert.equal(buscarInventario(b,"   ","").nombreNuevo,null)
    assert.equal(buscarInventario(b,"x".repeat(121),"").nombreNuevo,null)
})

test("quick purchase attaches only to the selected insumo and updates only its stock when received",()=>{
    const d=datosIniciales()
    const c={proveedor:"Proveedor de prueba B",fecha:"2026-12-20",precio:20000,iva:21,incluyeIva:false,cantidad:0.25}
    const res=prepararCompra(d.bases[0],c)
    assert.equal(res.ok,true)
    assert.equal(res.registro.compra.insumo,"DEMO-I01")
    assert.equal(res.registro.compra.ingresoStock,true)
    assert.equal(res.registro.movimiento.insumo,"DEMO-I01")
    assert.equal(res.registro.movimiento.cantidad,250)
    assert.equal(res.registro.movimiento.saldo,1000)
    const costos=insumosConCosto(d.bases,[res.registro.compra,...d.compras])
    assert.equal(costos[0].costo,24.2)
    assert.equal(costos[1].costo,550)
    assert.equal(d.bases[0].stock,750)
    const sinRecibir=prepararCompra(d.bases[0],c,false)
    assert.equal(sinRecibir.ok,true)
    assert.equal(sinRecibir.registro.movimiento,null)
    assert.equal(sinRecibir.registro.compra.ingresoStock,false)
    const inicial=prepararCompra(d.bases[2],c)
    assert.equal(inicial.ok,true)
    assert.equal(inicial.registro.movimiento.saldo,250)
    assert.equal(inicial.registro.movimiento.cantidad,250)
    assert.equal(prepararCompra(d.bases[0],{...c,cantidad:null},false).registro.movimiento,null)
    assert.equal(prepararCompra(d.bases[0],{...c,cantidad:null},true).ok,false)
    assert.equal(prepararCompra(d.bases[1],c,true).ok,false)
    assert.equal(prepararCompra({...d.bases[0],stock:999999999999},c,true).ok,false)
})

test("first purchase from an unmatched search can start stock or save only the linked price history",()=>{
    const d=datosIniciales()
    const nombre=buscarInventario(d.bases,"Insumo ficticio nuevo","").nombreNuevo
    const nuevo={codigo:siguienteCodigo("I",d.bases),nombre,tipo:"Materia prima",unidad:"g",stock:null,minimo:null,referencia:null}
    const c={proveedor:"Proveedor nuevo",fecha:"2026-12-20",precio:10000,iva:21,incluyeIva:false,cantidad:0.1}
    const resultado=prepararCompra(nuevo,c,false)
    assert.equal(resultado.ok,true)
    assert.equal(resultado.registro.compra.insumo,nuevo.codigo)
    assert.equal(resultado.registro.compra.ingresoStock,false)
    const entrada=prepararCompra(nuevo,c)
    assert.equal(entrada.ok,true)
    assert.equal(entrada.registro.compra.ingresoStock,true)
    assert.equal(entrada.registro.movimiento.saldo,100)
    const siguiente=prepararCompra({...nuevo,stock:entrada.registro.movimiento.saldo},{...c,cantidad:0.025})
    assert.equal(siguiente.registro.movimiento.saldo,125)
    assert.ok(d.compras.every(c=>c.ingresoStock===false))
    assert.equal(resultado.registro.movimiento,null)
    const insumos=insumosConCosto([...d.bases,nuevo],[resultado.registro.compra,...d.compras])
    assert.equal(insumos.at(-1).stock,null)
    assert.equal(insumos.at(-1).costo,12.1)
    assert.equal(buscarInventario(insumos,nombre,"").nombreNuevo,null)
    assert.equal(buscarInventario(insumos,nombre,"").lista.length,1)
    assert.equal(resumenPrecios([resultado.registro.compra],nuevo.referencia).ultimo.proveedor,"Proveedor nuevo")
    assert.equal(prepararCompra(nuevo,{...c,proveedor:""},false).ok,false)
})

test("optional replenishment threshold never treats unknown stock as low or hides zero stock",()=>{
    assert.equal(leerAvisoReposicion("","g"),null)
    assert.equal(leerAvisoReposicion("   ","ml"),null)
    assert.equal(leerAvisoReposicion("0,1","g"),0.1)
    assert.equal(leerAvisoReposicion("0","u"),0)
    assert.ok(Number.isNaN(leerAvisoReposicion("-1","g")))
    assert.ok(Number.isNaN(leerAvisoReposicion("0,1","u")))
    for(const [stock,minimo,estado,faltante] of [[null,10,"Pendiente de conteo",false],[0,null,"Agotado",true],[0,10,"Agotado",true],[10,null,"Disponible",false],[10,10,"Bajo mínimo",true],[9,10,"Bajo mínimo",true],[11,10,"Disponible",false]]){
        assert.equal(estadoStock({stock,minimo}),estado)
        assert.equal(esFaltante({stock,minimo}),faltante)
    }
    const d=datosIniciales()
    const items=[{...d.bases[0],stock:0,minimo:null},{...d.bases[1],stock:1,minimo:null},{...d.bases[2],stock:null,minimo:100}]
    assert.deepEqual(buscarInventario(items,"","faltantes").lista.map(i=>i.codigo),[items[0].codigo])
})

const {resolverComponente,convertirCantidad}=require("../src/app/prueba-inventario/conversion-demo.ts")
const {costoEnvases}=require("../src/app/prueba-inventario/modelo-demo.ts")
test("inventory types and stock filters are independent; search includes commercial name and article without duplicates",()=>{
    const d=datosIniciales()
    assert.ok(d.bases.every(i=>["Materia prima","Envase"].includes(i.tipo)))
    const porTipo=buscarInventario(d.bases,"","","Materia prima").lista
    assert.deepEqual(porTipo.map(v=>v.codigo),["DEMO-I01","DEMO-I03"])
    assert.deepEqual(buscarInventario(d.bases,"FR30","","Envase").lista.map(v=>v.codigo),["DEMO-I02"])
    assert.deepEqual(buscarInventario(d.bases,"frAsco de Prueba 30","faltantes","Envase").lista.map(v=>v.codigo),["DEMO-I02"])
    const oculto=buscarInventario(d.bases,"DEMO-FR30","","Materia prima")
    assert.equal(oculto.lista.length,0)
    assert.equal(oculto.nombreNuevo,null)
    assert.equal(oculto.encontrados.length,1)
})

test("g and ml conversion requires a confirmed density and does not convert countable units",()=>{
    assert.equal(convertirCantidad(0.25,"g","g"),0.25)
    assert.equal(convertirCantidad(2,"ml","g",1.5),3)
    assert.equal(convertirCantidad(3,"g","ml",1.5),2)
    for(const densidad of [null,undefined,0,-1,NaN,Infinity])assert.equal(convertirCantidad(1,"g","ml",densidad),null)
    assert.equal(convertirCantidad(1,"u","g",1),null)
    assert.equal(convertirCantidad(0.1,"u","u"),null)
    const d=datosIniciales(),f={...d.formulas[0],componentes:[{insumoCodigo:"DEMO-I01",cantidad:2,unidad:"ml"}]}
    assert.ok(validarFormula(f,d.insumos))
    assert.equal(costoLote(f,d.insumos),null)
    const insumos=d.insumos.map(i=>i.codigo==="DEMO-I01"?{...i,densidad:1.5}:i)
    assert.equal(costoLote(f,insumos),36)
})
test("percentages preserve the numerator and final reference: p/p, p/v, v/v, v/p; other sizes scale materials only",()=>{
    const d=datosIniciales(),i=d.insumos[0],f=d.formulas[0]
    const p={...d.presentaciones[1],cantidad:60}
    const c={insumoCodigo:i.codigo,cantidad:2,unidad:"%",unidadPorcentaje:"g"}
    const formula={...f,componentes:[c]}
    assert.deepEqual(resolverComponente(c,formula,i),{cantidad:0.6,unidad:"g"})
    assert.ok(Math.abs(costoLote(formula,d.insumos)-7.2)<1e-9)
    assert.ok(Math.abs(desglosarCosto(p,[formula],d.insumos).materiales-14.4)<1e-9)
    const ml={...f,lote:50,unidad:"ml",componentes:[c]}
    assert.deepEqual(resolverComponente(c,ml,i),{cantidad:1,unidad:"g"})
    const v={...c,unidadPorcentaje:"ml",insumoCodigo:d.insumos[2].codigo}
    assert.deepEqual(resolverComponente(v,ml,d.insumos[2]),{cantidad:1,unidad:"ml"})
    assert.deepEqual(resolverComponente(v,f,d.insumos[2]),{cantidad:0.6,unidad:"ml"})
    assert.ok("error" in resolverComponente(v,ml,i))
    assert.ok("error" in resolverComponente({...c,cantidad:101},f,i))
    assert.ok("error" in resolverComponente({...c,unidadPorcentaje:undefined},f,i))
})
test("percent of a preparation counted in units needs explicit total mass or volume",()=>{
    const d=datosIniciales(), i=d.insumos[0]
    const c={insumoCodigo:i.codigo,cantidad:5,unidad:"%",unidadPorcentaje:"g"}
    const f={...d.formulas[0],unidad:"u",lote:30,componentes:[c]}
    assert.ok("error" in resolverComponente(c,f,i))
    assert.equal(costoLote(f,d.insumos),null)
    const confirmado={...f,basePorcentaje:{cantidad:9,unidad:"g"}}
    assert.deepEqual(resolverComponente(c,confirmado,i),{cantidad:0.45,unidad:"g"})
    assert.equal(validarFormula(confirmado,d.insumos),null)
})
test("one presentation can have multiple separately purchased packaging parts with independent quantities and prices",()=>{
    const d=datosIniciales(),p=d.presentaciones[0]
    const envases=[{insumoCodigo:"DEMO-I02",cantidad:1},{insumoCodigo:"DEMO-I05",cantidad:2}]
    const nueva={...p,envases}
    assert.equal(validarPresentacion(nueva,d.formulas,d.insumos),null)
    assert.deepEqual(desglosarCosto(nueva,d.formulas,d.insumos),{materiales:360,envase:750,total:1110})
    assert.deepEqual(desglosarCosto({...nueva,cantidad:60},d.formulas,d.insumos),{materiales:720,envase:750,total:1470})
    assert.equal(costoEnvases([...envases,envases[0]],d.insumos),null)
    assert.equal(costoEnvases([{...envases[0],cantidad:0.5}],d.insumos),null)
    assert.equal(costoEnvases([{insumoCodigo:"DEMO-I01",cantidad:1}],d.insumos),null)
    assert.equal(costoEnvases([],d.insumos),null)
    assert.equal(desglosarCosto(nueva,d.formulas,d.insumos.map(i=>i.codigo==="DEMO-I05"?{...i,costo:null}:i)).total,null)
    const conCompra=insumosConCosto(d.bases,[...d.compras,{insumo:"DEMO-I05",proveedor:"Proveedor ejemplo",fecha:"2026-12-20",precio:150,iva:0,incluyeIva:true,cantidad:1,ingresoStock:false}])
    assert.equal(desglosarCosto(nueva,d.formulas,conCompra).envase,850)
    assert.equal(desglosarCosto(d.presentaciones[1],d.formulas,conCompra).envase,700)
})

const {buscarOpcionesInsumo}=require("../src/lib/laboratorio/busqueda-insumos.ts")
test("shared combobox returns actual matching rows by name, article and commercial name, respecting exclusions",()=>{
    const d=datosIniciales()
    const bases=[...d.bases,{codigo:"OTRO",nombre:"ÁCIDO de prueba",articulo:"001-A",nombreComercial:"Especial 200"}]
    assert.deepEqual(buscarOpcionesInsumo(bases,"acido prueba").opciones.map(i=>i.codigo),["OTRO"])
    assert.deepEqual(buscarOpcionesInsumo(bases,"001-a").opciones.map(i=>i.codigo),["OTRO"])
    assert.deepEqual(buscarOpcionesInsumo(bases,"especial 200").opciones.map(i=>i.codigo),["OTRO"])
    assert.equal(buscarOpcionesInsumo(bases,"no existe",[],"DEMO-I01").total,0)
    assert.equal(buscarOpcionesInsumo(bases,"001-a",["OTRO"]).total,0)
    assert.equal(buscarOpcionesInsumo(bases,"001-a",["OTRO"],"OTRO").total,1)
    const grande=Array.from({length:200},(_,n)=>({codigo:"I"+n,nombre:"Prueba "+n}))
    assert.equal(buscarOpcionesInsumo(grande,"").opciones.length,40)
    assert.equal(buscarOpcionesInsumo(grande,"").total,200)
    assert.deepEqual(buscarOpcionesInsumo(grande,"prueba 199").opciones.map(x=>x.codigo),["I199"])
})
