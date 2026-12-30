// Entirely synthetic fixtures; no catalog, customer, production or purchase data.
import {dec} from "./calculos"
import {calcularPlan,type GrupoPendiente} from "./planificacion"
export function demoPlan(incluirEspera:boolean){
    const base={activo:true,tipo:"MATERIA_PRIMA",minimo:dec(10)}
    const a={...base,codigo:"DEMO-A",nombre:"Materia prima de muestra A",unidad:"g",stock:dec(100)}
    const b={...base,codigo:"DEMO-B",nombre:"Base de muestra B",unidad:"g",stock:dec(900)}
    const c={...base,codigo:"DEMO-C",nombre:"Materia prima de muestra C",unidad:"ml",stock:null}
    const frasco={...base,codigo:"DEMO-F",nombre:"Frasco de muestra 30 g",tipo:"ENVASE",unidad:"u",stock:dec(10),minimo:dec(3)}
    const tapa={...base,codigo:"DEMO-T",nombre:"Tapa de muestra",tipo:"ENVASE",unidad:"u",stock:dec(40),minimo:dec(5)}
    const frasco60={...frasco,codigo:"DEMO-F60",nombre:"Frasco de muestra 60 g",stock:dec(4)}
    const comp=(i:typeof a|typeof c,cantidad:number)=>({tipo:"Insumo",validado:true,cantidad:dec(cantidad),unidad:i.unidad,insumo:i})
    const formula={codigo:"DEMO-FA",revisada:true,lote:dec(30),unidad:"g",esperados:3,componentes:[comp(a,6),comp(b,24),comp(c,0.2)]}
    const ficha=(codigo:string,productoId:number,presentacionId:number,cantidad:number,envase:typeof frasco)=>({codigo,nombre:"Preparado de muestra",productoId,presentacionId,vinculoTipo:"VARIANTE",revisada:true,cantidad:dec(cantidad),unidad:"g",componentesKit:[],formula,envase:{revisado:true,piezas:[{validado:true,cantidad:dec(1),insumo:envase},{validado:true,cantidad:dec(1),insumo:tapa}]}})
    const productos=[{id:1,nombre:"Preparado de muestra",presentaciones:[{id:10,nombre:"30 g"},{id:11,nombre:"60 g"}]},{id:2,nombre:"Preparado sin ficha",presentaciones:[]}]
    const grupos:GrupoPendiente[]=[{nombre:"Preparado de muestra (30 g)",productoId:null,personalizado:false,cantidad:15,lineas:6},{nombre:"Preparado de muestra (60 g)",productoId:null,personalizado:false,cantidad:5,lineas:3},{nombre:"Preparado sin ficha",productoId:2,personalizado:false,cantidad:3,lineas:2},{nombre:"Preparado de muestra (30 g)",productoId:null,personalizado:true,cantidad:1,lineas:1}]
    if(incluirEspera){grupos[0].cantidad+=4;grupos[0].lineas+=2}
    return {...calcularPlan(grupos,productos,[ficha("DEMO-P30",1,10,30,frasco),ficha("DEMO-P60",1,11,60,frasco60)]),unidadesEspera:4}
}
