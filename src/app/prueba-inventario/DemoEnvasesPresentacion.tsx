"use client"
import { Plus, Trash2 } from "lucide-react"
import { campo } from "@/components/admin/laboratorio/estilos"
import { Campo, secundario } from "./DemoCampos"
import DemoSelectorInsumo from "./DemoSelectorInsumo"
import { money, type ComponenteEnvase, type Insumo } from "./modelo-demo"

export default function DemoEnvasesPresentacion({envases,insumos,onChange}:{envases:ComponenteEnvase[];insumos:Insumo[];onChange:(v:ComponenteEnvase[])=>void}){
    function editar(index:number,patch:Partial<ComponenteEnvase>){onChange(envases.map((e,j)=>j===index?{...e,...patch}:e))}
    return <div className="space-y-2">
        <div className="flex flex-wrap gap-2 justify-between items-center"><p className="font-medium text-sm">Componentes del envase</p><button type="button" className={secundario} onClick={()=>onChange([...envases,{insumoCodigo:"",cantidad:1}])}><Plus size={16}/> Agregar componente</button></div>
        {envases.map((e,index)=>{
            const insumo=insumos.find(i=>i.codigo===e.insumoCodigo)
            return <div key={index} className="rounded-lg border p-2 space-y-1">
                <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,.35fr)_auto] gap-2 items-end">
                    <DemoSelectorInsumo nombre="Envase" insumos={insumos} value={e.insumoCodigo} onChange={insumoCodigo=>editar(index,{insumoCodigo})} excluidos={envases.map(v=>v.insumoCodigo)} mostrarCosto/>
                    <Campo nombre="Unidades"><input className={campo} type="number" min="1" step="1" required value={e.cantidad||""} onChange={v=>editar(index,{cantidad:Number(v.target.value)})}/></Campo>
                    <button type="button" aria-label={`Quitar componente de envase ${index+1}`} className={secundario} disabled={envases.length===1} onClick={()=>onChange(envases.filter((_,j)=>j!==index))}><Trash2 size={16}/></button>
                </div>
                {insumo&&<p className="text-xs text-gray-600">Subtotal: {money(insumo.costo==null?null:insumo.costo*e.cantidad)}</p>}
            </div>
        })}
    </div>
}
