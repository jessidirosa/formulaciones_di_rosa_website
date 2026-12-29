"use client"

import { useMemo, useState } from "react"
import { ChevronRight, Plus, Trash2 } from "lucide-react"
import { boton, campo } from "@/components/admin/laboratorio/estilos"
import { Ayuda, Campo, panel, secundario, Unidades } from "./DemoCampos"
import { cantidad, desglosarCosto, money, siguienteCodigo, validarFicha, type Formula, type Insumo, type Presentacion, type Unidad } from "./modelo-demo"

type Ficha = { formula: Formula; presentaciones: Presentacion[] }
type Props = {
    formulas: Formula[]
    insumos: Insumo[]
    presentaciones: Presentacion[]
    guardar: (ficha: Ficha) => void
    abrirInventario: () => void
}

export default function DemoPreparados({ formulas, insumos, presentaciones, guardar, abrirInventario }: Props) {
    const [edicion, setEdicion] = useState<Ficha | null>(null)
    const [buscar, setBuscar] = useState("")
    const [error, setError] = useState("")
    const [mensaje, setMensaje] = useState("")
    const ingredientes = useMemo(() => insumos.filter(i => i.tipo !== "Envase").sort((a,b) => a.nombre.localeCompare(b.nombre,"es")), [insumos])
    const envases = useMemo(() => insumos.filter(i => i.tipo === "Envase" && i.unidad === "u").sort((a,b) => a.nombre.localeCompare(b.nombre,"es")), [insumos])

    function nuevoTamano(f: Formula, actuales: Presentacion[], cantidadFinal = 0): Presentacion {
        return { codigo: siguienteCodigo("P", [...presentaciones, ...actuales]), nombre: "", formulaCodigo: f.codigo,
            cantidad: cantidadFinal, unidad: f.unidad, envaseCodigo: "", unidadesEnvase: 1, vinculada: false, revisada: false }
    }
    function abrir(f: Formula) {
        const copias = presentaciones.filter(p => p.formulaCodigo === f.codigo).map(p => ({ ...p }))
        // A reference size is not necessarily already sold. Keep it first without silently creating a sale.
        copias.sort((a,b) => Number(b.cantidad === f.lote && b.unidad === f.unidad) - Number(a.cantidad === f.lote && a.unidad === f.unidad))
        setEdicion({ formula: {...f, componentes: f.componentes.map(c => ({ ...c }))}, presentaciones: copias })
        setError(""); setMensaje("")
    }
    function nueva() {
        const f: Formula = { codigo: siguienteCodigo("F", formulas), nombre: "", lote: 0, unidad: "g", componentes: [{ insumoCodigo: "", cantidad: 0 }], revisada: false }
        setEdicion({ formula: f, presentaciones: [nuevoTamano(f, [])] }); setError(""); setMensaje("")
    }
    function cambiarFormula(patch: Partial<Formula>) {
        setEdicion(prev => {
            if (!prev) return prev
            const f = { ...prev.formula, ...patch, revisada: false }
            const cambioBase = patch.lote !== undefined || patch.unidad !== undefined
            const cambioUnidad = patch.unidad !== undefined && patch.unidad !== prev.formula.unidad
            if (cambioUnidad) f.lote = 0
            const esNueva = !formulas.some(a => a.codigo === f.codigo)
            const ps = prev.presentaciones.map((p, i) => ({ ...p,
                unidad: f.unidad, cantidad: esNueva && i === 0 && cambioBase ? f.lote : cambioUnidad ? 0 : p.cantidad,
                revisada: false }))
            return { formula: f, presentaciones: ps }
        }); setError("")
    }
    function cambiarTamano(index: number, patch: Partial<Presentacion>) {
        setEdicion(prev => prev && { formula: prev.formula, presentaciones: prev.presentaciones.map((p,i) => i===index ? {...p,...patch,revisada:false} : p) })
        setError("")
    }
    if (!edicion) return <>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Preparados y costos</h2><p className="text-sm text-gray-600">Una ficha por preparado, con sus insumos, tamaños y costos.</p></div><button className={boton} onClick={nueva}><Plus size={17}/> Nuevo preparado</button></div>
        <Ayuda>Elegí un preparado para ver cuánto cuesta cada tamaño. Si cambia el precio de un insumo, se actualizan todos los costos que lo usan.</Ayuda>
        {mensaje && <p role="status" className="text-green-800 text-sm">{mensaje}</p>}
        <input className={campo} value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Buscar preparado…" aria-label="Buscar preparado"/>
        <div className="rounded-xl border divide-y bg-white overflow-hidden">{formulas.filter(f => f.nombre.toLowerCase().includes(buscar.toLowerCase().trim())).sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")).map(f => {
            const ps = presentaciones.filter(p => p.formulaCodigo===f.codigo)
            return <button key={f.codigo} className="w-full text-left flex gap-3 items-center p-4 hover:bg-[#F5F5F0]" onClick={() => abrir(f)}><div className="flex-1 min-w-0"><p className="font-semibold break-words">{f.nombre}</p><p className="text-xs text-gray-600">{f.componentes.length} insumos · {ps.length} tamaños</p><div className="flex flex-wrap gap-2 mt-2">{ps.map(p => <span key={p.codigo} className="rounded-lg bg-[#F5F5F0] px-2 py-1 text-sm">{cantidad(p.cantidad)} {p.unidad}: <strong>{money(desglosarCosto(p,formulas,insumos).total)}</strong></span>)}</div></div><ChevronRight size={18} className="shrink-0 text-gray-500"/></button>
        })}{!formulas.some(f=>f.nombre.toLowerCase().includes(buscar.toLowerCase().trim()))&&<p className="p-4 text-sm text-gray-600">No hay preparados para esta búsqueda.</p>}</div>
    </>
    const f = edicion.formula, ps = edicion.presentaciones
    const esNueva = !formulas.some(a => a.codigo === f.codigo)
    const base = f.lote > 0 ? `${cantidad(f.lote)} ${f.unidad}` : "el tamaño habitual"
    const confirmada = f.revisada && ps.every(p => p.revisada)
    return <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold break-words">{esNueva ? "Nuevo preparado" : f.nombre}</h2><button className={secundario} onClick={() => {setEdicion(null);setError("")}}>Volver a preparados</button></div>
        <form className="space-y-4" onSubmit={e => {
            e.preventDefault()
            const formula = {...f,nombre:f.nombre.trim()}
            const presentaciones = ps.map(p => ({...p,nombre:`${formula.nombre} · ${cantidad(p.cantidad)} ${p.unidad}`}))
            const invalid = validarFicha(formula,presentaciones,insumos)
            if (invalid) {setError(invalid);return}
            guardar({formula,presentaciones});setEdicion(null);setError("");setMensaje("Preparado guardado. Sus tamaños y costos están en la misma ficha.")
        }}>
            <div className={panel}>
                <h3 className="font-semibold text-lg">1. ¿Qué preparado vas a cargar?</h3>
                <Campo nombre="Nombre"><input required maxLength={120} className={campo} value={f.nombre} placeholder="Ej. Preparación ficticia B" onChange={e => cambiarFormula({nombre:e.target.value})}/></Campo>
                <div className="grid sm:grid-cols-2 gap-3">
                    <Campo nombre="Tamaño habitual"><input required type="number" inputMode="decimal" min={f.unidad==="u"?"1":"0.000001"} step={f.unidad==="u"?"1":"0.000001"} className={campo} value={f.lote||""} placeholder="Ej. 30" onChange={e => cambiarFormula({lote:Number(e.target.value)})}/></Campo>
                    <Campo nombre="Unidad"><Unidades value={f.unidad} onChange={(unidad:Unidad)=>cambiarFormula({unidad})}/></Campo>
                </div>
                <p className="text-sm text-gray-600">Usá un tamaño que ya conozcas (por ejemplo, el frasco de 30 g). Cargá los insumos que corresponden a ese tamaño; no hace falta preparar un lote.</p>
                {!esNueva && <p className="text-xs text-amber-800">Si cambiás este tamaño o su unidad, revisá todas las cantidades y tamaños antes de confirmar.</p>}
            </div>
            <div className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-lg">2. ¿Qué lleva {base}?</h3><button type="button" className={secundario} onClick={() => cambiarFormula({componentes:[...f.componentes,{insumoCodigo:"",cantidad:0}]})}><Plus size={16}/> Agregar insumo</button></div>
                {f.componentes.map((c,index) => {
                    const i = ingredientes.find(i=>i.codigo===c.insumoCodigo)
                    const modificar = (patch:Partial<typeof c>) => cambiarFormula({componentes:f.componentes.map((v,j)=>j===index?{...v,...patch}:v)})
                    return <div key={index} className="rounded-xl border p-3 space-y-2">
                        <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,.65fr)_auto] gap-2 items-end">
                            <Campo nombre="Insumo"><select className={campo} required value={c.insumoCodigo} onChange={e=>modificar({insumoCodigo:e.target.value,cantidad:0})}><option value="">Seleccioná del inventario</option>{ingredientes.map(i=><option key={i.codigo} value={i.codigo} disabled={i.codigo!==c.insumoCodigo&&f.componentes.some(v=>v.insumoCodigo===i.codigo)}>{i.nombre} ({i.unidad})</option>)}</select></Campo>
                            <Campo nombre={`Cantidad${i?" ("+i.unidad+")":""}`}><input className={campo} required type="number" inputMode="decimal" min={i?.unidad==="u"?"1":"0.000001"} step={i?.unidad==="u"?"1":"0.000001"} value={c.cantidad||""} onChange={e=>modificar({cantidad:Number(e.target.value)})}/></Campo>
                            <button type="button" disabled={f.componentes.length===1} className={secundario} aria-label={`Quitar insumo ${index+1}`} onClick={()=>cambiarFormula({componentes:f.componentes.filter((_,j)=>j!==index)})}><Trash2 size={16}/><span className="sm:hidden">Quitar</span></button>
                        </div>
                        {i && <p className="text-xs text-gray-600">Costo del insumo: {money(i.costo)} por {i.unidad} · Subtotal: {money(i.costo==null?null:i.costo*c.cantidad)}</p>}
                    </div>
                })}
                <button type="button" className="text-sm font-medium underline text-[#4A5D45]" onClick={abrirInventario}>¿Falta un insumo? Agregarlo en Inventario</button>
            </div>
            <div className={panel}>
                <div className="flex flex-wrap justify-between items-center gap-2"><h3 className="font-semibold text-lg">3. ¿En qué tamaños lo vendés?</h3><button type="button" className={secundario} onClick={()=>{setEdicion({formula:f,presentaciones:[...ps,nuevoTamano(f,ps)]});setError("")}}><Plus size={16}/> Agregar tamaño</button></div>
                <p className="text-sm text-gray-600">Elegí un envase por tamaño. Si los insumos cambian solo en proporción al contenido, el sistema calcula el costo sin volver a cargarlos.</p>
                {ps.map((p,index)=>{
                    const esPrimero=esNueva&&index===0
                    const costo=desglosarCosto({...p,nombre:f.nombre||"Preparado",revisada:true},[{...f,revisada:true}],insumos)
                    return <div key={p.codigo} className="rounded-xl border p-3 space-y-3">
                        <div className="flex justify-between gap-2 items-center"><p className="font-semibold">{esPrimero?"Tamaño habitual":`Tamaño ${index+1}`}</p>{!presentaciones.some(a=>a.codigo===p.codigo)&&!esPrimero&&<button type="button" className={secundario} aria-label={`Quitar tamaño ${index+1}`} onClick={()=>setEdicion({formula:f,presentaciones:ps.filter(a=>a.codigo!==p.codigo)})}><Trash2 size={16}/></button>}</div>
                        <div className="grid sm:grid-cols-[minmax(0,.6fr)_minmax(0,1fr)_minmax(0,.5fr)] gap-2 items-end">
                            {esPrimero?<div className="text-sm"><p className="text-gray-600">Contenido</p><p className="font-semibold py-2">{base}</p></div>:<Campo nombre={`Contenido (${f.unidad})`}><input required type="number" inputMode="decimal" className={campo} min={f.unidad==="u"?"1":"0.000001"} step={f.unidad==="u"?"1":"0.000001"} value={p.cantidad||""} onChange={e=>cambiarTamano(index,{cantidad:Number(e.target.value)})}/></Campo>}
                            <Campo nombre="Envase"><select required className={campo} value={p.envaseCodigo} onChange={e=>cambiarTamano(index,{envaseCodigo:e.target.value})}><option value="">Elegí envase</option>{envases.map(e=><option value={e.codigo} key={e.codigo}>{e.nombre} · {money(e.costo)}</option>)}</select></Campo>
                            <Campo nombre="Unidades de envase"><input required type="number" className={campo} min="1" step="1" value={p.unidadesEnvase||""} onChange={e=>cambiarTamano(index,{unidadesEnvase:Number(e.target.value)})}/></Campo>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-lg bg-[#F5F5F0] p-3 text-sm"><div><p className="text-gray-600 text-xs">Materiales</p><strong>{money(costo.materiales)}</strong></div><div><p className="text-gray-600 text-xs">Envase</p><strong>{money(costo.envase)}</strong></div><div className="col-span-2 sm:col-span-1"><p className="text-gray-600 text-xs">Costo directo {confirmada?"":"estimado"}</p><strong className="text-lg">{money(costo.total)}</strong></div></div>
                    </div>
                })}
                <button type="button" className="text-sm underline text-[#4A5D45]" onClick={abrirInventario}>¿Falta un envase? Agregarlo en Inventario</button>
                <p className="text-xs text-gray-600">Materiales + envase. No incluye otros gastos ni modifica el precio de venta. Si un tamaño tiene una composición diferente o cantidades fijas que no escalan, cargalo como otro preparado.</p>
            </div>
            <div className={panel}>
                <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirmada} onChange={e=>setEdicion({formula:{...f,revisada:e.target.checked},presentaciones:ps.map(p=>({...p,revisada:e.target.checked}))})}/> Confirmo las cantidades ingresadas, los envases y que los demás tamaños mantienen la misma proporción.</label>
                {!confirmada&&<p className="text-xs text-gray-600">Podés guardar sin confirmar. Los costos quedarán pendientes de revisión.</p>}
                {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
                <button type="submit" className={boton}>Guardar preparado</button>
            </div>
        </form>
    </section>
}
