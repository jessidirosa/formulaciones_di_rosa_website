const assert=require('node:assert/strict')
const {test}=require('node:test')
require('ts-node').register({compilerOptions:{module:'CommonJS',moduleResolution:'node'}})
const {calcularPlan,calcularPedidosMaterial}=require('../src/lib/laboratorio/planificacion.ts')
const {demoPlan,demoPedidosMaterial}=require('../src/lib/laboratorio/planificacion-demo.ts')
const {dec}=require('../src/lib/laboratorio/calculos.ts')
const insumo={codigo:'I',nombre:'Muestra',tipo:'MATERIA_PRIMA',unidad:'g',stock:dec(10),minimo:dec(3),activo:true}
const envase={...insumo,codigo:'E',tipo:'ENVASE',unidad:'u',stock:dec(100)}
const componente={tipo:'Insumo',validado:true,cantidad:dec(3),unidad:'g',insumo}
const formula={codigo:'F',revisada:true,lote:dec(30),unidad:'g',esperados:1,componentes:[componente]}
const ficha={codigo:'P',nombre:'Preparado',productoId:1,presentacionId:5,vinculoTipo:'VARIANTE',cantidad:dec(60),unidad:'g',revisada:true,componentesKit:[],formula,envase:{revisado:true,piezas:[{validado:true,cantidad:dec(2),insumo:envase}]}}
const producto={id:1,nombre:'Muestra',presentaciones:[{id:5,nombre:'60 g'}]}
const grupo={nombre:'Muestra (60 g)',productoId:null,personalizado:false,cantidad:2,lineas:1}
const plan=(g={},f=ficha,p=[producto])=>calcularPlan([{...grupo,...g}],p,f?[f]:[])
test('agrupación, conversiones, piezas independientes, stock real y stock desconocido',()=>{
 const r=demoPlan(false),m=Object.fromEntries(r.materiales.map(x=>[x.codigo,x]))
 assert.deepEqual([r.unidades,r.unidadesCalculadas,r.pendientes,r.unidadesEspera],[24,20,2,4])
 assert.equal(m['DEMO-A'].necesario,'150');assert.equal(m['DEMO-A'].faltante,'50')
 assert.equal(m['DEMO-B'].necesario,'600');assert.equal(m['DEMO-B'].estado,'suficiente')
 assert.equal(m['DEMO-C'].necesario,'5');assert.equal(m['DEMO-C'].estado,'sin-contar');assert.equal(m['DEMO-C'].faltante,null)
 assert.equal(m['DEMO-F'].faltante,'5');assert.equal(m['DEMO-F60'].faltante,'1')
 assert.equal(m['DEMO-T'].necesario,'20')
 const espera=demoPlan(true);assert.equal(espera.unidades,28);assert.equal(espera.unidadesCalculadas,24)
 assert.equal(espera.materiales.find(x=>x.codigo==='DEMO-A').necesario,'174')
})
test('identidad exacta, nombre legado único, base identificada y ambigüedad',()=>{
 assert.equal(plan().unidadesCalculadas,2);assert.equal(plan().materiales.find(x=>x.codigo==='I').faltante,'2')
 assert.equal(plan().materiales.find(x=>x.codigo==='E').necesario,'4')
 assert.equal(plan({productoId:1}).unidadesCalculadas,2)
 assert.equal(plan({productoId:2}).grupos[0].motivo,'Producto o presentación sin identificar')
 assert.equal(plan({nombre:'Muestra (60 ml)'}).unidadesCalculadas,0)
 assert.equal(plan({personalizado:true}).grupos[0].motivo,'Personalizado')
 assert.equal(plan({},null).grupos[0].motivo,'Sin ficha vinculada')
 const duplicate={...producto,id:2,presentaciones:[{id:8,nombre:'60 g'}]}
 assert.equal(plan({},ficha,[producto,duplicate]).grupos[0].motivo,'Coincidencia ambigua')
 assert.equal(plan({productoId:1},ficha,[producto,duplicate]).unidadesCalculadas,2)
 const base={...ficha,presentacionId:null,vinculoTipo:'BASE'},catalogo=[{...producto,presentaciones:[]}]
 assert.equal(plan({nombre:'Muestra',productoId:1},base,catalogo).unidadesCalculadas,2)
 assert.equal(plan({nombre:'Muestra'},base,catalogo).unidadesCalculadas,0)
})
test('incompletos, kits y unidades incompatibles jamás dan faltantes artificialmente bajos',()=>{
 const bad=[{...ficha,revisada:false},{...ficha,componentesKit:[{}]},{...ficha,formula:{...formula,esperados:2}},{...ficha,formula:{...formula,componentes:[{...componente,validado:false}]}},{...ficha,envase:{...ficha.envase,piezas:[]}},{...ficha,envase:{...ficha.envase,piezas:[{...ficha.envase.piezas[0],validado:false}]}},{...ficha,formula:{...formula,componentes:[{...componente,unidad:'u',insumo:{...insumo,unidad:'u'},cantidad:dec('.1')}]} }]
 for(const f of bad){const r=plan({},f);assert.equal(r.unidadesCalculadas,0);assert.equal(r.materiales.length,0);assert.equal(r.pendientes,1)}
})
test('precisión decimal y mínimo después de producir',()=>{
 const f={...ficha,cantidad:dec(10),formula:{...formula,componentes:[{...componente,cantidad:dec(1),insumo:{...insumo,stock:dec(4),minimo:dec(3)}}]}}
 const r=plan({cantidad:3},f)
 assert.equal(r.materiales.find(x=>x.codigo==='I').necesario,'1')
 assert.equal(r.materiales.find(x=>x.codigo==='I').estado,'bajo-minimo')
 const f2={...f,cantidad:dec(1)}
 assert.equal(plan({cantidad:1},f2).materiales.find(x=>x.codigo==='I').necesario,'0.033334')
})

