"use client"
import { Campo } from "./DemoCampos"
import { DecimalCampo } from "./DemoDecimal"
import type { Unidad } from "./modelo-demo"

export default function DemoAvisoReposicion({unidad,minimo=null}:{unidad:Unidad;minimo?:number|null}) {
    return <div className="space-y-1">
        <Campo nombre={`Avisarme cuando queden… (${unidad}, opcional)`}><DecimalCampo name="minimo" entero={unidad==="u"} defaultValue={minimo==null?"":minimo.toLocaleString("es-AR",{useGrouping:false,maximumFractionDigits:6})} placeholder={unidad==="u"?"Ej. 10":"Ej. 200"}/></Campo>
        <p className="text-xs text-gray-600">Marcá el insumo para reponer cuando llegue a esa cantidad. Dejalo vacío si todavía no querés definir un aviso.</p>
    </div>
}
