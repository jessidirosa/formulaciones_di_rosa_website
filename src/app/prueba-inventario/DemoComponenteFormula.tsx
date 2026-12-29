"use client"
import { Trash2 } from "lucide-react"
import { campo } from "@/components/admin/laboratorio/estilos"
import { Campo, secundario } from "./DemoCampos"
import { DecimalControl } from "./DemoDecimal"
import DemoSelectorInsumo from "./DemoSelectorInsumo"
import { basePorcentaje, resolverComponente, type Medida, type UnidadCantidad } from "./conversion-demo"
import { cantidad, money, type Componente, type Formula, type Insumo } from "./modelo-demo"
import { factorPrecio, unidadPrecio } from "./precios-demo"

export default function DemoComponenteFormula({c,f,insumos,index,modificar,quitar}:{c:Componente;f:Formula;insumos:Insumo[];index:number;modificar:(patch:Partial<Componente>)=>void;quitar:()=>void}){
    const i=insumos.find(x=>x.codigo===c.insumoCodigo)
    const base=basePorcentaje(f)
    const unidades:UnidadCantidad[]=i?.unidad==="u"?["u"]:["g","ml","%"]
    const conversion=i?resolverComponente(c,f,i):null
    return <div className="rounded-xl border p-3 space-y-2">
        <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,.42fr)_minmax(0,.35fr)_auto] gap-2 items-end">
            <DemoSelectorInsumo insumos={insumos} nombre="Insumo" value={c.insumoCodigo} excluidos={f.componentes.map(v=>v.insumoCodigo)} onChange={insumoCodigo=>{
                const insumo=insumos.find(v=>v.codigo===insumoCodigo)
                modificar({insumoCodigo,cantidad:0,unidad:insumo?.unidad??"g",unidadPorcentaje:insumo?.unidad==="ml"?"ml":"g"})
            }}/>
            <Campo nombre="Cantidad"><DecimalControl key={c.insumoCodigo+c.unidad} value={c.cantidad} entero={c.unidad==="u"} placeholder="Ej. 0,1" onChange={cantidad=>modificar({cantidad})}/></Campo>
            <Campo nombre="Unidad de cantidad"><select className={campo} value={c.unidad} onChange={e=>modificar({unidad:e.target.value as UnidadCantidad,unidadPorcentaje:c.unidadPorcentaje??(i?.unidad==="ml"?"ml":"g")})}>{unidades.map(u=><option key={u} value={u}>{u==="g"?"g":u==="ml"?"ml":u==="u"?"unidad":"%"}</option>)}</select></Campo>
            <button type="button" disabled={f.componentes.length===1} className={secundario} aria-label={`Quitar insumo ${index+1}`} onClick={quitar}><Trash2 size={16}/><span className="sm:hidden">Quitar</span></button>
        </div>
        {c.unidad==="%"&&<div className="grid sm:grid-cols-2 gap-2 items-end">
            <Campo nombre="El porcentaje expresa"><select className={campo} value={c.unidadPorcentaje??"g"} onChange={e=>modificar({unidadPorcentaje:e.target.value as Medida})}><option value="g">Gramos por cada 100 {base?.unidad??"de referencia"}</option><option value="ml">Mililitros por cada 100 {base?.unidad??"de referencia"}</option></select></Campo>
            <p className="text-xs text-gray-600">{base?`Referencia: ${cantidad(base.cantidad)} ${base.unidad} de preparado.`:"Indicá el peso o volumen total de referencia."}</p>
        </div>}
        {i&&<p className="text-xs text-gray-600">Precio para cotizar: {money(i.costo==null?null:i.costo*factorPrecio(i.unidad))} / {unidadPrecio(i.unidad)} (IVA incl.)</p>}
        {i&&conversion&&("error" in conversion?(c.cantidad>0&&<p className="text-xs text-amber-800">{conversion.error}</p>):<p className="text-sm text-[#4A5D45]">Equivale a <strong>{cantidad(conversion.cantidad)} {conversion.unidad}</strong> · Subtotal: <strong>{money(i.costo==null?null:i.costo*conversion.cantidad)}</strong></p>)}
    </div>
}