test('desglose por pedido único y suma de presentaciones, alcance de espera y envases',()=>{
 for(const esperar of [false,true]){
   const plan=demoPlan(esperar)
   assert.equal(plan.pedidosEspera,2)
   for(const m of plan.materiales){
      const d=demoPedidosMaterial(m.codigo,esperar,1)
      assert.equal(d.pedidos.reduce((s,p)=>s.plus(p.necesario),dec(0)).toString(),m.necesario)
      assert.equal(new Set(d.pedidos.map(p=>p.pedidoId)).size,d.total)
      assert.ok(d.pedidos.every(p=>!p.enEspera||esperar))
   }
 }
 const a=demoPedidosMaterial('DEMO-A',false,1)
 assert.equal(a.total,8);assert.equal(a.pedidos[0].necesario,'42');assert.equal(a.pedidos[0].productos.length,2)
 assert.equal(demoPedidosMaterial('DEMO-A',true,1).total,10)
 assert.equal(demoPedidosMaterial('DEMO-F60',false,1).total,3)
 assert.equal(demoPedidosMaterial('NO-EXISTE',true,1).total,0)
})
test('desglose paginado, omite personalizados y coincidencias ambiguas',()=>{
 const grupos=Array.from({length:42},(_,i)=>({...grupo,pedidoId:i+1,numero:'D-'+(i+1),enEspera:false}))
 grupos.push({...grupos[0],cantidad:1},{...grupos[0],personalizado:true,cantidad:50})
 const r=calcularPedidosMaterial(grupos,[producto],[ficha],'I',1)
 assert.equal(r.total,42);assert.equal(r.paginas,3);assert.equal(r.pedidos.length,20)
 assert.equal(r.pedidos[0].necesario,'18');assert.equal(r.pedidos[0].productos[0].unidades,3)
 assert.equal(calcularPedidosMaterial(grupos,[producto],[ficha],'I',3).pedidos.length,2)
 assert.equal(calcularPedidosMaterial(grupos,[producto,{...producto,id:2,presentaciones:[{id:6,nombre:'60 g'}]}],[ficha],'I',1).total,0)
})
