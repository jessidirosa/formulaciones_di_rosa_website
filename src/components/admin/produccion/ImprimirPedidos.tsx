"use client"
import { useRef, useState } from "react"
import { Printer, Loader2 } from "lucide-react"
import { toast } from "sonner"

export default function ImprimirPedidos({ href, generar, individual = false, disabled = false }: { href?: string; generar?: () => Promise<Uint8Array>; individual?: boolean; disabled?: boolean }) {
    const [busy,setBusy] = useState(false)
    const running = useRef(false)
    async function descargar() {
        if(running.current) return
        running.current=true; setBusy(true)
        try{
            const blob = generar ? new Blob([new Uint8Array(await generar())],{type:"application/pdf"}) : await fetch(href!, {cache:"no-store"}).then(async res=>{
                if(!res.ok) throw new Error((await res.json().catch(()=>({}))).error??"No se pudo generar el PDF.")
                if(!res.headers.get("Content-Type")?.includes("application/pdf")) throw new Error("No se recibió un PDF.")
                return res.blob()
            })
            const url = URL.createObjectURL(blob)
            const a = document.createElement("a"); a.href=url; a.download="pedidos-produccion.pdf"; document.body.appendChild(a); a.click(); a.remove()
            window.setTimeout(()=>URL.revokeObjectURL(url),30000)
        }catch(e){toast.error(e instanceof Error?e.message:"No se pudo generar el PDF.")}
        finally{running.current=false;setBusy(false)}
    }
    return <button type="button" disabled={busy||disabled} onClick={descargar} className={`inline-flex gap-2 items-center justify-center rounded-lg text-sm font-semibold disabled:opacity-50 ${individual?"border px-2.5 py-1.5 text-[#4A5D45] bg-white":"px-4 py-2.5 bg-[#4A5D45] text-white"}`}>
        {busy?<Loader2 size={16} className="animate-spin"/>:<Printer size={16}/>} {busy?"Generando…":individual?"PDF":"Imprimir pedidos"}
    </button>
}
