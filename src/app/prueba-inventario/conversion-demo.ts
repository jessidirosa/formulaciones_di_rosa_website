// Costing only: the entered quantity and its basis are preserved. Never infer density.
import type { Componente, Formula, InsumoBase, Unidad } from "./modelo-demo"

export type UnidadCantidad = Unidad | "%"
export type Medida = "g" | "ml"
type BasePorcentaje = {cantidad:number; unidad:Medida}

export function basePorcentaje(f:Pick<Formula,"lote"|"unidad"|"basePorcentaje">):BasePorcentaje|null {
    return f.unidad==="u" ? f.basePorcentaje??null : {cantidad:f.lote,unidad:f.unidad}
}

export function convertirCantidad(cantidad:number,desde:Unidad,hasta:Unidad,densidad?:number|null):number|null {
    if(!Number.isFinite(cantidad)||cantidad<=0||cantidad>=1e12)return null
    if(desde==="u"&&!Number.isInteger(cantidad))return null
    if(desde===hasta)return cantidad
    if(desde==="u"||hasta==="u"||densidad==null||!Number.isFinite(densidad)||densidad<=0)return null
    const resultado=desde==="g"?cantidad/densidad:cantidad*densidad
    return Number.isFinite(resultado)&&resultado>0&&resultado<1e12?resultado:null
}

export function resolverComponente(c:Componente,f:Formula,i:Pick<InsumoBase,"unidad"|"densidad">):{cantidad:number;unidad:Unidad}|{error:string} {
    if(!Number.isFinite(c.cantidad)||c.cantidad<=0||c.cantidad>=1e12)return {error:"Ingresá una cantidad mayor que cero."}
    let n=c.cantidad, desde:Unidad=i.unidad
    if(c.unidad==="%"){
        const base=basePorcentaje(f)
        if(!base||!Number.isFinite(base.cantidad)||base.cantidad<=0||base.cantidad>=1e12)return {error:"Indicá el peso o volumen total de referencia para calcular el porcentaje."}
        if(c.unidadPorcentaje!=="g"&&c.unidadPorcentaje!=="ml")return {error:"Elegí cómo interpretar el porcentaje."}
        desde=c.unidadPorcentaje
        if(desde===base.unidad&&c.cantidad>100)return {error:"El porcentaje no puede superar 100 en la misma unidad de referencia."}
        n=base.cantidad*c.cantidad/100
    }else {
        if(c.unidad!=="g"&&c.unidad!=="ml"&&c.unidad!=="u")return {error:"Elegí la unidad de la cantidad."}
        desde=c.unidad
    }
    if(desde!==i.unidad&&(desde==="u"||i.unidad==="u"))return {error:"Un insumo contado por unidades solo admite unidades enteras."}
    if(desde==="u"&&!Number.isInteger(n))return {error:"Ingresá unidades enteras."}
    const convertido=convertirCantidad(n,desde,i.unidad,i.densidad)
    return convertido===null?{error:desde!==i.unidad?"Configurá la densidad (g/ml) del insumo para convertir gramos y mililitros.":"Revisá la cantidad ingresada."}:{cantidad:convertido,unidad:i.unidad}
}
