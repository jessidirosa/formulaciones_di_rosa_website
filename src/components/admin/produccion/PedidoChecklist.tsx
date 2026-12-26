"use client"

import { useEffect, useRef, useState } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"
import { toast } from "sonner"
import type { PedidoChecklist as Pedido } from "@/lib/produccion"

export default function PedidoChecklist({ pedido }: { pedido: Pedido }) {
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
            const res = await fetch("/api/admin/produccion", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ itemId: id, preparado }),
            })
            if (!res.ok) {
                const data = await res.json().catch(() => ({}))
                throw new Error(data.error ?? "No se guardó el cambio.")
            }
            const data = await res.json()
            setItems(prev => prev.map(i => i.id === id ? { ...i, preparacion: data.preparacion } : i))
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
        </article>
    )
}
