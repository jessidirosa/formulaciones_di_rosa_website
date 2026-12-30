// Entirely synthetic fixtures; no catalog, customer, production or purchase data.
import {dec} from "./calculos"
import {calcularPlan,calcularPedidosMaterial,type GrupoPendiente,type GrupoPorPedido} from "./planificacion"
export function demoPlanDisponible(){return process.env.VERCEL_ENV!=="production"&&(process.env.VERCEL_ENV==="preview"||process.env.LAB_DEMO_ENABLED==="true")}
function fichasDemo(){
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
    return {productos,fichas:[ficha("DEMO-P30",1,10,30,frasco),ficha("DEMO-P60",1,11,60,frasco60)]}
}
function pedidosDemo():GrupoPorPedido[]{
    const linea=(pedidoId:number,nombre:string,cantidad:number,opts:Partial<GrupoPorPedido>={}):GrupoPorPedido=>({pedidoId,numero:"DEMO-"+String(pedidoId).padStart(3,"0"),enEspera:false,productoId:null,personalizado:false,nombre,cantidad,lineas:1,...opts})
    const p30="Preparado de muestra (30 g)",p60="Preparado de muestra (60 g)"
    return [
        ...[3,3,3,2,2,2].map((cantidad,i)=>linea(i+1,p30,cantidad)),
        linea(1,p60,2),linea(7,p60,2),linea(8,p60,1),
        linea(9,"Preparado sin ficha",1,{productoId:2}),linea(10,"Preparado sin ficha",2,{productoId:2}),
        linea(11,p30,1,{personalizado:true}),
        linea(12,p30,2,{enEspera:true}),linea(13,p30,2,{enEspera:true})
    ]
}
export function demoPlan(incluirEspera:boolean){
    const {productos,fichas}=fichasDemo(),grupos=new Map<string,GrupoPendiente>()
    for(const g of pedidosDemo().filter(p=>incluirEspera||!p.enEspera)){
        const k=JSON.stringify([g.nombre,g.productoId,g.personalizado]),a=grupos.get(k)
        if(a){a.cantidad+=g.cantidad;a.lineas+=g.lineas}
        else grupos.set(k,{nombre:g.nombre,productoId:g.productoId,personalizado:g.personalizado,cantidad:g.cantidad,lineas:g.lineas})
    }
    return {...calcularPlan([...grupos.values()],productos,fichas),unidadesEspera:4,pedidosEspera:2}
}
export function demoPedidosMaterial(codigo:string,incluirEspera:boolean,pagina:number){
    const {productos,fichas}=fichasDemo()
    return calcularPedidosMaterial(pedidosDemo().filter(p=>incluirEspera||!p.enEspera),productos,fichas,codigo,pagina)
}
export function demoPedido(id:number){
    const items=pedidosDemo().filter(p=>p.pedidoId===id)
    return items.length?{id,numero:items[0].numero,cliente:"Cliente de muestra "+String(id).padStart(2,"0"),enEspera:items[0].enEspera,items}:null
}
