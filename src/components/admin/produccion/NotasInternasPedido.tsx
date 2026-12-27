"use client"

import { useEffect, useId, useRef, useState } from "react"
import { MessageSquare, CheckCircle2, Loader2, Plus, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { TIPOS_NOTA, MAX_NOTA, etiquetaNota, type TipoNota, type NotaInterna, type ListaNotas, type TransporteNotas } from "@/lib/notas-produccion"

async function api<T>(url: string, options?: RequestInit): Promise<T> {
    const res = await fetch(url, { ...options, cache: "no-store" })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || "No se pudo completar la operación.")
    return data
}
const endpoint = "/api/admin/produccion/notas"
function fecha(valor: string) {
    return new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(valor))
}

export default function NotasInternasPedido({ pedidoId, pendientesIniciales, transporte, alCambiar }: {
    pedidoId: number
    pendientesIniciales: number
    transporte?: TransporteNotas
    alCambiar?: () => void
}) {
    const [abierto, setAbierto] = useState(false)
    const [resueltas, setResueltas] = useState(false)
    const [pendientes, setPendientes] = useState(pendientesIniciales)
    const [notas, setNotas] = useState<NotaInterna[]>([])
    const [hayMas, setHayMas] = useState(false)
    const [cargando, setCargando] = useState(false)
    const [error, setError] = useState(false)
    const [guardando, setGuardando] = useState(false)
    const [tipo, setTipo] = useState<TipoNota>("GENERAL")
    const [texto, setTexto] = useState("")
    const version = useRef(0)
    const mutando = useRef(false)
    const transporteRef = useRef(transporte)
    transporteRef.current = transporte
    const formId = useId()
    useEffect(() => setPendientes(pendientesIniciales), [pendientesIniciales])
    async function cargar(mostrarResueltas: boolean, antes?: number) {
        const v = ++version.current
        setCargando(true); setError(false)
        try {
            const tr = transporteRef.current
            const data = tr ? await tr.listar(pedidoId, mostrarResueltas, antes) : await api<ListaNotas>(
                `${endpoint}?pedidoId=${pedidoId}&resueltas=${mostrarResueltas}${antes ? "&antes=" + antes : ""}`
            )
            if (version.current !== v) return
            setNotas(prev => antes ? [...prev, ...data.notas.filter(n => !prev.some(p => p.id === n.id))] : data.notas)
            setPendientes(data.pendientes); setHayMas(data.hayMas)
        } catch {
            if (version.current === v) setError(true)
        } finally {
            if (version.current === v) setCargando(false)
        }
    }
    useEffect(() => {
        if (!abierto) return
        void cargar(resueltas)
        // Fetch note contents only when the panel is expanded and visible.
        const refrescar = () => {
            if (document.visibilityState === "visible" && !mutando.current) void cargar(resueltas)
        }
        const timer = setInterval(refrescar, 30_000)
        document.addEventListener("visibilitychange", refrescar)
        return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refrescar); version.current++ }
        // State and transport are intentionally read through refs to avoid refetching on each draft keystroke.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto, resueltas, pedidoId])
    async function guardar() {
        if (mutando.current || !texto.trim()) return
        mutando.current = true; setGuardando(true)
        try {
            if (transporte) await transporte.crear(pedidoId, tipo, texto.trim())
            else await api(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pedidoId, tipo, texto: texto.trim() }) })
            setTexto(""); setTipo("GENERAL")
            if (resueltas) setResueltas(false)
            else await cargar(false)
            alCambiar?.()
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "No se pudo guardar.")
        } finally { mutando.current = false; setGuardando(false) }
    }
    async function resolver(nota: NotaInterna, resuelta: boolean) {
        if (mutando.current) return
        mutando.current = true; setGuardando(true)
        try {
            if (transporte) await transporte.resolver(pedidoId, nota.id, resuelta)
            else await api(endpoint, { method: "PATCH", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pedidoId, notaId: nota.id, resuelta }) })
            await cargar(resueltas)
            alCambiar?.()
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "No se pudo actualizar.")
        } finally { mutando.current = false; setGuardando(false) }
    }
    return (
        <section data-testid="notas-internas" className={`border rounded-xl overflow-hidden text-left ${pendientes ? "border-amber-200 bg-amber-50/50" : "border-[#E3E5DC] bg-white"}`}>
            <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className="flex w-full gap-2 items-center px-3 py-2.5 text-sm font-semibold text-[#4A5D45]">
                <MessageSquare size={16} className="shrink-0" /> Notas internas
                {pendientes > 0 && <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-1 text-xs">{pendientes} {pendientes === 1 ? "pendiente" : "pendientes"}</span>}
                <span className="ml-auto text-xs font-medium">{abierto ? "Cerrar" : "Abrir"}</span>
            </button>
            {abierto && <div className="p-3 bg-white border-t border-[#E3E5DC] space-y-3">
                <p className="text-xs text-gray-600">Solo el equipo puede ver estas notas. No cambian el estado del pedido ni se envían al cliente.</p>
                <form onSubmit={e => { e.preventDefault(); void guardar() }} className="space-y-2">
                    <label htmlFor={formId+"tipo"} className="block text-xs font-semibold text-[#4A5D45]">Tipo de nota</label>
                    <select id={formId+"tipo"} className="w-full rounded-lg border border-[#D6D6C2] bg-white px-2.5 py-2 text-sm" value={tipo} onChange={e => setTipo(e.target.value as TipoNota)} disabled={guardando}>
                        {TIPOS_NOTA.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                    </select>
                    <label htmlFor={formId+"texto"} className="sr-only">Escribir nota interna</label>
                    <textarea id={formId+"texto"} maxLength={MAX_NOTA} rows={3} className="w-full rounded-lg border border-[#D6D6C2] bg-white p-2.5 text-sm resize-y"
                        placeholder="Ej.: Falta pedir un insumo al proveedor; pendiente de entrega…" value={texto} onChange={e => setTexto(e.target.value)} disabled={guardando} />
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-gray-400">{texto.length}/{MAX_NOTA}</span>
                        <button type="submit" disabled={guardando || !texto.trim()} className="rounded-lg bg-[#4A5D45] text-white px-3 py-2 text-sm font-medium flex items-center gap-1 disabled:opacity-50">
                            {guardando ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Agregar nota
                        </button>
                    </div>
                </form>
                <div className="flex flex-wrap gap-2 border-t border-[#E3E5DC] pt-3">
                    <button type="button" aria-pressed={!resueltas} disabled={guardando} onClick={() => { if (resueltas) { setNotas([]); setHayMas(false); setResueltas(false) } }} className={`px-3 py-1.5 text-xs font-semibold rounded-full border ${!resueltas ? "bg-[#4A5D45] text-white" : "text-[#4A5D45] bg-white"}`}>Pendientes ({pendientes})</button>
                    <button type="button" aria-pressed={resueltas} disabled={guardando} onClick={() => { if (!resueltas) { setNotas([]); setHayMas(false); setResueltas(true) } }} className={`px-3 py-1.5 text-xs font-semibold rounded-full border ${resueltas ? "bg-[#4A5D45] text-white" : "text-[#4A5D45] bg-white"}`}>Resueltas</button>
                    <button type="button" disabled={guardando || cargando} onClick={() => cargar(resueltas)} className="ml-auto text-xs underline text-[#4A5D45]">Actualizar</button>
                </div>
                {notas.map(n => <article key={n.id} className={`rounded-lg border p-3 space-y-2 ${n.resueltaEn ? "border-[#E3E5DC] bg-gray-50" : "border-amber-200 bg-amber-50/60"}`}>
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-[#3A4031]">{etiquetaNota(n.tipo)}</span>
                        {n.resueltaEn && <span className="text-emerald-700 text-xs font-semibold">Resuelta</span>}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm text-gray-800">{n.texto}</p>
                    <p className="text-xs text-gray-500">{n.autorNombre} · {fecha(n.creadaEn)}</p>
                    {n.resueltaEn && <p className="text-xs text-gray-500">Resuelta por {n.resueltaPorNombre} · {fecha(n.resueltaEn)}</p>}
                    <button type="button" disabled={guardando} onClick={() => resolver(n, !n.resueltaEn)} className="flex gap-1.5 items-center border border-[#D6D6C2] px-2.5 py-1.5 bg-white rounded-lg text-xs font-semibold text-[#4A5D45] disabled:opacity-50">
                        {n.resueltaEn ? <><RotateCcw size={14} /> Reabrir</> : <><CheckCircle2 size={14} /> Marcar resuelta</>}
                    </button>
                </article>)}
                {cargando && <p role="status" className="text-xs text-gray-500">Cargando notas…</p>}
                {error && <button type="button" className="text-xs text-red-700 underline" onClick={() => cargar(resueltas)}>No se pudieron cargar. Reintentar</button>}
                {!notas.length && !cargando && !error && <p className="text-sm text-gray-500">{resueltas ? "Todavía no hay notas resueltas." : "No hay notas pendientes."}</p>}
                {hayMas && !cargando && <button type="button" onClick={() => cargar(resueltas, notas.at(-1)?.id)} className="text-xs font-semibold underline text-[#4A5D45]">Ver más notas</button>}
            </div>}
        </section>
    )
}
