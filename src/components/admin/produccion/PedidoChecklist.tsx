"use client"

import { useEffect, useRef, useState } from "react"
import { CheckCircle2, Loader2, History, UserRound } from "lucide-react"
import { toast } from "sonner"
import type { PedidoChecklist as Pedido, Responsable, Actividad, ItemChecklist } from "@/lib/produccion"
import type { TransporteNotas } from "@/lib/notas-produccion"
import NotasInternasPedido from "./NotasInternasPedido"
import EtiquetasPedido from "./EtiquetasPedido"
import ImprimirPedidos from "./ImprimirPedidos"
import type { TransporteEtiquetas } from "@/lib/etiquetas-produccion"

type DemoTransport = {
    marcar: (pedidoId: number, itemId: number, preparado: boolean) => Promise<ItemChecklist["preparacion"]>
    asignar: (pedidoId: number, responsableId: number | null) => Promise<void>
    notas: TransporteNotas
    etiquetas: TransporteEtiquetas
    imprimir: (pedidoId: number) => Promise<Uint8Array>
    historial: (pedidoId: number, antes?: number) => Promise<{ actividades: Actividad[]; hayMas: boolean }>
}
export default function PedidoChecklist({ pedido, equipo, transport }: { pedido: Pedido; equipo: Responsable[]; transport?: DemoTransport }) {
    const [responsableId, setResponsableId] = useState(pedido.responsableId)
    const [asignando, setAsignando] = useState(false)
    const asignandoRef = useRef(false)
    const [historialAbierto, setHistorialAbierto] = useState(false)
    const [actividad, setActividad] = useState<Actividad[]>([])
    const [hayMas, setHayMas] = useState(false)
    const [cargandoHistorial, setCargandoHistorial] = useState(false)
    const [errorHistorial, setErrorHistorial] = useState(false)
    const historialVersion = useRef(0)
    async function cargarHistorial(antes?: number) {
        const version = ++historialVersion.current
        setCargandoHistorial(true)
        setErrorHistorial(false)
        try {
            const data = transport ? await transport.historial(pedido.id, antes) : await fetch(
                `/api/admin/produccion/historial?pedidoId=${pedido.id}${antes ? `&antes=${antes}` : ""}`,
                { cache: "no-store" }
            ).then(async res => { if (!res.ok) throw new Error("No se pudo cargar"); return res.json() })
            if (version !== historialVersion.current) return
            setActividad(prev => antes ? [...prev, ...data.actividades] : data.actividades)
            setHayMas(data.hayMas)
        } catch {
            if (version === historialVersion.current) setErrorHistorial(true)
        } finally {
            if (version === historialVersion.current) setCargandoHistorial(false)
        }
    }
    useEffect(() => { if (!asignandoRef.current) setResponsableId(pedido.responsableId) }, [pedido.responsableId])
    async function asignar(value: string) {
        if (asignandoRef.current) return
        const anterior = responsableId
        let restaurar = anterior
        const nuevo = value ? Number(value) : null
        asignandoRef.current = true
        setAsignando(true)
        setResponsableId(nuevo)
        try {
            if (transport) await transport.asignar(pedido.id, nuevo)
            else {
                const res = await fetch("/api/admin/produccion/asignacion", {
                    method: "PATCH", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ pedidoId: pedido.id, responsableId: nuevo, responsableActualId: anterior }),
                })
                if (!res.ok) {
                    const data = await res.json().catch(() => ({}))
                    if (res.status === 409 && "responsableId" in data) restaurar = data.responsableId
                    throw new Error(data.error ?? "No se guardó la asignación.")
                }
            }
            if (historialAbierto) void cargarHistorial()
        } catch (error) {
            setResponsableId(restaurar)
            toast.error(error instanceof Error ? error.message : "No se guardó la asignación.")
        } finally { asignandoRef.current = false; setAsignando(false) }
    }

    const [items, setItems] = useState(() => pedido.items)
    const [guardando, setGuardando] = useState<Set<number>>(new Set())
    const pendientes = useRef(new Set<number>())
    useEffect(() => {
        // Keep optimistic changes while a request is in flight; reconcile on refresh.
        setItems(prev => pedido.items.map(i => pendientes.current.has(i.id)
            ? prev.find(p => p.id === i.id) ?? i : i))
    }, [pedido.items])
    const completos = items.filter(i => i.preparacion).length

    async function marcar(id: number, preparado: boolean) {
        if (pendientes.current.has(id)) return
        const anterior = items.find(i => i.id === id)?.preparacion ?? null
        pendientes.current.add(id)
        setGuardando(new Set(pendientes.current))
        setItems(prev => prev.map(i => i.id === id ? {
            ...i, preparacion: preparado ? { preparadoEn: new Date().toISOString(), preparadoPor: null } : null,
        } : i))
        try {
            const preparacion = transport ? await transport.marcar(pedido.id, id, preparado) : await fetch("/api/admin/produccion", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ itemId: id, preparado }),
            }).then(async res => {
                const data = await res.json().catch(() => ({}))
                if (!res.ok) throw new Error(data.error ?? "No se guardó el cambio.")
                return data.preparacion
            })
            setItems(prev => prev.map(i => i.id === id ? { ...i, preparacion } : i))
            if (historialAbierto) void cargarHistorial()
        } catch (error) {
            setItems(prev => prev.map(i => i.id === id ? { ...i, preparacion: anterior } : i))
            toast.error(error instanceof Error ? error.message : "No se guardó el cambio.")
        } finally {
            pendientes.current.delete(id)
            setGuardando(new Set(pendientes.current))
        }
    }

    const fecha = pedido.fechaEstimadaEnvio
        ? new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(pedido.fechaEstimadaEnvio))
        : "Sin fecha"

    return (
        <article data-testid="pedido-checklist" className="rounded-2xl border border-[#E3E5DC] bg-white shadow-sm overflow-hidden">
            <div className="p-4 sm:px-5 bg-[#F8F9F5] border-b border-[#E3E5DC]">
                <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                        <h2 className="font-bold text-lg text-[#3A4031]">{pedido.numero}</h2>
                        <p className="text-sm text-gray-600 break-words">{[pedido.nombreCliente, pedido.apellidoCliente].filter(Boolean).join(" ") || "Sin nombre"}</p>
                        <p className="text-xs text-gray-600 mt-1">Entrega estimada: {fecha}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${completos === items.length ? "bg-emerald-100 text-emerald-800" : "bg-white border border-[#D6D6C2] text-[#4A5D45]"}`}>
                        {completos}/{items.length} preparados
                    </span>
                </div>
                <div className="flex justify-between gap-2 items-start">
                    <EtiquetasPedido pedidoId={pedido.id} iniciales={pedido.etiquetasProduccion} transporte={transport?.etiquetas} />
                    <div className="mt-3 shrink-0"><ImprimirPedidos individual href={`/api/admin/produccion/pdf?pedidoId=${pedido.id}`} generar={transport ? () => transport.imprimir(pedido.id) : undefined} /></div>
                </div>
                <label className="flex items-center gap-2 mt-3 text-sm text-[#4A5D45] font-medium">
                    <UserRound size={16} className="shrink-0" />
                    <span>Responsable</span>
                    <select value={responsableId ?? ""} onChange={e => asignar(e.target.value)} disabled={asignando}
                        aria-label={`Responsable de ${pedido.numero}`} className="min-w-0 flex-1 border border-[#D6D6C2] rounded-lg bg-white py-2 px-2 text-sm">
                        <option value="">Sin asignar</option>
                        {responsableId != null && !equipo.some(u => u.id === responsableId) && <option value={responsableId}>Integrante no disponible</option>}
                        {equipo.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
                    </select>
                </label>
                <div role="progressbar" aria-label="Productos preparados" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={completos} className="mt-3 rounded-full h-1.5 bg-[#E3E5DC] overflow-hidden">
                    <div className="h-full bg-[#4A5D45] rounded-full" style={{ width: `${items.length ? completos / items.length * 100 : 0}%` }} />
                </div>
                {pedido.notasCliente && <p className="text-sm whitespace-pre-wrap break-words text-amber-900 bg-amber-50 rounded-lg p-2 mt-3">Nota del pedido: {pedido.notasCliente}</p>}
            </div>
            <ul className="divide-y divide-[#F0F1EA]">
                {items.map(i => {
                    const hecho = !!i.preparacion
                    const saving = guardando.has(i.id)
                    const autor = [i.preparacion?.preparadoPor?.nombre, i.preparacion?.preparadoPor?.apellido].filter(Boolean).join(" ")
                    return (
                        <li key={i.id} className={hecho ? "bg-[#F5F8F1]" : ""}>
                            <label className="flex items-start gap-3 px-4 sm:px-5 py-3 cursor-pointer">
                                <input type="checkbox" checked={hecho} disabled={saving || i.cantidad <= 0}
                                    onChange={e => marcar(i.id, e.target.checked)}
                                    aria-label={`Preparado: ${i.nombreProducto}, ${i.cantidad} unidades`}
                                    className="h-6 w-6 mt-0.5 shrink-0 accent-[#4A5D45] rounded cursor-pointer disabled:opacity-50" />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start gap-2">
                                        <span className={`font-medium text-sm flex-1 break-words ${hecho ? "text-gray-500 line-through" : "text-gray-800"}`}>{i.nombreProducto}</span>
                                        <span className="font-bold text-[#4A5D45] text-sm shrink-0">×{i.cantidad}</span>
                                    </div>
                                    {i.cantidad <= 0 && <p className="text-xs text-red-700 mt-1">Cantidad inválida: corregir el pedido.</p>}
                                    {i.notas && <p className="text-xs text-amber-900 mt-1 break-words whitespace-pre-wrap">Nota: {i.notas}</p>}
                                    {hecho && autor && <p className="text-xs text-gray-500 mt-1">Marcado por {autor}</p>}
                                </div>
                                {saving ? <Loader2 className="w-4 h-4 animate-spin text-[#4A5D45] mt-1" aria-label="Guardando" /> : hecho ? <CheckCircle2 className="w-4 h-4 text-[#4A5D45] mt-1 shrink-0" aria-hidden /> : null}
                            </label>
                        </li>
                    )
                })}
            </ul>
            {completos === items.length && <p className="border-t border-[#E3E5DC] bg-emerald-50 p-3 text-sm text-emerald-800 text-center font-semibold">Checklist completo · estado comercial sin cambios</p>}
            <div className="border-t border-[#E3E5DC] px-4 py-3 space-y-3">
                <NotasInternasPedido pedidoId={pedido.id} pendientesIniciales={pedido.notasInternasPendientes}
                    transporte={transport?.notas} alCambiar={() => { if (historialAbierto) void cargarHistorial() }} />
                <button type="button" aria-expanded={historialAbierto} onClick={() => {
                    const abierto = !historialAbierto; setHistorialAbierto(abierto)
                    if (abierto) void cargarHistorial()
                }} className="inline-flex gap-2 items-center text-sm font-semibold text-[#4A5D45]"><History size={16} /> {historialAbierto ? "Ocultar historial" : "Ver historial"}</button>
                {historialAbierto && <div className="mt-3">
                    {actividad.length === 0 && !cargandoHistorial && !errorHistorial && <p className="text-xs text-gray-500">Todavía no hay actividad registrada.</p>}
                    <ul className="divide-y">{actividad.map(a => <li key={a.id} className="py-2 text-sm">
                        <p className="font-medium text-[#3A4031]">{a.accion} — {a.detalle}</p>
                        <p className="text-xs text-gray-500">{a.actorNombre} · {new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(a.creadoEn))}</p>
                    </li>)}</ul>
                    {cargandoHistorial && <p className="text-xs text-gray-500">Cargando…</p>}
                    {errorHistorial && <button className="text-sm underline text-red-700" onClick={() => cargarHistorial()}>Reintentar historial</button>}
                    {hayMas && !cargandoHistorial && <button className="text-sm text-[#4A5D45] underline" onClick={() => cargarHistorial(actividad.at(-1)?.id)}>Ver más</button>}
                    {!!actividad.length && !cargandoHistorial && <button className="block mt-2 text-xs text-[#4A5D45] underline" onClick={() => cargarHistorial()}>Actualizar historial</button>}
                </div>}
            </div>
        </article>
    )
}
