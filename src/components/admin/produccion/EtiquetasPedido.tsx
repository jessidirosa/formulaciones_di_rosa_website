"use client"
import { useEffect, useId, useRef, useState } from "react"
import { Tag, X } from "lucide-react"
import { toast } from "sonner"
import { MAX_ETIQUETA, MAX_ETIQUETAS, normalizarEtiqueta, type EtiquetaProduccion, type TransporteEtiquetas } from "@/lib/etiquetas-produccion"

export default function EtiquetasPedido({ pedidoId, iniciales, transporte, cliente = false }: { pedidoId: number; iniciales: EtiquetaProduccion[]; transporte?: TransporteEtiquetas; cliente?: boolean }) {
    const [etiquetas, setEtiquetas] = useState(iniciales)
    const [texto, setTexto] = useState("")
    const [abierto, setAbierto] = useState(false)
    const [busy, setBusy] = useState(false)
    const [sugerencias, setSugerencias] = useState<EtiquetaProduccion[]>([])
    const listaId = useId()
    useEffect(() => {
        if (!cliente || !abierto) return
        const controller = new AbortController()
        const timer = setTimeout(() => {
            fetch("/api/admin/clientes/etiquetas?q=" + encodeURIComponent(texto), {signal:controller.signal})
            .then(async res => { if(res.ok) setSugerencias((await res.json()).etiquetas) })
            .catch(()=>{})
        }, 150)
        return () => { clearTimeout(timer); controller.abort() }
    }, [cliente, abierto, texto])
    const saving = useRef(false)
    useEffect(() => { if (!saving.current) setEtiquetas(iniciales) }, [iniciales])
    async function cambiar(texto: string, quitar: boolean) {
        if (!normalizarEtiqueta(texto) || saving.current) return
        saving.current = true; setBusy(true)
        try {
            const next = transporte ? await transporte(pedidoId, texto, quitar) : await fetch(cliente ? "/api/admin/clientes/etiquetas" : "/api/admin/produccion/etiquetas", {
                method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...(cliente ? {userId:pedidoId} : {pedidoId}), texto, quitar }),
            }).then(async res => { const data = await res.json(); if (!res.ok) throw new Error(data.error); return data.etiquetas })
            setEtiquetas(next); if (!quitar) setTexto("")
        } catch (e) { toast.error(e instanceof Error ? e.message : "No se guardó la etiqueta.") }
        finally { saving.current = false; setBusy(false) }
    }
    return <div className="mt-3 space-y-2" aria-label={cliente ? "Etiquetas del cliente" : "Etiquetas internas"}>
        <div className="flex items-center flex-wrap gap-2">
            {etiquetas.map(e => <span key={e.clave} className={`flex gap-1 items-center rounded-full text-xs font-semibold px-2.5 py-1 ${e.clave === "urgente" ? "bg-red-100 text-red-800" : "bg-[#E8EDE3] text-[#4A5D45]"}`}>
                {e.texto}<button type="button" disabled={busy} aria-label={`Quitar etiqueta ${e.texto}`} onClick={() => cambiar(e.texto, true)}><X size={14} /></button>
            </span>)}
            {!cliente && !etiquetas.some(e => e.clave === "urgente") && etiquetas.length < MAX_ETIQUETAS && <button type="button" disabled={busy} onClick={() => cambiar("Urgente", false)} className="text-xs rounded-full border px-2.5 py-1 text-red-800">+ Urgente</button>}
            {etiquetas.length < MAX_ETIQUETAS && <button type="button" onClick={() => setAbierto(v => !v)} className="inline-flex gap-1 items-center rounded-full border text-xs px-2.5 py-1 text-[#4A5D45]"><Tag size={13} /> {cliente ? "Etiqueta de cliente" : "Etiqueta"}</button>}
        </div>
        {abierto && etiquetas.length < MAX_ETIQUETAS && <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void cambiar(texto, false) }}>
            <input value={texto} maxLength={MAX_ETIQUETA} onChange={e => setTexto(e.target.value)} list={cliente ? listaId : undefined} placeholder={cliente ? "Ej.: Preferencial" : "Ej.: retirar el viernes"} aria-label="Nueva etiqueta" className="min-w-0 flex-1 rounded-lg border bg-white px-2 py-1.5 text-sm" />
            {cliente && <datalist id={listaId}>{sugerencias.filter(e=>!etiquetas.some(t=>t.clave===e.clave)).map(e=><option key={e.clave} value={e.texto}/>)}</datalist>}
            <button disabled={busy || !normalizarEtiqueta(texto)} className="text-xs font-semibold border rounded-lg px-2 text-[#4A5D45] disabled:opacity-50">Agregar</button>
        </form>}
    </div>
}
