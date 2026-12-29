"use client"
import { useState } from "react"
import { Plus, Trash2, ChevronRight } from "lucide-react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, panel, secundario, Unidades } from "./DemoCampos"
import { cantidad, costoLote, money, siguienteCodigo, validarFormula, type Formula, type Insumo, type Presentacion, type Unidad } from "./modelo-demo"

type Props = { formulas: Formula[]; insumos: Insumo[]; presentaciones: Presentacion[]; guardar: (f: Formula) => void; abrirPresentaciones: (codigo: string) => void; abrirInventario: () => void }
export default function DemoFormulas({ formulas, insumos, presentaciones, guardar, abrirPresentaciones, abrirInventario }: Props) {
    const [edicion, setEdicion] = useState<Formula | null>(null)
    const [error, setError] = useState("")
    const [guardado, setGuardado] = useState("")
    const ingredientes = insumos.filter(i => i.tipo !== "Envase")
    function abrir(f: Formula) { setEdicion({ ...f, componentes: f.componentes.map(c => ({...c})) }); setError(""); setGuardado("") }
    function nueva() { abrir({ codigo: siguienteCodigo("F", formulas), nombre: "", lote: 100, unidad: "g", componentes: [{ insumoCodigo: "", cantidad: 0 }], revisada: false }) }
    function cambio(patch: Partial<Formula>) { setEdicion(f => f && { ...f, ...patch, revisada: patch.revisada ?? false }); setGuardado("") }
    if (!edicion) return <>
        <div className="flex flex-wrap justify-between gap-2 items-start"><div><h2 className="text-xl font-semibold">Fórmulas</h2><p className="text-sm text-gray-600">Una ficha por preparación; se reutiliza para varios tamaños.</p></div><button className={boton} onClick={nueva}><Plus size={17}/> Nueva fórmula</button></div>
        <Ayuda>Primero creá los insumos en Inventario. Luego indicá el tamaño de un lote de referencia y qué cantidad de cada insumo ficticio utiliza. El costo del lote se obtiene de los costos por unidad de Inventario.</Ayuda>
        {guardado && <p role="status" className="text-green-800 text-sm">{guardado}</p>}
        <div className="rounded-xl border divide-y bg-white overflow-hidden">{formulas.map(f => <button key={f.codigo} onClick={() => abrir(f)} className="w-full text-left flex justify-between gap-3 items-center p-4 hover:bg-[#F5F5F0]"><div className="min-w-0"><p className="font-semibold break-words">{f.nombre}</p><p className="text-xs text-gray-600">Lote de {cantidad(f.lote)} {f.unidad} · {f.componentes.length} insumos · {presentaciones.filter(p => p.formulaCodigo === f.codigo).length} presentaciones</p></div><div className="text-right shrink-0"><p className="font-semibold">{money(costoLote(f, insumos))}</p><p className="text-xs text-gray-600">Costo del lote</p></div><ChevronRight size={17} className="shrink-0 text-gray-500"/></button>)}</div>
    </>
    const costo = costoLote(edicion, insumos)
    return <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{formulas.some(f => f.codigo === edicion.codigo) ? "Editar fórmula" : "Nueva fórmula"}</h2><button className={secundario} onClick={() => {setEdicion(null);setError("")}}>Volver a fórmulas</button></div>
        <Ayuda>Usá cantidades ilustrativas, no una fórmula real. El lote es solo la cantidad de referencia para costear, no la presentación que vendés.</Ayuda>
        <form className="space-y-4" onSubmit={e => {
            e.preventDefault()
            const f = { ...edicion, nombre: edicion.nombre.trim() }
            const invalid = validarFormula(f, insumos)
            if (invalid) { setError(invalid); return }
            guardar(f); setEdicion(null); setError(""); setGuardado("Fórmula guardada. Ya la podés elegir al crear una presentación.")
        }}>
            <Campo nombre="Nombre de la fórmula"><input className={campo} value={edicion.nombre} onChange={e => cambio({nombre:e.target.value})} required maxLength={120} placeholder="Ej. Preparación ficticia B"/></Campo>
            <div className="grid grid-cols-2 gap-3"><Campo nombre="Lote de referencia"><input className={campo} type="number" min={edicion.unidad==="u"?"1":"0.001"} step={edicion.unidad==="u"?"1":"0.001"} required value={edicion.lote || ""} onChange={e => cambio({lote:Number(e.target.value)})}/></Campo><Campo nombre="Unidad del lote"><Unidades value={edicion.unidad} onChange={(unidad:Unidad)=>cambio({unidad})}/></Campo></div>
            <div className="flex flex-wrap gap-2 justify-between items-center"><h3 className="text-base font-semibold">Insumos de la fórmula</h3><button type="button" className={secundario} onClick={()=>cambio({componentes:[...edicion.componentes,{insumoCodigo:"",cantidad:0}]})}><Plus size={16}/> Agregar insumo</button></div>
            {edicion.componentes.map((c, index) => {
                const insumo = ingredientes.find(i => i.codigo === c.insumoCodigo)
                function modificar(patch: Partial<typeof c>) { cambio({ componentes: edicion!.componentes.map((v, i) => i === index ? {...v,...patch}:v) }) }
                return <div key={index} className="border rounded-xl p-3 space-y-2 bg-[#FAFAF8]"><div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,0.55fr)_auto] gap-2 items-end">
                    <Campo nombre={`Insumo ${index + 1}`}><select required className={campo} value={c.insumoCodigo} onChange={e => modificar({insumoCodigo:e.target.value,cantidad:0})}><option value="">Elegí desde inventario</option>{ingredientes.map(i=><option key={i.codigo} value={i.codigo}>{i.nombre} ({i.unidad})</option>)}</select></Campo>
                    <Campo nombre={`Cantidad para el lote${insumo ? " ("+insumo.unidad+")" : ""}`}><input className={campo} required type="number" min={insumo?.unidad==="u"?"1":"0.001"} step={insumo?.unidad==="u"?"1":"0.001"} value={c.cantidad||""} onChange={e=>modificar({cantidad:Number(e.target.value)})}/></Campo>
                    <button type="button" className={secundario} aria-label={`Quitar insumo ${index+1}`} disabled={edicion.componentes.length===1} onClick={()=>cambio({componentes:edicion.componentes.filter((_,i)=>i!==index)})}><Trash2 size={16}/><span className="sm:hidden">Quitar</span></button>
                </div>{insumo && <p className="text-xs text-gray-600">Costo por {insumo.unidad}: {money(insumo.costo)} · Subtotal: {money(insumo.costo == null ? null : insumo.costo*c.cantidad)}</p>}</div>
            })}
            <button type="button" className="text-sm font-medium text-[#4A5D45] underline" onClick={abrirInventario}>¿No encontrás un insumo? Ir a inventario</button>
            <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={edicion.revisada} onChange={e=>cambio({revisada:e.target.checked})} className="mt-1"/> Confirmo que los insumos y cantidades ficticias corresponden al lote de referencia.</label>
            <div className="bg-[#F5F5F0] rounded-xl p-3"><p className="text-sm">Costo directo del lote</p><p className="text-xl font-bold">{money(costo)}</p>{costo == null&&<p className="text-xs text-gray-600">Revisá la fórmula y cargá el costo de cada insumo.</p>}</div>
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            <button className={boton}>Guardar fórmula</button>
        </form>
        {formulas.some(f=>f.codigo===edicion.codigo) && <button className="text-sm underline font-medium text-[#4A5D45]" onClick={()=>abrirPresentaciones(edicion.codigo)}>Ver o crear presentaciones de esta fórmula</button>}
    </section>
}
