"use client"
import { useState } from "react"
import { Plus, ChevronRight } from "lucide-react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, panel, secundario } from "./DemoCampos"
import { cantidad, costoLote, desglosarCosto, money, siguienteCodigo, validarPresentacion, type Formula, type Insumo, type Presentacion } from "./modelo-demo"

type Props = { formulas: Formula[]; insumos: Insumo[]; presentaciones: Presentacion[]; guardar: (p: Presentacion) => void; formulaInicial: string; abrirFormulas: () => void }
export default function DemoPresentaciones({ formulas, insumos, presentaciones, guardar, formulaInicial, abrirFormulas }: Props) {
    function nueva(codigo = ""): Presentacion {
        const f = formulas.find(f=>f.codigo===codigo)
        return {codigo:siguienteCodigo("P",presentaciones),nombre:"",formulaCodigo:f?.codigo??"",cantidad:0,unidad:f?.unidad??"g",envaseCodigo:"",unidadesEnvase:1,vinculada:false,revisada:false}
    }
    const [filtro,setFiltro]=useState(formulaInicial)
    const [edicion,setEdicion]=useState<Presentacion|null>(null)
    const [error,setError]=useState("")
    const [guardado,setGuardado]=useState("")
    const envases = insumos.filter(i=>i.tipo==="Envase"&&i.unidad==="u")
    function abrir(p:Presentacion){setEdicion({...p});setError("");setGuardado("")}
    function cambio(patch:Partial<Presentacion>){setEdicion(p=>p&&{...p,...patch,revisada:patch.revisada??false})}
    if(!edicion)return <>
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-xl font-semibold">Presentaciones</h2><p className="text-sm text-gray-600">Una ficha por tamaño que vendés, con su fórmula y envase.</p></div><button className={boton} onClick={()=>abrir(nueva(filtro))}><Plus size={17}/> Nueva presentación</button></div>
        <Ayuda>Elegí una fórmula ya guardada y repetila en todos los tamaños que necesites. El costo de materiales se calcula proporcionalmente al lote y se suma el envase de cada presentación. En el módulo real el envase puede ser un conjunto de varias piezas.</Ayuda>
        <Campo nombre="Filtrar por fórmula"><select className={campo+" sm:max-w-sm"} value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="">Todas las fórmulas</option>{formulas.map(f=><option key={f.codigo} value={f.codigo}>{f.nombre}</option>)}</select></Campo>
        {guardado&&<p role="status" className="text-green-800 text-sm">{guardado}</p>}
        <div className="rounded-xl border divide-y bg-white overflow-hidden">{presentaciones.filter(p=>!filtro||p.formulaCodigo===filtro).map(p=><button key={p.codigo} onClick={()=>abrir(p)} className="w-full text-left flex justify-between gap-3 items-center p-4 hover:bg-[#F5F5F0]"><div className="min-w-0"><p className="font-semibold break-words">{p.nombre}</p><p className="text-xs text-gray-600">{cantidad(p.cantidad)} {p.unidad} · {formulas.find(f=>f.codigo===p.formulaCodigo)?.nombre} · {p.vinculada?"Vinculada (simulación)":"Sin vincular"}</p></div><div className="text-right shrink-0"><p className="font-semibold">{money(desglosarCosto(p,formulas,insumos).total)}</p><p className="text-xs text-gray-600">Costo directo</p></div><ChevronRight size={17} className="shrink-0 text-gray-500"/></button>)}{!presentaciones.some(p=>!filtro||p.formulaCodigo===filtro)&&<p className="p-4 text-sm text-gray-600">Todavía no hay presentaciones para esta fórmula.</p>}</div>
    </>
    const f=formulas.find(f=>f.codigo===edicion.formulaCodigo), c=desglosarCosto(edicion,formulas,insumos)
    return <section className={panel}>
        <div className="flex flex-wrap justify-between gap-2 items-center"><h2 className="text-xl font-bold">{presentaciones.some(p=>p.codigo===edicion.codigo)?"Editar presentación":"Nueva presentación"}</h2><button className={secundario} onClick={()=>{setEdicion(null);setError("")}}>Volver a presentaciones</button></div>
        <form className="space-y-4" onSubmit={e=>{e.preventDefault();const p={...edicion,nombre:edicion.nombre.trim()};const invalid=validarPresentacion(p,formulas,insumos);if(invalid){setError(invalid);return}guardar(p);setFiltro(p.formulaCodigo);setEdicion(null);setError("");setGuardado("Presentación guardada. Podés crear otra usando la misma fórmula.")}}>
            <Campo nombre="Nombre de la presentación"><input className={campo} value={edicion.nombre} onChange={e=>cambio({nombre:e.target.value})} required maxLength={120} placeholder="Ej. Preparación ficticia A · 30 g"/></Campo>
            <Campo nombre="Fórmula asociada"><select required className={campo} value={edicion.formulaCodigo} onChange={e=>{const f=formulas.find(f=>f.codigo===e.target.value);cambio({formulaCodigo:e.target.value,unidad:f?.unidad??"g"})}}><option value="">Elegí una fórmula</option>{formulas.map(f=><option key={f.codigo} value={f.codigo}>{f.nombre} · lote {f.lote} {f.unidad}</option>)}</select></Campo>
            <button type="button" onClick={abrirFormulas} className="text-sm underline text-[#4A5D45]">Ir a fórmulas</button>
            {f&&<Ayuda>Lote de referencia: {cantidad(f.lote)} {f.unidad}. Costo del lote: {money(costoLote(f,insumos))}.</Ayuda>}
            <Campo nombre={`Tamaño final (${edicion.unidad})`}><input className={campo} required type="number" min={edicion.unidad==="u"?"1":"0.001"} step={edicion.unidad==="u"?"1":"0.001"} value={edicion.cantidad||""} onChange={e=>cambio({cantidad:Number(e.target.value)})}/></Campo>
            <div className="grid sm:grid-cols-2 gap-3"><Campo nombre="Envase de inventario"><select required className={campo} value={edicion.envaseCodigo} onChange={e=>cambio({envaseCodigo:e.target.value})}><option value="">Elegí un envase</option>{envases.map(i=><option key={i.codigo} value={i.codigo}>{i.nombre} · {money(i.costo)}</option>)}</select></Campo><Campo nombre="Cantidad de envases por presentación"><input className={campo} required type="number" min="1" step="1" value={edicion.unidadesEnvase||""} onChange={e=>cambio({unidadesEnvase:Number(e.target.value)})}/></Campo></div>
            <label className="flex gap-2 items-start text-sm"><input className="mt-1" type="checkbox" checked={edicion.revisada} onChange={e=>cambio({revisada:e.target.checked})}/> Confirmo que el prorrateo del lote y el envase son correctos.</label>
            <label className="flex gap-2 items-start text-sm"><input className="mt-1" type="checkbox" checked={edicion.vinculada} onChange={e=>setEdicion(p=>p&&({...p,vinculada:e.target.checked}))}/> Simular vínculo con un producto del catálogo (opcional).</label>
            <div className="bg-[#F5F5F0] rounded-xl p-4 space-y-2"><div className="flex justify-between gap-2 text-sm"><span>Materiales del tamaño final</span><strong>{money(c.materiales)}</strong></div><div className="flex justify-between gap-2 text-sm"><span>Envase</span><strong>{money(c.envase)}</strong></div><div className="border-t pt-2 flex justify-between gap-2 items-center"><span className="font-medium">Costo directo confirmado</span><strong className="text-xl text-[#4A5D45]">{money(c.total)}</strong></div><p className="text-xs text-gray-600">No incluye mano de obra, mermas ni gastos indirectos. No cambia precios de venta.</p></div>
            {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
            <button className={boton}>Guardar presentación</button>
        </form>
    </section>
}
