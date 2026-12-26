"use client"

import { useState, useRef, useEffect, useMemo } from "react"
import { Factory, ListChecks, Package, RotateCcw } from "lucide-react"
import PedidoChecklist from "@/components/admin/produccion/PedidoChecklist"
import type { PedidoChecklist as Pedido, Actividad, ItemChecklist } from "@/lib/produccion"

const equipo = [{ id: 1, nombre: "Jessi" }, { id: 2, nombre: "Socio A" }, { id: 3, nombre: "Socia B" }]
const item = (id: number, nombreProducto: string, cantidad: number, notas: string | null = null): ItemChecklist => ({ id, nombreProducto, cantidad, notas, preparacion: null })
const crearPedido = (id: number, cliente: string, responsableId: number | null, items: ItemChecklist[]): Pedido => ({
    id, numero: `P-DEMO-00${id}`, nombreCliente: cliente, apellidoCliente: null, fechaEstimadaEnvio: "2027-01-07T00:00:00.000Z",
    notasCliente: null, responsableId, items,
})
type DemoData = { pedidos: Pedido[]; historial: Record<number, Actividad[]>; siguiente: number }
const inicial = (): DemoData => ({
    pedidos: [
        crearPedido(1, "Cliente de prueba 1", 1, [item(11, "Loción anticaída (100 ml)", 2), item(12, "Shampoo nutritivo (250 ml)", 1), item(13, "Sérum simil Botox (30 ml)", 1)]),
        crearPedido(2, "Cliente de prueba 2", null, [item(21, "Loción anticaída (100 ml)", 3), item(22, "Shampoo nutritivo (250 ml)", 2), item(23, "Sérum personalizado (30 ml)", 1, "Ejemplo: revisar fórmula antes de elaborar")]),
        crearPedido(3, "Cliente de prueba 3", 2, [item(31, "Loción anticaída (100 ml)", 1), item(32, "Sérum simil Botox (30 ml)", 2)]),
        crearPedido(4, "Cliente de prueba 4", 3, [item(41, "Shampoo nutritivo (250 ml)", 4), item(42, "Ampolla centella asiática", 5)]),
    ], historial: {}, siguiente: 1,
})
const key = "dirosa-prueba-laboratorio-v1"

