"use client"
import { useRef, useState } from "react"
import { Printer, Loader2 } from "lucide-react"
import { toast } from "sonner"

export default function ImprimirPedidos({ href, generar, individual = false, disabled = false }: { href?: string; generar?: () => Promise<Uint8Array>; individual?: boolean; disabled?: boolean }) {
    const [busy,setBusy] = useState(false)
    const running = useRef(false)
    async function abrirVistaPrevia() {
        if(running.current) return
        // Open synchronously from the click so browsers (including Safari)
        // permit the new tab even when preparing the file takes time.
        const preview = window.open("about:blank", "_blank")
        if(!preview) { toast.error("Permití las ventanas emergentes para abrir la vista previa."); return }
        preview.opener = null
        try {
            preview.document.title = "Pedidos de producción"
            const status = preview.document.createElement("p")
            status.textContent = "Generando vista previa de los pedidos…"
            status.style.cssText = "font: 16px system-ui; margin: 32px; color: #4A5D45;"
            status.setAttribute("role","status")
            preview.document.body.appendChild(status)
        } catch { /* The PDF can still be opened on browsers that restrict the blank tab. */ }
        running.current=true; setBusy(true)
        let url: string | undefined
        try{
            const blob = generar ? new Blob([new Uint8Array(await generar())],{type:"application/pdf"}) : await fetch(href!, {cache:"no-store"}).then(async res=>{
                if(!res.ok) throw new Error((await res.json().catch(()=>({}))).error??"No se pudo generar el PDF.")
                if(!res.headers.get("Content-Type")?.includes("application/pdf")) throw new Error("No se recibió un PDF.")
                return res.blob()
            })
            if(preview.closed) return
            url = URL.createObjectURL(blob)
            preview.location.replace(url)
            // Keep the object URL alive while the preview is open, including
            // when the user decides to print later. Do not expire it on a timer.
            const openedUrl = url
            const release = window.setInterval(()=>{
                if(preview.closed){
                    window.clearInterval(release)
                    URL.revokeObjectURL(openedUrl)
                }
            },2000)
        }catch(e){
            if(url) URL.revokeObjectURL(url)
            if(!preview.closed) preview.close()
            toast.error(e instanceof Error?e.message:"No se pudo generar el PDF.")
        }finally{running.current=false;setBusy(false)}
    }
    return <button type="button" disabled={busy||disabled} onClick={abrirVistaPrevia} className={`inline-flex gap-2 items-center justify-center rounded-lg text-sm font-semibold disabled:opacity-50 ${individual?"border px-2.5 py-1.5 text-[#4A5D45] bg-white":"px-4 py-2.5 bg-[#4A5D45] text-white"}`}>
        {busy?<Loader2 size={16} className="animate-spin"/>:<Printer size={16}/>} {busy?"Generando…":individual?"PDF":"Imprimir pedidos"}
    </button>
}
