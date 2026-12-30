"use client"
import {useMemo,useState} from "react"
import Link from "next/link"
import {AlertTriangle,CheckCircle2,ClipboardList,Search} from "lucide-react"
import {campo,boton} from "./estilos"
import {hrefLab} from "./navegacion"
import {normalizarInsumo} from "@/lib/laboratorio/busqueda-insumos"
import PedidosDelInsumo from "./PedidosDelInsumo"
import type {ResultadoPlan,MaterialPlan} from "@/lib/laboratorio/planificacion"

type Props={plan:ResultadoPlan&{unidadesEspera:number;pedidosEspera:number};incluirEspera:boolean;alternarHref:string;demo?:boolean}
const formato=(v:string|number|null)=>v===null?"—":Number(v).toLocaleString("es-AR",{maximumFractionDigits:6})
const estados:Record<MaterialPlan["estado"],{label:string;clase:string}>={
    faltante:{label:"Falta stock",clase:"bg-red-50 text-red-800"},
    "sin-contar":{label:"Sin contar",clase:"bg-amber-50 text-amber-900"},
    "bajo-minimo":{label:"Bajo mínimo luego de producir",clase:"bg-amber-50 text-amber-900"},
    suficiente:{label:"Alcanza",clase:"bg-green-50 text-green-800"}
}
const SIZE=35
export default function PlanificacionPanel({plan,incluirEspera,alternarHref,demo=false}:Props){
    const [q,setQ]=useState(""),[estado,setEstado]=useState(""),[tipo,setTipo]=useState(""),[pagina,setPagina]=useState(1),[tab,setTab]=useState<"materiales"|"pendientes">("materiales")
    const faltan=plan.materiales.filter(m=>m.estado==="faltante").length,sinContar=plan.materiales.filter(m=>m.estado==="sin-contar").length
    const filtrados=useMemo(()=>{
        const palabras=normalizarInsumo(q).split(" ").filter(Boolean)
        return plan.materiales.filter(m=>(!estado||m.estado===estado)&&(!tipo||(tipo==="envases"?m.tipo==="ENVASE":m.tipo!=="ENVASE"))&&palabras.every(p=>normalizarInsumo(m.nombre+" "+m.codigo).includes(p)))
    },[plan.materiales,q,estado,tipo])
    const pendientes=plan.grupos.filter(g=>g.motivo),calculados=plan.grupos.filter(g=>!g.motivo)
    const max=Math.max(1,Math.ceil(filtrados.length/SIZE)),actual=Math.min(pagina,max)
    const metricas=[{label:"Unidades a preparar",valor:plan.unidades},{label:"Con ficha calculable",valor:plan.unidadesCalculadas},{label:"Insumos con faltantes",valor:faltan},{label:"Insumos sin contar",valor:sinContar}]
    return <div className="space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="font-bold text-xl text-[#3A4031]">Planificación de insumos</h2><p className="text-sm text-gray-600 mt-1">Necesidades de los pedidos confirmados aún sin preparar.</p></div>
            {!demo&&<Link href="/admin/produccion?vista=productos" prefetch={false} className="text-sm underline text-[#4A5D45]">Ver producción por producto</Link>}
        </header>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">{metricas.map(m=><div className="bg-white rounded-xl border p-3 sm:p-4 min-w-0" key={m.label}><p className="text-xs sm:text-sm text-gray-600">{m.label}</p><p className="text-2xl font-bold text-[#4A5D45] tabular-nums">{formato(m.valor)}</p></div>)}</div>
        <div className="flex flex-wrap gap-2 items-center justify-between rounded-xl border bg-white p-3 text-sm">
            <div><p className="font-semibold text-gray-800">En espera de producción: {formato(plan.pedidosEspera)} {plan.pedidosEspera===1?"pedido":"pedidos"} · {formato(plan.unidadesEspera)} {plan.unidadesEspera===1?"producto pendiente":"productos pendientes"}</p><p className="text-xs text-gray-600">{incluirEspera?"Incluidos en esta estimación, sin cambiar su estado.":"Marcados como En espera en Producción; no se cuentan por defecto."}</p></div>
            <Link href={alternarHref} prefetch={false} aria-current={incluirEspera?"true":undefined} className="rounded-lg border px-3 py-2 text-sm font-semibold text-[#4A5D45]">{incluirEspera?"Excluir en espera":"Incluir en espera"}</Link>
        </div>
        {plan.pendientes>0&&<div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-start gap-2 text-amber-900"><AlertTriangle size={19} className="shrink-0 mt-0.5"/><div><p className="font-semibold text-sm">Cálculo parcial: {formato(plan.unidades-plan.unidadesCalculadas)} unidades requieren revisión.</p><p className="text-xs mt-1">No se incluyeron en las cantidades de insumos. Revisalas antes de hacer una compra.</p><button type="button" className="mt-2 text-sm font-semibold underline" onClick={()=>setTab("pendientes")}>Ver pendientes ({pendientes.length})</button></div></div>}
        {!plan.unidades&&<div className="rounded-xl bg-white border p-6 text-center text-gray-600">No hay unidades pendientes para este alcance.</div>}
        <nav aria-label="Vistas de planificación" className="flex flex-wrap gap-1 rounded-xl border bg-white w-fit p-1">
            <button type="button" aria-pressed={tab==="materiales"} className={tab==="materiales"?boton:"px-3 py-2 text-sm font-semibold text-[#4A5D45]"} onClick={()=>setTab("materiales")}>Materiales ({plan.materiales.length})</button>
            <button type="button" aria-pressed={tab==="pendientes"} className={tab==="pendientes"?boton:"px-3 py-2 text-sm font-semibold text-[#4A5D45]"} onClick={()=>setTab("pendientes")}>Revisar ({pendientes.length})</button>
        </nav>
        {tab==="materiales"?<>
            <div className="grid sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
                <div className="relative"><Search size={16} className="absolute left-3 top-3.5 text-gray-400"/><input type="search" aria-label="Buscar material" placeholder="Buscar insumo…" value={q} onChange={e=>{setQ(e.target.value);setPagina(1)}} className={campo+" pl-9"}/></div>
                <select className={campo} aria-label="Tipo de material" value={tipo} onChange={e=>{setTipo(e.target.value);setPagina(1)}}><option value="">Todos los tipos</option><option value="materias">Materias primas</option><option value="envases">Envases</option></select>
                <select className={campo} aria-label="Disponibilidad" value={estado} onChange={e=>{setEstado(e.target.value);setPagina(1)}}><option value="">Todo el stock</option><option value="faltante">Faltantes</option><option value="sin-contar">Sin contar</option><option value="bajo-minimo">Bajo mínimo luego de producir</option><option value="suficiente">Alcanza</option></select>
            </div>
            {filtrados.length>0?<>
                <div className="rounded-xl border bg-white divide-y overflow-hidden">
                    <div className="hidden md:grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1.4fr] px-4 py-3 bg-[#F5F5F0] gap-3 text-xs font-semibold text-gray-600"><span>Insumo</span><span>Necesario</span><span>Stock actual</span><span>Faltante</span><span>Disponibilidad</span></div>
                    {filtrados.slice((actual-1)*SIZE,actual*SIZE).map(m=><article key={m.codigo} className="p-3 sm:p-4 grid md:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1.4fr] md:gap-3 gap-2 md:items-center">
                        <div className="min-w-0"><p className="font-semibold text-sm break-words text-[#3A4031]">{demo?m.nombre:<Link href={hrefLab("inventario",{codigo:m.codigo})} prefetch={false} className="hover:underline">{m.nombre}</Link>}</p><p className="text-xs text-gray-600">{m.tipo==="ENVASE"?"Envase":"Materia prima"} · {m.productos} {m.productos===1?"ficha":"fichas"}</p></div>
                        <div className="grid grid-cols-3 md:contents gap-2 text-sm tabular-nums">
                            <div><p className="md:hidden text-xs text-gray-500">Necesario</p><strong>{formato(m.necesario)} {m.unidad}</strong></div>
                            <div><p className="md:hidden text-xs text-gray-500">Stock</p><span>{m.stock===null?"Sin contar":formato(m.stock)+" "+m.unidad}</span></div>
                            <div><p className="md:hidden text-xs text-gray-500">Faltante</p><strong className={m.estado==="faltante"?"text-red-700":""}>{m.faltante===null?"—":formato(m.faltante)+" "+m.unidad}</strong></div>
                        </div>
                        <div><span className={"inline-flex rounded-lg px-2 py-1 text-xs font-medium "+estados[m.estado].clase}>{estados[m.estado].label}</span>{m.minimo!==null&&<p className="mt-1 text-xs text-gray-600">Mínimo: {formato(m.minimo)} {m.unidad}</p>}</div>
                        <PedidosDelInsumo key={m.codigo+":"+incluirEspera} codigo={m.codigo} nombre={m.nombre} incluirEspera={incluirEspera} demo={demo}/>
                    </article>)}
                </div>
                {max>1&&<div className="flex items-center justify-between text-sm"><span>Página {actual} de {max} · {filtrados.length} materiales</span><div className="flex gap-3"><button type="button" disabled={actual===1} className="underline disabled:opacity-40" onClick={()=>setPagina(actual-1)}>Anterior</button><button type="button" disabled={actual===max} className="underline disabled:opacity-40" onClick={()=>setPagina(actual+1)}>Siguiente</button></div></div>}
            </>:<div className="rounded-xl bg-white border p-6 text-center text-gray-600 text-sm">{!plan.materiales.length?"No se pueden calcular materiales todavía. Vinculá y revisá las fichas de los preparados.":"No hay insumos con esos filtros."}</div>}
            {calculados.length>0&&<details className="rounded-xl border bg-white p-3"><summary className="cursor-pointer text-sm font-semibold text-[#4A5D45]">Ver productos incluidos ({calculados.length})</summary><ul className="divide-y mt-2">{calculados.map((g,i)=><li key={i} className="py-2 flex justify-between gap-2 text-sm"><span className="break-words">{g.nombre}</span><strong className="shrink-0">×{formato(g.cantidad)}</strong></li>)}</ul></details>}
        </>:<div className="rounded-xl border bg-white divide-y">{pendientes.length?pendientes.map((g,i)=><div key={i} className="p-3 sm:p-4 flex flex-wrap justify-between gap-2"><div className="min-w-0"><p className="font-semibold text-sm break-words">{g.nombre}</p><p className="text-xs text-amber-800">{g.motivo} · {g.lineas} {g.lineas===1?"línea":"líneas"}</p>{!demo&&g.codigoFicha&&<Link prefetch={false} href={hrefLab("presentaciones",{codigo:g.codigoFicha})} className="text-xs underline text-[#4A5D45]">Revisar ficha</Link>}</div><strong className="text-sm shrink-0">×{formato(g.cantidad)}</strong></div>):<p className="p-5 flex gap-2 items-center text-sm text-green-800"><CheckCircle2 size={18}/> No hay productos pendientes de revisión.</p>}</div>}
        <p className="text-xs text-gray-600 flex items-start gap-2"><ClipboardList size={16} className="shrink-0"/> Estimación de materiales y envases, sin considerar mermas. No reserva existencias, no descuenta stock y no modifica pedidos.</p>
    </div>
}