export default function DemoLaboratorio() {
    const [datos, setDatos] = useState<DemoData>(inicial)
    const ref = useRef(datos)
    const [actorId, setActorId] = useState(1)
    const [vista, setVista] = useState<"pedidos" | "productos">("pedidos")
    const [filtro, setFiltro] = useState("todos")
    const [q, setQ] = useState("")
    const [grupo, setGrupo] = useState<number[] | null>(null)
    const [version, setVersion] = useState(0)

    useEffect(() => {
        try {
            const saved = localStorage.getItem(key)
            if (saved) { const d = JSON.parse(saved) as DemoData; if (Array.isArray(d.pedidos) && d.historial && Number.isInteger(d.siguiente)) { ref.current = d; setDatos(d) } }
        } catch { /* Demo stays usable without local storage. */ }
        const sync = (event: StorageEvent) => {
            if (event.key !== key || !event.newValue) return
            try { const d = JSON.parse(event.newValue) as DemoData; if (Array.isArray(d.pedidos) && d.historial) { ref.current = d; setDatos(d) } } catch {}
        }
        window.addEventListener("storage", sync)
        return () => window.removeEventListener("storage", sync)
    }, [])
    const guardar = (d: DemoData) => {
        ref.current = d; setDatos(d)
        try { localStorage.setItem(key, JSON.stringify(d)) } catch {}
    }
    const evento = (d: DemoData, pedidoId: number, accion: string, detalle: string): DemoData => {
        const cambio: Actividad = { id: d.siguiente, actorNombre: equipo.find(e => e.id === actorId)!.nombre, accion, detalle, creadoEn: new Date().toISOString() }
        return { ...d, siguiente: d.siguiente + 1, historial: { ...d.historial, [pedidoId]: [cambio, ...(d.historial[pedidoId] ?? [])] } }
    }
    const transport = {
        marcar: async (pedidoId: number, itemId: number, preparado: boolean) => {
            const d = ref.current
            const p = d.pedidos.find(p => p.id === pedidoId)!
            const i = p.items.find(i => i.id === itemId)!
            if (Boolean(i.preparacion) === preparado) return i.preparacion
            const preparacion = preparado ? { preparadoEn: new Date().toISOString(), preparadoPor: { nombre: equipo.find(u => u.id === actorId)!.nombre, apellido: null } } : null
            guardar(evento({ ...d, pedidos: d.pedidos.map(p => p.id !== pedidoId ? p : { ...p, items: p.items.map(i => i.id === itemId ? { ...i, preparacion } : i) }) }, pedidoId, preparado ? "Preparado" : "Desmarcado", `${i.nombreProducto} ×${i.cantidad}`))
            return preparacion
        },
        asignar: async (pedidoId: number, responsableId: number | null) => {
            const d = ref.current
            const anterior = d.pedidos.find(p => p.id === pedidoId)!.responsableId
            if (anterior === responsableId) return
            const nombre = (id: number | null) => equipo.find(e => e.id === id)?.nombre ?? "Sin asignar"
            guardar(evento({ ...d, pedidos: d.pedidos.map(p => p.id === pedidoId ? { ...p, responsableId } : p) }, pedidoId,
                responsableId === null ? "Sin asignar" : anterior === null ? "Asignado" : "Reasignado", `${nombre(anterior)} → ${nombre(responsableId)}`))
        },
        historial: async (pedidoId: number, antes?: number) => {
            const rows = (ref.current.historial[pedidoId] ?? []).filter(a => !antes || a.id < antes)
            return { actividades: rows.slice(0, 20), hayMas: rows.length > 20 }
        },
    }
    const filtrado = useMemo(() => datos.pedidos.filter(p =>
        filtro === "todos" || (filtro === "yo" && p.responsableId === actorId) || (filtro === "sin" && p.responsableId === null) || p.responsableId === Number(filtro)
    ), [datos, filtro, actorId])
    const term = q.trim().toLocaleLowerCase("es")
    const pedidos = filtrado.filter(p => (!grupo || grupo.includes(p.id)) && (!term || [p.numero, p.nombreCliente ?? "", ...p.items.map(i => i.nombreProducto)].some(n => n.toLocaleLowerCase("es").includes(term))))
    const grupos = useMemo(() => {
        const map = new Map<string, { id: number; nombre: string; notas: string | null; unidades: number; pedidos: number[] }>()
        for (const p of filtrado) for (const i of p.items) {
            if (i.preparacion || !i.nombreProducto.toLocaleLowerCase("es").includes(term)) continue
            const clave = i.notas ? `personalizado-${i.id}` : i.nombreProducto
            const g = map.get(clave) ?? { id: i.id, nombre: i.nombreProducto, notas: i.notas, unidades: 0, pedidos: [] }
            g.unidades += i.cantidad; if (!g.pedidos.includes(p.id)) g.pedidos.push(p.id)
            map.set(clave, g)
        }
        return [...map.values()].sort((a, b) => b.unidades - a.unidades || a.nombre.localeCompare(b.nombre))
    }, [filtrado, term])
    const cambiarVista = (v: "pedidos" | "productos") => { setVista(v); setGrupo(null); setQ("") }

    return (
        <div className="max-w-6xl mx-auto px-4 py-6 sm:py-9 space-y-5 text-left">
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-amber-900 text-sm">
                <strong>Entorno de prueba · 100% datos ficticios.</strong> Los cambios quedan en este navegador; no se guardan en la tienda real.
            </div>
            <div className="flex flex-wrap justify-between items-center gap-3">
                <div><h1 className="flex items-center gap-2 text-3xl font-bold text-[#3A4031]"><Factory size={27} /> Producción</h1><p className="text-sm text-gray-600 mt-1">Probá el checklist y la asignación de responsables.</p></div>
                <button className="flex items-center gap-2 text-sm border rounded-lg bg-white px-3 py-2 text-[#4A5D45]" onClick={() => { guardar(inicial()); setVersion(v => v + 1); setGrupo(null); setFiltro("todos"); setQ("") }}><RotateCcw size={16} /> Reiniciar prueba</button>
            </div>
            <label className="flex flex-wrap gap-2 items-center text-sm text-[#4A5D45] font-medium">
                Simular usuario:
                <select aria-label="Simular usuario" className="rounded-lg border bg-white px-3 py-2" value={actorId} onChange={e => setActorId(Number(e.target.value))}>
                    {equipo.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                </select>
            </label>
            <nav className="flex rounded-xl border border-[#D6D6C2] bg-white p-1 w-fit" aria-label="Vistas de producción">
                <button className={`flex gap-2 items-center rounded-lg px-4 py-2 font-semibold text-sm ${vista === "pedidos" ? "bg-[#4A5D45] text-white" : "text-[#4A5D45]"}`} onClick={() => cambiarVista("pedidos")}><ListChecks size={17} /> Por pedido</button>
                <button className={`flex gap-2 items-center rounded-lg px-4 py-2 font-semibold text-sm ${vista === "productos" ? "bg-[#4A5D45] text-white" : "text-[#4A5D45]"}`} onClick={() => cambiarVista("productos")}><Package size={17} /> Por producto</button>
            </nav>
            <div className="flex flex-wrap gap-2">
                {[{ id: "todos", nombre: "Todos" }, { id: "yo", nombre: "Mis pedidos" }, { id: "sin", nombre: "Sin asignar" }, ...equipo.map(e => ({ id: String(e.id), nombre: e.nombre }))].map(e =>
                    <button key={e.id} onClick={() => { setFiltro(e.id); setGrupo(null) }} className={`rounded-full border px-3 py-2 text-xs font-semibold ${filtro === e.id ? "bg-[#4A5D45] text-white" : "bg-white text-[#4A5D45]"}`}>{e.nombre}</button>
                )}
            </div>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder={vista === "pedidos" ? "Buscar pedido, cliente o producto…" : "Buscar producto…"} className="w-full rounded-xl border bg-white px-4 py-3 text-sm" />
            {vista === "pedidos" ? <>
                {grupo && <button className="text-sm underline text-[#4A5D45]" onClick={() => cambiarVista("productos")}>Volver al grupo de productos</button>}
                <p className="text-sm text-gray-600">{pedidos.length} pedidos · Marcá una línea cuando estén listas todas sus unidades.</p>
                <div className="grid lg:grid-cols-2 gap-4 items-start">{pedidos.map(p => <PedidoChecklist key={`${p.id}-${version}`} pedido={p} equipo={equipo} transport={transport} />)}</div>
                {!pedidos.length && <p className="p-8 bg-white rounded-xl border text-center text-gray-600">No hay pedidos para estos filtros.</p>}
            </> : <>
                <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl p-4 border bg-white"><p className="text-sm text-gray-600">Unidades pendientes</p><p className="font-bold text-2xl text-[#4A5D45]">{grupos.reduce((n, g) => n + g.unidades, 0)}</p></div>
                    <div className="rounded-xl p-4 border bg-white"><p className="text-sm text-gray-600">Grupos de producción</p><p className="font-bold text-2xl text-[#4A5D45]">{grupos.length}</p></div>
                </div>
                <div className="rounded-xl border bg-white divide-y">{grupos.map(g => <div key={g.id} className="p-4 flex items-center gap-3">
                    <div className="min-w-0 flex-1"><strong className="text-sm text-[#3A4031] break-words">{g.nombre}</strong><p className="text-xs text-gray-600">{g.pedidos.length} pedidos</p>{g.notas && <p className="text-xs text-amber-900 mt-1">{g.notas}</p>}</div>
                    <strong className="text-lg text-[#4A5D45] shrink-0" aria-label={`${g.unidades} unidades pendientes`}>×{g.unidades}</strong>
                    <button onClick={() => { setGrupo(g.pedidos); setVista("pedidos"); setQ("") }} className="rounded-lg px-2.5 py-2 border text-xs font-semibold text-[#4A5D45] shrink-0">Ver pedidos</button>
                </div>)}</div>
                {!grupos.length && <p className="p-8 bg-white rounded-xl border text-center text-gray-600">No quedan productos pendientes.</p>}
            </>}
        </div>
    )
}
