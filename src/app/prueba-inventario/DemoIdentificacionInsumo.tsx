"use client"
import { campo } from "@/components/admin/laboratorio/estilos"
import { Campo } from "./DemoCampos"
import { DecimalCampo } from "./DemoDecimal"
import type { InsumoBase } from "./modelo-demo"
import { decimal } from "./precios-demo"

export type Identificacion=Pick<InsumoBase,"articulo"|"nombreComercial"|"densidad">
export function leerIdentificacion(d:FormData,tipo:InsumoBase["tipo"],unidad:InsumoBase["unidad"]):Identificacion|null {
    if(tipo==="Envase"){
        const articulo=String(d.get("articulo")??"").trim(),nombreComercial=String(d.get("nombreComercial")??"").trim()
        if(articulo.length>80||nombreComercial.length>160)return null
        return {articulo,nombreComercial}
    }
    if(unidad==="u")return {densidad:null}
    const raw=String(d.get("densidad")??"").trim(),densidad=raw?decimal(raw):null
    return densidad!==null&&(!Number.isFinite(densidad)||densidad<=0)?null:{densidad}
}

export default function DemoIdentificacionInsumo({tipo,unidad,articulo,nombreComercial,densidad}:Pick<InsumoBase,"tipo"|"unidad">&Identificacion){
    if(tipo==="Envase")return <div className="grid sm:grid-cols-2 gap-3">
        <Campo nombre="N.º de artículo (opcional)"><input className={campo} name="articulo" maxLength={80} defaultValue={articulo??""} placeholder="Ej. 00125-A"/></Campo>
        <Campo nombre="Nombre comercial del envase (opcional)"><input className={campo} name="nombreComercial" maxLength={160} defaultValue={nombreComercial??""} placeholder="Como figura en el proveedor"/></Campo>
    </div>
    if(unidad==="u")return null
    return <div className="space-y-1"><Campo nombre="Densidad (g/ml, opcional)"><DecimalCampo name="densidad" defaultValue={densidad==null?"":densidad.toLocaleString("es-AR",{useGrouping:false,maximumFractionDigits:6})} placeholder="Solo si la conocés"/></Campo><p className="text-xs text-gray-600">Necesaria únicamente para convertir entre gramos y mililitros del mismo insumo. No se presupone que sean equivalentes.</p></div>
}
